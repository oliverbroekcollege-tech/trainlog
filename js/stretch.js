/* Stretch tab: routines with hands-free timed holds, left then right. */
(function () {
  'use strict';
  const A = App, { C, $, esc, D, S } = A;
  const routineNames = () => [...new Set([...Object.keys(C.STRETCH_ROUTINES), ...Object.keys(S.stretchRoutines || {})])];
  const routineList = n => ((S.stretchRoutines || {})[n] || C.STRETCH_ROUTINES[n] || []);
  const newDraft = n => ({ routine: n, date: A.todayStr(), items: routineList(n).map(i => ({ ...i, done: false })) });
  let sd = A.ls.get('sdraft', null), active = -1;
  if (!sd || !sd.items || !(sd.date === A.todayStr() || sd.items.some(i => i.done)) || !routineNames().includes(sd.routine)) sd = newDraft('Daily mobility');
  function remember() {
    const cur = sd.items.map(({ name, sec, sides }) => ({ name, sec, sides }));
    if (JSON.stringify(cur) !== JSON.stringify(routineList(sd.routine).map(({ name, sec, sides }) => ({ name, sec, sides })))) { S.stretchRoutines = { ...(S.stretchRoutines || {}), [sd.routine]: cur }; A.saveSettings(); }
  }
  const saveD = () => { A.ls.set('sdraft', sd); remember(); };
  const fmtSec = n => n >= 60 ? Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0') : n + 's';

  function render() {
    const v = $('v-stretch'), tot = C.stretchSeconds(sd.items), done = sd.items.filter(i => i.done).length;
    const lib = A.lib() || [];
    v.innerHTML = `
      <div class="row between"><select id="sRoutine" aria-label="Routine" style="flex:1">${routineNames().map(n => `<option ${n === sd.routine ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select><button class="btn red sm" data-a="finish">Finish</button></div>
      <p class="hint">About ${Math.round(tot / 60)} min · ${done}/${sd.items.length} done${(S.stretchRoutines || {})[sd.routine] && C.STRETCH_ROUTINES[sd.routine] ? ' · <button class="mini" data-a="reset">Reset to default</button>' : ''}</p>
      <button class="btn ghost wide" data-a="runall">▶ Run the whole routine</button>
      <div>${sd.items.map((it, i) => `<div class="st ${i === active ? 'on' : ''}" data-i="${i}">
        <button class="tick" data-s="done" aria-pressed="${it.done}" aria-label="Done">✓</button>
        <div class="info"><b>${esc(it.name)}</b><span class="hint">${fmtSec(it.sec)}${it.sides ? ' each side' : ''}</span></div>
        <div class="ctl"><button class="mini" data-s="minus" aria-label="Shorter">−</button><button class="mini" data-s="plus" aria-label="Longer">+</button><button class="mini" data-s="sides">${it.sides ? 'L/R' : '1×'}</button><button class="mini" data-s="del" aria-label="Remove">✕</button><button class="btn ghost sm" data-s="go" aria-label="Start">▶</button></div></div>`).join('') || '<p class="empty">Empty routine. Add stretches below.</p>'}</div>
      <div class="row" style="margin-top:14px"><input id="sNew" list="stretchNames" placeholder="Add a stretch" style="flex:1"><button class="btn ghost" data-a="add">Add</button></div>
      <datalist id="stretchNames">${lib.filter(x => x.c === 'stretching').map(x => `<option value="${esc(x.n)}">`).join('')}</datalist>
      <button class="btn ghost wide" data-a="lib" style="margin-top:8px">Browse ${lib.filter(x => x.c === 'stretching').length || 140}+ stretches</button>
      <div class="row" style="margin-top:8px"><input id="sNewR" placeholder="New routine name" style="flex:1"><button class="btn ghost" data-a="newr">Create</button></div>
      <h2>Recent</h2><div class="list">${D.sessions.filter(s => s.kind === 'stretch').slice(0, 8).map(s => `<div class="li"><div><b>${esc(s.routine)} · ${s.min} min</b><span class="hint">${esc(s.date.slice(5))} · ${(s.items || []).length} stretches</span></div></div>`).join('') || '<p class="hint">No stretching logged yet.</p>'}</div>`;
  }
  function run(i, side = 1, chain = true) {
    const it = sd.items[i]; if (!it) { active = -1; A.stopTimer(); render(); return; }
    active = i; render();
    A.startTimer(it.sec, it.name + (it.sides ? (side === 1 ? ' · L' : ' · R') : ''), () => {
      if (it.sides && side === 1) { run(i, 2, chain); return; }
      it.done = true; saveD();
      const next = chain ? sd.items.findIndex((x, k) => k > i && !x.done) : -1;
      if (next < 0) { active = -1; render(); setTimeout(A.stopTimer, 1500); A.toast('Done. Tap Finish to log it.'); } else run(next, 1, chain);
    });
  }
  const v = $('v-stretch');
  v.addEventListener('change', e => { if (e.target.id === 'sRoutine') { sd = newDraft(e.target.value); active = -1; A.ls.set('sdraft', sd); render(); } });
  v.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'runall') { const i = sd.items.findIndex(x => !x.done); if (i >= 0) run(i); return; }
    if (a === 'lib') { A.openLibrary('stretch'); return; }
    if (a === 'reset') { delete S.stretchRoutines[sd.routine]; A.saveSettings(); sd = newDraft(sd.routine); A.ls.set('sdraft', sd); render(); return; }
    if (a === 'add') { const n = $('sNew').value.trim(); if (!n) return; const L = A.libFind(n); sd.items.push({ name: L ? L.n : n, sec: 30, sides: false, done: false }); saveD(); render(); return; }
    if (a === 'newr') { const n = $('sNewR').value.trim(); if (!n) return; if (routineNames().includes(n)) { A.toast('You already have ' + n); return; } S.stretchRoutines = { ...(S.stretchRoutines || {}), [n]: [] }; A.saveSettings(); sd = newDraft(n); A.ls.set('sdraft', sd); render(); A.toast(n + ' created. Add stretches to it.'); return; }
    if (a === 'finish') {
      const done = sd.items.filter(i => i.done); remember();
      if (!done.length) { A.toast('Tick at least one stretch first'); return; }
      const now = Date.now();
      try { await A.save('sessions', { id: 's' + now, kind: 'stretch', date: A.todayStr(), ts: now, routine: sd.routine, min: Math.max(1, Math.round(C.stretchSeconds(done) / 60)), items: done.map(({ name, sec, sides }) => ({ name, sec, sides })), notes: '' }); }
      catch (err) { A.toast('Could not save. Try again.'); return; }
      A.stopTimer(); active = -1; sd = newDraft(sd.routine); A.ls.set('sdraft', sd); A.toast('Stretching logged'); A.setView('today'); return;
    }
    const row = b.closest('.st'); if (!row) return;
    const i = +row.dataset.i, it = sd.items[i], s = b.dataset.s;
    if (s === 'done') it.done = !it.done;
    if (s === 'minus') it.sec = Math.max(10, it.sec - 15);
    if (s === 'plus') it.sec += 15;
    if (s === 'sides') it.sides = !it.sides;
    if (s === 'del') { sd.items.splice(i, 1); if (active === i) { active = -1; A.stopTimer(); } }
    if (s === 'go') { run(i, 1, false); return; }
    saveD(); render();
  });
  A.addStretch = x => { sd.items.push({ name: x.n, sec: 30, sides: /left|right|each|side|leg|arm|hip|calf|quad|hamstring|lunge|pigeon/i.test(x.n + ' ' + (x.i || []).join(' ')), done: false }); saveD(); };
  A.stretchRoutine = n => { if (routineNames().includes(n) && sd.routine !== n && !sd.items.some(x => x.done)) { sd = newDraft(n); A.ls.set('sdraft', sd); } };
  A.register('stretch', { render });
  A.onLib.push(() => { if (A.view() === 'stretch') render(); });
})();
