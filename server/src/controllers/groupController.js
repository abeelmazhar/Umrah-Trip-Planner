const Group = require('../models/Group');
const Trip = require('../models/Trip');
const User = require('../models/User');
const PushSubscription = require('../models/PushSubscription');
const g = require('../services/groupService');
const { sendToSubscriptions } = require('../services/notificationService');
const { currentStay } = require('../services/tripService');
const { localizeHotel } = require('../services/hotelService');
const { httpError, isId, assertId, cleanString, validate } = require('../utils/http');

/* ---------------------------------------------------------------- helpers */

const myMember = (group, userId) => group.members.find((m) => String(m.userId) === String(userId));
const leaderOf = (group) => group.members.find((m) => m.role === 'leader');

async function loadGroup(req, { leaderOnly = false } = {}) {
  assertId(req.params.id, 'group id');
  const group = await Group.findById(req.params.id);
  const me = group && myMember(group, req.user.id);
  if (!me) throw httpError(404, 'Group not found');
  if (leaderOnly && me.role !== 'leader') throw httpError(403, 'Only the group leader can do this');
  return { group, me };
}

async function uniqueCode() {
  for (let i = 0; i < 5; i += 1) {
    const code = g.generateCode();
    if (!(await Group.exists({ code }))) return code;
  }
  throw httpError(503, 'Could not create a join code, please try again');
}

async function assertOwnTrip(tripId, userId) {
  if (!tripId) return undefined;
  if (!isId(tripId) || !(await Trip.exists({ _id: tripId, userId }))) throw httpError(400, 'Trip not found');
  return tripId;
}

/** Today's hotel for the group, from the leader's linked trip. */
async function groupHotel(group, now = new Date()) {
  if (!group.tripId) return { hotel: null, city: null };
  const trip = await Trip.findById(group.tripId).populate('stays.hotelId');
  const stay = trip && currentStay(trip.stays, now);
  return { hotel: stay ? localizeHotel(stay.hotelId) : null, city: stay?.city || null };
}

function presentMember(member, me, staff, now) {
  const mine = String(member._id) === String(me._id);
  const view = {
    _id: member._id,
    displayName: member.displayName,
    role: member.role,
    source: member.source || 'app',
    isMe: mine,
    location: g.locationView(member, now),
  };
  // Phones, bus, room and progress stay with the leader, assistants, and the member themselves.
  if (staff || mine) {
    view.phone = member.phone || '';
    view.gender = member.gender || '';
    view.bus = member.bus || '';
    view.room = member.room || '';
    view.note = member.note || '';
    view.shareProgress = Boolean(member.shareProgress);
    view.cardToken = member.cardToken;
  }
  if (staff) view.progress = member.progress || null;
  return view;
}

function presentAnnouncement(item) {
  return { _id: item._id, text: item.text, createdAt: item.createdAt, pushSent: item.pushSent || 0 };
}

function presentGroup(group, me, { hotel, city }, now = new Date()) {
  const isLeader = me.role === 'leader';
  const staff = isLeader || me.role === 'assistant';
  const announcements = [...(group.announcements || [])].slice(-5).reverse().map(presentAnnouncement);
  return {
    _id: group._id,
    name: group.name,
    code: group.code,
    leaderPhone: group.leaderPhone,
    tripId: isLeader ? group.tripId || null : undefined,
    isLeader,
    isAssistant: me.role === 'assistant',
    hotel: hotel ? { ...hotel, city } : null,
    members: group.members.map((member) => presentMember(member, me, staff, now)),
    meetingPoints: g.sortMeetingPoints(group.meetingPoints, now),
    announcements,
    myCard: g.buildLostCard({ group, member: me, leader: leaderOf(group), hotel, city, now }),
    mySharing: g.isSharing(me, now) ? { until: me.sharingUntil } : null,
  };
}

async function sendGroup(res, group, me, status = 200) {
  res.status(status).json(presentGroup(group, me, await groupHotel(group)));
}

/* ---------------------------------------------------------------- handlers */

