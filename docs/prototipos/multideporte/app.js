let D, T, M;
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const logo = k => `<img src="logos/${k}.webp" alt="" loading="lazy">`;
const sum = (a, n = 999) => a.slice(0, n).reduce((s, v) => s + (v || 0), 0);
const f1 = x => (Math.round(x * 10) / 10).toFixed(1);
const pc = (m, a) => a ? Math.round(m / a * 100) + '%' : '—';
const ord = n => n + '.º';
const t12 = t => { let [h, m] = t.split(':').map(Number); const p = h >= 12 ? 'pm' : 'am'; h = h % 12 || 12; return `${h}:${String(m).padStart(2,'0')} ${p}`; };
const MES = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
const fmtDate = (d, yr) => { const [y, m, dd] = d.split('-').map(Number); return `${dd} ${MES[m - 1]}${yr ? ' ' + y : ''}`; };
const ini = n => { const p = n.replace(/\./g, '').split(' ').filter(Boolean); return ((p[0] || '')[0] || '') + ((p[p.length - 1] || '')[0] || ''); };
const nm = (k, sport) => sport === 'bk' ? T[k].s : T[k].n.replace('Tampa Bay ','').replace('Carolina ','');

const FAVN = ['Los Angeles Lakers','Milwaukee Bucks','Cleveland Cavaliers','AC Milan','Bayern München','Tampa Bay Buccaneers'];
let FAV = [], FAVSET = new Set();
const NOW = {
  live:    {today:'2026-11-30', other:'2026-12-01', otherLabel:'Mañana · martes 1 dic'},
  morning: {today:'2026-12-01', other:'2026-11-30', otherLabel:'Ayer · lunes 30 nov'},
  real:    {today:'2026-12-01', other:'2026-12-02', otherLabel:'Mañana · miércoles 2 dic'}
};
const DAYS = [['2026-11-28','SÁB',28],['2026-11-29','DOM',29],['2026-11-30','LUN',30],['2026-12-01','MAR',1],['2026-12-02','MIÉ',2],['2026-12-03','JUE',3],['2026-12-04','VIE',4]];
const SPORTS = [['mio','⭐','Favoritos','Tus equipos de todos los deportes'],['fb','⚽','Fútbol',''],['bk','🏀','Básquetbol','NBA y LNBP'],['nfl','🏈','NFL',''],['f1','🏎️','F1',''],['bb','⚾','Béisbol','']];
const S = {moment:'real', sport:'mio', date:'2026-12-01', filter:'todos', menu:false, toast:'', nav:[], votes:{}, follow:null, gfollow:new Set(), gmute:new Set(), t0:Date.now()};
const BASE = {live:'2026-11-30T20:45:00-06:00', morning:'2026-12-01T10:00:00-06:00'};
const DOW = ['Dom','Lun','Mar','Mié','Jue','Vie','Sáb'];
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
// The third moment replays a real night recorded from the provider (scoreboard every 5 s, statistics every 60 s).
let LV = null;
const RP = {t:0, speed:10, play:true, at:Date.now(), quiet:false}, FX = {}, QN = {Q1:1, Q2:2, Q3:3, Q4:4, OT:5};
const nowMs = () => S.moment === 'real' && LV ? (LV.t0 + RP.t) * 1000 : Date.parse(BASE[S.moment]) + (Date.now() - S.t0);
function countdown(i) {
  const ms = Date.parse(`${i.date}T${i.t}:00-06:00`) - nowMs(); if (ms <= 0) return 'Por empezar';
  const s = Math.floor(ms / 1000), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), z = n => String(n).padStart(2, '0');
  return d ? `${d} d ${z(h)} h ${z(m)} min` : `${z(h)}:${z(m)}:${z(s % 60)}`;
}
// Team colours [main, alternate], picked to read on dark and light. Same idea as teamColors.ts in football:
// when both sides are too close, the home side switches to its alternate.
const TC = {ATL:['#E03A3E','#C1D32F'],BOS:['#00A04E','#BA9653'],BKN:['#A1A1A4','#6B7280'],CHA:['#00A3B4','#7B5CD6'],CHI:['#CE1141','#A1A1A4'],CLE:['#B5294E','#FDBB30'],DAL:['#0077C8','#B8C4CA'],DEN:['#FEC524','#4D90CD'],DET:['#C8102E','#1D6FE0'],GSW:['#FFC72C','#1D6FE0'],HOU:['#CE1141','#C4CED4'],IND:['#FDBB30','#3A66C8'],LAC:['#2E6FD6','#C8102E'],LAL:['#FDB927','#7B4FC9'],MEM:['#5D76A9','#F5B112'],MIA:['#C8203A','#F9A01B'],MIL:['#1F9D55','#EEE1C6'],MIN:['#78BE20','#3A8DDE'],NOP:['#C9A45C','#C8102E'],NYK:['#F58426','#1D6FE0'],OKC:['#2F8FEA','#EF3B24'],ORL:['#0A84D6','#C4CED4'],PHI:['#1D6FE0','#ED174C'],PHX:['#E56020','#7B4FC9'],POR:['#E03A3E','#C4CED4'],SAC:['#7A4CC4','#B8C4CA'],SAS:['#C4CED4','#8A8D8F'],TOR:['#CE1141','#B4975A'],UTA:['#7B5CD6','#F9A01B'],WAS:['#E31837','#3A66C8']};
const rgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
const near = (a, b) => { const [r1, g1, b1] = rgb(a), [r2, g2, b2] = rgb(b); return Math.hypot(r1 - r2, g1 - g2, b1 - b2) < 110; };
const tc = k => (TC[T[k].a] || [T[k].c || '#64748b'])[0];
function colors(i) {
  const a = tc(i.L), alt = (TC[T[i.R].a] || [])[1]; let b = tc(i.R);
  if (near(a, b)) b = alt && !near(a, alt) ? alt : '#94a3b8';
  return [a, b];
}
function pair(i) { const [a, b] = colors(i), mix = c => `color-mix(in srgb, ${c} 82%, var(--t1))`; return `--away:${mix(a)};--home:${mix(b)}`; }

const CONF = {W:'Western Conference', E:'Eastern Conference'}, CONF_ES = {W:'Oeste', E:'Este'};
const DIV_ES = {Atlantic:'Atlántico', Central:'Central', Southeast:'Sureste', Northwest:'Noroeste', Pacific:'Pacífico', Southwest:'Suroeste'};
const POS_ES = {G:'Base / escolta', F:'Alero', C:'Centro'};

/* ── Items: one shape for every sport ── */
// US sports list the visitor first; football keeps the home side first.
function orient(i) {
  const us = i.sport !== 'fb';
  i.L = us ? i.a : i.h; i.R = us ? i.h : i.a; i.ls = us ? i.as : i.hs; i.rs = us ? i.hs : i.as;
  if (i.g && i.g.hq) { i.lq = us ? i.g.aq : i.g.hq; i.rq = us ? i.g.hq : i.g.aq; }
  return i;
}
function bkItem(row, past) {
  const [id, date, t, h, a, st, hq, aq, venue, tag, series] = row;
  let status = 'final', periods = hq.length, label = hq.length > 4 ? 'Final · TE' : 'Final';
  if (st === 'N') status = 'sched';
  else if (!past && S.moment === 'live' && date === '2026-11-30') {
    if (t >= '21:00') status = 'sched';
    else if (t >= '19:00') { status = 'live'; periods = 3; label = 'Fin 3C'; }
  }
  const sc = status !== 'sched';
  return orient({sport:'bk', id, date, t, h, a, status, periods, label, hs:sc ? sum(hq, periods) : null, as:sc ? sum(aq, periods) : null, meta:!past && tag ? 'NBA Cup' : 'NBA', emoji:'🏀', g:{hq, aq, venue},
    past:!!past, series:past ? series : null, cup:!past && !!tag, comp:past ? tag : tag || 'NBA · Temporada regular'});
}
// Provider clock: quarter + minute in progress (1 to 12). No seconds.
function liveLabel(st, tm) {
  if (st === 'HT') return 'Descanso';
  if (st[0] === 'B') return `Fin ${st[1]}C`;
  const q = st === 'OT' ? 'TE' : st[1] + 'C';
  return tm ? `${q} · ${tm >= 12 && st !== 'OT' ? 'últ. min' : tm + '′'}` : q;
}
// Moves every recorded game to the reading at the playhead. Returns true when something on screen changed.
function syncLive(quiet) {
  let ch = false;
  for (const id in LV.g) { const i = M.byId[id]; if (!i) continue;
    const g = LV.g[id], F = g.f; let n = 0; while (n + 1 < F.length && F[n + 1][0] <= RP.t) n++;
    let sn = -1; while (sn + 1 < g.s.length && g.s[sn + 1][0] <= RP.t) sn++;
    const [, st, tm, hq, aq] = F[n], key = n + '|' + sn;
    if (i.rk === key) continue;
    ch = true; i.rt = true; i.rk = key;
    const pl = i.ls, pr = i.rs, was = i.status;
    if (st === 'NS') { i.status = 'sched'; i.hs = i.as = null; i.g.hq = []; i.g.aq = []; i.periods = 0; }
    else { const fin = st === 'FT' || st === 'AOT', q = fin ? hq.length : st === 'HT' ? 2 : st[0] === 'B' ? +st[1] : QN[st];
      i.status = fin ? 'final' : 'live'; i.periods = i.q = q; i.g.hq = hq.slice(0, q); i.g.aq = aq.slice(0, q); i.hs = sum(i.g.hq); i.as = sum(i.g.aq);
      i.brk = !(st in QN); i.label = fin ? (hq.length > 4 ? 'Final · TE' : 'Final') : liveLabel(st, tm); }
    orient(i);
    if (!quiet && was === 'live' && i.status !== 'sched' && (i.ls > pl || i.rs > pr)) FX[id] = {l:i.ls - pl, r:i.rs - pr, at:Date.now()};
    if (sn >= 0) { D.B[id] = g.s[sn][1]; D.TB[id] = g.s[sn][2]; i.stT = g.s[sn][0]; } else { delete D.B[id]; delete D.TB[id]; }
  }
  return ch;
}
// Score flash: the points just scored, in the colour of the team, for a couple of seconds.
function scn(i, s, cls) {
  const f = FX[i.id], v = s === 'l' ? i.ls : i.rs, age = f ? Date.now() - f.at : 1e9;
  if (!f || !(f[s] > 0) || age > 2600) return `<span class="scn ${cls}">${v}</span>`;
  const col = colors(i)[s === 'l' ? 0 : 1], d = `animation-delay:-${age}ms`;
  return `<span class="scn hit ${cls}" style="--fc:${col};--ft:${lum(col) > .62 ? '#111827' : '#fff'};${d}">${v}<i class="fx" style="${d}">+${f[s]}</i></span>`;
}
function fbItem(x, date) {
  return orient({sport:'fb', id:x.id, date, t:x.t, h:x.h, a:x.a, status:x.hs === null ? 'sched' : 'final', label:'Final', hs:x.hs, as:x.as, meta:x.lg, emoji:'⚽', lg:x.lg, fl:x.fl});
}
function nflItem(g, date) {
  const live = S.moment === 'live' && date === '2026-11-30', periods = live ? 2 : 4;
  return orient({sport:'nfl', id:g.id, date, t:g.t, h:g.h, a:g.a, status:live ? 'live' : 'final', periods, label:live ? 'Descanso' : 'Final', hs:sum(g.hq, periods), as:sum(g.aq, periods), meta:'NFL · ' + g.wk.replace('Week','Semana'), emoji:'🏈', g});
}
function items(sport, date) {
  const bk = M.byDate[date] || [];
  const fb = (D.fb[date] || []).map(x => fbItem(x, date));
  const nf = (D.nfl[date] || []).map(g => nflItem(g, date));
  if (sport === 'bk') return bk; if (sport === 'fb') return fb; if (sport === 'nfl') return nf;
  if (sport === 'mio') return [...bk, ...fb, ...nf].filter(i => S.follow.has(i.h) || S.follow.has(i.a) || S.gfollow.has(i.id)).map(i => S.gfollow.has(i.id) && !S.follow.has(i.h) && !S.follow.has(i.a) ? {...i, meta:i.meta + ' · 🔔 partido que sigues'} : i).sort((a, b) => a.t.localeCompare(b.t));
  return [];
}
const byFilter = (list, f) => f === 'todos' ? list : list.filter(i => i.status === ({vivo:'live', fin:'final', prox:'sched'})[f]);

