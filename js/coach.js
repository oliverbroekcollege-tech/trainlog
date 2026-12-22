/* Trainlog coach: evidence-based recommendations. Pure functions, no DOM. See docs/research.md. */
(function (root) {
  'use strict';
  const C = (typeof module !== 'undefined' && module.exports) ? require('./core.js') : root.Core;
  const { KG, round, toUnit, fromUnit, ymd, parseYmd, addDays, weekStart } = C;

  /* ---------- muscles for exercises not in the library ---------- */
  const MUSCLES = {
    'back squat': [['quadriceps', 'glutes'], ['hamstrings', 'lower back'], 'barbell', 'compound'],
    'romanian deadlift': [['hamstrings', 'glutes'], ['lower back'], 'barbell', 'compound'],
    'walking lunge': [['quadriceps', 'glutes'], ['hamstrings'], 'dumbbell', 'compound'],
    'leg extension': [['quadriceps'], [], 'machine', 'isolation'],
    'hip thrust': [['glutes'], ['hamstrings'], 'barbell', 'compound'],
    'seated calf raise': [['calves'], [], 'machine', 'isolation'],
    'standing calf raise': [['calves'], [], 'machine', 'isolation'],
    'bench press': [['chest'], ['triceps', 'shoulders'], 'barbell', 'compound'],
    'barbell row': [['middle back', 'lats'], ['biceps'], 'barbell', 'compound'],
    'overhead press': [['shoulders'], ['triceps'], 'barbell', 'compound'],
    'lat pulldown': [['lats'], ['biceps', 'middle back'], 'cable', 'compound'],
    'triceps pushdown': [['triceps'], [], 'cable', 'isolation'],
    'deadlift': [['hamstrings', 'glutes', 'lower back'], ['quadriceps', 'traps', 'forearms'], 'barbell', 'compound'],
    'leg press': [['quadriceps', 'glutes'], ['hamstrings'], 'machine', 'compound'],
    'hamstring curl': [['hamstrings'], [], 'machine', 'isolation'],
    'bulgarian split squat': [['quadriceps', 'glutes'], ['hamstrings'], 'dumbbell', 'compound'],
    'hanging leg raise': [['abdominals'], ['hip flexors'], 'other', 'isolation'],
    'pull-up': [['lats'], ['biceps', 'middle back'], 'body only', 'compound'],
    'incline dumbbell press': [['chest'], ['shoulders', 'triceps'], 'dumbbell', 'compound'],
    'seated cable row': [['middle back', 'lats'], ['biceps'], 'cable', 'compound'],
    'lateral raise': [['shoulders'], [], 'dumbbell', 'isolation'],
    'biceps curl': [['biceps'], ['forearms'], 'dumbbell', 'isolation'],
    'dumbbell curl': [['biceps'], ['forearms'], 'dumbbell', 'isolation'],
    'overhead triceps extension': [['triceps'], [], 'dumbbell', 'isolation'],
    'face pull': [['shoulders'], ['middle back', 'traps'], 'cable', 'isolation'],
    'push-up': [['chest'], ['triceps', 'shoulders'], 'body only', 'compound'],
    'pike push-up': [['shoulders'], ['triceps'], 'body only', 'compound'],
    'backpack row': [['middle back', 'lats'], ['biceps'], 'other', 'compound'],
    'plank (sec)': [['abdominals'], [], 'body only', 'isolation'],
    'side plank': [['abdominals'], ['obliques'], 'body only', 'isolation']
  };
  /** Fill in muscles, equipment and mechanic for an exercise from its record, the library, or the built-in map. */
  function describe(ex, lib) {
    if (ex.m && ex.m.length) return { m: ex.m, s: ex.s || [], eq: ex.eq || 'other', k: ex.k || 'isolation' };
    const n = (ex.name || '').toLowerCase();
    const L = lib && lib.find(x => x.n.toLowerCase() === n);
    if (L) return { m: L.m, s: L.s || [], eq: L.e, k: L.k || 'isolation' };
    const M = MUSCLES[n];
    if (M) return { m: M[0], s: M[1], eq: M[2], k: M[3] };
    return { m: [], s: [], eq: ex.bw ? 'body only' : 'other', k: 'isolation' };
  }

  /* ---------- load math ---------- */
  /** Estimated 1RM, using reps in reserve when known (Epley on reps + RIR). */
  function e1rm(w, r, rir) {
    if (!w || !r) return null;
    const reps = r + (rir == null || rir === '' ? 0 : Math.min(+rir, 4));
    return reps <= 1 ? w : w * (1 + Math.min(reps, 15) / 30);
  }
  const LOWER = /quadriceps|hamstrings|glutes/;
  /** Smallest sensible jump in the display unit. */
  function step(ex, unit, lib) {
    const d = describe(ex, lib), lower = d.m.some(x => LOWER.test(x));
    if (d.eq === 'barbell') return unit === 'kg' ? (d.k === 'compound' && lower ? 5 : 2.5) : (d.k === 'compound' && lower ? 10 : 5);
    if (d.eq === 'dumbbell' || d.eq === 'kettlebells') return unit === 'kg' ? 2 : 5;
    return unit === 'kg' ? 2.5 : 5;
  }
  const working = sets => (sets || []).filter(s => !s.warm && s.r > 0);

  /** Exercise history, newest first: [{date, ts, sets}] (warm-ups removed). */
  function historyFor(sessions, name) {
    const n = name.toLowerCase(), out = [];
    for (const s of sessions) {
      if (s.kind !== 'lift') continue;
      const ex = (s.exercises || []).find(e => e.name.toLowerCase() === n);
      const sets = ex && working(ex.sets);
      if (sets && sets.length) out.push({ date: s.date, ts: s.ts || 0, sets });
    }
    return out.sort((a, b) => b.ts - a.ts || (a.date < b.date ? 1 : -1));
  }
  const bestOf = sets => Math.max(0, ...sets.map(s => e1rm(s.w, s.r, s.rir) || 0));
  function bestE1rm(sessions, name, beforeTs = Infinity) {
    return Math.max(0, ...historyFor(sessions, name).filter(h => h.ts < beforeTs).map(h => bestOf(h.sets)));
  }
  /** Stalled: best e1RM of the last 3 sessions is no higher than the best of the 3 before. */
  function isStalled(hist) {
    if (hist.length < 6) return false;
    const a = Math.max(...hist.slice(0, 3).map(h => bestOf(h.sets))), b = Math.max(...hist.slice(3, 6).map(h => bestOf(h.sets)));
    return b > 0 && a <= b * 1.005;
  }

  /**
   * The next-session recommendation for one exercise.
   * Returns { tag, w (lb or null), r, sets, why, tip, last }
   * tag: new | up | reps | same | deload | stall | bodyweight
   */
  function recommend(sessions, ex, unit, opts = {}) {
    const lib = opts.lib, hist = historyFor(sessions, ex.name);
    const lo = ex.lo || 8, hi = ex.hi || 12, nSets = ex.sets || 3;
    const deload = !!opts.deload;
    const fin = rec => {
      if (deload) { rec.sets = Math.max(1, Math.ceil(nSets / 2)); rec.why = 'Deload week: ' + rec.sets + ' sets, same weight, stop with 3+ reps left. ' + rec.why; rec.rir = 3; }
      return rec;
    };
    if (!hist.length) {
      return fin({ tag: 'new', w: null, r: lo, sets: nSets, rir: 2, last: null, why: `First time: pick a weight you could lift for about ${hi + 2} reps. Do ${lo}–${hi} and stop with 1–2 left.` });
    }
    const ls = hist[0].sets, fmt = s => (s.w ? round(toUnit(s.w, unit), 0.5) + '×' : '') + s.r + (s.rir != null && s.rir !== '' ? '@' + s.rir : '');
    const last = { date: hist[0].date, text: ls.map(fmt).join(', ') };
    const topLb = Math.max(...ls.map(s => s.w || 0)), topU = round(toUnit(topLb, unit), 0.5);
    const atTop = ls.filter(s => (s.w || 0) === topLb);
    const minReps = Math.min(...atTop.map(s => s.r));
    const rirs = ls.map(s => s.rir).filter(v => v != null && v !== '').map(Number);
    const allEasy = rirs.length === ls.length && rirs.every(v => v >= 3);
    const allHit = ls.length >= Math.min(nSets, 2) && atTop.every(s => s.r >= hi);
    const dropOff = ls.length >= 3 && ls[0].r - ls[ls.length - 1].r >= 3 && rirs.length && rirs[0] === 0;
    const tip = dropOff ? 'Your reps fell off a lot across sets. Rest a bit longer (2–3 min on big lifts).' : '';

    // Bodyweight with no added load: reps, then load.
    if (!topLb) {
      if (allHit) return fin({ tag: 'up', w: fromUnit(step(ex, unit, lib), unit), r: lo, sets: nSets, rir: 2, last, tip, why: `Top of the range on every set. Add ${step(ex, unit, lib)} ${unit} (belt, vest or dumbbell) or a harder variation.` });
      return fin({ tag: 'reps', w: null, r: Math.min(hi, minReps + 1), sets: nSets, rir: 2, last, tip, why: 'Beat last time by a rep on your weakest set.' });
    }
    // Two sessions under the bottom of the range at the same weight: back off.
    if (hist.length >= 2) {
      const p = hist[1].sets, pTop = Math.max(...p.map(s => s.w || 0)), pMin = Math.min(...p.filter(s => (s.w || 0) === pTop).map(s => s.r));
      if (pTop === topLb && minReps < lo && pMin < lo) {
        const dU = round(topU * 0.9, step(ex, unit, lib));
        return fin({ tag: 'deload', w: fromUnit(dU, unit), r: hi, sets: nSets, rir: 2, last, tip, why: `Below ${lo} reps twice in a row. Drop about 10% to ${dU} ${unit}, build back up to ${hi}, and you'll pass your old best.` });
      }
    }
    const st = step(ex, unit, lib), big = st / topU > 0.1;
    if (allHit || allEasy) {
      // Rep extension when the next jump would be over ~10%.
      if (big && allHit && minReps < hi + 4) return fin({ tag: 'reps', w: fromUnit(topU, unit), r: Math.min(hi + 4, minReps + 1), sets: nSets, rir: 2, last, tip, why: `The next jump (+${st} ${unit}) is over 10% of this weight, so keep going for more reps first (up to ${hi + 4}), then go up.` });
      const jump = allEasy && allHit ? st * 2 : st;
      const nU = topU + jump;
      const why = allEasy && !allHit ? `Every set had 3+ reps left, so it's too light. Go up ${jump} ${unit} now.`
        : allEasy ? `Top of the range with 3+ reps left. Take a double jump (+${jump} ${unit}).`
          : `You hit ${hi} on every set. Add ${jump} ${unit} and start back at ${lo}.`;
      return fin({ tag: 'up', w: fromUnit(nU, unit), r: lo, sets: nSets, rir: 2, last, tip, why });
    }
    if (isStalled(hist)) return fin({ tag: 'stall', w: fromUnit(topU, unit), r: Math.min(hi, minReps + 1), sets: nSets, rir: 2, last, tip, why: 'No progress over your last 3 sessions. Try a swap to a similar exercise, a new rep range, or drop 10% and build back up.' });
    return fin({ tag: 'same', w: fromUnit(topU, unit), r: Math.min(hi, minReps + 1), sets: nSets, rir: 2, last, tip, why: `Same weight, aim for ${Math.min(hi, minReps + 1)}+ on every set with 1–2 left in the tank.` });
  }

  /* ---------- warm-ups and plates ---------- */
  const BAR = { lb: 45, kg: 20 };
  const PLATES = { lb: [45, 35, 25, 10, 5, 2.5], kg: [25, 20, 15, 10, 5, 2.5, 1.25] };
  /** Plates per side for a barbell weight given in the display unit. */
  function plates(wU, unit, bar = BAR[unit]) {
    let side = (wU - bar) / 2; const out = [];
    if (side < 0) return { bar, perSide: [], exact: false, under: true };
    for (const p of PLATES[unit]) while (side >= p - 1e-9) { out.push(p); side -= p; }
    return { bar, perSide: out, exact: side < 1e-6, left: side * 2 };
  }
  /** Warm-up sets (in the display unit) leading up to a working weight. */
  function warmups(ex, wLb, unit, lib) {
    if (!wLb) return [];
    const d = describe(ex, lib), wU = round(toUnit(wLb, unit), 0.5), st = step(ex, unit, lib);
    if (d.k !== 'compound') return [];
    if (d.eq === 'barbell') {
      const bar = BAR[unit], out = [];
      if (wU <= bar * 1.5) return [{ w: bar, r: 10 }];
      out.push({ w: bar, r: 10 });
      for (const [pct, r] of [[0.5, 5], [0.7, 3], [0.85, 1]]) {
        const w = round(wU * pct, unit === 'kg' ? 2.5 : 5);
        if (w > out[out.length - 1].w + st / 2 && w < wU) out.push({ w, r });
      }
      return out;
    }
    if (d.eq === 'dumbbell' || d.eq === 'machine' || d.eq === 'cable') { const w = round(wU * 0.5, st); return w > 0 ? [{ w, r: 8 }] : []; }
    return [];
  }
  /** Rest between sets in seconds (ACSM: 2–3 min compounds, 1–2 min assistance). */
  const restFor = (ex, lib) => describe(ex, lib).k === 'compound' ? 150 : 90;

  /* ---------- exercises to avoid ---------- */
  // Some entries cover a whole family of variations, so swaps can't bring them back under another name.
  const FAMILY = {
    'back squat': x => /squat/i.test(x.n) && (x.e === 'barbell' || /^(back |barbell |box |front |overhead |zercher )?squat/i.test(x.n)) && !/split|sissy|goblet|leg press|hack/i.test(x.n),
    'deadlift': x => /deadlift|stiff[- ]?legs?\b|good morning/i.test(x.n),
    'romanian deadlift': x => /romanian|stiff[- ]?legs?\b|\brdl\b/i.test(x.n)
  };
  /** True if an exercise (library entry {n, e} or name) is on the avoid list. */
  function isAvoided(x, avoid) {
    if (!avoid || !avoid.length) return false;
    const o = typeof x === 'string' ? { n: x, e: '' } : x.n ? x : { n: x.name, e: x.eq || '' }, n = o.n.toLowerCase();
    return avoid.some(a => { const k = String(a).toLowerCase().trim(); return k && (n === k || (FAMILY[k] ? FAMILY[k](o) : n.includes(k))); });
  }

  /* ---------- swaps and hotel mode ---------- */
  const HOTEL = ['body only', 'bands', 'dumbbell', 'kettlebells', 'none'];
  function alternatives(lib, ex, opts = {}) {
    if (!lib) return [];
    const d = describe(ex, lib), n = ex.name.toLowerCase();
    if (!d.m.length) return [];
    const allowed = opts.hotel ? (opts.dumbbells ? HOTEL : ['body only', 'bands', 'none']) : null;
    return lib.filter(x => x.c !== 'stretching' && x.c !== 'cardio' && x.n.toLowerCase() !== n && x.m.some(m => d.m.includes(m)) && (!allowed || allowed.includes(x.e)) && !isAvoided(x, opts.avoid))
      .map(x => ({ x, score: (x.m[0] === d.m[0] ? 3 : 1) + (x.k === d.k ? 2 : 0) + (!allowed && x.e === d.eq ? 1 : 0) + (x.l === 'beginner' || x.l === 'intermediate' ? 0.5 : 0) + (x.x ? 0.5 : 0) + (x.c === 'strength' || x.c === 'powerlifting' ? 1.5 : 0) }))
      .sort((a, b) => b.score - a.score || a.x.n.localeCompare(b.x.n)).slice(0, opts.n || 6).map(a => a.x);
  }
  const needsGym = (ex, lib, dumbbells) => { const e = describe(ex, lib).eq; return !(dumbbells ? HOTEL : ['body only', 'bands', 'none']).includes(e); };

  /* ---------- weekly volume ---------- */
  const MAJOR = ['chest', 'lats', 'middle back', 'shoulders', 'biceps', 'triceps', 'quadriceps', 'hamstrings', 'glutes', 'calves', 'abdominals'];
  /** Fractional hard sets per muscle between two dates (1 primary, 0.5 secondary). */
  function muscleVolume(sessions, from, to, lib) {
    const v = {}, a = ymd(from), b = ymd(to);
    for (const s of sessions) {
      if (s.kind !== 'lift' || s.date < a || s.date > b) continue;
      for (const e of s.exercises || []) {
        const n = working(e.sets).length; if (!n) continue;
        const d = describe(e, lib);
        d.m.forEach(m => v[m] = (v[m] || 0) + n);
        d.s.forEach(m => { if (!d.m.includes(m)) v[m] = (v[m] || 0) + n * 0.5; });
      }
    }
    return v;
  }
  const volBand = n => n >= 20 ? 'high' : n >= 10 ? 'good' : n >= 6 ? 'building' : 'low';

  /* ---------- deload advice ---------- */
  function deloadAdvice(sessions, checkins, settings, today = new Date(), lib) {
    const reasons = [];
    const names = new Set(); sessions.forEach(s => s.kind === 'lift' && s.date >= ymd(addDays(today, -28)) && (s.exercises || []).forEach(e => names.add(e.name)));
    const stalled = [...names].filter(n => isStalled(historyFor(sessions, n)));
    if (stalled.length >= 3) reasons.push(stalled.length + ' lifts have stalled (' + stalled.slice(0, 3).join(', ') + ')');
    const recent = (checkins || []).filter(c => c.date >= ymd(addDays(today, -6)));
    const low = recent.filter(c => (c.energy && c.energy <= 2) || (c.sleepQ && c.sleepQ <= 2));
    if (low.length >= 4) reasons.push('low energy or sleep on ' + low.length + ' of the last 7 days');
    const lastDeload = settings.lastDeload || null;
    const weeks = []; for (let i = 0; i < 8; i++) { const ws = addDays(weekStart(today), -7 * i); weeks.push(sessions.filter(s => s.kind === 'lift' && s.date >= ymd(ws) && s.date <= ymd(addDays(ws, 6))).length); }
    const hardWeeks = weeks.slice(1).findIndex(n => n < 2); const run = hardWeeks < 0 ? 7 : hardWeeks;
    if (run >= 6 && (!lastDeload || lastDeload < ymd(addDays(today, -42)))) reasons.push(run + '+ straight weeks of training with no deload');
    return { suggest: reasons.length > 0, reasons, stalled };
  }

  /* ---------- cardio ---------- */
  const tanakaMax = age => Math.round(208 - 0.7 * age);
  /** HR zones. Karvonen (heart-rate reserve) if resting HR is known, else % of max. */
  function hrZones(age, maxHr, restHr) {
    const max = maxHr || tanakaMax(age || 30), cuts = [0.5, 0.6, 0.7, 0.8, 0.9, 1];
    const at = p => Math.round(restHr ? restHr + p * (max - restHr) : p * max);
    return ['Z1 Recovery', 'Z2 Endurance', 'Z3 Tempo', 'Z4 Threshold', 'Z5 Max'].map((name, k) => ({ z: k + 1, name, lo: at(cuts[k]), hi: k < 4 ? at(cuts[k + 1]) - 1 : max }));
  }
  const zoneOf = (hr, zones) => !hr ? null : hr < zones[0].lo ? 0 : (zones.find(z => hr >= z.lo && hr <= z.hi) || zones[zones.length - 1]).z;

  /* ---------- body ---------- */
  /** US Navy circumference body-fat estimate for men (inches). */
  function navyBf(waist, neck, height) {
    if (!waist || !neck || !height || waist <= neck) return null;
    return 86.010 * Math.log10(waist - neck) - 70.041 * Math.log10(height) + 36.76;
  }

  /* ---------- next workout ---------- */
  /** Suggest the routine you've done before that is most overdue. */
  function nextWorkout(sessions, today = new Date()) {
    const last = {};
    sessions.forEach(s => { if (s.kind === 'lift' && s.tpl) { if (!last[s.tpl] || s.date > last[s.tpl]) last[s.tpl] = s.date; } });
    const recent = Object.entries(last).filter(([, d]) => d >= ymd(addDays(today, -21)));
    if (recent.length < 2) return null;
    recent.sort((a, b) => a[1] < b[1] ? -1 : 1);
    const [name, date] = recent[0];
    return { name, date, days: Math.round((parseYmd(ymd(today)) - parseYmd(date)) / 864e5) };
  }

  /* ---------- weekly review ---------- */
  function weekSummary(data, ws, lib) {
    const we = addDays(ws, 6), a = ymd(ws), b = ymd(we), inW = x => x.date >= a && x.date <= b;
    const S = data.sessions.filter(inW), lifts = S.filter(s => s.kind === 'lift'), cardio = S.filter(s => s.kind === 'cardio'), stretch = S.filter(s => s.kind === 'stretch');
    let sets = 0, tonnage = 0, prs = 0;
    lifts.forEach(s => (s.exercises || []).forEach(e => {
      const w = working(e.sets); sets += w.length; tonnage += w.reduce((t, x) => t + (x.w || 0) * x.r, 0);
      const prev = bestE1rm(data.sessions, e.name, s.ts); if (prev && bestOf(w) > prev + 0.01) prs++;
    }));
    const byType = {}; cardio.forEach(c => { const t = byType[c.type] || (byType[c.type] = { min: 0, km: 0, n: 0 }); t.min += cardioMin(c); t.km += +c.km || 0; t.n++; });
    const avgW = (from, to) => { const w = data.body.filter(x => x.w && x.date >= ymd(from) && x.date <= ymd(to)).map(x => x.w); return w.length ? w.reduce((p, q) => p + q, 0) / w.length : null; };
    const wNow = avgW(ws, we), wPrev = avgW(addDays(ws, -7), addDays(ws, -1));
    const food = (data.food || []).filter(inW), days = new Set(food.map(f => f.date)).size;
    const kcal = days ? food.reduce((t, f) => t + (+f.kcal || 0), 0) / days : null, prot = days ? food.reduce((t, f) => t + (+f.p || 0), 0) / days : null;
    const ck = (data.checkins || []).filter(inW), avg = k => { const v = ck.map(c => c[k]).filter(Boolean); return v.length ? v.reduce((p, q) => p + q, 0) / v.length : null; };
    const trainedDays = new Set(S.map(s => s.date)).size;
    return { from: a, to: b, lifts: lifts.length, sets, tonnage, prs, cardioMin: cardio.reduce((t, c) => t + cardioMin(c), 0), byType, stretchMin: stretch.reduce((t, s) => t + (+s.min || 0), 0), wNow, wPrev, kcal, prot, foodDays: days, energy: avg('energy'), sleep: avg('sleepH'), trainedDays, steps: avg('steps'), burned: (() => { const v = ck.filter(c => c.active || c.resting).map(c => (c.active || 0) + (c.resting || 0)); return v.length ? v.reduce((p, q) => p + q, 0) / v.length : null; })(), volume: muscleVolume(data.sessions, ws, we, lib) };
  }
  const cardioMin = c => c.sec ? c.sec / 60 : (+c.min || 0);

  /* ---------- badges ---------- */
  function badges(data, settings) {
    const L = data.sessions.filter(s => s.kind === 'lift'), Cc = data.sessions.filter(s => s.kind === 'cardio');
    const km = t => Cc.filter(c => c.type === t).reduce((a, c) => a + (+c.km || 0), 0);
    let prCount = 0; const best = {};
    [...L].sort((a, b) => (a.ts || 0) - (b.ts || 0)).forEach(s => (s.exercises || []).forEach(e => { const v = bestOf(working(e.sets)); if (best[e.name] && v > best[e.name] + 0.01) prCount++; if (v > (best[e.name] || 0)) best[e.name] = v; }));
    const days = [...new Set(data.sessions.map(s => s.date))].sort();
    let streak = 0, bestStreak = 0, prev = null;
    days.forEach(d => { streak = prev && ymd(addDays(parseYmd(prev), 1)) === d ? streak + 1 : 1; bestStreak = Math.max(bestStreak, streak); prev = d; });
    const goal = +settings.cardioGoal || 270; let cw = 0, bestCw = 0;
    for (let i = 26; i >= 1; i--) { const ws = addDays(weekStart(), -7 * i); const m = Cc.filter(c => c.date >= ymd(ws) && c.date <= ymd(addDays(ws, 6))).reduce((a, c) => a + cardioMin(c), 0); cw = m >= goal ? cw + 1 : 0; bestCw = Math.max(bestCw, cw); }
    const foodDays = {}; (data.food || []).forEach(f => foodDays[f.date] = (foodDays[f.date] || 0) + (+f.p || 0));
    let pStreak = 0, bestP = 0; Object.keys(foodDays).sort().forEach((d, i, arr) => { const ok = foodDays[d] >= (+settings.proteinGoal || 200) * 0.95; const cont = i && ymd(addDays(parseYmd(arr[i - 1]), 1)) === d; pStreak = ok ? (cont ? pStreak + 1 : 1) : 0; bestP = Math.max(bestP, pStreak); });
    const weighs = data.body.filter(b => b.w).length;
    const B = (id, name, desc, have, need) => ({ id, name, desc, have: Math.min(have, need), need, got: have >= need });
    return [
      B('first', 'First rep', 'Log your first workout', L.length, 1),
      B('w10', 'Regular', '10 workouts', L.length, 10), B('w50', 'Committed', '50 workouts', L.length, 50), B('w100', 'Centurion', '100 workouts', L.length, 100), B('w250', 'Lifer', '250 workouts', L.length, 250),
      B('s7', 'On a roll', '7-day training streak', bestStreak, 7), B('s30', 'Unbreakable', '30-day training streak', bestStreak, 30),
      B('pr1', 'New best', 'Set your first PR', prCount, 1), B('pr25', 'PR machine', '25 PRs', prCount, 25), B('pr100', 'Record keeper', '100 PRs', prCount, 100),
      B('c1', 'Engine', 'Hit your weekly cardio goal', bestCw, 1), B('c4', 'Aerobic base', 'Cardio goal 4 weeks running', bestCw, 4), B('c12', 'Ironman in training', 'Cardio goal 12 weeks running', bestCw, 12),
      B('run100', 'Road runner', 'Run 100 km total', km('Run'), 100), B('bike500', 'Wheels', 'Ride 500 km total', km('Bike'), 500), B('swim10', 'Fish', 'Swim 10 km total', km('Swim'), 10),
      B('padel10', 'Padel regular', '10 padel sessions', Cc.filter(c => c.type === 'Padel').length, 10),
      B('wt30', 'Scale habit', '30 weigh-ins', weighs, 30), B('p7', 'Protein week', 'Hit protein 7 days in a row', bestP, 7),
      B('st10', 'Bendy', '10 stretch sessions', data.sessions.filter(s => s.kind === 'stretch').length, 10),
      B('ph5', 'Before and after', '5 progress photos', (data.photoCount || 0), 5),
      B('dexa2', 'Scanned', '2 DEXA scans logged', (data.dexa || []).length, 2)
    ];
  }

  const Coach = { isAvoided, describe, e1rm, step, historyFor, bestE1rm, bestOf, isStalled, recommend, plates, warmups, restFor, alternatives, needsGym, MAJOR, muscleVolume, volBand, deloadAdvice, tanakaMax, hrZones, zoneOf, navyBf, nextWorkout, weekSummary, cardioMin, badges, BAR, PLATES };
  if (typeof module !== 'undefined' && module.exports) module.exports = Coach; else root.Coach = Coach;
})(typeof self !== 'undefined' ? self : this);
