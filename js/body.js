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
    $('v-body').innerHTML = A.seg('bodyseg', [['weight', 'Weight'], ['food', 'Food'], ['measure', 'Tape'], ['photos', 'Photos'], ['dexa', 'DEXA']], seg) + '<div id="bodyIn"></div>';
    ({ weight, food, measure, photos, dexa })[seg]();
  }
  const box = () => $('bodyIn');
  const signed = (v, d = 1) => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(d);

  /* ---------- weight ---------- */
  function weight() {
    const a = C.avg7(D.body, A.today()), rate = C.weeklyRate(D.body, A.today()), U = A.U(), last = D.body.filter(b => b.w);
    const lines = []; let change = '';
    if (a != null) {
      const pct = rate != null ? rate / a * 100 : null;
      if (rate != null) change = `<p style="margin-top:4px"><span class="pill">${signed(C.toUnit(rate, U)) || '0.0'} ${U}</span>vs last week</p>`;
      if (S.goalW && S.goalDate) {
        const weeks = (C.parseYmd(S.goalDate) - A.today()) / (7 * 864e5), need = a - S.goalW;
        if (need <= 0) lines.push('<span class="good">At or below your goal weight</span>');
        else if (weeks > 0) { const per = need / weeks, on = rate != null && -rate >= per * 0.85; lines.push(`${A.BW(need)} ${U} to go by ${esc(A.fmtDate(S.goalDate))}, which needs ${C.toUnit(per, U).toFixed(1)} ${U} a week${rate != null ? (on ? '. <span class="good">On pace</span>' : '. <span class="warn">Behind pace</span>') : ''}`); }
      }
      if (pct != null && pct < -1) lines.push('You\'re losing more than 1% a week. 0.5 to 1% keeps the most muscle, so consider eating a little more.');
      else if (pct != null && pct > -0.25 && S.goalW && a > S.goalW) lines.push('Weight has barely moved. If that holds for 2 weeks, trim about 150 to 200 kcal a day.');
    }
    const tr = C.trend(D.body).slice(-60);
    const scan = D.dexa[0];
    box().innerHTML = `${A.heroCard({
      left: a != null || !last.length ? '7-day average' : 'Last weigh-in, ' + A.fmtDate(last[0].date), right: S.goalW ? `Goal ${A.W(S.goalW)} ${U}` : '', fig: a != null ? A.BW(a) : last.length ? A.BW(last[0].w) : '', unit: U,
      body: `${last.length ? `${change}<div class="chart">${A.lineChart(tr.map(t => ({ x: A.fmtDate(t.date), a: C.toUnit(t.w, U), b: C.toUnit(t.avg, U) })), { hero: true, h: 150, label: 'Weight, 7-day average', goal: S.goalW ? C.toUnit(S.goalW, U) : null, empty: 'One more weigh-in and the trend appears.' })}</div>` : '<strong class="big">No weigh-ins yet</strong><p>Weigh in each morning before food.</p>'}<button class="btn wide" data-a="weigh">Weigh in</button>`
    })}
      ${lines.length ? `<div class="card">${lines.map((l, i) => `<p class="hint"${i ? ' style="margin-top:8px"' : ''}>${l}</p>`).join('')}</div>` : ''}
      <div data-seg="bodyseg">${foodCard(A.todayStr(), '<button class="btn ghost wide" data-sv="food">Open food log</button>')}
        ${scan ? `<div class="list"><button class="li" data-sv="dexa"><span><b>DEXA scan</b><span class="hint">${esc(A.fmtDate(scan.date))}</span></span><span class="figure" style="font-size:32px;line-height:40px">${esc(scan.bf)}<small>%</small></span></button></div>` : ''}</div>
      ${last.length ? `
      <details class="more"><summary>Daily weigh-ins</summary>${last.slice(0, 30).map(b => `<div class="kv"><span>${esc(A.fmtDate(b.date))}</span><b>${A.BW(b.w)} ${U}</b></div>`).join('')}</details>` : ''}`;
  }
  A.weighSheet = () => {
    const last = D.body.find(b => b.w);
    A.openSheet('Weigh in', `<label for="bW">Weight (${A.U()})</label><input type="number" id="bW" inputmode="decimal" step="0.1" min="0" placeholder="${last ? A.BW(last.w) : ''}" style="font-size:28px;min-height:64px">
      <label for="bDate">Date</label><input type="date" id="bDate" value="${A.todayStr()}" max="${A.todayStr()}"><button class="btn wide" data-a="savew">Save weigh-in</button>`, async ev => {
      if (!ev.target.closest('[data-a=savew]')) return;
      const val = +$('bW').value; if (!(val > 0)) { A.toast('Enter your weight'); return; }
      const d = $('bDate').value || A.todayStr(), prev = D.body.find(x => x.id === d) || {}, lb = Math.round(A.fromU(val) * 10) / 10;
      try { await A.save('body', { ...prev, id: d, date: d, w: lb, ts: Date.now() }); } catch (err) { A.toast('Could not save. Try again.'); return; }
      A.closeSheet(); A.toast('Weigh-in saved'); A.refresh();
      if (S.healthAuto && A.sendToHealth) A.sendToHealth({ type: 'weight', date: d, lb });
    });
    $('bW').focus();
  };

  /* ---------- food ---------- */
  const dayType = d => { const o = A.ls.get('daytype', {}); if (o[d]) return o[d]; return D.sessions.some(s => s.date === d && (s.kind === 'lift' || (s.kind === 'cardio' && (s.sec || s.min * 60) >= 1800))) ? 'train' : 'rest'; };
  A.kcalGoal = d => +(dayType(d) === 'train' ? S.kcalTrain : S.kcalRest) || 0;
  function savedFoods() {
    const m = new Map(); D.food.forEach(f => { const k = f.name.toLowerCase(); const o = m.get(k); if (!o) m.set(k, { ...f, n: 1 }); else o.n++; });
    return [...m.values()].sort((a, b) => b.n - a.n);
  }
  /** Calories on the gauge and protein on a bar, for one day. */
  function foodCard(d, end) {
    const list = D.food.filter(f => f.date === d), sum = k => Math.round(list.reduce((a, x) => a + (+x[k] || 0), 0)), kcal = sum('kcal'), prot = sum('p'), goal = A.kcalGoal(d), pGoal = +S.proteinGoal || 0;
    return `<div class="card"><div class="row between"><h2>Food</h2><span class="hint">${kcal.toLocaleString()} of ${goal.toLocaleString()} kcal</span></div>
      ${A.gauge(goal ? kcal / goal : 0, Math.abs(goal - kcal).toLocaleString(), kcal > goal ? 'calories over' : 'calories left')}
      <div class="row between" style="margin:16px 0 8px"><span class="hint">Protein</span><span><b>${prot}</b><span class="hint"> of ${pGoal} g</span></span></div><div class="meter"><i style="width:${pGoal ? Math.min(100, prot / pGoal * 100) : 0}%"></i></div>${(() => { const h = D.checkins.find(c => c.date === d), out = h && (h.active || 0) + (h.resting || 0); return out ? `<div class="row between" style="margin-top:12px"><span class="hint">Burned (Apple Health)</span><span><b>${out.toLocaleString()}</b><span class="hint"> kcal, ${kcal - out > 0 ? '+' : ''}${(kcal - out).toLocaleString()} net</span></span></div>` : ''; })()}${end}</div>`;
  }
  function food() {
    const d = foodDate || A.todayStr(), list = D.food.filter(f => f.date === d).sort((a, b) => a.ts - b.ts);
    const t = { kcal: 0, p: 0, c: 0, f: 0 }; list.forEach(x => { t.kcal += +x.kcal || 0; t.p += +x.p || 0; t.c += +x.c || 0; t.f += +x.f || 0; });
    const type = dayType(d);
    const bw = C.avg7(D.body, A.today()) || (D.body.find(b => b.w) || {}).w, kg = bw ? bw / C.KG : null;
    const last7 = [...Array(7)].map((_, i) => C.ymd(C.addDays(A.today(), -i))).filter(x => D.food.some(f => f.date === x));
    const avg = k => last7.length ? last7.reduce((s, x) => s + D.food.filter(f => f.date === x).reduce((a, f) => a + (+f[k] || 0), 0), 0) / last7.length : null;
    box().innerHTML = `
      <div class="row between"><button class="icon" data-a="prevd" aria-label="Previous day">${A.icon('left')}</button><b>${d === A.todayStr() ? 'Today' : esc(A.fmtDate(d))}</b><button class="icon" data-a="nextd" aria-label="Next day" ${d >= A.todayStr() ? 'disabled style="opacity:.3"' : ''}>${A.icon('right')}</button></div>
      ${foodCard(d, `${t.c || t.f ? `<p class="hint" style="margin-top:12px">Carbs ${Math.round(t.c)} g, fat ${Math.round(t.f)} g</p>` : ''}<button class="btn wide" data-a="addfood" style="margin-top:16px">Add food</button>`)}
      <div class="list gap">${list.map(x => `<div class="li"><span><b>${esc(x.name)}</b><span class="hint">${Math.round(x.kcal || 0)} kcal, ${Math.round(x.p || 0)} g protein${x.c ? ', ' + Math.round(x.c) + ' g carbs' : ''}${x.f ? ', ' + Math.round(x.f) + ' g fat' : ''}</span></span><button class="icon" data-delf="${esc(x.id)}" aria-label="Remove ${esc(x.name)}">${A.icon('close')}</button></div>`).join('') || '<p class="empty">No food logged for this day.</p>'}</div>
      <details class="more"><summary><span>Targets and averages</span></summary>
        ${A.seg('daytype', [['train', 'Training day'], ['rest', 'Rest day']], type)}
        ${last7.length ? `<div class="kv"><span>Average calories, last 7 days</span><b>${Math.round(avg('kcal')).toLocaleString()}</b></div><div class="kv"><span>Average protein</span><b>${Math.round(avg('p'))} g</b></div><div class="kv"><span>Days logged</span><b>${last7.length} of 7</b></div>` : ''}
        ${kg ? `<p class="hint" style="margin-top:12px">Today is ${(t.p / kg).toFixed(1)} g of protein per kg. Muscle gain levels off around 1.6, and up to 2.2 helps on a cut. For you that's ${Math.round(1.6 * kg)} to ${Math.round(2.2 * kg)} g.</p>` : ''}</details>`;
  }
  /** Saved foods add with one tap and keep the sheet open, so a meal is a few taps. */
  A.foodSheet = d => {
    const sf = savedFoods(), y = C.ymd(C.addDays(C.parseYmd(d), -1)), yList = D.food.filter(f => f.date === y);
    const field = (id, l) => `<div><label for="${id}">${l}</label><input id="${id}" type="number" inputmode="decimal" min="0"></div>`;
    A.openSheet('Add food', `${sf.length ? `<p class="hint" style="margin-bottom:8px">Tap to add again</p><div class="chips">${sf.slice(0, 10).map(x => `<button data-qf="${esc(x.name)}">${esc(x.name)} <span class="hint">${Math.round(x.kcal)}</span></button>`).join('')}</div>` : ''}
      ${yList.length ? `<button class="link" data-a="copyy">Copy all ${yList.length} from the day before</button>` : ''}
      <label for="fName">New food or meal</label><input id="fName" list="foodNames" autocomplete="off"><datalist id="foodNames">${sf.map(x => `<option value="${esc(x.name)}">`).join('')}</datalist>
      <div class="grid2">${field('fK', 'Calories')}${field('fP', 'Protein (g)')}${field('fC', 'Carbs (g), optional')}${field('fF', 'Fat (g), optional')}</div>
      <button class="btn wide" data-a="addf">Add food</button>`, async ev => {
      const b = ev.target.closest('button'); if (!b) return;
      try {
        if (b.dataset.qf) { const x = sf.find(o => o.name === b.dataset.qf); await addFood(x, d); A.toast(x.name + ' added'); A.renderView(); }
        if (b.dataset.a === 'copyy') { for (const x of yList) await addFood(x, d); A.closeSheet(); A.toast('Copied ' + yList.length + ' items'); A.renderView(); }
        if (b.dataset.a === 'addf') {
          const name = $('fName').value.trim(); if (!name || (!$('fK').value && !$('fP').value)) { A.toast('Enter a name and calories or protein'); return; }
          await addFood({ name, kcal: $('fK').value, p: $('fP').value, c: $('fC').value, f: $('fF').value }, d); A.closeSheet(); A.toast(name + ' added'); A.renderView();
        }
      } catch (err) { A.toast('Could not save. Try again.'); }
    });
    $('fName').addEventListener('change', e => { const x = sf.find(o => o.name.toLowerCase() === e.target.value.toLowerCase()); if (x) { $('fK').value = x.kcal || ''; $('fP').value = x.p || ''; $('fC').value = x.c || ''; $('fF').value = x.f || ''; } });
  };
  async function addFood(o, d) {
    const now = Date.now() + Math.random();
    await A.save('food', { id: 'f' + now, date: d || foodDate || A.todayStr(), ts: now, name: o.name, kcal: +o.kcal || 0, p: +o.p || 0, c: +o.c || 0, f: +o.f || 0 });
  }

  /* ---------- measurements ---------- */
  function measure() {
    const latest = {}; D.body.forEach(b => MEAS.forEach(([k]) => { if (b[k] && !latest[k]) latest[k] = { v: b[k], date: b.date }; }));
    const bf = latest.waist && latest.neck ? K.navyBf(latest.waist.v, latest.neck.v, +S.heightIn) : null;
    const key = A.ls.get('measKey', 'waist');
    const pts = D.body.filter(b => b[key]).slice(0, 40).reverse().map(b => ({ x: A.fmtDate(b.date), b: b[key] }));
    const bfPts = D.body.filter(b => b.waist && b.neck).slice(0, 40).reverse().map(b => ({ x: A.fmtDate(b.date), b: K.navyBf(b.waist, b.neck, +S.heightIn) }));
    const have = MEAS.filter(([k]) => latest[k]);
    box().innerHTML = `${A.heroCard({ left: 'Estimated body fat', right: S.goalBf ? `Goal ${S.goalBf}%` : '', fig: bf ? bf.toFixed(1) : '', unit: '%', body: `${bf ? '' : '<strong class="big">Not measured yet</strong>'}<p class="hint">${bf ? 'From waist, neck and height. It can be 3 to 4 points off a DEXA scan, so follow the trend.' : 'Measure your waist and neck to get an estimate. Every 1 to 2 weeks is plenty.'}</p>${bfPts.length > 1 ? `<div class="chart">${A.lineChart(bfPts, { hero: true, h: 140, label: 'Body fat', goal: +S.goalBf || null, fmt: x => x.toFixed(1) })}</div>` : ''}<button class="btn wide" data-a="tape">Add measurements</button>` })}
      ${have.length ? `<div class="card"><h2 style="margin-bottom:12px">Trend</h2><select id="measKey" aria-label="Measurement">${MEAS.map(([k, l]) => `<option value="${k}" ${k === key ? 'selected' : ''}>${l}</option>`).join('')}</select><div class="chart">${A.lineChart(pts, { label: key, fmt: x => x.toFixed(1), empty: 'Two measurements and the chart appears.' })}</div></div>
      <h2>Latest</h2><div class="list">${have.map(([k, l]) => `<div class="kv"><span>${l}</span><b>${latest[k].v} in<span class="hint">, ${esc(A.fmtDate(latest[k].date))}</span></b></div>`).join('')}</div>` : ''}`;
  }
  function tapeSheet() {
    A.openSheet('Add measurements', `<p class="hint">In inches, relaxed, at the same time of day. Fill in any you like.</p><div class="grid2">${MEAS.map(([k, l]) => { const p = D.body.find(b => b[k]); return `<div><label for="m_${k}">${l}</label><input id="m_${k}" type="number" inputmode="decimal" step="0.1" min="0" placeholder="${p ? p[k] : ''}"></div>`; }).join('')}<div><label for="mDate">Date</label><input type="date" id="mDate" value="${A.todayStr()}"></div></div>
      <button class="btn wide" data-a="savem">Save measurements</button>`, async ev => {
      if (!ev.target.closest('[data-a=savem]')) return;
      const d = $('mDate').value || A.todayStr(), o = { ...(D.body.find(x => x.id === d) || { id: d, date: d }), ts: Date.now() }; let n = 0;
      MEAS.forEach(([k]) => { const val = +$('m_' + k).value; if (val > 0) { o[k] = val; n++; } });
      if (!n) { A.toast('Enter at least one measurement'); return; }
      try { await A.save('body', o); } catch (err) { A.toast('Could not save. Try again.'); return; }
      A.closeSheet(); A.toast('Measurements saved'); render();
    });
  }

  /* ---------- photos ---------- */
  function photos() {
    const ok = A.hasIdb();
    box().innerHTML = `${A.seg('pose', [['front', 'Front'], ['side', 'Side'], ['back', 'Back']], A.ls.get('pose', 'front'))}
      <label class="btn wide filebtn">${ok ? 'Take or choose photo' : 'Photos need browser storage'}<input type="file" id="phIn" accept="image/*" style="position:absolute;opacity:0;width:1px;min-height:0;height:1px" ${ok ? '' : 'disabled'}></label>
      <p class="hint" style="margin-top:8px">${D.photos.length > 1 ? 'Tap two photos to compare them.' : 'Use the same light, spot and time of day.'} Photos stay on this phone.</p>
      ${sel.length === 2 ? compare() : ''}
      <div class="photos">${D.photos.map(p => `<button data-ph="${esc(p.id)}" aria-pressed="${sel.includes(p.id)}"><img src="${photoUrl(p)}" alt="${esc(p.pose)}, ${esc(A.fmtDate(p.date))}" loading="lazy"><span class="hint">${esc(A.fmtDate(p.date))}</span></button>`).join('')}</div>
      ${sel.length ? `<div class="row between"><button class="link" data-a="clearsel">Clear selection</button>${sel.length === 1 ? '<button class="link warn" data-a="delph">Delete photo</button>' : ''}</div>` : ''}`;
    $('phIn') && $('phIn').addEventListener('change', onPhoto);
  }
  function compare() {
    const [a, b] = sel.map(id => D.photos.find(p => p.id === id)).sort((x, y) => x.date < y.date ? -1 : 1);
    const wa = D.body.find(x => x.date === a.date && x.w), wb = D.body.find(x => x.date === b.date && x.w);
    const fig = (p, w) => `<figure><img src="${photoUrl(p)}" alt="${esc(p.pose)}, ${esc(A.fmtDate(p.date))}"><figcaption class="hint">${esc(A.fmtDate(p.date))}${w ? ', ' + A.BW(w.w) + ' ' + A.U() : ''}</figcaption></figure>`;
    return `<div class="compare">${fig(a, wa)}${fig(b, wb)}</div><p class="hint" style="margin-top:4px">${A.daysBetween(a.date, b.date)} days apart</p>`;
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
    const pts = list.slice().reverse().map(x => ({ x: A.fmtDate(x.date), b: +x.bf })), [a, b] = list;
    const change = (l, k, unit, f) => a[k] && b[k] ? `<div class="kv"><span>${l}</span><b>${signed(f ? C.toUnit(a[k] - b[k], U) : a[k] - b[k])} ${unit}</b></div>` : '';
    const facts = x => [['Total', x.w && W1(x.w) + ' ' + U], ['Lean mass', x.lean && W1(x.lean) + ' ' + U], ['Fat mass', x.fat && W1(x.fat) + ' ' + U], ['Visceral fat', x.vat && W1(x.vat, 2) + ' ' + U], ['Bone mass', x.bone && W1(x.bone) + ' ' + U], ['Resting metabolism', x.rmr && x.rmr + ' kcal'], ['Lean mass index', x.lmi], ['ALMI', x.almi && x.almi + ' kg/m²'], ['Bone density', x.bmd && x.bmd + ' g/cm²'], ['Arms fat', x.region && x.region.arms && x.region.arms + '%'], ['Trunk fat', x.region && x.region.trunk && x.region.trunk + '%'], ['Legs fat', x.region && x.region.legs && x.region.legs + '%'], ['Notes', x.notes]].filter(([, val]) => val).map(([l, val]) => `<div class="kv"><span>${l}</span><b>${esc(val)}</b></div>`).join('');
    box().innerHTML = `${A.heroCard({ left: a ? 'Body fat, ' + A.fmtDate(a.date) : 'Body fat', right: S.goalBf ? `Goal ${S.goalBf}%` : '', fig: a ? a.bf : '', unit: '%', body: `${a ? '' : '<strong class="big">No scans yet</strong><p>Add your last DEXA scan as a baseline. Every 8 to 10 weeks is enough.</p>'}${pts.length > 1 ? `<div class="chart">${A.lineChart(pts, { hero: true, h: 140, label: 'DEXA body fat', goal: +S.goalBf || null, fmt: x => x.toFixed(1) })}</div>` : ''}<button class="btn wide" data-a="scan">Add scan</button>` })}
      ${a && b ? `<h2>Since ${esc(A.fmtDate(b.date))}</h2><div class="list">${change('Body fat', 'bf', 'points')}${change('Lean mass', 'lean', U, 1)}${change('Fat mass', 'fat', U, 1)}</div>` : ''}
      ${list.length ? `<h2>Scans</h2>${list.map(x => `<details class="more"><summary><span>${esc(A.fmtDate(x.date))}</span><span class="hint">${esc(x.bf)}%</span></summary>${facts(x)}<button class="link warn" data-deld="${esc(x.id)}">Delete scan</button></details>`).join('')}` : ''}`;
  }
  function scanSheet() {
    const U = A.U(), field = (id, l) => `<div><label for="${id}">${l}</label><input id="${id}" type="number" inputmode="decimal" step="any" min="0"></div>`;
    A.openSheet('Add scan', `<div class="grid2"><div><label for="dDate">Scan date</label><input type="date" id="dDate" value="${A.todayStr()}"></div>${field('dBf', 'Body fat %')}${field('dW', `Total (${U})`)}${field('dLean', `Lean mass (${U})`)}${field('dFat', `Fat mass (${U})`)}${field('dVat', `Visceral fat (${U})`)}</div>
      <details class="more"><summary>More from the report</summary><div class="grid2">${field('dBone', `Bone mass (${U})`)}${field('dRmr', 'Resting kcal (RMR)')}${field('dLmi', 'Lean mass index')}${field('dAlmi', 'ALMI (kg/m²)')}${field('dArms', 'Arms fat %')}${field('dTrunk', 'Trunk fat %')}${field('dLegs', 'Legs fat %')}${field('dBmd', 'Bone density (g/cm²)')}</div>
      <label for="dNotes">Where and notes</label><input id="dNotes"></details><button class="btn wide" data-a="saved">Save scan</button>`, async ev => {
      if (!ev.target.closest('[data-a=saved]')) return;
      const bf = +$('dBf').value; if (!(bf > 0)) { A.toast('Enter body fat %'); return; }
      const num = id => $(id).value ? Math.round(A.fromU($(id).value) * 100) / 100 : null, raw = id => $(id).value ? +$(id).value : null;
      try { await A.save('dexa', { id: 'd' + Date.now(), date: $('dDate').value || A.todayStr(), ts: Date.now(), w: num('dW'), bf, lean: num('dLean'), fat: num('dFat'), vat: num('dVat'), bone: num('dBone'), rmr: raw('dRmr'), lmi: raw('dLmi'), almi: raw('dAlmi'), bmd: raw('dBmd'), region: { arms: raw('dArms'), trunk: raw('dTrunk'), legs: raw('dLegs') }, notes: $('dNotes').value.trim() }); }
      catch (err) { A.toast('Could not save. Try again.'); return; }
      A.closeSheet(); A.toast('Scan saved'); render();
    });
  }

  /* ---------- events ---------- */
  const v = $('v-body');
  v.addEventListener('change', e => { if (e.target.id === 'measKey') { A.ls.set('measKey', e.target.value); render(); } });
  v.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.ph) { const id = b.dataset.ph; sel = sel.includes(id) ? sel.filter(x => x !== id) : [...sel, id].slice(-2); render(); return; }
    const sg = b.closest('[data-seg]'), kind = sg && sg.dataset.seg;
    if (kind === 'bodyseg') { seg = b.dataset.sv; A.ls.set('bodySeg', seg); render(); return; }
    if (kind === 'daytype') { A.ls.set('daytype', { ...A.ls.get('daytype', {}), [foodDate || A.todayStr()]: b.dataset.sv }); render(); return; }
    if (kind === 'pose') { A.ls.set('pose', b.dataset.sv); render(); return; }
    if (b.dataset.delf) { await A.remove('food', b.dataset.delf); render(); return; }
    const a = b.dataset.a, sure = t => { if (b.dataset.sure) return true; b.dataset.sure = 1; b.textContent = t; return false; };
    if (b.dataset.deld) { if (sure('Tap again to delete')) { await A.remove('dexa', b.dataset.deld); render(); } return; }
    if (a === 'weigh') A.weighSheet();
    if (a === 'addfood') A.foodSheet(foodDate || A.todayStr());
    if (a === 'tape') tapeSheet();
    if (a === 'scan') scanSheet();
    if (a === 'prevd') { foodDate = C.ymd(C.addDays(C.parseYmd(foodDate || A.todayStr()), -1)); render(); }
    if (a === 'nextd') { const n = C.ymd(C.addDays(C.parseYmd(foodDate || A.todayStr()), 1)); foodDate = n >= A.todayStr() ? null : n; render(); }
    if (a === 'clearsel') { sel = []; render(); }
    if (a === 'delph' && sure('Tap again to delete')) { await A.remove('photos', sel[0]); sel = []; render(); }
  });
  A.register('body', { render, head: () => ({ title: 'Body', sub: A.today().toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' }) }), show: o => { if (o) { seg = o; A.ls.set('bodySeg', seg); } } });
})();
