const { describe, test, before, after } = require('node:test');
const { expect } = require('./expect');
const { app, request, startDb, stopDb, register, auth } = require('./setup');

let token;
let other;
let makkahHotel;
let madinahHotel;
let tripId;

const tripBody = () => ({
  people: 2,
  originRegion: 'south-asia',
  homeCurrency: 'SAR',
  stays: [
    { city: 'Madinah', hotelId: madinahHotel._id, checkIn: '2027-01-10', checkOut: '2027-01-13' },
    { city: 'Makkah', hotelId: makkahHotel._id, checkIn: '2027-01-13', checkOut: '2027-01-16' },
  ],
  transferModes: ['train'],
});

before(async () => {
  const hotels = await startDb();
  makkahHotel = hotels.find((hotel) => hotel.city === 'Makkah');
  madinahHotel = hotels.find((hotel) => hotel.city === 'Madinah');
  token = await register('ziyarat@test.dev');
  other = await register('other-ziyarat@test.dev');
  const created = await request(app).post('/api/trips').set(auth(token)).send(tripBody());
  tripId = created.body._id;
});

after(stopDb);

describe('public ziyarat routes', () => {
  test('lists Madinah places with an open status', async () => {
    const res = await request(app).get('/api/ziyarat').query({ city: 'Madinah', date: '2027-01-11' });
    expect(res.status).toBe(200);
    const ids = res.body.places.map((place) => place.id);
    expect(res.body.start.id).toBe('nabawi');
    expect(ids).toEqual(expect.arrayContaining(['quba']));
    expect(ids.includes('nabawi')).toBe(false);
    expect(res.body.places.every((place) => place.open.status)).toBe(true);
  });

  test('rejects a bad date and a bad location', async () => {
    expect((await request(app).get('/api/ziyarat').query({ city: 'Madinah', date: 'tomorrow' })).status).toBe(400);
    const outside = await request(app).get('/api/ziyarat/route').query({
      city: 'Madinah',
      places: 'quba',
      fromLat: 51.5,
      fromLng: -0.1,
    });
    expect(outside.status).toBe(400);
  });

  test('plans a route from the Haram when no location is given', async () => {
    const res = await request(app).get('/api/ziyarat/route').query({ city: 'Madinah', places: 'quba,uhud' });
    expect(res.status).toBe(200);
    expect(res.body.stops).toHaveLength(2);
    expect(res.body.mapsUrl).toMatch(/^https:\/\/www\.google\.com\/maps\/dir\//);
    expect(res.body.totalMinutes).toBe(res.body.driveMinutes + res.body.visitMinutes);
  });
});

describe('saved ziyarat plans', () => {
  test('saves a plan for the owner', async () => {
    const res = await request(app).put(`/api/trips/${tripId}/ziyarat`).set(auth(token)).send({
      plans: [{ day: '2027-01-11', city: 'Madinah', placeIds: ['quba', 'uhud'] }],
    });
    expect(res.status).toBe(200);
    expect(res.body.ziyarat).toHaveLength(1);
    expect(res.body.ziyarat[0].placeIds).toEqual(['quba', 'uhud']);
  });

  test('rejects a day outside the trip or the wrong city', async () => {
    const outside = await request(app).put(`/api/trips/${tripId}/ziyarat`).set(auth(token)).send({
      plans: [{ day: '2027-02-01', city: 'Madinah', placeIds: ['quba'] }],
    });
    expect(outside.status).toBe(400);
    const wrongCity = await request(app).put(`/api/trips/${tripId}/ziyarat`).set(auth(token)).send({
      plans: [{ day: '2027-01-11', city: 'Makkah', placeIds: ['mina'] }],
    });
    expect(wrongCity.status).toBe(400);
  });

  test('hides the plan from another user', async () => {
    const res = await request(app).put(`/api/trips/${tripId}/ziyarat`).set(auth(other)).send({ plans: [] });
    expect(res.status).toBe(404);
  });
});
