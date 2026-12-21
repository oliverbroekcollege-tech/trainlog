/* Cardio: a short log form under Train, and the records, trends and zones shown under Progress. */
(function () {
  'use strict';
  const A = App, { C, K, $, esc, D, S } = A;
  const TYPES = ['Run', 'Bike', 'Swim', 'Padel', 'Walk', 'Hike', 'Row', 'Sail', 'Other'];
  const EFFORT = ['Easy', 'Zone 2', 'Tempo', 'Intervals', 'Long', 'Race', 'Match'];
  let f = A.ls.get('cform', null) || { type: 'Run', effort: 'Zone 2', stroke: 'Free', pool: 25, result: '', splits: [] };
  let moreOpen = false;
  const saveF = () => A.ls.set('cform', f);
  const isSwim = t => t === 'Swim', isBike = t => t === 'Bike', isRow = t => t === 'Row', isPace = t => ['Run', 'Walk', 'Hike'].includes(t);
  const hasDist = t => !['Padel', 'Other', 'Sail'].includes(t);
  const zones = () => K.hrZones(+S.age || 20, +S.maxHr || null, +S.restHr || null);

  /** Pace or speed text for a session. km is always stored in kilometres. */
  function paceText(type, sec, km) {
    if (!sec || !km) return '';
    if (isSwim(type)) return A.fmtDur(sec / (km * 10)) + ' /100m';
    if (isRow(type)) return A.fmtDur(sec / (km * 2)) + ' /500m';
    if (isBike(type)) return (A.kmTo(km) / (sec / 3600)).toFixed(1) + (S.dist === 'mi' ? ' mph' : ' km/h');
    return A.fmtDur(sec / A.kmTo(km)) + ' /' + S.dist;
  }
  const distText = (type, km) => !km ? '' : isSwim(type) ? Math.round(km * 1000) + ' m' : (+A.kmTo(km).toFixed(2)) + ' ' + S.dist;
  const secOf = c => c.sec || (c.min ? c.min * 60 : 0);
  A.paceText = paceText; A.distText = distText;

  function render() {
    const v = $('v-cardio'), t = f.type;
    const tot = weekMin(0), goal = +S.cardioGoal || 270;
    const extras = [f.effort, f.rpe ? 'effort ' + f.rpe : '', f.date && f.date !== A.todayStr() ? A.fmtDate(f.date) : ''].filter(Boolean).join(', ');
    v.innerHTML = `${A.trainNav()}
      ${A.heroCard({ left: 'This week', right: `Goal ${goal} min`, fig: tot, unit: 'min', body: `<div class="meter"><i style="width:${Math.min(100, tot / goal * 100)}%"></i></div><p style="margin-top:8px">${tot >= goal ? 'Goal reached' : goal - tot + ' min to go'}</p>` })}
      ${A.chips('type', TYPES.map(x => [x, x]), t)}
      <div class="${hasDist(t) ? 'grid2' : ''}">
        <div><label for="cDur">Time (min or h:mm:ss)</label><input id="cDur" inputmode="text" placeholder="45" value="${esc(f.dur || '')}"></div>
        ${hasDist(t) ? `<div><label for="cDist">Distance (${isSwim(t) ? 'm' : S.dist})</label><input id="cDist" type="number" inputmode="decimal" step="0.01" value="${esc(f.dist || '')}"></div>` : ''}
      </div>
      ${t === 'Padel' ? `<label>Result</label>${A.chips('result', [['W', 'Won'], ['L', 'Lost'], ['D', 'Just hitting']], f.result)}` : ''}
      <p class="hint" id="cLive" style="min-height:20px;margin-top:8px"></p>
      <details class="more" id="cMore" ${moreOpen ? 'open' : ''}><summary><span>More details</span><span class="hint">${esc(extras)}</span></summary>
        <label>Type of session</label>${A.chips('effort', EFFORT.map(x => [x, x]), f.effort)}
        <label>How hard, 1 to 10</label><div class="score" data-rpe>${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => `<button data-rv="${n}" aria-pressed="${+f.rpe === n}">${n}</button>`).join('')}</div>
        <div class="grid2"><div><label for="cHr">Average heart rate</label><input id="cHr" type="number" inputmode="numeric" value="${esc(f.hr || '')}"></div><div><label for="cHrMax">Max heart rate</label><input id="cHrMax" type="number" inputmode="numeric" value="${esc(f.hrMax || '')}"></div>
          <div><label for="cDate">Date</label><input type="date" id="cDate" value="${esc(f.date || A.todayStr())}"></div>
          ${isSwim(t) ? `<div><label for="cPool">Pool</label><select id="cPool">${[25, 50, 33].map(p => `<option value="${p}" ${+f.pool === p ? 'selected' : ''}>${p} m</option>`).join('')}</select></div>` : t === 'Padel' ? `<div><label for="cScore">Score</label><input id="cScore" placeholder="6-4 3-6 6-2" value="${esc(f.score || '')}"></div>` : `<div><label for="cElev">Climb (${S.dist === 'mi' ? 'ft' : 'm'})</label><input id="cElev" type="number" inputmode="numeric" value="${esc(f.elev || '')}"></div>`}</div>
        ${isSwim(t) ? `<label>Stroke</label>${A.chips('stroke', ['Free', 'Breast', 'Back', 'Fly', 'Mixed', 'Drills'].map(x => [x, x]), f.stroke)}` : ''}
        ${t === 'Padel' ? `<label for="cPartner">Partner</label><input id="cPartner" value="${esc(f.partner || '')}">` : ''}
        ${hasDist(t) ? `<label>Splits</label>
          ${(f.splits || []).map((s, i) => `<div class="split"><span class="hint">${i + 1}</span><input data-sp="d" data-i="${i}" aria-label="Split ${i + 1} distance" type="number" inputmode="decimal" step="0.01" placeholder="${isSwim(t) ? 'm' : S.dist}" value="${esc(s.d)}"><input data-sp="t" data-i="${i}" aria-label="Split ${i + 1} time" placeholder="m:ss" value="${esc(s.t)}"><button class="icon" data-dels="${i}" aria-label="Remove split ${i + 1}">${A.icon('close')}</button></div>`).join('')}
          <button class="btn ghost sm" data-a="addsplit">Add split</button>` : ''}
        <label for="cNotes">Notes</label><textarea id="cNotes">${esc(f.notes || '')}</textarea></details>
      <button class="btn wide" data-a="save">Save ${esc(t === 'Other' ? 'session' : t.toLowerCase())}</button>

      <h2>Recent</h2><div class="list">${D.sessions.filter(s => s.kind === 'cardio').slice(0, 5).map(row).join('') || '<p class="empty">Save a session and it shows up here.</p>'}</div>
      <button class="link" data-goto="stats" data-opt="cardio">Records, trends and heart-rate zones</button>`;
    live();
  }
  const weekMin = back => { const a = C.addDays(C.weekStart(A.today()), -7 * back), from = C.ymd(a), to = C.ymd(C.addDays(a, 6)); return Math.round(D.sessions.filter(s => s.kind === 'cardio' && s.date >= from && s.date <= to).reduce((n, s) => n + secOf(s) / 60, 0)); };

  /** Everything you look back on: shown under Progress. */
  A.cardioStats = el => {
    const goal = +S.cardioGoal || 270, z = zones(), wk = [7, 6, 5, 4, 3, 2, 1, 0].map(i => ({ i, m: weekMin(i), l: i ? A.fmtDate(C.ymd(C.addDays(C.weekStart(A.today()), -7 * i))) : 'This week' }));
    const ws = C.ymd(C.weekStart(A.today())), by = {}; D.sessions.filter(s => s.kind === 'cardio' && s.date >= ws).forEach(s => by[s.type] = (by[s.type] || 0) + secOf(s) / 60);
    el.innerHTML = `<div class="card"><h2 style="margin-bottom:12px">Trend</h2>${A.chips('ctrend', ['Run', 'Bike', 'Swim'].map(x => [x, x]), f.trend || 'Run')}<div class="chart" id="cTrend"></div></div>
      <div class="card"><div class="row between"><h2>Last 8 weeks</h2><span class="hint">minutes</span></div>${A.columns(wk.map(w => ({ l: w.l, v: w.m, t: w.m, now: !w.i, aria: `${w.i ? 'Week of ' + w.l : 'This week'}: ${w.m} minutes` })), goal)}
      <p class="hint" style="margin-top:12px">${wk.filter(w => w.m >= goal).length} of 8 weeks reached your ${goal} min goal.${Object.keys(by).length ? ' This week: ' + Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, m]) => esc(k) + ' ' + Math.round(m)).join(', ') + ' min.' : ''}</p></div>
      <h2>Records</h2><div class="list">${records()}</div>
      <h2>Heart-rate zones</h2><div class="list">${z.map(x => `<div class="kv"><span>${esc(x.name.replace(/^Z/, 'Zone '))}</span><b>${x.lo}–${x.hi} bpm</b></div>`).join('')}</div>
      <p class="hint" style="margin-top:8px">Max ${S.maxHr ? S.maxHr + ', measured' : K.tanakaMax(+S.age || 20) + ', estimated from your age'}${S.restHr ? '. Resting ' + S.restHr : ''}. Change these in settings.</p>`;
    trend();
    el.onclick = e => { const b = e.target.closest('[data-chips=ctrend] button'); if (b) { f.trend = b.dataset.cv; saveF(); A.cardioStats(el); } };
  };
  function row(s) {
    const zn = K.zoneOf(s.hr, zones());
    const sub = [A.fmtDate(s.date), s.km && secOf(s) ? paceText(s.type, secOf(s), s.km) : '', s.hr ? s.hr + ' bpm' + (zn ? ' in zone ' + zn : '') : '', s.result ? { W: 'won', L: 'lost', D: 'hitting' }[s.result] + (s.score ? ' ' + s.score : '') : ''].filter(Boolean).join(', ');
    return `<div class="li"><span><b>${esc(s.type)}${s.km ? ', ' + distText(s.type, s.km) : ''}</b><span class="hint">${esc(sub)}</span></span><span>${A.fmtDur(secOf(s))}</span></div>`;
  }
  function records() {
    const out = [];
    const all = D.sessions.filter(s => s.kind === 'cardio' && s.km && secOf(s));
    const best = (type, minKm, cmp) => all.filter(s => s.type === type && s.km >= minKm).sort(cmp)[0];
    const byPace = (a, b) => secOf(a) / a.km - secOf(b) / b.km, byDist = (a, b) => b.km - a.km;
    [['Run', [['Longest run', 0, byDist], ['Fastest 5k+ pace', 5, byPace], ['Fastest 10k+ pace', 10, byPace]]], ['Bike', [['Longest ride', 0, byDist], ['Fastest 20 km+ ride', 20, byPace]]], ['Swim', [['Longest swim', 0, byDist], ['Fastest 400 m+ pace', 0.4, byPace], ['Fastest 1500 m+ pace', 1.5, byPace]]]]
      .forEach(([t, list]) => list.forEach(([label, min, cmp]) => { const s = best(t, min, cmp); if (s) out.push(`<div class="kv"><span>${label}</span><b>${distText(t, s.km)} at ${paceText(t, secOf(s), s.km)}<br><span class="hint">${esc(A.fmtDate(s.date))}</span></b></div>`); }));
    const padel = D.sessions.filter(s => s.kind === 'cardio' && s.type === 'Padel' && s.result);
    if (padel.length) out.push(`<div class="kv"><span>Padel record</span><b>${padel.filter(s => s.result === 'W').length} won, ${padel.filter(s => s.result === 'L').length} lost</b></div>`);
    return out.join('') || '<p class="empty">Log runs, rides and swims with a distance and your records show up here.</p>';
  }
  function trend() {
    const t = f.trend || 'Run', list = D.sessions.filter(s => s.kind === 'cardio' && s.type === t && s.km && secOf(s)).slice(0, 40).reverse();
    const val = s => isBike(t) ? A.kmTo(s.km) / (secOf(s) / 3600) : isSwim(t) ? secOf(s) / (s.km * 10) : secOf(s) / A.kmTo(s.km);
    $('cTrend').innerHTML = A.lineChart(list.map(s => ({ x: A.fmtDate(s.date), b: val(s) })), { label: t + ' pace', fmt: isBike(t) ? (x => x.toFixed(1)) : (x => A.fmtDur(x)), empty: 'Log two ' + t.toLowerCase() + 's with distance to see your ' + (isBike(t) ? 'speed' : 'pace') + ' trend.' }) +
      `<p class="hint">${isBike(t) ? 'Average speed, higher is better' : 'Average pace, lower is better'}.</p>`;
  }
  function live() {
    const sec = A.parseDur(f.dur), d = +f.dist, km = isSwim(f.type) ? d / 1000 : A.toKm(d);
    const zn = K.zoneOf(+f.hr, zones());
    $('cLive').textContent = [sec ? A.fmtDur(sec) : '', sec && km ? paceText(f.type, sec, km) : '', zn ? 'Zone ' + zn : ''].filter(Boolean).join(', ');
  }
  const v = $('v-cardio');
  v.addEventListener('toggle', e => { if (e.target.id === 'cMore') moreOpen = e.target.open; }, true);
  const map = { cDur: 'dur', cDist: 'dist', cHr: 'hr', cHrMax: 'hrMax', cElev: 'elev', cNotes: 'notes', cScore: 'score', cPartner: 'partner', cDate: 'date', cPool: 'pool' };
  v.addEventListener('input', e => {
    const k = map[e.target.id]; if (k) { f[k] = e.target.value; saveF(); live(); return; }
    if (e.target.dataset.sp) { f.splits[+e.target.dataset.i][e.target.dataset.sp] = e.target.value; saveF(); }
  });
  v.addEventListener('change', e => { if (e.target.id === 'cPool' || e.target.id === 'cDate') { f[map[e.target.id]] = e.target.value; saveF(); } });
  v.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    const ch = b.closest('[data-chips]');
    if (ch) { const k = ch.dataset.chips; f[k] = b.dataset.cv; if (k === 'type') { f.dist = ''; f.splits = []; if (f.type === 'Padel') f.effort = 'Match'; } saveF(); render(); return; }
    if (b.dataset.rv) { f.rpe = +b.dataset.rv; saveF(); render(); return; }
    if (b.dataset.dels != null) { f.splits.splice(+b.dataset.dels, 1); saveF(); render(); return; }
    if (b.dataset.a === 'addsplit') { (f.splits = f.splits || []).push({ d: '', t: '' }); saveF(); render(); return; }
    if (b.dataset.a === 'save') {
      const sec = A.parseDur(f.dur); if (!sec) { A.toast('Enter the time first'); return; }
      if (b.disabled) return; b.disabled = true;
      const d = +f.dist || 0, km = isSwim(f.type) ? d / 1000 : A.toKm(d), date = f.date || A.todayStr(), now = Date.now();
      const splits = (f.splits || []).filter(s => s.d && s.t).map(s => ({ km: isSwim(f.type) ? +s.d / 1000 : A.toKm(+s.d), sec: A.parseDur(s.t.includes(':') ? s.t : '0:' + s.t) }));
      const doc = { id: 'c' + now, kind: 'cardio', type: f.type, date, ts: C.parseYmd(date).getTime() + (now - new Date().setHours(0, 0, 0, 0)), sec, min: Math.round(sec / 60), km: Math.round(km * 1000) / 1000,
        hr: +f.hr || null, hrMax: +f.hrMax || null, elev: f.elev ? (S.dist === 'mi' ? +f.elev * 0.3048 : +f.elev) : null, effort: f.effort || '', rpe: f.rpe || null, notes: (f.notes || '').trim(),
        ...(isSwim(f.type) ? { pool: +f.pool || 25, stroke: f.stroke } : {}), ...(f.type === 'Padel' ? { result: f.result || '', score: f.score || '', partner: f.partner || '' } : {}), ...(splits.length ? { splits } : {}) };
      try {
        await A.save('sessions', doc);
        f = { type: f.type, effort: f.effort, stroke: f.stroke, pool: f.pool, partner: f.partner, splits: [], trend: f.trend }; saveF(); moreOpen = false;
        A.toast(doc.type + ' saved' + (doc.km && sec ? ', ' + paceText(doc.type, sec, doc.km) : '')); render();
        if (S.healthAuto && A.sendToHealth) A.sendToHealth({ type: 'workout', kind: doc.type.toLowerCase(), date: doc.date, minutes: Math.round(sec / 60), km: doc.km, name: doc.type });
      } catch (err) { A.toast('Could not save. Try again.'); }
      b.disabled = false;
    }
  });
  A.register('cardio', { render, tab: 'train', head: () => ({ title: 'Train' }) });
})();