// POST /api/groups  { name, leaderPhone?, tripId?, displayName? }
async function createGroup(req, res) {
  const name = cleanString(req.body?.name, 80);
  if (!name) throw httpError(400, 'Group name is required');
  const leaderPhone = validate(() => g.parsePhone(req.body?.leaderPhone));
  const user = await User.findById(req.user.id);
  const group = await Group.create({
    name,
    code: await uniqueCode(),
    leaderId: req.user.id,
    leaderPhone,
    tripId: await assertOwnTrip(req.body?.tripId, req.user.id),
    members: [
      {
        userId: req.user.id,
        displayName: cleanString(req.body?.displayName, 80) || user.name,
        phone: leaderPhone,
        role: 'leader',
        cardToken: g.newCardToken(),
      },
    ],
  });
  await sendGroup(res, group, group.members[0], 201);
}

// GET /api/groups — groups I lead or belong to
async function listGroups(req, res) {
  const now = new Date();
  const groups = await Group.find({ 'members.userId': req.user.id }).sort({ updatedAt: -1 });
  res.json(
    groups.map((group) => {
      const me = myMember(group, req.user.id);
      return {
        _id: group._id,
        name: group.name,
        code: group.code,
        isLeader: me.role === 'leader',
        membersCount: group.members.length,
        sharingCount: group.members.filter((m) => g.isSharing(m, now)).length,
        nextMeetingPoint: g.sortMeetingPoints(group.meetingPoints, now)[0] || null,
      };
    })
  );
}

// GET /api/groups/:id
async function getGroup(req, res) {
  const { group, me } = await loadGroup(req);
  await sendGroup(res, group, me);
}

// PATCH /api/groups/:id  (leader)  { name?, leaderPhone?, tripId? }
async function updateGroup(req, res) {
  const { group, me } = await loadGroup(req, { leaderOnly: true });
  const { name, leaderPhone, tripId } = req.body || {};
  if (name !== undefined) {
    group.name = cleanString(name, 80);
    if (!group.name) throw httpError(400, 'Group name is required');
  }
  if (leaderPhone !== undefined) group.leaderPhone = validate(() => g.parsePhone(leaderPhone));
  if (tripId !== undefined) group.tripId = tripId ? await assertOwnTrip(tripId, req.user.id) : undefined;
  await group.save();
  await sendGroup(res, group, me);
}

// DELETE /api/groups/:id  (leader)
async function deleteGroup(req, res) {
  const { group } = await loadGroup(req, { leaderOnly: true });
  await group.deleteOne();
  res.status(204).end();
}

// POST /api/groups/:id/code  (leader) — new join code; the old one stops working
async function regenerateCode(req, res) {
  const { group } = await loadGroup(req, { leaderOnly: true });
  group.code = await uniqueCode();
  await group.save();
  res.json({ code: group.code });
}

// POST /api/groups/join  { code, displayName?, phone? }
async function joinGroup(req, res) {
  const code = g.normalizeCode(req.body?.code);
  if (code.length !== g.CODE_LENGTH) throw httpError(400, `Join code must have ${g.CODE_LENGTH} characters`);
  const group = await Group.findOne({ code });
  if (!group) throw httpError(404, 'No group found with this code');

  let me = myMember(group, req.user.id);
  const phone = validate(() => g.parsePhone(req.body?.phone));
  // Same phone as a printed import: attach this account and keep the card token.
  const claim = !me && g.claimableImport(group.members, phone);
  if (claim) {
    claim.userId = req.user.id;
    const name = cleanString(req.body?.displayName, 80);
    if (name) claim.displayName = name;
    if (phone) claim.phone = phone;
    await group.save();
    me = claim;
  } else if (!me) {
    if (group.members.length >= g.LIMITS.members) throw httpError(400, 'This group is full');
    const user = await User.findById(req.user.id);
    group.members.push({
      userId: req.user.id,
      displayName: cleanString(req.body?.displayName, 80) || user.name,
      phone,
      cardToken: g.newCardToken(),
    });
    await group.save();
    me = myMember(group, req.user.id);
  }
  await sendGroup(res, group, me, 201);
}

// PATCH /api/groups/:id/me  { displayName?, phone?, shareProgress? }
async function updateMe(req, res) {
  const { group, me } = await loadGroup(req);
  const { displayName, phone, shareProgress } = req.body || {};
  if (displayName !== undefined) {
    me.displayName = cleanString(displayName, 80);
    if (!me.displayName) throw httpError(400, 'Name is required');
  }
  if (phone !== undefined) me.phone = validate(() => g.parsePhone(phone));
  if (shareProgress !== undefined) {
    if (typeof shareProgress !== 'boolean') throw httpError(400, 'shareProgress must be true or false');
    me.shareProgress = shareProgress;
    if (!shareProgress) me.progress = undefined;
  }
  await group.save();
  await sendGroup(res, group, me);
}

