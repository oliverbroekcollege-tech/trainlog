/* Settings, behind the gear: units, goals, travel days, reminders, Apple Health, backup. */
(function () {
  'use strict';
  const A = App, { C, K, $, esc, D, S } = A;
  let seg = A.ls.get('moreSeg', 'settings');
  if (!['settings', 'reminders', 'data'].includes(seg)) seg = 'settings';
  const REMINDERS = [
    ['weigh', 'Weigh in', '07:05', 'daily', 'Step on the scale before food. Open Trainlog → Today.'],
    ['checkin', 'Morning check-in', '07:10', 'daily', 'Sleep, energy and soreness in Trainlog → Today.'],
    ['workout', 'Workout time', '07:30', 'MO,TU,WE,TH,FR,SA', 'Open Trainlog and start your workout. Never miss twice.'],
    ['protein', 'Protein check', '15:00', 'daily', 'Halfway through the day: are you at about half your protein?'],
    ['food', 'Log food', '20:30', 'daily', 'Log today\'s food in Trainlog → Today.'],
    ['stretch', 'Stretch', '21:30', 'daily', '10 minutes of mobility. Trainlog → Train → Stretch.'],
    ['cardio', 'Cardio check', '17:00', 'FR', 'How many cardio minutes this week? Plan the weekend sessions.'],
    ['photo', 'Progress photo', '07:15', 'SU', 'Weekly progress photo, same spot and light.'],
    ['measure', 'Measurements', '07:20', 'SU', 'Waist and neck in Trainlog → Body → Tape.'],
    ['review', 'Weekly review', '18:00', 'SU', 'Open Trainlog → Progress and plan next week.'],
    ['backup', 'Back up Trainlog', '18:10', 'SU', 'Trainlog → Settings → Backup → Download backup, save to iCloud Drive.']
  ];
  const rem = () => S.reminders || Object.fromEntries(REMINDERS.map(([id, , t]) => [id, { on: true, t }]));

  function render() {
    const v = $('v-more');
    v.innerHTML = A.seg('moreseg', [['settings', 'General'], ['reminders', 'Reminders'], ['data', 'Backup']], seg) + '<div id="moreIn"></div>';
    ({ settings, reminders, data })[seg]();
  }
  const box = () => $('moreIn');

  /* ---------- settings ---------- */
  const num = (id, label, val, step = 1) => `<div><label for="${id}">${label}</label><input id="${id}" data-set type="number" inputmode="decimal" step="${step}" value="${esc(val ?? '')}"></div>`;
  function settings() {
    const z = K.hrZones(+S.age || 20, +S.maxHr || null, +S.restHr || null);
    const check = (k, l) => `<label class="check"><input type="checkbox" data-chk="${k}" ${S[k] ? 'checked' : ''}><span>${l}</span></label>`;
    box().innerHTML = `
      <div class="list"><div class="li"><span>Weight</span>${A.seg('unit', [['lb', 'lb'], ['kg', 'kg']], S.unit, 'fit')}</div>
      <div class="li"><span>Distance</span>${A.seg('dist', [['km', 'km'], ['mi', 'miles']], S.dist, 'fit')}</div></div>
      <h2>Goals</h2>
      <div class="grid2">${num('sGoalW', 'Goal weight (' + A.U() + ')', S.goalW ? A.W(S.goalW) : '', 0.5)}<div><label for="sGoalDate">Goal date</label><input id="sGoalDate" type="date" value="${esc(S.goalDate || '')}"></div>
        ${num('sGoalBf', 'Goal body fat %', S.goalBf, 0.5)}${num('sCardio', 'Cardio min per week', S.cardioGoal, 10)}
        ${num('sKT', 'Calories, training day', S.kcalTrain, 50)}${num('sKR', 'Calories, rest day', S.kcalRest, 50)}${num('sProt', 'Protein per day (g)', S.proteinGoal, 5)}</div>
      <h2>Training</h2>
      <div class="grid2"><div><label for="sRest">Rest timer</label><select id="sRest">${[['auto', 'Auto'], ['60', '1:00'], ['90', '1:30'], ['120', '2:00'], ['180', '3:00'], ['0', 'Off']].map(([v, l]) => `<option value="${v}" ${String(S.rest) === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>${num('sDays', 'Training days per week', S.trainDays)}</div>
      <p class="hint" style="margin:8px 0">Auto rests 2:30 after compound lifts and 1:30 after isolation.</p>
      ${check('usePlan', 'Show my fixed weekly plan on Today')}${check('hotel', 'Hotel mode: suggest swaps that need no gym')}${check('hotelDumbbells', 'The hotel gym has dumbbells')}
      <label for="avoidNew">Exercises to avoid</label><p class="hint">Swaps, suggestions and routines skip these and their variations. "Deadlift" also covers sumo, trap bar and stiff-leg.</p>
      ${(S.avoid || []).length ? `<div class="list gap">${S.avoid.map(a => `<div class="li"><span>${esc(a)}</span><button class="icon" data-unavoid="${esc(a)}" aria-label="Stop avoiding ${esc(a)}">${A.icon('close')}</button></div>`).join('')}</div>` : ''}
      <div class="row" style="margin:6px 0 10px"><input id="avoidNew" list="avoidNames" placeholder="Add an exercise" style="flex:1"><button class="btn ghost" data-a="avoid">Add</button></div>
      <datalist id="avoidNames">${(A.lib() || []).filter(x => x.c !== 'stretching').map(x => `<option value="${esc(x.n)}">`).join('')}</datalist>
      ${A.inDeload() ? `<div class="li"><span>Deload week until ${esc(A.fmtDate(S.deloadUntil))}</span><button class="btn ghost sm" data-a="enddeload">End it</button></div>` : '<button class="btn ghost wide" data-a="deload">Start a deload week</button>'}
      <h2>You</h2>
      <div class="grid2">${num('sAge', 'Age', S.age)}${num('sHeight', 'Height (in)', S.heightIn, 0.5)}${num('sMaxHr', 'Max heart rate, if measured', S.maxHr)}${num('sRestHr', 'Resting heart rate', S.restHr)}</div>
      <p class="hint" style="margin-top:8px">Your zone 2 is ${z[1].lo}–${z[1].hi} bpm.${S.maxHr ? '' : ' Max is estimated from your age.'}</p>
      <h2>Travel days</h2><p class="hint">These days don't count as missed.</p>
      <div class="grid2"><div><label for="tFrom">From</label><input id="tFrom" type="date"></div><div><label for="tTo">To</label><input id="tTo" type="date"></div></div><label for="tPlace">Where</label><input id="tPlace">
      <button class="btn ghost wide" data-a="addtravel">Add travel</button>
      ${D.travel.length ? `<div class="list gap">${D.travel.map(t => `<div class="li"><span><b>${esc(t.place || 'Travel')}</b><span class="hint">${esc(A.fmtDate(t.from))} to ${esc(A.fmtDate(t.to))}</span></span><button class="icon" data-deltravel="${esc(t.id)}" aria-label="Remove ${esc(t.place || 'travel')}">${A.icon('close')}</button></div>`).join('')}</div>` : ''}
      <p class="hint" style="margin-top:32px">Your data never leaves this phone. <a href="https://github.com/oliverbroekcollege-tech/trainlog/blob/main/docs/research.md" target="_blank" rel="noopener" style="color:inherit">Coach rules and sources</a>. Exercises come from free-exercise-db, public domain.</p>`;
  }
  const SET_MAP = { sGoalW: ['goalW', v => A.fromU(v)], sGoalBf: ['goalBf'], sCardio: ['cardioGoal'], sKT: ['kcalTrain'], sKR: ['kcalRest'], sProt: ['proteinGoal'], sAge: ['age'], sHeight: ['heightIn'], sMaxHr: ['maxHr'], sRestHr: ['restHr'], sDays: ['trainDays'], sSteps: ['stepGoal'] };

  /* ---------- reminders ---------- */
  function reminders() {
    const r = rem();
    box().innerHTML = `<p class="hint" style="margin-bottom:12px">These go into your Calendar as repeating events with alerts. Pick some, tap Add to Calendar, then choose Add All.</p>
      <div class="list">${REMINDERS.map(([id, name, , days, desc]) => `<div class="li"><label class="check"><input type="checkbox" data-rem="${id}" ${r[id] && r[id].on ? 'checked' : ''}><span><b>${esc(name)}</b><span class="hint">${days === 'daily' ? 'Every day' : days.split(',').map(d => ({ MO: 'Mon', TU: 'Tue', WE: 'Wed', TH: 'Thu', FR: 'Fri', SA: 'Sat', SU: 'Sun' })[d]).join(', ')}</span></span></label><input type="time" data-remt="${id}" value="${esc((r[id] && r[id].t) || '07:00')}" style="width:120px;flex:none" aria-label="${esc(name)} time"></div>`).join('')}</div>
      <button class="btn wide" data-a="ics">Add to Calendar</button>
      <details class="more"><summary>Changing them later</summary><p class="hint">Delete the Trainlog events in Calendar and add a fresh set. For real notifications, open the Shortcuts app and go to Automation, Time of Day, Open App, Trainlog.</p></details>
      <h2>Apple Health</h2>
      <label class="check"><input type="checkbox" data-chk="healthAuto" ${S.healthAuto ? 'checked' : ''}><span>Send weigh-ins and workouts automatically</span></label>
      <details class="more"><summary>Set up the Shortcut first</summary><ol class="hint"><li>Open Shortcuts, tap +, and name it <b>${esc(S.healthName)}</b>.</li><li>Add <b>Get Dictionary from Input</b> (input: Shortcut Input).</li><li>Add <b>If</b> Dictionary → <i>type</i> is <i>weight</i>, then <b>Log Health Sample</b>: Weight, value = Dictionary → <i>lb</i>, unit lb.</li><li>Otherwise, add <b>Log Workout</b>: type from Dictionary → <i>kind</i>, duration = <i>minutes</i> min, and distance = <i>km</i> km. Put 0 if empty, or Shortcuts errors.</li><li>Allow Shortcuts to write Weight and Workouts in Health when asked.</li></ol></details>
      <button class="btn ghost wide" data-a="healthtest">Test with your latest weight</button>
      <h2 style="margin-top:20px">Steps and calories burned into Trainlog</h2>
      <p class="hint">iPhone doesn't let web apps read Health directly, so a Shortcut copies today's numbers and Trainlog pastes them in with one tap.</p>
      <details class="more"><summary>Build the Trainlog Daily Shortcut (5 minutes, once)</summary><ol class="hint">
        <li>Shortcuts app, tap +, name it <b>Trainlog Daily</b>.</li>
        <li>Add <b>Find Health Samples</b>: Type <i>Steps</i>, Start Date <i>is today</i>. Add <b>Calculate Statistics</b>: <i>Sum</i> of Health Samples.</li>
        <li>Again for <b>Active Energy</b> (Find Health Samples, is today, then Calculate Statistics Sum).</li>
        <li>Again for <b>Resting Energy</b>.</li>
        <li>Add <b>Text</b> and type <code>TRAINLOG-HEALTH date=</code>, insert <i>Current Date</i> (tap it, Custom format <code>yyyy-MM-dd</code>), then <code> steps=</code> + the first Statistics, <code> active=</code> + the second, <code> resting=</code> + the third.</li>
        <li>Add <b>Copy to Clipboard</b> (the Text). Run it once and tap <i>Allow</i> for Health.</li>
        <li>Optional last step: <b>Open URLs</b> <code>webapp://oliverbroekcollege-tech.github.io/trainlog/</code> so it jumps back here. If that opens Safari instead, delete the step.</li>
      </ol></details>
      <details class="more"><summary>Make it run by itself every evening</summary><ol class="hint">
        <li>Shortcuts, Automation tab, +, <b>Time of Day</b>, 9:00 PM, Daily.</li>
        <li>Pick <b>Run Immediately</b> and turn off Notify When Run, then choose <b>Trainlog Daily</b>.</li>
        <li>Add a calendar reminder above, or just open Trainlog and tap <b>Pull</b> on Today. It reads the clipboard in one tap.</li>
        <li>Tip: put the Shortcut on your Home Screen or Action button for a two-tap sync any time.</li>
      </ol></details>
      <div class="grid2">${num('sSteps', 'Daily step goal', S.stepGoal || 10000, 500)}</div>
      <button class="btn ghost wide" data-a="pullhealth" style="margin-top:8px">Pull from Health now</button>`;
  }
  function ics() {
    const r = rem(), pad = n => String(n).padStart(2, '0'), d = new Date();
    const stamp = d.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    const day = C.ymd(d).replace(/-/g, ''), url = location.href.split('#')[0];
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Trainlog//Reminders//EN', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Trainlog'];
    REMINDERS.forEach(([id, name, , days, desc]) => {
      if (!r[id] || !r[id].on) return;
      const [h, m] = (r[id].t || '07:00').split(':');
      lines.push('BEGIN:VEVENT', `UID:trainlog-${id}-${stamp}@trainlog`, `DTSTAMP:${stamp}`, `DTSTART:${day}T${pad(h)}${pad(m)}00`, 'DURATION:PT10M',
        days === 'daily' ? 'RRULE:FREQ=DAILY' : `RRULE:FREQ=WEEKLY;BYDAY=${days}`, `SUMMARY:${name}`, `DESCRIPTION:${desc.replace(/[,;]/g, m2 => '\\' + m2)}`, `URL:${url}`,
        'BEGIN:VALARM', 'TRIGGER:PT0M', 'ACTION:DISPLAY', `DESCRIPTION:${name}`, 'END:VALARM', 'END:VEVENT');
    });
    lines.push('END:VCALENDAR');
    return lines.join('\r\n');
  }
  A.sendToHealth = payload => { location.href = 'shortcuts://run-shortcut?name=' + encodeURIComponent(S.healthName) + '&input=text&text=' + encodeURIComponent(JSON.stringify({ km: 0, ...payload })); };

  /* ---------- backup ---------- */
  function data() {
    const n = D.sessions.length + D.body.length + D.food.length + D.dexa.length + D.checkins.length;
    box().innerHTML = `<p>${n.toLocaleString()} entries and ${D.photos.length} photos on this phone.</p>
      <p class="hint" style="margin-top:4px">${S.lastBackup ? 'Last backup ' + esc(A.fmtDate(S.lastBackup)) + '.' : n ? '<span class="warn">Not backed up yet.</span>' : ''} Nothing is stored anywhere else, so save one to iCloud Drive each week.</p>
      <button class="btn wide" data-a="backup" style="margin-top:20px">Download backup</button>
      <label class="check"><input type="checkbox" id="withPhotos"><span>Include progress photos</span></label>
      <h2>Move data</h2>
      <label class="btn ghost wide filebtn">Import backup or CSV<input type="file" id="importFile" accept=".json,.csv,text/csv,application/json" style="position:absolute;opacity:0;width:1px;min-height:0;height:1px"></label>
      <button class="btn ghost wide" data-a="csv">Download CSV</button>
      <p class="hint" style="margin-top:12px">Importing the same file twice won't create duplicates.</p>
      <p class="hint" style="margin-top:12px">${A.hasIdb() ? (A.persisted ? 'Storage is marked permanent on this device.' : 'Add Trainlog to your Home Screen so iOS keeps the data.') : 'This browser has only basic storage, so photos are off.'}</p>`;
    $('importFile').addEventListener('change', importFile);
  }
  const blobToData = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(b); });
  async function backup(withPhotos) {
    const photos = withPhotos ? await Promise.all(D.photos.map(async p => ({ id: p.id, date: p.date, ts: p.ts, pose: p.pose, data: p.blob ? await blobToData(p.blob) : p.data }))) : [];
    const json = JSON.stringify({ app: 'trainlog', version: 3, exported: new Date().toISOString(), settings: S, sessions: D.sessions, body: D.body, food: D.food, checkins: D.checkins, dexa: D.dexa, travel: D.travel, photos }, null, 0);
    if (await A.shareOrDownload('trainlog-backup-' + A.todayStr() + '.json', json, 'application/json')) { S.lastBackup = A.todayStr(); A.saveSettings(); A.toast('Backup ready'); }
  }
  A.backup = () => backup(false);
  async function importFile(e) {
    const f = e.target.files[0]; if (!f) return; e.target.value = '';
    try {
      const text = await f.text(); let data;
      if (/^\s*\{/.test(text)) {
        data = JSON.parse(text);
        if (!Array.isArray(data.sessions)) throw new Error('Not a Trainlog backup');
        if (data.settings) { ['tplOverrides', 'routines', 'stretchRoutines'].forEach(k => S[k] = { ...(data.settings[k] || {}), ...(S[k] || {}) }); A.saveSettings(); }
      } else data = C.fromCsv(text);
      let n = 0;
      for (const k of ['sessions', 'body', 'food', 'checkins', 'dexa', 'travel']) for (const o of (data[k] || [])) if (o && o.id) { await A.save(k, o); n++; }
      for (const p of (data.photos || [])) if (p && p.id && p.data) { const blob = await (await fetch(p.data)).blob(); await A.save('photos', { id: p.id, date: p.date, ts: p.ts, pose: p.pose, blob }); n++; }
      A.toast(`Imported ${n} entries`); render();
    } catch (err) { A.toast('Import failed: ' + (err.message || 'unreadable file')); }
  }

  /* ---------- events ---------- */
  const v = $('v-more');
  v.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.set !== undefined && SET_MAP[t.id]) { const [k, conv] = SET_MAP[t.id]; S[k] = t.value === '' ? null : (conv ? conv(t.value) : +t.value); A.saveSettings(); if (seg === 'settings') settings(); return; }
    if (t.id === 'sGoalDate') { S.goalDate = t.value || null; A.saveSettings(); return; }
    if (t.id === 'sRest') { S.rest = t.value === 'auto' ? 'auto' : +t.value; A.saveSettings(); return; }
    if (t.dataset.chk) { S[t.dataset.chk] = t.checked; A.saveSettings(); A.refresh(); return; }
    if (t.dataset.rem) { const r = rem(); r[t.dataset.rem] = { ...(r[t.dataset.rem] || {}), on: t.checked }; S.reminders = r; A.saveSettings(); return; }
    if (t.dataset.remt) { const r = rem(); r[t.dataset.remt] = { ...(r[t.dataset.remt] || { on: true }), t: t.value }; S.reminders = r; A.saveSettings(); return; }
  });
  v.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    const sg = b.closest('[data-seg]');
    if (sg && sg.dataset.seg === 'moreseg') { seg = b.dataset.sv; A.ls.set('moreSeg', seg); render(); return; }
    if (sg && sg.dataset.seg === 'unit') { A.setUnit(b.dataset.sv); return; }
    if (sg && sg.dataset.seg === 'dist') { S.dist = b.dataset.sv; A.saveSettings(); render(); return; }
    if (b.dataset.unavoid) { S.avoid = (S.avoid || []).filter(a => a !== b.dataset.unavoid); A.saveSettings(); render(); return; }
    if (b.dataset.a === 'avoid') { const n = $('avoidNew').value.trim(); if (!n) return; S.avoid = [...new Set([...(S.avoid || []), n])]; A.saveSettings(); render(); return; }
    if (b.dataset.deltravel) { await A.remove('travel', b.dataset.deltravel); render(); A.refresh(); return; }
    const a = b.dataset.a;
    if (a === 'addtravel') { const from = $('tFrom').value, to = $('tTo').value || from; if (!from) { A.toast('Pick a start date'); return; } await A.save('travel', { id: 't' + Date.now(), from, to: to < from ? from : to, place: $('tPlace').value.trim() }); A.toast('Travel added'); render(); return; }
    if (a === 'deload') { A.startDeload(); return; }
    if (a === 'enddeload') { S.deloadUntil = null; A.saveSettings(); A.refresh(); return; }
    if (a === 'ics') { if (!S.reminders) { S.reminders = rem(); A.saveSettings(); } const t = ics(); if (!t.includes('VEVENT')) { A.toast('Pick at least one reminder'); return; } A.download('trainlog-reminders.ics', t, 'text/calendar'); return; }
    if (a === 'pullhealth') { A.pullHealth(); return; }
    if (a === 'healthtest') { const w = D.body.find(x => x.w); if (!w) { A.toast('Log a weigh-in first'); return; } A.sendToHealth({ type: 'weight', date: w.date, lb: w.w }); return; }
    if (a === 'backup') { await backup($('withPhotos') && $('withPhotos').checked); render(); return; }
    if (a === 'csv') { A.shareOrDownload('trainlog-' + A.todayStr() + '.csv', C.toCsv(D.sessions, D.body), 'text/csv'); }
  });
  A.startDeload = () => { S.deloadUntil = C.ymd(C.addDays(A.today(), 6)); S.lastDeload = A.todayStr(); A.saveSettings(); A.toast('Deload week on until ' + A.fmtDate(S.deloadUntil)); A.refresh(); };
  A.register('more', { render, transient: true, head: () => ({ title: 'Settings', act: 'Done', on: A.goBack }) });
})();
