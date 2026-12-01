const g = require('../src/services/groupService');

const NOW = new Date('2026-12-01T12:00:00Z');
const TOKEN = 'a'.repeat(32);

describe('parseImportRows', () => {
  test('reads English and Arabic headers and gender words', () => {
    const parsed = g.parseImportRows([
      { Name: ' Ahmed Khan ', Phone: '+966 50 111 2233', Gender: 'Male', Bus: '1', Room: '12', Note: ' wheelchair ' },
      { الاسم: 'فاطمة', الهاتف: '', الجنس: 'أنثى', الحافلة: '2', الغرفة: '4', ملاحظة: '' },
      { name: 'Ali', gender: 'ذكر' },
      { name: 'Sara', gender: 'f' },
    ]);
    expect(parsed.errors).toEqual([]);
    expect(parsed.valid.map((row) => [row.name, row.gender])).toEqual([
      ['Ahmed Khan', 'male'],
      ['فاطمة', 'female'],
      ['Ali', 'male'],
      ['Sara', 'female'],
    ]);
    expect(parsed.valid[0]).toMatchObject({ phone: '+966 50 111 2233', bus: '1', room: '12', note: 'wheelchair' });
  });

  test('skips empty rows and reports the row number for a missing name or a bad phone', () => {
    const parsed = g.parseImportRows([
      { name: '', phone: '', gender: '' },
      { phone: '+966501112233' },
      { name: 'No number', phone: 'abc' },
    ]);
    expect(parsed.valid).toEqual([]);
    expect(parsed.errors).toEqual([
      { row: 2, message: 'Name is required' },
      { row: 3, message: 'Phone number looks invalid' },
    ]);
  });

  test('rejects more than 250 rows', () => {
    const rows = Array.from({ length: 251 }, () => ({ name: 'A' }));
    expect(() => g.parseImportRows(rows)).toThrow('At most 250 rows');
  });
});

describe('findDuplicates', () => {
  test('flags a phone that already belongs to the group', () => {
    const existing = [{ phone: '+966 50 111 2233' }, { phone: '' }];
    const rows = [
      { row: 1, phone: '966501112233' },
      { row: 2, phone: '+966 50 999 0000' },
    ];
    expect(g.findDuplicates(existing, rows).map((row) => row.row)).toEqual([1]);
  });
});

describe('cardTokenFromScan', () => {
  test('accepts a URL, a path, a bare token, and another host', () => {
    expect(g.cardTokenFromScan(`https://umrah.example/lost/${TOKEN}`)).toBe(TOKEN);
    expect(g.cardTokenFromScan(`/lost/${TOKEN}?print=1`)).toBe(TOKEN);
    expect(g.cardTokenFromScan(TOKEN.toUpperCase())).toBe(TOKEN);
    expect(g.cardTokenFromScan(`https://evil.example/lost/${TOKEN}`)).toBe(TOKEN);
    expect(g.cardTokenFromScan('https://umrah.example/groups/abc')).toBeNull();
    expect(g.cardTokenFromScan('not a card')).toBeNull();
  });
});

describe('roll call checks', () => {
  const members = [
    { _id: 'l1', displayName: 'Bilal', role: 'leader', phone: '+966500000001', bus: '', room: '' },
    { _id: 'a1', displayName: 'Ahmed', role: 'member', phone: '+966500000002', bus: '2', room: '14' },
    { _id: 'gone', displayName: 'Old', role: 'guest', phone: '1', bus: '', room: '' },
  ];

  test('a second check is ignored and a closed roll call throws', () => {
    const roll = { checks: [] };
    g.applyCheck(roll, 'a1', 'qr', 'l1', NOW);
    g.applyCheck(roll, 'a1', 'manual', 'l1', NOW);
    expect(roll.checks).toHaveLength(1);
    roll.closedAt = NOW;
    expect(() => g.applyCheck(roll, 'l1', 'manual', 'l1', NOW)).toThrow('Roll call is closed');
  });

  test('splits present and missing and ignores removed members', () => {
    const roll = { checks: [{ memberId: 'a1' }, { memberId: 'removed' }] };
    const view = g.rollCallView(roll, members);
    expect(view.presentCount).toBe(1);
    expect(view.total).toBe(2);
    expect(view.present.map((person) => person.name)).toEqual(['Ahmed']);
    expect(view.missing.map((person) => person.name)).toEqual(['Bilal']);
    expect(view.missing[0]).toMatchObject({ phone: '+966500000001' });
    expect(view.present[0]).toMatchObject({ bus: '2', room: '14' });
  });
});

describe('progressView', () => {
  test('hides members who have not opted in and names the step', () => {
    const view = g.progressView([
      { _id: '1', displayName: 'Hidden', shareProgress: false, progress: { tawafRounds: 7 } },
      { _id: '2', displayName: 'Walking', shareProgress: true, progress: { tawafRounds: 3, saiRounds: 0, halq: false } },
      { _id: '3', displayName: 'Sai', shareProgress: true, progress: { tawafRounds: 7, saiRounds: 2, halq: false } },
      { _id: '4', displayName: 'Done', shareProgress: true, progress: { tawafRounds: 7, saiRounds: 7, halq: true, updatedAt: NOW } },
    ]);
    expect(view.map((row) => row.status)).toEqual(['hidden', 'tawaf', 'sai', 'done']);
    expect(view[0].tawafRounds).toBeUndefined();
    expect(view[3].updatedAt).toBe(NOW);
  });
});

describe('canManage', () => {
  const leader = { role: 'leader' };
  const assistant = { role: 'assistant' };
  const member = { role: 'member' };

  test.each(['import', 'announce', 'removeMember', 'setRole'])('%s is leader only', (action) => {
    expect(g.canManage(leader, action)).toBe(true);
    expect(g.canManage(assistant, action)).toBe(false);
    expect(g.canManage(member, action)).toBe(false);
  });

  test('roll call is leader or assistant', () => {
    expect(g.canManage(leader, 'rollCall')).toBe(true);
    expect(g.canManage(assistant, 'rollCall')).toBe(true);
    expect(g.canManage(member, 'rollCall')).toBe(false);
  });
});
