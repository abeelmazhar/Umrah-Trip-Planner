const COLUMNS = [
  ['name', ['name', 'الاسم']],
  ['phone', ['phone', 'الهاتف']],
  ['gender', ['gender', 'الجنس']],
  ['bus', ['bus', 'الحافلة']],
  ['room', ['room', 'الغرفة']],
  ['note', ['note', 'ملاحظة']],
];

const GENDER = { male: 'male', m: 'male', ذكر: 'male', female: 'female', f: 'female', أنثى: 'female' };

function columnOf(key) {
  const raw = String(key || '').trim().toLowerCase();
  const hit = COLUMNS.find(([, words]) => words.some((word) => raw === word || raw.includes(word)));
  return hit ? hit[0] : null;
}

function digits(phone) {
  return String(phone || '').replace(/\D/g, '');
}

function fieldsOf(row) {
  const fields = {};
  Object.entries(row || {}).forEach(([key, value]) => {
    const column = columnOf(key);
    if (column && fields[column] === undefined) fields[column] = String(value ?? '').trim();
  });
  return fields;
}

/** Preview parsed CSV rows before the leader confirms the import. */
export function previewImport(rows, members) {
  const taken = new Set((members || []).map((member) => digits(member.phone)).filter(Boolean));
  const seen = new Set();
  const ready = [];
  const issues = [];
  const duplicates = [];
  (rows || []).forEach((row, index) => {
    const number = index + 1;
    const fields = fieldsOf(row);
    if (!fields.name && !fields.phone && !fields.gender && !fields.bus && !fields.room && !fields.note) return;
    const base = { row: number, name: fields.name || '', phone: fields.phone || '', bus: fields.bus || '', room: fields.room || '' };
    if (!fields.name) {
      issues.push({ ...base, code: 'name' });
      return;
    }
    const count = digits(fields.phone).length;
    if (fields.phone && (count < 7 || count > 15 || !/^\+?[\d\s()-]+$/.test(fields.phone))) {
      issues.push({ ...base, code: 'phone' });
      return;
    }
    let gender = '';
    if (fields.gender) {
      gender = GENDER[fields.gender.toLowerCase()] || GENDER[fields.gender];
      if (!gender) {
        issues.push({ ...base, code: 'gender' });
        return;
      }
    }
    const key = digits(fields.phone);
    if (key && (taken.has(key) || seen.has(key))) {
      duplicates.push({ ...base, duplicate: true });
      return;
    }
    if (key) seen.add(key);
    ready.push({ name: fields.name, phone: fields.phone || '', gender, bus: fields.bus || '', room: fields.room || '', note: fields.note || '' });
    duplicates.push({ ...base, ok: true });
  });
  return {
    ready,
    issues,
    duplicates: duplicates.filter((item) => item.duplicate),
    table: [...issues, ...duplicates],
  };
}