// DELETE /api/groups/:id/members/:memberId — leader removes someone, or a member leaves
async function removeMember(req, res) {
  const { group, me } = await loadGroup(req);
  const target = isId(req.params.memberId) && group.members.id(req.params.memberId);
  if (!target) throw httpError(404, 'Member not found');
  const self = String(target._id) === String(me._id);
  if (!self && !g.canManage(me, 'removeMember')) throw httpError(403, 'Only the group leader can remove members');
  if (target.role === 'leader') throw httpError(400, 'The leader cannot leave; delete the group instead');
  target.deleteOne();
  await group.save();
  res.status(204).end();
}

// POST /api/groups/:id/meeting-points  (leader)  { title, place, time?, note? }
async function addMeetingPoint(req, res) {
  const { group, me } = await loadGroup(req, { leaderOnly: true });
  if (group.meetingPoints.length >= g.LIMITS.meetingPoints) throw httpError(400, 'Too many meeting points');
  group.meetingPoints.push(validate(() => g.parseMeetingPoint(req.body)));
  await group.save();
  await sendGroup(res, group, me, 201);
}

// DELETE /api/groups/:id/meeting-points/:pointId  (leader)
async function deleteMeetingPoint(req, res) {
  const { group, me } = await loadGroup(req, { leaderOnly: true });
  const point = isId(req.params.pointId) && group.meetingPoints.id(req.params.pointId);
  if (!point) throw httpError(404, 'Meeting point not found');
  point.deleteOne();
  await group.save();
  await sendGroup(res, group, me);
}

// PUT /api/groups/:id/location  { lat, lng, accuracy?, minutes? }
// With `minutes`: start sharing for that long. Without: update the position while sharing is on.
async function shareLocation(req, res) {
  const { group, me } = await loadGroup(req);
  const now = new Date();
  const position = validate(() => g.parseLocation(req.body));
  if (req.body?.minutes !== undefined) {
    const minutes = validate(() => g.parseShareMinutes(req.body.minutes));
    me.sharingUntil = new Date(now.getTime() + minutes * 60000);
  } else if (!me.sharingUntil || me.sharingUntil <= now) {
    throw httpError(409, 'Location sharing is off');
  }
  me.location = { ...position, updatedAt: now };
  await group.save();
  res.json({ until: me.sharingUntil });
}

// DELETE /api/groups/:id/location — stop sharing and forget the last position
async function stopLocation(req, res) {
  const { group, me } = await loadGroup(req);
  me.sharingUntil = undefined;
  me.location = undefined;
  await group.save();
  res.status(204).end();
}

function requireAction(me, action, message) {
  if (!g.canManage(me, action)) throw httpError(403, message);
}

function keepLast(list, max) {
  if (list.length > max) list.splice(0, list.length - max);
}

function rollPayload(roll, members) {
  return { _id: roll._id, title: roll.title, closedAt: roll.closedAt || null, ...g.rollCallView(roll, members) };
}

function clientOrigin(req) {
  const fromEnv = (process.env.CLIENT_ORIGIN || '').split(',')[0].trim();
  return req.get('origin') || fromEnv || '';
}

// POST /api/groups/:id/members/import  (leader)  { rows }
async function importMembers(req, res) {
  const { group, me } = await loadGroup(req);
  requireAction(me, 'import', 'Only the group leader can import members');
  if (!Array.isArray(req.body?.rows)) throw httpError(400, 'rows must be a list');
  const parsed = validate(() => g.parseImportRows(req.body.rows));
  const duplicateRows = new Set(g.findDuplicates(group.members, parsed.valid).map((row) => row.row));
  const seen = new Set(group.members.map((member) => g.phoneDigits(member.phone)).filter(Boolean));
  let added = 0;
  let skipped = 0;
  parsed.valid.forEach((row) => {
    const key = g.phoneDigits(row.phone);
    if (duplicateRows.has(row.row) || (key && seen.has(key))) {
      skipped += 1;
      return;
    }
    if (group.members.length >= g.LIMITS.members) throw httpError(400, 'This group is full');
    group.members.push({
      displayName: row.name,
      phone: row.phone,
      gender: row.gender || undefined,
      bus: row.bus,
      room: row.room,
      note: row.note,
      source: 'import',
      role: 'member',
      cardToken: g.newCardToken(),
    });
    if (key) seen.add(key);
    added += 1;
  });
  await group.save();
  res.json({ added, skipped, errors: parsed.errors });
}

