/* Today tab: the next workout, three daily logs and the most important coach note. */
(function () {
  'use strict';
  const A = App, { C, K, $, esc, cap, D, S } = A;
  const SORE = ['chest', 'shoulders', 'lats', 'middle back', 'lower back', 'traps', 'biceps', 'triceps', 'forearms', 'abdominals', 'glutes', 'quadriceps', 'hamstrings', 'adductors', 'calves'];
  const LEVELS = ['not sore', 'mild', 'sore', 'very sore'];

  const checkin = () => D.checkins.find(c => c.date === A.todayStr()) || { id: A.todayStr(), date: A.todayStr(), sore: {} };
  async function saveCheckin(c) { c.ts = Date.now(); await A.save('checkins', c); }

  /** Consecutive non-travel days with nothing logged, counting back from yesterday (never miss twice). */
  function missed() {
    const days = new Set(D.sessions.map(s => s.date)); if (!days.size) return 0;
    const first = [...days].sort()[0]; let n = 0;
    for (let i = 1; i <= 14; i++) { const d = C.ymd(C.addDays(A.today(), -i)); if (d < first) break; if (A.isTravel(d)) continue; if (days.has(d)) break; n++; }
    return n;
  }

  const describe = s => s.kind === 'lift' ? [s.name || s.tpl || 'Workout', (s.exercises || []).length + ((s.exercises || []).length === 1 ? ' exercise' : ' exercises') + (s.mins ? ', ' + s.mins + ' min' : '')]
    : s.kind === 'cardio' ? [s.type, A.fmtDur(s.sec || s.min * 60) + (s.km ? ', ' + A.distText(s.type, s.km) : '')] : [s.routine, s.min + ' min stretching'];

  /** How the weight moved in one workout changed over its last sessions, or null without two to compare. */
  function moved(name) {
    const list = D.sessions.filter(s => s.kind === 'lift' && !s.deload && (s.tpl || s.name) === name).slice(0, 8).reverse()
      .map(s => ({ x: A.fmtDate(s.date), b: (s.exercises || []).reduce((t, e) => t + e.sets.reduce((u, y) => u + (y.warm ? 0 : (y.w || 0) * y.r), 0), 0) })).filter(p => p.b > 0);
    if (list.length < 2) return null;
    const pct = Math.round((list[list.length - 1].b / list[0].b - 1) * 100);
    return { list, pct, text: `${pct > 0 ? '+' : pct < 0 ? '−' : ''}${Math.abs(pct)}%`, since: list[0].x };
  }

  /* ---------- the one next thing ---------- */
  function hero(todays) {
    const draft = A.liftDraft(), nxt = K.nextWorkout(D.sessions), lifted = todays.filter(s => s.kind === 'lift').map(s => s.name || s.tpl || 'Workout');
    const act = (attr, ic, label, on) => `<button class="${on ? 'on' : ''}" ${attr}><i>${A.icon(ic)}</i>${label}</button>`;
    let left, right = '', name, sub, first = act('data-goto="lift"', 'play', 'Lift', true);
    if (draft) { left = 'In progress'; right = `${draft.done} of ${draft.total} sets`; name = draft.name || 'Workout'; sub = ''; first = act('data-goto="lift"', 'play', 'Resume', true); }
    else if (lifted.length) { left = 'Done today'; name = lifted.join(', '); sub = nxt ? 'Up next: ' + nxt.name : ''; }
    else if (!nxt) { left = 'Ready when you are'; name = D.sessions.length ? 'Pick a workout' : 'Log your first workout'; sub = 'Start empty or use a routine.'; }
    else {
      const names = A.listFor(nxt.name).map(e => e.name), more = names.length - 3;
      left = nxt.days === 0 ? 'Up next' : `Up next, last done ${nxt.days === 1 ? 'yesterday' : nxt.days + ' days ago'}`; right = names.length + ' exercises'; name = nxt.name;
      sub = names.slice(0, 3).join(', ') + (more > 0 ? ` and ${more} more` : ''); first = act(`data-start="${esc(nxt.name)}"`, 'play', 'Start', true);
    }
    const m = moved(draft ? draft.name : lifted.length ? lifted[0] : nxt ? nxt.name : '');
    return A.heroCard({ left, right, body: `<strong class="big">${esc(name)}</strong>${sub ? `<p class="hint">${esc(sub)}</p>` : ''}
      ${m ? `<p style="margin-top:8px"><span class="pill">${m.text}</span>weight moved since ${esc(m.since)}</p><div class="chart">${A.lineChart(m.list, { hero: true, bare: true, h: 104, label: 'Weight moved per workout', fmt: x => Math.round(C.toUnit(x, A.U())).toLocaleString() })}</div>` : ''}
      <div class="acts">${first}${act('data-goto="cardio"', 'run', 'Cardio')}${act('data-goto="stretch"', 'stretch', 'Stretch')}${act('data-a="weigh"', 'scale', 'Weigh in')}</div>` });
  }

  /* ---------- coach notes, most important first ---------- */
  function notes(todays, ws, we, lib) {
    const t = A.todayStr(), out = [], miss = missed(), trained = todays.length > 0;
    const note = (title, body, extra = '') => out.push(`<div class="note"><b>${esc(title)}</b><p class="hint">${esc(body)}</p>${extra}</div>`);
    const dl = K.deloadAdvice(D.sessions, D.checkins, S, A.today(), lib);
    if (dl.suggest && !A.inDeload()) note('Time for a deload week', cap(dl.reasons.join('; ')) + '.', '<button class="btn ghost sm" data-a="deload">Start deload week</button>');
    if (A.isTravel(t)) note('Travel day', "It won't count as a miss. A 15-minute hotel circuit or a walk still helps.");
    else if (miss >= 2 && !trained) note(miss + ' days with nothing logged', 'Do 20 minutes of anything today to get back on track.');
    else if (miss === 1 && !trained) note('Nothing logged yesterday', 'Never miss twice. Even a stretch session counts.');
    const dow = A.today().getDay();
    if ((dow === 0 || dow === 1) && D.sessions.length) {
      const r = K.weekSummary(D, dow === 0 ? ws : C.addDays(ws, -7), lib);
      note(dow === 0 ? 'Your week' : 'Last week', `${r.lifts} workout${r.lifts === 1 ? '' : 's'}, ${r.sets} sets, ${r.prs} record${r.prs === 1 ? '' : 's'} and ${(r.cardioMin / 60).toFixed(1)} h of cardio.`, `<button class="btn ghost sm" data-goto="stats" data-opt="${dow === 0 ? 'week' : 'lastweek'}">See the week</button>`);
    }
    const vol = K.muscleVolume(D.sessions, ws, we, lib), dayN = (dow + 6) % 7;
    const low = K.MAJOR.filter(m => (vol[m] || 0) < (dayN >= 3 ? 10 : 4)).sort((a, b) => (vol[a] || 0) - (vol[b] || 0)).slice(0, 3);
    if (D.sessions.some(s => s.kind === 'lift') && low.length && dayN >= 2) {
      const sug = m => lib ? K.alternatives(lib, { name: '_', m: [m], s: [], k: 'compound' }, { hotel: S.hotel, dumbbells: S.hotelDumbbells, n: 2, avoid: S.avoid }).map(x => x.n) : [];
      note('Low this week: ' + low.join(', '), `${low.map(m => `${cap(m)} ${Math.round((vol[m] || 0) * 2) / 2}`).join(', ')} sets so far. Aim for 10 to 20 each.`, `<div class="chips">${[...new Set(low.flatMap(sug))].slice(0, 3).map(n => `<button data-addex="${esc(n)}">Add ${esc(n)}</button>`).join('')}</div>`);
    }
    if (dl.stalled.length && !dl.suggest) note('Stalled: ' + dl.stalled.slice(0, 3).join(', '), 'No progress in 3 sessions. Open the exercise in a workout to swap it.');
    return out;
  }

  function render() {
    const v = $('v-today'), t = A.todayStr(), ws = C.weekStart(A.today()), we = C.addDays(ws, 6), lib = A.lib();
    const wk = D.sessions.filter(s => s.date >= C.ymd(ws) && s.date <= C.ymd(we)), todays = D.sessions.filter(s => s.date === t);
    const cardioMin = Math.round(wk.filter(s => s.kind === 'cardio').reduce((a, s) => a + K.cardioMin(s), 0)), lifts = wk.filter(s => s.kind === 'lift').length;
    const avg = C.avg7(D.body, A.today()), wToday = D.body.find(b => b.date === t && b.w);
    const food = D.food.filter(f => f.date === t), kcal = Math.round(food.reduce((a, f) => a + (+f.kcal || 0), 0)), prot = Math.round(food.reduce((a, f) => a + (+f.p || 0), 0)), bars = A.weekBars(ws);
    const ring = (attr, ic, have, goal, unit, label) => { const left = Math.round(goal - have); return `<button ${attr}>${A.ring(goal ? have / goal : 0, 33, 6, A.icon(ic))}<b>${Math.abs(left).toLocaleString()}${unit} ${left < 0 ? 'over' : 'left'}</b><span class="hint">${label}</span></button>`; };
    const ck = checkin(), sore = Object.keys(ck.sore || {}).length;
    const ckText = [ck.sleepH ? ck.sleepH + ' h sleep' : '', ck.sleepQ ? 'quality ' + ck.sleepQ : '', ck.energy ? 'energy ' + ck.energy : '', sore ? sore + ' sore' : ''].filter(Boolean).join(', ');
    const row = (a, title, sub, act) => `<button class="li" data-a="${a}"><span><b>${title}</b><span class="hint">${esc(sub)}</span></span><span class="act">${act}</span></button>`;
    const nData = D.sessions.length + D.body.length + D.food.length, sinceBackup = S.lastBackup ? A.daysBetween(S.lastBackup, t) : null;
    const plan = S.usePlan ? `<h2>Plan for today</h2><div class="list">${C.dayStatus(D.sessions, A.today()).items.map(it => `<div class="li"><span><b>${esc(it.kind === 'lift' ? it.tpl : it.label)}</b><span class="hint">${it.optional ? 'Optional' : cap(it.kind)}</span></span><span class="${it.done ? 'good' : 'hint'}">${it.done ? 'Done' : 'To do'}</span></div>`).join('')}</div>` : '';
    const n = notes(todays, ws, we, lib);

    v.innerHTML = `
      ${hero(todays)}
      <div class="card rings">${ring('data-a="food"', 'flame', kcal, A.kcalGoal(t), '', 'calories')}${ring('data-a="food"', 'egg', prot, +S.proteinGoal || 0, ' g', 'protein')}${ring('data-goto="cardio"', 'heart', cardioMin, +S.cardioGoal || 270, ' min', 'cardio')}</div>
      <div class="card"><div class="row between"><h2>This week</h2><span class="hint">${lifts} workout${lifts === 1 ? '' : 's'}, ${bars.min} min</span></div>${bars.html}</div>
      <div class="list">
        ${row('weigh', 'Weight', wToday ? `${A.BW(wToday.w)} ${A.U()} today, ${A.BW(avg)} average` : avg ? `${A.BW(avg)} ${A.U()} average` : 'Not logged yet', wToday ? 'Change' : 'Weigh in')}
        ${row('food', 'Food', food.length ? `${kcal.toLocaleString()} kcal, ${prot} g protein` : 'Nothing logged yet', 'Add')}
        ${row('health', 'Steps and calories burned', ck.steps != null || ck.active != null ? [ck.steps != null ? `${ck.steps.toLocaleString()} of ${(+S.stepGoal || 10000).toLocaleString()} steps` : '', ck.active != null ? `${((ck.active || 0) + (ck.resting || 0)).toLocaleString()} kcal burned (${ck.active.toLocaleString()} active)` : ''].filter(Boolean).join(', ') : 'Run the Trainlog Daily Shortcut, then tap Pull', 'Pull')}
        ${row('checkin', 'Check-in', ckText || 'Sleep, energy and soreness', ckText ? 'Change' : 'Start')}
        ${nData > 5 && (sinceBackup === null || sinceBackup >= 7) ? row('backup', 'Backup', sinceBackup === null ? 'Not backed up yet' : `Last one ${sinceBackup} days ago`, 'Back up') : ''}
      </div>
      ${plan}
      ${n.length ? `<h2>Coach</h2><div class="list">${n[0]}</div>${n.length > 1 ? `<details class="more"><summary>${n.length - 1} more</summary>${n.slice(1).join('')}</details>` : ''}` : ''}
      ${todays.length ? `<h2>Logged today</h2><div class="list">${todays.map(s => { const [a, b] = describe(s); return `<div class="li"><span><b>${esc(a)}</b><span class="hint">${esc(b)}</span></span></div>`; }).join('')}</div>` : ''}`;
  }

  /* ---------- check-in sheet: every tap saves ---------- */
  function checkinSheet() {
    const ck = checkin(), five = [1, 2, 3, 4, 5];
    const score = (k, l) => `<label id="l_${k}">${l}, 1 is worst and 5 is best</label><div class="score" role="group" aria-labelledby="l_${k}" data-ck="${k}">${five.map(n => `<button data-n="${n}" aria-pressed="${ck[k] === n}">${n}</button>`).join('')}</div>`;
    A.openSheet('Check-in', `<label for="ckSleep">Hours of sleep</label><input id="ckSleep" type="number" inputmode="decimal" step="0.25" min="0" max="24" value="${esc(ck.sleepH || '')}">
      ${score('sleepQ', 'Sleep quality')}${score('energy', 'Energy')}
      <label>Sore muscles. Tap again for sorer, a fourth tap clears it</label><div class="chips muscles">${SORE.map(m => `<button data-sore="${esc(m)}" data-lv="${(ck.sore || {})[m] || 0}" aria-label="${esc(cap(m) + ', ' + LEVELS[(ck.sore || {})[m] || 0])}">${esc(cap(m))}</button>`).join('')}</div>
      <button class="btn wide" data-close style="margin-top:24px">Done</button>`, async ev => {
      const b = ev.target.closest('button'); if (!b || b.dataset.close !== undefined) return;
      const c = { ...checkin() }, sc = b.closest('[data-ck]');
      if (sc) { const k = sc.dataset.ck; c[k] = c[k] === +b.dataset.n ? null : +b.dataset.n; sc.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', +x.dataset.n === c[k])); }
      if (b.dataset.sore) { const m = b.dataset.sore, lv = ((c.sore || {})[m] || 0) + 1; c.sore = { ...c.sore, [m]: lv % 4 }; if (!c.sore[m]) delete c.sore[m]; b.dataset.lv = lv % 4; b.setAttribute('aria-label', cap(m) + ', ' + LEVELS[lv % 4]); }
      await saveCheckin(c); A.renderView();
    });
    $('ckSleep').onchange = async e => { await saveCheckin({ ...checkin(), sleepH: +e.target.value || null }); A.renderView(); };
  }

  const v = $('v-today');
  v.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.start) { A.startByName(b.dataset.start); return; }
    if (b.dataset.addex) { A.addExercise(b.dataset.addex); return; }
    const a = b.dataset.a;
    if (a === 'weigh') A.weighSheet();
    if (a === 'food') A.foodSheet(A.todayStr());
    if (a === 'checkin') checkinSheet();
    if (a === 'health') A.pullHealth();
    if (a === 'deload') { A.startDeload(); return; }
    if (a === 'backup') { await A.backup(); render(); }
  });
  /* ---------- Apple Health in: steps and calories burned, via the clipboard ---------- */
  async function saveHealth(days) {
    for (const h of days) {
      const c = { ...(D.checkins.find(x => x.date === h.date) || { id: h.date, date: h.date, sore: {} }) };
      ['steps', 'active', 'resting'].forEach(k => { if (h[k] !== null) c[k] = h[k]; });
      c.healthTs = Date.now(); await saveCheckin(c);
    }
    A.toast(days.length === 1 ? `Got ${days[0].steps != null ? days[0].steps.toLocaleString() + ' steps' : 'calories burned'}` : `Got ${days.length} days from Health`);
    A.renderView();
  }
  function pasteSheet() {
    A.openSheet('Pull from Apple Health', `<p class="hint">Run the <b>Trainlog Daily</b> Shortcut, come back, then tap Paste. If iOS shows a small Paste bubble, tap it.</p>
      <button class="btn wide" data-a="clip" style="margin:12px 0">Paste from Shortcut</button>
      <label for="hPaste">Or paste it here by hand</label><textarea id="hPaste" rows="3" placeholder="TRAINLOG-HEALTH date=… steps=… active=… resting=…"></textarea>
      <button class="btn ghost wide" data-a="hsave" style="margin-top:8px">Save</button>
      <details class="more"><summary>Type today's numbers instead</summary><div class="grid2"><div><label for="hSteps">Steps</label><input id="hSteps" type="number" inputmode="numeric"></div><div><label for="hAct">Active kcal</label><input id="hAct" type="number" inputmode="numeric"></div><div><label for="hRest">Resting kcal</label><input id="hRest" type="number" inputmode="numeric"></div></div><button class="btn ghost wide" data-a="hman" style="margin-top:8px">Save today</button></details>
      <p class="hint" style="margin-top:12px">Setup steps are under Settings, Reminders, Apple Health.</p>`, async ev => {
      const b = ev.target.closest('button'); if (!b) return;
      if (b.dataset.a === 'clip') { try { const t = await navigator.clipboard.readText(), d = C.parseHealth(t, A.todayStr()); if (d.length) { A.closeSheet(); await saveHealth(d); } else A.toast('No Trainlog numbers on the clipboard. Run the Shortcut first.'); } catch (e) { A.toast('Paste was blocked. Long-press the box and paste.'); } }
      if (b.dataset.a === 'hsave') { const d = C.parseHealth($('hPaste').value, A.todayStr()); if (d.length) { A.closeSheet(); await saveHealth(d); } else A.toast('That text has no TRAINLOG-HEALTH numbers'); }
      if (b.dataset.a === 'hman') { const n = id => $(id).value === '' ? null : Math.round(+$(id).value); const d = { date: A.todayStr(), steps: n('hSteps'), active: n('hAct'), resting: n('hRest') }; if (d.steps === null && d.active === null && d.resting === null) return; A.closeSheet(); await saveHealth([d]); }
    });
  }
  A.pullHealth = async () => {
    // One tap: read the clipboard straight away; fall back to the sheet if it's empty or blocked.
    try { const d = C.parseHealth(await navigator.clipboard.readText(), A.todayStr()); if (d.length) { await saveHealth(d); return; } } catch (e) { /* ask below */ }
    pasteSheet();
  };
  const status = () => [A.isTravel(A.todayStr()) && 'Travel day', A.inDeload() && 'Deload week', S.hotel && 'Hotel mode'].filter(Boolean).join(', ');
  A.register('today', { render, head: () => ({ title: 'Today', sub: [A.today().toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' }), status()].filter(Boolean).join(', ') }) });
})();
