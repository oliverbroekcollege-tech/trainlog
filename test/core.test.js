const test = require('node:test'), assert = require('node:assert');
const C = require('../js/core.js');
const ex = { name: 'Bench press', sets: 3, lo: 6, hi: 8 };
const lift = (date, sets, name = 'Bench press') => ({ kind: 'lift', date, ts: C.parseYmd(date).getTime(), tpl: 'Upper A', exercises: [{ name, sets }] });

test('first time has no weight target', () => { assert.equal(C.target([], ex, 'lb').w, null); });
test('all sets at top of range adds weight', () => {
  const t = C.target([lift('2026-12-01', [{ w: 185, r: 8 }, { w: 185, r: 8 }, { w: 185, r: 8 }])], ex, 'lb');
  assert.equal(t.w, 190); assert.equal(t.r, 6);
});
test('short of range keeps weight, adds a rep', () => {
  const t = C.target([lift('2026-12-01', [{ w: 185, r: 8 }, { w: 185, r: 7 }, { w: 185, r: 6 }])], ex, 'lb');
  assert.equal(t.w, 185); assert.equal(t.r, 7);
});
test('kg increments land on 2.5 kg', () => {
  const t = C.target([lift('2026-12-01', [{ w: 80 * C.KG, r: 8 }, { w: 80 * C.KG, r: 8 }, { w: 80 * C.KG, r: 8 }])], ex, 'kg');
  assert.equal(C.fmtW(t.w, 'kg'), '82.5');
});
test('stalled twice suggests deload', () => {
  const s = [lift('2026-12-01', [{ w: 200, r: 5 }, { w: 200, r: 4 }, { w: 200, r: 4 }]), lift('2026-12-05', [{ w: 200, r: 5 }, { w: 200, r: 5 }, { w: 200, r: 4 }])];
  s[1].ts += 1; const t = C.target(s, ex, 'lb');
  assert.ok(t.stalled); assert.equal(t.w, 180);
});
test('bodyweight progression adds reps', () => {
  const t = C.target([lift('2026-12-01', [{ w: 0, r: 8 }, { w: 0, r: 7 }], 'Pull-up')], { name: 'Pull-up', sets: 2, lo: 6, hi: 10, bw: 1 }, 'lb');
  assert.equal(t.w, null); assert.equal(t.r, 8);
});
test('7-day average and weekly rate', () => {
  const body = []; for (let i = 0; i < 14; i++) body.push({ date: C.ymd(C.addDays(new Date(2026, 11, 20), -i)), w: 200 + i * 0.2 });
  const a = C.avg7(body, new Date(2026, 11, 20)); assert.ok(Math.abs(a - 200.6) < 1e-9);
  assert.ok(Math.abs(C.weeklyRate(body, new Date(2026, 11, 20)) + 1.4) < 1e-9);
});
test('day status and never miss twice', () => {
  const mon = new Date(2026, 11, 14), tue = C.addDays(mon, 1), thu = C.addDays(mon, 3);
  const s = [{ kind: 'lift', date: C.ymd(mon), tpl: 'Lower A' }, { kind: 'cardio', date: C.ymd(tue), type: 'Bike', min: 40 }];
  const st = C.dayStatus(s, tue); assert.equal(st.items[1].done, true); assert.equal(st.items[0].done, false);
  assert.equal(C.missedRun(s, thu), 1);
  assert.equal(C.missedRun(s, C.addDays(thu, 1)), 2);
});
test('CSV round trip and old-app CSV import', () => {
  const sessions = [lift('2026-12-01', [{ w: 185, r: 8 }, { w: 185, r: 7 }]), { kind: 'cardio', date: '2026-12-02', ts: 2, type: 'Swim', min: 30, km: 1.2, notes: 'a "b", c' }];
  const body = [{ date: '2026-12-02', w: 204.2, waist: 36 }];
  const back = C.fromCsv(C.toCsv(sessions, body));
  assert.equal(back.sessions.length, 2); assert.equal(back.sessions[0].exercises[0].sets[1].r, 7);
  assert.equal(back.sessions[1].notes, 'a "b", c'); assert.equal(back.body[0].waist, 36);
  const old = 'date,kind,session_or_type,exercise,set,weight_lb,reps,minutes,km,notes\n"2026-12-03","weigh-in","","","","205","","","","waist 36.5"\n"2026-12-03","lift","Lower A","Back squat","1","225","5","","",""';
  const o = C.fromCsv(old); assert.equal(o.body[0].waist, 36.5); assert.equal(o.sessions[0].exercises[0].sets[0].w, 225);
});
test('no missed days before the first log', () => {
  const s = [{ kind: 'lift', date: '2026-12-19', tpl: 'Lower A' }];
  assert.equal(C.missedRun(s, new Date(2026, 11, 20)), 0);
  assert.equal(C.missedRun([], new Date(2026, 11, 20)), 0);
});
test('stretch sessions count for the day and round-trip through CSV', () => {
  const s = [{ kind: 'stretch', date: '2026-12-20', ts: 1, routine: 'Daily mobility', min: 10, items: [{ name: 'Couch stretch' }, { name: "Child's Pose" }] }];
  const st = C.dayStatus(s, new Date(2026, 11, 20));
  assert.ok(st.items.find(i => i.kind === 'stretch').done); assert.ok(st.trained);
  const back = C.fromCsv(C.toCsv(s, [])); assert.equal(back.sessions[0].kind, 'stretch'); assert.equal(back.sessions[0].items.length, 2);
  assert.equal(C.stretchSeconds(C.STRETCH_ROUTINES['Post-run']), 300);
});

test('leg days use no squats or deadlifts', () => {
  const names = ['Lower A', 'Lower B'].flatMap(t => C.TEMPLATES[t].map(e => e.name));
  assert.ok(!names.some(n => /squat|deadlift/i.test(n) && !/split/i.test(n)), names.join(', '));
  assert.equal(C.TEMPLATES['Lower A'][0].name, 'Leg press');
});

test('parseHealth reads the Shortcut text', () => {
  assert.deepEqual(C.parseHealth('TRAINLOG-HEALTH date=2026-12-22 steps=10,234 active=650.4 resting=2,089', 'x'), [{ date: '2026-12-22', steps: 10234, active: 650, resting: 2089 }]);
  assert.equal(C.parseHealth('TRAINLOG-HEALTH steps=500', '2026-01-02')[0].date, '2026-01-02');
  assert.deepEqual(C.parseHealth('random clipboard', 'x'), []);
});