// PATCH /api/groups/:id/members/:memberId  (leader)
async function updateMember(req, res) {
  const { group, me } = await loadGroup(req);
  requireAction(me, 'setRole', 'Only the group leader can change members');
  const target = isId(req.params.memberId) && group.members.id(req.params.memberId);
  if (!target) throw httpError(404, 'Member not found');
  const { role, bus, room, note, displayName, phone } = req.body || {};
  if (role !== undefined) {
    if (target.role === 'leader') throw httpError(400, 'The leader role cannot be changed here');
    if (role !== 'assistant' && role !== 'member') throw httpError(400, 'Role must be assistant or member');
    target.role = role;
  }
  if (bus !== undefined) target.bus = cleanString(bus, 20);
  if (room !== undefined) target.room = cleanString(room, 20);
  if (note !== undefined) target.note = cleanString(note, 120);
  if (displayName !== undefined) {
    target.displayName = cleanString(displayName, 80);
    if (!target.displayName) throw httpError(400, 'Name is required');
  }
  if (phone !== undefined) target.phone = validate(() => g.parsePhone(phone));
  await group.save();
  await sendGroup(res, group, me);
}

// GET /api/groups/:id/members/export.csv  (leader)
async function exportMembers(req, res) {
  const { group, me } = await loadGroup(req);
  requireAction(me, 'import', 'Only the group leader can export members');
  const body = g.membersCsv(group.members, clientOrigin(req));
  res.set('Content-Type', 'text/csv; charset=utf-8');
  res.set('Content-Disposition', 'attachment; filename="group-members.csv"');
  res.send(body);
}

// POST /api/groups/:id/roll-calls  (leader or assistant)  { title }
async function startRollCall(req, res) {
  const { group, me } = await loadGroup(req);
  requireAction(me, 'rollCall', 'Only the leader or an assistant can start a roll call');
  const title = cleanString(req.body?.title, 80);
  if (!title) throw httpError(400, 'Roll call title is required');
  if ((group.rollCalls || []).some((roll) => !roll.closedAt)) throw httpError(409, 'A roll call is already open');
  group.rollCalls.push({ title, createdBy: me._id, createdAt: new Date(), checks: [] });
  keepLast(group.rollCalls, g.LIMITS.rollCalls);
  await group.save();
  const roll = group.rollCalls[group.rollCalls.length - 1];
  res.status(201).json(rollPayload(roll, group.members));
}

function loadRoll(group, rollId) {
  assertId(rollId, 'roll call id');
  const roll = group.rollCalls.id(rollId);
  if (!roll) throw httpError(404, 'Roll call not found');
  return roll;
}

// POST /api/groups/:id/roll-calls/:rollId/check  { scan } or { memberId }
async function checkRollCall(req, res) {
  const { group, me } = await loadGroup(req);
  requireAction(me, 'rollCall', 'Only the leader or an assistant can take attendance');
  const roll = loadRoll(group, req.params.rollId);
  let member;
  let method = 'manual';
  if (req.body?.scan) {
    method = 'qr';
    const token = g.cardTokenFromScan(req.body.scan);
    if (!token) throw httpError(400, 'That QR code is not a lost card');
    member = group.members.find((item) => item.cardToken === token);
    if (!member) throw httpError(404, 'This card is not from this group');
  } else if (req.body?.memberId) {
    assertId(req.body.memberId, 'member id');
    member = group.members.id(req.body.memberId);
    if (!member) throw httpError(404, 'Member not found');
  } else {
    throw httpError(400, 'Scan a card or choose a member');
  }
  try {
    g.applyCheck(roll, member._id, method, me._id, new Date());
  } catch (err) {
    throw httpError(400, err.message);
  }
  await group.save();
  res.json({ ...rollPayload(roll, group.members), checkedName: member.displayName });
}

// DELETE /api/groups/:id/roll-calls/:rollId/check/:memberId
async function undoCheck(req, res) {
  const { group, me } = await loadGroup(req);
  requireAction(me, 'rollCall', 'Only the leader or an assistant can take attendance');
  const roll = loadRoll(group, req.params.rollId);
  if (roll.closedAt) throw httpError(400, 'Roll call is closed');
  const index = (roll.checks || []).findIndex((item) => String(item.memberId) === String(req.params.memberId));
  if (index >= 0) roll.checks.splice(index, 1);
  await group.save();
  res.json(rollPayload(roll, group.members));
}

