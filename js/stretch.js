/* Stretch, under Train: routines with hands-free timed holds, left then right. */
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

  let editing = false;
  function render() {
    const v = $('v-stretch'), left = sd.items.filter(i => !i.done), done = sd.items.filter(i => i.done).length, changed = (S.stretchRoutines || {})[sd.routine] && C.STRETCH_ROUTINES[sd.routine];
    const item = (it, i) => `<div class="st ${i === active ? 'on' : ''}" data-i="${i}">${editing
      ? `<div class="info"><b>${esc(it.name)}</b><div class="row"><button class="btn ghost sm" data-s="minus" aria-label="${esc(it.name)}, 15 seconds less">−15</button><span class="grow" style="text-align:center">${fmtSec(it.sec)}</span><button class="btn ghost sm" data-s="plus" aria-label="${esc(it.name)}, 15 seconds more">+15</button><button class="btn ghost sm" data-s="sides" aria-pressed="${!!it.sides}">${it.sides ? 'Each side' : 'Once'}</button><button class="icon" data-s="del" aria-label="Remove ${esc(it.name)}">${A.icon('close')}</button></div></div>`
      : `<button class="tick" data-s="done" aria-pressed="${it.done}" aria-label="${esc(it.name)} done">${A.icon('check')}</button><div class="info"><b>${esc(it.name)}</b><span class="hint">${fmtSec(it.sec)}${it.sides ? ' each side' : ''}</span></div><button class="icon" data-s="go" aria-label="Start ${esc(it.name)}">${A.icon('play')}</button>`}</div>`;
    v.innerHTML = `${A.trainNav()}
      <select id="sRoutine" aria-label="Routine">${routineNames().map(n => `<option ${n === sd.routine ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
      ${sd.items.length ? `<div class="gap">${A.heroCard({ left: left.length ? 'Time left' : 'All done', right: `${done} of ${sd.items.length} done`, fig: left.length ? Math.max(1, Math.round(C.stretchSeconds(left) / 60)) : done, unit: left.length ? 'min' : 'stretches', body: `<div class="segs" aria-hidden="true">${sd.items.map((it, i) => `<i class="${it.done ? 'd' : i === active ? 'c' : ''}"></i>`).join('')}</div>
        ${left.length ? `<button class="btn ${done ? 'ghost ' : ''}wide" data-a="runall">${done ? 'Continue' : 'Start'}</button>` : ''}${done ? `<button class="btn wide" data-a="finish">Finish and log</button>` : '<p class="hint" style="margin-top:12px">Holds run hands-free with a beep between each.</p>'}` })}</div>` : ''}
      <div class="list gap">${sd.items.map(item).join('') || '<p class="empty">This routine is empty. Add a stretch to begin.</p>'}</div>
      ${editing || !sd.items.length ? `<div class="row gap"><input id="sNew" list="stretchNames" placeholder="Stretch name" aria-label="Stretch name" class="grow"><button class="btn ghost" data-a="add">Add</button></div>
        <datalist id="stretchNames">${(A.lib() || []).filter(x => x.c === 'stretching').map(x => `<option value="${esc(x.n)}">`).join('')}</datalist>
        <button class="btn ghost wide" data-a="lib">Browse all stretches</button>
        <label for="sNewR">New routine</label><div class="row"><input id="sNewR" placeholder="Routine name" class="grow"><button class="btn ghost" data-a="newr">Create</button></div>
        ${changed ? '<button class="link" data-a="reset">Reset this routine to the original</button>' : ''}` : ''}
      ${sd.items.length ? `<button class="${editing ? 'btn wide' : 'link'}" data-a="edit">${editing ? 'Done editing' : 'Edit routine'}</button>` : ''}`;
  }
  function run(i, side = 1, chain = true) {
    const it = sd.items[i]; if (!it) { active = -1; A.stopTimer(); render(); return; }
    active = i; render();
    A.startTimer(it.sec, it.name + (it.sides ? (side === 1 ? ', left' : ', right') : ''), () => {
      if (it.sides && side === 1) { run(i, 2, chain); return; }
      it.done = true; saveD();
      const next = chain ? sd.items.findIndex((x, k) => k > i && !x.done) : -1;
      if (next < 0) { active = -1; render(); setTimeout(A.stopTimer, 1500); A.toast('Done. Tap Finish to log it.'); } else run(next, 1, chain);
    });
  }
  const v = $('v-stretch');
  v.addEventListener('change', e => { if (e.target.id === 'sRoutine') { sd = newDraft(e.target.value); active = -1; A.stopTimer(); A.ls.set('sdraft', sd); render(); } });
  v.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'runall') { const i = sd.items.findIndex(x => !x.done); if (i >= 0) run(i); return; }
    if (a === 'edit') { editing = !editing; render(); return; }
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
  A.onTimerStop = () => { if (active >= 0) { active = -1; if (A.view() === 'stretch') render(); } };
  A.register('stretch', { render, tab: 'train', head: () => ({ title: 'Train' }) });
  A.onLib.push(() => { if (A.view() === 'stretch') render(); });
})();