/* ── Season model: everything below is computed from the game results and box scores ── */
function build() {
  M = {byDate:{}, byId:{}, rec:{}, ps:{}, ts:{}, fin:[]};
  if (LV) for (const id in LV.g) { delete D.B[id]; delete D.TB[id]; }
  for (const k in T) if (k.startsWith('bk')) {
    M.rec[k] = {t:k, w:0, l:0, hw:0, hl:0, aw:0, al:0, pf:0, pa:0, seq:[], hseq:[], aseq:[], cal:[], qf:[0,0,0,0], qa:[0,0,0,0]};
    M.ts[k] = {n:0, fgm:0, fga:0, tpm:0, tpa:0, ftm:0, fta:0, reb:0, ast:0, stl:0, blk:0, tov:0, fgN:0};
  }
  for (const row of D.G) {
    const i = bkItem(row);
    (M.byDate[i.date] = M.byDate[i.date] || []).push(i); M.byId[i.id] = i;
    M.rec[i.h].cal.push(i); M.rec[i.a].cal.push(i);
    if (i.status !== 'final') continue;
    M.fin.push(i);
    const hw = i.hs > i.as, H = M.rec[i.h], A = M.rec[i.a];
    H[hw ? 'w' : 'l']++; A[hw ? 'l' : 'w']++; H[hw ? 'hw' : 'hl']++; A[hw ? 'al' : 'aw']++;
    H.pf += i.hs; H.pa += i.as; A.pf += i.as; A.pa += i.hs;
    H.seq.push(hw); A.seq.push(!hw); H.hseq.push(hw); A.aseq.push(!hw);
    for (let q = 0; q < 4; q++) { H.qf[q] += i.g.hq[q]; H.qa[q] += i.g.aq[q]; A.qf[q] += i.g.aq[q]; A.qa[q] += i.g.hq[q]; }
    const tb = D.TB[i.id];
    if (tb) [i.h, i.a].forEach((k, s) => { const r = tb[s], x = M.ts[k]; if (!r) return; x.n++;
      if (r[0] !== null) { x.fgm += r[0]; x.fga += r[1]; x.fgN++; }
      x.tpm += r[2]; x.tpa += r[3]; x.ftm += r[4]; x.fta += r[5]; x.reb += r[6]; x.ast += r[7]; x.stl += r[8]; x.blk += r[9]; x.tov += r[10]; });
    for (const r of D.B[i.id] || []) {
      const p = M.ps[r[0]] = M.ps[r[0]] || {pid:r[0], gp:0, gs:0, sec:0, pts:0, reb:0, ast:0, fgm:0, fgmK:0, fga:0, tpm:0, tpa:0, ftm:0, fta:0, dd:0, g20:0, g30:0, hi:{pts:0, reb:0, ast:0, tpm:0}, log:[]};
      p.team = r[1] ? i.a : i.h; p.gp++; p.gs += r[2]; p.sec += r[3]; p.pts += r[4]; p.reb += r[5]; p.ast += r[6]; p.fgm += r[7];
      if (r[8] >= 0) { p.fgmK += r[7]; p.fga += r[8]; }
      p.tpm += r[9]; p.tpa += r[10]; p.ftm += r[11]; p.fta += r[12];
      if ([r[4], r[5], r[6]].filter(v => v >= 10).length >= 2) p.dd++;
      if (r[4] >= 20) p.g20++; if (r[4] >= 30) p.g30++;
      p.hi.pts = Math.max(p.hi.pts, r[4]); p.hi.reb = Math.max(p.hi.reb, r[5]); p.hi.ast = Math.max(p.hi.ast, r[6]); p.hi.tpm = Math.max(p.hi.tpm, r[9]);
      p.log.push({i, side:r[1], r});
    }
  }
  for (const row of D.X || []) { const i = bkItem(row, true); M.byId[i.id] = i; }
  for (const k in M.rec) { const R = M.rec[k], n = R.w + R.l; R.n = n; R.pct = n ? R.w / n : 0;
    const last = R.seq[R.seq.length - 1]; let s = 0; for (let j = R.seq.length - 1; j >= 0 && R.seq[j] === last; j--) s++;
    R.stk = n ? (last ? 'G' : 'P') + s : '—'; R.stkN = s; R.stkW = last;
    R.l10 = `${sum(R.seq.slice(-10).map(Number))}-${R.seq.slice(-10).filter(x => !x).length}`; }
  M.stand = {};
  const mk = keys => { const rows = keys.map(k => M.rec[k]).sort((a, b) => b.pct - a.pct || b.w - a.w), top = rows[0];
    rows.forEach((r, n) => { r.gbv = ((top.w - r.w) + (r.l - top.l)) / 2; }); return rows; };
  for (const g in D.order.conf) M.stand[g] = mk(D.order.conf[g]).map((r, n) => ({...r, pos:n + 1, gb:r.gbv}));
  for (const g in D.order.div) M.stand['d:' + g] = mk(D.order.div[g]).map((r, n) => ({...r, pos:n + 1, gb:r.gbv}));
  M.pos = {}; for (const c of Object.values(CONF)) M.stand[c].forEach(r => { M.pos[r.t] = r.pos; });
  FAV = Object.keys(T).filter(k => FAVN.includes(T[k].n)).sort((a, b) => FAVN.indexOf(T[a].n) - FAVN.indexOf(T[b].n)); FAVSET = new Set(FAV);
  if (!S.follow) S.follow = new Set(FAV);
  M.avgTotal = sum(M.fin.map(i => i.hs + i.as)) / (M.fin.length || 1);
  if (S.moment === 'real' && LV) syncLive(true);
}
const recStr = k => `${M.rec[k].w}-${M.rec[k].l}`;
const P = pid => ({pid, n:D.P[pid][0], full:D.P[pid][1], pos:D.P[pid][2], ctry:D.P[pid][3]});
const boxOf = (i, k) => (D.B[i.id] || []).filter(r => (r[1] ? i.a : i.h) === k).map(r => ({...P(r[0]), st:r[2], sec:r[3], pts:r[4], reb:r[5], ast:r[6], fgm:r[7], fga:r[8], tpm:r[9], tpa:r[10], ftm:r[11], fta:r[12]}));
const avg = (p, f) => p.gp ? p[f] / p.gp : 0;
function rankTeam(k, fn, desc = true) { const v = Object.keys(M.rec).map(t => [t, fn(t)]).sort((a, b) => desc ? b[1] - a[1] : a[1] - b[1]); return v.findIndex(x => x[0] === k) + 1; }
function leaders(f, per = true) {
  return Object.values(M.ps).filter(p => p.gp >= Math.max(3, M.rec[p.team].n * 0.6)).map(p => ({p, v:per ? p[f] / p.gp : p[f]})).sort((a, b) => b.v - a.v);
}
const rankPlayer = (pid, f) => { const n = leaders(f).findIndex(x => x.p.pid === pid); return n < 0 ? null : n + 1; };
const lastFinal = k => M.rec[k].cal.filter(i => i.status === 'final').slice(-1)[0];
const nextGame = k => M.rec[k].cal.find(i => i.status !== 'final');

/* ── Cards ── */
function card(i, withMeta) {
  const lw = i.status === 'final' && i.ls > i.rs, rw = i.status === 'final' && i.rs > i.ls, lv = i.status === 'live';
  let ctr;
  if (i.status === 'sched') ctr = `<span class="tp">${t12(i.t)}</span>`;
  else {
    ctr = `<span class="sc">${scn(i, 'l', !lw && !lv ? 'lo' : '')}<span class="d">—</span>${scn(i, 'r', !rw && !lv ? 'lo' : '')}</span><span class="stt ${lv ? 'lv' : ''}">${i.label}</span>`;
    const curq = i.rt && !i.brk ? i.periods - 1 : -1;
    if (lv && i.sport !== 'fb') ctr += `<span class="qb" aria-hidden="true">${[0,1,2,3].map(q => `<i class="${q === curq ? 'cur' : q < i.periods ? 'on' : ''}"></i>`).join('')}</span>`;
  }
  return `<button class="mc" data-open="${i.sport}:${i.id}">
    ${withMeta ? `<div class="mc-meta"><span>${i.emoji}</span>${esc(i.meta)}</div>` : ''}
    <div class="mc-row">
      <div class="tm ${lw ? 'w' : ''}">${logo(i.L)}<span>${esc(nm(i.L, i.sport))}</span></div>
      <div class="ctr ${i.status === 'sched' ? 'pill' : i.sport === 'bk' ? 'wide' : ''}">${ctr}</div>
      <div class="tm r ${rw ? 'w' : ''}"><span>${esc(nm(i.R, i.sport))}</span>${logo(i.R)}</div>
    </div></button>`;
}
const section = (head, list, withMeta) => list.length ? `<div class="sec">${head}${list.map(i => card(i, withMeta)).join('')}</div>` : '';
const liveB = `<span class="livebadge"><i></i>EN VIVO</span>`;
const plainHead = (ic, title, live) => `<div class="sec-h"><span class="fl">${ic}</span>${esc(title)}${live ? liveB : ''}<span class="sp1"></span></div>`;
const backBtn = `<button class="ib bk" data-back="1" aria-label="Volver"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 5-7 7 7 7"/></svg></button>`;
const bellIc = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10.3 21a2 2 0 0 0 3.4 0"/></svg>`;

