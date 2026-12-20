/* Body tab: weight, food, measurements, progress photos, DEXA. */
(function () {
  'use strict';
  const A = App, { C, K, $, esc, D, S } = A;
  let seg = A.ls.get('bodySeg', 'weight');
  let foodDate = null;
  const MEAS = [['waist', 'Waist (navel)'], ['neck', 'Neck'], ['chest', 'Chest'], ['hips', 'Hips'], ['arm', 'Arm (flexed)'], ['thigh', 'Thigh'], ['calf', 'Calf']];
  const urls = new Map();
  const photoUrl = p => { if (!urls.has(p.id)) urls.set(p.id, p.blob instanceof Blob ? URL.createObjectURL(p.blob) : p.data || ''); return urls.get(p.id); };
  let sel = [];

  function render() {
    const v = $('v-body');
    v.innerHTML = A.seg('bodyseg', [['weight', 'Weight'], ['food', 'Food'], ['measure', 'Measure'], ['photos', 'Photos'], ['dexa', 'DEXA']], seg).replace('class="seg"', 'class="seg wide5"') + '<div id="bodyIn"></div>';
    ({ weight, food, measure, photos, dexa })[seg]();
  }
  const box = () => $('bodyIn');

  /* ---------- weight ---------- */
  function weight() {
    const a = C.avg7(D.body, A.today()), rate = C.weeklyRate(D.body, A.today()), U = A.U();
    let g = '';
    if (a != null) {
      const pct = rate != null ? rate / a * 100 : null;
      g += `<p><b>7-day avg ${A.W(a)} ${U}</b>${rate != null ? ` · ${rate > 0 ? '+' : ''}${A.W(Math.abs(rate) < 0.05 ? 0 : rate)} ${U}/wk (${pct > 0 ? '+' : ''}${pct.toFixed(1)}%)` : ''}</p>`;
      if (S.goalW && S.goalDate) {
        const weeks = (C.parseYmd(S.goalDate) - A.today()) / (7 * 864e5), need = a - S.goalW;
        if (need <= 0) g += '<p class="good">At or below your goal weight.</p>';
        else if (weeks > 0) { const per = need / weeks; const on = rate != null && -rate >= per * 0.85; g += `<p class="hint">${A.W(need)} ${U} to ${A.W(S.goalW)} by ${esc(S.goalDate.slice(5))} · need ${A.W(per)} ${U}/wk${rate != null ? (on ? ' · <span class="good">on pace</span>' : ' · <span class="warn">behind pace</span>') : ''}</p>`; }
      }
      if (pct != null && pct < -1) g += '<p class="hint">Losing more than 1% a week. Research says 0.5–1%/wk keeps the most muscle, so consider eating a little more.</p>';
      else if (pct != null && pct > -0.25 && S.goalW && a > S.goalW) g += '<p class="hint">Weight has barely moved this week. If that holds for 2 weeks, trim about 150–200 kcal a day.</p>';
    } else g = '<p class="hint">Weigh in daily. The 7-day average shows up here.</p>';
    const tr = C.trend(D.body).slice(-60);
    const last = D.body.filter(b => b.w).slice(0, 14), vals = last.map(b => b.w), mn = Math.min(...vals) - 2, mx = Math.max(...vals) + 1;
    box().innerHTML = `<h2>Weigh in</h2><p class="hint">Morning, after the bathroom, before food. Watch the 7-day average, not the daily number.</p>
      <div class="grid2"><div><label for="bW">Weight (${U})</label><input type="number" id="bW" inputmode="decimal" step="0.1"></div><div><label for="bDate">Date</label><input type="date" id="bDate" value="${A.todayStr()}"></div></div>
      <button class="btn red wide" data-a="savew" style="margin-top:12px">Save weigh-in</button>
      <div class="card">${g}</div><h2>Trend</h2><div class="chart">${A.lineChart(tr.map(t => ({ x: t.date.slice(5), a: C.toUnit(t.w, U), b: C.toUnit(t.avg, U) })), { label: 'Weight', goal: S.goalW ? C.toUnit(S.goalW, U) : null, empty: 'Two weigh-ins and the trend line appears.' })}</div>
      <p class="hint">Dots are daily weigh-ins, the red line is the 7-day average.</p>
      <div class="bars">${last.map(b => `<div class="bar"><span>${esc(b.date.slice(5))}</span><i style="width:${Math.max(3, (b.w - mn) / (mx - mn) * 100)}%"></i><span>${esc(A.W(b.w))}</span></div>`).join('')}</div>`;
  }

  /* ---------- food ---------- */
  const dayType = d => { const o = A.ls.get('daytype', {}); if (o[d]) return o[d]; return D.sessions.some(s => s.date === d && (s.kind === 'lift' || (s.kind === 'cardio' && (s.sec || s.min * 60) >= 1800))) ? 'train' : 'rest'; };
  function savedFoods() {
    const m = new Map(); D.food.forEach(f => { const k = f.name.toLowerCase(); const o = m.get(k); if (!o) m.set(k, { ...f, n: 1 }); else o.n++; });
    return [...m.values()].sort((a, b) => b.n - a.n);
  }
  function food() {
    const d = foodDate || A.todayStr(), list = D.food.filter(f => f.date === d).sort((a, b) => a.ts - b.ts);
    const t = { kcal: 0, p: 0, c: 0, f: 0 }; list.forEach(x => { t.kcal += +x.kcal || 0; t.p += +x.p || 0; t.c += +x.c || 0; t.f += +x.f || 0; });
    const type = dayType(d), kGoal = type === 'train' ? +S.kcalTrain : +S.kcalRest, pGoal = +S.proteinGoal;
    const bw = C.avg7(D.body, A.today()) || (D.body.find(b => b.w) || {}).w, kg = bw ? bw / C.KG : null;
    const last7 = [...Array(7)].map((_, i) => C.ymd(C.addDays(A.today(), -i))).filter(x => D.food.some(f => f.date === x));
    const avg = k => last7.length ? last7.reduce((s, x) => s + D.food.filter(f => f.date === x).reduce((a, f) => a + (+f[k] || 0), 0), 0) / last7.length : null;
    const sf = savedFoods();
    const meter = (val, goal, ok) => `<div class="meter"><i class="${ok ? 'ok' : ''}" style="width:${Math.min(100, val / goal * 100)}%"></i></div>`;
    box().innerHTML = `
      <div class="row between" style="margin-top:10px"><button class="btn ghost sm" data-a="prevd" aria-label="Previous day">‹</button><b>${d === A.todayStr() ? 'Today' : esc(C.parseYmd(d).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }))}</b><button class="btn ghost sm" data-a="nextd" aria-label="Next day" ${d >= A.todayStr() ? 'disabled' : ''}>›</button></div>
      <div class="row" style="margin-top:6px">${A.seg('daytype', [['train', 'Training day'], ['rest', 'Rest day']], type)}</div>
      <div class="card"><div class="kv"><span>Calories</span><b>${Math.round(t.kcal)} / ${kGoal}</b></div>${meter(t.kcal, kGoal, t.kcal <= kGoal && t.kcal >= kGoal * 0.9)}
        <div class="kv"><span>Protein</span><b>${Math.round(t.p)} / ${pGoal} g</b></div>${meter(t.p, pGoal, t.p >= pGoal * 0.95)}
        <p class="hint">${Math.max(0, kGoal - Math.round(t.kcal))} kcal and ${Math.max(0, pGoal - Math.round(t.p))} g protein left${t.c || t.f ? ` · carbs ${Math.round(t.c)} g · fat ${Math.round(t.f)} g` : ''}</p>
        ${kg ? `<p class="hint">Protein ${(t.p / kg).toFixed(1)} g/kg today. Research: gains plateau around 1.6 g/kg, and up to 2.2 g/kg helps hold muscle on a cut (${Math.round(1.6 * kg)}–${Math.round(2.2 * kg)} g for you).</p>` : ''}</div>
      <h2>Add food</h2>
      <input id="fName" list="foodNames" placeholder="Food or meal" autocomplete="off"><datalist id="foodNames">${sf.map(x => `<option value="${esc(x.name)}">`).join('')}</datalist>
      <div class="grid3" style="margin-top:6px"><div><label for="fK">kcal</label><input id="fK" type="number" inputmode="numeric"></div><div><label for="fP">Protein g</label><input id="fP" type="number" inputmode="decimal"></div><div><label for="fC">Carbs / Fat g</label><div class="row"><input id="fC" type="number" inputmode="decimal" placeholder="C"><input id="fF" type="number" inputmode="decimal" placeholder="F"></div></div></div>
      <button class="btn red wide" data-a="addf" style="margin-top:10px">Add</button>
      ${sf.length ? `<p class="hint" style="margin-top:10px">One tap to re-add:</p><div class="chips">${sf.slice(0, 14).map(x => `<button data-qf="${esc(x.name)}">${esc(x.name)} <span class="hint">${Math.round(x.kcal)}/${Math.round(x.p)}g</span></button>`).join('')}</div>` : ''}
      <h2>Logged</h2><div class="list">${list.map(x => `<div class="li"><div><b>${esc(x.name)}</b><span class="hint">${Math.round(x.kcal || 0)} kcal · ${Math.round(x.p || 0)} g protein${x.c ? ' · ' + Math.round(x.c) + ' C' : ''}${x.f ? ' · ' + Math.round(x.f) + ' F' : ''}</span></div><button class="mini" data-delf="${esc(x.id)}">✕</button></div>`).join('') || '<p class="hint">Nothing logged for this day.</p>'}</div>
      <div class="row wrapgap" style="margin-top:8px"><button class="btn ghost sm" data-a="copyy">Copy yesterday</button></div>
      ${last7.length ? `<h2>Last 7 days</h2><div class="kv"><span>Avg calories</span><b>${Math.round(avg('kcal'))}</b></div><div class="kv"><span>Avg protein</span><b>${Math.round(avg('p'))} g</b></div><div class="kv"><span>Days logged</span><b>${last7.length}/7</b></div>` : ''}`;
    $('fName').addEventListener('change', e => { const x = sf.find(o => o.name.toLowerCase() === e.target.value.toLowerCase()); if (x) { $('fK').value = x.kcal || ''; $('fP').value = x.p || ''; $('fC').value = x.c || ''; $('fF').value = x.f || ''; } });
  }
  async function addFood(o, d) {
    const now = Date.now() + Math.random();
    await A.save('food', { id: 'f' + now, date: d || foodDate || A.todayStr(), ts: now, name: o.name, kcal: +o.kcal || 0, p: +o.p || 0, c: +o.c || 0, f: +o.f || 0 });
  }

  /* ---------- measurements ---------- */
  function measure() {
    const latest = {}; D.body.forEach(b => MEAS.forEach(([k]) => { if (b[k] && !latest[k]) latest[k] = { v: b[k], date: b.date }; }));
    const bf = latest.waist && latest.neck ? K.navyBf(latest.waist.v, latest.neck.v, +S.heightIn) : null;
    const key = A.ls.get('measKey', 'waist');
    const pts = D.body.filter(b => b[key]).slice(0, 40).reverse().map(b => ({ x: b.date.slice(5), b: b[key] }));
    const bfPts = D.body.filter(b => b.waist && b.neck).slice(0, 40).reverse().map(b => ({ x: b.date.slice(5), b: K.navyBf(b.waist, b.neck, +S.heightIn) }));
    box().innerHTML = `<h2>Tape measurements</h2><p class="hint">Inches, relaxed, same time of day. Every 1–2 weeks is plenty.</p>
      <div class="grid3">${MEAS.map(([k, l]) => `<div><label for="m_${k}">${l}</label><input id="m_${k}" type="number" inputmode="decimal" step="0.1" placeholder="${latest[k] ? latest[k].v : ''}"></div>`).join('')}<div><label for="mDate">Date</label><input type="date" id="mDate" value="${A.todayStr()}"></div></div>
      <button class="btn red wide" data-a="savem" style="margin-top:12px">Save measurements</button>
      ${bf ? `<div class="card"><p><b>Estimated body fat ${bf.toFixed(1)}%</b></p><p class="hint">US Navy tape method from waist, neck and height (${S.heightIn} in). It's ±3–4% against DEXA, so use it for the trend.</p></div>` : '<p class="hint">Log waist and neck to get a body-fat estimate.</p>'}
      ${bfPts.length > 1 ? `<h2>Body-fat estimate</h2>${A.lineChart(bfPts, { label: 'Body fat', goal: +S.goalBf || null, fmt: x => x.toFixed(1) + '%' })}` : ''}
      <h2>Trend</h2><select id="measKey">${MEAS.map(([k, l]) => `<option value="${k}" ${k === key ? 'selected' : ''}>${l}</option>`).join('')}</select><div class="chart">${A.lineChart(pts, { label: key, fmt: x => x.toFixed(1), empty: 'Two measurements and the chart appears.' })}</div>
      <div>${MEAS.filter(([k]) => latest[k]).map(([k, l]) => `<div class="kv"><span>${l}</span><b>${latest[k].v}″ <span class="hint">${esc(latest[k].date.slice(5))}</span></b></div>`).join('')}</div>`;
  }

  /* ---------- photos ---------- */
  function photos() {
    const ok = A.hasIdb();
    box().innerHTML = `<h2>Progress photos</h2><p class="hint">Stored only on this phone. Same light, same spot, same time of day: morning, before food.</p>
      ${A.chips('pose', [['front', 'Front'], ['side', 'Side'], ['back', 'Back']], A.ls.get('pose', 'front'))}
      <label class="btn red wide filebtn" style="margin-top:10px">${ok ? 'Take or choose photo' : 'Photos need IndexedDB'}<input type="file" id="phIn" accept="image/*" capture="environment" hidden ${ok ? '' : 'disabled'}></label>
      ${sel.length === 2 ? compare() : `<p class="hint" style="margin-top:10px">${D.photos.length ? 'Tap two photos to compare them side by side.' : ''}</p>`}
      <div class="photos">${D.photos.map(p => `<figure data-ph="${esc(p.id)}" class="${sel.includes(p.id) ? 'sel' : ''}"><img src="${photoUrl(p)}" alt="${esc(p.pose)} ${esc(p.date)}" loading="lazy"><figcaption>${esc(p.date.slice(5))} · ${esc(p.pose)}</figcaption></figure>`).join('')}</div>
      ${sel.length ? `<div class="row" style="margin-top:8px"><button class="btn ghost sm" data-a="clearsel">Clear selection</button>${sel.length === 1 ? '<button class="mini" data-a="delph">Delete selected</button>' : ''}</div>` : ''}`;
    $('phIn') && $('phIn').addEventListener('change', onPhoto);
  }
  function compare() {
    const [a, b] = sel.map(id => D.photos.find(p => p.id === id)).sort((x, y) => x.date < y.date ? -1 : 1);
    const wa = D.body.find(x => x.date === a.date && x.w), wb = D.body.find(x => x.date === b.date && x.w);
    return `<div class="compare" style="margin-top:10px"><figure style="margin:0"><img src="${photoUrl(a)}" alt="before"><figcaption class="hint">${esc(a.date)}${wa ? ' · ' + A.W(wa.w) + ' ' + A.U() : ''}</figcaption></figure><figure style="margin:0"><img src="${photoUrl(b)}" alt="after"><figcaption class="hint">${esc(b.date)}${wb ? ' · ' + A.W(wb.w) + ' ' + A.U() : ''}</figcaption></figure></div><p class="hint">${A.daysBetween(a.date, b.date)} days apart.</p>`;
  }
  async function onPhoto(e) {
    const file = e.target.files[0]; if (!file) return;
    try {
      const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file); });
      const scale = Math.min(1, 1440 / Math.max(img.width, img.height)), cv = document.createElement('canvas');
      cv.width = Math.round(img.width * scale); cv.height = Math.round(img.height * scale); cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      const blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.82));
      const now = Date.now();
      await A.save('photos', { id: 'p' + now, date: A.todayStr(), ts: now, pose: A.ls.get('pose', 'front'), blob });
      A.toast('Photo saved'); render();
    } catch (err) { A.toast('Could not save that photo'); }
  }

  /* ---------- DEXA ---------- */
  function dexa() {
    const list = D.dexa, U = A.U(), W1 = (v, d = 1) => (+C.toUnit(v, U).toFixed(d)).toString();
    const pts = list.slice().reverse().map(x => ({ x: x.date.slice(2, 7), b: +x.bf }));
    const [a, b] = list;
    box().innerHTML = `<h2>DEXA scans</h2><p class="hint">The gold standard for body composition. Every 8–10 weeks anchors your phase decisions.</p>
      <div class="grid2"><div><label for="dDate">Scan date</label><input type="date" id="dDate" value="${A.todayStr()}"></div><div><label for="dW">Total (${U})</label><input id="dW" type="number" inputmode="decimal" step="0.1"></div>
      <div><label for="dBf">Body fat %</label><input id="dBf" type="number" inputmode="decimal" step="0.1"></div><div><label for="dLean">Lean mass (${U})</label><input id="dLean" type="number" inputmode="decimal" step="0.1"></div>
      <div><label for="dFat">Fat mass (${U})</label><input id="dFat" type="number" inputmode="decimal" step="0.1"></div><div><label for="dVat">Visceral fat (${U})</label><input id="dVat" type="number" inputmode="decimal" step="0.01"></div></div>
      <details class="box"><summary>More from the report (optional)</summary><div class="grid2">
        <div><label for="dBone">Bone mass (${U})</label><input id="dBone" type="number" inputmode="decimal" step="0.1"></div><div><label for="dRmr">RMR (kcal)</label><input id="dRmr" type="number" inputmode="numeric"></div>
        <div><label for="dLmi">Lean mass index</label><input id="dLmi" type="number" inputmode="decimal" step="0.1"></div><div><label for="dAlmi">ALMI (kg/m²)</label><input id="dAlmi" type="number" inputmode="decimal" step="0.1"></div>
        <div><label for="dArms">Arms fat %</label><input id="dArms" type="number" inputmode="decimal" step="0.1"></div><div><label for="dTrunk">Trunk fat %</label><input id="dTrunk" type="number" inputmode="decimal" step="0.1"></div>
        <div><label for="dLegs">Legs fat %</label><input id="dLegs" type="number" inputmode="decimal" step="0.1"></div><div><label for="dBmd">Bone density (g/cm²)</label><input id="dBmd" type="number" inputmode="decimal" step="0.01"></div></div></details>
      <label for="dNotes">Where / notes</label><input id="dNotes"><button class="btn red wide" data-a="saved" style="margin-top:12px">Save scan</button>
      ${a && b ? `<div class="card"><p><b>Since ${esc(b.date)}</b></p><div class="kv"><span>Body fat</span><b>${(a.bf - b.bf > 0 ? '+' : '') + (a.bf - b.bf).toFixed(1)} pts</b></div>${a.lean && b.lean ? `<div class="kv"><span>Lean mass</span><b>${(a.lean - b.lean > 0 ? '+' : '') + W1(a.lean - b.lean)} ${U}</b></div>` : ''}${a.fat && b.fat ? `<div class="kv"><span>Fat mass</span><b>${(a.fat - b.fat > 0 ? '+' : '') + W1(a.fat - b.fat)} ${U}</b></div>` : ''}</div>` : ''}
      ${pts.length > 1 ? `<h2>Body fat %</h2>${A.lineChart(pts, { label: 'DEXA body fat', goal: +S.goalBf || null, fmt: x => x.toFixed(1) + '%' })}` : ''}
      <div class="list">${list.map(x => `<div class="li"><div><b>${esc(x.date)} · ${x.bf}%</b><span class="hint">${x.w ? W1(x.w) + ' ' + U : ''}${x.lean ? ' · lean ' + W1(x.lean) : ''}${x.fat ? ' · fat ' + W1(x.fat) : ''}${x.vat ? ' · VAT ' + W1(x.vat, 2) : ''}${x.bone ? ' · bone ' + W1(x.bone) : ''}${x.rmr ? ' · RMR ' + x.rmr : ''}${x.almi ? ' · ALMI ' + x.almi : ''}${x.region && x.region.trunk ? ' · arms/trunk/legs ' + [x.region.arms, x.region.trunk, x.region.legs].map(r => r ?? '–').join('/') + '%' : ''}${x.notes ? ' · ' + esc(x.notes) : ''}</span></div><button class="mini" data-deld="${esc(x.id)}">✕</button></div>`).join('') || '<p class="hint">No scans yet. Add your last DEXA as a baseline.</p>'}</div>`;
  }

  /* ---------- events ---------- */
  const v = $('v-body');
  v.addEventListener('change', e => { if (e.target.id === 'measKey') { A.ls.set('measKey', e.target.value); render(); } });
  v.addEventListener('click', async e => {
    const fig = e.target.closest('[data-ph]');
    if (fig) { const id = fig.dataset.ph; sel = sel.includes(id) ? sel.filter(x => x !== id) : [...sel, id].slice(-2); render(); return; }
    const b = e.target.closest('button'); if (!b) return;
    const sg = b.closest('[data-seg]');
    if (sg && sg.dataset.seg === 'bodyseg') { seg = b.dataset.sv; A.ls.set('bodySeg', seg); render(); return; }
    if (sg && sg.dataset.seg === 'daytype') { const o = A.ls.get('daytype', {}); o[foodDate || A.todayStr()] = b.dataset.sv; A.ls.set('daytype', o); render(); return; }
    const ch = b.closest('[data-chips]'); if (ch && ch.dataset.chips === 'pose') { A.ls.set('pose', b.dataset.cv); render(); return; }
    if (b.dataset.qf) { const x = savedFoods().find(o => o.name === b.dataset.qf); await addFood(x); A.toast(x.name + ' added'); render(); return; }
    if (b.dataset.delf) { await A.remove('food', b.dataset.delf); render(); return; }
    if (b.dataset.deld) { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Delete?'; return; } await A.remove('dexa', b.dataset.deld); render(); return; }
    const a = b.dataset.a;
    if (a === 'savew') {
      const val = $('bW').value; if (!val) { A.toast('Enter your weight'); return; }
      const d = $('bDate').value || A.todayStr(), prev = D.body.find(x => x.id === d) || {};
      await A.save('body', { ...prev, id: d, date: d, w: Math.round(A.fromU(val) * 10) / 10, ts: Date.now() }); A.toast('Weigh-in saved'); render();
      if (S.healthAuto && A.sendToHealth) A.sendToHealth({ type: 'weight', date: d, lb: Math.round(A.fromU(val) * 10) / 10 });
      return;
    }
    if (a === 'prevd') { foodDate = C.ymd(C.addDays(C.parseYmd(foodDate || A.todayStr()), -1)); render(); return; }
    if (a === 'nextd') { const n = C.ymd(C.addDays(C.parseYmd(foodDate || A.todayStr()), 1)); foodDate = n >= A.todayStr() ? null : n; render(); return; }
    if (a === 'addf') { const name = $('fName').value.trim(); if (!name || (!$('fK').value && !$('fP').value)) { A.toast('Enter a name and calories or protein'); return; } await addFood({ name, kcal: $('fK').value, p: $('fP').value, c: $('fC').value, f: $('fF').value }); A.toast(name + ' added'); render(); return; }
    if (a === 'copyy') { const d = foodDate || A.todayStr(), y = C.ymd(C.addDays(C.parseYmd(d), -1)), list = D.food.filter(f => f.date === y); if (!list.length) { A.toast('Nothing logged yesterday'); return; } for (const x of list) await addFood(x, d); A.toast('Copied ' + list.length + ' items'); render(); return; }
    if (a === 'savem') {
      const d = $('mDate').value || A.todayStr(), prev = D.body.find(x => x.id === d) || { id: d, date: d }, o = { ...prev, ts: Date.now() }; let n = 0;
      MEAS.forEach(([k]) => { const val = $('m_' + k).value; if (val) { o[k] = +val; n++; } });
      if (!n) { A.toast('Enter at least one measurement'); return; }
      await A.save('body', o); A.toast('Measurements saved'); render(); return;
    }
    if (a === 'clearsel') { sel = []; render(); return; }
    if (a === 'delph') { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Tap again to delete'; return; } await A.remove('photos', sel[0]); sel = []; render(); return; }
    if (a === 'saved') {
      const bf = +$('dBf').value; if (!bf) { A.toast('Enter body fat %'); return; }
      const num = id => $(id).value ? Math.round(A.fromU($(id).value) * 100) / 100 : null;
      const raw = id => $(id).value ? +$(id).value : null;
      await A.save('dexa', { id: 'd' + Date.now(), date: $('dDate').value || A.todayStr(), ts: Date.now(), w: num('dW'), bf, lean: num('dLean'), fat: num('dFat'), vat: num('dVat'), bone: num('dBone'), rmr: raw('dRmr'), lmi: raw('dLmi'), almi: raw('dAlmi'), bmd: raw('dBmd'), region: { arms: raw('dArms'), trunk: raw('dTrunk'), legs: raw('dLegs') }, notes: $('dNotes').value.trim() });
      A.toast('Scan saved'); render();
    }
  });
  A.register('body', { render, show: o => { if (o) { seg = o; A.ls.set('bodySeg', seg); } } });
})();
