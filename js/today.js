/* Today tab: check-in, coach suggestions, nudges and what you've logged. */
(function () {
  'use strict';
  const A = App, { C, K, $, esc, cap, D, S } = A;
  const SORE = ['chest', 'shoulders', 'lats', 'middle back', 'lower back', 'traps', 'biceps', 'triceps', 'forearms', 'abdominals', 'glutes', 'quadriceps', 'hamstrings', 'adductors', 'calves'];

  const checkin = () => D.checkins.find(c => c.date === A.todayStr()) || { id: A.todayStr(), date: A.todayStr(), sore: {} };
  async function saveCheckin(c) { c.ts = Date.now(); await A.save('checkins', c); }

  /** Consecutive non-travel days with nothing logged, counting back from yesterday (never miss twice). */
  function missed() {
    const days = new Set(D.sessions.map(s => s.date)); if (!days.size) return 0;
    const first = [...days].sort()[0]; let n = 0;
    for (let i = 1; i <= 14; i++) { const d = C.ymd(C.addDays(A.today(), -i)); if (d < first) break; if (A.isTravel(d)) continue; if (days.has(d)) break; n++; }
    return n;
  }

  function render() {
    const v = $('v-today'), t = A.todayStr(), ws = C.weekStart(A.today()), we = C.addDays(ws, 6), lib = A.lib();
    const wk = D.sessions.filter(s => s.date >= C.ymd(ws) && s.date <= C.ymd(we));
    const cardioMin = Math.round(wk.filter(s => s.kind === 'cardio').reduce((a, s) => a + K.cardioMin(s), 0));
    const avg = C.avg7(D.body, A.today());
    const todays = D.sessions.filter(s => s.date === t);
    const ck = checkin();
    const nudges = [];
    const trained = todays.length > 0, miss = missed(), travel = A.isTravel(t);
    if (travel) nudges.push(`<p><b>Travel day.</b> <span class="hint">It won't count as a miss. A 15-minute hotel circuit or a walk still helps.</span></p>`);
    else if (miss >= 2 && !trained) nudges.push(`<p class="warn">${miss} days in a row with nothing logged.</p><p class="hint">Do the minimum today: 20 minutes of anything. Just get back on.</p>`);
    else if (miss === 1 && !trained) nudges.push(`<p class="warn">Nothing logged yesterday. Never miss twice.</p><p class="hint">Even a stretch session counts.</p>`);
    if (!D.body.some(b => b.date === t && b.w) && new Date().getHours() < 14) nudges.push(`<div class="row between"><span>Morning weigh-in</span><button class="btn ghost sm" data-goto="body" data-opt="weight">Weigh in</button></div>`);
    if (!D.food.some(f => f.date === t) && new Date().getHours() >= 12) nudges.push(`<div class="row between"><span>No food logged today</span><button class="btn ghost sm" data-goto="body" data-opt="food">Log food</button></div>`);
    const nData = D.sessions.length + D.body.length + D.food.length;
    if (nData > 5 && (!S.lastBackup || A.daysBetween(S.lastBackup, t) >= 7)) nudges.push(`<div class="row between"><span>${S.lastBackup ? 'Last backup ' + A.daysBetween(S.lastBackup, t) + ' days ago' : 'Not backed up yet'}</span><button class="btn ghost sm" data-a="backup">Back up now</button></div>`);

    // Coach
    const coach = [];
    const nxt = K.nextWorkout(D.sessions);
    if (nxt && !todays.some(s => s.kind === 'lift')) coach.push(`<div class="row between"><span>Up next: <b>${esc(nxt.name)}</b> <span class="hint">(${nxt.days}d ago)</span></span><button class="btn ghost sm" data-start="${esc(nxt.name)}">Start</button></div>`);
    const dl = K.deloadAdvice(D.sessions, D.checkins, S, A.today(), lib);
    if (dl.suggest && !A.inDeload()) coach.push(`<p><b>Deload suggested:</b> <span class="hint">${esc(dl.reasons.join('; '))}.</span></p><button class="btn ghost sm" data-a="deload">Start deload week</button>`);
    else if (dl.stalled.length) coach.push(`<p class="hint">Stalled: ${dl.stalled.slice(0, 3).map(esc).join(', ')}. Open the exercise for swap ideas.</p>`);
    const vol = K.muscleVolume(D.sessions, ws, we, lib), dayN = (A.today().getDay() + 6) % 7;
    const low = K.MAJOR.filter(m => (vol[m] || 0) < (dayN >= 3 ? 10 : 4)).sort((a, b) => (vol[a] || 0) - (vol[b] || 0)).slice(0, 3);
    if (D.sessions.some(s => s.kind === 'lift') && low.length && dayN >= 2) {
      const sug = m => lib ? K.alternatives(lib, { name: '_', m: [m], s: [], k: 'compound' }, { hotel: S.hotel, dumbbells: S.hotelDumbbells, n: 2 }).map(x => x.n) : [];
      coach.push(`<p><b>Light this week:</b> ${low.map(m => `${esc(cap(m))} ${Math.round((vol[m] || 0) * 2) / 2} sets`).join(', ')}</p><p class="hint">10–20 sets per muscle a week is the productive range.</p><div class="chips" style="margin-top:4px">${low.flatMap(sug).slice(0, 4).map(n => `<button data-addex="${esc(n)}">+ ${esc(n)}</button>`).join('')}</div>`);
    }

    // Plan (optional)
    let plan = '';
    if (S.usePlan) {
      const st = C.dayStatus(D.sessions, A.today());
      plan = `<h2>Plan for today</h2>${st.items.map(it => `<div class="plan ${it.done ? 'done' : ''}"><span class="dot">${it.done ? '✓' : ''}</span><div><b>${esc(it.kind === 'lift' ? it.tpl : it.label)}</b><span class="hint">${it.optional ? 'optional' : it.kind}</span></div></div>`).join('')}`;
    }

    // Weekly review on Sunday/Monday
    const dow = A.today().getDay();
    let review = '';
    if ((dow === 0 || dow === 1) && D.sessions.length) {
      const w0 = dow === 0 ? ws : C.addDays(ws, -7), r = K.weekSummary(D, w0, lib);
      review = `<div class="card"><p><b>Weekly review (${esc(r.from.slice(5))} – ${esc(r.to.slice(5))})</b></p><p class="hint">${r.lifts} workouts · ${r.sets} sets · ${r.prs} PR${r.prs === 1 ? '' : 's'} · ${(r.cardioMin / 60).toFixed(1)} h cardio${r.wNow && r.wPrev ? ` · weight ${r.wNow - r.wPrev > 0 ? '+' : ''}${A.W(r.wNow - r.wPrev)} ${A.U()}` : ''}${r.prot ? ` · ${Math.round(r.prot)} g protein/day` : ''}</p><button class="btn ghost sm" data-goto="stats" style="margin-top:6px">Full review</button></div>`;
    }

    v.innerHTML = `
      <div class="stats"><div class="stat"><b>${avg ? A.W(avg) : '–'}</b><span>7-day avg ${A.U()}</span></div><div class="stat"><b>${cardioMin}</b><span>cardio min / ${S.cardioGoal}</span></div><div class="stat"><b>${wk.filter(s => s.kind === 'lift').length}</b><span>workouts this week</span></div></div>
      ${nudges.length ? `<div class="card">${nudges.join('<div class="sp"></div>')}</div>` : ''}
      <div class="quick">
        <button data-qa="lift"><b>🏋️</b>${A.liftDraft() && A.liftDraft().active ? 'Resume workout' : 'Start workout'}</button>
        <button data-goto="cardio"><b>🏃</b>Log cardio</button><button data-goto="stretch"><b>🧘</b>Stretch</button>
        <button data-goto="body" data-opt="weight"><b>⚖️</b>Weigh in</button><button data-goto="body" data-opt="food"><b>🍗</b>Food</button><button data-goto="body" data-opt="photos"><b>📸</b>Photo</button>
      </div>
      ${coach.length ? `<h2>Coach</h2><div class="card">${coach.join('<div class="sp"></div>')}</div>` : ''}
      ${review}
      ${plan}
      <h2>Check-in</h2>
      <div class="card">
        <div class="grid2"><div><label for="ckSleep">Sleep (hours)</label><input id="ckSleep" type="number" inputmode="decimal" step="0.25" value="${esc(ck.sleepH || '')}"></div><div></div></div>
        <label>Sleep quality</label><div class="score" data-ck="sleepQ">${[1, 2, 3, 4, 5].map(n => `<button data-n="${n}" aria-pressed="${ck.sleepQ === n}">${n}</button>`).join('')}</div>
        <label>Energy</label><div class="score" data-ck="energy">${[1, 2, 3, 4, 5].map(n => `<button data-n="${n}" aria-pressed="${ck.energy === n}">${n}</button>`).join('')}</div>
        <label>Sore? Tap to cycle mild → sore → very</label><div class="muscles">${SORE.map(m => `<button data-sore="${esc(m)}" data-lv="${(ck.sore || {})[m] || 0}">${esc(cap(m))}</button>`).join('')}</div>
        <p class="hint" style="margin-top:6px">Soreness only shows as a tag next to exercises for that muscle. It won't change your workout.</p>
      </div>
      <h2>Logged today</h2>
      <div class="list">${todays.map(s => `<div class="li"><div><b>${esc(s.kind === 'lift' ? (s.name || s.tpl || 'Workout') : s.kind === 'cardio' ? s.type : 'Stretch · ' + s.routine)}</b><span class="hint">${s.kind === 'lift' ? (s.exercises || []).length + ' exercises' + (s.mins ? ' · ' + s.mins + ' min' : '') : s.kind === 'cardio' ? A.fmtDur(s.sec || s.min * 60) + (s.km ? ' · ' + A.distText(s.type, s.km) : '') : s.min + ' min'}</span></div></div>`).join('') || '<p class="hint">Nothing yet today.</p>'}</div>`;
  }

  const v = $('v-today');
  v.addEventListener('change', async e => { if (e.target.id === 'ckSleep') { const c = checkin(); c.sleepH = +e.target.value || null; await saveCheckin(c); } });
  v.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.qa === 'lift') { A.setView('lift'); return; }
    if (b.dataset.start) { A.startWorkout(b.dataset.start, A.routineList(b.dataset.start).length ? A.routineList(b.dataset.start) : (D.sessions.find(s => s.kind === 'lift' && s.tpl === b.dataset.start) || { exercises: [] }).exercises.map(x => ({ name: x.name, sets: x.sets.filter(y => !y.warm).length, lo: x.lo, hi: x.hi, bw: x.bw, eq: x.eq, m: x.m, s: x.s, k: x.k }))); return; }
    if (b.dataset.addex) { A.addExercise(b.dataset.addex); return; }
    const sc = b.closest('[data-ck]');
    if (sc) { const c = checkin(); c[sc.dataset.ck] = c[sc.dataset.ck] === +b.dataset.n ? null : +b.dataset.n; await saveCheckin(c); render(); return; }
    if (b.dataset.sore) { const c = checkin(); c.sore = c.sore || {}; const m = b.dataset.sore; c.sore[m] = ((c.sore[m] || 0) + 1) % 4; if (!c.sore[m]) delete c.sore[m]; await saveCheckin(c); b.dataset.lv = c.sore[m] || 0; return; }
    if (b.dataset.a === 'deload') { S.deloadUntil = C.ymd(C.addDays(A.today(), 6)); S.lastDeload = A.todayStr(); A.saveSettings(); A.toast('Deload week on: half the sets, same weights, 3+ reps left'); A.refresh(); return; }
    if (b.dataset.a === 'backup' && A.backup) { await A.backup(); render(); }
  });
  A.register('today', { render });
})();
