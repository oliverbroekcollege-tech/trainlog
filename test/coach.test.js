const test = require('node:test'), assert = require('node:assert');
const C = require('../js/core.js'), K = require('../js/coach.js');
const lift = (date, sets, name = 'Bench press', i = 0) => ({ kind: 'lift', date, ts: C.parseYmd(date).getTime() + i, tpl: 'Upper', exercises: [{ name, sets }] });
const bench = { name: 'Bench press', sets: 3, lo: 6, hi: 10 };
const S = (w, r, rir) => ({ w, r, rir });

test('new exercise asks for a starting weight', () => { assert.equal(K.recommend([], bench, 'lb').tag, 'new'); });
test('top of range adds one barbell step', () => {
  const r = K.recommend([lift('2026-12-01', [S(185, 10), S(185, 10), S(185, 10)])], bench, 'lb');
  assert.equal(r.tag, 'up'); assert.equal(r.w, 190); assert.equal(r.r, 6);
});
test('squat gets the bigger lower-body jump', () => {
  const r = K.recommend([lift('2026-12-01', [S(225, 8), S(225, 8), S(225, 8)], 'Back squat')], { name: 'Back squat', sets: 3, lo: 5, hi: 8 }, 'lb');
  assert.equal(r.w, 235);
});
test('3+ RIR on every set jumps early', () => {
  const r = K.recommend([lift('2026-12-01', [S(185, 7, 3), S(185, 7, 4), S(185, 7, 3)])], bench, 'lb');
  assert.equal(r.tag, 'up'); assert.equal(r.w, 190);
});
test('top of range and easy = double jump', () => {
  const r = K.recommend([lift('2026-12-01', [S(185, 10, 3), S(185, 10, 3), S(185, 10, 4)])], bench, 'lb');
  assert.equal(r.w, 195);
});
test('mid range keeps weight and adds a rep', () => {
  const r = K.recommend([lift('2026-12-01', [S(185, 9, 1), S(185, 8, 1), S(185, 7, 0)])], bench, 'lb');
  assert.equal(r.tag, 'same'); assert.equal(r.w, 185); assert.equal(r.r, 8);
});
test('light dumbbells extend reps before jumping', () => {
  const lat = { name: 'Lateral raise', sets: 3, lo: 12, hi: 15 };
  const r = K.recommend([lift('2026-12-01', [S(15, 15), S(15, 15), S(15, 15)], 'Lateral raise')], lat, 'lb');
  assert.equal(r.tag, 'reps'); assert.equal(r.w, 15); assert.equal(r.r, 16);
});
test('two sessions under range drops ~10%', () => {
  const s = [lift('2026-12-01', [S(200, 5), S(200, 4)], 'Bench press'), lift('2026-12-04', [S(200, 5), S(200, 5)], 'Bench press', 1)];
  const r = K.recommend(s, bench, 'lb'); assert.equal(r.tag, 'deload'); assert.equal(r.w, 180);
});
test('stall detection over 6 sessions', () => {
  const s = []; for (let i = 0; i < 6; i++) s.push(lift('2026-11-' + String(10 + i * 2).padStart(2, '0'), [S(185, 8), S(185, 8), S(185, 7)], 'Bench press', i));
  assert.equal(K.recommend(s, bench, 'lb').tag, 'stall');
});
test('deload week halves sets', () => {
  const r = K.recommend([lift('2026-12-01', [S(185, 8), S(185, 8), S(185, 8)])], { ...bench, sets: 4 }, 'lb', { deload: true });
  assert.equal(r.sets, 2); assert.equal(r.rir, 3);
});
test('kg units use kg steps', () => {
  const r = K.recommend([lift('2026-12-01', [S(80 * C.KG, 10), S(80 * C.KG, 10), S(80 * C.KG, 10)])], bench, 'kg');
  assert.equal(C.fmtW(r.w, 'kg'), '82.5');
});
test('plates', () => {
  assert.deepEqual(K.plates(225, 'lb').perSide, [45, 45]);
  assert.deepEqual(K.plates(185, 'lb').perSide, [45, 25]);
  assert.deepEqual(K.plates(100, 'kg').perSide, [25, 15]);
  assert.equal(K.plates(30, 'lb').under, true);
});
test('warm-ups ramp up to working weight', () => {
  const w = K.warmups({ name: 'Back squat' }, 225, 'lb');
  assert.deepEqual(w.map(x => x.w), [45, 115, 160, 190]);
  assert.equal(K.warmups({ name: 'Lateral raise' }, 20, 'lb').length, 0);
});
test('fractional volume counts secondary as half', () => {
  const v = K.muscleVolume([lift('2026-12-15', [S(185, 8), S(185, 8)], 'Bench press')], new Date(2026, 11, 14), new Date(2026, 11, 20));
  assert.equal(v.chest, 2); assert.equal(v.triceps, 1);
});
test('hr zones from Tanaka max', () => {
  const z = K.hrZones(20); assert.equal(K.tanakaMax(20), 194);
  assert.equal(z[1].lo, 116); assert.equal(z[1].hi, 135); assert.equal(K.zoneOf(125, z), 2);
});
test('navy body fat is sane', () => { const bf = K.navyBf(38, 15.5, 74); assert.ok(bf > 18 && bf < 24, String(bf)); });
test('alternatives match muscle and respect hotel mode', () => {
  const lib = [{ n: 'Push-Ups', c: 'strength', e: 'body only', m: ['chest'], s: [], k: 'compound', l: 'beginner' }, { n: 'Cable Crossover', c: 'strength', e: 'cable', m: ['chest'], s: [], k: 'isolation' }, { n: 'Squat', c: 'strength', e: 'barbell', m: ['quadriceps'], s: [], k: 'compound' }];
  const a = K.alternatives(lib, { name: 'Bench press' });
  assert.deepEqual(a.map(x => x.n), ['Push-Ups', 'Cable Crossover']);
  assert.deepEqual(K.alternatives(lib, { name: 'Bench press' }, { hotel: true }).map(x => x.n), ['Push-Ups']);
});
test('badges count', () => {
  const b = K.badges({ sessions: [lift('2026-12-01', [S(185, 8)])], body: [], food: [] }, {});
  assert.ok(b.find(x => x.id === 'first').got); assert.ok(!b.find(x => x.id === 'w10').got);
});

test('avoid list covers squat and deadlift variations but keeps leg-friendly swaps', () => {
  const av = ['Back squat', 'Romanian deadlift', 'Deadlift'];
  for (const n of ['Back squat', 'Barbell Squat', 'Front Barbell Squat', 'Sumo Deadlift', 'Trap Bar Deadlift', 'Romanian Deadlift', 'Stiff-Legged Barbell Deadlift', 'Good Morning']) assert.ok(K.isAvoided({ n, e: 'barbell' }, av), n);
  for (const n of ['Leg Press', 'Barbell Hip Thrust', 'Bulgarian split squat', 'Goblet Squat', 'Hamstring curl', 'Leg extension']) assert.ok(!K.isAvoided({ n, e: 'machine' }, av), n);
  const lib = [{ n: 'Barbell Squat', e: 'barbell', m: ['quadriceps'], s: [], k: 'compound', c: 'strength' }, { n: 'Leg Press', e: 'machine', m: ['quadriceps'], s: [], k: 'compound', c: 'strength' }];
  const alts = K.alternatives(lib, { name: 'Walking lunge', m: ['quadriceps'], s: [], k: 'compound' }, { n: 5, avoid: av }).map(x => x.n);
  assert.ok(alts.includes('Leg Press') && !alts.includes('Barbell Squat'));
});
