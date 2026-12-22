/* Lift tab: log what you actually do, with coach targets per exercise. Also the exercise library. */
(function () {
  'use strict';
  const A = App, { C, K, $, esc, cap, D, S } = A;

  /* ---------- routines ---------- */
  const routineNames = () => [...new Set([...Object.keys(C.TEMPLATES), ...Object.keys(S.routines)])].filter(n => !S.hiddenRoutines.includes(n));
  const routineList = n => S.routines[n] || S.tplOverrides[n] || C.TEMPLATES[n] || [];

  /* ---------- exercise defaults ---------- */
  function fromLib(x) {
    if (x.c === 'stretching') return { name: x.n, sets: 2, lo: 30, hi: 60, bw: 1, time: 1, eq: x.e, m: x.m, s: x.s, k: 'isolation' };
    const r = x.c === 'plyometrics' ? [5, 8] : x.c === 'cardio' ? [30, 60] : x.k === 'compound' ? [6, 10] : [10, 15];
    return { name: x.n, sets: 3, lo: r[0], hi: r[1], bw: x.e === 'body only' ? 1 : 0, time: x.c === 'cardio' ? 1 : 0, eq: x.e, m: x.m, s: x.s, k: x.k || 'isolation' };
  }
  /** Best known definition for an exercise name: last logged, a routine, the library, or a plain default. */
  function defFor(name) {
    const n = name.toLowerCase();
    for (const s of D.sessions) { const e = s.kind === 'lift' && (s.exercises || []).find(x => x.name.toLowerCase() === n && x.lo); if (e) return { name: e.name, sets: Math.max(1, (e.sets || []).filter(x => !x.warm).length), lo: e.lo, hi: e.hi, bw: e.bw, time: e.time, eq: e.eq, m: e.m, s: e.s, k: e.k }; }
    for (const r of routineNames()) { const e = routineList(r).find(x => x.name.toLowerCase() === n); if (e) return { ...e }; }
    const L = A.libFind(name); if (L) return fromLib(L);
    return { name, sets: 3, lo: 8, hi: 12 };
  }
  const rowsFor = e => Array.from({ length: e.sets || 3 }, () => ({ w: '', r: '', rir: '', done: false }));
  const mkEx = def => ({ ...def, rows: rowsFor(def) });

  /* ---------- draft ---------- */
  let draft = A.ls.get('draft2', null);
  const saveDraft = () => A.ls.set('draft2', draft);
  function startWorkout(name, list) {
    list = (list || []).map(e => { if (!K.isAvoided(e.name, S.avoid)) return e; const r = { 'back squat': 'Leg press', 'romanian deadlift': 'Hamstring curl', 'deadlift': 'Hip thrust' }[e.name.toLowerCase()]; return r ? { name: r, sets: e.sets } : null; }).filter(Boolean)
      .filter((e, i, a) => a.findIndex(x => x.name.toLowerCase() === e.name.toLowerCase()) === i);
    draft = { active: true, name: name || 'Workout', date: A.todayStr(), notes: '', started: null, routine: list.length ? name : null, ex: list.map(e => mkEx({ ...defFor(e.name), ...e })) };
    saveDraft(); A.setView('lift');
  }
  /** The exercise list to repeat a logged session. */
  const fromSession = s => s.exercises.map(x => ({ name: x.name, sets: x.sets.filter(y => !y.warm).length || 3, lo: x.lo || 8, hi: x.hi || 12, bw: x.bw, time: x.time, eq: x.eq, m: x.m, s: x.s, k: x.k }));
  const lastNamed = n => D.sessions.find(s => s.kind === 'lift' && (s.tpl || s.name || 'Workout') === n && (s.exercises || []).length);
  const listFor = n => routineList(n).length ? routineList(n) : lastNamed(n) ? fromSession(lastNamed(n)) : [];
  const startByName = n => startWorkout(n, listFor(n));
  A.startByName = startByName; A.listFor = listFor; A.routineNames = routineNames; A.routineList = routineList;
  const sore = () => { const c = D.checkins.find(x => x.date === A.todayStr()); return c && c.sore ? c.sore : {}; };

  /* ---------- render ---------- */
  const work = e => e.rows.filter(r => !r.warm);
  const isDone = e => work(e).every(r => r.done);
  const counts = () => ({ done: draft.ex.reduce((a, e) => a + work(e).filter(r => r.done).length, 0), total: draft.ex.reduce((a, e) => a + work(e).length, 0) });
  const active = () => !!(draft && draft.active);
  /** Drafts saved by older versions have no `open`, so fall back to the first unfinished exercise. */
  const openIdx = () => draft.open === undefined ? draft.ex.findIndex(e => !isDone(e)) : draft.open;
  /** The unfinished exercise to offer after `i`: the next one below, else the first one skipped. -1 when none are left. */
  const nextIdx = i => { const below = draft.ex.findIndex((x, k) => k > i && !isDone(x)); return below >= 0 ? below : draft.ex.findIndex((x, k) => k !== i && !isDone(x)); };

  function render() {
    const v = $('v-lift');
    if (!active()) { v.innerHTML = A.trainNav() + startScreen(); return; }
    const deload = A.inDeload(), lib = A.lib(), open = openIdx();
    const gymNeeded = S.hotel && draft.ex.some(e => K.needsGym(e, lib, S.hotelDumbbells));
    v.innerHTML = `
      ${deload ? '<p class="hint">Deload week: half the sets, same weights, stop with 3 or more reps left.</p>' : ''}
      ${gymNeeded ? '<div class="card"><p>Hotel mode is on and some of these need a gym.</p><button class="btn ghost sm wide" data-a="hotelall">Swap them for hotel versions</button></div>' : ''}
      ${draft.ex[open] ? exOpen(draft.ex[open], open, deload, lib) : ''}
      ${draft.ex.length ? '<h2>Exercises</h2>' : ''}${draft.ex.map((e, i) => exClosed(e, i, deload, lib, i === open)).join('') || '<p class="empty">Add the first exercise you\'re doing. Each one remembers its own history.</p>'}
      <button class="btn ghost wide" data-a="add">Add exercise</button>
      <details class="more"><summary>Name, date and notes</summary>
        <label for="wName">Name</label><input id="wName" value="${esc(draft.name)}">
        <label for="wDate">Date</label><input type="date" id="wDate" value="${esc(draft.date)}">
        <label for="wNotes">Notes</label><textarea id="wNotes">${esc(draft.notes)}</textarea></details>
      <button class="link warn" data-a="discard">Discard workout</button>`;
  }

  function startScreen() {
    const names = routineNames(), last = n => { const s = lastNamed(n); return s ? 'Last done ' + A.fmtDate(s.date) : 'Not done yet'; };
    const seen = new Set(names), past = D.sessions.filter(s => { const n = s.tpl || s.name || 'Workout'; return s.kind === 'lift' && (s.exercises || []).length && !seen.has(n) && seen.add(n); }).slice(0, 6);
    const row = (n, sub) => `<button class="li" data-routine="${esc(n)}"><span><b>${esc(n)}</b><span class="hint">${esc(sub)}</span></span><span class="go">${A.icon('right')}</span></button>`;
    const nxt = K.nextWorkout(D.sessions), up = nxt && listFor(nxt.name);
    return `
      ${nxt ? A.heroCard({ left: 'Up next', right: up.length + ' exercises', body: `<strong class="big">${esc(nxt.name)}</strong><p class="hint">Last done ${esc(A.fmtDate(nxt.date))}</p><button class="btn wide" data-start="${esc(nxt.name)}">Start workout</button>` }) : ''}
      <button class="btn ${nxt ? 'ghost ' : ''}wide" data-a="empty" style="margin-top:0">Start empty workout</button>
      <h2>Routines</h2>
      <div class="list">${names.map(n => row(n, listFor(n).length + ' exercises. ' + last(n))).join('') || '<p class="empty">Finish a workout and save it as a routine to see it here.</p>'}</div>
      ${S.hiddenRoutines.length ? '<button class="link" data-a="unhide">Show deleted starter routines</button>' : ''}
      ${past.length ? `<h2>Past workouts</h2><div class="list">${past.map(s => row(s.tpl || s.name || 'Workout', A.fmtDate(s.date) + ', ' + s.exercises.length + ' exercises')).join('')}</div>` : ''}
      <h2>Tools</h2>
      <div class="list"><button class="li" data-a="lib"><span>Exercise library</span><span class="go">${A.icon('right')}</span></button>
        <button class="li" data-a="plates"><span>Plate calculator</span><span class="go">${A.icon('right')}</span></button></div>`;
  }
  const targetText = (rec, e) => (rec.w != null && rec.w !== 0 ? A.W(rec.w) + ' ' + A.U() + ' × ' : '') + rec.r + (e.time ? ' s' : rec.w ? '' : ' reps');

  /** What a routine holds and today's targets, before you commit to starting it. */
  function routineSheet(n) {
    const list = listFor(n), prev = lastNamed(n), saved = routineNames().includes(n), deload = A.inDeload();
    const differs = prev && JSON.stringify(prev.exercises.map(e => e.name)) !== JSON.stringify(list.map(e => e.name));
    A.openSheet(n, `<div class="list">${list.map(e => { const rec = K.recommend(D.sessions, e, A.U(), { lib: A.lib(), deload }); return `<div class="kv"><b style="text-align:left">${esc(e.name)}</b><span class="hint" style="white-space:nowrap">${rec.sets} × ${esc(rec.last ? targetText(rec, e) : e.lo + '–' + e.hi + (e.time ? ' s' : ' reps'))}</span></div>`; }).join('') || '<p class="empty">No exercises saved in this one.</p>'}</div>
      <button class="btn wide" data-a="start">Start ${esc(n)}</button>
      ${differs ? `<button class="btn ghost wide" data-a="repeat">Repeat ${esc(A.fmtDate(prev.date))} instead</button>` : ''}
      ${saved ? '<button class="link warn" data-a="delr">Delete routine</button>' : ''}`, ev => {
      const b = ev.target.closest('[data-a]'); if (!b) return;
      if (b.dataset.a === 'delr') {
        if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Tap again to delete'; return; }
        delete S.routines[n]; delete S.tplOverrides[n]; if (C.TEMPLATES[n]) S.hiddenRoutines.push(n);
        A.saveSettings(); A.closeSheet(); render(); A.toast(n + ' deleted'); return;
      }
      A.closeSheet(); startWorkout(n, b.dataset.a === 'repeat' ? fromSession(prev) : list);
    });
  }

  function exClosed(e, i, deload, lib, now) {
    const rows = work(e), done = rows.filter(r => r.done), rec = K.recommend(D.sessions, e, A.U(), { lib, deload });
    const sub = done.length ? `${done.length} of ${rows.length} sets: ${done.map(r => (+r.w ? r.w + '×' : '') + r.r).join(', ')}` : `${rec.sets} sets${rec.last ? ' of ' + targetText(rec, e) : ''}`;
    return `<div class="ex" data-i="${i}"><button class="exrow ${isDone(e) ? 'done' : ''}" data-a="open" ${now ? 'aria-current="true"' : ''}><span><b>${esc(e.name)}</b><br><span class="hint">${esc(sub)}</span></span>${isDone(e) ? `<span class="go good">${A.icon('check')}</span>` : now ? '<span class="act">Now</span>' : ''}</button></div>`;
  }
  /** Weight to offer for a row: what you just lifted if you changed it, else the coach target. */
  const weightHint = (e, j, pw) => { const prev = e.rows.slice(0, j).filter(r => !r.warm && r.done && r.w !== '').pop(); return e.rows[j].warm ? '' : prev ? prev.w : pw; };

  const clock = s => Math.floor(Math.abs(s) / 60) + ':' + String(Math.abs(s) % 60).padStart(2, '0');
  function restRing() {
    const t = A.timer(), ex = draft && draft.ex[openIdx()], plan = S.rest === 'auto' ? (ex ? K.restFor(ex, A.lib()) : 0) : +S.rest;
    return A.ring(t ? t.left / t.len : 0, 52, 10, `<b class="${t && t.left < 0 ? 'over' : ''}">${t ? (t.left < 0 ? '+' : '') + clock(t.left) : clock(plan)}</b><span class="hint">rest</span>`);
  }
  /** Sizes the two big numbers to their digits, and steps the type down when both are long. */
  function fitNow(box) {
    const len = [...box.querySelectorAll('input')].map(x => { const n = Math.max(1, (x.value || x.placeholder).length); x.style.width = n + 'ch'; return n; });
    box.classList.toggle('long', len[0] + len[1] > 5);
  }
  function exOpen(e, i, deload, lib) {
    const rec = K.recommend(D.sessions, e, A.U(), { lib, deload }), d = K.describe(e, lib), so = sore();
    const pw = rec.w ? A.W(rec.w) : e.bw ? '0' : '', best = K.bestE1rm(D.sessions, e.name, Date.now());
    const hurt = d.m.filter(m => so[m]), unitLbl = e.time ? 'sec' : 'reps', cur = e.rows.findIndex(r => !r.done);
    const flags = [hurt.length ? cap(hurt.join(' and ')) + ' marked sore today.' : '', S.hotel && K.needsGym(e, lib, S.hotelDumbbells) ? 'Needs a gym.' : '', K.isAvoided(e, S.avoid) ? 'On your avoid list. Tap Swap.' : ''].filter(Boolean).join(' ');
    const rows = work(e), done = rows.filter(r => r.done), row = e.rows[cur], n = row && !row.warm ? rows.indexOf(row) : -1;
    const prev = K.historyFor(D.sessions, e.name)[0], was = prev && (prev.sets[Math.max(0, n)] || prev.sets[prev.sets.length - 1]);
    const max = r => (r.done && !r.warm && r.w !== '' && !e.time && K.e1rm(A.fromU(r.w), +r.r, r.rir)) || 0, now = Math.max(0, ...e.rows.map(max));
    const input = (f, r, j, hint, label) => `<input type="number" inputmode="${f === 'w' ? 'decimal' : 'numeric'}" ${f === 'w' ? 'step="0.5"' : ''} min="0" aria-label="${label}" data-f="${f}" data-j="${j}" value="${esc(r[f])}" placeholder="${esc(hint)}">`;
    const wHint = (r, j) => weightHint(e, j, pw), rHint = r => r.warm ? '' : rec.r, len = row ? [row.w || wHint(row, cur), row.r || rHint(row)].map(x => Math.max(1, String(x).length)) : [];
    const setName = row ? row.warm ? 'Warm-up set' : `Set ${n + 1} of ${rows.length}` : `All ${rows.length} sets done`;
    const next = draft.ex[nextIdx(i)], gap = best && now ? C.toUnit(best - now, A.U()) : 0;
    let k = 0;
    const table = e.rows.map((r, j) => {
      const lbl = r.warm ? 'Warm' : ++k, name = r.warm ? 'Warm-up set' : 'Set ' + k, pr = best && max(r) > best + 0.01;
      if (j === cur) return '';
      const num = r.done && !r.warm && !e.time ? `<button class="n" data-a="rir" data-j="${j}" aria-label="${name}, change reps left">${lbl}<small>${r.rir === '' || r.rir == null ? 'left?' : (+r.rir === 4 ? '4+' : r.rir) + ' left'}</small></button>` : `<span class="n">${lbl}</span>`;
      return `${num}${input('w', r, j, wHint(r, j), name + ' weight')}${input('r', r, j, rHint(r), name + ' ' + unitLbl)}
          <button class="tick" data-j="${j}" aria-pressed="${r.done}" aria-label="${name} done${pr ? ', new record' : ''}">${A.icon(pr ? 'star' : 'check')}</button>`;
    }).join('');
    return `<div class="ex open" data-i="${i}">
      <div class="hero"><div class="exhead"><span>${setName}</span><span class="grow" style="text-align:right">${was ? 'Last time ' + (was.w ? A.W(was.w) + ' × ' : '') + was.r + (e.time ? ' s' : was.w ? '' : ' reps') : ''}</span><button class="icon" data-a="menu" aria-label="Options for ${esc(e.name)}">${A.icon('dots')}</button></div>
        ${row ? `<div class="now-set ${len[0] + len[1] > 5 ? 'long' : ''}">${input('w', row, cur, wHint(row, cur), setName + ' weight').replace('<input', `<input style="width:${len[0]}ch"`)}<small>${A.U()}${e.bw ? ' added' : ''}</small><em aria-hidden="true">×</em>${input('r', row, cur, rHint(row), setName + ' ' + unitLbl).replace('<input', `<input style="width:${len[1]}ch"`)}${e.time ? '<small>sec</small>' : ''}</div>` : ''}
        <div class="segs" aria-hidden="true">${rows.map(r => `<i class="${r.done ? 'd' : r === row ? 'c' : ''}"></i>`).join('')}</div>
        ${row ? `<button class="btn wide" data-a="log" data-j="${cur}">Log set</button>` : `${next ? `<button class="btn wide" data-a="next">Next: ${esc(next.name)}</button>` : ''}<button class="btn ${next ? 'ghost ' : ''}wide" data-a="addset">Add set</button>`}</div>
      <p class="hint why">${esc(rec.why)}${rec.tip ? ' ' + esc(rec.tip) : ''}${rec.last ? ` Last time, ${esc(A.fmtDate(rec.last.date))}: ${esc(rec.last.text.replace(/@\d+/g, ''))}.` : ''}${flags ? ` <span style="color:var(--gold)">${esc(flags)}</span>` : ''}</p>
      <div class="card" id="rest"><div class="rest"><div class="restring">${restRing()}</div><div class="grow">${best || now
        ? `<p class="hint">Estimated max</p><p class="figure">${A.W(now || best)}<small>${A.U()}</small></p><div class="meter"><i style="width:${best ? Math.min(100, (now || best) / best * 100) : 100}%"></i></div><p class="hint">${!now ? 'Your best so far' : !best || gap < -0.01 ? 'New record' : gap < 0.05 ? 'Matches your best' : `${+gap.toFixed(1)} ${A.U()} under your best`}</p>`
        : `<p class="hint">${done.length} of ${rows.length} sets done</p>`}</div></div>
        <div class="three" id="restBtns" ${A.timer() ? '' : 'hidden'}><button class="btn ghost sm" data-timer="tMinus" aria-label="15 seconds less">−15</button><button class="btn ghost sm" data-timer="tPlus" aria-label="15 seconds more">+15</button><button class="btn ghost sm" data-timer="tStop">Skip</button></div></div>
      ${d.eq === 'barbell' ? `<div class="card plates">${plateArt(curWeight(e, pw))}</div>` : ''}
      <div class="card">${table ? `<div class="sets"><span class="h">Set</span><span class="h">${e.bw ? 'Added ' + A.U() : A.U()}</span><span class="h">${cap(unitLbl)}</span><span></span>${table}</div>` : ''}
      ${row ? '<button class="link" data-a="addset">Add set</button>' : ''}</div>
    </div>`;
  }

  /* ---------- plates on the bar ---------- */
  // Standard gym colours: [fill, height, thickness].
  const BLUE = '#3f7bff', RED = '#d63a50', YELLOW = '#e6b422', GREEN = '#2fb57a', GREY = '#dfe5f3', STEEL = '#a9b4cc';
  const PLATE = {
    lb: { 45: [BLUE, 84, 18], 35: [YELLOW, 72, 16], 25: [GREEN, 60, 14], 10: [GREY, 44, 10], 5: [GREY, 34, 8], 2.5: [STEEL, 26, 6] },
    kg: { 25: [RED, 84, 18], 20: [BLUE, 84, 16], 15: [YELLOW, 72, 14], 10: [GREEN, 60, 12], 5: [GREY, 44, 9], 2.5: [GREY, 34, 7], 1.25: [STEEL, 26, 5] }
  };
  const curWeight = (e, pw) => { const j = e.rows.findIndex(r => !r.done && !r.warm); const r = e.rows[j < 0 ? e.rows.length - 1 : j]; return +(r.w !== '' ? r.w : weightHint(e, e.rows.indexOf(r), pw)) || 0; };
  function plateArt(w, bar) {
    if (!w) return '';
    const u = A.U(), p = K.plates(w, u, bar || undefined); if (p.under) return `<h2>On the bar</h2><p class="hint">Lighter than the ${p.bar} ${u} bar</p>`;
    const total = p.perSide.reduce((a, x) => a + PLATE[u][x][2] + 2, 0), k = Math.min(1, 200 / (total || 1)); let x = 92;
    const text = (p.perSide.length ? p.perSide.join(' + ') + ' per side' : 'Just the bar') + (p.exact ? '' : `, ${+p.left.toFixed(2)} ${u} short`);
    return `<div class="row between"><h2>On the bar</h2><span class="hint">${esc(text)}</span></div><svg viewBox="0 0 320 88" aria-hidden="true"><rect x="0" y="41" width="86" height="6" fill="${STEEL}"/><rect x="82" y="34" width="8" height="20" rx="1" fill="${GREY}"/><rect x="90" y="39" width="230" height="10" rx="1" fill="${STEEL}"/>${p.perSide.map(q => { const [c, h, t] = PLATE[u][q], o = `<rect x="${x.toFixed(1)}" y="${44 - h / 2}" width="${(t * k).toFixed(1)}" height="${h}" rx="3" fill="${c}"/>`; x += (t + 2) * k; return o; }).join('')}</svg>`;
  }

  function exerciseNames() {
    const set = new Set();
    D.sessions.forEach(s => (s.exercises || []).forEach(e => set.add(e.name)));
    routineNames().forEach(r => routineList(r).forEach(e => set.add(e.name)));
    (A.lib() || []).forEach(x => x.c !== 'stretching' && set.add(x.n));
    [...set].forEach(n => K.isAvoided(n, S.avoid) && set.delete(n));
    return [...set].sort((a, b) => a.localeCompare(b));
  }
  /** Search-or-type picker used to add and to swap. Suggestions show until you type. */
  function pickSheet(title, note, suggestions, onPick) {
    const all = exerciseNames(), row = (n, sub) => `<button class="li" data-pick="${esc(n)}"><span><b>${esc(n)}</b>${sub ? `<span class="hint">${esc(sub)}</span>` : ''}</span></button>`;
    const draw = () => {
      const raw = $('pkQ').value.trim(), q = raw.toLowerCase().split(/\s+/).filter(Boolean);
      const hits = q.length ? all.filter(n => q.every(w => n.toLowerCase().includes(w))).sort((a, b) => b.toLowerCase().startsWith(q[0]) - a.toLowerCase().startsWith(q[0]) || a.length - b.length).slice(0, 12) : null;
      $('pkList').innerHTML = hits ? hits.map(n => row(n)).join('') + (hits.some(n => n.toLowerCase() === raw.toLowerCase()) ? '' : row(raw, 'Use this name')) : suggestions.map(x => row(x.n, x.sub)).join('');
    };
    A.openSheet(title, `<input id="pkQ" type="search" placeholder="Search or type a name" aria-label="Exercise" autocomplete="off">${note ? `<p class="hint gap">${esc(note)}</p>` : ''}<div id="pkList"></div><button class="btn ghost wide" data-lib>Browse the full library</button>`, ev => {
      if (ev.target.closest('[data-lib]')) { A.closeSheet(); openLibrary('lift'); return; }
      const b = ev.target.closest('[data-pick]'); if (b) { A.closeSheet(); onPick(b.dataset.pick); }
    });
    $('pkQ').oninput = draw; draw();
  }
  function addSheet() {
    const cnt = {}; D.sessions.slice(0, 60).forEach(s => (s.exercises || []).forEach(e => cnt[e.name] = (cnt[e.name] || 0) + 1));
    const have = new Set(draft.ex.map(e => e.name)), usual = Object.entries(cnt).filter(([n]) => !have.has(n)).sort((a, b) => b[1] - a[1]).slice(0, 12);
    pickSheet('Add exercise', usual.length ? 'Your usual exercises' : '', usual.map(([n]) => ({ n })), addByName);
  }

  /* ---------- events ---------- */
  const v = $('v-lift');
  v.addEventListener('input', e => {
    const t = e.target;
    if (t.id === 'wName') { draft.name = t.value; saveDraft(); $(draft.ex[openIdx()] ? 'topSub' : 'topTitle').textContent = head()[draft.ex[openIdx()] ? 'sub' : 'title']; return; }
    if (t.id === 'wNotes') { draft.notes = t.value; saveDraft(); return; }
    const f = t.dataset.f; if (!f) return;
    const card = t.closest('.ex'), ex = draft.ex[+card.dataset.i];
    ex.rows[+t.dataset.j][f] = t.value; saveDraft();
    if (t.closest('.now-set')) fitNow(t.parentNode);
    const art = card.querySelector('.plates');
    if (f === 'w' && art) { const rec = K.recommend(D.sessions, ex, A.U(), { lib: A.lib(), deload: A.inDeload() }); art.innerHTML = plateArt(curWeight(ex, rec.w ? A.W(rec.w) : '')); }
  });
  v.addEventListener('change', e => {
    const t = e.target;
    if (t.id === 'wDate' && t.value) { draft.date = t.value; saveDraft(); }
  });
  function addByName(n) {
    n = String(n || '').trim(); if (!n) return;
    draft.ex.push(mkEx(defFor(n))); draft.open = draft.ex.length - 1; changed(); showOpen();
  }
  const changed = () => { saveDraft(); A.refresh(); };
  const showOpen = () => scrollTo(0, 0);
  const askRir = (ex, j) => {
    const row = ex.rows[j], n = ex.rows.slice(0, j + 1).filter(r => !r.warm).length;
    A.ask(`${ex.name}, set ${n}: how many reps were left?`, [['0', '0'], ['1', '1'], ['2', '2'], ['3', '3'], ['4', '4+']], val => { row.rir = +val; saveDraft(); if (A.view() === 'lift') render(); });
  };
  const move = (i, by) => { const j = i + by; if (j < 0 || j >= draft.ex.length) return; draft.ex.splice(j, 0, draft.ex.splice(i, 1)[0]); draft.open = j; changed(); showOpen(); };
  v.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.start) { startByName(b.dataset.start); return; }
    if (b.dataset.routine) { routineSheet(b.dataset.routine); return; }
    const a = b.dataset.a;
    if (a === 'empty') { startWorkout('Workout', []); return; }
    if (a === 'unhide') { S.hiddenRoutines = []; A.saveSettings(); render(); return; }
    if (a === 'plates') { plateSheet(''); return; }
    if (a === 'lib') { A.openLibrary('lift'); return; }
    if (a === 'add') { addSheet(); return; }
    if (a === 'discard') { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Tap again to discard'; return; } endDraft(); A.refresh(); return; }
    if (a === 'hotelall') { hotelAll(); return; }
    const card = b.closest('.ex'); if (!card) return;
    const i = +card.dataset.i, ex = draft.ex[i];
    if (b.dataset.timer) { $(b.dataset.timer).click(); return; }
    if (b.classList.contains('tick') || a === 'log') { tick(card, i, +b.dataset.j); return; }
    if (a === 'open' || a === 'next') { draft.open = a === 'next' ? nextIdx(i) : i; changed(); showOpen(); return; }
    if (a === 'menu') { menuSheet(i); return; }
    if (a === 'rir') { askRir(ex, +b.dataset.j); return; }
    if (a === 'addset') { const l = work(ex).pop(); ex.rows.push({ w: l ? l.w : '', r: '', rir: '', done: false }); changed(); }
  });

  /** Mark a set done or not. Empty fields take the suggested numbers; the exercise stays open, since you may do more sets than planned. */
  function tick(card, i, j) {
    const ex = draft.ex[i], row = ex.rows[j]; row.done = !row.done;
    if (row.done) {
      card.querySelectorAll(`input[data-j="${j}"]`).forEach(inp => { if (inp.value === '' && inp.placeholder !== '') row[inp.dataset.f] = inp.placeholder; });
      if (!draft.started) draft.started = Date.now();
      if (!row.warm) {
        const more = draft.ex.some(x => !isDone(x)), sec = S.rest === 'auto' ? K.restFor(ex, A.lib()) : +S.rest;
        if (more && sec > 0) A.startTimer(sec, 'Rest'); else A.stopTimer();
        if (!ex.time) askRir(ex, j);
      }
    } else A.ask(null);
    draft.open = i; changed();
    const t = v.querySelector('.ex.open [data-a=log]') || v.querySelector(`.ex.open .tick[data-j="${j}"]`); if (t) t.focus({ preventScroll: true });
  }
  function endDraft() { draft = null; saveDraft(); A.stopTimer(); A.ask(null); }

  /** Everything you need now and then, kept off the set list. */
  function menuSheet(i) {
    const ex = draft.ex[i], lib = A.lib(), rec = K.recommend(D.sessions, ex, A.U(), { lib, deload: A.inDeload() });
    const warm = !ex.rows.some(r => r.warm) && rec.w ? K.warmups(ex, rec.w, A.U(), lib) : [], barbell = K.describe(ex, lib).eq === 'barbell';
    const item = (k, l, sub) => `<button class="li" data-m="${k}"><span>${l}${sub ? `<span class="hint">${esc(sub)}</span>` : ''}</span></button>`;
    A.openSheet(ex.name, `<div class="list">${item('info', 'How to and history')}${item('swap', 'Swap exercise')}${warm.length ? item('warm', 'Add warm-up sets', warm.map(x => x.w + '×' + x.r).join(', ')) : ''}
      ${item('range', 'Sets and rep range', `${work(ex).length} sets of ${ex.lo}–${ex.hi}${ex.time ? ' seconds' : ''}`)}${ex.rows.length > 1 ? item('delset', 'Remove last set') : ''}${barbell ? item('plate', 'Plate calculator') : ''}
      ${i > 0 ? item('up', 'Move up') : ''}${i < draft.ex.length - 1 ? item('down', 'Move down') : ''}</div><button class="link warn" data-m="del">Remove from workout</button>`, ev => {
      const b = ev.target.closest('[data-m]'); if (!b) return; const m = b.dataset.m;
      if (m === 'info') { infoSheet(ex.name, i); return; }
      if (m === 'swap') { swapSheet(i); return; }
      if (m === 'range') { rangeSheet(i); return; }
      if (m === 'plate') { plateSheet(curWeight(ex, rec.w ? A.W(rec.w) : '') || ''); return; }
      if (m === 'del' && !b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Tap again to remove'; return; }
      A.closeSheet();
      if (m === 'up') { move(i, -1); return; }
      if (m === 'down') { move(i, 1); return; }
      if (m === 'warm') ex.rows = [...warm.map(x => ({ w: String(x.w), r: String(x.r), rir: '', done: false, warm: true })), ...ex.rows];
      if (m === 'delset') ex.rows.pop();
      if (m === 'del') { draft.ex.splice(i, 1); draft.open = undefined; A.ask(null); }
      changed();
    });
  }

  /* ---------- finish ---------- */
  async function finish() {
    const ex = draft.ex.map(e => {
      const d = K.describe(e, A.lib());
      return {
        name: e.name, lo: e.lo, hi: e.hi, bw: !!e.bw, time: !!e.time, eq: d.eq, m: d.m, s: d.s, k: d.k,
        sets: e.rows.filter(r => r.r !== '' && (r.done || !r.warm)).map(r => ({ w: r.w === '' ? 0 : Math.round(A.fromU(r.w) * 10) / 10, r: +r.r, ...(r.rir !== '' && r.rir != null ? { rir: +r.rir } : {}), ...(r.warm ? { warm: true } : {}) }))
      };
    }).filter(e => e.sets.some(s => !s.warm));
    if (!ex.length) { A.toast('Enter reps for at least one set first'); return; }
    const now = Date.now(), ts = C.parseYmd(draft.date).getTime() + (now - new Date().setHours(0, 0, 0, 0));
    const prs = ex.filter(e => { const b = K.bestE1rm(D.sessions, e.name, ts); return b && K.bestOf(e.sets.filter(s => !s.warm)) > b + 0.01; }).map(e => e.name);
    const doc = { id: 'l' + now, kind: 'lift', date: draft.date, ts, tpl: draft.name, name: draft.name, unit: A.U(), notes: draft.notes || '', exercises: ex, mins: draft.started ? Math.round((now - draft.started) / 60000) : null, deload: A.inDeload() || undefined };
    try { await A.save('sessions', doc); } catch (err) { A.toast('Could not save. Try again.'); return; }
    const routineChanged = draft.routine && JSON.stringify(routineList(draft.routine).map(e => e.name)) !== JSON.stringify(draft.ex.map(e => e.name));
    if (draft.routine && routineChanged) { S.routines[draft.routine] = draft.ex.map(toRoutineEx); A.saveSettings(); }
    const wasName = draft.name, isRoutine = routineNames().includes(wasName);
    const sets = ex.reduce((t, e) => t + e.sets.filter(s => !s.warm).length, 0), vol = ex.reduce((t, e) => t + e.sets.filter(s => !s.warm).reduce((u, s) => u + s.w * s.r, 0), 0);
    const saved = draft.ex.map(toRoutineEx);
    endDraft(); A.setView('today');
    A.openSheet('Workout saved', `<div class="kv"><span>Exercises</span><b>${ex.length}</b></div><div class="kv"><span>Working sets</span><b>${sets}</b></div>
      <div class="kv"><span>Volume</span><b>${Math.round(C.toUnit(vol, A.U())).toLocaleString()} ${A.U()}</b></div>${doc.mins ? `<div class="kv"><span>Time</span><b>${doc.mins} min</b></div>` : ''}
      ${prs.length ? `<div class="kv"><span>New records</span><b>${prs.map(esc).join(', ')}</b></div>` : ''}
      ${routineChanged ? `<p class="hint gap">${esc(wasName)} now remembers your exercise changes.</p>` : ''}
      ${!isRoutine ? `<label for="rName">Save as a routine</label><div class="row"><input id="rName" value="${esc(wasName === 'Workout' ? '' : wasName)}" placeholder="Routine name" style="flex:1"><button class="btn ghost" data-a="saver">Save</button></div>` : ''}
      <button class="btn wide" data-close>Done</button><button class="link" data-a="health">Send to Apple Health</button>`, ev => {
      const b = ev.target.closest('button'); if (!b) return;
      if (b.dataset.a === 'saver') { const n = $('rName').value.trim(); if (!n) { A.toast('Name it first'); return; } S.routines[n] = saved; S.hiddenRoutines = S.hiddenRoutines.filter(x => x !== n); A.saveSettings(); A.toast('Saved routine ' + n); b.disabled = true; b.textContent = 'Saved'; }
      if (b.dataset.a === 'health' && A.sendToHealth) A.sendToHealth({ type: 'workout', kind: 'strength', date: doc.date, minutes: doc.mins || 45, name: doc.name });
    });
    if (S.healthAuto && A.sendToHealth) A.sendToHealth({ type: 'workout', kind: 'strength', date: doc.date, minutes: doc.mins || 45, name: doc.name });
  }
  const toRoutineEx = e => { const o = { name: e.name, sets: e.rows.filter(r => !r.warm).length, lo: e.lo, hi: e.hi }; ['bw', 'time', 'eq', 'm', 's', 'k'].forEach(k => e[k] && (o[k] = e[k])); return o; };

  /* ---------- sheets ---------- */
  function plateSheet(w) {
    const draw = () => {
      const val = +$('pW').value, bar = +$('pBar').value;
      if (!val) { $('pOut').innerHTML = ''; return; }
      $('pOut').innerHTML = plateArt(val, bar);
    };
    const bars = A.U() === 'kg' ? [20, 15, 10] : [45, 35, 25, 15];
    A.openSheet('Plate calculator', `<div class="grid2"><div><label for="pW">Total weight (${A.U()})</label><input id="pW" type="number" inputmode="decimal" value="${esc(w)}"></div>
      <div><label for="pBar">Bar</label><select id="pBar">${bars.map(b => `<option>${b}</option>`).join('')}</select></div></div><div id="pOut" class="plates"></div>`);
    $('pW').oninput = draw; $('pBar').onchange = draw; draw();
  }
  function rangeSheet(i) {
    const e = draft.ex[i];
    A.openSheet('Sets and rep range', `<div class="grid3"><div><label for="rS">Sets</label><input id="rS" type="number" inputmode="numeric" value="${e.rows.filter(r => !r.warm).length}"></div>
      <div><label for="rLo">Min ${e.time ? 'sec' : 'reps'}</label><input id="rLo" type="number" inputmode="numeric" value="${e.lo}"></div><div><label for="rHi">Max ${e.time ? 'sec' : 'reps'}</label><input id="rHi" type="number" inputmode="numeric" value="${e.hi}"></div></div>
      <label class="check gap"><input type="checkbox" id="rBw" ${e.bw ? 'checked' : ''}> Bodyweight (weight = added load)</label>
      <label class="check"><input type="checkbox" id="rTime" ${e.time ? 'checked' : ''}> Timed (seconds, not reps)</label>
      <p class="hint">Strength: 3–6 reps. Muscle: 6–12 works well, and up to 30 still builds muscle if you get close to failure. The coach adds weight when you hit the top of the range on every set.</p>
      <button class="btn wide" data-a="ok">Save</button>`, ev => {
      if (!ev.target.closest('[data-a=ok]')) return;
      const n = Math.max(1, +$('rS').value || 3), lo = +$('rLo').value || e.lo, hi = Math.max(lo, +$('rHi').value || e.hi);
      e.lo = lo; e.hi = hi; e.bw = $('rBw').checked ? 1 : 0; e.time = $('rTime').checked ? 1 : 0;
      const sets = work(e), warm = e.rows.filter(r => r.warm);
      while (sets.length < n) sets.push({ w: sets.length ? sets[sets.length - 1].w : '', r: '', rir: '', done: false });
      sets.length = n; e.rows = [...warm, ...sets]; A.closeSheet(); changed();
    });
  }
  function swapSheet(i) {
    const e = draft.ex[i];
    A.loadLib().then(lib => {
      const alts = K.alternatives(lib, e, { hotel: S.hotel, dumbbells: S.hotelDumbbells, n: 8, avoid: S.avoid });
      pickSheet('Swap ' + e.name, alts.length ? 'Same main muscle' + (S.hotel ? ', hotel-friendly equipment' : '') : '', alts.map(x => ({ n: x.n, sub: x.m.map(cap).join(', ') + ', ' + x.e })), n => {
        draft.ex[i] = mkEx({ ...defFor(n), sets: work(e).length }); A.ask(null); changed(); A.toast('Swapped to ' + n);
      });
    }).catch(() => A.toast('Library not loaded yet'));
  }
  function hotelAll() {
    A.loadLib().then(lib => {
      let n = 0;
      draft.ex = draft.ex.map(e => { if (!K.needsGym(e, lib, S.hotelDumbbells)) return e; const alt = K.alternatives(lib, e, { hotel: true, dumbbells: S.hotelDumbbells, n: 1, avoid: S.avoid })[0]; if (!alt) return e; n++; return mkEx({ ...defFor(alt.n), sets: e.rows.filter(r => !r.warm).length }); });
      changed(); A.toast(n ? `Swapped ${n} exercise${n > 1 ? 's' : ''}` : 'No hotel swaps found');
    });
  }
  /** Exercise details: how-to from the library plus your full history. */
  function infoSheet(name, idx) {
    const L = A.libFind(name), h = K.historyFor(D.sessions, name), U = A.U();
    const pts = h.slice().reverse().map(x => ({ x: A.fmtDate(x.date), b: K.bestOf(x.sets) ? C.toUnit(K.bestOf(x.sets), U) : x.sets.reduce((t, s) => t + s.r, 0) }));
    const weighted = h.some(x => K.bestOf(x.sets));
    let best = null; h.forEach(x => x.sets.forEach(s => { const v = K.e1rm(s.w, s.r, s.rir); if (v && (!best || v > best.v)) best = { v, s, date: x.date }; }));
    A.openSheet(name, `${L ? `<p class="hint">${esc(cap([L.l, L.k, L.c].filter(Boolean).join(' ')))}, ${esc(L.e)}. Works ${esc(L.m.join(', '))}${L.s.length ? ', and helps ' + esc(L.s.join(', ')) : ''}.</p>` : ''}
      ${h.length ? `<h2>Your history</h2>${A.lineChart(pts, { label: name, empty: 'One more session and the chart appears.' })}<p class="hint">${weighted ? 'Estimated 1-rep max' : 'Total reps'} per session.</p>
        ${best ? `<div class="kv"><span>Best set</span><b>${A.W(best.s.w)}×${best.s.r}<span class="hint"> ${esc(A.fmtDate(best.date))}, about ${A.W(best.v)} for one rep</span></b></div>` : ''}
        ${h.slice(0, 8).map(x => `<div class="kv"><span>${esc(A.fmtDate(x.date))}</span><b>${x.sets.map(s => (s.w ? A.W(s.w) + '×' : '') + s.r + (s.rir != null ? '@' + s.rir : '')).join(', ')}</b></div>`).join('')}<p class="hint" style="margin-top:8px">@2 means 2 reps left.</p>` : '<p class="hint">No history yet. Your first session sets the baseline.</p>'}
      ${L && L.img ? `<img class="howto" loading="lazy" alt="${esc(name)}" src="https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/${esc(L.img)}" onerror="this.remove()">` : ''}
      ${L && L.i.length ? `<h2>How to</h2><ol>${L.i.map(t => `<li>${esc(t)}</li>`).join('')}</ol>` : ''}
      ${idx != null ? '<button class="btn ghost wide" data-a="swap">Swap exercise</button>' : ''}`, ev => {
      if (ev.target.closest('[data-a=swap]')) swapSheet(idx);
    });
  }
  A.infoSheet = infoSheet; A.plateSheet = plateSheet;

  /* ---------- library view ---------- */
  let libFor = 'lift', libShown = 60;
  function openLibrary(dest) { libFor = dest; A.setView('library'); }
  A.openLibrary = openLibrary;
  function renderLibShell() {
    const lv = $('v-library');
    lv.innerHTML = `<input id="libQ" type="search" placeholder="Search" aria-label="Search the library" autocomplete="off">
      <div class="grid3" style="margin-top:8px"><select id="libMuscle" aria-label="Muscle"></select><select id="libEquip" aria-label="Equipment"></select><select id="libCat" aria-label="Type"></select></div>
      <p class="hint gap" id="libCount" role="status"></p><div id="libList"><p class="hint">Loading the library</p></div>`;
    A.loadLib().then(lib => {
      const opt = (id, label, vals, sel) => { $(id).innerHTML = `<option value="">${label}</option>` + vals.map(x => `<option value="${esc(x)}" ${x === sel ? 'selected' : ''}>${esc(cap(x))}</option>`).join(''); };
      const uniq = f => [...new Set(lib.flatMap(f))].filter(Boolean).sort();
      opt('libMuscle', 'Any muscle', uniq(x => x.m), ''); opt('libEquip', 'Any equipment', uniq(x => [x.e]), S.hotel && libFor !== 'stretch' ? 'body only' : ''); opt('libCat', 'Any type', uniq(x => [x.c]), libFor === 'stretch' ? 'stretching' : '');
      renderLib();
    }).catch(() => { $('libList').innerHTML = '<p class="warn">Could not load the library. Open the app once with a connection and it works offline after that.</p>'; });
  }
  function renderLib(more) {
    const lib = A.lib(); if (!lib) return;
    libShown = more ? libShown + 60 : 60;
    const q = $('libQ').value.trim().toLowerCase().split(/\s+/).filter(Boolean), m = $('libMuscle').value, eq = $('libEquip').value, c = $('libCat').value;
    const res = lib.filter(x => (!m || x.m.includes(m) || x.s.includes(m)) && (!eq || x.e === eq) && (!c || x.c === c) && q.every(w => (x.n + ' ' + x.m.join(' ') + ' ' + x.e).toLowerCase().includes(w)))
      .sort((a, b) => (m ? (b.m.includes(m) - a.m.includes(m)) : 0) || a.n.localeCompare(b.n));
    $('libCount').textContent = res.length + ' match' + (res.length === 1 ? '' : 'es');
    $('libList').innerHTML = res.slice(0, libShown).map(x => `<details class="lib" data-k="${esc(x.n)}"><summary><span><b>${esc(x.n)}</b>${K.isAvoided(x, S.avoid) ? ' <span class="hint">(avoiding)</span>' : ''}<br><span class="hint">${esc([x.m.map(cap).join(', '), x.e].filter(Boolean).join(', '))}</span></span></summary><div class="libd"></div></details>`).join('') + (res.length > libShown ? '<button class="btn ghost wide" data-a="more">Show more</button>' : '');
  }
  const lv = $('v-library');
  lv.addEventListener('input', e => { if (e.target.id === 'libQ') renderLib(); });
  lv.addEventListener('change', e => { if (/^lib(Muscle|Equip|Cat)$/.test(e.target.id)) renderLib(); });
  lv.addEventListener('toggle', e => {
    const d = e.target; if (!d.open || d.dataset.filled) return; d.dataset.filled = 1;
    const x = A.libFind(d.dataset.k); if (!x) return;
    const h = K.historyFor(D.sessions, x.n);
    d.querySelector('.libd').innerHTML = (x.img ? `<img loading="lazy" alt="${esc(x.n)}" src="https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/${esc(x.img)}" onerror="this.remove()">` : '') +
      `<p class="hint">${esc(cap([x.l, x.k, x.c].filter(Boolean).join(' ')))}.${x.s.length ? ` Also works ${esc(x.s.join(', '))}.` : ''}</p>` + (h.length ? `<p class="hint">You've logged this ${h.length} time${h.length > 1 ? 's' : ''}.</p>` : '') +
      (x.i.length ? `<ol>${x.i.map(t => `<li>${esc(t)}</li>`).join('')}</ol>` : '') +
      `<button class="btn wide" data-add="${esc(x.n)}">Add to ${libFor === 'stretch' ? 'routine' : 'workout'}</button>`;
  }, true);
  lv.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.a === 'more') { renderLib(true); return; }
    if (b.dataset.add) {
      const x = A.libFind(b.dataset.add);
      if (libFor === 'stretch') A.addStretch(x);
      else { if (!draft || !draft.active) startWorkoutSilently(); draft.ex.push(mkEx(x.c === 'stretching' ? fromLib(x) : defFor(x.n))); saveDraft(); }
      b.textContent = 'Added'; b.disabled = true; A.toast(x.n + ' added');
    }
  });
  function startWorkoutSilently() { draft = { active: true, name: 'Workout', date: A.todayStr(), notes: '', started: null, routine: null, ex: [] }; }

  function head() {
    if (!active()) return { title: 'Train' };
    const n = counts(), i = openIdx(), ex = draft.ex[i], name = draft.name || 'Workout';
    return { title: ex ? ex.name : name, sub: ex ? `${name}, exercise ${i + 1} of ${draft.ex.length}` : n.total ? `${n.done} of ${n.total} sets` : '', act: 'Finish', primary: true, on: finish };
  }
  A.register('lift', { render, tab: 'train', head });
  A.onTick = () => { if ($('rest')) $('rest').querySelector('.restring').innerHTML = restRing(); const b = $('restBtns'); if (b) b.hidden = !A.timer(); };
  A.register('library', { render: () => { }, show: renderLibShell, transient: true, tab: 'train', head: () => ({ title: libFor === 'stretch' ? 'Stretches' : 'Exercises', act: 'Done', on: () => A.setView(libFor === 'stretch' ? 'stretch' : 'lift') }) });
  A.onUnitChange.push((from, to) => {
    if (!draft) return;
    draft.ex.forEach(x => x.rows.forEach(r => { if (r.w !== '') r.w = String(C.round(C.toUnit(C.fromUnit(+r.w, from), to), 0.5)); })); saveDraft();
  });
  A.onLib.push(() => { if (A.view() === 'lift') render(); });
  A.liftDraft = () => active() ? { ...draft, ...counts() } : null;
  A.addExercise = n => { if (!draft || !draft.active) startWorkoutSilently(); draft.ex.push(mkEx(defFor(n))); draft.open = draft.ex.length - 1; saveDraft(); A.setView('lift'); };
})();