// POST /api/groups/:id/roll-calls/:rollId/close
async function closeRollCall(req, res) {
  const { group, me } = await loadGroup(req);
  requireAction(me, 'rollCall', 'Only the leader or an assistant can close a roll call');
  const roll = loadRoll(group, req.params.rollId);
  if (!roll.closedAt) roll.closedAt = new Date();
  await group.save();
  res.json(rollPayload(roll, group.members));
}

// GET /api/groups/:id/roll-calls/:rollId
async function getRollCall(req, res) {
  const { group, me } = await loadGroup(req);
  requireAction(me, 'rollCall', 'Only the leader or an assistant can see a roll call');
  res.json(rollPayload(loadRoll(group, req.params.rollId), group.members));
}

// POST /api/groups/:id/announcements  (leader)  { text }
async function sendAnnouncement(req, res) {
  const { group, me } = await loadGroup(req);
  requireAction(me, 'announce', 'Only the group leader can send an announcement');
  const text = validate(() => g.parseAnnouncement(req.body?.text));
  const now = new Date();
  if (g.announcementsOnDay(group.announcements, now) >= g.LIMITS.announcementsPerDay) {
    throw httpError(429, 'Announcement limit reached for today');
  }
  group.announcements.push({ text, createdAt: now, sentBy: me._id, pushSent: 0 });
  keepLast(group.announcements, g.LIMITS.announcements);
  await group.save();
  const item = group.announcements[group.announcements.length - 1];
  const userIds = group.members.map((member) => member.userId).filter(Boolean);
  const subs = userIds.length ? await PushSubscription.find({ userId: { $in: userIds } }) : [];
  const result = await sendToSubscriptions(subs, {
    title: group.name,
    body: text,
    url: `/groups/${group._id}`,
    tag: `group-${group._id}-announcement`,
    urgent: true,
    key: `announcement:${item._id}`,
  });
  item.pushSent = result.delivered;
  await group.save();
  res.status(201).json(presentAnnouncement(item));
}

// GET /api/groups/:id/announcements
async function listAnnouncements(req, res) {
  const { group } = await loadGroup(req);
  const items = [...(group.announcements || [])].reverse().map(presentAnnouncement);
  res.json(items);
}

// GET /api/groups/:id/dashboard  (leader or assistant)
async function getDashboard(req, res) {
  const { group, me } = await loadGroup(req);
  requireAction(me, 'rollCall', 'Only the leader or an assistant can open the dashboard');
  const now = new Date();
  const open = (group.rollCalls || []).find((roll) => !roll.closedAt) || null;
  const last = group.rollCalls?.length ? group.rollCalls[group.rollCalls.length - 1] : null;
  res.json({
    counts: g.dashboardCounts(group.members, now),
    openRollCall: open ? rollPayload(open, group.members) : null,
    lastRollCall: last ? rollPayload(last, group.members) : null,
    progress: g.progressView(group.members),
    announcements: [...(group.announcements || [])].slice(-5).reverse().map(presentAnnouncement),
  });
}

// GET /api/lost/:token (public) — what the QR code on a lost card opens
async function getLostCard(req, res) {
  const token = String(req.params.token || '');
  const group = /^[a-f0-9]{32}$/.test(token) && (await Group.findOne({ 'members.cardToken': token }));
  if (!group) throw httpError(404, 'Card not found');
  const member = group.members.find((m) => m.cardToken === token);
  const { hotel, city } = await groupHotel(group);
  const { cardToken, ...card } = g.buildLostCard({ group, member, leader: leaderOf(group), hotel, city });
  res.json(card);
}

module.exports = {
  createGroup,
  listGroups,
  getGroup,
  updateGroup,
  deleteGroup,
  regenerateCode,
  joinGroup,
  updateMe,
  removeMember,
  addMeetingPoint,
  deleteMeetingPoint,
  shareLocation,
  stopLocation,
  getLostCard,
  importMembers,
  updateMember,
  exportMembers,
  startRollCall,
  checkRollCall,
  undoCheck,
  closeRollCall,
  getRollCall,
  sendAnnouncement,
  listAnnouncements,
  getDashboard,
};
