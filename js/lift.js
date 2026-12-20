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
    draft = { active: true, name: name || 'Workout', date: A.todayStr(), notes: '', started: null, routine: list && list.length ? name : null, ex: (list || []).map(e => mkEx({ ...defFor(e.name), ...e })) };
    saveDraft(); A.setView('lift');
  }
  A.startWorkout = startWorkout; A.routineNames = routineNames; A.routineList = routineList;
  const sore = () => { const c = D.checkins.find(x => x.date === A.todayStr()); return c && c.sore ? c.sore : {}; };

  /* ---------- render ---------- */
  function render() {
    const v = $('v-lift');
    if (!draft || !draft.active) { v.innerHTML = startScreen(); return; }
    const done = draft.ex.reduce((a, e) => a + e.rows.filter(r => r.done && !r.warm).length, 0), total = draft.ex.reduce((a, e) => a + e.rows.filter(r => !r.warm).length, 0);
    const deload = A.inDeload(), so = sore();
    const lib = A.lib();
    const gymNeeded = S.hotel && draft.ex.some(e => K.needsGym(e, lib, S.hotelDumbbells));
    v.innerHTML = `
      <div class="row"><input id="wName" value="${esc(draft.name)}" aria-label="Workout name" style="flex:1;font-weight:700"><button class="btn red sm" data-a="finish">Finish</button></div>
      <div class="row" style="margin-top:6px"><input type="date" id="wDate" value="${esc(draft.date)}" style="width:auto"><span class="hint">${done}/${total} sets</span><button class="mini" data-a="discard" style="margin-left:auto">Discard</button></div>
      ${deload ? '<div class="card"><b>Deload week.</b> <span class="hint">Half the sets, same weights, stop with 3+ reps left.</span></div>' : ''}
      ${gymNeeded ? `<div class="card"><b>Hotel mode.</b> <span class="hint">Some exercises need gym equipment.</span><button class="btn ghost sm wide" data-a="hotelall" style="margin-top:6px">Swap them for hotel versions</button></div>` : ''}
      <div id="exList">${draft.ex.map((e, i) => exCard(e, i, deload, so, lib)).join('') || '<p class="empty">No exercises yet. Add what you\'re doing below.</p>'}</div>
      <h2>Add exercise</h2>
      <div class="row"><input id="newEx" list="exNames" placeholder="Type any exercise" style="flex:1" autocomplete="off"><button class="btn ghost" data-a="add">Add</button></div>
      <datalist id="exNames">${exerciseNames().map(n => `<option value="${esc(n)}">`).join('')}</datalist>
      <button class="btn ghost wide" data-a="lib" style="margin-top:8px">Browse the library (900+)</button>
      ${recentChips()}
      <label for="wNotes">Notes</label><textarea id="wNotes" placeholder="Sleep, energy, anything to remember">${esc(draft.notes)}</textarea>`;
  }
  function startScreen() {
    const nxt = K.nextWorkout(D.sessions), dl = K.deloadAdvice(D.sessions, D.checkins, S, A.today(), A.lib());
    const seen = new Set(), recent = D.sessions.filter(s => s.kind === 'lift' && s.exercises && s.exercises.length && !seen.has(s.tpl || s.name) && seen.add(s.tpl || s.name)).slice(0, 6);
    return `
      ${nxt ? `<div class="card"><p><b>Up next: ${esc(nxt.name)}</b></p><p class="hint">Your most overdue routine, last done ${nxt.days} day${nxt.days === 1 ? '' : 's'} ago.</p><button class="btn red sm" data-repeat="${esc(nxt.name)}" style="margin-top:6px">Start ${esc(nxt.name)}</button></div>` : ''}
      ${dl.suggest && !A.inDeload() ? `<div class="card"><p><b>Coach: time for a deload?</b></p><p class="hint">${esc(dl.reasons.join('; '))}.</p><div class="row" style="margin-top:6px"><button class="btn ghost sm" data-a="deload">Start a deload week</button></div></div>` : ''}
      <button class="btn red wide" data-a="empty" style="margin-top:8px">Start empty workout</button>
      <p class="hint" style="margin-top:6px">Log whatever you actually do. Every exercise keeps its own history and next target.</p>
      ${recent.length ? `<h2>Repeat a past workout</h2><div class="list">${recent.map(s => `<div class="li"><div><b>${esc(s.tpl || s.name || 'Workout')}</b><span class="hint">${esc(s.date.slice(5))} · ${s.exercises.map(e => esc(e.name)).slice(0, 4).join(', ')}${s.exercises.length > 4 ? '…' : ''}</span></div><button class="btn ghost sm" data-copy="${esc(s.id)}">Repeat</button></div>`).join('')}</div>` : ''}
      <h2>Saved routines</h2>
      <div class="list">${routineNames().map(n => `<div class="li"><div><b>${esc(n)}</b><span class="hint">${routineList(n).map(e => esc(e.name)).slice(0, 4).join(', ')}${routineList(n).length > 4 ? '…' : ''}</span></div><button class="mini" data-delr="${esc(n)}" aria-label="Delete routine">✕</button><button class="btn ghost sm" data-routine="${esc(n)}">Start</button></div>`).join('') || '<p class="hint">Finish a workout and save it as a routine to see it here.</p>'}</div>
      ${S.hiddenRoutines.length ? '<button class="mini" data-a="unhide">Show deleted starter routines</button>' : ''}
      <h2>Tools</h2>
      <div class="row wrapgap"><button class="btn ghost" data-a="plates">Plate calculator</button><button class="btn ghost" data-a="lib">Exercise library</button>${A.inDeload() ? '<button class="btn ghost" data-a="enddeload">End deload</button>' : ''}</div>`;
  }
  function exCard(e, i, deload, so, lib) {
    const rec = K.recommend(D.sessions, e, A.U(), { lib, deload });
    const pw = rec.w != null ? A.W(rec.w) : '';
    const d = K.describe(e, lib);
    const soreTags = d.m.filter(m => so[m]).map(m => `<span class="tag sore">sore: ${esc(m)}</span>`).join('');
    const gym = S.hotel && K.needsGym(e, lib, S.hotelDumbbells) ? '<span class="tag hot">needs gym</span>' : '';
    const best = K.bestE1rm(D.sessions, e.name, Date.now());
    const warm = !e.rows.some(r => r.warm) && rec.w ? K.warmups(e, rec.w, A.U(), lib) : [];
    const barbell = d.eq === 'barbell' && rec.w;
    const unitLbl = e.time ? 'sec' : 'reps';
    let n = 0;
    return `<div class="ex" data-i="${i}">
      <div class="exhead"><button data-a="info">${esc(e.name)}</button><small><button class="mini" data-a="range">${e.rows.filter(r => !r.warm).length}×${e.lo}–${e.hi}${e.time ? 's' : ''} ✎</button></small></div>
      ${soreTags || gym ? `<div class="tags">${soreTags}${gym}</div>` : ''}
      <div class="coach ${rec.tag}">${rec.last ? `<span class="hint">Last ${esc(rec.last.date.slice(5))}: ${esc(rec.last.text)}</span><br>` : ''}Target: <b class="t">${pw ? esc(pw) + ' ' + A.U() + ' × ' : ''}${esc(rec.r)}${e.time ? 's' : ''}</b>${rec.sets !== e.rows.filter(r => !r.warm).length ? ` · ${rec.sets} sets` : ''}<br>${esc(rec.why)}${rec.tip ? `<br><span class="tip">${esc(rec.tip)}</span>` : ''}
        ${barbell || warm.length ? `<div class="row wrapgap" style="margin-top:4px">${warm.length ? `<button class="mini" data-a="warm">+ Warm-ups (${warm.map(x => x.w + '×' + x.r).join(', ')})</button>` : ''}${barbell ? `<button class="mini" data-a="plate" data-w="${esc(pw)}">Plates for ${esc(pw)}</button>` : ''}</div>` : ''}
      </div>
      <div class="sets5"><span class="h">#</span><span class="h">${e.bw ? '+' + A.U() : A.U()}</span><span class="h">${unitLbl}</span><span class="h">left</span><span class="h"></span>
      ${e.rows.map((r, j) => {
        const lbl = r.warm ? '<span class="n w">W</span>' : `<span class="n">${++n}</span>`;
        const v = r.done && !r.warm && r.w !== '' ? K.e1rm(A.fromU(r.w), +r.r, r.rir) : null;
        const pr = v && best && v > best + 0.01;
        return `${lbl}
          <input type="number" inputmode="decimal" step="0.5" aria-label="Set ${j + 1} weight" data-f="w" data-j="${j}" value="${esc(r.w)}" placeholder="${esc(r.warm ? '' : pw)}">
          <input type="number" inputmode="numeric" aria-label="Set ${j + 1} ${unitLbl}" data-f="r" data-j="${j}" value="${esc(r.r)}" placeholder="${esc(r.warm ? '' : rec.r)}">
          <select data-f="rir" data-j="${j}" aria-label="Reps left in the tank">${['', 0, 1, 2, 3, 4].map(x => `<option value="${x}" ${String(r.rir) === String(x) ? 'selected' : ''}>${x === '' ? '–' : x === 4 ? '4+' : x}</option>`).join('')}</select>
          <button class="tick" data-j="${j}" aria-pressed="${r.done}" aria-label="Set ${j + 1} done">${pr ? '★' : '✓'}</button>`;
      }).join('')}</div>
      <div class="exmenu"><button class="mini" data-a="addset">+ Set</button><button class="mini" data-a="delset">− Set</button><button class="mini" data-a="up">↑</button><button class="mini" data-a="swap">Swap</button><button class="mini" data-a="delex" style="margin-left:auto">Remove</button></div>
    </div>`;
  }
  function exerciseNames() {
    const set = new Set();
    D.sessions.forEach(s => (s.exercises || []).forEach(e => set.add(e.name)));
    routineNames().forEach(r => routineList(r).forEach(e => set.add(e.name)));
    (A.lib() || []).forEach(x => x.c !== 'stretching' && set.add(x.n));
    return [...set].sort((a, b) => a.localeCompare(b));
  }
  function recentChips() {
    const cnt = {}; D.sessions.slice(0, 60).forEach(s => (s.exercises || []).forEach(e => cnt[e.name] = (cnt[e.name] || 0) + 1));
    const have = new Set(draft.ex.map(e => e.name));
    const top = Object.entries(cnt).filter(([n]) => !have.has(n)).sort((a, b) => b[1] - a[1]).slice(0, 12);
    return top.length ? `<p class="hint" style="margin-top:10px">Your usual exercises:</p><div class="chips">${top.map(([n]) => `<button data-quick="${esc(n)}">${esc(n)}</button>`).join('')}</div>` : '';
  }

  /* ---------- events ---------- */
  const v = $('v-lift');
  v.addEventListener('input', e => {
    const t = e.target;
    if (t.id === 'wName') { draft.name = t.value; saveDraft(); return; }
    if (t.id === 'wNotes') { draft.notes = t.value; saveDraft(); return; }
    const f = t.dataset.f; if (!f || f === 'rir') return;
    const i = +t.closest('.ex').dataset.i, j = +t.dataset.j;
    draft.ex[i].rows[j][f] = t.value; saveDraft();
  });
  v.addEventListener('change', e => {
    const t = e.target;
    if (t.id === 'wDate' && t.value) { draft.date = t.value; saveDraft(); }
    if (t.dataset.f === 'rir') { const i = +t.closest('.ex').dataset.i; draft.ex[i].rows[+t.dataset.j].rir = t.value === '' ? '' : +t.value; saveDraft(); }
  });
  v.addEventListener('keydown', e => { if (e.target.id === 'newEx' && e.key === 'Enter') { e.preventDefault(); addByName(e.target.value); } });
  function addByName(n) {
    n = String(n || '').trim(); if (!n) return;
    draft.ex.push(mkEx(defFor(n))); saveDraft(); render();
    setTimeout(() => { const c = v.querySelectorAll('.ex'); c[c.length - 1] && c[c.length - 1].scrollIntoView({ block: 'center' }); }, 0);
  }
  v.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.routine) { startWorkout(b.dataset.routine, routineList(b.dataset.routine)); return; }
    if (b.dataset.repeat) { const s = D.sessions.find(x => x.kind === 'lift' && (x.tpl === b.dataset.repeat || x.name === b.dataset.repeat)); if (s) startWorkout(b.dataset.repeat, s.exercises.map(x => ({ name: x.name, sets: x.sets.filter(y => !y.warm).length, lo: x.lo, hi: x.hi, bw: x.bw, time: x.time, eq: x.eq, m: x.m, s: x.s, k: x.k }))); else startWorkout(b.dataset.repeat, routineList(b.dataset.repeat)); return; }
    if (b.dataset.copy) { const s = D.sessions.find(x => x.id === b.dataset.copy); startWorkout(s.tpl || s.name, s.exercises.map(x => ({ name: x.name, sets: x.sets.filter(y => !y.warm).length || 3, lo: x.lo || 8, hi: x.hi || 12, bw: x.bw, time: x.time, eq: x.eq, m: x.m, s: x.s, k: x.k }))); return; }
    if (b.dataset.delr) { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Delete?'; return; } const n = b.dataset.delr; delete S.routines[n]; delete S.tplOverrides[n]; if (C.TEMPLATES[n]) S.hiddenRoutines.push(n); A.saveSettings(); render(); A.toast(n + ' deleted'); return; }
    if (b.dataset.quick) { addByName(b.dataset.quick); return; }
    const a = b.dataset.a;
    if (a === 'empty') { startWorkout('Workout', []); return; }
    if (a === 'unhide') { S.hiddenRoutines = []; A.saveSettings(); render(); return; }
    if (a === 'plates') { plateSheet(''); return; }
    if (a === 'lib') { A.openLibrary('lift'); return; }
    if (a === 'deload') { S.deloadUntil = C.ymd(C.addDays(A.today(), 6)); S.lastDeload = A.todayStr(); A.saveSettings(); A.toast('Deload week on until ' + S.deloadUntil.slice(5)); A.refresh(); return; }
    if (a === 'enddeload') { S.deloadUntil = null; A.saveSettings(); A.refresh(); return; }
    if (a === 'add') { addByName($('newEx').value); return; }
    if (a === 'discard') { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Tap again to discard'; return; } draft = null; saveDraft(); A.stopTimer(); render(); return; }
    if (a === 'finish') { finish(); return; }
    if (a === 'hotelall') { hotelAll(); return; }
    const card = b.closest('.ex'); if (!card) return;
    const i = +card.dataset.i, ex = draft.ex[i];
    if (b.classList.contains('tick')) {
      const j = +b.dataset.j, row = ex.rows[j]; row.done = !row.done;
      if (row.done) {
        card.querySelectorAll(`input[data-j="${j}"]`).forEach(inp => { if (inp.value === '' && inp.placeholder !== '') row[inp.dataset.f] = inp.placeholder; });
        if (!draft.started) draft.started = Date.now();
        const more = draft.ex.some(x => x.rows.some(r => !r.done));
        if (more && !row.warm) { const sec = S.rest === 'auto' ? K.restFor(ex, A.lib()) : +S.rest; if (sec > 0) A.startTimer(sec, 'Rest'); }
      }
      saveDraft(); render(); return;
    }
    if (a === 'addset') { const l = ex.rows.filter(r => !r.warm).pop(); ex.rows.push({ w: l ? l.w : '', r: '', rir: '', done: false }); }
    if (a === 'delset' && ex.rows.length > 1) ex.rows.pop();
    if (a === 'up' && i > 0) draft.ex.splice(i - 1, 0, draft.ex.splice(i, 1)[0]);
    if (a === 'delex') { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Tap again'; return; } draft.ex.splice(i, 1); }
    if (a === 'warm') { const rec = K.recommend(D.sessions, ex, A.U(), { lib: A.lib() }); ex.rows = [...K.warmups(ex, rec.w, A.U(), A.lib()).map(x => ({ w: String(x.w), r: String(x.r), rir: '', done: false, warm: true })), ...ex.rows.filter(r => !r.warm)]; }
    if (a === 'plate') { plateSheet(b.dataset.w); return; }
    if (a === 'info') { infoSheet(ex.name, i); return; }
    if (a === 'swap') { swapSheet(i); return; }
    if (a === 'range') { rangeSheet(i); return; }
    saveDraft(); render();
  });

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
    draft = null; saveDraft(); A.stopTimer(); A.setView('today');
    A.openSheet(`<h2>Workout saved 💪</h2>
      <div class="kv"><span>Exercises</span><b>${ex.length}</b></div><div class="kv"><span>Working sets</span><b>${sets}</b></div>
      <div class="kv"><span>Volume</span><b>${Math.round(C.toUnit(vol, A.U())).toLocaleString()} ${A.U()}</b></div>${doc.mins ? `<div class="kv"><span>Time</span><b>${doc.mins} min</b></div>` : ''}
      ${prs.length ? `<div class="card"><b>★ ${prs.length} new PR${prs.length > 1 ? 's' : ''}:</b> ${prs.map(esc).join(', ')}</div>` : ''}
      ${routineChanged ? `<p class="hint">${esc(wasName)} now remembers your exercise changes.</p>` : ''}
      ${!isRoutine ? `<label for="rName">Save as a routine to repeat later</label><div class="row"><input id="rName" value="${esc(wasName === 'Workout' ? '' : wasName)}" placeholder="Routine name" style="flex:1"><button class="btn ghost" data-a="saver">Save</button></div>` : ''}
      <div class="row" style="margin-top:12px"><button class="btn ghost" data-a="health">Send to Health</button><button class="btn red" data-close style="flex:1">Done</button></div>`, ev => {
      const b = ev.target.closest('button'); if (!b) return;
      if (b.dataset.a === 'saver') { const n = $('rName').value.trim(); if (!n) { A.toast('Name it first'); return; } S.routines[n] = saved; S.hiddenRoutines = S.hiddenRoutines.filter(x => x !== n); A.saveSettings(); A.toast('Saved routine ' + n); b.disabled = true; b.textContent = 'Saved ✓'; }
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
      const p = K.plates(val, A.U(), bar);
      $('pOut').innerHTML = p.under ? `<p class="hint">Less than the bar (${bar} ${A.U()}).</p>` :
        `<p style="font-size:22px;font-weight:800;margin:10px 0 2px">${p.perSide.length ? p.perSide.join(' + ') : 'Just the bar'}</p><p class="hint">per side, on a ${bar} ${A.U()} bar${p.exact ? '' : ` · ${+p.left.toFixed(2)} ${A.U()} short, nearest loadable is ${val - p.left}`}</p>`;
    };
    const bars = A.U() === 'kg' ? [20, 15, 10] : [45, 35, 25, 15];
    A.openSheet(`<h2>Plate calculator</h2><div class="grid2"><div><label for="pW">Total weight (${A.U()})</label><input id="pW" type="number" inputmode="decimal" value="${esc(w)}"></div>
      <div><label for="pBar">Bar</label><select id="pBar">${bars.map(b => `<option>${b}</option>`).join('')}</select></div></div><div id="pOut"></div>
      <p class="hint">Plates: ${K.PLATES[A.U()].join(', ')} ${A.U()}</p><button class="btn ghost wide" data-close style="margin-top:10px">Close</button>`);
    $('pW').oninput = draw; $('pBar').onchange = draw; draw();
  }
  function rangeSheet(i) {
    const e = draft.ex[i];
    A.openSheet(`<h2>${esc(e.name)}</h2><div class="grid3"><div><label>Sets</label><input id="rS" type="number" inputmode="numeric" value="${e.rows.filter(r => !r.warm).length}"></div>
      <div><label>Min ${e.time ? 'sec' : 'reps'}</label><input id="rLo" type="number" inputmode="numeric" value="${e.lo}"></div><div><label>Max ${e.time ? 'sec' : 'reps'}</label><input id="rHi" type="number" inputmode="numeric" value="${e.hi}"></div></div>
      <label><input type="checkbox" id="rBw" ${e.bw ? 'checked' : ''} style="width:auto;min-height:0"> Bodyweight (weight = added load)</label>
      <label><input type="checkbox" id="rTime" ${e.time ? 'checked' : ''} style="width:auto;min-height:0"> Timed (seconds, not reps)</label>
      <p class="hint">Strength: 3–6 reps. Muscle: 6–12 works well, and up to 30 still builds muscle if you get close to failure. The coach adds weight when you hit the top of the range on every set.</p>
      <button class="btn red wide" data-a="ok" style="margin-top:10px">Save</button>`, ev => {
      if (!ev.target.closest('[data-a=ok]')) return;
      const n = Math.max(1, +$('rS').value || 3), lo = +$('rLo').value || e.lo, hi = Math.max(lo, +$('rHi').value || e.hi);
      e.lo = lo; e.hi = hi; e.bw = $('rBw').checked ? 1 : 0; e.time = $('rTime').checked ? 1 : 0;
      const work = e.rows.filter(r => !r.warm), warm = e.rows.filter(r => r.warm);
      while (work.length < n) work.push({ w: work.length ? work[work.length - 1].w : '', r: '', rir: '', done: false });
      work.length = n; e.rows = [...warm, ...work]; saveDraft(); A.closeSheet(); render();
    });
  }
  function swapSheet(i) {
    const e = draft.ex[i];
    A.loadLib().then(lib => {
      const alts = K.alternatives(lib, e, { hotel: S.hotel, dumbbells: S.hotelDumbbells, n: 8 });
      A.openSheet(`<h2>Swap ${esc(e.name)}</h2><p class="hint">Same main muscle${S.hotel ? ', hotel-friendly equipment' : ''}. Each keeps its own history.</p>
        <div class="list">${alts.map(x => `<div class="li"><div><b>${esc(x.n)}</b><span class="hint">${esc(x.m.map(cap).join(', '))} · ${esc(cap(x.e))}</span></div><button class="btn ghost sm" data-pick="${esc(x.n)}">Use</button></div>`).join('') || '<p class="hint">No close match. Type a replacement below.</p>'}</div>
        <div class="row" style="margin-top:10px"><input id="swapName" list="exNames" placeholder="Or type one" style="flex:1"><button class="btn ghost" data-pick="">Use</button></div>`, ev => {
        const b = ev.target.closest('[data-pick]'); if (!b) return;
        const n = b.dataset.pick || $('swapName').value.trim(); if (!n) return;
        const def = defFor(n), keep = e.rows.filter(r => !r.warm).length;
        draft.ex[i] = mkEx({ ...def, sets: keep }); saveDraft(); A.closeSheet(); render(); A.toast('Swapped to ' + n);
      });
    }).catch(() => A.toast('Library not loaded yet'));
  }
  function hotelAll() {
    A.loadLib().then(lib => {
      let n = 0;
      draft.ex = draft.ex.map(e => { if (!K.needsGym(e, lib, S.hotelDumbbells)) return e; const alt = K.alternatives(lib, e, { hotel: true, dumbbells: S.hotelDumbbells, n: 1 })[0]; if (!alt) return e; n++; return mkEx({ ...defFor(alt.n), sets: e.rows.filter(r => !r.warm).length }); });
      saveDraft(); render(); A.toast(n ? `Swapped ${n} exercise${n > 1 ? 's' : ''}` : 'No hotel swaps found');
    });
  }
  /** Exercise details: how-to from the library plus your full history. */
  function infoSheet(name, idx) {
    const L = A.libFind(name), h = K.historyFor(D.sessions, name), U = A.U();
    const pts = h.slice().reverse().map(x => ({ x: x.date.slice(5), b: K.bestOf(x.sets) ? C.toUnit(K.bestOf(x.sets), U) : x.sets.reduce((t, s) => t + s.r, 0) }));
    const weighted = h.some(x => K.bestOf(x.sets));
    let best = null; h.forEach(x => x.sets.forEach(s => { const v = K.e1rm(s.w, s.r, s.rir); if (v && (!best || v > best.v)) best = { v, s, date: x.date }; }));
    A.openSheet(`<h2>${esc(name)}</h2>
      ${L ? `<p>${[L.c, L.l, L.k, L.e].filter(Boolean).map(t => `<span class="tag">${esc(cap(t))}</span>`).join('')}</p><p class="hint">Works: ${esc(L.m.map(cap).join(', '))}${L.s.length ? ' · also ' + esc(L.s.map(cap).join(', ')) : ''}</p>` : ''}
      ${h.length ? `<h2>Your history</h2>${A.lineChart(pts, { label: name, empty: 'One more session and the chart appears.' })}<p class="hint">${weighted ? 'Estimated 1-rep max' : 'Total reps'} per session.</p>
        ${best ? `<div class="kv"><span>Best set</span><b>${A.W(best.s.w)}×${best.s.r} (${A.W(best.v)} e1RM) · ${esc(best.date.slice(5))}</b></div>` : ''}
        ${h.slice(0, 8).map(x => `<div class="kv"><span>${esc(x.date)}</span><b>${x.sets.map(s => (s.w ? A.W(s.w) + '×' : '') + s.r + (s.rir != null ? '@' + s.rir : '')).join(', ')}</b></div>`).join('')}` : '<p class="hint">No history yet. Your first session sets the baseline.</p>'}
      ${L && L.img ? `<img class="howto" loading="lazy" alt="${esc(name)}" src="https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/${esc(L.img)}" onerror="this.remove()" style="width:100%;max-width:360px;border-radius:8px;margin-top:10px">` : ''}
      ${L && L.i.length ? `<h2>How to</h2><ol>${L.i.map(t => `<li>${esc(t)}</li>`).join('')}</ol>` : ''}
      <div class="row" style="margin-top:10px">${idx != null ? '<button class="btn ghost" data-a="swap">Swap</button>' : ''}<button class="btn ghost" data-close style="flex:1">Close</button></div>`, ev => {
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
    lv.innerHTML = `<div class="row between"><h2 style="margin:8px 0">Exercise library</h2><button class="btn ghost sm" data-a="back">Done</button></div>
      <p class="hint">${libFor === 'stretch' ? 'Tap a stretch to see how, then add it to your routine.' : 'Tap an exercise to see how, then add it to your workout.'}</p>
      <input id="libQ" type="search" placeholder="Search 900+ exercises and stretches" autocomplete="off">
      <div class="grid3" style="margin-top:6px"><select id="libMuscle" aria-label="Muscle"></select><select id="libEquip" aria-label="Equipment"></select><select id="libCat" aria-label="Type"></select></div>
      <p class="hint" id="libCount"></p><div id="libList"><p class="hint">Loading library…</p></div>`;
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
    $('libList').innerHTML = res.slice(0, libShown).map(x => `<details class="lib" data-k="${esc(x.n)}"><summary><b>${esc(x.n)}</b><span>${esc(x.m.map(cap).join(', '))}<br>${esc(cap(x.e))}</span></summary><div class="libd"></div></details>`).join('') + (res.length > libShown ? '<button class="btn ghost wide" data-a="more">Show more</button>' : '');
  }
  const lv = $('v-library');
  lv.addEventListener('input', e => { if (e.target.id === 'libQ') renderLib(); });
  lv.addEventListener('change', e => { if (/^lib(Muscle|Equip|Cat)$/.test(e.target.id)) renderLib(); });
  lv.addEventListener('toggle', e => {
    const d = e.target; if (!d.open || d.dataset.filled) return; d.dataset.filled = 1;
    const x = A.libFind(d.dataset.k); if (!x) return;
    const h = K.historyFor(D.sessions, x.n);
    d.querySelector('.libd').innerHTML = (x.img ? `<img loading="lazy" alt="${esc(x.n)}" src="https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/${esc(x.img)}" onerror="this.remove()">` : '') +
      `<p>${[x.c, x.l, x.k, x.e].filter(Boolean).map(t => `<span class="tag">${esc(cap(t))}</span>`).join('')}</p>` +
      (x.s.length ? `<p class="hint">Also works: ${esc(x.s.map(cap).join(', '))}</p>` : '') + (h.length ? `<p class="hint">You've logged this ${h.length} time${h.length > 1 ? 's' : ''}.</p>` : '') +
      (x.i.length ? `<ol>${x.i.map(t => `<li>${esc(t)}</li>`).join('')}</ol>` : '') +
      `<button class="btn red wide" data-add="${esc(x.n)}">Add to ${libFor === 'stretch' ? 'routine' : 'workout'}</button>`;
  }, true);
  lv.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.a === 'more') { renderLib(true); return; }
    if (b.dataset.a === 'back') { A.setView(libFor === 'stretch' ? 'stretch' : 'lift'); return; }
    if (b.dataset.add) {
      const x = A.libFind(b.dataset.add);
      if (libFor === 'stretch') A.addStretch(x);
      else { if (!draft || !draft.active) startWorkoutSilently(); draft.ex.push(mkEx(x.c === 'stretching' ? fromLib(x) : defFor(x.n))); saveDraft(); }
      b.textContent = 'Added ✓'; b.disabled = true; A.toast(x.n + ' added');
    }
  });
  function startWorkoutSilently() { draft = { active: true, name: 'Workout', date: A.todayStr(), notes: '', started: null, routine: null, ex: [] }; }

  A.register('lift', { render });
  A.register('library', { render: () => { }, show: renderLibShell, transient: true, get tab() { return libFor === 'stretch' ? 'stretch' : 'lift'; } });
  A.onUnitChange.push((from, to) => {
    if (!draft) return;
    draft.ex.forEach(x => x.rows.forEach(r => { if (r.w !== '') r.w = String(C.round(C.toUnit(C.fromUnit(+r.w, from), to), 0.5)); })); saveDraft();
  });
  A.onLib.push(() => { if (A.view() === 'lift') render(); });
  A.liftDraft = () => draft;
  A.addExercise = n => { if (!draft || !draft.active) startWorkoutSilently(); draft.ex.push(mkEx(defFor(n))); saveDraft(); A.setView('lift'); };
})();
