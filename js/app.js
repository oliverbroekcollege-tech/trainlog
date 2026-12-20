/* Trainlog shell: storage, shared state, navigation, sheets. Feature files register views on App. */
(function () {
  'use strict';
  const C = window.Core, K = window.Coach;
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cap = t => t ? t[0].toUpperCase() + t.slice(1) : t;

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
    reminders: null, healthAuto: false, healthName: 'Trainlog Health'
  };
  const S = { ...DEFAULTS, ...ls.get('settings', {}) };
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
  const isTravel = date => D.travel.some(t => date >= t.from && date <= t.to);
  const inDeload = () => !!S.deloadUntil && todayStr() <= S.deloadUntil;

  /* ---------- line chart ---------- */
  function lineChart(points, opts = {}) {
    if (points.length < 2) return '<p class="hint">' + (opts.empty || 'Log a few more to see a chart.') + '</p>';
    const Wd = 340, H = opts.h || 150, P = 28;
    const vals = points.flatMap(p => [p.a, p.b]).filter(v => v != null).concat(opts.goal != null ? [opts.goal] : []);
    let mn = Math.min(...vals), mx = Math.max(...vals); if (mx - mn < 2) { mx += 1; mn -= 1; }
    const x = i => P + i * (Wd - P - 6) / (points.length - 1), y = v => 8 + (H - 30) * (1 - (v - mn) / (mx - mn));
    const path = k => points.map((p, i) => p[k] == null ? '' : `${i && points[i - 1][k] != null ? 'L' : 'M'}${x(i).toFixed(1)},${y(p[k]).toFixed(1)}`).join('');
    const dots = k => points.map((p, i) => p[k] == null ? '' : `<circle cx="${x(i).toFixed(1)}" cy="${y(p[k]).toFixed(1)}" r="2.4" fill="${k === 'a' ? 'var(--mute)' : 'var(--red)'}"/>`).join('');
    const f = opts.fmt || (v => String(Math.round(v)));
    const gl = opts.goal != null ? `<line x1="${P}" x2="${Wd - 6}" y1="${y(opts.goal)}" y2="${y(opts.goal)}" stroke="var(--ok)" stroke-dasharray="4 4"/><text x="${Wd - 6}" y="${y(opts.goal) - 4}" text-anchor="end" font-size="10" fill="var(--ok)">goal ${f(opts.goal)}</text>` : '';
    return `<svg viewBox="0 0 ${Wd} ${H}" role="img" aria-label="${esc(opts.label || 'chart')}">
      <text x="0" y="${y(mx) + 4}" font-size="10" fill="var(--mute)">${f(mx)}</text><text x="0" y="${y(mn) + 4}" font-size="10" fill="var(--mute)">${f(mn)}</text>
      ${gl}${points.some(p => p.a != null) ? `<path d="${path('a')}" fill="none" stroke="var(--mute)" stroke-width="1"/>${dots('a')}` : ''}
      <path d="${path('b')}" fill="none" stroke="var(--red)" stroke-width="2.5" stroke-linejoin="round"/>${points.length <= 30 ? dots('b') : ''}
      <text x="${P}" y="${H - 4}" font-size="10" fill="var(--mute)">${esc(points[0].x)}</text><text x="${Wd - 6}" y="${H - 4}" font-size="10" text-anchor="end" fill="var(--mute)">${esc(points[points.length - 1].x)}</text></svg>`;
  }
  /** Small segmented control. */
  const seg = (name, opts, cur) => `<div class="seg" data-seg="${esc(name)}">${opts.map(([v, l]) => `<button data-sv="${esc(v)}" aria-pressed="${String(v) === String(cur)}">${esc(l)}</button>`).join('')}</div>`;
  const chips = (name, opts, cur) => `<div class="chips" data-chips="${esc(name)}">${opts.map(([v, l]) => `<button data-cv="${esc(v)}" aria-pressed="${Array.isArray(cur) ? cur.includes(v) : String(v) === String(cur)}">${esc(l)}</button>`).join('')}</div>`;

  /* ---------- sheet (bottom modal) ---------- */
  function openSheet(html, onClick) {
    $('sheetBody').innerHTML = html; $('sheet').hidden = false; document.body.classList.add('noscroll');
    $('sheetBody').onclick = onClick || null; $('sheetBody').scrollTop = 0;
  }
  function closeSheet() { $('sheet').hidden = true; document.body.classList.remove('noscroll'); $('sheetBody').innerHTML = ''; $('sheetBody').onclick = null; }
  $('sheet').addEventListener('click', e => { if (e.target.id === 'sheet' || e.target.closest('[data-close]')) closeSheet(); });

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
  let tEnd = 0, tInt = null, tDone = null, tFired = false;
  function startTimer(sec, label = 'Rest', onDone = null) {
    tEnd = Date.now() + sec * 1000; tDone = onDone; tFired = false; $('tLbl').textContent = label;
    $('timer').hidden = false; clearInterval(tInt); tInt = setInterval(tick, 250); tick();
  }
  function stopTimer() { clearInterval(tInt); $('timer').hidden = true; tEnd = 0; tDone = null; }
  function beep() {
    try { const ac = beep.ac || (beep.ac = new (window.AudioContext || window.webkitAudioContext)()); const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = 880; g.gain.value = 0.15; o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + 0.25); } catch (e) { }
    if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
  }
  function tick() {
    const left = Math.round((tEnd - Date.now()) / 1000), a = Math.abs(left);
    $('tTime').textContent = (left < 0 ? '+' : '') + Math.floor(a / 60) + ':' + String(a % 60).padStart(2, '0');
    $('timer').classList.toggle('over', left < 0);
    if (left <= 0 && !tFired) { tFired = true; beep(); if (tDone) { const f = tDone; tDone = null; f(); return; } }
    if (left < -300) stopTimer();
  }
  $('tMinus').onclick = () => { tEnd -= 15000; tick(); };
  $('tPlus').onclick = () => { tEnd += 15000; tick(); };
  $('tStop').onclick = stopTimer;

  /* ---------- navigation ---------- */
  const views = {};
  let view = ls.get('view', 'today');
  function register(name, v) { views[name] = v; }
  function renderView(v = view) { const r = views[v]; if (r && r.render) { try { r.render(); } catch (e) { console.error(e); } } }
  function setView(v, opt) {
    if (!views[v]) v = 'today';
    view = v; if (!views[v].transient) ls.set('view', v);
    const tab = views[v].tab || v;
    document.querySelectorAll('.tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.v === tab));
    document.querySelectorAll('[data-view]').forEach(s => s.hidden = s.id !== 'v-' + v);
    if (views[v].show) views[v].show(opt);
    renderHeader(); renderView(v); scrollTo(0, 0);
  }
  function refresh() { renderHeader(); renderView(); }
  document.querySelector('.tabs').addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (b) setView(b.dataset.v); });
  document.addEventListener('click', e => { const g = e.target.closest('[data-goto]'); if (g) { e.preventDefault(); setView(g.dataset.goto, g.dataset.opt); } });

  function renderHeader() {
    document.querySelectorAll('#unitSeg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.u === U()));
    $('todayLine').textContent = today().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }) + (isTravel(todayStr()) ? ' · travel day' : '') + (inDeload() ? ' · deload week' : '') + (S.hotel ? ' · hotel mode' : '');
  }
  $('unitSeg').addEventListener('click', e => {
    const u = e.target.dataset.u; if (!u || u === U()) return;
    (App.onUnitChange || []).forEach(f => f(U(), u));
    S.unit = u; saveSettings(); refresh();
  });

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
    setView(views[view] && !views[view].transient ? view : 'today');
    loadLib().then(() => { App.onLib.forEach(f => { try { f(); } catch (e) { console.error(e); } }); renderView(); }).catch(() => { });
    if (navigator.storage && navigator.storage.persist) { try { App.persisted = await navigator.storage.persist(); } catch (e) { } }
    if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => { });
    let day = todayStr();
    document.addEventListener('visibilitychange', () => { if (!document.hidden && todayStr() !== day) { day = todayStr(); refresh(); } });
  }

  window.App = {
    C, K, $, esc, cap, D, S, DEFAULTS, ls, store, save, remove, saveSettings, sortAll, toast, today, todayStr, U, W, fromU, kmTo, toKm, fmtDur, parseDur, daysBetween,
    isTravel, inDeload, lineChart, seg, chips, openSheet, closeSheet, loadLib, libFind, lib: () => LIB, startTimer, stopTimer, register, setView, refresh, renderView,
    view: () => view, download, shareOrDownload, start, inits: [], onLib: [], onUnitChange: [], hasIdb: () => !!idb, persisted: null
  };
})();
