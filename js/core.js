/* Trainlog core: pure logic with no DOM, so it can be tested in Node. */
(function (root) {
  'use strict';
  const KG = 2.20462;
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const parseYmd = s => { const [a, b, c] = s.split('-').map(Number); return new Date(a, b - 1, c); };
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const weekStart = (d = new Date()) => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
  const round = (v, step) => Math.round(v / step) * step;

  /* ---------- units (weights are always stored in lb) ---------- */
  const toUnit = (lb, unit) => unit === 'kg' ? lb / KG : lb;
  const fromUnit = (v, unit) => unit === 'kg' ? v * KG : v;
  /** Display a stored lb weight in the chosen unit, rounded to the nearest 0.5. */
  const fmtW = (lb, unit) => (lb == null || lb === '' || isNaN(lb)) ? '' : String(round(toUnit(+lb, unit), 0.5));

  /* ---------- program ---------- */
  // big: heavy lower-body lift, gets the bigger jump. bw: bodyweight, weight field means added load.
  const E = (name, sets, lo, hi, o = {}) => ({ name, sets, lo, hi, ...o });
  const TEMPLATES = {
    'Lower A': [E('Leg press', 3, 10, 12, { big: 1 }), E('Hamstring curl', 3, 10, 15), E('Walking lunge', 3, 10, 12), E('Leg extension', 3, 12, 15), E('Seated calf raise', 4, 10, 15)],
    'Upper A': [E('Bench press', 4, 6, 8), E('Barbell row', 4, 8, 10), E('Overhead press', 3, 6, 10), E('Lat pulldown', 3, 10, 12), E('Triceps pushdown', 3, 10, 15)],
    'Lower B': [E('Hip thrust', 3, 8, 12, { big: 1 }), E('Leg press', 3, 10, 12, { big: 1 }), E('Hamstring curl', 3, 10, 15), E('Bulgarian split squat', 2, 8, 12), E('Hanging leg raise', 3, 10, 15, { bw: 1 })],
    'Upper B': [E('Pull-up', 4, 6, 10, { bw: 1 }), E('Incline dumbbell press', 4, 8, 10), E('Seated cable row', 3, 10, 12), E('Lateral raise', 4, 12, 20), E('Biceps curl', 3, 10, 12)],
    'Friday pump': [E('Dumbbell curl', 3, 10, 15), E('Overhead triceps extension', 3, 10, 15), E('Lateral raise', 3, 15, 20), E('Face pull', 3, 15, 20), E('Push-up', 2, 15, 30, { bw: 1 })],
    'Core': [E('Hanging knee raise', 3, 10, 15, { bw: 1 }), E('Ab wheel rollout', 3, 8, 12, { bw: 1 }), E('Pallof press', 3, 10, 12), E('Side plank', 2, 30, 60, { bw: 1, time: 1 }), E('Dead bug', 3, 8, 12, { bw: 1 }), E('Suitcase carry', 3, 30, 45, { time: 1 })],
    'No-gym circuit': [E('Push-up', 4, 15, 25, { bw: 1 }), E('Bulgarian split squat', 4, 10, 15, { bw: 1 }), E('Pike push-up', 4, 8, 12, { bw: 1 }), E('Backpack row', 4, 10, 15, { bw: 1 }), E('Walking lunge', 4, 20, 24, { bw: 1 }), E('Plank (sec)', 4, 45, 60, { bw: 1, time: 1 })]
  };
  // Stretch routines: sec = hold per side when sides is true.
  const S_ = (name, sec, sides = false) => ({ name, sec, sides });
  const STRETCH_ROUTINES = {
    'Daily mobility': [S_('Couch stretch', 60, true), S_('90/90 hip switch', 60), S_('Pigeon stretch', 60, true), S_('Hamstring Stretch', 45, true), S_('Thoracic open book', 45, true), S_('Doorway pec stretch', 45), S_('Calf Stretch Hands Against Wall', 45, true), S_("Child's Pose", 60)],
    'Post-run': [S_('Standing quad stretch', 30, true), S_('Calf Stretch Hands Against Wall', 30, true), S_('Hamstring Stretch', 30, true), S_('Kneeling hip flexor stretch', 30, true), S_('Figure-4 glute stretch', 30, true)],
    'Pre-lift warm-up': [S_('Leg swings', 30, true), S_('Arm Circles', 30), S_('Cat Stretch', 30), S_('Groiners', 30), S_('Inchworm', 45), S_('World\'s greatest stretch', 30, true)],
    'Hamstrings & quads': [S_('Leg swings', 30, true), S_('Standing hamstring stretch (foot on bench)', 45, true), S_('Supine strap hamstring stretch', 60, true), S_('Seated single-leg hamstring stretch', 45, true), S_('Wide-leg forward fold', 45), S_('Couch stretch', 60, true), S_('Kneeling hip flexor stretch', 45, true), S_('Lying side quad stretch', 45, true), S_('Heel-sit quad stretch', 45), S_('Active straight-leg raise', 30, true)],
    'Swim shoulders': [S_('Doorway pec stretch', 45), S_('Cross-body shoulder stretch', 30, true), S_('Overhead Lat', 30, true), S_('Sleeper stretch', 30, true), S_('Thoracic open book', 30, true)]
  };
  const stretchSeconds = items => items.reduce((a, it) => a + it.sec * (it.sides ? 2 : 1), 0);
  const CTYPES = ['Run', 'Bike', 'Swim', 'Padel', 'Walk', 'Hike', 'Row', 'Sail'];
  const CKINDS = ['Zone 2', 'Intervals', 'Long', 'Match / game'];

  // The hybrid week, Monday first (index 0 = Monday).
  const WEEK = [
    { short: 'Mon', items: [{ kind: 'lift', tpl: 'Lower A' }] },
    { short: 'Tue', items: [{ kind: 'lift', tpl: 'Upper A' }, { kind: 'cardio', label: 'PM Zone 2 bike or run', types: ['Bike', 'Run'], min: 40 }] },
    { short: 'Wed', items: [{ kind: 'lift', tpl: 'Lower B' }, { kind: 'cardio', label: 'PM swim', types: ['Swim'], min: 30 }] },
    { short: 'Thu', items: [{ kind: 'lift', tpl: 'Upper B' }, { kind: 'cardio', label: 'Run intervals', types: ['Run'], min: 25 }] },
    { short: 'Fri', items: [{ kind: 'cardio', label: 'Zone 2 swim or bike', types: ['Swim', 'Bike'], min: 45 }, { kind: 'lift', tpl: 'Friday pump', optional: true }] },
    { short: 'Sat', items: [{ kind: 'cardio', label: 'Walk, 10k steps', types: ['Walk', 'Hike'], min: 0, optional: true }] },
    { short: 'Sun', items: [{ kind: 'cardio', label: 'Long session 60 to 90 min', types: null, min: 60 }] }
  ];
  WEEK.forEach(w => w.items.push({ kind: 'stretch', label: 'Mobility 10 min', routine: 'Daily mobility', optional: true }));
  const dayIdx = d => (d.getDay() + 6) % 7;
  const planFor = d => WEEK[dayIdx(d)];

  /* ---------- lift math ---------- */
  /** Estimated one-rep max (Epley). Bodyweight sets with no added load return null. */
  const e1rm = (w, r) => (!w || !r) ? null : (r === 1 ? w : w * (1 + Math.min(r, 15) / 30));
  const increment = (ex, unit) => unit === 'kg' ? (ex.big ? 5 : 2.5) : (ex.big ? 10 : 5);

  /** All logged sessions for an exercise, newest first: [{date, ts, sets}] */
  function historyFor(sessions, name) {
    const out = [];
    for (const s of sessions) {
      if (s.kind !== 'lift') continue;
      const ex = (s.exercises || []).find(e => e.name === name && e.sets && e.sets.length);
      if (ex) out.push({ date: s.date, ts: s.ts || 0, sets: ex.sets });
    }
    return out.sort((a, b) => b.ts - a.ts || (a.date < b.date ? 1 : -1));
  }
  function bestE1rm(sessions, name, beforeTs = Infinity) {
    let best = 0;
    for (const h of historyFor(sessions, name)) {
      if (h.ts >= beforeTs) continue;
      for (const s of h.sets) { const v = e1rm(s.w, s.r); if (v && v > best) best = v; }
    }
    return best;
  }

  /**
   * Double progression target for the next session.
   * Works in the display unit so targets land on real plate jumps.
   * Returns {last, w (lb or null), r, why, stalled}
   */
  function target(sessions, ex, unit) {
    const hist = historyFor(sessions, ex.name);
    if (!hist.length) return { last: null, w: null, r: ex.lo, why: 'First time: pick a weight you could do for ' + ex.hi + ' with 2 reps left.' };
    const ls = hist[0].sets;
    const topLb = Math.max(...ls.map(s => s.w || 0));
    const topU = round(toUnit(topLb, unit), 0.5);
    const atTop = ls.filter(s => (s.w || 0) === topLb);
    const allHit = ls.length >= ex.sets && atTop.every(s => s.r >= ex.hi);
    const minReps = Math.min(...atTop.map(s => s.r));
    const last = { date: hist[0].date, text: ls.map(s => (s.w ? fmtW(s.w, unit) + '×' : '') + s.r).join(', ') };

    // Stalled: the last two sessions at the same top weight, both under the bottom of the range.
    if (hist.length >= 2 && topLb) {
      const p = hist[1].sets, pTop = Math.max(...p.map(s => s.w || 0));
      const pMin = Math.min(...p.filter(s => (s.w || 0) === pTop).map(s => s.r));
      if (pTop === topLb && minReps < ex.lo && pMin < ex.lo) {
        const dU = round(topU * 0.9, unit === 'kg' ? 2.5 : 5);
        return { last, w: fromUnit(dU, unit), r: ex.hi, why: 'Stuck below ' + ex.lo + ' twice. Drop about 10% and build back up.', stalled: true };
      }
    }
    if (!topLb) {
      if (allHit) return { last, w: null, r: ex.hi, why: 'Top of the range on every set. Add load or a harder version.' };
      return { last, w: null, r: Math.min(ex.hi, minReps + 1), why: 'Beat last time by a rep.' };
    }
    if (allHit) {
      const nU = topU + increment(ex, unit);
      return { last, w: fromUnit(nU, unit), r: ex.lo, why: 'You hit ' + ex.hi + ' on every set, so go up.' };
    }
    return { last, w: fromUnit(topU, unit), r: Math.min(ex.hi, minReps + 1), why: 'Same weight, one more rep on your weakest set.' };
  }

  /* ---------- body ---------- */
  function avgBetween(body, from, to) {
    const w = body.filter(b => b.w && b.date >= ymd(from) && b.date <= ymd(to)).map(b => b.w);
    return w.length ? w.reduce((a, b) => a + b, 0) / w.length : null;
  }
  const avg7 = (body, today = new Date()) => avgBetween(body, addDays(today, -6), today);
  /** Weekly rate of change in lb: this 7-day avg minus the previous 7-day avg. */
  function weeklyRate(body, today = new Date()) {
    const a = avg7(body, today), b = avgBetween(body, addDays(today, -13), addDays(today, -7));
    return a != null && b != null ? a - b : null;
  }
  /** Rolling 7-day average for every weigh-in day, oldest first. */
  function trend(body) {
    const ws = body.filter(b => b.w).sort((a, b) => a.date < b.date ? -1 : 1);
    return ws.map(b => ({ date: b.date, w: b.w, avg: avgBetween(ws, addDays(parseYmd(b.date), -6), parseYmd(b.date)) }));
  }

  /* ---------- plan tracking ---------- */
  function cardioMinutes(sessions, from, to) {
    return sessions.filter(s => s.kind === 'cardio' && s.date >= ymd(from) && s.date <= ymd(to)).reduce((a, s) => a + (+s.min || 0), 0);
  }
  /** Status of each plan item for a date. */
  function dayStatus(sessions, d) {
    const date = ymd(d), plan = planFor(d);
    const lifts = sessions.filter(s => s.kind === 'lift' && s.date === date);
    const cardio = sessions.filter(s => s.kind === 'cardio' && s.date === date);
    const stretch = sessions.filter(s => s.kind === 'stretch' && s.date === date);
    const used = new Set();
    const items = plan.items.map(it => {
      if (it.kind === 'lift') {
        const hit = lifts.find(s => s.tpl === it.tpl) || lifts.find(s => !used.has(s));
        if (hit) used.add(hit);
        return { ...it, done: !!hit };
      }
      if (it.kind === 'stretch') return { ...it, done: stretch.length > 0, got: stretch.reduce((a, s) => a + (+s.min || 0), 0) };
      const match = cardio.filter(s => !it.types || it.types.includes(s.type));
      const min = match.reduce((a, s) => a + (+s.min || 0), 0);
      return { ...it, done: match.length > 0 && min >= it.min * 0.75, got: min };
    });
    const trained = lifts.length + cardio.length + stretch.length > 0;
    const required = items.filter(i => !i.optional);
    return { date, items, trained, planned: required.length > 0, complete: required.every(i => i.done) };
  }
  /** Never miss twice: consecutive planned days with nothing logged, counting back from yesterday. */
  function missedRun(sessions, today = new Date()) {
    let n = 0;
    const first = sessions.reduce((m, s) => s.date < m ? s.date : m, '9999');
    for (let i = 1; i <= 14; i++) {
      const day = addDays(today, -i);
      if (ymd(day) < first) break;
      const st = dayStatus(sessions, day);
      if (!st.planned) continue;
      if (st.trained) break;
      n++;
    }
    return n;
  }
  /** Streak of consecutive days (back from today or yesterday) with any training logged. */
  function streak(sessions, today = new Date()) {
    const days = new Set(sessions.map(s => s.date));
    let d = days.has(ymd(today)) ? today : addDays(today, -1), n = 0;
    while (days.has(ymd(d))) { n++; d = addDays(d, -1); }
    return n;
  }

  /* ---------- CSV ---------- */
  const CSV_HEAD = ['date', 'kind', 'session_or_type', 'exercise', 'set', 'weight_lb', 'reps', 'minutes', 'km', 'notes', 'effort', 'avg_hr', 'waist_in'];
  function toCsv(sessions, body) {
    const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
    const L = [CSV_HEAD.join(',')];
    [...sessions].sort((a, b) => (a.ts || 0) - (b.ts || 0)).forEach(s => {
      if (s.kind === 'stretch') L.push([s.date, 'stretch', s.routine, (s.items || []).map(i => i.name).join('; '), '', '', '', s.min, '', s.notes].map(q).join(','));
      else if (s.kind === 'cardio') L.push([s.date, 'cardio', s.type, '', '', '', '', s.min, s.km, s.notes, s.effort, s.hr || ''].map(q).join(','));
      else (s.exercises || []).forEach(e => e.sets.forEach((x, i) => L.push([s.date, 'lift', s.tpl, e.name, i + 1, x.w, x.r, '', '', s.notes].map(q).join(','))));
    });
    [...body].sort((a, b) => a.date < b.date ? -1 : 1).forEach(b => L.push([b.date, 'weigh-in', '', '', '', b.w ?? '', '', '', '', '', '', '', b.waist ?? ''].map(q).join(',')));
    return L.join('\n');
  }
  function parseCsv(text) {
    const rows = []; let row = [], cur = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
      else if (c === '"') q = true;
      else if (c === ',') { row.push(cur); cur = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
      else cur += c;
    }
    if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
    return rows.filter(r => r.some(x => x.trim() !== ''));
  }
  /** Turn a CSV (this app's or the old Training log's) into {sessions, body}. Ids are stable so re-importing won't duplicate. */
  function fromCsv(text) {
    const rows = parseCsv(text.replace(/^\uFEFF/, ''));
    if (!rows.length) return { sessions: [], body: [] };
    const head = rows[0].map(h => h.trim().toLowerCase());
    const col = n => head.indexOf(n);
    const get = (r, n) => { const i = col(n); return i < 0 ? '' : (r[i] ?? '').trim(); };
    if (col('date') < 0 || col('kind') < 0) throw new Error('Not a Trainlog CSV: needs date and kind columns');
    const lifts = new Map(), sessions = [], body = [];
    rows.slice(1).forEach((r, k) => {
      const date = get(r, 'date'), kind = get(r, 'kind');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
      const ts = parseYmd(date).getTime() + 12 * 3600e3;
      if (kind === 'lift') {
        const tpl = get(r, 'session_or_type'), key = date + '|' + tpl;
        if (!lifts.has(key)) lifts.set(key, { id: 'csv-' + date + '-' + tpl.replace(/\W+/g, '').toLowerCase(), kind: 'lift', date, ts: ts + lifts.size, tpl, unit: 'lb', notes: get(r, 'notes'), exercises: [] });
        const s = lifts.get(key), name = get(r, 'exercise');
        let ex = s.exercises.find(e => e.name === name);
        if (!ex) { ex = { name, sets: [] }; s.exercises.push(ex); }
        ex.sets.push({ w: +get(r, 'weight_lb') || 0, r: +get(r, 'reps') || 0 });
      } else if (kind === 'cardio') {
        sessions.push({ id: 'csv-' + date + '-c' + k, kind: 'cardio', date, ts: ts + k, type: get(r, 'session_or_type') || 'Run', effort: get(r, 'effort'), min: +get(r, 'minutes') || 0, km: +get(r, 'km') || 0, hr: +get(r, 'avg_hr') || null, notes: get(r, 'notes') });
      } else if (kind === 'stretch') {
        sessions.push({ id: 'csv-' + date + '-s' + k, kind: 'stretch', date, ts: ts + k, routine: get(r, 'session_or_type'), min: +get(r, 'minutes') || 0, items: get(r, 'exercise').split(';').map(n => n.trim()).filter(Boolean).map(name => ({ name })), notes: get(r, 'notes') });
      } else if (kind === 'weigh-in') {
        let waist = +get(r, 'waist_in') || null;
        const m = /waist\s*([\d.]+)/i.exec(get(r, 'notes')); if (!waist && m) waist = +m[1];
        body.push({ id: date, date, w: +get(r, 'weight_lb') || null, waist, ts });
      }
    });
    return { sessions: [...lifts.values(), ...sessions], body };
  }

  /**
   * Reads what the "Trainlog Daily" Shortcut copies: TRAINLOG-HEALTH then date, steps,
   * active and resting kcal as key=value or JSON. Tolerates "10,234" and "650.4 kcal".
   * Several days can be sent one per line. Returns [{date, steps, active, resting}].
   */
  function parseHealth(text, today) {
    if (!text || !/TRAINLOG-HEALTH/i.test(text)) return [];
    return String(text).split(/TRAINLOG-HEALTH/i).slice(1).map(chunk => {
      const get = k => { const m = chunk.match(new RegExp('"?' + k + '"?\\s*[:=]\\s*"?([0-9][0-9.,\\s]*)', 'i')); if (!m) return null; const n = parseFloat(m[1].replace(/[,\s]/g, '')); return isFinite(n) ? Math.round(n) : null; };
      const dm = chunk.match(/(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
      const date = dm ? `${dm[1]}-${dm[2].padStart(2, '0')}-${dm[3].padStart(2, '0')}` : (today || ymd(new Date()));
      const r = { date, steps: get('steps'), active: get('active'), resting: get('resting') };
      return r.steps === null && r.active === null && r.resting === null ? null : r;
    }).filter(Boolean);
  }

  const Core = { parseHealth, KG, ymd, parseYmd, addDays, weekStart, round, toUnit, fromUnit, fmtW, TEMPLATES, STRETCH_ROUTINES, stretchSeconds, CTYPES, CKINDS, WEEK, planFor, dayIdx, e1rm, increment, historyFor, bestE1rm, target, avg7, weeklyRate, trend, cardioMinutes, dayStatus, missedRun, streak, toCsv, parseCsv, fromCsv };
  if (typeof module !== 'undefined' && module.exports) module.exports = Core; else root.Core = Core;
})(typeof self !== 'undefined' ? self : this);
