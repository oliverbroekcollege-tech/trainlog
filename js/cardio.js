/* Cardio tab: swim, run, bike and more with pace, speed, splits, heart-rate zones and records. */
(function () {
  'use strict';
  const A = App, { C, K, $, esc, D, S } = A;
  const TYPES = ['Run', 'Bike', 'Swim', 'Padel', 'Walk', 'Hike', 'Row', 'Sail', 'Other'];
  const EFFORT = ['Easy', 'Zone 2', 'Tempo', 'Intervals', 'Long', 'Race', 'Match'];
  let f = A.ls.get('cform', null) || { type: 'Run', effort: 'Zone 2', stroke: 'Free', pool: 25, result: '', splits: [] };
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
    const v = $('v-cardio'), t = f.type, z = zones();
    const ws = C.weekStart(A.today()), we = C.addDays(ws, 6);
    const wk = D.sessions.filter(s => s.kind === 'cardio' && s.date >= C.ymd(ws) && s.date <= C.ymd(we));
    const by = {}; wk.forEach(s => by[s.type] = (by[s.type] || 0) + secOf(s) / 60);
    const tot = Math.round(Object.values(by).reduce((a, b) => a + b, 0)), goal = +S.cardioGoal || 270, scale = Math.max(goal, tot);
    const z2 = z[1];
    v.innerHTML = `
      <h2>Log cardio</h2>
      ${A.chips('type', TYPES.map(x => [x, x]), t)}
      <div class="grid2" style="margin-top:6px">
        <div><label for="cDur">Time (min or h:mm:ss)</label><input id="cDur" inputmode="text" placeholder="45 or 45:30" value="${esc(f.dur || '')}"></div>
        ${hasDist(t) ? `<div><label for="cDist">Distance (${isSwim(t) ? 'm' : S.dist})</label><input id="cDist" type="number" inputmode="decimal" step="0.01" value="${esc(f.dist || '')}"></div>` : `<div><label for="cDate">Date</label><input type="date" id="cDate" value="${esc(f.date || A.todayStr())}"></div>`}
      </div>
      <p class="hint" id="cLive"></p>
      ${hasDist(t) ? `<label for="cDate">Date</label><input type="date" id="cDate" value="${esc(f.date || A.todayStr())}">` : ''}
      <div class="grid3"><div><label for="cHr">Avg HR</label><input id="cHr" type="number" inputmode="numeric" value="${esc(f.hr || '')}"></div><div><label for="cHrMax">Max HR</label><input id="cHrMax" type="number" inputmode="numeric" value="${esc(f.hrMax || '')}"></div>
        ${isSwim(t) ? `<div><label for="cPool">Pool</label><select id="cPool">${[25, 50, 33].map(p => `<option value="${p}" ${+f.pool === p ? 'selected' : ''}>${p} m</option>`).join('')}</select></div>` : t === 'Padel' ? `<div><label for="cScore">Score</label><input id="cScore" placeholder="6-4 3-6 6-2" value="${esc(f.score || '')}"></div>` : `<div><label for="cElev">Climb (${S.dist === 'mi' ? 'ft' : 'm'})</label><input id="cElev" type="number" inputmode="numeric" value="${esc(f.elev || '')}"></div>`}</div>
      <label>Type of session</label>${A.chips('effort', EFFORT.map(x => [x, x]), f.effort)}
      ${isSwim(t) ? `<label>Stroke</label>${A.chips('stroke', ['Free', 'Breast', 'Back', 'Fly', 'Mixed', 'Drills'].map(x => [x, x]), f.stroke)}` : ''}
      ${t === 'Padel' ? `<label>Result</label>${A.chips('result', [['W', 'Won'], ['L', 'Lost'], ['D', 'Just hitting']], f.result)}<label for="cPartner">Partner</label><input id="cPartner" value="${esc(f.partner || '')}">` : ''}
      <label>How hard (1–10)</label><div class="score" data-rpe>${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => `<button data-rv="${n}" aria-pressed="${+f.rpe === n}">${n}</button>`).join('')}</div>
      ${hasDist(t) ? `<details class="box" ${f.splits && f.splits.length ? 'open' : ''}><summary>Splits / laps (optional)</summary>
        ${(f.splits || []).map((s, i) => `<div class="split"><span class="hint">${i + 1}</span><input data-sp="d" data-i="${i}" type="number" inputmode="decimal" step="0.01" placeholder="${isSwim(t) ? 'm' : S.dist}" value="${esc(s.d)}"><input data-sp="t" data-i="${i}" placeholder="m:ss" value="${esc(s.t)}"><button class="mini" data-dels="${i}">✕</button></div>`).join('')}
        <button class="mini" data-a="addsplit">+ Add split</button></details>` : ''}
      <label for="cNotes">Notes</label><textarea id="cNotes" placeholder="Route, conditions, how it felt">${esc(f.notes || '')}</textarea>
      <button class="btn red wide" data-a="save" style="margin-top:12px">Save ${esc(t.toLowerCase())}</button>

      <h2>This week</h2>
      <div class="bars">${Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, m]) => `<div class="bar"><span>${esc(k)}</span><i style="width:${Math.max(3, m / scale * 100)}%"></i><span>${Math.round(m)} min</span></div>`).join('')}</div>
      <div class="meter"><i class="${tot >= goal ? 'ok' : ''}" style="width:${Math.min(100, tot / goal * 100)}%"></i></div>
      <p class="hint">${tot} of ${goal} min${tot >= goal ? ' <span class="good">· goal hit ✓</span>' : ` · ${goal - tot} to go`}</p>

      <div class="card"><p><b>Your Zone 2: ${z2.lo}–${z2.hi} bpm</b></p><p class="hint">Max HR ${S.maxHr ? S.maxHr + ' (measured)' : K.tanakaMax(+S.age || 20) + ' (estimated from age ' + (+S.age || 20) + ')'}${S.restHr ? ', resting ' + S.restHr : ''}. Change these in More → Settings.</p>
        <div style="margin-top:6px">${z.map(x => `<div class="kv"><span>${esc(x.name)}</span><b>${x.lo}–${x.hi}</b></div>`).join('')}</div></div>

      <h2>Records</h2>${records()}
      <h2>Trend</h2><select id="cTrendType">${['Run', 'Bike', 'Swim'].map(x => `<option ${x === (f.trend || 'Run') ? 'selected' : ''}>${x}</option>`).join('')}</select><div class="chart" id="cTrend"></div>
      <h2>Last 8 weeks</h2><div class="bars">${weeks(goal)}</div>
      <h2>Recent</h2><div class="list">${D.sessions.filter(s => s.kind === 'cardio').slice(0, 15).map(row).join('') || '<p class="hint">Nothing logged yet.</p>'}</div>`;
    live(); trend();
  }
  function row(s) {
    const zn = K.zoneOf(s.hr, zones());
    return `<div class="li"><div><b>${esc(s.type)}${s.km ? ' · ' + distText(s.type, s.km) : ''} · ${A.fmtDur(secOf(s))}</b><span class="hint">${esc(s.date.slice(5))}${s.km && secOf(s) ? ' · ' + paceText(s.type, secOf(s), s.km) : ''}${s.hr ? ' · ' + s.hr + ' bpm' + (zn ? ' (Z' + zn + ')' : '') : ''}${s.effort ? ' · ' + esc(s.effort) : ''}${s.result ? ' · ' + ({ W: 'won', L: 'lost', D: 'hitting' }[s.result] || '') + (s.score ? ' ' + esc(s.score) : '') : ''}</span></div></div>`;
  }
  function records() {
    const out = [];
    const all = D.sessions.filter(s => s.kind === 'cardio' && s.km && secOf(s));
    const best = (type, minKm, cmp) => all.filter(s => s.type === type && s.km >= minKm).sort(cmp)[0];
    const byPace = (a, b) => secOf(a) / a.km - secOf(b) / b.km, byDist = (a, b) => b.km - a.km;
    [['Run', [['Longest run', 0, byDist], ['Fastest 5k+ pace', 5, byPace], ['Fastest 10k+ pace', 10, byPace]]], ['Bike', [['Longest ride', 0, byDist], ['Fastest 20 km+ ride', 20, byPace]]], ['Swim', [['Longest swim', 0, byDist], ['Fastest 400 m+ pace', 0.4, byPace], ['Fastest 1500 m+ pace', 1.5, byPace]]]]
      .forEach(([t, list]) => list.forEach(([label, min, cmp]) => { const s = best(t, min, cmp); if (s) out.push(`<div class="kv"><span>${label}</span><b>${distText(t, s.km)} · ${paceText(t, secOf(s), s.km)} <span class="hint">${esc(s.date.slice(5))}</span></b></div>`); }));
    const padel = D.sessions.filter(s => s.kind === 'cardio' && s.type === 'Padel' && s.result);
    if (padel.length) out.push(`<div class="kv"><span>Padel record</span><b>${padel.filter(s => s.result === 'W').length}W – ${padel.filter(s => s.result === 'L').length}L</b></div>`);
    return out.join('') || '<p class="hint">Log runs, rides and swims with a distance and your records show up here.</p>';
  }
  function weeks(goal) {
    let out = ''; const ws = C.weekStart(A.today());
    for (let i = 7; i >= 0; i--) { const s0 = C.addDays(ws, -7 * i), m = D.sessions.filter(s => s.kind === 'cardio' && s.date >= C.ymd(s0) && s.date <= C.ymd(C.addDays(s0, 6))).reduce((a, s) => a + secOf(s) / 60, 0); out += `<div class="bar"><span>${C.ymd(s0).slice(5)}</span><i class="${m >= goal ? 'ok' : ''}" style="width:${Math.min(100, Math.max(2, m / (goal * 1.3) * 100))}%"></i><span>${(m / 60).toFixed(1)} h</span></div>`; }
    return out;
  }
  function trend() {
    const t = f.trend || 'Run', list = D.sessions.filter(s => s.kind === 'cardio' && s.type === t && s.km && secOf(s)).slice(0, 40).reverse();
    const val = s => isBike(t) ? A.kmTo(s.km) / (secOf(s) / 3600) : isSwim(t) ? secOf(s) / (s.km * 10) : secOf(s) / A.kmTo(s.km);
    $('cTrend').innerHTML = A.lineChart(list.map(s => ({ x: s.date.slice(5), b: val(s) })), { label: t + ' pace', fmt: isBike(t) ? (x => x.toFixed(1)) : (x => A.fmtDur(x)), empty: 'Log two ' + t.toLowerCase() + 's with distance to see your ' + (isBike(t) ? 'speed' : 'pace') + ' trend.' }) +
      `<p class="hint">${isBike(t) ? 'Average speed, higher is better' : 'Average pace, lower is better'}.</p>`;
  }
  function live() {
    const sec = A.parseDur(f.dur), d = +f.dist, km = isSwim(f.type) ? d / 1000 : A.toKm(d);
    const zn = K.zoneOf(+f.hr, zones());
    $('cLive').textContent = [sec ? A.fmtDur(sec) : '', sec && km ? paceText(f.type, sec, km) : '', zn ? 'Zone ' + zn : ''].filter(Boolean).join(' · ');
  }
  const v = $('v-cardio');
  const map = { cDur: 'dur', cDist: 'dist', cHr: 'hr', cHrMax: 'hrMax', cElev: 'elev', cNotes: 'notes', cScore: 'score', cPartner: 'partner', cDate: 'date', cPool: 'pool' };
  v.addEventListener('input', e => {
    const k = map[e.target.id]; if (k) { f[k] = e.target.value; saveF(); live(); return; }
    if (e.target.dataset.sp) { f.splits[+e.target.dataset.i][e.target.dataset.sp] = e.target.value; saveF(); }
  });
  v.addEventListener('change', e => { if (e.target.id === 'cTrendType') { f.trend = e.target.value; saveF(); trend(); } if (e.target.id === 'cPool' || e.target.id === 'cDate') { f[map[e.target.id]] = e.target.value; saveF(); } });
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
        f = { type: f.type, effort: f.effort, stroke: f.stroke, pool: f.pool, partner: f.partner, splits: [], trend: f.trend }; saveF();
        A.toast(doc.type + ' saved' + (doc.km && sec ? ' · ' + paceText(doc.type, sec, doc.km) : '')); render();
        if (S.healthAuto && A.sendToHealth) A.sendToHealth({ type: 'workout', kind: doc.type.toLowerCase(), date: doc.date, minutes: Math.round(sec / 60), km: doc.km, name: doc.type });
      } catch (err) { A.toast('Could not save. Try again.'); }
      b.disabled = false;
    }
  });
  A.register('cardio', { render });
})();
