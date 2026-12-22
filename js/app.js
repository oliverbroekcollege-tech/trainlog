/* Trainlog shell: storage, shared state, navigation, sheets. Feature files register views on App. */
(function () {
  'use strict';
  const C = window.Core, K = window.Coach;
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cap = t => t ? t[0].toUpperCase() + t.slice(1) : t;
  const ICONS = {
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.1-1.3l2-1.5-2-3.4-2.3 1a7 7 0 0 0-2.3-1.3L14 3h-4l-.3 2.5a7 7 0 0 0-2.3 1.3l-2.3-1-2 3.4 2 1.5a7 7 0 0 0 0 2.6l-2 1.5 2 3.4 2.3-1a7 7 0 0 0 2.3 1.3L10 21h4l.3-2.5a7 7 0 0 0 2.3-1.3l2.3 1 2-3.4-2-1.5c.1-.4.1-.9.1-1.3Z"/>',
    dots: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3"/>', check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>', star: '<path d="m12 4 2.5 5 5.5.8-4 3.9 1 5.5-5-2.6-5 2.6 1-5.5-4-3.9 5.5-.8Z"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>', right: '<path d="m9 5 7 7-7 7"/>', left: '<path d="m15 5-7 7 7 7"/>', play: '<path d="M8 5.5v13l10.5-6.5Z"/>',
    run: '<circle cx="15" cy="4.5" r="1.5"/><path d="m4 17 4-1 3-5-3-2 4.500-2 3 3h4M11 11l3 4-1 6"/>', stretch: '<circle cx="12" cy="4.5" r="1.5"/><path d="m4 9 8 1.500L20 9M12 10.500V15l-5 5.500M12 15l5 5.500"/>',
    scale: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 10.500a6 6 0 0 1 8 0l-2.500 3h-3Z"/>', flame: '<path d="M12 3c1 4 5.500 5.500 5.500 10.500a5.500 5.500 0 0 1-11 0c0-2 1-3.500 2-4.500 0 2 1 3 2 3 1.500-3-.5-5 1.500-9Z"/>',
    egg: '<path d="M12 3.500c3.300 0 6 5.500 6 9.500a6 6 0 0 1-12 0c0-4 2.700-9.500 6-9.500Z"/>', heart: '<path d="M12 20S4 15 4 9.300A4.200 4.200 0 0 1 12 7.500a4.200 4.200 0 0 1 8 1.800C20 15 12 20 12 20Z"/>'
  };
  const icon = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;

  /* ---------- storage ---------- */
  const STORES = ['sessions', 'body', 'food', 'checkins', 'dexa', 'photos', 'travel'];
  let idb = null;
  function openDb() {
    return new Promise((res, rej) => {
      if (!('indexedDB' in window)) return rej(new Error('no idb'));
      const r = indexedDB.open('trainlog', 2);
      r.onupgradeneeded = () => STORES.forEach(s => r.result.objectStoreNames.contains(s) || r.result.createObjectStore(s, { keyPath: 'id' }));
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
  }
  const tx = (store, mode, fn) => new Promise((res, rej) => {
    const t = idb.transaction(store, mode), out = fn(t.objectStore(store));
    t.oncomplete = () => res(out && out.result); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error);
  });
  const LSK = 'trainlog.v2';
  const ls = { get(k, d) { try { const v = JSON.parse(localStorage.getItem(LSK + '.' + k)); return v ?? d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(LSK + '.' + k, JSON.stringify(v)); } catch (e) { } } };
  const store = {
    async all(s) { if (idb) return tx(s, 'readonly', st => st.getAll()); return Object.values(ls.get('fb.' + s, {})); },
    async put(s, o) { if (idb) return tx(s, 'readwrite', st => st.put(o)); const m = ls.get('fb.' + s, {}); m[o.id] = o; ls.set('fb.' + s, m); },
    async del(s, id) { if (idb) return tx(s, 'readwrite', st => st.delete(id)); const m = ls.get('fb.' + s, {}); delete m[id]; ls.set('fb.' + s, m); }
  };

  /* ---------- state ---------- */
  const D = { sessions: [], body: [], food: [], checkins: [], dexa: [], photos: [], travel: [] };
  const DEFAULTS = {
    unit: 'lb', dist: 'km', rest: 'auto', goalW: 187, goalDate: '2027-05-08', goalBf: 17, cardioGoal: 270, trainDays: 6,
    kcalTrain: 2600, kcalRest: 2350, proteinGoal: 200, age: 20, maxHr: null, restHr: null, heightIn: 74,
    usePlan: false, hotel: false, hotelDumbbells: true, tplOverrides: {}, routines: {}, hiddenRoutines: [], stretchRoutines: {}, lastBackup: null, lastDeload: null, deloadUntil: null,
    reminders: null, healthAuto: false, healthName: 'Trainlog Health', stepGoal: 10000,
    avoid: ['Back squat', 'Romanian deadlift', 'Deadlift']
  };
  const S = { ...DEFAULTS, ...ls.get('settings', {}) };
  // Swap avoided lifts out of any routines saved on this device.
  const SUB = { 'back squat': 'Leg press', 'romanian deadlift': 'Hamstring curl', 'deadlift': 'Hip thrust' };
  ['routines', 'tplOverrides'].forEach(k => Object.keys(S[k] || {}).forEach(n => {
    const seen = new Set();
    S[k][n] = S[k][n].map(e => { const r = SUB[e.name.toLowerCase()]; return r && S.avoid.some(a => a.toLowerCase() === e.name.toLowerCase()) ? { name: r, sets: e.sets, lo: 10, hi: 12 } : e; })
      .filter(e => !seen.has(e.name.toLowerCase()) && seen.add(e.name.toLowerCase()));
  }));
  const saveSettings = () => ls.set('settings', S);
  const sortAll = () => {
    D.sessions.sort((a, b) => (b.ts || 0) - (a.ts || 0));
    ['body', 'checkins', 'dexa', 'photos', 'travel'].forEach(k => D[k].sort((a, b) => (a.date || a.from) < (b.date || b.from) ? 1 : (a.date || a.from) > (b.date || b.from) ? -1 : (b.ts || 0) - (a.ts || 0)));
    D.food.sort((a, b) => (b.ts || 0) - (a.ts || 0));
  };
  async function save(coll, o) {
    await store.put(coll, o);
    const arr = D[coll], k = arr.findIndex(x => x.id === o.id);
    if (k >= 0) arr[k] = o; else arr.push(o);
    sortAll();
  }
  async function remove(coll, id) { await store.del(coll, id); D[coll] = D[coll].filter(x => x.id !== id); }

  /* ---------- helpers ---------- */
  function toast(t, ms = 2400) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), ms); }
  const today = () => new Date();
  const todayStr = () => C.ymd(today());
  const U = () => S.unit;
  const W = lb => C.fmtW(lb, S.unit);
  /** Bodyweight keeps a decimal; W rounds to 0.5 for plates. */
  const BW = lb => C.toUnit(+lb, S.unit).toFixed(1);
  const fromU = v => C.fromUnit(+v, S.unit);
  const kmTo = km => S.dist === 'mi' ? km / 1.609344 : km;
  const toKm = v => S.dist === 'mi' ? v * 1.609344 : v;
  const fmtDur = sec => { sec = Math.round(sec || 0); const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0'); };
  /** Accepts 45, 45:30, 1:05:30, or 1h5m. Bare numbers are minutes. */
  function parseDur(t) {
    t = String(t || '').trim(); if (!t) return 0;
    if (/^\d+(\.\d+)?$/.test(t)) return Math.round(+t * 60);
    const hm = /^(?:(\d+)\s*h)?\s*(?:(\d+)\s*m(?:in)?)?\s*(?:(\d+)\s*s)?$/i.exec(t);
    if (hm && (hm[1] || hm[2] || hm[3])) return (+hm[1] || 0) * 3600 + (+hm[2] || 0) * 60 + (+hm[3] || 0);
    const p = t.split(':').map(Number); if (p.some(isNaN)) return 0;
    return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p[0] * 60 + (p[1] || 0);
  }
  const daysBetween = (a, b) => Math.round((C.parseYmd(b) - C.parseYmd(a)) / 864e5);
  /** "Dec 15", with the year when it isn't this year. */
  const fmtDate = d => C.parseYmd(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric', ...(d.slice(0, 4) === String(today().getFullYear()) ? {} : { year: 'numeric' }) });
  const isTravel = date => D.travel.some(t => date >= t.from && date <= t.to);
  const inDeload = () => !!S.deloadUntil && todayStr() <= S.deloadUntil;

  /* ---------- line chart ---------- */
  function lineChart(points, opts = {}) {
    if (points.length < 2) return '<p class="hint">' + (opts.empty || 'Log a few more to see a chart.') + '</p>';
    const Wd = 340, H = opts.h || 176, P = opts.bare ? 6 : 40; // bare: the shape and dates only
    const vals = points.flatMap(p => [p.a, p.b]).filter(v => v != null).concat(opts.goal != null ? [opts.goal] : []);
    let mn = Math.min(...vals), mx = Math.max(...vals); if (mx - mn < 2) { mx += 1; mn -= 1; }
    const x = i => P + i * (Wd - P - 10) / (points.length - 1), y = v => 8 + (H - 30) * (1 - (v - mn) / (mx - mn));
    const f = opts.fmt || (v => String(Math.round(v))), end = points.length - 1, last = points[end].b, white = opts.hero;
    const pts = points.map((p, i) => p.b == null ? null : [x(i), y(p.b)]).filter(Boolean);
    const curve = pts.map(([px, py], i) => { if (!i) return `M${px.toFixed(1)} ${py.toFixed(1)}`; const [qx, qy] = pts[i - 1], m = ((px + qx) / 2).toFixed(1); return `C${m} ${qy.toFixed(1)} ${m} ${py.toFixed(1)} ${px.toFixed(1)} ${py.toFixed(1)}`; }).join('');
    const text = (tx, ty, t, o = '') => `<text x="${tx}" y="${ty}" font-size="12" fill="${white ? '#e6f1fb' : 'var(--mute)'}" ${o}>${t}</text>`, green = white ? '#fff' : 'var(--accent)';
    const gl = opts.goal != null ? `<line x1="${P}" x2="${Wd - 6}" y1="${y(opts.goal)}" y2="${y(opts.goal)}" stroke="${green}" stroke-dasharray="3 4"/>${text(P + 2, y(opts.goal) - 5, 'Goal ' + f(opts.goal), `style="fill:${green}"`)}` : '';
    return `<svg viewBox="0 0 ${Wd} ${H}" role="img" aria-label="${esc(opts.label || 'Chart')}: ${esc(f(points[0].b))} to ${esc(f(last))}">
      ${opts.bare ? '' : text(0, y(mx) + 4, f(mx)) + text(0, y(mn) + 4, f(mn))}
      ${pts.length > 1 ? `<path d="${curve}L${pts[pts.length - 1][0].toFixed(1)} ${H - 22}L${pts[0][0].toFixed(1)} ${H - 22}Z" fill="url(#${white ? 'gWhite' : 'gArea'})"/>` : ''}${gl}
      ${points.map((p, i) => p.a == null ? '' : `<circle cx="${x(i).toFixed(1)}" cy="${y(p.a).toFixed(1)}" r="1.75" fill="${white ? '#fff' : 'var(--mute)'}" opacity=".6"/>`).join('')}
      <path d="${curve}" fill="none" stroke="${white ? '#fff' : 'url(#gLine)'}" stroke-width="2.75" stroke-linejoin="round" stroke-linecap="round"/>
      ${last != null ? `<circle cx="${x(end)}" cy="${y(last)}" r="5" fill="#fff"/>` : ''}
      ${text(P, H - 3, esc(points[0].x))}${text(Wd - 6, H - 3, esc(points[end].x), 'text-anchor="end"')}</svg>`;
  }
  /** Small segmented control. */
  const seg = (name, opts, cur, cls = '') => `<div class="seg ${cls}" data-seg="${esc(name)}">${opts.map(([v, l]) => `<button data-sv="${esc(v)}" aria-pressed="${String(v) === String(cur)}">${esc(l)}</button>`).join('')}</div>`;
  const chips = (name, opts, cur) => `<div class="chips" data-chips="${esc(name)}">${opts.map(([v, l]) => `<button data-cv="${esc(v)}" aria-pressed="${Array.isArray(cur) ? cur.includes(v) : String(v) === String(cur)}">${esc(l)}</button>`).join('')}</div>`;

  /* ---------- sheet (bottom modal) ---------- */
  let sheetFrom = null;
  function openSheet(title, html, onClick) {
    if ($('sheet').hidden) sheetFrom = document.activeElement;
    $('sheetBody').innerHTML = `<div class="sheet-head"><h2 id="sheetT">${esc(title)}</h2><button class="icon" data-close aria-label="Close">${icon('close')}</button></div>${html}`;
    $('sheetBody').setAttribute('aria-labelledby', 'sheetT');
    $('sheet').hidden = false; document.body.classList.add('noscroll');
    $('sheetBody').onclick = onClick || null; $('sheetBody').scrollTop = 0; $('sheetBody').focus({ preventScroll: true });
    ['main', 'dock'].forEach(k => $(k).inert = true); document.querySelector('.tabs').inert = document.querySelector('.top').inert = true;
  }
  function closeSheet() {
    $('sheet').hidden = true; document.body.classList.remove('noscroll'); $('sheetBody').innerHTML = ''; $('sheetBody').onclick = null;
    ['main', 'dock'].forEach(k => $(k).inert = false); document.querySelector('.tabs').inert = document.querySelector('.top').inert = false;
    if (sheetFrom && sheetFrom.isConnected) sheetFrom.focus({ preventScroll: true });
  }
  $('sheet').addEventListener('click', e => { if (e.target.id === 'sheet' || e.target.closest('[data-close]')) closeSheet(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('sheet').hidden) closeSheet(); });

  /* ---------- exercise library ---------- */
  let LIB = null, libLoading = null;
  function loadLib() {
    if (LIB) return Promise.resolve(LIB);
    return libLoading || (libLoading = Promise.all([fetch('data/exercises.json').then(r => r.json()), fetch('data/extras.json').then(r => r.json()).catch(() => [])])
      .then(([d, x]) => { const names = new Set(d.map(o => o.n.toLowerCase())); LIB = [...d, ...x.filter(o => !names.has(o.n.toLowerCase()))].sort((a, b) => a.n.localeCompare(b.n)); return LIB; })
      .catch(e => { libLoading = null; throw e; }));
  }
  const libFind = n => LIB && LIB.find(x => x.n.toLowerCase() === String(n).toLowerCase());

  /* ---------- rest / hold timer ---------- */
  // The workout screen draws its own rest ring, so the dock's timer row steps aside there.
  const syncDock = () => { $('timer').hidden = !tEnd || (view === 'lift' && !!$('rest')); $('dock').hidden = $('timer').hidden && $('ask').hidden; document.body.classList.toggle('docked', !$('dock').hidden); };
  /** One-tap question above the tab bar. onPick gets the button's data-v; pass null to clear. */
  function ask(q, opts, onPick) {
    $('ask').hidden = !q;
    $('ask').innerHTML = q ? `<p>${esc(q)}</p><div class="score">${opts.map(([v, l]) => `<button data-v="${esc(v)}">${esc(l)}</button>`).join('')}</div>` : '';
    $('ask').onclick = e => { const b = e.target.closest('button'); if (b) { ask(null); onPick(b.dataset.v); } };
    syncDock();
  }
  let tEnd = 0, tLen = 0, tInt = null, tDone = null, tFired = false;
  function startTimer(sec, label = 'Rest', onDone = null) {
    tEnd = Date.now() + sec * 1000; tLen = sec; tDone = onDone; tFired = false; $('tLbl').textContent = label;
    syncDock(); clearInterval(tInt); tInt = setInterval(tick, 250); tick();
  }
  function stopTimer() { clearInterval(tInt); tEnd = 0; tDone = null; syncDock(); if (App.onTick) App.onTick(); }
  /** Seconds left and the full length, or null when nothing is running. */
  const timer = () => tEnd ? { left: Math.round((tEnd - Date.now()) / 1000), len: tLen } : null;
  function beep() {
    try { const ac = beep.ac || (beep.ac = new (window.AudioContext || window.webkitAudioContext)()); const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = 880; g.gain.value = 0.15; o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + 0.25); } catch (e) { }
    if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
  }
  function tick() {
    const left = Math.round((tEnd - Date.now()) / 1000), a = Math.abs(left);
    $('tTime').textContent = (left < 0 ? '+' : '') + Math.floor(a / 60) + ':' + String(a % 60).padStart(2, '0');
    $('timer').classList.toggle('over', left < 0); if (App.onTick) App.onTick();
    if (left <= 0 && !tFired) { tFired = true; beep(); if (tDone) { const f = tDone; tDone = null; f(); return; } }
    if (left < -300) stopTimer();
  }
  $('tMinus').onclick = () => { tEnd -= 15000; tick(); };
  $('tPlus').onclick = () => { tEnd += 15000; tick(); };
  $('tStop').onclick = () => { stopTimer(); if (App.onTimerStop) App.onTimerStop(); };

  /* ---------- navigation ---------- */
  const views = {};
  let view = ls.get('view', 'today');
  function register(name, v) { views[name] = v; }
  function renderView(v = view) { const r = views[v]; if (r && r.render) { try { r.render(); } catch (e) { console.error(e); } } if (v === view) syncDock(); }
  let back = 'today';
  const trainView = () => App.liftDraft && App.liftDraft() ? 'lift' : ls.get('trainView', 'lift');
  function setView(v, opt) {
    if (v === 'train') v = trainView();
    if (!views[v]) v = 'today';
    if (views[v].transient) { if (!views[view].transient) back = view; } else { ls.set('view', v); if (views[v].tab === 'train') ls.set('trainView', v); }
    view = v;
    const tab = views[v].tab || v;
    document.querySelectorAll('.tabs button').forEach(b => b.dataset.v === tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
    document.querySelectorAll('[data-view]').forEach(s => s.hidden = s.id !== 'v-' + v);
    if (views[v].show) views[v].show(opt);
    renderHeader(); renderView(v); scrollTo(0, 0);
  }
  const goBack = () => setView(back);
  function refresh() { renderHeader(); renderView(); }
  document.querySelector('.tabs').addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (b) setView(b.dataset.v); });
  document.addEventListener('click', e => { const g = e.target.closest('[data-goto]'); if (g) { e.preventDefault(); if (!$('sheet').hidden) closeSheet(); setView(g.dataset.goto, g.dataset.opt); } });
  const trainNav = () => `<div class="seg" role="group" aria-label="Training type">${[['lift', 'Lift'], ['cardio', 'Cardio'], ['stretch', 'Stretch']].map(([v, l]) => `<button data-goto="${v}" aria-pressed="${v === view}">${l}</button>`).join('')}</div>`;

  /** Each view can supply its own title, subtitle and action; the default action opens settings. */
  function renderHeader() {
    const h = views[view] && views[view].head ? views[view].head() : {};
    $('topTitle').textContent = h.title || 'Trainlog'; $('topSub').textContent = h.sub || '';
    $('topAct').innerHTML = h.act ? `<button class="btn sm ${h.primary ? '' : 'ghost'}">${esc(h.act)}</button>` : `<button class="icon" aria-label="Settings">${icon('gear')}</button>`;
    $('topAct').firstChild.onclick = h.on || (() => setView('more'));
  }
  function setUnit(u) {
    if (u === U()) return;
    App.onUnitChange.forEach(f => f(U(), u));
    S.unit = u; saveSettings(); refresh();
  }

  /* ---------- downloads ---------- */
  function download(name, data, type) {
    const blob = data instanceof Blob ? data : new Blob([data], { type }), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }
  async function shareOrDownload(name, text, type) {
    const file = typeof File !== 'undefined' ? new File([text], name, { type }) : null;
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: name }); return true; } catch (e) { if (e.name === 'AbortError') return false; } }
    download(name, text, type); return true;
  }

  /* ---------- start ---------- */
  async function start() {
    try { idb = await openDb(); } catch (e) { idb = null; }
    for (const k of STORES) { try { D[k] = await store.all(k); } catch (e) { D[k] = []; } }
    sortAll();
    App.inits.forEach(f => { try { f(); } catch (e) { console.error(e); } });
    const first = views[view] && !views[view].transient ? view : 'today'; view = 'today'; setView(first);
    loadLib().then(() => { App.onLib.forEach(f => { try { f(); } catch (e) { console.error(e); } }); renderView(); }).catch(() => { });
    if (navigator.storage && navigator.storage.persist) { try { App.persisted = await navigator.storage.persist(); } catch (e) { } }
    if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => { });
    let day = todayStr();
    document.addEventListener('visibilitychange', () => { if (!document.hidden && todayStr() !== day) { day = todayStr(); refresh(); } });
  }

  window.App = {
    C, K, $, esc, cap, D, S, DEFAULTS, ls, store, save, remove, saveSettings, sortAll, toast, today, todayStr, U, W, BW, fromU, kmTo, toKm, fmtDur, fmtDate, icon, parseDur, daysBetween,
    isTravel, inDeload, lineChart, seg, chips, openSheet, closeSheet, loadLib, libFind, lib: () => LIB, startTimer, stopTimer, timer, ask, trainNav, goBack, setUnit, register, setView, refresh, renderView,
    view: () => view, download, shareOrDownload, start, inits: [], onLib: [], onUnitChange: [], hasIdb: () => !!idb, persisted: null
  };
})();
