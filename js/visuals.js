/* Shared pictures drawn from training data: rings, the food gauge, columns, the hero card and the body map. */
(function () {
  'use strict';
  const A = App, { C, K, esc, cap, D } = A;
  const frac = f => Math.max(0, Math.min(1, f || 0));

  /** Progress ring. `inner` is HTML shown in the middle. */
  A.ring = (f, r, w, inner = '') => {
    const s = 2 * r + w, m = s / 2, c = 2 * Math.PI * r;
    return `<div class="ring" style="width:${s}px;height:${s}px"><svg viewBox="0 0 ${s} ${s}" aria-hidden="true"><circle cx="${m}" cy="${m}" r="${r}" fill="none" stroke="var(--track)" stroke-width="${w}"/>${f > 0 ? `<circle class="fillr" cx="${m}" cy="${m}" r="${r}" fill="none" stroke="url(#gRing)" stroke-width="${w}" stroke-linecap="round" stroke-dasharray="${(c * frac(f)).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 ${m} ${m})"/>` : ''}</svg><div class="mid">${inner}</div></div>`;
  };

  /** Half-circle gauge with a tick for every 2.5%. */
  A.gauge = (f, big, small) => {
    const p = frac(f), c = Math.PI * 104, arc = 'M36 134A104 104 0 0 1 244 134'; let t = '';
    for (let i = 0; i <= 40; i++) { const a = Math.PI * (1 + i / 40), q = r => `${(140 + Math.cos(a) * r).toFixed(1)} ${(134 + Math.sin(a) * r).toFixed(1)}`; t += `<path d="M${q(88)}L${q(i % 10 ? 80 : 76)}" stroke="${p && i / 40 <= p ? 'var(--accent)' : 'var(--faint)'}" stroke-width="1.6"/>`; }
    return `<div class="gauge"><svg viewBox="0 0 280 146" aria-hidden="true"><path d="${arc}" fill="none" stroke="var(--track)" stroke-width="14" stroke-linecap="round"/>${p ? `<path d="${arc}" fill="none" stroke="url(#gLine)" stroke-width="14" stroke-linecap="round" stroke-dasharray="${(c * p).toFixed(1)} ${c.toFixed(1)}"/>` : ''}${t}</svg><div class="mid"><b>${esc(big)}</b><span class="hint">${esc(small)}</span></div></div>`;
  };

  /** Vertical bars. Items: {l: label, v: number, t: text above, aria, now}. */
  A.columns = (items, max) => {
    const top = Math.max(1, max || 0, ...items.map(i => i.v));
    return `<div class="cols">${items.map(i => `<div class="${i.now ? 'now' : ''}" role="img" aria-label="${esc(i.aria)}">${i.t != null ? `<small>${esc(i.t)}</small>` : ''}<i class="${i.v ? '' : 'none'}" style="height:${i.v ? Math.max(8, i.v / top * 72).toFixed(0) : 4}px"></i><span>${esc(i.l)}</span></div>`).join('')}</div>`;
  };
  const minutes = s => s.kind === 'lift' ? +s.mins || 0 : s.kind === 'cardio' ? (s.sec ? s.sec / 60 : +s.min || 0) : +s.min || 0;
  /** Minutes trained per day for the week starting at ws. Workouts saved without a time still get a short bar. */
  A.weekBars = ws => {
    const days = [...Array(7)].map((_, i) => { const d = C.addDays(ws, i), y = C.ymd(d), list = D.sessions.filter(s => s.date === y); return { d, y, n: list.length, m: Math.round(list.reduce((a, s) => a + minutes(s), 0)) }; });
    return {
      min: days.reduce((a, x) => a + x.m, 0), days: days.filter(x => x.n).length,
      // Capped at 3 hours so one workout left running doesn't flatten the week.
      html: A.columns(days.map(x => ({ l: x.d.toLocaleDateString(undefined, { weekday: 'narrow' }), v: x.n ? Math.min(180, Math.max(x.m, 1)) : 0, now: x.y === A.todayStr(), aria: `${x.d.toLocaleDateString(undefined, { weekday: 'long' })}: ${x.n ? (x.m ? x.m + ' minutes' : 'trained') : 'nothing logged'}` })), 60)
    };
  };

  /** The one bright card on a screen. `left`, `right`, `unit` and `fig` are text; `body` is HTML. */
  A.heroCard = ({ left = '', right = '', fig = '', unit = '', body = '' }) => `<div class="hero"><div class="row between"><span>${esc(left)}</span><span>${esc(right)}</span></div>${fig !== '' ? `<p class="figure">${esc(fig)}<small>${esc(unit)}</small></p>` : ''}${body}</div>`;

  /* ---------- body map ---------- */
  const RAMP = ['#22395c', '#1f5686', '#1d7fa6', '#22a8a8', '#46d39a', '#b4f58c'];
  const step = n => n ? Math.min(5, Math.max(1, Math.floor(n / 20 * 6))) : 0; // any work at all reads as more than none
  A.heatStyle = n => `background:${RAMP[step(n)]};color:${step(n) > 2 ? '#07182b' : '#fff'}`;
  A.heatScale = () => `<div class="scale" aria-hidden="true">${RAMP.map(c => `<i style="background:${c}"></i>`).join('')}</div><div class="row between hint"><span>0 sets</span><span>10, growing</span><span>20 or more</span></div>`;
  // One half of each figure, mirrored. Muscle names match the exercise library; '' is plain skin.
  const SHOULDER = ['shoulders', 'M29 60Q44 60 48 76 50 89 46 98 39 90 35 78 33 68 29 60Z'], UPPER = 'M36 88Q42 98 47 102 52 116 49 131 43 134 40 126 35 107 36 88Z';
  const FOREARM = ['forearms', 'M41 135Q48 137 51 133 60 150 61 178L55 181Q46 160 41 135Z'], HAND = ['', 'M55 184L61 181Q67 192 64 205 57 206 55 184Z'], HEAD = ['', 'M0 7C9 7 13 14 12.5 24 12 33 6 41 0 41Z'];
  const FRONT = [HEAD, ['neck', 'M0 42Q5 41 7 37L8 50 0 56Z'], ['traps', 'M9 45Q14 55 27 59L10 62 2 58Z'], SHOULDER, ['chest', 'M1.5 65L10 64.5 27 62Q33 72 34 83 30 96 17 97.500 6 97 1.500 91Z'], ['biceps', UPPER], FOREARM, HAND,
    ['abdominals', 'M1.5 95Q8 100 14 100.500L14 112 1.500 112Z'], ['abdominals', 'M1.5 114.500H14V127H1.500Z'], ['abdominals', 'M1.5 129.500H14V143H1.500Z'], ['abdominals', 'M1.5 145.500H14Q13 163 1.500 178Z'], ['abdominals', 'M17 101Q28 98 32 90 32 112 28 128 27 142 30 155L17 160Z'],
    ['quadriceps', 'M31 160Q41 186 39 214 37 236 31 247 25 236 23 214 21 184 17 166Z'], ['quadriceps', 'M14 166Q19 190 21 214 23 236 21 249 11 245 8 222 5 196 4 180Z'], ['', 'M20 252Q26 247 31 251 32 259 28 264 21 264 19 258Z'],
    ['calves', 'M32 264Q38 284 34 306 30 324 29 337L23 337Q23 300 24 268Z'], ['calves', 'M18 264Q12 284 16 306L20 334Q22 296 21 268Z'], ['', 'M20 340H29Q37 350 33 355H19Z']];
  const BACK = [HEAD, ['traps', 'M0 43L7 41 9 51Q18 57 27 59L15 76 0 110Z'], SHOULDER, ['middle back', 'M29 63Q34 74 33 80L18 82 16 78Z'], ['lats', 'M16 84L34 82.500Q35 101 29 122L15 142Q8 126 4 112Z'], ['triceps', UPPER], FOREARM, HAND,
    ['lower back', 'M1.5 114Q8 130 14 145L28 130Q27 142 29 152L14 156 1.500 162Z'], ['glutes', 'M1.5 165Q17 154 30 156 37 176 30 190 15 197 1.500 190Z'], ['hamstrings', 'M31 194Q39 208 36 232 33 246 29 254 22 232 19 198Z'], ['hamstrings', 'M16 198Q20 226 22 252L14 252Q6 222 5 195Z'],
    ['calves', 'M25 258Q38 270 35 296 30 310 26 314Z'], ['calves', 'M22 258Q9 272 13 298 18 312 23 314Z'], ['', 'M19 316H30L28 337H22Z'], ['', 'M20 340H29Q35 350 32 355H19Z']];
  // Callouts: muscle, short name, dot x and y, line end, text x, anchor.
  const CALLS = [['chest', 'Chest', 80, 80, 34, 8, 'start'], ['quadriceps', 'Quads', 70, 212, 42, 8, 'start'], ['abdominals', 'Abs', 98, 120, 156, 165, 'middle'], ['lats', 'Lats', 252, 100, 303, 322, 'end'], ['hamstrings', 'Hams', 258, 222, 290, 322, 'end'], ['calves', 'Calves', 256, 284, 290, 322, 'end']];
  /** Front and back figures coloured by weekly sets. Muscles in `target` get an outline. */
  A.bodyMap = (vol, target = []) => {
    const half = n => Math.round((n || 0) * 2) / 2;
    const figure = (parts, x) => { const g = parts.map(([m, d]) => `<path d="${d}" fill="${m ? RAMP[step(vol[m])] : '#1a3154'}"/>`).join('') + parts.filter(([m]) => target.includes(m)).map(([, d]) => `<path d="${d}" fill="none" stroke="#fff" stroke-width="1.6"/>`).join(''); return `<g transform="translate(${x} 0)">${g}<g transform="scale(-1 1)">${g}</g></g>`; };
    const call = ([m, l, x, y, h, tx, an]) => `<path d="M${x} ${y}H${h}" stroke="#a4bcd8" stroke-width=".8"/><circle cx="${x}" cy="${y}" r="1.8" fill="#fff"/><text class="n" x="${tx}" y="${y - 1}" text-anchor="${an}">${half(vol[m])}</text><text class="l" x="${tx}" y="${y + 11}" text-anchor="${an}">${l}</text>`;
    const said = K.MAJOR.map(m => `${cap(m)} ${half(vol[m])}`).join(', ');
    return `<svg class="bodymap" viewBox="0 0 330 360" role="img" aria-label="Sets per muscle. ${esc(said)}">${figure(FRONT, 98)}${figure(BACK, 232)}${CALLS.map(call).join('')}</svg>`;
  };
})();
