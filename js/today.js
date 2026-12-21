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

  const describe = s => s.kind === 'lift' ? [s.name || s.tpl || 'Workout', (s.exercises || []).length + ' exercises' + (s.mins ? ', ' + s.mins + ' min' : '')]
    : s.kind === 'cardio' ? [s.type, A.fmtDur(s.sec || s.min * 60) + (s.km ? ', ' + A.distText(s.type, s.km) : '')] : [s.routine, s.min + ' min stretching'];

  /* ---------- the one next thing ---------- */
  function hero(todays) {
    const draft = A.liftDraft(), nxt = K.nextWorkout(D.sessions), lifted = todays.some(s => s.kind === 'lift');
    const others = `<div class="three">${draft || !nxt ? '' : '<button class="btn ghost sm" data-goto="lift">Other lift</button>'}<button class="btn ghost sm" data-goto="cardio">Cardio</button><button class="btn ghost sm" data-goto="stretch">Stretch</button></div>`;
    const block = (over, name, sub, btn) => `<div class="next"><span class="hint">${esc(over)}</span><strong>${esc(name)}</strong>${sub ? `<p class="hint">${esc(sub)}</p>` : ''}${btn}${others}</div>`;
    if (draft) return block('In progress', draft.name || 'Workout', `${draft.done} of ${draft.total} sets done`, '<button class="btn wide" data-goto="lift">Resume workout</button>');
    if (lifted) return block('Done today', todays.filter(s => s.kind === 'lift').map(s => s.name || s.tpl || 'Workout').join(', '), nxt ? 'Up next: ' + nxt.name : '', '<div style="height:16px"></div>');
    if (!nxt) return block('Ready when you are', D.sessions.length ? 'Pick a workout' : 'Log your first workout', 'Start empty or use a routine.', '<button class="btn wide" data-goto="lift">Choose a workout</button>');
    const names = A.listFor(nxt.name).map(e => e.name), more = names.length - 3;
    return block(nxt.days === 0 ? 'Up next' : `Up next, last done ${nxt.days === 1 ? 'yesterday' : nxt.days + ' days ago'}`, nxt.name, names.slice(0, 3).join(', ') + (more > 0 ? ` and ${more} more` : ''), `<button class="btn wide" data-start="${esc(nxt.name)}">Start workout</button>`);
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
      const sug = m => lib ? K.alternatives(lib, { name: '_', m: [m], s: [], k: 'compound' }, { hotel: S.hotel, dumbbells: S.hotelDumbbells, n: 2 }).map(x => x.n) : [];
      note('Low this week: ' + low.join(', '), `${low.map(m => `${cap(m)} ${Math.round((vol[m] || 0) * 2) / 2}`).join(', ')} sets so far. Aim for 10 to 20 each.`, `<div class="chips">${[...new Set(low.flatMap(sug))].slice(0, 3).map(n => `<button data-addex="${esc(n)}">Add ${esc(n)}</button>`).join('')}</div>`);
    }
    if (dl.stalled.length && !dl.suggest) note('Stalled: ' + dl.stalled.slice(0, 3).join(', '), 'No progress in 3 sessions. Open the exercise in a workout to swap it.');
    return out;
  }

  function render() {
    const v = $('v-today'), t = A.todayStr(), ws = C.weekStart(A.today()), we = C.addDays(ws, 6), lib = A.lib();
    const wk = D.sessions.filter(s => s.date >= C.ymd(ws) && s.date <= C.ymd(we)), todays = D.sessions.filter(s => s.date === t);
    const cardioMin = Math.round(wk.filter(s => s.kind === 'cardio').reduce((a, s) => a + K.cardioMin(s), 0)), lifts = wk.filter(s => s.kind === 'lift').length;
    const days = [...Array(7)].map((_, i) => { const d = C.addDays(ws, i), y = C.ymd(d), on = wk.some(s => s.date === y); return `<span class="${on ? 'on' : ''} ${y === t ? 'now' : ''}" role="img" aria-label="${d.toLocaleDateString(undefined, { weekday: 'long' })}${on ? ', trained' : ''}">${d.toLocaleDateString(undefined, { weekday: 'narrow' })}<i></i></span>`; }).join('');

    const avg = C.avg7(D.body, A.today()), wToday = D.body.find(b => b.date === t && b.w);
    const food = D.food.filter(f => f.date === t), kcal = Math.round(food.reduce((a, f) => a + (+f.kcal || 0), 0)), prot = Math.round(food.reduce((a, f) => a + (+f.p || 0), 0));
    const ck = checkin(), sore = Object.keys(ck.sore || {}).length;
    const ckText = [ck.sleepH ? ck.sleepH + ' h sleep' : '', ck.sleepQ ? 'quality ' + ck.sleepQ : '', ck.energy ? 'energy ' + ck.energy : '', sore ? sore + ' sore' : ''].filter(Boolean).join(', ');
    const row = (a, title, sub, act) => `<button class="li" data-a="${a}"><span><b>${title}</b><span class="hint">${esc(sub)}</span></span><span class="act">${act}</span></button>`;
    const nData = D.sessions.length + D.body.length + D.food.length, sinceBackup = S.lastBackup ? A.daysBetween(S.lastBackup, t) : null;
    const plan = S.usePlan ? `<h2>Plan for today</h2><div class="list">${C.dayStatus(D.sessions, A.today()).items.map(it => `<div class="li"><span><b>${esc(it.kind === 'lift' ? it.tpl : it.label)}</b><span class="hint">${it.optional ? 'Optional' : cap(it.kind)}</span></span><span class="${it.done ? 'good' : 'hint'}">${it.done ? 'Done' : 'To do'}</span></div>`).join('')}</div>` : '';
    const n = notes(todays, ws, we, lib);

    v.innerHTML = `
      <div class="week">${days}</div>
      <p class="hint">${lifts} workout${lifts === 1 ? '' : 's'}, ${cardioMin} of ${esc(S.cardioGoal)} cardio min this week</p>
      ${hero(todays)}
      <div class="list">
        ${row('weigh', 'Weight', wToday ? `${A.BW(wToday.w)} ${A.U()} today, ${A.BW(avg)} average` : avg ? `${A.BW(avg)} ${A.U()} average` : 'Not logged yet', wToday ? 'Change' : 'Weigh in')}
        ${row('food', 'Food', `${kcal.toLocaleString()} of ${A.kcalGoal(t).toLocaleString()} kcal, ${prot} of ${S.proteinGoal} g protein`, 'Add')}
        ${row('checkin', 'Check-in', ckText || 'Sleep, energy and soreness', ckText ? 'Change' : 'Start')}
        ${nData > 5 && (sinceBackup === null || sinceBackup >= 7) ? row('backup', 'Backup', sinceBackup === null ? 'Not backed up yet' : `Last one ${sinceBackup} days ago`, 'Back up') : ''}
      </div>
      ${plan}
      ${n.length ? `<h2>Coach</h2>${n[0]}${n.length > 1 ? `<details class="more" style="margin-top:0;border-top:0"><summary>${n.length - 1} more</summary>${n.slice(1).join('')}</details>` : ''}` : ''}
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
    if (a === 'deload') { A.startDeload(); return; }
    if (a === 'backup') { await A.backup(); render(); }
  });
  const status = () => [A.isTravel(A.todayStr()) && 'Travel day', A.inDeload() && 'Deload week', S.hotel && 'Hotel mode'].filter(Boolean).join(', ');
  A.register('today', { render, head: () => ({ title: A.today().toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' }), sub: status() }) });
})();
