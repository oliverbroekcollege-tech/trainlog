/* More tab: history, settings, travel days, reminders, Apple Health, backup. */
(function () {
  'use strict';
  const A = App, { C, K, $, esc, D, S } = A;
  let seg = A.ls.get('moreSeg', 'settings');
  const REMINDERS = [
    ['weigh', 'Weigh in', '07:05', 'daily', 'Step on the scale before food. Open Trainlog → Body.'],
    ['checkin', 'Morning check-in', '07:10', 'daily', 'Sleep, energy and soreness in Trainlog → Today.'],
    ['workout', 'Workout time', '07:30', 'MO,TU,WE,TH,FR,SA', 'Open Trainlog and start your workout. Never miss twice.'],
    ['protein', 'Protein check', '15:00', 'daily', 'Halfway through the day: are you at about half your protein?'],
    ['food', 'Log food', '20:30', 'daily', 'Log today\'s food in Trainlog → Body → Food.'],
    ['stretch', 'Stretch', '21:30', 'daily', '10 minutes of mobility. Trainlog → Stretch.'],
    ['cardio', 'Cardio check', '17:00', 'FR', 'How many cardio minutes this week? Plan the weekend sessions.'],
    ['photo', 'Progress photo', '07:15', 'SU', 'Weekly progress photo, same spot and light.'],
    ['measure', 'Measurements', '07:20', 'SU', 'Waist and neck in Trainlog → Body → Measure.'],
    ['review', 'Weekly review', '18:00', 'SU', 'Open Trainlog → Stats → Review and plan next week.'],
    ['backup', 'Back up Trainlog', '18:10', 'SU', 'Trainlog → More → Backup → Download backup, save to iCloud Drive.']
  ];
  const rem = () => S.reminders || Object.fromEntries(REMINDERS.map(([id, , t]) => [id, { on: true, t }]));

  function render() {
    const v = $('v-more');
    v.innerHTML = A.seg('moreseg', [['settings', 'Settings'], ['reminders', 'Reminders'], ['history', 'History'], ['data', 'Backup']], seg).replace('class="seg"', 'class="seg wide4"') + '<div id="moreIn"></div>';
    ({ settings, reminders, history, data })[seg]();
  }
  const box = () => $('moreIn');

  /* ---------- settings ---------- */
  const num = (id, label, val, step = 1) => `<div><label for="${id}">${label}</label><input id="${id}" data-set type="number" inputmode="decimal" step="${step}" value="${esc(val ?? '')}"></div>`;
  function settings() {
    const z = K.hrZones(+S.age || 20, +S.maxHr || null, +S.restHr || null);
    box().innerHTML = `
      <h2>Units</h2><div class="row wrapgap">${A.seg('dist', [['km', 'km'], ['mi', 'miles']], S.dist)}<span class="hint">Weight: use the lb/kg switch at the top.</span></div>
      <h2>Training</h2>
      <label><input type="checkbox" data-chk="hotel" ${S.hotel ? 'checked' : ''} style="width:auto;min-height:0"> Hotel mode (no gym: swaps suggest bodyweight and band moves)</label>
      <label><input type="checkbox" data-chk="hotelDumbbells" ${S.hotelDumbbells ? 'checked' : ''} style="width:auto;min-height:0"> Hotel gym has dumbbells</label>
      <label><input type="checkbox" data-chk="usePlan" ${S.usePlan ? 'checked' : ''} style="width:auto;min-height:0"> Show my fixed weekly plan on Today (off = log whatever you do)</label>
      <div class="grid2"><div><label for="sRest">Rest timer</label><select id="sRest">${[['auto', 'Auto (2:30 big / 1:30 small)'], ['60', '1:00'], ['90', '1:30'], ['120', '2:00'], ['180', '3:00'], ['0', 'Off']].map(([v, l]) => `<option value="${v}" ${String(S.rest) === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>${num('sDays', 'Training days / week', S.trainDays)}</div>
      ${A.inDeload() ? `<p class="hint">Deload week until ${esc(S.deloadUntil)}. <button class="mini" data-a="enddeload">End it</button></p>` : '<button class="btn ghost sm" data-a="deload" style="margin-top:8px">Start a deload week</button>'}
      <h2>Goals</h2>
      <div class="grid2">${num('sGoalW', 'Goal weight (' + A.U() + ')', S.goalW ? A.W(S.goalW) : '', 0.5)}<div><label for="sGoalDate">Goal date</label><input id="sGoalDate" type="date" value="${esc(S.goalDate || '')}"></div>
        ${num('sGoalBf', 'Goal body fat %', S.goalBf, 0.5)}${num('sCardio', 'Cardio min / week', S.cardioGoal, 10)}
        ${num('sKT', 'kcal, training day', S.kcalTrain, 50)}${num('sKR', 'kcal, rest day', S.kcalRest, 50)}${num('sProt', 'Protein g / day', S.proteinGoal, 5)}</div>
      <h2>You</h2>
      <div class="grid2">${num('sAge', 'Age', S.age)}${num('sHeight', 'Height (in)', S.heightIn, 0.5)}${num('sMaxHr', 'Max HR (if measured)', S.maxHr)}${num('sRestHr', 'Resting HR', S.restHr)}</div>
      <p class="hint">Zone 2 for you: ${z[1].lo}–${z[1].hi} bpm. Max HR ${S.maxHr ? 'measured' : 'estimated as 208 − 0.7 × age (Tanaka 2001)'}; resting HR switches zones to heart-rate reserve.</p>
      <h2>Travel days</h2><p class="hint">Days you're travelling don't count as missed and show a travel badge on Today.</p>
      <div class="grid3"><div><label for="tFrom">From</label><input id="tFrom" type="date"></div><div><label for="tTo">To</label><input id="tTo" type="date"></div><div><label for="tPlace">Where</label><input id="tPlace" placeholder="e.g. Kyoto"></div></div>
      <button class="btn ghost wide" data-a="addtravel" style="margin-top:8px">Add travel</button>
      <div class="list">${D.travel.map(t => `<div class="li"><div><b>${esc(t.place || 'Travel')}</b><span class="hint">${esc(t.from)} → ${esc(t.to)}</span></div><button class="mini" data-deltravel="${esc(t.id)}">✕</button></div>`).join('')}</div>
      <h2>About</h2><p class="hint">Coach rules and sources: <a href="https://github.com/oliverbroekcollege-tech/trainlog/blob/main/docs/research.md" target="_blank" rel="noopener">docs/research.md</a>. Exercise library: free-exercise-db (public domain). Your data never leaves this phone.</p>`;
  }
  const SET_MAP = { sGoalW: ['goalW', v => A.fromU(v)], sGoalBf: ['goalBf'], sCardio: ['cardioGoal'], sKT: ['kcalTrain'], sKR: ['kcalRest'], sProt: ['proteinGoal'], sAge: ['age'], sHeight: ['heightIn'], sMaxHr: ['maxHr'], sRestHr: ['restHr'], sDays: ['trainDays'] };

  /* ---------- reminders ---------- */
  function reminders() {
    const r = rem();
    box().innerHTML = `<h2>Reminders</h2><p class="hint">Web apps can't schedule notifications on iPhone, so Trainlog puts these in your Calendar as repeating events with alerts. They follow your phone's time zone as you travel. Pick what you want, then tap Add to Calendar and choose "Add All".</p>
      <div class="list">${REMINDERS.map(([id, name, , days, desc]) => `<div class="li"><label style="margin:0;display:flex;gap:10px;align-items:center;flex:1;color:var(--ink);font-size:15px"><input type="checkbox" data-rem="${id}" ${r[id] && r[id].on ? 'checked' : ''} style="width:auto;min-height:0"><span><b>${esc(name)}</b><span class="hint">${days === 'daily' ? 'Every day' : days.split(',').map(d => ({ MO: 'Mon', TU: 'Tue', WE: 'Wed', TH: 'Thu', FR: 'Fri', SA: 'Sat', SU: 'Sun' })[d]).join(', ')} · ${esc(desc)}</span></span></label><input type="time" data-remt="${id}" value="${esc((r[id] && r[id].t) || '07:00')}" style="width:auto"></div>`).join('')}</div>
      <button class="btn red wide" data-a="ics" style="margin-top:12px">Add to Calendar</button>
      <p class="hint" style="margin-top:8px">To change them later, delete the "Trainlog" events in Calendar and add a fresh set. Prefer real notifications? In the Shortcuts app, go to Automation → Time of Day → Open App → Trainlog.</p>
      <h2>Apple Health</h2>
      <p class="hint">Trainlog can send weigh-ins and workouts to Health through a small Shortcut you make once:</p>
      <ol class="hint"><li>Open Shortcuts, tap +, and name it <b>${esc(S.healthName)}</b>.</li><li>Add <b>Get Dictionary from Input</b> (input: Shortcut Input).</li><li>Add <b>If</b> Dictionary → <i>type</i> is <i>weight</i>, then <b>Log Health Sample</b>: Weight, value = Dictionary → <i>lb</i>, unit lb.</li><li>Otherwise, add <b>Log Workout</b>: type from Dictionary → <i>kind</i>, duration = <i>minutes</i> min, and distance = <i>km</i> km. Put 0 if empty, or Shortcuts errors.</li><li>Allow Shortcuts to write Weight and Workouts in Health when asked.</li></ol>
      <label><input type="checkbox" data-chk="healthAuto" ${S.healthAuto ? 'checked' : ''} style="width:auto;min-height:0"> Send automatically after each weigh-in and workout</label>
      <button class="btn ghost wide" data-a="healthtest" style="margin-top:8px">Test: send today's weight</button>`;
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

  /* ---------- history ---------- */
  function history() {
    const rows = [...D.sessions.map(s => ({ ...s, _c: 'sessions' })), ...D.body.filter(b => b.w).map(b => ({ ...b, _c: 'body' }))].sort((a, b) => a.date === b.date ? (b.ts || 0) - (a.ts || 0) : a.date < b.date ? 1 : -1);
    const title = s => s._c === 'body' ? 'Weigh-in · ' + A.W(s.w) + ' ' + A.U() : s.kind === 'lift' ? (s.name || s.tpl || 'Workout') + ' · ' + (s.exercises || []).length + ' exercises' : s.kind === 'cardio' ? s.type + ' · ' + A.fmtDur(s.sec || s.min * 60) + (s.km ? ' · ' + A.distText(s.type, s.km) : '') : 'Stretch · ' + s.routine;
    const det = s => s._c === 'body' ? '' : s.kind === 'lift' ? `<ul>${(s.exercises || []).map(e => `<li><b>${esc(e.name)}</b>: ${e.sets.map(x => (x.warm ? 'w ' : '') + (x.w ? A.W(x.w) + '×' : '') + x.r + (x.rir != null ? '@' + x.rir : '')).join(', ')}</li>`).join('')}</ul>${s.notes ? `<p class="hint">${esc(s.notes)}</p>` : ''}`
      : s.kind === 'cardio' ? `<p class="hint">${[s.km && (s.sec || s.min) ? A.paceText(s.type, s.sec || s.min * 60, s.km) : '', s.hr ? s.hr + ' bpm' : '', s.effort, s.notes].filter(Boolean).map(esc).join(' · ')}</p>` : `<p class="hint">${esc((s.items || []).map(i => i.name).join(', '))}</p>`;
    box().innerHTML = `<h2>History</h2>${rows.slice(0, 200).map(s => `<details class="item"><summary><b>${esc(title(s))}</b><span class="d">${esc(s.date)}</span></summary>${det(s)}<button class="mini" data-del="${esc(s.id)}" data-c="${s._c}">Delete</button></details>`).join('') || '<p class="empty">Nothing logged yet.</p>'}`;
  }

  /* ---------- backup ---------- */
  function data() {
    const n = D.sessions.length + D.body.length + D.food.length + D.dexa.length + D.checkins.length;
    box().innerHTML = `<h2>Backup</h2><p class="hint">${n} entries and ${D.photos.length} photos on this phone.${S.lastBackup ? ' Last backup ' + esc(S.lastBackup) + '.' : n ? ' <span class="warn">Not backed up yet.</span>' : ''}</p>
      <p class="hint">Everything lives on this phone only. Back up weekly: tap Download backup, then Save to Files → iCloud Drive.</p>
      <label><input type="checkbox" id="withPhotos" style="width:auto;min-height:0"> Include progress photos (bigger file)</label>
      <div class="row wrapgap" style="margin-top:8px"><button class="btn red" data-a="backup">Download backup</button><button class="btn ghost" data-a="csv">Download CSV</button>
      <label class="btn ghost filebtn">Import<input type="file" id="importFile" accept=".json,.csv,text/csv,application/json" hidden></label></div>
      <p class="hint">Import takes a Trainlog backup (.json) or CSV. Entries merge by id, so importing twice won't duplicate.</p>
      <p class="hint">${A.hasIdb() ? (A.persisted ? 'Storage is marked permanent on this device.' : 'Add Trainlog to your Home Screen so iOS keeps the data.') : 'IndexedDB is unavailable, so data is in basic storage and photos are off.'}</p>`;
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
    if (sg && sg.dataset.seg === 'dist') { S.dist = b.dataset.sv; A.saveSettings(); render(); return; }
    if (b.dataset.del) { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Tap again to delete'; return; } await A.remove(b.dataset.c, b.dataset.del); render(); A.toast('Deleted'); return; }
    if (b.dataset.deltravel) { await A.remove('travel', b.dataset.deltravel); render(); A.refresh(); return; }
    const a = b.dataset.a;
    if (a === 'addtravel') { const from = $('tFrom').value, to = $('tTo').value || from; if (!from) { A.toast('Pick a start date'); return; } await A.save('travel', { id: 't' + Date.now(), from, to: to < from ? from : to, place: $('tPlace').value.trim() }); A.toast('Travel added'); render(); return; }
    if (a === 'deload') { S.deloadUntil = C.ymd(C.addDays(A.today(), 6)); S.lastDeload = A.todayStr(); A.saveSettings(); A.refresh(); return; }
    if (a === 'enddeload') { S.deloadUntil = null; A.saveSettings(); A.refresh(); return; }
    if (a === 'ics') { if (!S.reminders) { S.reminders = rem(); A.saveSettings(); } const t = ics(); if (!t.includes('VEVENT')) { A.toast('Pick at least one reminder'); return; } A.download('trainlog-reminders.ics', t, 'text/calendar'); return; }
    if (a === 'healthtest') { const w = D.body.find(x => x.w); if (!w) { A.toast('Log a weigh-in first'); return; } A.sendToHealth({ type: 'weight', date: w.date, lb: w.w }); return; }
    if (a === 'backup') { await backup($('withPhotos') && $('withPhotos').checked); render(); return; }
    if (a === 'csv') { A.shareOrDownload('trainlog-' + A.todayStr() + '.csv', C.toCsv(D.sessions, D.body), 'text/csv'); }
  });
  A.register('more', { render });
})();
