/**
 * Group mode: pure helpers for join codes, input validation, live-location sharing
 * and the lost-pilgrim card. No database access here, so everything is unit-testable.
 */
const crypto = require('crypto');
const { riyadhDay } = require('../utils/riyadh');

// No 0/O, 1/I/L: easy to read aloud and type from a printed card.
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 6;
const SHARE_MINUTES = [15, 30, 60, 120];
const STALE_AFTER_MS = 5 * 60 * 1000;
const LIMITS = { members: 250, meetingPoints: 30, rollCalls: 20, announcements: 50, announcementsPerDay: 10, importRows: 250 };

function generateCode(randomBytes = crypto.randomBytes) {
  const bytes = randomBytes(CODE_LENGTH);
  return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
}

/** "abc-23 4" → "ABC234" */
const normalizeCode = (input) => String(input || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

const newCardToken = () => crypto.randomBytes(16).toString('hex');

/** Accepts international formats like "+966 50 123 4567"; returns '' for empty. Throws if invalid. */
function parsePhone(value) {
  if (value === undefined || value === null || String(value).trim() === '') return '';
  const phone = String(value).trim().replace(/\s+/g, ' ');
  const digits = phone.replace(/\D/g, '');
  if (!/^\+?[\d\s()-]+$/.test(phone) || digits.length < 7 || digits.length > 15) {
    throw new Error('Phone number looks invalid');
  }
  return phone;
}

function parseLocation({ lat, lng, accuracy } = {}) {
  const la = Number(lat);
  const ln = Number(lng);
  if (!Number.isFinite(la) || la < -90 || la > 90 || !Number.isFinite(ln) || ln < -180 || ln > 180) {
    throw new Error('Invalid coordinates');
  }
  const acc = Number(accuracy);
  return { lat: la, lng: ln, accuracy: Number.isFinite(acc) && acc >= 0 ? Math.round(acc) : null };
}

function parseShareMinutes(minutes) {
  const m = Number(minutes);
  if (!SHARE_MINUTES.includes(m)) throw new Error(`Share for one of: ${SHARE_MINUTES.join(', ')} minutes`);
  return m;
}

const isSharing = (member, now = new Date()) =>
  Boolean(member.sharingUntil && new Date(member.sharingUntil) > now && member.location?.updatedAt);

/** What other members may see of someone's location (null when not sharing). */
function locationView(member, now = new Date()) {
  if (!isSharing(member, now)) return null;
  const { lat, lng, accuracy, updatedAt } = member.location;
  return {
    lat,
    lng,
    accuracy,
    updatedAt,
    until: member.sharingUntil,
    stale: now - new Date(updatedAt) > STALE_AFTER_MS,
  };
}

function parseMeetingPoint({ title, place, time, note } = {}) {
  const clean = (v, max) => String(v ?? '').trim().slice(0, max);
  const point = { title: clean(title, 80), place: clean(place, 120), note: clean(note, 200) };
  if (!point.title || !point.place) throw new Error('Meeting point needs a title and a place');
  if (time) {
    const d = new Date(time);
    if (Number.isNaN(d.getTime())) throw new Error('Invalid meeting time');
    point.time = d;
  }
  return point;
}

/** Upcoming meeting points first (soonest first), then ones without a time, then past ones. */
function sortMeetingPoints(points = [], now = new Date()) {
  const rank = (p) => (!p.time ? 1 : new Date(p.time) >= now ? 0 : 2);
  return [...points].sort((a, b) => rank(a) - rank(b) || new Date(a.time || 0) - new Date(b.time || 0));
}

/** Everything printed on a member's lost card. `hotel` is a localized hotel (or null). */
function buildLostCard({ group, member, leader, hotel, city, now = new Date() }) {
  const next = sortMeetingPoints(group.meetingPoints, now)[0];
  return {
    name: member.displayName,
    phone: member.phone || '',
    groupName: group.name,
    leader: { name: leader?.displayName || '', phone: group.leaderPhone || leader?.phone || '' },
    hotel: hotel
      ? { name: hotel.name, nameAr: hotel.nameAr, addressAr: hotel.addressAr, city: city || hotel.city }
      : null,
    meetingPoint: next ? { title: next.title, place: next.place, time: next.time || null } : null,
    cardToken: member.cardToken,
  };
}

const COLUMNS = [
  ['name', ['name', 'الاسم']],
  ['phone', ['phone', 'الهاتف']],
  ['gender', ['gender', 'الجنس']],
  ['bus', ['bus', 'الحافلة']],
  ['room', ['room', 'الغرفة']],
  ['note', ['note', 'ملاحظة']],
];

const GENDER = { male: 'male', m: 'male', ذكر: 'male', female: 'female', f: 'female', أنثى: 'female' };

const MANAGE = {
  import: ['leader'],
  rollCall: ['leader', 'assistant'],
  announce: ['leader'],
  removeMember: ['leader'],
  setRole: ['leader'],
};

/** Digits only, so "+966 50 111 2233" matches "966501112233". */
function phoneDigits(phone) {
  return String(phone || '').replace(/\D/g, '');
}

function columnOf(key) {
  const raw = String(key || '').trim().toLowerCase();
  const hit = COLUMNS.find(([, words]) => words.some((word) => raw === word || raw.includes(word)));
  return hit ? hit[0] : null;
}

function rowFields(row) {
  const fields = {};
  Object.entries(row || {}).forEach(([key, value]) => {
    const column = columnOf(key);
    if (column && fields[column] === undefined) fields[column] = String(value ?? '').trim();
  });
  return fields;
}

/** CSV rows already parsed into objects. Returns valid people and a row error for each bad line. */
function parseImportRows(rows) {
  if (!Array.isArray(rows)) throw new Error('rows must be a list');
  if (rows.length > LIMITS.importRows) throw new Error('At most 250 rows');
  const valid = [];
  const errors = [];
  rows.forEach((row, index) => {
    const number = index + 1;
    const fields = rowFields(row);
    if (!fields.name && !fields.phone && !fields.gender && !fields.bus && !fields.room && !fields.note) return;
    if (!fields.name) {
      errors.push({ row: number, message: 'Name is required' });
      return;
    }
    let phone = '';
    try {
      phone = parsePhone(fields.phone);
    } catch (err) {
      errors.push({ row: number, message: err.message });
      return;
    }
    let gender = '';
    if (fields.gender) {
      gender = GENDER[fields.gender.toLowerCase()] || GENDER[fields.gender];
      if (!gender) {
        errors.push({ row: number, message: 'Gender must be male or female' });
        return;
      }
    }
    valid.push({
      row: number,
      name: fields.name.slice(0, 80),
      phone,
      gender,
      bus: (fields.bus || '').slice(0, 20),
      room: (fields.room || '').slice(0, 20),
      note: (fields.note || '').slice(0, 120),
    });
  });
  return { valid, errors };
}

/** Rows whose phone is already on a member of this group. */
function findDuplicates(existingMembers, rows) {
  const taken = new Set((existingMembers || []).map((member) => phoneDigits(member.phone)).filter(Boolean));
  return (rows || []).filter((row) => {
    const key = phoneDigits(row.phone);
    return Boolean(key && taken.has(key));
  });
}

/** Imported place with no account yet and this phone, so a join can claim the printed card. */
function claimableImport(members, phone) {
  const key = phoneDigits(phone);
  if (!key) return null;
  return (members || []).find((member) => !member.userId && member.source === 'import' && phoneDigits(member.phone) === key) || null;
}

/** Full lost-card URL, a path, or the bare token. The host is ignored. */
function cardTokenFromScan(text) {
  const value = String(text || '').trim();
  if (/^[a-f0-9]{32}$/i.test(value)) return value.toLowerCase();
  const match = value.match(/\/lost\/([a-f0-9]{32})(?=[/?#]|$)/i);
  return match ? match[1].toLowerCase() : null;
}

function personOf(member) {
  return {
    memberId: member._id,
    name: member.displayName,
    phone: member.phone || '',
    bus: member.bus || '',
    room: member.room || '',
    role: member.role,
  };
}

/** Who is on the bus and who is not. Members no longer in the group are left out. */
function rollCallView(rollCall, members) {
  const checked = new Set((rollCall.checks || []).map((check) => String(check.memberId)));
  const people = (members || [])
    .filter((member) => ['leader', 'assistant', 'member'].includes(member.role))
    .map(personOf);
  const byName = (a, b) => String(a.name).localeCompare(String(b.name));
  const present = people.filter((person) => checked.has(String(person.memberId))).sort(byName);
  const missing = people.filter((person) => !checked.has(String(person.memberId))).sort(byName);
  return { present, missing, total: people.length, presentCount: present.length };
}

/** Adds one check. A second check for the same member does nothing. */
function applyCheck(rollCall, memberId, method, by, now) {
  if (rollCall.closedAt) throw new Error('Roll call is closed');
  const id = String(memberId);
  const checks = rollCall.checks || [];
  if (checks.some((check) => String(check.memberId) === id)) return rollCall;
  checks.push({ memberId, at: now, method, by });
  rollCall.checks = checks;
  return rollCall;
}

function progressStatus(progress) {
  const tawaf = progress.tawafRounds || 0;
  const sai = progress.saiRounds || 0;
  if (progress.halq || (tawaf >= 7 && sai >= 7)) return 'done';
  if (tawaf >= 7) return 'sai';
  if (tawaf > 0 || sai > 0) return 'tawaf';
  return 'not-started';
}

/** Shared ritual progress. Members who have not opted in stay hidden. */
function progressView(members) {
  return (members || []).map((member) => {
    if (!member.shareProgress) return { memberId: member._id, name: member.displayName, status: 'hidden' };
    const progress = member.progress || {};
    return {
      memberId: member._id,
      name: member.displayName,
      tawafRounds: progress.tawafRounds || 0,
      saiRounds: progress.saiRounds || 0,
      halq: Boolean(progress.halq),
      status: progressStatus(progress),
      updatedAt: progress.updatedAt || null,
    };
  });
}

function parseAnnouncement(text) {
  const clean = String(text || '').trim();
  if (clean.length < 2 || clean.length > 280) throw new Error('Announcement must be 2–280 characters');
  return clean;
}

/** One place for leader and assistant permissions. */
function canManage(member, action) {
  return (MANAGE[action] || []).includes(member?.role);
}

/** The ritual fields copied onto a member who opted in. */
function progressFromRitual(ritual = {}, now) {
  return {
    tawafRounds: ritual.tawafRounds || 0,
    saiRounds: ritual.saiRounds || 0,
    halq: Boolean(ritual.halq),
    completedUmrahs: ritual.completedUmrahs || 0,
    updatedAt: now,
  };
}

function dashboardCounts(members, now = new Date()) {
  const list = members || [];
  return {
    members: list.length,
    withApp: list.filter((member) => member.userId).length,
    imported: list.filter((member) => member.source === 'import').length,
    sharingLocation: list.filter((member) => isSharing(member, now)).length,
    sharingProgress: list.filter((member) => member.shareProgress).length,
  };
}

function announcementsOnDay(announcements, now) {
  const day = riyadhDay(now);
  return (announcements || []).filter((item) => item.createdAt && riyadhDay(new Date(item.createdAt)) === day).length;
}

function csvCell(value) {
  const text = String(value ?? '');
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** name, phone, bus, room, and the lost-card link for printing badges. */
function membersCsv(members, origin) {
  const root = String(origin || '').replace(/\/$/, '');
  const lines = ['name,phone,bus,room,lostCard'];
  (members || []).forEach((member) => {
    lines.push([member.displayName, member.phone || '', member.bus || '', member.room || '', `${root}/lost/${member.cardToken}`].map(csvCell).join(','));
  });
  return `${lines.join('\n')}\n`;
}

module.exports = {
  CODE_ALPHABET,
  CODE_LENGTH,
  SHARE_MINUTES,
  LIMITS,
  generateCode,
  normalizeCode,
  newCardToken,
  parsePhone,
  parseLocation,
  parseShareMinutes,
  isSharing,
  locationView,
  parseMeetingPoint,
  sortMeetingPoints,
  buildLostCard,
  phoneDigits,
  parseImportRows,
  findDuplicates,
  claimableImport,
  cardTokenFromScan,
  rollCallView,
  applyCheck,
  progressView,
  parseAnnouncement,
  canManage,
  progressFromRitual,
  dashboardCounts,
  announcementsOnDay,
  membersCsv,
};
