/* Trainlog UI. Data lives in IndexedDB on this device; small state (settings, the workout in progress) in localStorage. */
(function () {
  'use strict';
  const C = window.Core;
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- storage ---------- */
  const DB_NAME = 'trainlog', STORES = ['sessions', 'body'];
  let idb = null;
  function openDb() {
    return new Promise((res, rej) => {
      if (!('indexedDB' in window)) return rej(new Error('no idb'));
      const r = indexedDB.open(DB_NAME, 1);
      r.onupgradeneeded = () => STORES.forEach(s => r.result.objectStoreNames.contains(s) || r.result.createObjectStore(s, { keyPath: 'id' }));
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  }
  const tx = (store, mode, fn) => new Promise((res, rej) => {
    const t = idb.transaction(store, mode), st = t.objectStore(store); const out = fn(st);
    t.oncomplete = () => res(out && out.result); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error);
  });
  const LSK = 'trainlog.v2';
  const ls = { get(k, d) { try { const v = JSON.parse(localStorage.getItem(LSK + '.' + k)); return v ?? d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(LSK + '.' + k, JSON.stringify(v)); } catch (e) { } } };
  const store = {
    async all(s) { if (idb) return tx(s, 'readonly', st => st.getAll()); return Object.values(ls.get('fb.' + s, {})); },
    async put(s, o) { if (idb) return tx(s, 'readwrite', st => st.put(o)); const m = ls.get('fb.' + s, {}); m[o.id] = o; ls.set('fb.' + s, m); },
    async del(s, id) { if (idb) return tx(s, 'readwrite', st => st.delete(id)); const m = ls.get('fb.' + s, {}); delete m[id]; ls.set('fb.' + s, m); }
  };

  /* ---------- state ---------- */
  let sessions = [], body = [];
  const DEFAULTS = { unit: 'lb', rest: 120, goalW: 187, goalDate: '2027-05-08', cardioGoal: 270, tplOverrides: {}, stretchRoutines: {}, lastBackup: null };
  let S = { ...DEFAULTS, ...ls.get('settings', {}) };
  const saveSettings = () => ls.set('settings', S);
  let view = ls.get('view', 'today');
  let draft = null;
  let cType = 'Run', cKind = 'Zone 2';
  const today = () => new Date();
  const U = () => S.unit;

  function toast(t) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 2200); }
  const sortAll = () => { sessions.sort((a, b) => (b.ts || 0) - (a.ts || 0)); body.sort((a, b) => a.date < b.date ? 1 : -1); };
  async function save(s, o) {
    await store.put(s, o);
    const arr = s === 'sessions' ? sessions : body, k = arr.findIndex(x => x.id === o.id);
    if (k >= 0) arr[k] = o; else arr.push(o);
    sortAll();
  }

  /* ---------- templates (remembers your edits) ---------- */
  const tplNames = () => Object.keys(C.TEMPLATES);
  const tplList = name => (S.tplOverrides[name] || C.TEMPLATES[name] || []);
  function knownExercise(name) {
    const n = name.toLowerCase();
    for (const k of tplNames()) { const e = tplList(k).find(x => x.name.toLowerCase() === n) || C.TEMPLATES[k].find(x => x.name.toLowerCase() === n); if (e) return e; }
    for (const s of sessions) { const e = (s.exercises || []).find(x => x.name.toLowerCase() === n && x.lo); if (e) return { name: e.name, sets: e.sets.length, lo: e.lo, hi: e.hi, bw: e.bw, big: e.big }; }
    const L = LIB && LIB.find(x => x.n.toLowerCase() === n);
    if (L) return fromLib(L);
    return null;
  }
  const loggedExerciseNames = () => {
    const set = new Set();
    tplNames().forEach(k => tplList(k).forEach(e => set.add(e.name)));
    sessions.forEach(s => (s.exercises || []).forEach(e => set.add(e.name)));
    return [...set].sort();
  };
  const allExerciseNames = () => {
    const set = new Set(loggedExerciseNames());
    if (LIB) LIB.forEach(x => x.c !== 'stretching' && set.add(x.n));
    return [...set].sort((a, b) => a.localeCompare(b));
  };

  /* ---------- exercise library (free-exercise-db, public domain) ---------- */
  let LIB = null, libLoading = null, libFor = 'lift';
  const IMG = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/';
  function loadLib() {
    if (LIB) return Promise.resolve(LIB);
    return libLoading || (libLoading = Promise.all([fetch('data/exercises.json').then(r => r.json()), fetch('data/extras.json').then(r => r.json()).catch(() => [])]).then(([d, x]) => { LIB = [...d, ...x].sort((a, b) => a.n.localeCompare(b.n)); return LIB; }).catch(e => { libLoading = null; throw e; }));
  }
  function fromLib(x) {
    if (x.c === 'stretching') return { name: x.n, sec: 30, sides: false };
    const bw = x.e === 'body only', big = x.k === 'compound' && /quadriceps|hamstrings|glutes/.test(x.m.join()) && x.e === 'barbell';
    const r = x.c === 'plyometrics' ? [5, 8] : x.k === 'compound' ? [6, 10] : [10, 15];
    return { name: x.n, sets: 3, lo: r[0], hi: r[1], ...(bw ? { bw: 1 } : {}), ...(big ? { big: 1 } : {}) };
  }
  const cap = t => t ? t[0].toUpperCase() + t.slice(1) : t;
  function openLibrary(dest) {
    libFor = dest; setView('library');
    $('libFor').textContent = dest === 'stretch' ? 'Tap a stretch, then add it to ' + sDraft.routine + '.' : 'Tap an exercise to see how, then add it to today\'s ' + (draft.tpl || 'workout') + '.';
    $('libList').innerHTML = '<p class="hint">Loading library…</p>';
    loadLib().then(() => {
      const opt = (id, label, vals, sel) => { $(id).innerHTML = `<option value="">${label}</option>` + vals.map(v => `<option value="${esc(v)}" ${v === sel ? 'selected' : ''}>${esc(cap(v))}</option>`).join(''); };
      const uniq = f => [...new Set(LIB.flatMap(f))].filter(Boolean).sort();
      opt('libMuscle', 'Any muscle', uniq(x => x.m), '');
      opt('libEquip', 'Any equipment', uniq(x => [x.e]), '');
      opt('libCat', 'Any type', uniq(x => [x.c]), dest === 'stretch' ? 'stretching' : '');
      $('libQ').value = ''; renderLib();
    }).catch(() => { $('libList').innerHTML = '<p class="warn">Could not load the library. Open the app once with a connection and it will work offline after that.</p>'; });
  }
  let libShown = 60;
  function renderLib(more) {
    if (!LIB) return;
    libShown = more ? libShown + 60 : 60;
    const q = $('libQ').value.trim().toLowerCase().split(/\s+/).filter(Boolean), m = $('libMuscle').value, e = $('libEquip').value, c = $('libCat').value;
    const res = LIB.filter(x => (!m || x.m.includes(m) || x.s.includes(m)) && (!e || x.e === e) && (!c || x.c === c) && q.every(w => (x.n + ' ' + x.m.join(' ') + ' ' + x.e).toLowerCase().includes(w)))
      .sort((a, b) => (m ? (b.m.includes(m) - a.m.includes(m)) : 0) || a.n.localeCompare(b.n));
    $('libCount').textContent = res.length + ' match' + (res.length === 1 ? '' : 'es');
    $('libList').innerHTML = res.slice(0, libShown).map((x, k) => `<details class="lib" data-k="${LIB.indexOf(x)}"><summary><b>${esc(x.n)}</b><span>${esc(x.m.map(cap).join(', '))}<br>${esc(cap(x.e))}</span></summary>
      <div class="libd"></div></details>`).join('') + (res.length > libShown ? '<button class="btn ghost wide" id="libMore">Show more</button>' : '');
  }
  ['libQ', 'libMuscle', 'libEquip', 'libCat'].forEach(id => $(id).addEventListener(id === 'libQ' ? 'input' : 'change', () => renderLib()));
  $('libList').addEventListener('toggle', e => {
    const d = e.target; if (!d.open || d.dataset.filled) return; d.dataset.filled = 1;
    const x = LIB[+d.dataset.k];
    d.querySelector('.libd').innerHTML = (x.img ? `<img loading="lazy" alt="${esc(x.n)}" src="${IMG + esc(x.img)}" onerror="this.remove()">` : '') +
      `<p>${[x.c, x.l, x.k, x.e].filter(Boolean).map(t => `<span class="tag">${esc(cap(t))}</span>`).join('')}</p>` +
      (x.s.length ? `<p class="hint">Also works: ${esc(x.s.map(cap).join(', '))}</p>` : '') +
      (x.i.length ? `<ol>${x.i.map(t => `<li>${esc(t)}</li>`).join('')}</ol>` : '') +
      `<button class="btn red wide" data-add="${+d.dataset.k}">Add to ${libFor === 'stretch' ? esc(sDraft.routine) : 'workout'}</button>`;
  }, true);
  $('libList').addEventListener('click', e => {
    if (e.target.id === 'libMore') { renderLib(true); return; }
    const b = e.target.closest('[data-add]'); if (!b) return;
    const x = LIB[+b.dataset.add];
    if (libFor === 'stretch') { const it = x.c === 'stretching' ? fromLib(x) : { name: x.n, sec: 30, sides: false }; sDraft.items.push({ ...it, done: false }); saveSDraft(); }
    else { const it = x.c === 'stretching' ? { name: x.n, sets: 2, lo: 30, hi: 60, bw: 1, time: 1 } : fromLib(x); draft.ex.push({ ...it, rows: rowsFor(it) }); saveDraft(); }
    b.textContent = 'Added ✓'; b.disabled = true; toast(x.n + ' added');
  });
  $('libBack').addEventListener('click', () => setView(libFor === 'stretch' ? 'stretch' : 'lift'));
  document.addEventListener('click', e => { const b = e.target.closest('[data-lib]'); if (b) openLibrary(b.dataset.lib); });

  /* ---------- stretching ---------- */
  const routineNames = () => [...new Set([...Object.keys(C.STRETCH_ROUTINES), ...Object.keys(S.stretchRoutines || {})])];
  const routineList = n => ((S.stretchRoutines || {})[n] || C.STRETCH_ROUTINES[n] || []);
  let sDraft = null, sActive = -1;
  const newSDraft = n => ({ routine: n, date: C.ymd(today()), items: routineList(n).map(i => ({ ...i, done: false })) });
  const saveSDraft = () => { ls.set('sdraft', sDraft); rememberRoutine(); };
  const fmtSec = n => n >= 60 ? Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0') : n + 's';
  function renderStretch() {
    $('sRoutine').innerHTML = routineNames().map(n => `<option ${n === sDraft.routine ? 'selected' : ''}>${esc(n)}</option>`).join('');
    const tot = C.stretchSeconds(sDraft.items), done = sDraft.items.filter(i => i.done).length;
    $('sMeta').innerHTML = `About ${Math.round(tot / 60)} min · ${done}/${sDraft.items.length} done` + ((S.stretchRoutines || {})[sDraft.routine] && C.STRETCH_ROUTINES[sDraft.routine] ? ` · <button class="mini" id="sReset">Reset to default</button>` : '');
    $('sList').innerHTML = sDraft.items.map((it, i) => `<div class="st ${i === sActive ? 'on' : ''}" data-i="${i}">
      <button class="tick" data-a="done" aria-pressed="${it.done}" aria-label="Done">✓</button>
      <div class="info"><b>${esc(it.name)}</b><span class="hint">${fmtSec(it.sec)}${it.sides ? ' each side' : ''}</span></div>
      <div class="ctl"><button class="mini" data-a="minus" aria-label="Shorter">−</button><button class="mini" data-a="plus" aria-label="Longer">+</button><button class="mini" data-a="sides">${it.sides ? 'L/R' : '1×'}</button><button class="mini" data-a="del" aria-label="Remove">✕</button>
      <button class="btn ghost sm" data-a="go">▶</button></div></div>`).join('') || '<p class="hint">Empty routine. Add stretches below.</p>';
    if (LIB) $('stretchNames').innerHTML = LIB.filter(x => x.c === 'stretching').map(x => `<option value="${esc(x.n)}">`).join('');
  }
  function runStretch(i, side = 1) {
    const it = sDraft.items[i]; if (!it) { sActive = -1; stopTimer(); renderStretch(); toast('Routine done. Tap Finish to save.'); return; }
    sActive = i; renderStretch();
    startTimer(it.sec, it.name + (it.sides ? (side === 1 ? ' · L' : ' · R') : ''), () => {
      if (it.sides && side === 1) { runStretch(i, 2); return; }
      it.done = true; saveSDraft();
      const next = sDraft.items.findIndex((x, k) => k > i && !x.done);
      if (next < 0) { sActive = -1; renderStretch(); setTimeout(stopTimer, 1500); toast('Routine done. Tap Finish to save.'); }
      else runStretch(next);
    });
  }
  $('sList').addEventListener('click', e => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const i = +b.closest('.st').dataset.i, it = sDraft.items[i], a = b.dataset.a;
    if (a === 'done') it.done = !it.done;
    if (a === 'minus') it.sec = Math.max(10, it.sec - 15);
    if (a === 'plus') it.sec += 15;
    if (a === 'sides') it.sides = !it.sides;
    if (a === 'del') { sDraft.items.splice(i, 1); if (sActive === i) { sActive = -1; stopTimer(); } }
    if (a === 'go') { runStretch(i); return; }
    saveSDraft(); renderStretch();
  });
  $('sRoutine').addEventListener('change', e => { sDraft = newSDraft(e.target.value); sActive = -1; saveSDraft(); renderStretch(); });
  $('sAdd').addEventListener('click', () => {
    const n = $('sNew').value.trim(); if (!n) return;
    const L = LIB && LIB.find(x => x.n.toLowerCase() === n.toLowerCase());
    sDraft.items.push({ name: L ? L.n : n, sec: 30, sides: false, done: false }); $('sNew').value = ''; saveSDraft(); renderStretch();
  });
  $('sMakeRoutine').addEventListener('click', () => {
    const n = $('sNewRoutine').value.trim(); if (!n) return;
    if (routineNames().includes(n)) { toast('You already have a routine called ' + n); return; }
    S.stretchRoutines = { ...(S.stretchRoutines || {}), [n]: [] }; saveSettings();
    $('sNewRoutine').value = ''; sDraft = newSDraft(n); saveSDraft(); renderStretch(); toast(n + ' created. Add stretches to it.');
  });
  $('main').addEventListener('click', e => {
    if (e.target.id === 'sReset') { delete S.stretchRoutines[sDraft.routine]; saveSettings(); sDraft = newSDraft(sDraft.routine); saveSDraft(); renderStretch(); }
  });
  // Save edits to the routine whenever the list changes shape.
  function rememberRoutine() {
    const cur = sDraft.items.map(({ name, sec, sides }) => ({ name, sec, sides }));
    if (JSON.stringify(cur) !== JSON.stringify(routineList(sDraft.routine).map(({ name, sec, sides }) => ({ name, sec, sides })))) { S.stretchRoutines = { ...(S.stretchRoutines || {}), [sDraft.routine]: cur }; saveSettings(); }
  }
  $('sFinish').addEventListener('click', async () => {
    const done = sDraft.items.filter(i => i.done);
    rememberRoutine();
    if (!done.length) { toast('Routine saved. Tick at least one stretch to log a session.'); renderStretch(); return; }
    const now = Date.now();
    const doc = { id: 's' + now, kind: 'stretch', date: C.ymd(today()), ts: now, routine: sDraft.routine, min: Math.max(1, Math.round(C.stretchSeconds(done) / 60)), items: done.map(({ name, sec, sides }) => ({ name, sec, sides })), notes: '' };
    try { await save('sessions', doc); stopTimer(); sActive = -1; sDraft = newSDraft(sDraft.routine); saveSDraft(); toast('Stretching saved'); setView('today'); }
    catch (err) { toast('Could not save. Try again.'); }
  });

  /* ---------- lift draft ---------- */
  const rowsFor = e => Array.from({ length: e.sets }, () => ({ w: '', r: '', done: false }));
  function newDraft(name, date) {
    return { tpl: name, date: date || C.ymd(today()), notes: '', started: null, ex: tplList(name).map(e => ({ ...e, rows: rowsFor(e) })) };
  }
  const saveDraft = () => ls.set('draft', draft);

  function renderLift() {
    $('tpl').innerHTML = tplNames().map(k => `<option ${k === draft.tpl ? 'selected' : ''}>${esc(k)}</option>`).join('') + `<option value="" ${draft.tpl === '' ? 'selected' : ''}>Custom</option>`;
    $('liftNotes').value = draft.notes || '';
    const done = draft.ex.reduce((a, e) => a + e.rows.filter(r => r.done).length, 0), total = draft.ex.reduce((a, e) => a + e.rows.length, 0);
    $('liftMeta').innerHTML = `<label style="display:inline;margin:0">Date </label><input type="date" id="liftDate" value="${esc(draft.date)}" style="width:auto;min-height:36px;padding:4px 8px"> · ${done}/${total} sets done` +
      (S.tplOverrides[draft.tpl] ? ` · <button class="mini" id="resetTpl">Reset ${esc(draft.tpl)} to default</button>` : '');
    $('exNames').innerHTML = allExerciseNames().map(n => `<option value="${esc(n)}">`).join('');
    const ts = Date.now();
    $('exList').innerHTML = draft.ex.map((e, i) => {
      const t = C.target(sessions, e, U());
      const best = C.bestE1rm(sessions, e.name, ts);
      const pw = t.w != null ? C.fmtW(t.w, U()) : '';
      const wl = e.time ? 'Added ' + U() : e.bw ? 'Added ' + U() : U();
      return `<div class="ex" data-i="${i}">
        <h3><span>${esc(e.name)}</span><small>${e.rows.length}×${e.lo}–${e.hi}${e.time ? ' sec' : ''}</small></h3>
        <div class="target">${t.last ? `Last (${esc(t.last.date.slice(5))}): ${esc(t.last.text)}<br>` : ''}Next: <b>${pw ? esc(pw) + ' ' + U() + ' × ' : ''}${esc(t.r)}</b> · ${esc(t.why)}</div>
        <div class="sets"><span class="h">#</span><span class="h">${wl}</span><span class="h">${e.time ? 'Sec' : 'Reps'}</span><span class="h">Done</span>
        ${e.rows.map((r, j) => {
          const w = r.w === '' ? 0 : C.fromUnit(+r.w, U()), v = C.e1rm(w, +r.r);
          const pr = r.done && v && best && v > best + 0.01;
          return `<span class="n">${j + 1}</span>
          <input type="number" inputmode="decimal" step="0.5" aria-label="Set ${j + 1} weight" data-f="w" data-j="${j}" value="${esc(r.w)}" placeholder="${esc(pw)}">
          <input type="number" inputmode="numeric" aria-label="Set ${j + 1} reps" data-f="r" data-j="${j}" value="${esc(r.r)}" placeholder="${esc(t.r ?? '')}">
          <button class="tick" data-j="${j}" aria-pressed="${r.done}" aria-label="Set ${j + 1} done">${pr ? '★' : '✓'}</button>`;
        }).join('')}
        </div>
        <div class="exmenu"><button class="mini" data-act="addset">+ Set</button><button class="mini" data-act="delset">− Set</button><button class="mini" data-act="up">↑</button><button class="mini" data-act="delex" style="margin-left:auto">Remove</button></div>
      </div>`;
    }).join('') || '<p class="hint">No exercises. Add one below.</p>';
  }
  $('exList').addEventListener('input', e => {
    const f = e.target.dataset.f; if (!f) return;
    const i = +e.target.closest('.ex').dataset.i, j = +e.target.dataset.j;
    draft.ex[i].rows[j][f] = e.target.value; saveDraft();
  });
  $('exList').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const card = b.closest('.ex'), i = +card.dataset.i, ex = draft.ex[i];
    if (b.classList.contains('tick')) {
      const j = +b.dataset.j, row = ex.rows[j]; row.done = !row.done;
      if (row.done) {
        card.querySelectorAll(`input[data-j="${j}"]`).forEach(inp => { if (inp.value === '' && inp.placeholder !== '') { row[inp.dataset.f] = inp.placeholder; } });
        if (!draft.started) draft.started = Date.now();
        const more = draft.ex.some(x => x.rows.some(r => !r.done));
        if (more && S.rest > 0) startTimer(S.rest + (ex.big ? 60 : 0), 'Rest');
      }
      saveDraft(); renderLift(); return;
    }
    const a = b.dataset.act;
    if (a === 'addset') { const l = ex.rows[ex.rows.length - 1]; ex.rows.push({ w: l ? l.w : '', r: '', done: false }); }
    if (a === 'delset' && ex.rows.length > 1) ex.rows.pop();
    if (a === 'up' && i > 0) { draft.ex.splice(i - 1, 0, draft.ex.splice(i, 1)[0]); }
    if (a === 'delex') { if (b.dataset.sure) draft.ex.splice(i, 1); else { b.dataset.sure = 1; b.textContent = 'Tap again'; return; } }
    saveDraft(); renderLift();
  });
  $('main').addEventListener('change', e => {
    if (e.target.id === 'liftDate' && e.target.value) { draft.date = e.target.value; saveDraft(); }
  });
  $('main').addEventListener('click', e => {
    if (e.target.id === 'resetTpl') { delete S.tplOverrides[draft.tpl]; saveSettings(); draft = newDraft(draft.tpl, draft.date); saveDraft(); renderLift(); toast('Back to the default exercises'); }
  });
  $('tpl').addEventListener('change', e => {
    const hasData = draft.ex.some(x => x.rows.some(r => r.r !== '' || r.w !== ''));
    if (hasData && !$('tpl').dataset.sure) { $('tpl').dataset.sure = 1; $('tpl').value = draft.tpl; toast('You have sets entered. Pick again to switch and clear them.'); return; }
    delete $('tpl').dataset.sure; draft = newDraft(e.target.value, draft.date); saveDraft(); renderLift();
  });
  $('liftNotes').addEventListener('input', e => { draft.notes = e.target.value; saveDraft(); });
  $('addEx').addEventListener('click', () => {
    const n = $('newEx').value.trim(); if (!n) return;
    const known = knownExercise(n);
    const e = known ? { ...known } : { name: n, sets: 3, lo: 8, hi: 12 };
    e.rows = rowsFor(e); draft.ex.push(e); $('newEx').value = ''; saveDraft(); renderLift();
  });
  $('finishBtn').addEventListener('click', async () => {
    const btn = $('finishBtn'); if (btn.disabled) return;
    const ex = draft.ex.map(e => ({
      name: e.name, lo: e.lo, hi: e.hi, bw: !!e.bw, big: !!e.big, time: !!e.time,
      sets: e.rows.filter(r => r.r !== '').map(r => ({ w: r.w === '' ? 0 : Math.round(C.fromUnit(+r.w, U()) * 10) / 10, r: +r.r }))
    })).filter(e => e.sets.length);
    if (!ex.length) { toast('Enter reps for at least one set first'); return; }
    const now = Date.now(), dateTs = C.parseYmd(draft.date).getTime() + (Date.now() - new Date().setHours(0, 0, 0, 0));
    let prs = 0;
    ex.forEach(e => { const best = C.bestE1rm(sessions, e.name, now); if (best && e.sets.some(s => (C.e1rm(s.w, s.r) || 0) > best + 0.01)) prs++; });
    const doc = { id: 'l' + now, kind: 'lift', date: draft.date, ts: dateTs, tpl: draft.tpl, unit: U(), notes: draft.notes || '', exercises: ex, mins: draft.started ? Math.round((now - draft.started) / 60000) : null };
    btn.disabled = true;
    try {
      await save('sessions', doc);
      // Remember exercise changes for next time.
      if (draft.tpl) {
        const cur = draft.ex.map(e => ({ name: e.name, sets: e.rows.length, lo: e.lo, hi: e.hi, ...(e.bw ? { bw: 1 } : {}), ...(e.big ? { big: 1 } : {}), ...(e.time ? { time: 1 } : {}) }));
        const base = tplList(draft.tpl).map(e => e.name + e.sets).join('|');
        if (cur.map(e => e.name + e.sets).join('|') !== base) { S.tplOverrides[draft.tpl] = cur; saveSettings(); }
      }
      stopTimer();
      draft = newDraft(draft.tpl); saveDraft();
      toast(prs ? `Saved. ${prs} new PR${prs > 1 ? 's' : ''}!` : 'Workout saved. Targets updated.');
      setView('today');
    } catch (err) { toast('Could not save. Try again.'); }
    btn.disabled = false;
  });

  /* ---------- rest timer ---------- */
  let tEnd = 0, tInt = null, tDone = null, tFired = false;
  function startTimer(sec, label = 'Rest', onDone = null) {
    tEnd = Date.now() + sec * 1000; tDone = onDone; tFired = false; $('tLbl').textContent = label;
    $('timer').hidden = false; clearInterval(tInt); tInt = setInterval(tick, 250); tick();
  }
  function stopTimer() { clearInterval(tInt); $('timer').hidden = true; tEnd = 0; tDone = null; }
  function beep() {
    try { const ac = beep.ac || (beep.ac = new (window.AudioContext || window.webkitAudioContext)()); const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = 880; g.gain.value = 0.15; o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + 0.25); } catch (e) { }
    if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
  }
  function tick() {
    const left = Math.round((tEnd - Date.now()) / 1000), a = Math.abs(left);
    $('tTime').textContent = (left < 0 ? '+' : '') + Math.floor(a / 60) + ':' + String(a % 60).padStart(2, '0');
    $('timer').classList.toggle('over', left < 0);
    if (left <= 0 && !tFired) { tFired = true; beep(); if (tDone) { const f = tDone; tDone = null; f(); return; } }
    if (left < -300) stopTimer();
  }
  $('tMinus').onclick = () => { tEnd -= 15000; tick(); };
  $('tPlus').onclick = () => { tEnd += 15000; tick(); };
  $('tStop').onclick = stopTimer;

  /* ---------- today ---------- */
  function renderToday() {
    const d = today(), st = C.dayStatus(sessions, d);
    $('todayLine').textContent = d.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
    $('todayPlan').innerHTML = st.items.map((it, k) => {
      const title = it.kind === 'lift' ? it.tpl : it.label;
      const sub = it.kind === 'stretch' ? esc(it.routine) + (it.got ? ` · ${it.got} min logged` : '') + ' · optional' : it.kind === 'lift' ? (it.optional ? 'Optional' : 'Lift') + ' · ' + tplList(it.tpl).length + ' exercises' : (it.min ? it.min + ' min' : 'Easy') + (it.got ? ` · ${it.got} logged` : '') + (it.optional ? ' · optional' : '');
      return `<div class="plan ${it.done ? 'done' : ''}"><span class="dot">${it.done ? '✓' : ''}</span><div><b>${esc(title)}</b><span class="hint">${esc(sub)}</span></div>
        ${it.done ? '' : `<button class="btn ghost sm" data-go="${k}">${it.kind === 'cardio' ? 'Log' : 'Start'}</button>`}</div>`;
    }).join('');
    $('todayPlan').onclick = e => {
      const b = e.target.closest('[data-go]'); if (!b) return; const it = st.items[+b.dataset.go];
      if (it.kind === 'stretch') { if (sDraft.routine !== it.routine && !sDraft.items.some(x => x.done)) { sDraft = newSDraft(it.routine); saveSDraft(); } setView('stretch'); return; }
      if (it.kind === 'lift') {
        const empty = !draft.ex.some(x => x.rows.some(r => r.r !== '' || r.w !== ''));
        if (draft.tpl !== it.tpl && empty) { draft = newDraft(it.tpl); saveDraft(); }
        setView('lift');
      } else { if (it.types) cType = it.types[0]; cKind = it.min >= 60 ? 'Long' : /interval/i.test(it.label) ? 'Intervals' : 'Zone 2'; if (it.min) $('cMin').value = it.min; setView('cardio'); }
    };
    // week strip
    const ws = C.weekStart(d);
    $('weekGrid').innerHTML = C.WEEK.map((w, i) => {
      const day = C.addDays(ws, i), s = C.dayStatus(sessions, day), isToday = C.ymd(day) === C.ymd(d);
      const future = day > d && !isToday;
      const mark = s.complete && s.planned ? '✅' : s.trained ? '◐' : future ? '' : (s.planned ? '·' : '');
      const label = ['Lower A', 'Upper A', 'Lower B', 'Upper B', 'Swim + pump', 'Walk', 'Long'][i];
      return `<div class="day ${isToday ? 'today' : ''}"><b>${w.short}</b>${esc(label)}<span class="m">${mark}</span></div>`;
    }).join('');
    // streak / never miss twice
    const miss = C.missedRun(sessions, d), stk = C.streak(sessions, d);
    let msg;
    if (!sessions.length) msg = '<p><b>Welcome.</b> Log today\'s session and the app starts working out your targets.</p>';
    else if (miss >= 2) msg = `<p class="warn">Missed ${miss} planned days in a row.</p><p class="hint">Do the minimum today: 20 minutes of anything. Just get back on.</p>`;
    else if (miss === 1 && !st.trained) msg = '<p class="warn">You missed yesterday. Never miss twice.</p><p class="hint">Even the no-gym circuit counts.</p>';
    else msg = `<p><b>${stk}-day streak</b>${stk ? ' 🔥' : ''}</p><p class="hint">Never miss twice. A short session beats a skipped one.</p>`;
    $('streakCard').innerHTML = msg;
  }

  /* ---------- cardio ---------- */
  function chips(el, list, cur, set) {
    el.innerHTML = list.map(t => `<button aria-pressed="${t === cur}" data-t="${esc(t)}">${esc(t)}</button>`).join('');
    el.onclick = e => { const t = e.target.dataset.t; if (!t) return; set(t); chips(el, list, t, set); };
  }
  function renderCardio() {
    chips($('cType'), C.CTYPES, cType, t => cType = t); chips($('cKind'), C.CKINDS, cKind, t => cKind = t);
    if (!$('cDate').value) $('cDate').value = C.ymd(today());
    const ws = C.weekStart(today()), we = C.addDays(ws, 6);
    const wk = sessions.filter(s => s.kind === 'cardio' && s.date >= C.ymd(ws) && s.date <= C.ymd(we));
    const by = {}; wk.forEach(s => by[s.type] = (by[s.type] || 0) + (+s.min || 0));
    const tot = Object.values(by).reduce((a, b) => a + b, 0), goal = +S.cardioGoal || 270, scale = Math.max(goal, tot);
    $('cWeek').innerHTML = (tot ? Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div class="bar"><span>${esc(k)}</span><i style="width:${Math.max(3, v / scale * 100)}%"></i><span>${v} min</span></div>`).join('') : '') +
      `<p class="hint">${tot} of ${goal} min goal${tot >= goal ? ' <span class="good">· hit ✓</span>' : ` · ${goal - tot} to go`}</p>`;
    let rows = '';
    for (let i = 7; i >= 0; i--) {
      const s0 = C.addDays(ws, -7 * i), m = C.cardioMinutes(sessions, s0, C.addDays(s0, 6));
      rows += `<div class="bar"><span>${esc(C.ymd(s0).slice(5))}</span><i class="${m >= goal ? 'ok' : ''}" style="width:${Math.min(100, Math.max(2, m / (goal * 1.3) * 100))}%"></i><span>${(m / 60).toFixed(1)} h</span></div>`;
    }
    $('cWeeks').innerHTML = rows;
  }
  $('saveCardio').addEventListener('click', async () => {
    const m = +$('cMin').value; if (!m) { toast('Enter minutes first'); return; }
    const now = Date.now(), date = $('cDate').value || C.ymd(today());
    const doc = { id: 'c' + now, kind: 'cardio', date, ts: C.parseYmd(date).getTime() + (now - new Date().setHours(0, 0, 0, 0)), type: cType, effort: cKind, min: m, km: +$('cDist').value || 0, hr: +$('cHr').value || null, notes: $('cNotes').value.trim() };
    const btn = $('saveCardio'); if (btn.disabled) return; btn.disabled = true;
    try { await save('sessions', doc); ['cMin', 'cDist', 'cHr', 'cNotes'].forEach(i => $(i).value = ''); $('cDate').value = C.ymd(today()); toast(cType + ' saved'); renderAll(); }
    catch (e) { toast('Could not save. Try again.'); }
    btn.disabled = false;
  });

  /* ---------- body ---------- */
  function lineChart(points, opts) {
    // points: [{x: label, a: value, b: value|null}] oldest first
    if (points.length < 2) return '<p class="hint">' + (opts.empty || 'Log a few more to see a chart.') + '</p>';
    const W = 340, H = 150, P = 26;
    const vals = points.flatMap(p => [p.a, p.b]).filter(v => v != null).concat(opts.goal != null ? [opts.goal] : []);
    let mn = Math.min(...vals), mx = Math.max(...vals); if (mx - mn < 2) { mx += 1; mn -= 1; }
    const x = i => P + i * (W - P - 6) / (points.length - 1), y = v => 8 + (H - 30) * (1 - (v - mn) / (mx - mn));
    const path = k => points.map((p, i) => p[k] == null ? '' : `${i && points[i - 1][k] != null ? 'L' : 'M'}${x(i).toFixed(1)},${y(p[k]).toFixed(1)}`).join('');
    const dots = points.map((p, i) => p.a == null ? '' : `<circle cx="${x(i).toFixed(1)}" cy="${y(p.a).toFixed(1)}" r="2.2" fill="var(--mute)"/>`).join('');
    const gl = opts.goal != null ? `<line x1="${P}" x2="${W - 6}" y1="${y(opts.goal)}" y2="${y(opts.goal)}" stroke="var(--ok)" stroke-dasharray="4 4"/><text x="${W - 6}" y="${y(opts.goal) - 4}" text-anchor="end" font-size="10" fill="var(--ok)">goal ${opts.fmt(opts.goal)}</text>` : '';
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(opts.label)}">
      <text x="0" y="${y(mx) + 4}" font-size="10" fill="var(--mute)">${opts.fmt(mx)}</text><text x="0" y="${y(mn) + 4}" font-size="10" fill="var(--mute)">${opts.fmt(mn)}</text>
      ${gl}${opts.lineA ? `<path d="${path('a')}" fill="none" stroke="var(--mute)" stroke-width="1"/>` : ''}${dots}
      <path d="${path('b')}" fill="none" stroke="var(--red)" stroke-width="2.5" stroke-linejoin="round"/>
      <text x="${P}" y="${H - 4}" font-size="10" fill="var(--mute)">${esc(points[0].x)}</text><text x="${W - 6}" y="${H - 4}" font-size="10" text-anchor="end" fill="var(--mute)">${esc(points[points.length - 1].x)}</text></svg>`;
  }
  function renderBody() {
    document.querySelectorAll('.uLbl').forEach(e => e.textContent = U());
    if (!$('bDate').value) $('bDate').value = C.ymd(today());
    const a = C.avg7(body, today()), rate = C.weeklyRate(body, today());
    let g = '';
    if (a != null) {
      g += `<p><b>7-day avg ${C.fmtW(a, U())} ${U()}</b>${rate != null ? ` · ${rate <= 0 ? '' : '+'}${C.fmtW(Math.abs(rate) < 0.05 ? 0 : rate, U())} ${U()}/wk` : ''}</p>`;
      if (S.goalW && S.goalDate) {
        const weeks = (C.parseYmd(S.goalDate) - today()) / (7 * 864e5), need = a - S.goalW;
        if (need <= 0) g += '<p class="good">At or below your goal weight.</p>';
        else if (weeks > 0) {
          const per = need / weeks;
          const on = rate != null && -rate >= per * 0.85;
          g += `<p class="hint">${C.fmtW(need, U())} ${U()} to ${C.fmtW(S.goalW, U())} by ${esc(S.goalDate.slice(5))} · need ${C.fmtW(per, U())} ${U()}/wk${rate != null ? (on ? ' · <span class="good">on pace</span>' : ' · <span class="warn">behind pace</span>') : ''}</p>`;
          if (rate != null && -rate > 2) g += '<p class="hint">Losing more than 2 lb a week. Consider eating a bit more to keep muscle.</p>';
        }
      }
    } else g = '<p class="hint">Weigh in daily. The 7-day average shows up here.</p>';
    $('goalCard').innerHTML = g;
    const tr = C.trend(body).slice(-60);
    $('bChart').innerHTML = lineChart(tr.map(t => ({ x: t.date.slice(5), a: C.toUnit(t.w, U()), b: C.toUnit(t.avg, U()) })), { label: 'Weight trend', goal: S.goalW ? C.toUnit(S.goalW, U()) : null, fmt: v => String(Math.round(v)), empty: 'Two weigh-ins and the trend line appears.' });
    const last = body.filter(b => b.w || b.waist).slice(0, 14);
    if (!last.length) { $('bList').innerHTML = ''; return; }
    const vals = last.filter(b => b.w).map(b => b.w), mn = Math.min(...vals) - 2, mx = Math.max(...vals) + 1;
    $('bList').innerHTML = last.map(b => `<div class="bar"><span>${esc(b.date.slice(5))}</span><i style="width:${b.w ? Math.max(3, (b.w - mn) / (mx - mn) * 100) : 0}%"></i><span>${esc(C.fmtW(b.w, U()))}${b.waist ? ' · ' + esc(b.waist) + '″' : ''}</span></div>`).join('');
  }
  $('saveBody').addEventListener('click', async () => {
    const wv = $('bW').value, waist = +$('bWaist').value || null;
    const w = wv === '' ? null : C.fromUnit(+wv, U());
    if (w == null && !waist) { toast('Enter weight or waist first'); return; }
    const d = $('bDate').value || C.ymd(today()), prev = body.find(b => b.id === d) || {};
    const btn = $('saveBody'); if (btn.disabled) return; btn.disabled = true;
    try {
      await save('body', { id: d, date: d, w: w != null ? Math.round(w * 10) / 10 : (prev.w ?? null), waist: waist ?? (prev.waist ?? null), ts: Date.now() });
      $('bW').value = ''; $('bWaist').value = ''; $('bDate').value = C.ymd(today()); toast('Weigh-in saved'); renderAll();
    } catch (e) { toast('Could not save. Try again.'); }
    btn.disabled = false;
  });

  /* ---------- progress ---------- */
  function renderProgress() {
    const names = loggedExerciseNames().filter(n => C.historyFor(sessions, n).length);
    const sel = $('pEx'), cur = sel.value;
    if (!names.length) { sel.innerHTML = '<option>No lifts logged yet</option>'; $('pChart').innerHTML = ''; $('pStats').innerHTML = '<p class="hint">Finish a workout and your progress charts show up here.</p>'; $('prList').innerHTML = ''; return; }
    sel.innerHTML = names.map(n => `<option ${n === cur ? 'selected' : ''}>${esc(n)}</option>`).join('');
    const name = sel.value, h = C.historyFor(sessions, name).slice().reverse();
    const pts = h.map(x => {
      const best = Math.max(0, ...x.sets.map(s => C.e1rm(s.w, s.r) || 0)), vol = x.sets.reduce((a, s) => a + (s.w || 0) * s.r, 0), reps = x.sets.reduce((a, s) => a + s.r, 0);
      return { x: x.date.slice(5), best, vol, reps, top: Math.max(...x.sets.map(s => s.w || 0)), sets: x.sets };
    });
    const weighted = pts.some(p => p.best);
    $('pChart').innerHTML = lineChart(pts.map(p => ({ x: p.x, a: null, b: weighted ? C.toUnit(p.best, U()) : p.reps })), { label: name + ' progress', fmt: v => String(Math.round(v)), empty: 'One more session of this lift and the chart appears.' });
    const f = pts[0], l = pts[pts.length - 1];
    $('pStats').innerHTML = `<p class="hint">${weighted ? 'Line is estimated 1-rep max' : 'Line is total reps'} · ${pts.length} session${pts.length > 1 ? 's' : ''}</p>` +
      (weighted ? `<div class="prrow"><span>Est. 1RM</span><b>${C.fmtW(l.best, U())} ${U()}${pts.length > 1 ? ` (${l.best >= f.best ? '+' : ''}${C.fmtW(l.best - f.best, U())})` : ''}</b></div><div class="prrow"><span>Top set weight</span><b>${C.fmtW(l.top, U())} ${U()}</b></div>` : `<div class="prrow"><span>Total reps last time</span><b>${l.reps}</b></div>`) +
      `<div class="prrow"><span>Last session</span><b>${esc(l.sets.map(s => (s.w ? C.fmtW(s.w, U()) + '×' : '') + s.r).join(', '))}</b></div>`;
    const prs = names.map(n => {
      let best = null; C.historyFor(sessions, n).forEach(x => x.sets.forEach(s => { const v = C.e1rm(s.w, s.r); if (v && (!best || v > best.v)) best = { v, s, date: x.date }; }));
      return best && { n, ...best };
    }).filter(Boolean).sort((a, b) => b.v - a.v);
    $('prList').innerHTML = prs.length ? prs.map(p => `<div class="prrow"><span>${esc(p.n)}<span class="hint"> · ${esc(p.date.slice(5))}</span></span><b>${C.fmtW(p.s.w, U())}×${p.s.r} <span class="hint">(${C.fmtW(p.v, U())})</span></b></div>`).join('') : '<p class="hint">Weighted lifts show up here.</p>';
  }
  $('pEx').addEventListener('change', renderProgress);

  /* ---------- history + settings ---------- */
  function summary(s) {
    if (s.kind === 'stretch') return `Stretch · ${s.routine} · ${s.min} min`;
    if (s.kind === 'cardio') return `${s.type} · ${s.min} min${s.km ? ' · ' + s.km + ' km' : ''}`;
    return `${s.tpl || 'Lift'} · ${(s.exercises || []).length} exercises${s.mins ? ' · ' + s.mins + ' min' : ''}`;
  }
  function renderHistory() {
    const rows = [...sessions.map(s => ({ ...s, _k: 's' })), ...body.map(b => ({ ...b, _k: 'b' }))].sort((a, b) => a.date === b.date ? (b.ts || 0) - (a.ts || 0) : a.date < b.date ? 1 : -1);
    $('hList').innerHTML = rows.length ? rows.slice(0, 150).map(s => {
      const title = s._k === 'b' ? 'Weigh-in' + (s.w ? ' · ' + C.fmtW(s.w, U()) + ' ' + U() : '') + (s.waist ? ' · waist ' + s.waist + '″' : '') : summary(s);
      const det = s._k === 'b' ? '' : s.kind === 'stretch' ? `<p class="hint">${esc((s.items || []).map(i => i.name).join(', '))}</p>` : s.kind === 'cardio' ? `<p class="hint">${esc(s.effort || '')}${s.hr ? ' · ' + esc(s.hr) + ' bpm' : ''}${s.notes ? ' · ' + esc(s.notes) : ''}</p>` :
        `<ul>${(s.exercises || []).map(e => `<li><b>${esc(e.name)}</b>: ${e.sets.map(x => (x.w ? esc(C.fmtW(x.w, U())) + '×' : '') + esc(x.r)).join(', ')}</li>`).join('')}</ul>${s.notes ? `<p class="hint">${esc(s.notes)}</p>` : ''}`;
      return `<details class="item"><summary><b>${esc(title)}</b><span class="d">${esc(s.date)}</span></summary>${det}<button class="mini" data-del="${esc(s.id)}" data-k="${s._k}">Delete</button></details>`;
    }).join('') : '<p class="hint">Nothing logged yet.</p>';
    $('setRest').value = S.rest; $('setGoalW').value = S.goalW ? C.fmtW(S.goalW, U()) : ''; $('setGoalDate').value = S.goalDate || ''; $('setCardio').value = S.cardioGoal;
    const n = sessions.length + body.length;
    $('backupNote').innerHTML = `${n} entries saved on this phone.` + (S.lastBackup ? ` Last backup ${esc(S.lastBackup)}.` : n ? ' <span class="warn">Not backed up yet.</span>' : '') + ' Download a backup now and then and keep it in Files or iCloud.';
  }
  $('hList').addEventListener('click', async e => {
    const b = e.target.closest('[data-del]'); if (!b) return;
    if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Tap again to delete'; return; }
    const coll = b.dataset.k === 'b' ? 'body' : 'sessions', id = b.dataset.del;
    try { await store.del(coll, id); if (coll === 'body') body = body.filter(x => x.id !== id); else sessions = sessions.filter(x => x.id !== id); renderAll(); toast('Deleted'); } catch (err) { toast('Could not delete'); }
  });
  const setNum = (id, key, conv = v => v) => $(id).addEventListener('change', e => { const v = e.target.value; S[key] = v === '' ? null : conv(+v); saveSettings(); renderAll(); });
  setNum('setRest', 'rest'); setNum('setCardio', 'cardioGoal'); setNum('setGoalW', 'goalW', v => C.fromUnit(v, U()));
  $('setGoalDate').addEventListener('change', e => { S.goalDate = e.target.value || null; saveSettings(); renderAll(); });

  function download(name, text, type) {
    const blob = new Blob([text], { type }), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  async function shareOrDownload(name, text, type) {
    const file = typeof File !== 'undefined' ? new File([text], name, { type }) : null;
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: name }); return true; } catch (e) { if (e.name === 'AbortError') return false; } }
    download(name, text, type); return true;
  }
  $('exportJson').addEventListener('click', async () => {
    const data = JSON.stringify({ app: 'trainlog', version: 2, exported: new Date().toISOString(), settings: S, sessions, body }, null, 1);
    if (await shareOrDownload('trainlog-backup-' + C.ymd(today()) + '.json', data, 'application/json')) { S.lastBackup = C.ymd(today()); saveSettings(); renderHistory(); }
  });
  $('exportCsv').addEventListener('click', () => shareOrDownload('trainlog-' + C.ymd(today()) + '.csv', C.toCsv(sessions, body), 'text/csv'));
  $('importFile').addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return; e.target.value = '';
    try {
      const text = await f.text(); let data;
      if (/^\s*\{/.test(text)) {
        data = JSON.parse(text);
        if (!Array.isArray(data.sessions) || !Array.isArray(data.body)) throw new Error('Not a Trainlog backup');
        if (data.settings) { S.tplOverrides = { ...(data.settings.tplOverrides || {}), ...S.tplOverrides }; S.stretchRoutines = { ...(data.settings.stretchRoutines || {}), ...S.stretchRoutines }; saveSettings(); }
      } else data = C.fromCsv(text);
      let n = 0;
      for (const s of data.sessions) if (s && s.id && s.date && s.kind) { await save('sessions', s); n++; }
      for (const b of data.body) if (b && b.id && b.date) { await save('body', b); n++; }
      renderAll(); toast(`Imported ${n} entries`);
    } catch (err) { toast('Import failed: ' + (err.message || 'unreadable file')); }
  });

  /* ---------- shell ---------- */
  function renderStats() {
    const ws = C.weekStart(today()), we = C.addDays(ws, 6);
    $('sLifts').textContent = sessions.filter(s => s.kind === 'lift' && s.date >= C.ymd(ws) && s.date <= C.ymd(we)).length;
    $('sCardio').textContent = C.cardioMinutes(sessions, ws, we);
    const a = C.avg7(body, today()); $('sAvg').textContent = a ? C.fmtW(a, U()) : '–';
  }
  function renderAll() {
    document.querySelectorAll('#unitSeg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.u === U()));
    renderStats(); renderToday(); renderLift(); renderCardio(); renderStretch(); renderBody(); renderProgress(); renderHistory();
  }
  function setView(v) {
    view = v; ls.set('view', v);
    document.querySelectorAll('.tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.v === v || (v === 'library' && b.dataset.v === (libFor === 'stretch' ? 'stretch' : 'lift'))));
    document.querySelectorAll('[data-view]').forEach(s => s.hidden = s.id !== 'v-' + v);
    if (v !== 'library') renderAll(); scrollTo(0, 0);
  }
  document.querySelector('.tabs').addEventListener('click', e => { const v = e.target.dataset.v; if (v) setView(v); });
  $('unitSeg').addEventListener('click', e => {
    const u = e.target.dataset.u; if (!u || u === U()) return;
    draft.ex.forEach(x => x.rows.forEach(r => { if (r.w !== '') { const lb = C.fromUnit(+r.w, U()); r.w = String(C.round(C.toUnit(lb, u), 0.5)); } }));
    S.unit = u; saveSettings(); saveDraft(); renderAll();
  });

  async function start() {
    try { idb = await openDb(); } catch (e) { idb = null; }
    try { sessions = await store.all('sessions'); body = await store.all('body'); } catch (e) { sessions = []; body = []; }
    sortAll();
    const d = ls.get('draft', null), todayStr = C.ymd(today());
    const dayPlan = C.planFor(today()).items.find(i => i.kind === 'lift');
    const started = d && d.ex && d.ex.some(x => x.rows.some(r => r.r !== '' || r.w !== ''));
    draft = (d && (d.date === todayStr || started)) ? d : newDraft(dayPlan ? dayPlan.tpl : 'No-gym circuit');
    const sd = ls.get('sdraft', null);
    sDraft = sd && sd.items && (sd.date === todayStr || sd.items.some(i => i.done)) ? sd : newSDraft('Daily mobility');
    if (!routineNames().includes(sDraft.routine)) sDraft = newSDraft('Daily mobility');
    setView(['today', 'lift', 'cardio', 'stretch', 'body', 'progress', 'history'].includes(view) ? view : 'today');
    loadLib().then(() => { renderLift(); renderStretch(); }).catch(() => { });
    if (navigator.storage && navigator.storage.persist) {
      try { const p = await navigator.storage.persist(); $('storageNote').textContent = p ? 'Storage is marked permanent on this device.' : 'Tip: add this app to your home screen so your phone keeps the data.'; } catch (e) { }
    }
    if (!idb) $('storageNote').textContent = 'IndexedDB unavailable, saving to basic browser storage instead.';
    if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => { });
  }
  start();
})();
