/* Stats tab: lift progress, muscle heat map, weekly review, badges. */
(function () {
  'use strict';
  const A = App, { C, K, $, esc, cap, D, S } = A;
  let seg = A.ls.get('statsSeg', 'lifts'), reviewBack = 0;
  const ICON = { first: '🎯', w10: '💪', w50: '🏗️', w100: '💯', w250: '🏛️', s7: '🔥', s30: '⛓️', pr1: '⭐', pr25: '🌟', pr100: '🏆', c1: '❤️', c4: '🫀', c12: '🏊', run100: '🏃', bike500: '🚴', swim10: '🐟', padel10: '🎾', wt30: '⚖️', p7: '🍗', st10: '🧘', ph5: '📸', dexa2: '🩻' };

  function render() {
    const v = $('v-stats');
    v.innerHTML = A.seg('statseg', [['lifts', 'Lifts'], ['muscles', 'Muscles'], ['review', 'Review'], ['badges', 'Badges']], seg).replace('class="seg"', 'class="seg wide4"') + '<div id="statsIn"></div>';
    ({ lifts, muscles, review, badges })[seg]();
  }
  const box = () => $('statsIn');

  function lifts() {
    const names = [...new Set(D.sessions.filter(s => s.kind === 'lift').flatMap(s => (s.exercises || []).map(e => e.name)))].sort();
    if (!names.length) { box().innerHTML = '<p class="empty">Finish a workout and your progress shows up here.</p>'; return; }
    const cur = A.ls.get('statsEx', names[0]), name = names.includes(cur) ? cur : names[0];
    const h = K.historyFor(D.sessions, name).slice().reverse(), U = A.U();
    const weighted = h.some(x => K.bestOf(x.sets));
    const pts = h.map(x => ({ x: x.date.slice(5), b: weighted ? C.toUnit(K.bestOf(x.sets), U) : x.sets.reduce((t, s) => t + s.r, 0) }));
    const f = h[0], l = h[h.length - 1];
    const prs = names.map(n => { let best = null; K.historyFor(D.sessions, n).forEach(x => x.sets.forEach(s => { const v = K.e1rm(s.w, s.r, s.rir); if (v && (!best || v > best.v)) best = { v, s, date: x.date }; })); return best && { n, ...best }; }).filter(Boolean).sort((a, b) => b.v - a.v);
    box().innerHTML = `<h2>Lift progress</h2><select id="stEx">${names.map(n => `<option ${n === name ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
      <div class="chart">${A.lineChart(pts, { label: name, empty: 'One more session of this lift and the chart appears.' })}</div>
      <p class="hint">${weighted ? 'Estimated 1-rep max (counts reps left in the tank)' : 'Total reps'} · ${h.length} session${h.length > 1 ? 's' : ''}${K.isStalled(K.historyFor(D.sessions, name)) ? ' · <span class="warn">stalled</span>' : ''}</p>
      ${weighted && h.length > 1 ? `<div class="kv"><span>Change since first session</span><b>${K.bestOf(l.sets) >= K.bestOf(f.sets) ? '+' : ''}${A.W(K.bestOf(l.sets) - K.bestOf(f.sets))} ${U} (${((K.bestOf(l.sets) / K.bestOf(f.sets) - 1) * 100).toFixed(1)}%)</b></div>` : ''}
      <button class="btn ghost sm" data-a="info" style="margin-top:6px">Details and how-to</button>
      <h2>Personal records</h2>${prs.map(p => `<div class="kv"><span>${esc(p.n)} <span class="hint">${esc(p.date.slice(5))}</span></span><b>${A.W(p.s.w)}×${p.s.r} <span class="hint">(${A.W(p.v)})</span></b></div>`).join('') || '<p class="hint">Weighted lifts show up here.</p>'}`;
  }

  function muscles() {
    const lib = A.lib(), ws = C.weekStart(A.today());
    const weeks = [4, 3, 2, 1, 0].map(i => { const a = C.addDays(ws, -7 * i); return { label: i ? C.ymd(a).slice(5) : 'This wk', vol: K.muscleVolume(D.sessions, a, C.addDays(a, 6), lib) }; });
    const all = [...new Set([...K.MAJOR, ...weeks.flatMap(w => Object.keys(w.vol))])].filter(m => K.MAJOR.includes(m) || weeks.some(w => (w.vol[m] || 0) >= 2));
    const cell = n => `<span class="c ${n ? 'v-' + K.volBand(n) : 'v-none'}">${n ? Math.round(n * 2) / 2 : '·'}</span>`;
    box().innerHTML = `<h2>Muscle heat map</h2><p class="hint">Hard sets per muscle per week. Main muscle counts 1, helper muscles ½ (research-based fractional counting).</p>
      <div class="heat"><span></span>${weeks.map(w => `<span class="hd">${esc(w.label)}</span>`).join('')}
      ${all.map(m => `<span class="m">${esc(cap(m))}</span>${weeks.map(w => cell(w.vol[m] || 0)).join('')}`).join('')}</div>
      <div class="row wrapgap" style="margin-top:10px;font-size:12px"><span class="c v-low" style="padding:2px 8px;border-radius:4px">&lt;6 low</span><span class="c v-building" style="padding:2px 8px;border-radius:4px">6–10 building</span><span class="c v-good" style="padding:2px 8px;border-radius:4px">10–20 productive</span><span class="c v-high" style="padding:2px 8px;border-radius:4px">20+ diminishing</span></div>
      ${lib ? '' : '<p class="hint">Loading the library for muscle data…</p>'}`;
  }

  function review() {
    const ws = C.addDays(C.weekStart(A.today()), -7 * reviewBack), r = K.weekSummary(D, ws, A.lib());
    const prev = K.weekSummary(D, C.addDays(ws, -7), A.lib());
    const delta = (a, b, f = x => Math.round(x)) => b ? ` <span class="hint">(${a - b >= 0 ? '+' : ''}${f(a - b)})</span>` : '';
    const topM = Object.entries(r.volume).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([m, n]) => cap(m) + ' ' + Math.round(n));
    const lowM = K.MAJOR.filter(m => (r.volume[m] || 0) < 10).map(cap);
    box().innerHTML = `<div class="row between" style="margin-top:10px"><button class="btn ghost sm" data-a="wprev">‹</button><b>${esc(r.from.slice(5))} – ${esc(r.to.slice(5))}</b><button class="btn ghost sm" data-a="wnext" ${reviewBack ? '' : 'disabled'}>›</button></div>
      <h2>Training</h2>
      <div class="kv"><span>Days trained</span><b>${r.trainedDays}/7${delta(r.trainedDays, prev.trainedDays)}</b></div>
      <div class="kv"><span>Workouts</span><b>${r.lifts}${delta(r.lifts, prev.lifts)}</b></div>
      <div class="kv"><span>Working sets</span><b>${r.sets}${delta(r.sets, prev.sets)}</b></div>
      <div class="kv"><span>Volume lifted</span><b>${Math.round(C.toUnit(r.tonnage, A.U())).toLocaleString()} ${A.U()}</b></div>
      <div class="kv"><span>PRs</span><b>${r.prs}</b></div>
      ${topM.length ? `<div class="kv"><span>Most trained</span><b>${esc(topM.join(', '))}</b></div>` : ''}
      ${r.sets && lowM.length ? `<div class="kv"><span>Under 10 sets</span><b>${esc(lowM.join(', '))}</b></div>` : ''}
      <h2>Cardio</h2>
      <div class="kv"><span>Total</span><b>${(r.cardioMin / 60).toFixed(1)} h of ${(S.cardioGoal / 60).toFixed(1)}${delta(r.cardioMin / 60, prev.cardioMin / 60, x => x.toFixed(1))}</b></div>
      ${Object.entries(r.byType).map(([t, o]) => `<div class="kv"><span>${esc(t)}</span><b>${o.n}× · ${Math.round(o.min)} min${o.km ? ' · ' + A.distText(t, o.km) : ''}</b></div>`).join('')}
      <div class="kv"><span>Stretching</span><b>${r.stretchMin} min</b></div>
      <h2>Body and fuel</h2>
      <div class="kv"><span>Avg weight</span><b>${r.wNow ? A.W(r.wNow) + ' ' + A.U() : '–'}${r.wNow && r.wPrev ? ` <span class="hint">(${r.wNow - r.wPrev > 0 ? '+' : ''}${A.W(r.wNow - r.wPrev)})</span>` : ''}</b></div>
      <div class="kv"><span>Avg calories</span><b>${r.kcal ? Math.round(r.kcal) : '–'}${r.foodDays ? ` <span class="hint">(${r.foodDays} days logged)</span>` : ''}</b></div>
      <div class="kv"><span>Avg protein</span><b>${r.prot ? Math.round(r.prot) + ' g' : '–'}</b></div>
      <div class="kv"><span>Avg sleep / energy</span><b>${r.sleep ? r.sleep.toFixed(1) + ' h' : '–'} / ${r.energy ? r.energy.toFixed(1) + '/5' : '–'}</b></div>`;
  }

  function badges() {
    const list = K.badges({ ...D, photoCount: D.photos.length }, S), got = list.filter(b => b.got).length;
    box().innerHTML = `<h2>Badges · ${got}/${list.length}</h2><div class="badges">${list.map(b => `<div class="badge ${b.got ? 'got' : ''}"><span class="ic">${ICON[b.id] || '🏅'}</span><b>${esc(b.name)}</b>${esc(b.desc)}${b.got ? '' : `<div class="meter"><i style="width:${b.have / b.need * 100}%"></i></div><span class="hint">${Math.floor(b.have)}/${b.need}</span>`}</div>`).join('')}</div>`;
  }

  const v = $('v-stats');
  v.addEventListener('change', e => { if (e.target.id === 'stEx') { A.ls.set('statsEx', e.target.value); render(); } });
  v.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const sg = b.closest('[data-seg]'); if (sg) { seg = b.dataset.sv; A.ls.set('statsSeg', seg); render(); return; }
    if (b.dataset.a === 'info') A.infoSheet($('stEx').value);
    if (b.dataset.a === 'wprev') { reviewBack++; render(); }
    if (b.dataset.a === 'wnext') { reviewBack = Math.max(0, reviewBack - 1); render(); }
  });
  A.register('stats', { render });
  A.onLib.push(() => { if (A.view() === 'stats') render(); });
})();
