/* Progress tab: week, lifts, muscles, cardio, history and badges. Nothing is logged here. */
(function () {
  'use strict';
  const A = App, { C, K, $, esc, cap, D, S } = A;
  const SEGS = [['muscles', 'Muscles'], ['lifts', 'Lifts'], ['cardio', 'Cardio'], ['week', 'Week'], ['history', 'History']];
  const known = s => s === 'badges' || SEGS.some(([k]) => k === s);
  let seg = A.ls.get('statsSeg', 'muscles'), reviewBack = 0;
  if (!known(seg)) seg = 'muscles';

  function render() {
    $('v-stats').innerHTML = A.seg('statseg', SEGS, seg === 'badges' ? 'week' : seg) + '<div id="statsIn"></div>';
    ({ week, lifts, muscles, cardio: () => A.cardioStats(box()), history, badges })[seg]();
  }
  const box = () => $('statsIn');

  function lifts() {
    const names = [...new Set(D.sessions.filter(s => s.kind === 'lift').flatMap(s => (s.exercises || []).map(e => e.name)))].sort();
    if (!names.length) { box().innerHTML = '<p class="empty">Finish a workout and your progress shows up here.</p>'; return; }
    const cur = A.ls.get('statsEx', names[0]), name = names.includes(cur) ? cur : names[0];
    const h = K.historyFor(D.sessions, name).slice().reverse(), U = A.U();
    const weighted = h.some(x => K.bestOf(x.sets));
    const pts = h.map(x => ({ x: A.fmtDate(x.date), b: weighted ? C.toUnit(K.bestOf(x.sets), U) : x.sets.reduce((t, s) => t + s.r, 0) }));
    const f = h[0], l = h[h.length - 1];
    const prs = names.map(n => { let best = null; K.historyFor(D.sessions, n).forEach(x => x.sets.forEach(s => { const v = K.e1rm(s.w, s.r, s.rir); if (v && (!best || v > best.v)) best = { v, s, date: x.date }; })); return best && { n, ...best }; }).filter(Boolean).sort((a, b) => b.v - a.v);
    const best = weighted ? K.bestOf(l.sets) : 0, diff = weighted && h.length > 1 ? best - K.bestOf(f.sets) : null;
    box().innerHTML = `<select id="stEx" aria-label="Exercise">${names.map(n => `<option ${n === name ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
      <div class="card gap"><div class="row between"><span class="hint">${weighted ? 'Estimated one-rep max' : 'Total reps, last session'}</span>${diff != null ? `<span class="delta">${diff >= 0 ? '+' : '−'}${A.W(Math.abs(diff))} ${U}</span>` : ''}</div>
      <p class="figure">${weighted ? A.W(best) : l.sets.reduce((t, s) => t + s.r, 0)}<small>${weighted ? U : 'reps'}</small></p>
      <p class="hint">${h.length + (h.length === 1 ? ' session' : ' sessions')}${diff != null ? ' since ' + esc(A.fmtDate(f.date)) : ''}${K.isStalled(K.historyFor(D.sessions, name)) ? '. <span class="warn">Stalled</span>' : ''}</p>
      <div class="chart">${A.lineChart(pts, { label: name, empty: 'One more session of this lift and the chart appears.' })}</div>
      <button class="link" data-a="info">Every session and how to do it</button></div>
      <h2>Records</h2><div class="list">${prs.map(p => `<div class="kv"><span>${esc(p.n)}<br><span class="hint">${esc(A.fmtDate(p.date))}</span></span><b>${A.W(p.s.w)} × ${p.s.r}<br><span class="hint">about ${A.W(p.v)} for one</span></b></div>`).join('') || '<p class="empty">Weighted lifts show up here.</p>'}</div>`;
  }

  function muscles() {
    const lib = A.lib(), ws = C.weekStart(A.today());
    const weeks = [4, 3, 2, 1, 0].map(i => { const a = C.addDays(ws, -7 * i); return { label: i ? A.fmtDate(C.ymd(a)) : 'Now', vol: K.muscleVolume(D.sessions, a, C.addDays(a, 6), lib) }; });
    const all = [...new Set([...K.MAJOR, ...weeks.flatMap(w => Object.keys(w.vol))])].filter(m => K.MAJOR.includes(m) || weeks.some(w => (w.vol[m] || 0) >= 2));
    const half = n => Math.round(n * 2) / 2, now = weeks[4].vol, top = Math.max(20, ...all.map(m => now[m] || 0));
    const cell = n => `<span class="c" style="${A.heatStyle(n)}">${half(n)}</span>`;
    const nxt = K.nextWorkout(D.sessions), target = nxt ? [...new Set(A.listFor(nxt.name).flatMap(e => K.describe(e, lib).m))] : [];
    box().innerHTML = `<div class="card"><div class="row between"><h2>Sets this week</h2><span class="hint">${K.weekSummary(D, ws, lib).sets} total</span></div>
        ${A.bodyMap(now, target)}${A.heatScale()}${target.length ? `<p class="hint gap">White outlines are the muscles in ${esc(nxt.name)}, your next workout.</p>` : ''}</div>
      <div class="card"><h2>Every muscle</h2><p class="hint" style="margin-bottom:8px">10 to 20 hard sets a week builds the most.</p>
      ${all.slice().sort((a, b) => (now[b] || 0) - (now[a] || 0)).map(m => { const n = now[m] || 0; return `<div class="bar"><span>${esc(cap(m))}</span><div class="meter"><i style="${A.heatStyle(n)};width:${n / top * 100}%"></i></div><span>${half(n)}</span></div>`; }).join('')}
      </div><div class="card"><h2>Last 5 weeks</h2>
      <div class="heat"><span></span>${weeks.map(w => `<span class="hd">${esc(w.label)}</span>`).join('')}
      ${all.map(m => `<span>${esc(cap(m))}</span>${weeks.map(w => cell(w.vol[m] || 0)).join('')}`).join('')}</div>
      <p class="hint gap">The main muscle counts as 1 set and helper muscles as half. Past 20 sets there is little extra gain.${lib ? '' : ' Loading muscle data.'}</p></div>`;
  }

  function week() {
    const ws = C.addDays(C.weekStart(A.today()), -7 * reviewBack), r = K.weekSummary(D, ws, A.lib()), prev = K.weekSummary(D, C.addDays(ws, -7), A.lib());
    const vs = (a, b, f = x => Math.round(x)) => b ? `<span class="hint">, ${f(b)} the week before</span>` : '';
    const kv = (l, val) => `<div class="kv"><span>${l}</span><b>${val}</b></div>`;
    const topM = Object.entries(r.volume).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([m, n]) => cap(m) + ' ' + Math.round(n)), lowM = K.MAJOR.filter(m => (r.volume[m] || 0) < 10);
    const list = K.badges({ ...D, photoCount: D.photos.length }, S), h1 = x => x.toFixed(1);
    const body = [r.wNow && kv('Average weight', `${A.BW(r.wNow)} ${A.U()}${r.wPrev ? `<span class="hint">, ${A.BW(r.wPrev)} the week before</span>` : ''}`), r.kcal && kv('Average calories', `${Math.round(r.kcal).toLocaleString()}<span class="hint">, ${r.foodDays} days logged</span>`), r.prot && kv('Average protein', Math.round(r.prot) + ' g'), r.sleep && kv('Average sleep', h1(r.sleep) + ' h'), r.energy && kv('Average energy', h1(r.energy) + ' of 5'), r.steps && kv('Average steps', Math.round(r.steps).toLocaleString() + `<span class="hint"> of ${(+S.stepGoal || 10000).toLocaleString()}</span>`), r.burned && kv('Average burned', Math.round(r.burned).toLocaleString() + ' kcal' + (r.kcal ? `<span class="hint">, ${Math.round(r.kcal - r.burned) > 0 ? '+' : ''}${Math.round(r.kcal - r.burned).toLocaleString()} vs eaten</span>` : ''))].filter(Boolean).join('');
    const bars = A.weekBars(ws);
    box().innerHTML = `<div class="row between" style="margin-bottom:8px"><button class="icon" data-a="wprev" aria-label="Previous week">${A.icon('left')}</button><b>${reviewBack ? esc(A.fmtDate(r.from)) + ' to ' + esc(A.fmtDate(r.to)) : 'This week'}</b><button class="icon" data-a="wnext" aria-label="Next week" ${reviewBack ? '' : 'disabled style="opacity:.3"'}>${A.icon('right')}</button></div>
      ${A.heroCard({ left: 'Days trained', right: `${bars.min} min`, fig: r.trainedDays, unit: 'of 7', body: bars.html })}
      <h2>Lifting</h2><div class="list">${kv('Workouts', r.lifts + vs(r.lifts, prev.lifts))}${kv('Working sets', r.sets + vs(r.sets, prev.sets))}${kv('Weight moved', Math.round(C.toUnit(r.tonnage, A.U())).toLocaleString() + ' ' + A.U())}${kv('New records', r.prs)}
      ${topM.length ? kv('Most sets', esc(topM.join(', '))) : ''}${r.sets && lowM.length ? kv('Under 10 sets', esc(cap(lowM.join(', ')))) : ''}
      </div><h2>Cardio and stretching</h2><div class="list">${kv('Cardio', `${h1(r.cardioMin / 60)} of ${h1(S.cardioGoal / 60)} h${vs(r.cardioMin / 60, prev.cardioMin / 60, h1)}`)}
      ${Object.entries(r.byType).map(([t, o]) => kv(esc(t), `${Math.round(o.min)} min${o.km ? `<span class="hint">, ${A.distText(t, o.km)}</span>` : ''}`)).join('')}${kv('Stretching', r.stretchMin + ' min')}</div>
      ${body ? `<h2>Body and food</h2><div class="list">${body}</div>` : ''}
      <div class="list gap"><button class="li" data-a="badges"><span>Badges</span><span class="hint">${list.filter(b => b.got).length} of ${list.length}</span><span class="go">${A.icon('right')}</span></button></div>`;
  }

  function badges() {
    const list = K.badges({ ...D, photoCount: D.photos.length }, S), got = list.filter(b => b.got), next = list.filter(b => !b.got).sort((a, b) => b.have / b.need - a.have / a.need);
    box().innerHTML = `<h2 style="margin-top:8px">Next up</h2><div class="list">${next.map(b => `<div class="note"><div class="row between"><b>${esc(b.name)}</b><span class="hint">${Math.floor(b.have)} of ${b.need}</span></div><p class="hint" style="margin-bottom:8px">${esc(b.desc)}</p><div class="meter"><i style="width:${b.have / b.need * 100}%"></i></div></div>`).join('') || '<p class="empty">You have them all.</p>'}</div>
      ${got.length ? `<h2>Earned</h2><div class="list">${got.map(b => `<div class="li"><span><b>${esc(b.name)}</b><span class="hint">${esc(b.desc)}</span></span><span class="go good">${A.icon('check')}</span></div>`).join('')}</div>` : ''}`;
  }

  /* ---------- history: every entry, with delete ---------- */
  let shown = 60, kind = 'all';
  function history() {
    const src = kind === 'weigh' ? [] : D.sessions.filter(s => kind === 'all' || s.kind === kind);
    const rows = [...src.map(s => ({ ...s, _c: 'sessions' })), ...(kind === 'weigh' ? D.body.filter(b => b.w).map(b => ({ ...b, _c: 'body' })) : [])].sort((a, b) => a.date === b.date ? (b.ts || 0) - (a.ts || 0) : a.date < b.date ? 1 : -1);
    const title = s => s._c === 'body' ? ['Weigh-in', A.BW(s.w) + ' ' + A.U()] : s.kind === 'lift' ? [s.name || s.tpl || 'Workout', (s.exercises || []).length + ' exercises'] : s.kind === 'cardio' ? [s.type, A.fmtDur(s.sec || s.min * 60) + (s.km ? ', ' + A.distText(s.type, s.km) : '')] : [s.routine || 'Stretch', s.min + ' min'];
    const sec = s => s.sec || s.min * 60;
    const det = s => s._c === 'body' ? '' : s.kind === 'lift' ? (s.exercises || []).map(e => `<div class="kv"><span>${esc(e.name)}</span><b>${e.sets.map(x => (x.warm ? 'warm ' : '') + (x.w ? A.W(x.w) + '×' : '') + x.r + (x.rir != null ? '@' + x.rir : '')).join(', ')}</b></div>`).join('') + (s.notes ? `<p class="hint gap">${esc(s.notes)}</p>` : '')
      : s.kind === 'cardio' ? `<p class="hint">${[s.km && sec(s) ? A.paceText(s.type, sec(s), s.km) : '', s.hr ? s.hr + ' bpm average' : '', s.hrMax ? s.hrMax + ' bpm max' : '', s.effort, s.rpe ? 'effort ' + s.rpe + ' of 10' : '', s.elev ? Math.round(S.dist === 'mi' ? s.elev / 0.3048 : s.elev) + (S.dist === 'mi' ? ' ft' : ' m') + ' climb' : '', s.stroke, s.pool ? s.pool + ' m pool' : '', s.result ? { W: 'won', L: 'lost', D: 'hitting' }[s.result] : '', s.score, s.partner ? 'with ' + s.partner : '', s.notes].filter(Boolean).map(esc).join(', ')}</p>${(s.splits || []).map((x, i) => `<div class="kv"><span>Split ${i + 1}, ${A.distText(s.type, x.km)}</span><b>${A.fmtDur(x.sec)}</b></div>`).join('')}`
        : `<p class="hint">${esc((s.items || []).map(i => i.name).join(', '))}</p>`;
    box().innerHTML = `${A.chips('hist', [['all', 'Training'], ['lift', 'Lift'], ['cardio', 'Cardio'], ['stretch', 'Stretch'], ['weigh', 'Weigh-ins']], kind)}<div class="list gap">${rows.slice(0, shown).map(s => { const [a, b] = title(s); return `<details class="lib"><summary><span>${esc(a)}<br><span class="hint">${esc(b)}</span></span><span class="hint">${esc(A.fmtDate(s.date))}</span></summary><div class="libd">${det(s)}<button class="link warn" data-del="${esc(s.id)}" data-c="${s._c}">Delete</button></div></details>`; }).join('') || '<p class="empty">Nothing of this kind logged yet.</p>'}</div>
      ${rows.length > shown ? '<button class="btn ghost wide" data-a="older">Show older</button>' : ''}`;
  }

  const v = $('v-stats');
  v.addEventListener('change', e => { if (e.target.id === 'stEx') { A.ls.set('statsEx', e.target.value); render(); } });
  v.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    const sg = b.closest('[data-seg]'); if (sg && sg.dataset.seg === 'statseg') { seg = b.dataset.sv; A.ls.set('statsSeg', seg); A.refresh(); return; }
    if (b.dataset.del) { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Tap again to delete'; return; } await A.remove(b.dataset.c, b.dataset.del); render(); A.toast('Deleted'); return; }
    const hf = b.closest('[data-chips=hist]'); if (hf) { kind = b.dataset.cv; shown = 60; render(); return; }
    if (b.dataset.a === 'older') { shown += 60; render(); }
    if (b.dataset.a === 'badges') { seg = 'badges'; A.refresh(); scrollTo(0, 0); }
    if (b.dataset.a === 'info') A.infoSheet($('stEx').value);
    if (b.dataset.a === 'wprev') { reviewBack++; render(); }
    if (b.dataset.a === 'wnext') { reviewBack = Math.max(0, reviewBack - 1); render(); }
  });
  A.register('stats', { render, head: () => ({ title: seg === 'badges' ? 'Badges' : 'Progress' }), show: o => { if (o) { reviewBack = o === 'lastweek' ? 1 : 0; seg = known(o) ? o : 'week'; } else if (seg === 'badges') seg = 'week'; } });
  A.onLib.push(() => { if (A.view() === 'stats') render(); });
})();
