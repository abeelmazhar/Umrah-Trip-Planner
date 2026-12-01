// Leader dashboard: import, claim, roll call, announcements, shared progress, privacy.
const { describe, test, before, after } = require('node:test');
const { expect } = require('./expect');
const { app, request, startDb, stopDb, register, auth } = require('./setup');
const pushTransport = require('../../src/services/pushTransport');

const originalSend = pushTransport.sendNotification;
const calls = [];
let hotels;

before(async () => {
  hotels = await startDb();
  pushTransport.sendNotification = async (sub, payload) => {
    calls.push({ endpoint: sub.endpoint, payload: JSON.parse(payload) });
  };
});

after(async () => {
  pushTransport.sendNotification = originalSend;
  await stopDb();
});

function day(offset) {
  return new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
}

describe('leader dashboard', () => {
  test('leader imports rows, a member cannot, and a matching phone claims the card', async () => {
    const leader = await register('dash-leader@test.dev', 'Bilal');
    const member = await register('dash-member@test.dev', 'Ahmed');
    const claimer = await register('dash-claim@test.dev', 'Yusuf Account');
    const group = await request(app).post('/api/groups').set(auth(leader)).send({ name: 'Bus 1', leaderPhone: '+966500000000' });
    expect(group.status).toBe(201);
    await request(app).post('/api/groups/join').set(auth(member)).send({ code: group.body.code, phone: '+966500000099' });

    const denied = await request(app).post(`/api/groups/${group.body._id}/members/import`).set(auth(member)).send({ rows: [{ name: 'Nope' }] });
    expect(denied.status).toBe(403);

    const imported = await request(app)
      .post(`/api/groups/${group.body._id}/members/import`)
      .set(auth(leader))
      .send({
        rows: [
          { name: 'Hajra', phone: '+966501110001', gender: 'female', bus: '1', room: '2' },
          { name: 'Yusuf', phone: '+966501110002', bus: '1', room: '3' },
          { phone: 'nope' },
        ],
      });
    expect(imported.status).toBe(200);
    expect(imported.body.added).toBe(2);
    expect(imported.body.errors).toHaveLength(1);

    const seen = await request(app).get(`/api/groups/${group.body._id}`).set(auth(leader));
    const yusuf = seen.body.members.find((item) => item.displayName === 'Yusuf');
    const joined = await request(app)
      .post('/api/groups/join')
      .set(auth(claimer))
      .send({ code: group.body.code, phone: '+966 50 111 0002' });
    expect(joined.status).toBe(201);
    const mine = joined.body.members.find((item) => item.isMe);
    expect(mine.cardToken).toBe(yusuf.cardToken);
    expect(joined.body.members.filter((item) => item.displayName === 'Yusuf')).toHaveLength(1);

    const plain = await request(app).get(`/api/groups/${group.body._id}`).set(auth(member));
    const leaderRow = plain.body.members.find((item) => item.role === 'leader');
    expect(leaderRow.phone).toBeUndefined();
    expect(leaderRow.bus).toBeUndefined();
    expect(leaderRow.room).toBeUndefined();
    expect(leaderRow.progress).toBeUndefined();
  });

  test('roll call checks a scan once, rejects another group, and blocks a second open call', async () => {
    const leader = await register('roll-leader@test.dev', 'Bilal');
    const assistant = await register('roll-assistant@test.dev', 'Huda');
    const created = await request(app).post('/api/groups').set(auth(leader)).send({ name: 'Roll' });
    const id = created.body._id;
    await request(app).post('/api/groups/join').set(auth(assistant)).send({ code: created.body.code, phone: '+966501112200' });
    const assistantView = await request(app).get(`/api/groups/${id}`).set(auth(assistant));
    const assistantId = assistantView.body.members.find((item) => item.isMe)._id;
    expect((await request(app).patch(`/api/groups/${id}/members/${assistantId}`).set(auth(leader)).send({ role: 'assistant' })).status).toBe(200);

    const other = await request(app).post('/api/groups').set(auth(leader)).send({ name: 'Other' });
    const start = await request(app).post(`/api/groups/${id}/roll-calls`).set(auth(assistant)).send({ title: 'Bus to Quba' });
    expect(start.status).toBe(201);
    const rollId = start.body._id;
    const huda = start.body.missing.find((item) => item.name === 'Huda');

    const foreign = await request(app)
      .post(`/api/groups/${id}/roll-calls/${rollId}/check`)
      .set(auth(assistant))
      .send({ scan: `https://other.example/lost/${other.body.myCard.cardToken}` });
    expect(foreign.status).toBe(404);

    const leaderToken = (await request(app).get(`/api/groups/${id}`).set(auth(leader))).body.members.find((item) => item.role === 'leader').cardToken;
    const checked = await request(app)
      .post(`/api/groups/${id}/roll-calls/${rollId}/check`)
      .set(auth(assistant))
      .send({ scan: `https://umrah.example/lost/${leaderToken}` });
    expect(checked.status).toBe(200);
    expect(checked.body.checkedName).toBe('Bilal');
    expect(checked.body.presentCount).toBe(1);

    const again = await request(app).post(`/api/groups/${id}/roll-calls/${rollId}/check`).set(auth(leader)).send({ scan: leaderToken });
    expect(again.body.presentCount).toBe(1);

    const manual = await request(app).post(`/api/groups/${id}/roll-calls/${rollId}/check`).set(auth(leader)).send({ memberId: huda.memberId });
    expect(manual.body.presentCount).toBe(2);
    expect(manual.body.missing).toHaveLength(0);

    expect((await request(app).post(`/api/groups/${id}/roll-calls`).set(auth(leader)).send({ title: 'Second' })).status).toBe(409);
    const closed = await request(app).post(`/api/groups/${id}/roll-calls/${rollId}/close`).set(auth(leader));
    expect(closed.body.closedAt).toBeTruthy();
  });

  test('an announcement reaches each subscription, then the daily limit and a member are refused', async () => {
    const leader = await register('ann-leader@test.dev', 'Bilal');
    const member = await register('ann-member@test.dev', 'Ahmed');
    const group = await request(app).post('/api/groups').set(auth(leader)).send({ name: 'Announce' });
    await request(app).post('/api/groups/join').set(auth(member)).send({ code: group.body.code });
    const keys = { p256dh: 'p256dh-key', auth: 'auth-key' };
    await request(app).post('/api/notifications/subscribe').set(auth(leader)).send({ endpoint: 'https://push.example.test/ann-leader', keys });
    await request(app).post('/api/notifications/subscribe').set(auth(member)).send({ endpoint: 'https://push.example.test/ann-member', keys });

    calls.length = 0;
    const sent = await request(app).post(`/api/groups/${group.body._id}/announcements`).set(auth(leader)).send({ text: 'Bus leaves after Asr' });
    expect(sent.status).toBe(201);
    expect(sent.body.pushSent).toBe(2);
    expect(calls).toHaveLength(2);
    expect(calls[0].payload).toMatchObject({
      body: 'Bus leaves after Asr',
      tag: `group-${group.body._id}-announcement`,
      url: `/groups/${group.body._id}`,
      urgent: true,
    });

    expect((await request(app).post(`/api/groups/${group.body._id}/announcements`).set(auth(member)).send({ text: 'Hello everyone' })).status).toBe(403);
    for (let i = 0; i < 9; i += 1) {
      const extra = await request(app).post(`/api/groups/${group.body._id}/announcements`).set(auth(leader)).send({ text: `Reminder ${i} now` });
      expect(extra.status).toBe(201);
    }
    expect((await request(app).post(`/api/groups/${group.body._id}/announcements`).set(auth(leader)).send({ text: 'One more message' })).status).toBe(429);
  });

  test('shared ritual progress shows on the dashboard and disappears when sharing stops', async () => {
    const leader = await register('prog-leader@test.dev', 'Bilal');
    const member = await register('prog-member@test.dev', 'Ahmed');
    const group = await request(app).post('/api/groups').set(auth(leader)).send({ name: 'Progress' });
    await request(app).post('/api/groups/join').set(auth(member)).send({ code: group.body.code });
    expect((await request(app).patch(`/api/groups/${group.body._id}/me`).set(auth(member)).send({ shareProgress: true })).status).toBe(200);

    const makkah = hotels.find((hotel) => hotel.name === 'Swissotel Makkah');
    const trip = await request(app).post('/api/trips').set(auth(member)).send({
      people: 1,
      stays: [{ city: 'Makkah', hotelId: makkah._id, checkIn: day(-1), checkOut: day(4) }],
    });
    expect(trip.status).toBe(201);
    const ritual = await request(app).patch(`/api/trips/${trip.body._id}/ritual`).set(auth(member)).send({ ihram: true, tawafRounds: 3 });
    expect(ritual.status).toBe(200);

    const dash = await request(app).get(`/api/groups/${group.body._id}/dashboard`).set(auth(leader));
    expect(dash.status).toBe(200);
    expect(dash.body.progress.find((row) => row.name === 'Ahmed')).toMatchObject({ status: 'tawaf', tawafRounds: 3 });
    expect(dash.body.counts.sharingProgress).toBe(1);

    await request(app).patch(`/api/groups/${group.body._id}/me`).set(auth(member)).send({ shareProgress: false });
    const hidden = await request(app).get(`/api/groups/${group.body._id}/dashboard`).set(auth(leader));
    expect(hidden.body.progress.find((row) => row.name === 'Ahmed').status).toBe('hidden');
    expect((await request(app).get(`/api/groups/${group.body._id}/dashboard`).set(auth(member))).status).toBe(403);
  });
});