/* ── Home ── */
function home() {
  const now = NOW[S.moment], isToday = S.date === now.today;
  const all = items(S.sport, S.date), shown = isToday ? byFilter(all, S.filter) : all;
  const cnt = st => all.filter(i => i.status === st).length;
  const liveSports = new Set(['bk','fb','nfl'].filter(s => items(s, now.today).some(i => i.status === 'live')));
  const sp = SPORTS.find(s => s[0] === S.sport);
  const otherLive = S.sport !== 'mio' && [...liveSports].some(k => k !== S.sport);
  let body = '';
  if (S.sport === 'f1' || S.sport === 'bb') {
    body = `<div class="empty"><div class="big">${sp[1]}</div><b>${S.sport === 'f1' ? 'F1 es el siguiente deporte' : 'Béisbol llega después'}</b>${S.sport === 'f1' ? 'Aquí vivirá el fin de semana de Gran Premio: prácticas, clasificación, carrera y campeonato.' : 'MLB, LMB, LMP y Serie del Caribe, con marcador por entrada.'}</div>`;
  } else if (S.sport === 'mio') {
    const liveNow = new Set(items('mio', now.today).filter(i => i.status === 'live').flatMap(i => [i.h, i.a]));
    body += `<div class="favs">${[...S.follow].map(k => `<button class="fav ${liveNow.has(k) ? 'on' : ''}" ${k.startsWith('bk') ? `data-go="team:${k}"` : 'data-open="fb:0"'}><div class="ring">${logo(k)}</div><span>${esc(nm(k, k.startsWith('bk') ? 'bk' : 'x'))}</span></button>`).join('')}</div><div class="list">`;
    const lv = shown.filter(i => i.status === 'live'), up = shown.filter(i => i.status === 'sched'), fin = shown.filter(i => i.status === 'final');
    body += starStrip(shown.filter(i => i.sport === 'bk'), 'Figuras de tus equipos', k => S.follow.has(k), 4);
    if (isToday) {
      body += section(plainHead('🔴', 'En vivo ahora', true), lv, true) + section(plainHead('🕐', 'Hoy más tarde'), up, true) + section(plainHead('🏁', 'Ya terminó'), fin, true);
      if (S.filter === 'todos') body += section(plainHead(S.moment !== 'morning' ? '📅' : '↩️', now.otherLabel), items('mio', now.other), true);
    } else body += section(plainHead('⭐', 'Tus equipos'), shown, true);
    if (!all.length) body += favIdle(S.date, isToday);
    else if (!shown.length && !(isToday && S.filter === 'todos' && items('mio', now.other).length)) body += emptyDay();
    // After the user's own teams there is no global list: one row per sport leads to the rest of the day.
    const more = [['fb','⚽','Fútbol'],['bk','🏀','Básquetbol'],['nfl','🏈','NFL']].map(([k, e, l]) => [k, e, l, items(k, S.date)]).filter(x => x[3].length);
    if (more.length && S.filter === 'todos') body += `<div class="slabel pad">Más partidos de ${isToday ? 'hoy' : 'este día'}</div><div class="sec">${more.map(([k, e, l, list]) => { const lvn = list.filter(i => i.status === 'live').length;
      return `<button class="mrw" data-sport="${k}"><span class="e">${e}</span><b>${l}</b><span class="n">${list.length} ${list.length === 1 ? 'partido' : 'partidos'}</span>${lvn ? `<span class="lvn">● ${lvn} en vivo</span>` : ''}<span class="chv">›</span></button>`; }).join('')}</div>`;
    body += `</div>`;
  } else {
    body += `<div class="list">`;
    if (S.sport === 'bk') {
      const reg = shown.filter(i => !i.cup), cup = shown.filter(i => i.cup);
      body += starStrip(shown, 'Figuras de la jornada', () => true, 6);
      body += section(`<button class="sec-h" data-go="league">${logo('lg_nba')}NBA · Temporada regular${reg.some(i => i.status === 'live') ? liveB : ''}<span class="sp1"></span><span class="go">Tabla ›</span></button>`, reg, false);
      if (cup.length) body += section(`<div class="sec-h">${logo('lg_cup')}${esc(cup[0].comp)}<span class="sp1"></span></div>`, cup, false);
      if (!shown.length) body += emptyDay();
      body += `<div class="muted-card">${logo('lg_lnbp')}<div><b>LNBP · México</b>Fuera de temporada. La 2026 terminó el 23 de noviembre.</div></div>`;
    } else if (S.sport === 'fb') {
      body += [...new Set(shown.map(i => i.lg))].map(lg => { const l = shown.filter(i => i.lg === lg); return section(plainHead(l[0].fl, lg), l, false); }).join('');
      if (!shown.length) body += emptyDay();
    } else {
      body += section(`<div class="sec-h">${logo('lg_nfl')}${shown[0] ? esc(shown[0].meta) : 'NFL'}${shown.some(i => i.status === 'live') ? liveB : ''}<span class="sp1"></span></div>`, shown, false);
      if (!shown.length) body += emptyDay();
    }
    body += `</div>`;
  }
  const pills = isToday && !['f1','bb'].includes(S.sport) ? `<div class="pills">${[
    ['todos', sp[1], 'Todos', all.length, 0], ['vivo','🔴','En vivo', cnt('live'), 1], ['fin','🏁','Finalizados', cnt('final'), 0], ['prox','🕐','Por jugarse', 0, 0]
  ].map(([k, e, l, n, lvb]) => `<button class="pill" data-filter="${k}" aria-pressed="${S.filter === k}"><span>${e}</span>${l}${n ? `<span class="b ${lvb ? 'lv' : ''}">${n}</span>` : ''}</button>`).join('')}</div>` : '';
  return `<div class="view">
    <div class="hdr"><button class="hdr-b" data-menu="toggle" aria-expanded="${S.menu}" aria-haspopup="true"><span class="chip-ic">${sp[1]}${otherLive ? '<i class="dot"></i>' : ''}</span><span class="hdr-t">${sp[2]}</span><svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></button>
      <div class="hdr-r"><span class="streak">12 🔥</span><span class="rbtn">${bellIc}</span>
        <button class="rbtn" data-go="search" aria-label="Buscar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg></button></div></div>
    <div class="dates">${DAYS.map(([d, w, n]) => { const c = items(S.sport, d).length; return `<button class="dt ${d === now.today ? 'today' : ''}" data-date="${d}" aria-pressed="${S.date === d}"><span class="w">${d === now.today ? 'HOY' : w}</span><span class="n">${n}</span><span class="c">${c || ''}</span></button>`; }).join('')}
      <span class="cal"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg></span></div>
    ${pills}<div class="scroll">${body}</div>${bottomTabs()}${S.menu ? sportMenu(now) : ''}
  </div>`;
}
function favIdle(date, isToday) {      // none of the followed teams play: what is next and the latest result of each
  const withDay = i => ({...i, meta:`${i.meta} · ${DOW[new Date(i.date + 'T12:00:00').getDay()]} ${fmtDate(i.date)}`}), uniq = l => [...new Map(l.map(i => [i.id, i])).values()];
  const teams = [...S.follow].filter(k => M.rec[k]);
  const next = uniq(teams.map(k => M.rec[k].cal.find(i => i.date > date)).filter(Boolean)).sort((x, y) => (x.date + x.t).localeCompare(y.date + y.t)).map(withDay);
  const last = uniq(teams.map(k => M.rec[k].cal.filter(i => i.date < date && i.status === 'final').slice(-1)[0]).filter(Boolean)).sort((x, y) => (y.date + y.t).localeCompare(x.date + x.t)).map(withDay);
  return `<div class="idle"><b>Tus equipos no juegan ${isToday ? 'hoy' : 'este día'}</b>Aquí está lo que sigue y lo último de cada uno.</div>` + section(plainHead('🗓️', 'Lo que sigue'), next, true) + section(plainHead('🏁', 'Lo último'), last, true);
}
function starStrip(list, title, keep, max) {      // best scorers of the finished games in the list
  const stars = [];
  list.filter(i => i.status === 'final' && D.B[i.id]).forEach(i => [i.L, i.R].filter(keep).forEach(k => boxOf(i, k).forEach(p => stars.push({p, k, opp:k === i.L ? i.R : i.L}))));
  if (!stars.length) return '';
  return `<div class="slabel pad">${title}</div><div class="stars">${stars.sort((x, y) => y.p.pts - x.p.pts).slice(0, max).map(({p, k, opp}) => { const col = tc(k);
    return `<button class="star" data-go="player:${p.pid}"><span class="sd" style="background:${col};color:${lum(col) > .62 ? '#111827' : '#fff'}">${esc(ini(p.full))}</span><span class="tx"><b>${esc(p.n)}</b><small>${logo(k)}vs ${T[opp].a}</small></span><span class="sv"><b>${p.pts}</b>pts</span><span class="s2">${p.reb} reb · ${p.ast} ast</span></button>`; }).join('')}</div>`;
}
// Playoff race: how far each team is from the direct spots (1-6) and from the play-in (7-10).
const behind = (a, b) => ((b.w - a.w) + (a.l - b.l)) / 2;
const gtxt = x => x === 0 ? 'empatado' : x === 0.500 ? 'medio juego' : x === 1 ? '1 juego' : `${x} juegos`;
function raceLine(k) {
  const rows = M.stand[CONF[D.conf[k]]], r = rows.find(x => x.t === k), p = r.pos;
  if (p <= 6) { const x = behind(rows[6], r); return ['in', 'Playoffs directo', x ? `${gtxt(x)} arriba del 7.º` : 'empatado con el 7.º']; }
  if (p <= 10) { const x = behind(r, rows[5]); return ['pi', 'Play-In', x ? `a ${gtxt(x)} de playoffs directo` : 'empatado con el 6.º']; }
  const x = behind(r, rows[9]); return ['out', 'Fuera', x ? `a ${gtxt(x)} del Play-In` : 'empatado con el 10.º'];
}
function raceCard(g) {
  const rows = M.stand[g].slice(3, 13);
  return `<div class="pc"><div class="pch"><b>Carrera a playoffs</b><span>faltan ${82 - Math.round(sum(M.stand[g].map(r => r.n)) / 15)} partidos</span></div>${rows.map(r => { const [cl, tag, txt] = raceLine(r.t);
    return `<button class="rrow" data-go="team:${r.t}"><span class="rp">${r.pos}</span>${logo(r.t)}<span class="tx"><b>${esc(T[r.t].s)}</b><small>${txt}</small></span><span class="rt ${cl}">${tag}</span></button>`; }).join('')}</div>`;
}
function seasonRecords() {
  const best = j => { let top = null; for (const i of M.fin) for (const r of D.B[i.id] || []) if (!top || r[j] > top.r[j]) top = {i, r}; return top; };
  const prow = (l, j) => { const x = best(j); if (!x) return ''; const k = x.r[1] ? x.i.a : x.i.h, opp = x.r[1] ? x.i.h : x.i.a;
    return `<button class="lrow" data-open="bk:${x.i.id}"><span class="av">${esc(ini(D.P[x.r[0]][1]))}</span><span class="tx"><b>${esc(D.P[x.r[0]][1])}</b><small>${l} · ${logo(k)}vs ${T[opp].a} · ${fmtDate(x.i.date)}</small></span><span class="val">${x.r[j]}</span></button>`; };
  const by = f => M.fin.slice().sort((x, y) => f(y) - f(x))[0];
  const grow = (l, i, v) => `<button class="lrow" data-open="bk:${i.id}"><span class="av tm">${logo(i.ls > i.rs ? i.L : i.R)}</span><span class="tx"><b>${esc(T[i.L].s)} ${i.ls} – ${i.rs} ${esc(T[i.R].s)}</b><small>${l} · ${fmtDate(i.date)}</small></span><span class="val">${v}</span></button>`;
  const hi = by(i => Math.max(i.hs, i.as)), mg = by(i => Math.abs(i.hs - i.as)), tt = by(i => i.hs + i.as);
  return `<div class="pc pad"><h4>Récords de la temporada</h4>${prow('Más puntos', 4)}${prow('Más rebotes', 5)}${prow('Más asistencias', 6)}${prow('Más triples', 9)}${grow('Más puntos de un equipo', hi, Math.max(hi.hs, hi.as))}${grow('Mayor diferencia', mg, '+' + Math.abs(mg.hs - mg.as))}${grow('Partido con más puntos', tt, tt.hs + tt.as)}</div>`;
}
function sportMenu(now) {
  const rows = SPORTS.map(([k, e, l, sub]) => {
    const soon = k === 'f1' || k === 'bb', list = items(k, now.today), lv = list.filter(i => i.status === 'live').length;
    const rt = soon ? 'Pronto' : lv ? `● ${lv} en vivo` : list.length ? `${list.length} hoy` : 'Sin partidos hoy';
    return `<button class="mi ${soon ? 'soon' : ''}" data-sport="${k}" aria-current="${S.sport === k}"><span class="e">${e}</span><span class="tx"><b>${l}</b>${sub ? `<small>${sub}</small>` : ''}</span><span class="rt ${lv ? 'lv' : ''}">${rt}</span>${S.sport === k ? '<svg class="ck" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5 9-10"/></svg>' : ''}</button>`;
  }).join('');
  return `<button class="scrim" data-menu="close" aria-label="Cerrar menú"></button><div class="menu" role="menu">${rows}<button class="mi-foot" data-menu="edit">Elegir qué deportes aparecen aquí</button></div>`;
}
const emptyDay = () => `<div class="empty"><div class="big">🗓️</div><b>Nada aquí este día</b>${S.sport === 'bk' ? 'No hay partidos de NBA en esta fecha.' : 'De fútbol y NFL el prototipo solo trae el lunes 30 de noviembre y el martes 1 de diciembre.'}</div>`;
function bottomTabs() {
  const ic = {Partidos:'<path d="M4 6h16M4 12h16M4 18h10"/>', Siguiendo:'<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.200 9.500l6.100-.9z"/>',
    Noticias:'<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 9h8M8 13h8M8 17h5"/>', Perfil:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.600-7 8-7s8 3 8 7"/>'};
  return `<div class="tabs">${Object.keys(ic).map((k, n) => `<div class="tab ${n ? '' : 'on'}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ic[k]}</svg>${k}</div>`).join('')}</div>`;
}

/* ── Game detail ── */
const ORD = ['primer','segundo','tercer','último'];
function story(i) {
  const g = i.g, H = T[i.h].s, A = T[i.a].s, n = i.periods;
  if (i.rt && i.status === 'live') { const m = i.hs - i.as, q = ORD[i.q - 1], when = i.q > 4 ? 'en tiempo extra' : i.brk ? (i.q === 2 ? 'al descanso' : `al cierre del ${q} cuarto`) : `en el ${q} cuarto`;
    return m === 0 ? `Empatados a ${i.hs} ${when}.` : `<em>${m > 0 ? H : A}</em> gana por ${Math.abs(m)} ${when}.`; }
  if (i.status === 'live') { const m = i.hs - i.as; return m === 0 ? `Empatados a ${i.hs} tras ${n} cuartos.` : `<em>${m > 0 ? H : A}</em> gana por ${Math.abs(m)} tras ${n} cuartos.`; }
  const hw = i.hs > i.as, W = hw ? H : A, L = hw ? A : H, wq = hw ? g.hq : g.aq, lq = hw ? g.aq : g.hq;
  const w2 = sum(wq, 2), l2 = sum(lq, 2), m = Math.abs(i.hs - i.as), ot = wq.length > 4;
  let best = 0; wq.slice(0, 4).forEach((v, q) => { if (v - lq[q] > wq[best] - lq[best]) best = q; });
  if (ot) return `Se fueron a tiempo extra empatados a ${sum(wq, 4)}. <em>${W}</em> lo ganó ${wq[4]}–${lq[4]} en la prórroga.`;
  if (l2 > w2) return `<em>${W}</em> le dio la vuelta. ${L} ganaba ${l2}–${w2} al descanso y ${W} cerró con un ${wq[3]}–${lq[3]} en el último cuarto.`;
  if (w2 === l2) return `Empatados a ${w2} al descanso. <em>${W}</em> lo resolvió en la segunda mitad y ganó por ${m}.`;
  return `<em>${W}</em> ya ganaba ${w2}–${l2} al descanso y se lo llevó por ${m}. Su mejor cuarto fue el ${ORD[best]}: ${wq[best]}–${lq[best]}.`;
}
function marginChart(i) {
  const n = i.periods, pts = [0];
  for (let q = 1; q <= n; q++) pts.push(sum(i.lq, q) - sum(i.rq, q));
  const total = Math.max(4, i.lq.length), W = 320, Hh = 200, x0 = 34, x1 = W - 26, mid = 96, amp = 50, id = 'mg' + i.id;
  const mx = Math.max(8, ...pts.map(Math.abs));
  const x = k => x0 + (x1 - x0) * k / total, y = v => mid - v / mx * amp;
  const labX = k => k === 0 ? 'Inicio' : k === total && n === total ? 'Final' : k === 2 ? 'Descanso' : k > 4 ? 'TE' : k + 'C';
  const line = pts.map((v, k) => x(k) + ',' + y(v)).join(' '), area = `${x(0)},${mid} ${line} ${x(n)},${mid}`;
  let grid = '', marks = '';
  for (let k = 0; k <= total; k++) grid += `<line class="gr" x1="${x(k)}" x2="${x(k)}" y1="24" y2="${Hh - 30}"/><text x="${x(k)}" y="${Hh - 8}" text-anchor="middle">${labX(k)}</text>`;
  for (let k = 1; k <= n; k++) { const v = pts[k], col = v > 0 ? 'var(--away)' : v < 0 ? 'var(--home)' : 'var(--t3)', txt = v === 0 ? 'Empate' : (v > 0 ? T[i.L].a : T[i.R].a) + ' +' + Math.abs(v), w = txt.length * 6.300 + 12, cy = v >= 0 ? y(v) - 26 : y(v) + 10;
    marks += `<circle cx="${x(k)}" cy="${y(v)}" r="5.500" fill="${col}" stroke="var(--card)" stroke-width="2.500"/><rect x="${x(k) - w / 2}" y="${cy}" width="${w}" height="17" rx="8.500" fill="${col}"/><text class="chip" x="${x(k)}" y="${cy + 12.300}" text-anchor="middle">${txt}</text>`; }
  return `<div class="chart mgc"><svg viewBox="0 0 ${W} ${Hh}" role="img" aria-label="Ventaja al cierre de cada cuarto"><defs><clipPath id="${id}a"><rect x="0" y="0" width="${W}" height="${mid}"/></clipPath><clipPath id="${id}b"><rect x="0" y="${mid}" width="${W}" height="${Hh - mid}"/></clipPath></defs>
    ${grid}<polygon points="${area}" fill="var(--away)" opacity=".26" clip-path="url(#${id}a)"/><polygon points="${area}" fill="var(--home)" opacity=".26" clip-path="url(#${id}b)"/>
    <line class="zr" x1="${x0 - 8}" x2="${x1 + 8}" y1="${mid}" y2="${mid}"/><polyline points="${line}" fill="none" stroke="var(--away)" stroke-width="2.600" stroke-linejoin="round" clip-path="url(#${id}a)"/><polyline points="${line}" fill="none" stroke="var(--home)" stroke-width="2.600" stroke-linejoin="round" clip-path="url(#${id}b)"/>
    <circle cx="${x(0)}" cy="${mid}" r="3.500" fill="var(--t3)"/>${marks}</svg>
    <span class="mgl" style="top:14px">${logo(i.L)}</span><span class="mgl" style="bottom:36px">${logo(i.R)}</span></div>
    <div class="cap">Arriba de la línea gana ${esc(T[i.L].s)}; abajo, ${esc(T[i.R].s)}.</div>`;
}
function lineScore(i) {
  const cols = Math.max(4, i.lq.length);
  const row = (k, q, oq, win) => `<tr class="${i.status === 'final' && !win ? 'lose' : ''}"><td class="tn">${logo(k)}${T[k].a}</td>${Array.from({length: cols}, (_, c) => c < i.periods ? `<td class="${q[c] > oq[c] ? 'hi' : ''}">${q[c]}</td>` : '<td>–</td>').join('')}<td class="tot">${sum(q, i.periods)}</td></tr>`;
  return `<div class="ls"><table><tr><th class="tn"></th>${Array.from({length: cols}, (_, c) => `<th>${c < 4 ? c + 1 : 'TE'}</th>`).join('')}<th>T</th></tr>${row(i.L, i.lq, i.rq, i.ls > i.rs)}${row(i.R, i.rq, i.lq, i.rs > i.ls)}</table></div>`;
}
function figures(i) {
  const top = (k, f) => boxOf(i, k).sort((a, b) => b[f] - a[f])[0];
  return [['pts','Puntos'],['reb','Rebotes'],['ast','Asist.']].map(([f, l]) => {
    const a = top(i.L, f), b = top(i.R, f);
    return `<div class="ldr"><button class="p ${a[f] >= b[f] ? 'best' : ''}" data-go="player:${a.pid}"><span class="v">${a[f]}</span><span class="nm">${esc(a.n)}</span></button><span class="k">${l}</span><button class="p r ${b[f] >= a[f] ? 'best' : ''}" data-go="player:${b.pid}"><span class="v">${b[f]}</span><span class="nm">${esc(b.n)}</span></button></div>`;
  }).join('');
}
function pointMix(i) {
  const row = k => { const B = boxOf(i, k), tp = sum(B.map(p => p.tpm)), ft = sum(B.map(p => p.ftm)), pts = sum(B.map(p => p.pts)), two = pts - 3 * tp - ft, bench = sum(B.filter(p => !p.st).map(p => p.pts)), anySt = B.some(p => p.st);
    return `<div class="row"><div class="hd">${esc(T[k].s)}<span>${anySt ? `Banca: ${bench} pts` : ''}</span></div><div class="bar"><i class="b2" style="flex:${two}">${two}</i><i class="b3" style="flex:${3 * tp}">${3 * tp}</i><i class="b1" style="flex:${ft}">${ft}</i></div></div>`; };
  return `<div class="mix">${row(i.L)}${row(i.R)}<div class="lg"><span><i style="background:#475569"></i>De dos</span><span><i style="background:var(--accent)"></i>De tres</span><span><i style="background:#94a3b8"></i>Tiros libres</span></div></div>`;
}
const liveNote = `<div class="note"><b>Lunes simulado.</b> Este marcador es el real al cierre del tercer cuarto. Para ver un en vivo de verdad, con impulso y estadísticas, elige arriba <b>Mar 1 · en vivo real</b>.</div>`;
const statsSoon = `<div class="note"><b>Estadísticas en camino.</b> El proveedor envía las primeras unos minutos después del inicio y luego las renueva cada 5 o 6 minutos.</div>`;
const stamp = i => { if (i.status !== 'live') return ''; const m = Math.max(0, Math.round((RP.t - i.stT) / 60)); return `<div class="upd"><i></i>Estadísticas de hace ${m < 1 ? 'menos de 1' : m} min. El marcador sí va al momento.</div>`; };
// Every reading of the scoreboard so far. x = minute of the game; l / r = points of the left and right team.
function timeline(i) {
  const raw = LV.g[i.id].f.filter(f => f[0] <= RP.t && f[1] !== 'NS').map(([t, st, tm, hq, aq]) => {
    const fin = st === 'FT' || st === 'AOT', q = fin ? hq.length : st === 'HT' ? 2 : st[0] === 'B' ? +st[1] : QN[st], brk = !(st in QN), len = q > 4 ? 5 : 12, base = q > 4 ? 48 : (q - 1) * 12;
    return {min:brk ? base + len : base + clamp((tm || 1) - 1, 0, len - 1), brk, l:sum(aq), r:sum(hq)}; });
  const total = raw.some(p => p.min > 48) ? 53 : 48, mins = Array.from({length: total}, () => [0, 0]), pts = [{x:0, l:0, r:0, d:0}];
  let pl = 0, pr = 0;
  raw.forEach((p, k) => {
    let a = k, b = k; while (a > 0 && raw[a - 1].min === p.min && !raw[a - 1].brk) a--; while (b + 1 < raw.length && raw[b + 1].min === p.min && !raw[b + 1].brk) b++;
    p.x = p.brk ? p.min : p.min + (k - a + 1) / (b - a + 2);
    const m = clamp(p.brk ? p.min - 1 : p.min, 0, total - 1); mins[m][0] += Math.max(0, p.l - pl); mins[m][1] += Math.max(0, p.r - pr);
    p.dl = p.l - pl; p.dr = p.r - pr; pl = p.l; pr = p.r; pts.push({x:p.x, l:p.l, r:p.r, d:p.l - p.r});
  });
  const last = raw[raw.length - 1], cm = last ? clamp(last.brk ? last.min - 1 : last.min, 0, total - 1) : 0;
  return {raw, pts, mins, total, cm, x:last ? last.x : 0};
}
const qGrid = (total, x, y0, y1, yl) => { let g = ''; const n = total > 48 ? 5 : 4;
  for (let q = 0; q <= n; q++) { const m = q < 5 ? q * 12 : total; if (q > 0 && q < n) g += `<line class="gr" x1="${x(m)}" x2="${x(m)}" y1="${y0}" y2="${y1}"/>`;
    if (q < n) g += `<text x="${(x(m) + x(q === 4 ? total : m + 12)) / 2}" y="${yl}" text-anchor="middle">${q < 4 ? q + 1 + 'C' : 'TE'}</text>`; }
  return g; };
// Impulso: who is scoring now. The NBA cousin of the pressure index in football.
function impulso(i, tl) {
  const lv = i.status === 'live', {mins, total, cm} = tl, A = T[i.L].s, B = T[i.R].s;
  const W = 320, H = 128, x0 = 26, x1 = W - 6, mid = 54, amp = 44, bw = (x1 - x0) / total, x = m => x0 + bw * m;
  const mx = clamp(Math.max(...mins.map(([a, b]) => Math.abs(a - b))), 5, 8);        // one wild minute must not flatten the rest
  let bars = '';
  mins.forEach(([a, b], m) => { const v = a - b; if (m > cm) return; if (!v) { bars += `<rect x="${x(m) + .7}" y="${mid - .8}" width="${bw - 1.4}" height="1.600" rx=".8" fill="var(--t3)" opacity=".5"/>`; return; }
    const h = Math.max(4, Math.min(1, Math.abs(v) / mx) * amp); bars += `<rect x="${x(m) + .7}" y="${v > 0 ? mid - h : mid}" width="${bw - 1.4}" height="${h}" rx="1.500" fill="var(${v > 0 ? '--away' : '--home'})" opacity="${m > cm - 5 || !lv ? 1 : .55}"/>`; });
  const svg = `<div class="chart mgc"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Impulso minuto a minuto">${qGrid(total, x, 6, H - 22, H - 6)}<line class="zr" x1="${x0}" x2="${x1}" y1="${mid}" y2="${mid}"/>${bars}${lv ? `<line x1="${x(cm + 1)}" x2="${x(cm + 1)}" y1="6" y2="${H - 22}" stroke="var(--live)" stroke-width="1.400"/>` : ''}</svg>
    <span class="mgl sm" style="top:6px">${logo(i.L)}</span><span class="mgl sm" style="bottom:28px">${logo(i.R)}</span></div>`;
  if (!lv) return `<div class="blk"><h3>Impulso del partido</h3>${svg}<div class="cap">Cada barra es un minuto de juego: hacia arriba anotó más ${esc(A)}; hacia abajo, ${esc(B)}.</div></div>`;
  const win = mins.slice(Math.max(0, cm - 4), cm + 1), a5 = sum(win.map(m => m[0])), b5 = sum(win.map(m => m[1])), d = a5 - b5;
  let run = 0, side = 0;                      // points in a row by the same team, read from the end
  for (let k = tl.raw.length - 1; k >= 0; k--) { const p = tl.raw[k], sd = p.dl > 0 && p.dr > 0 ? 2 : p.dl > 0 ? -1 : p.dr > 0 ? 1 : 0; if (!sd) continue; if (sd === 2 || (side && sd !== side)) break; side = sd; run += sd < 0 ? p.dl : p.dr; }
  const span = Math.min(5, cm + 1), w = span === 1 ? 'el último minuto' : `los últimos ${span} minutos`;
  const head = a5 + b5 < 4 ? 'Apenas se mueve el marcador.' : Math.abs(d) <= 2 ? `Parejo: <span class="nb">${a5}–${b5}</span> en ${w}.` : `<em>${d > 0 ? A : B}</em> ${Math.abs(d) >= 8 ? 'está encendido' : 'lleva el impulso'}: parcial de <span class="nb">${Math.max(a5, b5)}–${Math.min(a5, b5)}</span> en ${w}.`;
  const sh = a5 + b5 ? a5 / (a5 + b5) : .5;
  return `<div class="blk imp"><h3>Impulso${run >= 7 ? `<span class="runc">🔥 Racha ${run}–0 de ${esc(side < 0 ? A : B)}</span>` : ''}</h3><div class="story">${head}</div>
    <div class="prob"><div class="nums"><div>${a5}<small>${esc(A)}</small></div><div>${b5}<small>${esc(B)}</small></div></div><div class="trk"><i style="flex:${Math.max(.06, sh)}"></i><i style="flex:${Math.max(.06, 1 - sh)}"></i></div></div>
    ${svg}<div class="cap">Arriba, puntos de cada equipo en ${w} de juego. Cada barra es un minuto: hacia arriba anotó más ${esc(A)}; hacia abajo, ${esc(B)}.</div></div>`;
}
function leadChart(i, tl) {
  const {pts, total} = tl, lv = i.status === 'live', W = 320, Hh = 190, x0 = 26, x1 = W - 8, mid = 88, amp = 52, id = 'ld' + i.id;
  const mx = Math.max(8, ...pts.map(p => Math.abs(p.d))), x = m => x0 + (x1 - x0) * m / total, y = v => mid - v / mx * amp;
  let line = ''; pts.forEach((p, k) => { if (k) line += ` ${x(p.x)},${y(pts[k - 1].d)}`; line += ` ${x(p.x)},${y(p.d)}`; });
  const end = pts[pts.length - 1], area = `${x(0)},${mid}${line} ${x(end.x)},${mid}`;
  const col = end.d > 0 ? 'var(--away)' : end.d < 0 ? 'var(--home)' : 'var(--t3)', txt = end.d === 0 ? 'Empate' : (end.d > 0 ? T[i.L].a : T[i.R].a) + ' +' + Math.abs(end.d), w = txt.length * 6.300 + 12;
  const cx = clamp(x(end.x), x0 + w / 2, x1 - w / 2), cy = end.d >= 0 ? y(end.d) - 26 : y(end.d) + 10;
  let maxL = 0, maxR = 0, chg = 0, ties = 0, sg = 0, prev = 0;
  pts.forEach(p => { maxL = Math.max(maxL, p.d); maxR = Math.max(maxR, -p.d); const s2 = Math.sign(p.d); if (s2 && sg && s2 !== sg) chg++; if (s2) sg = s2; if (!p.d && prev) ties++; prev = p.d; });
  return `<div class="chart mgc"><svg viewBox="0 0 ${W} ${Hh}" role="img" aria-label="Ventaja minuto a minuto"><defs><clipPath id="${id}a"><rect x="0" y="0" width="${W}" height="${mid}"/></clipPath><clipPath id="${id}b"><rect x="0" y="${mid}" width="${W}" height="${Hh - mid}"/></clipPath></defs>
    ${qGrid(total, x, 14, Hh - 28, Hh - 8)}<polygon points="${area}" fill="var(--away)" opacity=".26" clip-path="url(#${id}a)"/><polygon points="${area}" fill="var(--home)" opacity=".26" clip-path="url(#${id}b)"/>
    <line class="zr" x1="${x0}" x2="${x1}" y1="${mid}" y2="${mid}"/><polyline points="${line}" fill="none" stroke="var(--away)" stroke-width="2.200" stroke-linejoin="round" clip-path="url(#${id}a)"/><polyline points="${line}" fill="none" stroke="var(--home)" stroke-width="2.200" stroke-linejoin="round" clip-path="url(#${id}b)"/>
    <circle cx="${x(end.x)}" cy="${y(end.d)}" r="5" fill="${col}" stroke="var(--card)" stroke-width="2.500"/><rect x="${cx - w / 2}" y="${cy}" width="${w}" height="17" rx="8.500" fill="${col}"/><text class="chip" x="${cx}" y="${cy + 12.300}" text-anchor="middle">${txt}</text></svg>
    <span class="mgl sm" style="top:6px">${logo(i.L)}</span><span class="mgl sm" style="bottom:32px">${logo(i.R)}</span></div>
    ${strip([[maxL ? '+' + maxL : '—', 'Máx. ' + T[i.L].a], [maxR ? '+' + maxR : '—', 'Máx. ' + T[i.R].a], [chg, chg === 1 ? 'Cambio de líder' : 'Cambios de líder'], [ties, ties === 1 ? 'Empate' : 'Empates']]).replace('class="strip"', 'class="strip s4"')}`;
}
function paneVivo(i) {
  const tl = timeline(i), lv = i.status === 'live', has = [i.L, i.R].every(k => boxOf(i, k).length);
  let h = (lv ? impulso(i, tl) : '') + `<div class="blk"><h3>${lv ? 'Ahora mismo' : 'El partido en una línea'}</h3><div class="story">${story(i)}</div><h3 class="h3b">Ventaja minuto a minuto</h3>${leadChart(i, tl)}</div>` + (lv ? '' : impulso(i, tl));
  if (has) h += `<div class="blk"><h3>Figuras${lv ? ' hasta ahora' : ''}</h3>${stamp(i)}<div class="sides"><span>${logo(i.L)}${esc(T[i.L].s)}</span><span>${esc(T[i.R].s)}${logo(i.R)}</span></div>${figures(i)}</div><div class="blk"><h3>De dónde ${lv ? 'vienen' : 'vinieron'} los puntos</h3>${pointMix(i)}</div>`;
  else h += statsSoon;
  return h + infoBlk(i);
}
const noBox = `<div class="note"><b>Sin estadísticas.</b> El proveedor no tiene las estadísticas de este partido.</div>`;
const infoBlk = i => `<div class="blk"><h3>Información</h3><div class="kv"><span>Arena</span><b>${esc(i.g.venue || '—')}</b></div><div class="kv"><span>Inicio</span><b>${fmtDate(i.date, 1)} · ${t12(i.t)}</b></div><div class="kv"><span>Competencia</span><b>${esc(i.comp)}</b></div></div>`;

function paneResumen(i) {
  if (i.status === 'sched') return panePrevia(i);
  if (i.rt) return paneVivo(i);
  let h = `<div class="blk"><h3>${i.status === 'live' ? 'Ahora mismo' : 'El partido en una línea'}</h3><div class="story">${story(i)}</div></div><div class="blk"><h3>Ventaja al cierre de cada cuarto</h3>${marginChart(i)}</div>`;
  if (i.status === 'final' && D.B[i.id]) h += `<div class="blk"><h3>Figuras</h3><div class="sides"><span>${logo(i.L)}${esc(T[i.L].s)}</span><span>${esc(T[i.R].s)}${logo(i.R)}</span></div>${figures(i)}</div><div class="blk"><h3>De dónde vinieron los puntos</h3>${pointMix(i)}</div>`;
  else h += i.status === 'live' ? liveNote : noBox;
  return h + infoBlk(i);
}
const formDots = (seq, n = 5) => `<span class="fb">${seq.slice(-n).map(w => `<i class="${w ? 'g' : 'p'}">${w ? 'G' : 'P'}</i>`).join('')}</span>`;
function trends(i) {
  const out = [], A = M.rec[i.L], H = M.rec[i.R];
  for (const R of [A, H]) if (R.stkN >= 3) out.push(`<b>${esc(T[R.t].s)}</b> lleva ${R.stkN} ${R.stkW ? 'victorias' : 'derrotas'} seguidas.`);
  if (H.hseq.length >= 5) out.push(`<b>${esc(T[H.t].s)}</b> ganó ${sum(H.hseq.slice(-5).map(Number))} de sus últimos 5 en casa.`);
  if (A.aseq.length >= 5) out.push(`<b>${esc(T[A.t].s)}</b> ganó ${sum(A.aseq.slice(-5).map(Number))} de sus últimos 5 de visitante.`);
  return out.slice(0, 3);
}
function predictions(i) {      // same carousel as football; percentages only, never a vote count
  const v = S.votes[i.id] || {}, o = D.odds[i.id], seed = n => ((i.id * 7 + n * 13) % 17) - 8;
  const pR = clamp((o ? o.ph : 50) + seed(1), 18, 82), pO = clamp(50 + seed(2) * 2, 26, 74);
  const top = k => Object.values(M.ps).filter(p => p.team === k && p.gp >= M.rec[k].n * .5).sort((x, y) => avg(y, 'pts') - avg(x, 'pts'))[0];
  const tl = top(i.L), tr = top(i.R), s1 = clamp(40 + seed(3), 25, 55), s2 = clamp(36 - seed(3), 22, 50);
  const cards = [{q:'w', t:'¿Quién crees que ganará?', o:[['L', T[i.L].a, T[i.L].s, 100 - pR], ['R', T[i.R].a, T[i.R].s, pR]]}];
  if (o && o.total) cards.push({q:'t', t:`¿Habrá más de ${o.total} puntos?`, o:[['o', 'Más', 'puntos', pO], ['u', 'Menos', 'puntos', 100 - pO]]});
  if (tl && tr) cards.push({q:'s', t:'¿Quién anotará más?', o:[['a', ini(P(tl.pid).full), P(tl.pid).n, s1], ['b', ini(P(tr.pid).full), P(tr.pid).n, s2], ['c', 'Otro', 'jugador', 100 - s1 - s2]]});
  const done = cards.filter(c => v[c.q]).length;
  return `<div class="prh"><i></i><b>Predicciones</b><span>· NBA</span><span class="sp1"></span><em>${done}/${cards.length}</em></div><div class="prc">${cards.map(c => `<div class="prd"><h4>${c.t}</h4><div class="pro">${c.o.map(([k, big, sub, pct]) =>
    `<button class="po ${v[c.q] === k ? 'sel' : ''} ${v[c.q] ? 'done' : ''}" data-vote="${i.id}:${c.q}:${k}"><b>${esc(big)}</b><span>${esc(sub)}</span>${v[c.q] ? `<em>${pct}%</em>` : ''}</button>`).join('')}</div></div>`).join('')}</div>`;
}
function panePrevia(i) {
  const o = D.odds[i.id], hh = D.h2h[i.id], A = M.rec[i.L], H = M.rec[i.R];
  let h = predictions(i);
  if (o) h += `<div class="blk"><h3>Hacia dónde se inclina</h3><div class="prob"><div class="nums"><div>${100 - o.ph}%<small>${esc(T[i.L].s)}</small></div><div>${o.ph}%<small>${esc(T[i.R].s)}</small></div></div><div class="trk"><i style="flex:${100 - o.ph}"></i><i style="flex:${o.ph}"></i></div></div><div class="kvs">${o.spread ? kv('Ventaja esperada', `${esc(T[o.spread < 0 ? i.R : i.L].s)} por ${Math.abs(o.spread)}`) : ''}${o.move ? kv('Movimiento del mercado', `${esc(T[o.move > 0 ? i.R : i.L].s)} +${Math.abs(o.move)} pts desde la mañana`) : ''}${o.total ? kv('Puntos esperados', `${Math.round(o.total)} <small>la liga promedia ${Math.round(M.avgTotal)}</small>`) : ''}</div>
    <div class="cap">${o.total ? (o.total > M.avgTotal + 5 ? 'Se espera un partido de muchos puntos. ' : o.total < M.avgTotal - 5 ? 'Se espera un partido de pocos puntos. ' : 'Se espera un marcador cercano al promedio. ') : ''}Lectura de los momios del mercado, sin nombres de casas.</div></div>`;
  const row = (l, a, b) => `<div class="vs"><b>${a}</b><span>${l}</span><b>${b}</b></div>`;
  const rest = k => { const cal = M.rec[k].cal, pv = cal[cal.findIndex(g => g.id === i.id) - 1]; if (!pv) return '—'; const d = Math.round((Date.parse(i.date) - Date.parse(pv.date)) / 864e5); return d <= 1 ? '<span class="warn">Jugó ayer</span>' : `${d - 1} ${d === 2 ? 'día' : 'días'}`; };
  h += `<div class="blk"><h3>Cómo llegan</h3><div class="sides"><span>${logo(i.L)}${esc(T[i.L].s)}</span><span>${esc(T[i.R].s)}${logo(i.R)}</span></div>
    ${row('Récord', recStr(i.L), recStr(i.R))}${row('Lugar en su conferencia', ord(M.pos[i.L]) + ' ' + CONF_ES[D.conf[i.L]], ord(M.pos[i.R]) + ' ' + CONF_ES[D.conf[i.R]])}
    ${row('Últimos 5', formDots(A.seq), formDots(H.seq))}${row('De visitante / En casa', `${A.aw}-${A.al}`, `${H.hw}-${H.hl}`)}
    ${row('Descanso', rest(i.L), rest(i.R))}${row('Puntos por partido', f1(A.pf / A.n), f1(H.pf / H.n))}${row('Puntos que recibe', f1(A.pa / A.n), f1(H.pa / H.n))}
    ${trends(i).length ? `<ul class="tr">${trends(i).map(t => `<li>${t}</li>`).join('')}</ul>` : ''}</div>`;
  h += court(i, 'prob');
  if (hh && hh.played.length) h += `<div class="blk"><h3>Últimos enfrentamientos</h3>${hh.played.slice(-3).reverse().map(h2row).join('')}</div>`;
  const on = ((S.follow.has(i.L) || S.follow.has(i.R)) && !S.gmute.has(i.id)) || S.gfollow.has(i.id);
  return h + infoBlk(i) + `<button class="cta ${on ? 'on' : ''}" data-gf="${i.id}">${on ? '✓ Sigues este partido' : '🔔 Seguir solo este partido'}</button>`;
}
const RANK = p => ({C:0, F:1, G:2})[p.pos] ?? 1;
const SLOTS = [[50, 12], [17, 21.500], [83, 21.500], [31, 36.500], [69, 36.500]];   // centre, forwards, guards: top half, basket at the top
const lum = hex => { const n = parseInt(hex.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) / 255; };
function five(i, k) {            // the five who started; when the provider did not flag starters, the five with most minutes
  const B = boxOf(i, k), st = B.filter(p => p.st);
  return {flagged:st.length === 5, list:(st.length === 5 ? st : B.sort((a, b) => b.sec - a.sec).slice(0, 5)).sort((a, b) => RANK(a) - RANK(b))};
}
// Court drawn to real proportions (500 x 900 = 50 ft x 90 ft), same treatment as the football pitch: stripes, white lines, coloured dots.
function court(i, mode) {
  const prob = mode === 'prob', live = mode === 'live', src = k => prob ? lastFinal(k) : i;
  const sL = src(i.L), sR = src(i.R); if (!sL || !sR || !D.B[sL.id] || !D.B[sR.id]) return '';
  const fL = five(sL, i.L), fR = five(sR, i.R), ps = p => M.ps[p.pid];
  const val = p => prob ? (ps(p) ? f1(avg(ps(p), 'pts')) : '–') : p.pts;
  const sub = p => live ? (POS_ES[p.pos] || '') : prob ? (ps(p) ? `${f1(avg(ps(p), 'reb'))} reb · ${f1(avg(ps(p), 'ast'))} ast` : '') : `${p.reb} reb · ${p.ast} ast`;
  const best = live ? -1 : Math.max(...[...fL.list, ...fR.list].map(p => +val(p) || 0));
  const [colL, colR] = colors(i);
  const half = (f, k, flip) => { const col = k === i.L ? colL : colR, tt = lum(col) > .62 ? '#111827' : '#fff';
    return f.list.map((p, n) => { const [x, y] = SLOTS[n];
      return `<button class="pl" data-go="player:${p.pid}" style="left:${x}%;top:${flip ? 100 - y : y}%;--tc:${col};--tt:${tt}"><span class="dot">${esc(ini(p.full))}${live ? '' : `<i class="bdg ${+val(p) === best ? 'mx' : ''}">${val(p)}</i>`}</span><span class="lb"><b>${esc(p.n)}</b><small>${sub(p)}</small></span></button>`; }).join(''); };
  const end = k => `<rect x="170" y="0" width="160" height="190" fill="${k === i.L ? colL : colR}" opacity=".5"/><g class="ln"><rect x="170" y="0" width="160" height="190"/><path d="M190 190 a60 60 0 0 0 120 0"/><path d="M190 190 a60 60 0 0 1 120 0" stroke-dasharray="10 9"/><path d="M30 0 V142 A237.500 237.500 0 0 0 470 142 V0"/><path d="M210 52 a40 40 0 0 0 80 0"/><line x1="220" x2="280" y1="40" y2="40" stroke-width="5"/><circle cx="250" cy="52.500" r="8"/></g>`;
  const stripes = Array.from({length: 9}, (_, n) => `<rect x="0" y="${n * 100}" width="500" height="100" fill="var(${n % 2 ? '--ct-b' : '--ct-a'})"/>`).join('');
  const flagged = fL.flagged && fR.flagged;
  const cap = prob ? `Es el quinteto que abrió el último partido de cada equipo (${esc(T[i.L].s)}: ${fmtDate(sL.date)}; ${esc(T[i.R].s)}: ${fmtDate(sR.date)}). La etiqueta es su promedio de puntos esta temporada. No considera lesiones.`
    : live ? 'Quinteto inicial de cada equipo. No sabemos quién está en la cancha en este momento: el proveedor no informa los cambios.'
    : `${i.status === 'live' ? 'No sabemos quién está en la cancha ahora: el proveedor no informa los cambios. ' : ''}${flagged ? 'La etiqueta es los puntos de cada titular.' : 'El proveedor no marcó titulares en este partido: se muestran los cinco con más minutos y sus puntos.'} En verde, el máximo anotador en cancha.`;
  return `<div class="blk cblk"><h3>${prob ? 'Quinteto probable' : flagged ? (live ? 'Quinteto inicial' : 'Quintetos iniciales') : 'Los cinco con más minutos'}</h3><div class="court2"><svg viewBox="0 0 500 900" preserveAspectRatio="none" aria-hidden="true">${stripes}<g>${end(i.L)}</g><g transform="translate(0,900) scale(1,-1)">${end(i.R)}</g><g class="ln"><rect x="1.500" y="1.500" width="497" height="897"/><line x1="0" x2="500" y1="450" y2="450"/><circle cx="250" cy="450" r="60"/></g></svg>
    <span class="mid">${logo(i.R)}</span><div class="ctag" style="top:10px">${logo(i.L)}${T[i.L].a}</div><div class="ctag" style="bottom:10px">${logo(i.R)}${T[i.R].a}</div>${half(fL, i.L, false)}${half(fR, i.R, true)}</div><div class="cap">${cap}</div><button class="sharebtn" data-toast="El quinteto se comparte como imagen, igual que la alineación en fútbol."><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V4M8 8l4-4 4 4M5 13v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/></svg>Compartir</button></div>`;
}
const COLS = [['sec','MIN'],['pts','PTS'],['reb','REB'],['ast','AST'],['fgm','TC'],['tpm','3P'],['ftm','TL']];
function paneJugadores(i, c) {
  const rl = i.rt && i.status === 'live';
  if (rl && !D.B[i.id]) return statsSoon;
  if (!rl && i.status === 'live' && D.B[i.id]) return court(i, 'live') + liveNote;
  if (!rl && (i.status !== 'final' || !D.B[i.id])) return i.status === 'final' ? noBox : liveNote;
  const k = c.boxTeam === 'R' ? i.R : i.L, B = boxOf(i, k), sort = c.sort || 'def', anySt = B.some(p => p.st);
  const cell = (p, f) => f === 'sec' ? Math.round(p.sec / 60) : f === 'fgm' ? (p.fga >= 0 ? `${p.fgm}-${p.fga}` : p.fgm) : f === 'tpm' ? `${p.tpm}-${p.tpa}` : f === 'ftm' ? `${p.ftm}-${p.fta}` : p[f];
  const tr = p => { const dd = [p.pts, p.reb, p.ast].filter(v => v >= 10).length; return `<tr data-go="player:${p.pid}"><td class="nm">${esc(p.n)}${dd >= 2 ? `<span class="tag">${dd === 3 ? 'TRIPLE-DOBLE' : 'DOBLE-DOBLE'}</span>` : ''}</td>${COLS.map(([f]) => `<td class="${f === 'pts' ? 'pts' : ''} ${sort === f ? 'on' : ''}">${cell(p, f)}</td>`).join('')}</tr>`; };
  let rows;
  if (sort === 'def' && anySt) rows = `<tr class="grp"><td colspan="8">Titulares</td></tr>${B.filter(p => p.st).map(tr).join('')}<tr class="grp"><td colspan="8">Banca</td></tr>${B.filter(p => !p.st).map(tr).join('')}`;
  else rows = [...B].sort((a, b) => b[sort === 'def' ? 'sec' : sort] - a[sort === 'def' ? 'sec' : sort]).map(tr).join('');
  const tot = f => sum(B.map(p => p[f])), fgKnown = B.every(p => p.fga >= 0);
  rows += `<tr class="totr"><td class="nm">Equipo</td><td></td><td class="pts">${tot('pts')}</td><td>${tot('reb')}</td><td>${tot('ast')}</td><td>${fgKnown ? `${tot('fgm')}-${tot('fga')}` : tot('fgm')}</td><td>${tot('tpm')}-${tot('tpa')}</td><td>${tot('ftm')}-${tot('fta')}</td></tr>`;
  return `${rl ? stamp(i) : ''}${court(i, 'game')}<div class="tseg">${[['L', i.L], ['R', i.R]].map(([s, t]) => `<button data-set="boxTeam=${s}" aria-pressed="${(c.boxTeam || 'L') === s}">${logo(t)}${esc(T[t].s)}</button>`).join('')}</div>
    <div class="bx ${B.some(p => p.fga >= 0) ? 'wfg' : ''}"><table><colgroup><col class="c0"><col class="cs"><col class="cs"><col class="cs"><col class="cs"><col class="cf"><col class="cw"><col class="cw"></colgroup><tr><th><button data-set="sort=def">${sort === 'def' ? 'JUGADOR' : 'JUGADOR ↺'}</button></th>${COLS.map(([f, l]) => `<th class="${sort === f ? 'on' : ''}"><button data-set="sort=${f}">${l}</button></th>`).join('')}</tr>${rows}</table></div>
    <div class="cap">Toca una columna para ordenar y a un jugador para ver su perfil. TC, 3P y TL: anotados-intentados.${fgKnown ? '' : B.some(p => p.fga >= 0) ? ' A algunos jugadores les faltan los tiros de campo intentados.' : ' En este partido el proveedor no dio los tiros de campo intentados.'}</div>`;
}
function paneStats(i) {
  const tb = D.TB[i.id], rl = i.rt && i.status === 'live'; if (!(i.status === 'final' || rl) || !tb || !tb[0] || !tb[1]) return i.status === 'final' ? noBox : rl ? statsSoon : liveNote;
  const a = tb[1], b = tb[0], bench = k => sum(boxOf(i, k).filter(p => !p.st).map(p => p.pts)), anySt = boxOf(i, i.L).some(p => p.st) && boxOf(i, i.R).some(p => p.st);
  const shot = (l, n) => a[n] === null || b[n] === null ? null : {l, av:`${a[n]}/${a[n + 1]}`, bv:`${b[n]}/${b[n + 1]}`, as:pc(a[n], a[n + 1]), bs:pc(b[n], b[n + 1]), an:a[n] / (a[n + 1] || 1), bn:b[n] / (b[n + 1] || 1)};
  const num = (l, x, y, lowWins) => x === null || y === null ? null : {l, av:x, bv:y, an:x, bn:y, lowWins};
  const all = [shot('Tiros de campo', 0), shot('Triples', 2), shot('Tiros libres', 4), num('Rebotes', a[6], b[6]), num('Asistencias', a[7], b[7]), num('Robos', a[8], b[8]), num('Tapones', a[9], b[9]), num('Pérdidas', a[10], b[10], true), anySt ? num('Puntos de la banca', bench(i.L), bench(i.R)) : null];
  const rows = all.filter(Boolean), fgMissing = !all[0];
  return `${rl ? stamp(i) : ''}<div class="blk"><div class="sides"><span><i style="background:var(--away)"></i>${logo(i.L)}${esc(T[i.L].s)}</span><span>${esc(T[i.R].s)}${logo(i.R)}<i style="background:var(--home)"></i></span></div><div class="cmp">${rows.map(r => {
    const mx = Math.max(r.an, r.bn, .0001), aB = r.lowWins ? r.an <= r.bn : r.an >= r.bn, bB = r.lowWins ? r.bn <= r.an : r.bn >= r.an;
    return `<div class="r"><div class="h"><b class="${aB ? '' : 'dim'}">${r.av}${r.as ? ` <small>${r.as}</small>` : ''}</b><span>${r.l}</span><b class="${bB ? '' : 'dim'}">${r.bs ? `<small>${r.bs}</small> ` : ''}${r.bv}</b></div><div class="t"><div><i class="a ${aB ? '' : 'dimb'}" style="width:${r.an / mx * 100}%"></i></div><div><i class="b ${bB ? '' : 'dimb'}" style="width:${r.bn / mx * 100}%"></i></div></div></div>`;
  }).join('')}</div></div>${fgMissing ? `<div class="note"><b>Fila oculta.</b> El proveedor aún no entrega los tiros de campo de este partido. La pantalla esconde lo que falta en lugar de mostrar ceros.</div>` : ''}`;
}
function standTable(rows, hi, zones, wide) {
  const stk = s => `<span class="${s[0] === 'G' ? 'up' : 'dn'}">${s}</span>`;
  if (wide) return `<div class="st-t wd"><table><tr><th>#</th><th>Equipo</th><th>G</th><th>P</th><th>%</th><th>JD</th><th>Casa</th><th>Visita</th><th>PF</th><th>PC</th><th>DIF</th><th>Ú10</th><th>Racha</th></tr>${rows.map((r, n) => { const df = (r.pf - r.pa) / (r.n || 1);
    return `<tr data-go="team:${r.t}" class="${zones ? (n < 6 ? 'z1' : n < 10 ? 'z2' : '') : ''} ${zones && (n === 5 || n === 9) ? 'cut' : ''} ${hi.includes(r.t) ? 'me' : ''}"><td>${n + 1}</td><td class="tn"><span>${logo(r.t)}<i>${esc(T[r.t].s)}</i></span></td><td>${r.w}</td><td>${r.l}</td><td>${r.pct.toFixed(3).replace(/^0/, '')}</td><td>${r.gb ? r.gb : '—'}</td><td>${r.hw}-${r.hl}</td><td>${r.aw}-${r.al}</td><td>${f1(r.pf / (r.n || 1))}</td><td>${f1(r.pa / (r.n || 1))}</td><td class="${df >= 0 ? 'up' : 'dn'}">${df > 0 ? '+' : ''}${f1(df)}</td><td>${r.l10}</td><td>${stk(r.stk)}</td></tr>`; }).join('')}</table></div>`;
  return `<div class="st-t"><table><colgroup><col class="c1"><col class="c2"><col class="cn"><col class="cn"><col class="cpc"><col class="cn"><col class="cl"><col class="cr"></colgroup><tr><th>#</th><th>Equipo</th><th>G</th><th>P</th><th>%</th><th>JD</th><th>Ú10</th><th>Racha</th></tr>${rows.map((r, n) => `<tr data-go="team:${r.t}" class="${zones ? (n < 6 ? 'z1' : n < 10 ? 'z2' : '') : ''} ${zones && (n === 5 || n === 9) ? 'cut' : ''} ${hi.includes(r.t) ? 'me' : ''}"><td>${n + 1}</td><td class="tn"><span>${logo(r.t)}<i>${esc(T[r.t].s)}</i></span></td><td>${r.w}</td><td>${r.l}</td><td>${r.pct.toFixed(3).replace(/^0/, '')}</td><td>${r.gb ? r.gb : '—'}</td><td>${r.l10}</td><td>${stk(r.stk)}</td></tr>`).join('')}</table></div>`;
}
function paneTabla(hi, c) {
  const cur = c.stand || CONF[D.conf[hi[0]] || 'W'];
  let h = `<div class="tseg">${[[CONF.W,'Oeste'],[CONF.E,'Este'],['div','Divisiones']].map(([k, l]) => `<button data-set="stand=${k}" aria-pressed="${cur === k}">${l}</button>`).join('')}</div>`;
  if (cur === 'div') h += Object.keys(D.order.div).map(n => `<div class="subh">${esc(DIV_ES[n] || n)}</div>${standTable(M.stand['d:' + n], hi, false, c.wide)}`).join('');
  else h += standTable(M.stand[cur], hi, true, c.wide) + `<div class="lg"><span><i style="background:var(--emerald)"></i>Playoffs directo (1–6)</span><span><i style="background:var(--accent)"></i>Play-In (7–10)</span></div>`;
  return h + `<div class="cap">Temporada 2026-27. JD: juegos de diferencia con el líder.${c.wide ? ' PF y PC: puntos a favor y en contra por partido. Desliza la tabla para ver todo.' : ''} Últimos 10 y racha los calculamos con los resultados.</div>`;
}
function h2row(x) {
  const hw = x.hs > x.as, np = x.hs === null;
  const go = x.id && M.byId[x.id], tag = go ? 'button' : 'div';
  return `<${tag} class="h2" ${go ? `data-open="bk:${x.id}"` : ''}><div class="dd">${fmtDate(x.d, 1)}${np ? `<br>${t12(x.t)}` : ''}</div><div class="mm"><div class="ln ${!hw && !np ? 'w' : ''}">${logo(x.a)}${esc(T[x.a].s)}<b>${np ? '' : x.as}</b></div><div class="ln ${hw ? 'w' : ''}">${logo(x.h)}${esc(T[x.h].s)}<b>${np ? '' : x.hs}</b></div></div>${go ? '<span class="chv">›</span>' : ''}</${tag}>`;
}
function paneH2H(i) {
  const season = M.fin.filter(g => (g.h === i.h && g.a === i.a) || (g.h === i.a && g.a === i.h)), wins = k => season.filter(g => (g.hs > g.as ? g.h : g.a) === k).length;
  const hh = D.h2h[i.id], asRow = g => ({id:g.id, d:g.date, t:g.t, h:g.h, a:g.a, hs:g.hs, as:g.as});
  const played = hh ? hh.played.filter(x => x.d < '2026-10-20').concat(season.map(asRow)) : season.map(asRow);
  const next = M.rec[i.h].cal.filter(g => g.status !== 'final' && g.id !== i.id && (g.h === i.a || g.a === i.a)).slice(0, 3).map(g => ({id:g.id, d:g.date, t:g.t, h:g.h, a:g.a, hs:null, as:null}));
  let h = `<div class="blk"><h3>Serie de la temporada</h3><div class="series"><div class="s">${logo(i.L)}${esc(T[i.L].s)}</div><span class="n">${wins(i.L)} – ${wins(i.R)}</span><div class="s">${logo(i.R)}${esc(T[i.R].s)}</div></div></div>`;
  if (played.length) h += `<div class="blk"><h3>Últimos enfrentamientos</h3>${played.slice().reverse().slice(0, 6).map(h2row).join('')}</div>`;
  if (next.length) h += `<div class="blk"><h3>Se vuelven a ver</h3>${next.map(h2row).join('')}</div>`;
  if (!hh) h += `<div class="cap">De temporadas anteriores el prototipo solo cargó los partidos del lunes 30 y martes 1.</div>`;
  return h;
}
function game(c) {
  const i = M.byId[c.id], sched = i.status === 'sched', lv = i.status === 'live';
  const tabs = i.past ? [['resumen','Resumen'],['jug','Jugadores'],['stats','Equipos']] : sched ? [['resumen','Previa'],['tabla','Tabla'],['h2h','Historial']] : [['resumen', lv ? 'En vivo' : 'Resumen'],['jug','Jugadores'],['stats','Equipos'],['tabla','Tabla'],['h2h','Historial']];
  if (!tabs.some(t => t[0] === c.tab)) c.tab = 'resumen';
  const lw = i.status === 'final' && i.ls > i.rs, rw = i.status === 'final' && i.rs > i.ls;
  const mid = sched ? `<div class="when">${t12(i.t)}</div><div class="st">${i.date === NOW[S.moment].today ? 'Hoy' : fmtDate(i.date, 1)}</div>`
    : `<div class="big">${scn(i, 'l', !lw && !lv ? 'lo' : '')}<span class="d">–</span>${scn(i, 'r', !rw && !lv ? 'lo' : '')}</div><div class="st ${lv ? 'lv' : ''}">${lv ? '● ' : ''}${i.label}${lv ? '' : ' · ' + fmtDate(i.date, 1)}</div>${i.series ? `<div class="srs">${esc(i.series)}</div>` : ''}`;
  const pane = {resumen:() => paneResumen(i), jug:() => paneJugadores(i, c), stats:() => paneStats(i), tabla:() => paneTabla([i.L, i.R], c), h2h:() => paneH2H(i)}[c.tab]();
  const side = (k, l) => `<button class="side" data-go="team:${k}">${logo(k)}<b>${esc(sched ? T[k].s : T[k].n)}</b><small>${l}${i.past ? '' : sched ? `<br>${recStr(k)}` : ' · ' + recStr(k)}</small></button>`;
  const fol = k => `<button class="fol ${S.follow.has(k) ? 'on' : ''}" data-follow="${k}" aria-label="Seguir a ${esc(T[k].s)}">${S.follow.has(k) ? '✓' : '+'}</button>`;
  const teamF = S.follow.has(i.L) || S.follow.has(i.R), bell = (teamF && !S.gmute.has(i.id)) || S.gfollow.has(i.id);
  const sidew = (k, l) => `<div class="sidew">${side(k, l)}<button class="fol bdg ${S.follow.has(k) ? 'on' : ''}" data-follow="${k}" aria-label="Seguir a ${esc(T[k].s)}">${S.follow.has(k) ? '✓' : '+'}</button></div>`;
  const d = new Date(i.date + 'T12:00:00'), when = `${t12(i.t)} · ${DOW[d.getDay()]} ${fmtDate(i.date)}`;
  const hero = sched ? `<div class="whenp"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>${when}</div>
      <div class="hero pre">${fol(i.L)}${side(i.L, 'Visitante')}<div class="mid"><div class="vsx">VS</div><div class="cd" id="cd" data-game="${i.id}">${countdown(i)}</div></div>${side(i.R, 'Local')}${fol(i.R)}</div>`
    : `<div class="hero">${sidew(i.L, 'Visitante')}<div class="mid">${mid}</div>${sidew(i.R, 'Local')}</div>${lineScore(i)}`;
  const mini = `<div class="mini">${logo(i.L)}<span class="ms"><b>${sched ? t12(i.t) : `${i.ls} – ${i.rs}`}</b><small class="${lv ? 'lv' : ''}">${sched ? (i.date === NOW[S.moment].today ? 'Hoy' : fmtDate(i.date)) : i.label}</small></span>${logo(i.R)}</div>`;
  const icons = i.past ? `<button class="ib sm" data-toast="Se comparte el resultado como imagen.">${shareIc}</button>` : `<button class="ib sm ${bell ? 'on' : ''}" data-gf="${i.id}" aria-label="Seguir este partido">${bellIc}</button><button class="ib sm ${c.estadio ? 'on' : ''}" data-set="estadio=${c.estadio ? '' : '1'}" aria-label="Modo Estadio">🏟️</button><button class="ib sm" data-toast="Se comparte el partido como imagen.">${shareIc}</button>`;
  return `<div class="view" style="${pair(i)}"><div class="top">${backBtn}<div class="tt"><button class="ttl" data-go="league">${logo(i.cup ? 'lg_cup' : 'lg_nba')}<span>${esc(i.comp)}</span></button>${mini}</div>${icons}</div>
    <div class="scroll">${c.estadio ? '<div class="estp">Modo Estadio · avisos 3 min después</div>' : ''}${hero}
      <div class="gtabs" role="tablist">${tabs.map(([k, l]) => `<button class="gt" role="tab" data-set="tab=${k}" aria-selected="${c.tab === k}">${l}</button>`).join('')}</div><div class="pane">${pane}</div></div></div>`;
}
const shareIc = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V4M8 8l4-4 4 4M5 13v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/></svg>`;

/* ── Profiles: same skeleton as the football ones ── */
const ptabs = (tabs, c) => `<div class="ptabs" role="tablist">${tabs.map(([k, l]) => `<button class="pt" role="tab" data-set="tab=${k}" aria-selected="${c.tab === k}">${l}</button>`).join('')}</div>`;
const follow = l => `<span class="follow">${l}</span>`;
const strip = arr => `<div class="strip">${arr.map(([v, l]) => `<div><b>${v}</b><span>${l}</span></div>`).join('')}</div>`;
const kv = (l, v) => `<div class="kv"><span>${l}</span><b>${v}</b></div>`;
function matchCard(i, k) {
  const sc = i.status !== 'sched';
  return `<button class="pc mcard" data-open="bk:${i.id}"><div class="mtop"><span class="chip">🏀 NBA</span><span>${fmtDate(i.date)}${sc ? '' : ' · ' + t12(i.t)}</span></div>
    <div class="mrow2"><div class="mt">${logo(i.L)}<b>${esc(T[i.L].s)}</b></div><div class="msc">${sc ? `${i.ls}<i>–</i>${i.rs}` : '<em>VS</em>'}</div><div class="mt">${logo(i.R)}<b>${esc(T[i.R].s)}</b></div></div></button>`;
}
function gameRow(i, k) {
  const sc = i.status === 'final', won = sc && (i.h === k ? i.hs > i.as : i.as > i.hs);
  return `<button class="grow" data-open="bk:${i.id}"><div class="dd">${fmtDate(i.date)}<small>${sc ? '' : t12(i.t)}</small></div><div class="mm"><div class="ln ${i.L === k ? 'me' : ''}">${logo(i.L)}${esc(T[i.L].s)}</div><div class="ln ${i.R === k ? 'me' : ''}">${logo(i.R)}${esc(T[i.R].s)}</div></div>
    <div class="scs">${sc ? `<b>${i.ls}</b><b>${i.rs}</b>` : ''}</div>${sc ? `<span class="res ${won ? 'g' : 'p'}">${won ? 'G' : 'P'}</span>` : '<span class="res n"></span>'}</button>`;
}
function team(c) {
  const k = c.t, R = M.rec[k], x = M.ts[k], cf = D.conf[k], roster = Object.values(M.ps).filter(p => p.team === k);
  const tabs = [['resumen','Resumen'],['partidos','Partidos'],['plantilla','Plantilla'],['tabla','Tabla']];
  const last = lastFinal(k), next = nextGame(k), per = v => f1(v / (x.n || 1));
  let pane = '';
  if (c.tab === 'resumen') {
    const conf = M.stand[CONF[cf]], at = conf.findIndex(r => r.t === k), from = Math.max(0, Math.min(at - 2, conf.length - 5));
    const topBy = f => roster.filter(p => p.gp >= R.n * 0.5).sort((a, b) => avg(b, f) - avg(a, f))[0];
    const rk = (fn, desc) => `<small>${ord(rankTeam(k, fn, desc))} de 30</small>`;
    const venue = (() => { const m = {}; R.cal.filter(i => i.h === k && i.g.venue).forEach(i => { m[i.g.venue] = (m[i.g.venue] || 0) + 1; }); return Object.keys(m).sort((a, b) => m[b] - m[a])[0]; })();
    pane = `${last ? `<div class="slabel">Último partido</div>${matchCard(last, k)}` : ''}${next ? `<div class="slabel">Próximo partido</div>${matchCard(next, k)}` : ''}
      <div class="pc"><div class="pch"><b>Forma reciente</b><span>últimos ${Math.min(10, R.seq.length)}</span></div><div class="pcb">${formDots(R.seq, 10)}</div></div>
      <button class="pc" data-set="tab=tabla"><div class="pch"><b>En la tabla</b><em>#${M.pos[k]} ${CONF_ES[cf]}</em></div><table class="mini"><tr><th>#</th><th>Equipo</th><th>G</th><th>P</th><th>%</th></tr>${conf.slice(from, from + 5).map(r => `<tr class="${r.t === k ? 'me' : ''}"><td>${r.pos}</td><td class="tn"><span>${logo(r.t)}${esc(T[r.t].s)}</span></td><td>${r.w}</td><td>${r.l}</td><td>${r.pct.toFixed(3).replace(/^0/, '')}</td></tr>`).join('')}</table><div class="race"><span class="rt ${raceLine(k)[0]}">${raceLine(k)[1]}</span>${raceLine(k)[2]}</div><div class="more">Ver tabla completa ›</div></button>
      <div class="pc"><div class="pch"><b>Líderes del equipo</b><span>por partido</span></div>${[['pts','Puntos'],['reb','Rebotes'],['ast','Asistencias']].map(([f, l]) => { const p = topBy(f); return p ? `<button class="lrow" data-go="player:${p.pid}"><span class="av">${esc(ini(P(p.pid).full))}</span><span class="tx"><b>${esc(P(p.pid).full)}</b><small>${l}</small></span><span class="val">${f1(avg(p, f))}</span></button>` : ''; }).join('')}</div>
      <div class="pc"><div class="pch"><b>Promedios por partido</b><span>lugar en la NBA</span></div><div class="pcb">
        ${kv('Puntos a favor', `${f1(R.pf / R.n)} ${rk(t => M.rec[t].pf / M.rec[t].n, true)}`)}${kv('Puntos en contra', `${f1(R.pa / R.n)} ${rk(t => M.rec[t].pa / M.rec[t].n, false)}`)}
        ${kv('Triples anotados', `${per(x.tpm)} ${rk(t => M.ts[t].tpm / M.ts[t].n, true)}`)}${kv('Rebotes', `${per(x.reb)} ${rk(t => M.ts[t].reb / M.ts[t].n, true)}`)}
        ${kv('Asistencias', `${per(x.ast)} ${rk(t => M.ts[t].ast / M.ts[t].n, true)}`)}${kv('Robos', `${per(x.stl)} ${rk(t => M.ts[t].stl / M.ts[t].n, true)}`)}
        ${kv('Tapones', `${per(x.blk)} ${rk(t => M.ts[t].blk / M.ts[t].n, true)}`)}${kv('Pérdidas', `${per(x.tov)} ${rk(t => M.ts[t].tov / M.ts[t].n, false)}`)}</div></div>
      <div class="pc"><div class="pch"><b>Puntos por cuarto</b><span>promedio</span></div><div class="pcb">${(() => { const d = R.qf.map((v, q) => (v - R.qa[q]) / R.n), hi = Math.max(...d), lo = Math.min(...d);
        return `<table class="qt"><tr><th></th><th>1C</th><th>2C</th><th>3C</th><th>4C</th></tr><tr><td>A favor</td>${R.qf.map(v => `<td>${f1(v / R.n)}</td>`).join('')}</tr><tr><td>En contra</td>${R.qa.map(v => `<td>${f1(v / R.n)}</td>`).join('')}</tr><tr class="df"><td>Diferencia</td>${d.map(v => `<td class="${v === hi ? 'up' : v === lo ? 'dn' : ''}">${v > 0 ? '+' : ''}${f1(v)}</td>`).join('')}</tr></table>`; })()}</div></div>
      <div class="pc"><div class="pch"><b>Información</b></div><div class="pcb">${kv('Conferencia', CONF_ES[cf])}${kv('División', DIV_ES[D.div[k]] || D.div[k])}${venue ? kv('Arena', esc(venue)) : ''}${kv('En casa', `${R.hw}-${R.hl}`)}${kv('De visitante', `${R.aw}-${R.al}`)}${kv('Liga', 'NBA')}</div></div>`;
  } else if (c.tab === 'partidos') {
    const fin = R.cal.filter(i => i.status === 'final').slice(-8), up = R.cal.filter(i => i.status !== 'final').slice(0, 8);
    pane = `<div class="pc"><div class="pch up"><b>Anteriores</b></div>${fin.map(i => gameRow(i, k)).join('')}</div><div class="pc"><div class="pch up"><b>Próximos</b></div>${up.map(i => gameRow(i, k)).join('') || '<div class="pcb">Sin partidos próximos</div>'}</div>`;
  } else if (c.tab === 'plantilla') {
    const grp = [['G','Bases y escoltas'],['F','Aleros'],['C','Centros'],['','Sin posición registrada']];
    pane = `<div class="sline">${roster.length} jugadores con minutos esta temporada · promedios por partido</div>` + grp.map(([g, l]) => { const list = roster.filter(p => D.P[p.pid][2] === g).sort((a, b) => avg(b, 'pts') - avg(a, 'pts'));
      return list.length ? `<div class="pc"><div class="pch pos"><i></i><b>${l}</b><span>${list.length}</span><span class="hc">PJ</span><span class="hc">PTS</span><span class="hc">REB</span><span class="hc">AST</span></div>${list.map(p => `<button class="prow" data-go="player:${p.pid}"><span class="av">${esc(ini(P(p.pid).full))}</span><span class="tx"><b>${esc(P(p.pid).n)}</b><small>${esc(P(p.pid).ctry || '')}</small></span><span class="c">${p.gp}</span><span class="c s">${f1(avg(p, 'pts'))}</span><span class="c">${f1(avg(p, 'reb'))}</span><span class="c">${f1(avg(p, 'ast'))}</span></button>`).join('')}</div>` : ''; }).join('');
  } else pane = paneTabla([k], c);
  return `<div class="view"><div class="top">${backBtn}<div class="tt"><span class="ttl"></span><div class="mini">${logo(k)}<span class="ms"><b>${esc(T[k].n)}</b></span></div></div><span class="ib"></span></div><div class="scroll">
    <div class="phero"><div class="lg">NBA · Conferencia ${CONF_ES[cf]}</div><div class="lbox">${logo(k)}</div><h2>${esc(T[k].n)}</h2><button class="follow ${S.follow.has(k) ? 'on' : ''}" data-follow="${k}">${S.follow.has(k) ? '✓ Siguiendo' : '+ Seguir'}</button>
      ${strip([['#' + M.pos[k], 'Posición'], [recStr(k), 'Récord'], [formDots(R.seq), 'Forma']])}</div>
    ${ptabs(tabs, c)}<div class="pane p2">${pane}</div></div></div>`;
}
function player(c) {
  const p = M.ps[c.p], I = P(c.p), k = p.team, tabs = [['resumen','Resumen'],['stats','Estadísticas'],['partidos','Partidos'],['historial','Historial']];
  const logRow = e => { const i = e.i, home = e.side === 0, opp = home ? i.a : i.h, won = home ? i.hs > i.as : i.as > i.hs, r = e.r;
    return `<tr data-open="bk:${i.id}"><td class="d">${fmtDate(i.date)}</td><td class="o"><span>${home ? 'vs' : '@'} ${logo(opp)}${T[opp].a}</span></td><td><span class="res ${won ? 'g' : 'p'}">${won ? 'G' : 'P'}</span></td><td>${Math.round(r[3] / 60)}</td><td class="s">${r[4]}</td><td>${r[5]}</td><td>${r[6]}</td><td>${r[9]}-${r[10]}</td></tr>`; };
  const logTable = list => `<div class="glog"><table><tr><th>Fecha</th><th>Rival</th><th></th><th>MIN</th><th>PTS</th><th>REB</th><th>AST</th><th>3P</th></tr>${list.map(logRow).join('')}</table></div>`;
  let pane = '';
  if (c.tab === 'resumen') {
    const bar = (l, f, col) => { const v = avg(p, f), top = leaders(f)[0], mx = top ? top.v : v, rk = rankPlayer(c.p, f);
      return `<div class="sbar"><div class="h"><span>${l}${rk ? ` <small>${ord(rk)} de la NBA</small>` : ''}</span><b>${f1(v)}</b></div><div class="t"><i style="width:${Math.min(100, v / (mx || 1) * 100)}%;background:${col}"></i></div></div>`; };
    pane = `<div class="pc pad"><h4>Promedios de temporada</h4><div class="sub">En ${p.gp} partidos, ${f1(p.sec / 60 / p.gp)} minutos por noche</div>${bar('Puntos', 'pts', '#3b82f6')}${bar('Rebotes', 'reb', '#f97316')}${bar('Asistencias', 'ast', '#10b981')}${bar('Triples', 'tpm', '#a855f7')}</div>
      <div class="pc pad"><h4>Últimos 5 partidos</h4>${logTable(p.log.slice(-5).reverse())}</div>
      ${(() => { const sp = f => { const L = p.log.filter(f), n = L.length || 1, s = j => f1(sum(L.map(e => e.r[j])) / n); return `<td>${L.length}</td><td class="s">${s(4)}</td><td>${s(5)}</td><td>${s(6)}</td>`; };
        const l5 = p.log.slice(-5), d = sum(l5.map(e => e.r[4])) / (l5.length || 1) - avg(p, 'pts');
        return `<div class="pc pad"><h4>Dónde rinde más</h4><table class="qt sp"><tr><th></th><th>PJ</th><th>PTS</th><th>REB</th><th>AST</th></tr><tr><td>En casa</td>${sp(e => e.side === 0)}</tr><tr><td>De visitante</td>${sp(e => e.side === 1)}</tr><tr><td>Como titular</td>${sp(e => e.r[2])}</tr><tr><td>Últimos 5</td>${sp(e => l5.includes(e))}</tr></table>
        <div class="cap">En sus últimos 5 partidos promedia ${f1(Math.abs(d))} puntos ${d >= 0 ? 'más' : 'menos'} que en la temporada.</div></div>`; })()}
      <div class="pc pad"><h4>Mejores marcas de la temporada</h4><div class="tiles c4">${[['pts','Puntos'],['reb','Rebotes'],['ast','Asist.'],['tpm','Triples']].map(([f, l]) => `<div class="tile"><b>${p.hi[f]}</b><span>${l}</span></div>`).join('')}</div></div>
      <div class="pc pad"><h4>Información personal</h4><div class="tiles c2">${[['Equipo', esc(T[k].s)], ['Posición', POS_ES[I.pos] || '—'], ['País', esc(I.ctry || '—')], ['Titular en', `${p.gs} de ${p.gp}`]].map(([l, v]) => `<div class="tile l"><span>${l}</span><b>${v}</b></div>`).join('')}</div></div>
      <button class="pc tlink" data-go="team:${k}">${logo(k)}<span class="tx"><b>${esc(T[k].n)}</b><small>NBA · ${recStr(k)}</small></span><span class="chv">›</span></button>`;
  } else if (c.tab === 'stats') {
    const tile = (e, v, l) => `<div class="tile"><i>${e}</i><b>${v}</b><span>${l}</span></div>`;
    pane = `<div class="pc pad"><h4>Temporada 2026-27</h4><div class="tiles c3">${tile('🏟️', p.gp, 'Partidos')}${tile('🔰', p.gs, 'Titular')}${tile('⏱️', f1(p.sec / 60 / p.gp), 'Minutos')}${tile('🏀', f1(avg(p, 'pts')), 'Puntos')}${tile('💪', f1(avg(p, 'reb')), 'Rebotes')}${tile('🅰️', f1(avg(p, 'ast')), 'Asistencias')}</div></div>
      <div class="pc pad"><h4>Tiro</h4>${kv('Tiros de campo', p.fga ? `${pc(p.fgmK, p.fga)} <small>${p.fgmK}/${p.fga}</small>` : '—')}${kv('Triples', `${pc(p.tpm, p.tpa)} <small>${p.tpm}/${p.tpa}</small>`)}${kv('Tiros libres', `${pc(p.ftm, p.fta)} <small>${p.ftm}/${p.fta}</small>`)}${kv('Triples por partido', f1(avg(p, 'tpm')))}</div>
      <div class="pc pad"><h4>Totales</h4>${kv('Puntos', p.pts)}${kv('Rebotes', p.reb)}${kv('Asistencias', p.ast)}${kv('Minutos', Math.round(p.sec / 60))}</div>
      <div class="pc pad"><h4>Grandes noches</h4>${kv('Dobles-dobles', p.dd)}${kv('Partidos de 20 o más puntos', p.g20)}${kv('Partidos de 30 o más puntos', p.g30)}</div>`;
  } else if (c.tab === 'historial') {
    const H = (D.H[c.p] || []).slice().reverse(), row = (s, tk, gp, sec, pts, reb, ast) => `<tr><td class="se"><b>${s}</b>${tk ? `<span>${logo(tk)}${esc(T[tk].s)}</span>` : ''}</td><td>${gp}</td><td class="s">${f1(pts / gp)}</td><td>${f1(reb / gp)}</td><td>${f1(ast / gp)}</td><td>${f1(sec / 60 / gp)}</td></tr>`;
    pane = `<div class="pc pad"><h4>Temporadas recientes</h4><table class="qt hs"><tr><th>Temporada</th><th>PJ</th><th>PTS</th><th>REB</th><th>AST</th><th>MIN</th></tr>${row('2026-27', k, p.gp, p.sec, p.pts, p.reb, p.ast)}${H.map(h => row(h[0].replace(/-20/, '-'), h[1], h[2], h[3], h[4], h[5], h[6])).join('')}</table>
      <div class="cap">Promedios por partido en temporada regular.${H.length ? '' : ' No hay partidos suyos en las tres temporadas anteriores.'}</div></div>`;
  } else pane = `<div class="pc pad"><h4>Partido a partido</h4><div class="sub">${p.gp} partidos esta temporada</div>${logTable(p.log.slice().reverse())}</div>`;
  return `<div class="view"><div class="top">${backBtn}<div class="tt"><span class="ttl"></span><div class="mini">${logo(k)}<span class="ms"><b>${esc(I.full)}</b></span></div></div><span class="ib"></span></div><div class="scroll">
    <div class="phero"><div class="ava">${esc(ini(I.full))}</div><h2 class="big">${esc(I.full)}</h2>
      <div class="aff"><button data-go="team:${k}">${logo(k)}${esc(T[k].n)}</button>${I.ctry ? `<span>· ${esc(I.ctry)}</span>` : ''}</div><div class="lg">${POS_ES[I.pos] ? POS_ES[I.pos] + ' · ' : ''}NBA</div>${follow('+ Seguir')}
      ${strip([[f1(avg(p, 'pts')), 'Puntos'], [f1(avg(p, 'reb')), 'Rebotes'], [f1(avg(p, 'ast')), 'Asist.'], [p.gp, 'PJ']])}</div>
    ${ptabs(tabs, c)}<div class="pane p2">${pane}</div></div></div>`;
}
const LEAD = [['pts','Puntos','PTS'],['reb','Rebotes','REB'],['ast','Asistencias','AST'],['tpm','Triples','3P']];
function league(c) {
  const past = c.season && D.past[c.season], SEAS = ['2026-27', ...Object.keys(D.past)];
  const tabs = past ? [['tabla','Clasificación']] : [['tabla','Clasificación'],['partidos','Partidos'],['lideres','Líderes'],['equipos','Equipos']];
  if (past) c.tab = 'tabla';
  let pane = '';
  if (past) {
    const cf = c.pconf || 'W', rows = past[cf];
    pane = `<div class="tseg">${[['W','Oeste'],['E','Este']].map(([k, l]) => `<button data-set="pconf=${k}" aria-pressed="${cf === k}">${l}</button>`).join('')}</div>
      <div class="st-t"><table><colgroup><col class="c1"><col class="c2"><col class="cl"><col class="cl"><col class="cr"></colgroup><tr><th>#</th><th>Equipo</th><th>G</th><th>P</th><th>%</th></tr>${rows.map(([t, w, l], n) => `<tr data-go="team:${t}" class="${n < 6 ? 'z1' : n < 10 ? 'z2' : ''} ${n === 5 || n === 9 ? 'cut' : ''}"><td>${n + 1}</td><td class="tn"><span>${logo(t)}<i>${esc(T[t].s)}</i></span></td><td>${w}</td><td>${l}</td><td>${(w / (w + l)).toFixed(3).replace(/^0/, '')}</td></tr>`).join('')}</table></div>
      <div class="cap">Tabla final de la temporada regular ${c.season}. Partidos y líderes de temporadas pasadas se consultan igual; el prototipo solo cargó la tabla.</div>`;
  } else if (c.tab === 'tabla') { const g = c.stand || CONF.W; pane = paneTabla(FAV.filter(k => k.startsWith('bk')), {stand:g, wide:true}) + (g === 'div' ? '' : raceCard(g)); }
  else if (c.tab === 'partidos') {
    const days = Object.keys(M.byDate).sort(), at = days.indexOf(NOW[S.moment].today);
    pane = days.slice(Math.max(0, at - 2), at + 4).map(d => `<div class="pc"><div class="pch up"><b>${d === NOW[S.moment].today ? 'Hoy · ' : ''}${fmtDate(d)}</b><span>${M.byDate[d].length} partidos</span></div>${M.byDate[d].map(i => `<button class="grow" data-open="bk:${i.id}"><div class="dd ${i.status === 'live' ? 'lv' : ''}">${i.status === 'final' ? 'Final' : i.status === 'live' ? i.label : t12(i.t)}</div><div class="mm"><div class="ln ${i.status === 'final' && i.ls > i.rs ? 'me' : ''}">${logo(i.L)}${esc(T[i.L].s)}</div><div class="ln ${i.status === 'final' && i.rs > i.ls ? 'me' : ''}">${logo(i.R)}${esc(T[i.R].s)}</div></div><div class="scs">${i.status !== 'sched' ? `<b>${i.ls}</b><b>${i.rs}</b>` : ''}</div><span class="chv">›</span></button>`).join('')}</div>`).join('');
  } else if (c.tab === 'lideres') {
    const f = c.lead || 'pts', L = LEAD.find(x => x[0] === f), list = leaders(f).slice(0, 10);
    pane = `<div class="tseg">${LEAD.map(([k, l]) => `<button data-set="lead=${k}" aria-pressed="${f === k}">${l}</button>`).join('')}</div>
      <div class="pc pad"><h4>${L[1]} por partido</h4><div class="lhead"><span>#</span><span>Jugador</span><span>${L[2]}</span></div>${list.map((x, n) => `<button class="lrow rk${n + 1}" data-go="player:${x.p.pid}"><span class="rk">${n + 1}</span><span class="av">${esc(ini(P(x.p.pid).full))}</span><span class="tx"><b>${esc(P(x.p.pid).full)}</b><small>${logo(x.p.team)}${esc(T[x.p.team].s)}</small></span><span class="val">${f1(x.v)}</span></button>`).join('')}
      <div class="cap">Los calculamos con las estadísticas de cada partido. Cuentan quienes jugaron al menos 60% de los partidos de su equipo.</div></div>${seasonRecords()}`;
  } else pane = Object.entries(CONF).map(([cf, g]) => `<div class="pc pad"><h4>Conferencia ${CONF_ES[cf]} (15)</h4><div class="tiles c3">${M.stand[g].map(r => `<button class="tile tm3" data-go="team:${r.t}">${logo(r.t)}<b>${esc(T[r.t].s)}</b><span>${r.w}-${r.l}</span></button>`).join('')}</div></div>`).join('');
  const smenu = c.smenu ? `<button class="scrim" data-set="smenu=" aria-label="Cerrar"></button><div class="menu sm" role="menu"><div class="mh">Elegir temporada</div>${SEAS.map((s, n) => `<button class="mi" data-set="season=${n ? s : ''}" aria-current="${(c.season || '2026-27') === s}"><span class="tx"><b>${s}</b>${n ? '' : '<small>En curso</small>'}</span>${(c.season || '2026-27') === s ? '<svg class="ck" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5 9-10"/></svg>' : ''}</button>`).join('')}</div>` : '';
  return `<div class="view"><div class="top">${backBtn}<div class="tt"><span class="ttl"></span><div class="mini">${logo('lg_nba')}<span class="ms"><b>NBA</b></span></div></div><span class="ib"></span></div><div class="scroll">
    <div class="phero"><div class="lbox xl">${logo('lg_nba')}</div><h2 class="xl">NBA</h2><div class="aff"><span>🇺🇸 Estados Unidos ·</span><button class="season" data-set="smenu=1">${c.season || '2026-27'} ▾</button></div>
      ${strip(past ? [[30, 'Equipos'], [82, 'Partidos por equipo']] : [[30, 'Equipos'], [M.fin.length, 'Partidos jugados']])}${follow('Seguir liga')}</div>
    ${ptabs(tabs, c)}<div class="pane p2">${pane}</div></div>${smenu}</div>`;
}

/* ── Search: scoped to the sport you are in; from Favoritos it covers every sport, grouped and capped ── */
const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const sportOf = k => k.startsWith('bk') ? 'bk' : k.startsWith('af') ? 'nfl' : 'fb', SP_E = {bk:'🏀', fb:'⚽', nfl:'🏈'};
function searchResults(c) {
  const q = norm(c.q || '').trim(), sc = c.scope, inScope = s => sc === 'all' || sc === s;
  const teams = Object.keys(T).filter(k => inScope(sportOf(k)));
  const trow = k => `<div class="srow"><button class="sgo" ${sportOf(k) === 'bk' ? `data-go="team:${k}"` : 'data-toast="El perfil de fútbol y NFL ya existe o se diseña después."'}>${logo(k)}<span class="tx"><b>${esc(T[k].n)}</b><small>${SP_E[sportOf(k)]} ${sportOf(k) === 'bk' ? 'NBA' : sportOf(k) === 'nfl' ? 'NFL' : 'Fútbol'}</small></span></button><button class="fol sm ${S.follow.has(k) ? 'on' : ''}" data-follow="${k}">${S.follow.has(k) ? '✓' : '+'}</button></div>`;
  const prow = p => `<div class="srow"><button class="sgo" data-go="player:${p.pid}"><span class="av">${esc(ini(P(p.pid).full))}</span><span class="tx"><b>${esc(P(p.pid).full)}</b><small>🏀 ${esc(T[p.team].s)} · ${f1(avg(p, 'pts'))} pts</small></span></button></div>`;
  const grp = (t, rows, total) => rows.length ? `<div class="sgh"><b>${t}</b>${total > rows.length ? `<span>${total} resultados</span>` : ''}</div><div class="sec">${rows.join('')}</div>` : '';
  if (!q) {
    const mine = [...S.follow].filter(k => inScope(sportOf(k)));
    const pop = inScope('bk') ? leaders('pts').slice(0, 4).map(x => x.p) : [];
    return grp('Equipos que sigues', mine.map(trow), 0) + grp('Jugadores destacados', pop.map(prow), 0) + `<div class="cap sc">Busca equipos, jugadores y ligas${sc === 'all' ? ' de todos tus deportes' : ''}.</div>`;
  }
  const rank = (name, followed) => { const n = norm(name), w = n.split(' '); return (followed ? 0 : 4) + (n.startsWith(q) ? 0 : w.some(x => x.startsWith(q)) ? 1 : 2); };
  const tm = teams.filter(k => norm(T[k].n).includes(q)).sort((x, y) => rank(T[x].n, S.follow.has(x)) - rank(T[y].n, S.follow.has(y)) || T[x].n.localeCompare(T[y].n));
  const pl = inScope('bk') ? Object.values(M.ps).filter(p => norm(D.P[p.pid][1]).includes(q)).sort((x, y) => rank(D.P[x.pid][1], S.follow.has(x.team)) - rank(D.P[y.pid][1], S.follow.has(y.team)) || y.pts - x.pts) : [];
  const LG = [['bk','NBA','league'],['bk','NBA Cup',''],['bk','LNBP',''],['fb','Serie A',''],['fb','LaLiga',''],['fb','Premier League',''],['nfl','NFL','']].filter(l => inScope(l[0]) && norm(l[1]).includes(q));
  const lrow = ([s, n, go]) => `<div class="srow"><button class="sgo" ${go ? 'data-go="league"' : 'data-toast="Esta liga se abre igual; el prototipo solo cargó la NBA."'}><span class="av">${SP_E[s]}</span><span class="tx"><b>${n}</b><small>Liga</small></span></button></div>`;
  const out = grp('Equipos', tm.slice(0, 4).map(trow), tm.length) + grp('Jugadores', pl.slice(0, 5).map(prow), pl.length) + grp('Ligas', LG.map(lrow), 0);
  return out || `<div class="empty"><div class="big">🔎</div><b>Sin resultados</b>${sc === 'all' ? 'Prueba con otro nombre.' : 'Prueba en "Todos" para buscar en los demás deportes.'}</div>`;
}
function search(c) {
  if (!c.scope) c.scope = ['bk','fb','nfl'].includes(S.sport) ? S.sport : 'all';
  const chips = [['all','Todos'],['fb','⚽ Fútbol'],['bk','🏀 Básquetbol'],['nfl','🏈 NFL']];
  return `<div class="view"><div class="top">${backBtn}<label class="sbox"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="sq" type="search" autocomplete="off" placeholder="${c.scope === 'bk' ? 'Buscar en básquetbol' : c.scope === 'fb' ? 'Buscar en fútbol' : c.scope === 'nfl' ? 'Buscar en NFL' : 'Buscar equipos, jugadores, ligas'}" value="${esc(c.q || '')}"></label></div>
    <div class="pills">${chips.map(([k, l]) => `<button class="pill" data-set="scope=${k}" aria-pressed="${c.scope === k}">${l}</button>`).join('')}</div>
    <div class="scroll"><div class="list" id="sres">${searchResults(c)}</div></div></div>`;
}

/* ── Render + events ── */
let toastTimer;
const cur = () => S.nav[S.nav.length - 1];
function render(keepScroll) {
  const ph = $('#phone'), sc = keepScroll && $('.scroll', ph) ? $('.scroll', ph).scrollTop : 0, c = cur();
  S.px = $('.prc', ph) ? $('.prc', ph).scrollLeft : 0;
  ph.innerHTML = (c ? ({game, team, player, league, search})[c.k](c) : home()) + (S.toast ? `<div class="toast" role="status">${esc(S.toast)}</div>` : '');
  if (keepScroll && $('.scroll', ph)) $('.scroll', ph).scrollTop = sc;
  if (keepScroll && $('.prc', ph)) $('.prc', ph).scrollLeft = S.px || 0;
  const scEl = $('.scroll', ph), top = $('.top', ph);
  if (scEl && top && $('.mini', top)) { const f = () => top.classList.toggle('compact', scEl.scrollTop > (c.k === 'game' ? 118 : 150)); scEl.addEventListener('scroll', f, {passive:true}); f(); }
  document.querySelectorAll('#moment button').forEach(b => b.setAttribute('aria-pressed', b.dataset.moment === S.moment));
}
function toast(msg) { S.toast = msg; render(true); clearTimeout(toastTimer); toastTimer = setTimeout(() => { S.toast = ''; render(true); }, 2600); }
document.addEventListener('click', e => {
  const b = e.target.closest('[data-vote],[data-gf],[data-follow],[data-toast],[data-go],[data-open],[data-set],[data-back],[data-moment],[data-sport],[data-date],[data-filter],[data-menu]'); if (!b || !D) return;
  const d = b.dataset;
  if (d.vote) { const [id, q, k] = d.vote.split(':'); S.votes[id] = S.votes[id] || {}; if (!S.votes[id][q]) S.votes[id][q] = k; return render(true); }
  if (d.follow) { const on = !S.follow.has(d.follow); S.follow[on ? 'add' : 'delete'](d.follow); return toast(on ? `Siguiendo a ${T[d.follow].s}. Te avisaremos de sus partidos.` : `Dejaste de seguir a ${T[d.follow].s}.`); }
  if (d.toast) return toast(d.toast);
  if (d.gf) { const id = +d.gf, i = M.byId[id], teamF = S.follow.has(i.h) || S.follow.has(i.a), on = (teamF && !S.gmute.has(id)) || S.gfollow.has(id);
    if (on) { if (teamF) S.gmute.add(id); S.gfollow.delete(id); return toast(teamF ? 'Silenciaste este partido. Sigues a tu equipo en los demás.' : 'Dejaste de seguir este partido.'); }
    S.gmute.delete(id); if (!teamF) S.gfollow.add(id);
    return toast(teamF ? 'Avisos de este partido activados.' : 'Sigues solo este partido: inicio, final y cierre apretado. Aparecerá en Favoritos hasta que termine.'); }
  if (d.moment) { S.t0 = Date.now(); S.moment = d.moment; if (d.moment === 'real') RP.play = true; S.date = NOW[S.moment].today; S.filter = 'todos'; S.nav = []; build(); return render(); }
  if (d.menu) { if (d.menu === 'edit') { S.menu = false; return toast('Aquí eliges qué deportes sigues. Quien solo sigue fútbol no ve los demás.'); } S.menu = d.menu === 'toggle' ? !S.menu : false; return render(true); }
  if (d.sport) { S.sport = d.sport; S.filter = 'todos'; S.menu = false; return render(); }
  if (d.date) { S.date = d.date; S.filter = 'todos'; return render(); }
  if (d.filter) { S.filter = d.filter; return render(); }
  if (d.back) { S.nav.pop(); return render(); }
  if (d.set) { const [k, v] = d.set.split('='); cur()[k] = v; if (k === 'season') cur().smenu = ''; return render(k !== 'tab' || cur().k === 'game' ? true : true); }
  if (d.open) {
    const [sport, id] = d.open.split(':');
    if (sport !== 'bk') return toast(sport === 'fb' ? 'El detalle de fútbol ya existe en la app. Este prototipo se centra en la NBA.' : 'El detalle de NFL se diseña después de la NBA.');
    S.nav.push({k:'game', id:+id, tab:'resumen'}); return render();
  }
  if (d.go) {
    const [k, v] = d.go.split(':');
    if (k === 'team') S.nav.push({k, t:v, tab:'resumen'});
    else if (k === 'search') S.nav.push({k:'search', q:''});
    else if (k === 'player') { if (!M.ps[v]) return toast('Este jugador no tiene partidos en la temporada actual.'); S.nav.push({k, p:+v, tab:'resumen'}); }
    else S.nav.push({k:'league', tab:'tabla'});
    return render();
  }
});
document.addEventListener('input', e => { if (e.target.id !== 'sq') return; const c = cur(); c.q = e.target.value; $('#sres').innerHTML = searchResults(c); });
setInterval(() => { const el = $('#cd'); if (el && M && M.byId[el.dataset.game]) el.textContent = countdown(M.byId[el.dataset.game]); }, 1000);
function rpUI() {
  const box = $('#replay'); if (!box) return; box.hidden = S.moment !== 'real' || !LV; if (box.hidden) return;
  const d = new Date((LV.t0 + RP.t - 6 * 3600) * 1000), hh = d.getUTCHours();
  $('#rp-clock').textContent = `${hh % 12 || 12}:${String(d.getUTCMinutes()).padStart(2, '0')} ${hh >= 12 ? 'pm' : 'am'}`;
  const sl = $('#rp-sl'); sl.max = LV.end; if (document.activeElement !== sl) sl.value = RP.t;
  $('#rp-play').textContent = RP.play ? '⏸' : '▶';
  document.querySelectorAll('#rp-speed button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.speed === RP.speed));
}
setInterval(() => {
  const now = Date.now(), dt = (now - RP.at) / 1000; RP.at = now;
  if (S.moment !== 'real' || !LV || !M) return rpUI();
  if (RP.play) { RP.t = Math.min(LV.end, RP.t + dt * RP.speed); if (RP.t >= LV.end) RP.play = false; }
  const q = RP.quiet; RP.quiet = false;
  if (syncLive(q) && !(cur() && cur().k === 'search')) render(true);
  rpUI();
}, 250);
document.addEventListener('input', e => { if (e.target.id !== 'rp-sl') return; RP.t = +e.target.value; RP.quiet = true; });
document.addEventListener('click', e => {
  const b = e.target.closest('#rp-play,[data-speed]'); if (!b || !LV) return;
  if (b.dataset.speed) RP.speed = +b.dataset.speed; else { if (!RP.play && RP.t >= LV.end) { RP.t = 0; RP.quiet = true; } RP.play = !RP.play; }
  rpUI();
});
$('#phone').innerHTML = '<div class="empty"><b>Cargando la temporada…</b></div>';
Promise.all([fetch('data.json').then(r => r.json()), fetch('live.json').then(r => r.json()).catch(() => null)]).then(([d, lv]) => {
    D = d; T = D.teams; LV = lv; if (LV) { Object.assign(D.P, LV.P); RP.t = Math.min(LV.end, 150); } else { S.moment = 'live'; S.date = NOW.live.today; }
    build(); render(); rpUI(); })
  .catch(() => { $('#phone').innerHTML = '<div class="empty"><b>No se pudieron cargar los datos</b>Vuelve a abrir la página.</div>'; });
