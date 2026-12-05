
/* ── NFL: semana por semana y detalle del partido. Datos de API-Sports ya preparados en nfl.json (nfl_prep.py). ──
   Vive dentro del cascarón: usa su estado (S), su navegación (S.nav), sus hojas y sus piezas (dayHdr, bottomTabs…). */
const NF = (function () {
  let N = null, FLOW = null;
  const T = id => N.T[id], P = id => N.P[id] || {n:'?'};
  const pic = k => `<img src="img/${k}.webp" alt="" loading="lazy">`, lg = id => pic('af' + id);
  // El proveedor no tiene logotipo de la liga (devuelve su imagen de relleno): se usa un balón dibujado por nosotros.
  const LGI = '<svg class="lgi" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20c-1-7 5-16 16-16 1 7-5 16-16 16z"/><path d="m9 15 6-6M10.5 11.500l2 2M12.500 9.500l2 2"/></svg>';
  const iso = g => new Date(g.ts * 1000).toISOString(), tot = q => q.reduce((s, v) => s + (v || 0), 0);
  const byId = id => N.G.find(g => g.id === id);
  const stOf = g => g.lv ? 'live' : g.hq ? 'final' : 'sched';

  /* ── Partido medido en vivo (nfl_medir.py → nfl_vivo.py → N.L) ──
     Cada lectura es [hora, estado, segundos que quedan en el cuarto, puntos visita, puntos local, cuartos visita,
     cuartos local, cifras visita, cifras local]. sync() deja el partido como estaba a la hora del prototipo: antes de
     la primera lectura es una previa, durante el juego lleva g.lv (la lectura de ahora) y al final queda terminado con
     su detalle. Así el partido se vuelve a jugar tal como lo fue dando el proveedor, con sus pausas y correcciones. */
  const LQ = {Q1:0, Q2:1, HT:1, Q3:2, Q4:3, OT:4, FT:3, AOT:4}, nowS = () => nowMs() / 1000, LV = g => (N.L && N.L[g.id]) || null;
  const elap = r => r[1] === 'HT' ? 1800 : r[1] === 'FT' ? 3600 : LQ[r[1]] * 900 + ((LQ[r[1]] > 3 ? 600 : 900) - (r[2] == null ? (LQ[r[1]] > 3 ? 600 : 900) : r[2]));      // segundos jugados
  const seen = g => { const L = LV(g), t = nowS(), o = []; if (L) for (const r of L.R) { if (r[0] <= t) o.push(r); else break; } return o; };
  const lk = (L, r, side, k) => r[7 + side][L.KI[k]];
  function tsOf(L, v) {              // las cifras compactas, de vuelta a la forma en que las da el proveedor
    const o = {}; L.K.forEach((k, i) => { o[k] = v[i]; }); const f1 = x => (+x || 0).toFixed(1);
    return {first_downs:{total:o.fd, passing:o.fdp, rushing:o.fdr, from_penalties:o.fdx, third_down_efficiency:`${o.c3}-${o.a3}`, fourth_down_efficiency:`${o.c4}-${o.a4}`}, plays:{total:o.pl}, yards:{total:o.yd, yards_per_play:f1(o.ypp), total_drives:String(o.dr)},
      passing:{total:o.py, comp_att:`${o.pc}/${o.pa}`, yards_per_pass:f1(o.ypa), interceptions_thrown:o.itn, sacks_yards_lost:`${o.skr}-${o.sky}`}, rushings:{total:o.ry, attempts:o.rn, yards_per_rush:f1(o.ypr)}, red_zone:{made_att:`${o.rzm}-${o.rza}`}, penalties:{total:`${o.pn}-${o.pny}`},
      turnovers:{total:o.to, lost_fumbles:o.fl, interceptions:o.toi}, posession:{total:mmss(o.pos)}, interceptions:{total:o.int}, fumbles_recovered:{total:o.fr}, sacks:{total:o.sk}, safeties:{total:o.sf}, int_touchdowns:{total:o.itd}};
  }
  const psOf = (L, k) => L.pc[k] || (L.pc[k] = Object.fromEntries(Object.entries(L.PS[k][1]).map(([tid, grp]) => [tid, Object.fromEntries(Object.entries(grp).map(([name, rows]) => [name, rows.map(r => [r[0], Object.fromEntries(L.PK[name].map((key, i) => [key, r[i + 1]]).filter(e => e[1] != null))])]))])));
  const wl = (s, k) => { const [w, l] = String(s || '0-0').split('-').map(Number); return k === 'w' ? `${w + 1}-${l}` : k === 'l' ? `${w}-${l + 1}` : `${w}-${l}`; };
  function sync() {
    if (!N || !N.L) return; const t = nowS(); let sig = '';
    for (const id in N.L) { const L = N.L[id], g = byId(+id); if (!L.KI) { L.KI = Object.fromEntries(L.K.map((k, i) => [k, i])); L.pc = {}; }
      let r = null; for (const x of L.R) { if (x[0] <= t) r = x; else break; }
      let e = null; for (const x of L.E) { if (x[0] <= t) e = x; else break; }
      let p = -1; L.PS.forEach((x, i) => { if (x[0] <= t) p = i; });
      const key = `${r ? r[0] : 0}.${e ? e[0] : 0}.${p}`; sig += key + (r ? r[1] + r[3] + '-' + r[4] + (r[1] === 'FT' || r[1] === 'AOT' ? '' : '.' + Math.floor((t - r[0]) / 60)) : '') + '|'; if (L.cur === key) continue; L.cur = key;
      if (!r) { g.st = 'NS'; g.hq = g.aq = g.lv = null; delete N.X[id]; continue; }
      const fin = r[1] === 'FT' || r[1] === 'AOT'; let ev = e ? e[1] : [], aq = r[5], hq = r[6]; const le = ev[ev.length - 1], ea = le ? le[7] : 0, eh = le ? le[6] : 0;
      if (ea > r[3] || eh > r[4]) { aq = aq.slice(); hq = hq.slice(); aq[aq.length - 1] += Math.max(0, ea - r[3]); hq[hq.length - 1] += Math.max(0, eh - r[4]); }          // la anotación ya trae su punto extra y el total todavía no: manda la anotación
      else if (r[3] - ea >= 2 || r[4] - eh >= 2) { const sd = r[3] - ea >= 2 ? 0 : 1, df = sd ? r[4] - eh : r[3] - ea, f = L.R.find(x => x[3] === r[3] && x[4] === r[4]) || r;          // el total subió y la anotación aún no llega a la lista (un touchdown espera a su conversión): se anota sin detalle
        ev = ev.concat([[['First', 'Second', 'Third', 'Fourth', 'Overtime'][LQ[f[1]]], mmss(f[2] || 0), sd ? g.h : g.a, null, df === 3 ? 'FG' : df === 2 ? 'Safety' : 'TD', (df === 3 ? 'Gol de campo' : df === 2 ? 'Safety' : 'Touchdown') + ' · detalle en camino', r[4], r[3]]]); }
      g.st = r[1]; g.hq = fin ? hq : null; g.aq = fin ? aq : null; g.lv = fin ? null : {r, q:LQ[r[1]], hq, aq, el:elap(r)};
      N.X[id] = {ev, ts:{[g.a]:tsOf(L, r[7]), [g.h]:tsOf(L, r[8])}, ps:p < 0 ? {} : psOf(L, p)};
    }
    if (sig === N.Lsig) return; N.Lsig = sig;
    // la tabla cuenta el partido medido con su marcador de ahora (y ya firme cuando terminó)
    if (!N.ST0) N.ST0 = JSON.parse(JSON.stringify(N.ST)); const ST = JSON.parse(JSON.stringify(N.ST0)); N.LT = new Set();
    for (const id in N.L) { const g = byId(+id), q = g.lv || (g.hq ? g : null); if (!q) continue; const as = tot(q.aq), hs = tot(q.hq); if (g.lv) { N.LT.add(g.a); N.LT.add(g.h); if (as === hs) continue; }          // empatados en pleno juego, la tabla no se mueve
      for (const [tid, m, o, home] of [[g.a, as, hs, 0], [g.h, hs, as, 1]]) { const s = ST[tid]; if (!s) continue; const k = m > o ? 'w' : m < o ? 'l' : 't', c = {w:'W', l:'L', t:'T'}[k];
        s[k]++; s.pf += m; s.pa += o; s[home ? 'home' : 'road'] = wl(s[home ? 'home' : 'road'], k); s.stk = (s.stk || '')[0] === c ? c + (+s.stk.slice(1) + 1) : c + 1; } }
    const pc = s => (s.w + s.l + s.t) ? (s.w + s.t / 2) / (s.w + s.l + s.t) : 0, by = {};
    for (const t in ST) if (N.T[t]) (by[N.T[t].conf + N.T[t].div] = by[N.T[t].conf + N.T[t].div] || []).push(t);
    for (const k in by) by[k].sort((a, b) => pc(ST[b]) - pc(ST[a]) || N.ST0[a].pos - N.ST0[b].pos).forEach((t, i) => { ST[t].pos = i + 1; });
    N.ST = ST;
  }
  const view = g => g.lv ? Object.assign(Object.create(g), {hq:g.lv.hq, aq:g.lv.aq}) : g;          // el partido en juego visto como si acabara ahora, para reusar las piezas del terminado
  /* Solo el cuarto, sin reloj (decisión del dueño, 5-dic-2026): el reloj llega a saltos y se detiene sin aviso; mostrarlo sería un dato falso. */
  const QL = ['1.er cuarto', '2.º cuarto', '3.er cuarto', '4.º cuarto', 'Tiempo extra'], ckTxt = g => g.lv.r[1] === 'HT' ? 'Medio tiempo' : QL[g.lv.q];
  /* Destello de anotación: la misma pieza que el gol de fútbol (scfx, scfp y scfg de ap.css). */
  const FXMS = 8000; let fxT = null, fxSeen = {}, fxOn = {};
  function fxOf(g, as, hs) {         // null, o [lado (0 visita, 1 local), segundos transcurridos]
    if (window.__t) return null; if (fxT !== S.t0) { fxT = S.t0; fxSeen = {}; fxOn = {}; }
    const p = fxSeen[g.id], t = Date.now(); fxSeen[g.id] = [as, hs];
    if (p && as >= p[0] && hs >= p[1] && as + hs > p[0] + p[1]) fxOn[g.id] = [as > p[0] ? 0 : 1, t];
    const f = fxOn[g.id]; return f && t - f[1] < FXMS ? [f[0], (t - f[1]) / 1000] : null; }
  const fxNum = (g, fx, side, n, big) => { if (!fx || fx[0] !== side) return `<span>${n}</span>`; const c = cols(g)[side];
    return `<span class="scfx scfp ${big ? 'scfg' : ''}" style="--fxc:${c};--fxt:${lum(c) > .62 ? '#111' : '#fff'};--fxd:-${fx[1].toFixed(2)}s">${n}</span>`; };
  const pl = (n, one, many) => `${n} ${n === 1 ? one : many}`, yd = n => pl(n, 'yarda', 'yardas');
  const ini = n => { const p = n.replace(/\./g, '').split(' ').filter(Boolean); return ((p[0] || '')[0] || '') + ((p[p.length - 1] || '')[0] || ''); };
  const last = n => { const p = n.replace(/ (Jr\.?|Sr\.?|II|III|IV)$/, '').split(' '); return p.length > 1 ? p.slice(1).join(' ') : p[0]; };
  const mmss = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
  const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
  const frac = s => String(s || '0-0').split(/[-/]/).map(Number);
  const QN = ['1.er cuarto', '2.º cuarto', '3.er cuarto', '4.º cuarto', 'Tiempo extra'], QS = ['1C', '2C', '3C', '4C', 'TE'], QI = {First:0, Second:1, Third:2, Fourth:3, Overtime:4, OT:4};
  const POS = {QB:'Mariscal de campo', RB:'Corredor', FB:'Corredor de poder', WR:'Receptor', TE:'Ala cerrada', OT:'Tackle ofensivo', T:'Tackle ofensivo', G:'Guardia', C:'Centro', OL:'Línea ofensiva',
    DE:'Ala defensiva', DT:'Tackle defensivo', NT:'Tackle nariz', DL:'Línea defensiva', LB:'Apoyador', OLB:'Apoyador', ILB:'Apoyador', MLB:'Apoyador', CB:'Esquinero', S:'Profundo', FS:'Profundo', SS:'Profundo', DB:'Defensivo secundario',
    PK:'Pateador', K:'Pateador', P:'Despejador', LS:'Centro largo'};
  const BODY = {Knee:'Rodilla', Ankle:'Tobillo', Back:'Espalda', Hamstring:'Isquiotibial', Triceps:'Tríceps', Groin:'Ingle', Quadriceps:'Cuádriceps', 'Lower Leg':'Pierna', Shoulder:'Hombro', Foot:'Pie', Calf:'Pantorrilla', Concussion:'Conmoción',
    Hip:'Cadera', Wrist:'Muñeca', Hand:'Mano', Elbow:'Codo', Neck:'Cuello', Chest:'Pecho', Achilles:'Tendón de Aquiles', Illness:'Enfermedad', Toe:'Dedo del pie', Thumb:'Pulgar', Finger:'Dedo', Biceps:'Bíceps', Ribs:'Costillas', Abdomen:'Abdomen',
    Oblique:'Oblicuo', Thigh:'Muslo', Heel:'Talón', Personal:'Motivos personales', ACL:'LCA', PCL:'LCP', MCL:'LCM', Undisclosed:'No revelada', Pectoral:'Pectoral', Leg:'Pierna', Forearm:'Antebrazo', Eye:'Ojo', Shin:'Espinilla', Rib:'Costilla', Jaw:'Mandíbula', Head:'Cabeza', Nose:'Nariz'};

  /* Colores: principal de cada equipo; si se parecen demasiado, el local usa su alterno (misma regla que en fútbol y NBA). */
  const rgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
  const near = (a, b) => { const [r1, g1, b1] = rgb(a), [r2, g2, b2] = rgb(b); return Math.hypot(r1 - r2, g1 - g2, b1 - b2) < 110; };
  const lum = h => { const [r, g, b] = rgb(h); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };
  const cols = g => { const a = T(g.a).c; let b = T(g.h).c; if (near(a, b)) b = near(a, T(g.h).c2) ? '#94a3b8' : T(g.h).c2; return [a, b]; };
  const pair = g => { const [a, b] = cols(g), mix = c => `color-mix(in srgb, ${c} 86%, var(--t1))`; return `--away:${mix(a)};--home:${mix(b)}`; };
  const ph = pid => { const p = P(pid); if (!p.sp) return JSIL; const [t, k] = p.sp, rows = N.SP[t];        // las fotos van en una hoja por equipo, 10 por fila; sin foto, la silueta común
    return `<i class="ph" style="background-image:url(img/afs${t}.webp);background-size:1000% ${rows * 100}%;background-position:${(k % 10) / 9 * 100}% ${rows > 1 ? Math.floor(k / 10) / (rows - 1) * 100 : 0}%"></i>`; };
  const face = (pid, cls) => `<span class="nfa jf ${cls || ''}">${ph(pid)}</span>`;          // la cara común (.jf, app.js)
  const rec = tid => { const s = (N.LT && N.LT.has(+tid) ? N.ST0 : N.ST)[tid]; return s ? `${s.w}-${s.l}${s.t ? '-' + s.t : ''}` : ''; };          // con el partido en juego, la marca con la que llegó

  /* ── Semanas ── */
  const weeks = () => N.R.map((_, i) => i), ofWeek = w => N.G.filter(g => g.r === w), STAGE = {pre:'Pretemporada', reg:'Temporada regular', post:'Postemporada'};
  const curWeek = () => { const t = nowMs() / 1000, w = weeks(), k = w.find(k => Math.max(...ofWeek(k).map(g => g.ts)) + 30 * 3600 > t); return k == null ? w[w.length - 1] : k; };
  const rangeTxt = gs => { const a = lp(iso(gs[0])), b = lp(iso(gs[gs.length - 1])); return a.m === b.m ? (a.d === b.d ? `${a.d} ${MES[a.m]}` : `${a.d}–${b.d} ${MES[a.m]}`) : `${a.d} ${MES[a.m]} – ${b.d} ${MES[b.m]}`; };
  function card(g, meta) {
    const st = stOf(g), fin = st === 'final', lv = st === 'live', as = fin ? tot(g.aq) : lv ? tot(g.lv.aq) : null, hs = fin ? tot(g.hq) : lv ? tot(g.lv.hq) : null, lw = fin && as > hs, rw = fin && hs > as, det = !!N.X[g.id];
    const ctr = fin ? `<span class="sc"><span class="${lw ? '' : 'lo'}">${as}</span><span class="d">—</span><span class="${rw ? '' : 'lo'}">${hs}</span></span><span class="stt">Final${g.hq.length > 4 ? ' · TE' : ''}</span>`
      : lv ? (fx => `<span class="sc">${fxNum(g, fx, 0, as)}<span class="d">—</span>${fxNum(g, fx, 1, hs)}</span><span class="stt lv">${ckTxt(g)}</span>`)(fxOf(g, as, hs)) : `<span class="tp">${hm(iso(g))}</span>`;
    const act = det || !fin ? `data-go="nflg:${g.id}"` : 'data-toast="En el prototipo, el detalle está cargado para los 16 partidos de la semana 12."';
    return `<button class="mc" ${act}>${meta || ''}<div class="mc-row"><div class="tm ${lw ? 'w' : ''}">${lg(g.a)}<span>${esc(T(g.a).s)}</span></div><div class="ctr">${ctr}</div><div class="tm r ${rw ? 'w' : ''}"><span>${esc(T(g.h).s)}</span>${lg(g.h)}</div></div>
      ${g.nv ? `<div class="vn"><span>🏟️</span>${esc(g.venue)}, ${esc(tl(g.city))}</div>` : ''}${S.estm[g.id] && !meta ? `<div class="vn"><span class="estc">🏟️ ${S.estm[g.id]} min</span></div>` : ''}</button>`;
  }
  function home() {
    const sp = SPORTS.find(s => s[0] === 'nfl'), wks = weeks(), cw = curWeek(); if (!wks.includes(S.nwk)) S.nwk = cw;
    const strip = wks.map(w => { const gs = ofWeek(w); return `<button class="dnv ${w === cw ? 'today' : ''}" data-nf="wk:${w}" aria-pressed="${S.nwk === w}"><span class="w">${w === cw ? 'Esta semana' : rangeTxt(gs)}</span><span class="n">${N.R[w].lab}</span><span class="c">${pl(gs.length, 'partido', 'partidos')}</span></button>`; }).join('');
    const gs = ofWeek(S.nwk), days = [...new Set(gs.map(g => dkey(g.ts * 1000)))], playing = new Set(gs.flatMap(g => [g.h, g.a])), bye = N.R[S.nwk].st === 'reg' ? Object.keys(N.T).filter(k => !playing.has(+k)).map(k => T(k).s).sort() : [];
    let body = '<div class="list" style="padding-top:12px">';
    for (const d of days) { const l = gs.filter(g => dkey(g.ts * 1000) === d), p = lp(iso(l[0]));
      body += `<div class="sec"><div class="sec-h">${DFULL[p.w][0].toUpperCase() + DFULL[p.w].slice(1)} ${p.d} de ${MFULL[p.m]}${l.some(g => stOf(g) === 'live') ? liveB : ''}<span class="sp1"></span><small>${pl(l.length, 'partido', 'partidos')}</small></div>${l.map(g => card(g)).join('')}</div>`; }
    if (bye.length && bye.length <= 6) body += `<div class="nfbye"><b>Descansan</b>${esc(joinEs(bye))}</div>`;
    body += '</div>';
    return `<div class="view">${dayHdr(sp)}<div class="dnav nfs"><div class="dnav-s" id="dnav">${strip}</div><button class="cal" data-toast="Abre el calendario de la temporada: 18 semanas y la postemporada." aria-label="Calendario"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg></button></div>
      <button class="dfull nfst" data-go="nfll">${LGI}NFL · ${STAGE[N.R[S.nwk].st]} · ${rangeTxt(gs)}<span class="go">Tabla ›</span></button><div class="scroll">${body}</div>${S.nwk !== cw ? `<button class="gotoday" data-nf="wk:${cw}" aria-label="Volver a la semana en curso">↩ Hoy</button>` : ''}${bottomTabs()}${S.menu ? sportMenu() : ''}</div>`;
  }

  /* ── Lo que se deduce de las anotaciones: marcador minuto a minuto, quién mandó y cuánto tiempo ── */
  function timeline(g) {
    const x = N.X[g.id], ot = g.hq.length > 4 || (g.lv && g.lv.q > 3);
    const ev = (x.ev || []).map(e => { const q = QI[e[0]] ?? 0, [m, s] = String(e[1] || '0:00').split(':').map(Number), rem = m + (s || 0) / 60; return {q, clock:e[1], t:Math.min(ot ? 70 : 60, q * 15 + ((q > 3 ? 10 : 15) - rem)), team:e[2], pid:e[3], type:e[4], c:e[5] || '', hs:e[6], as:e[7], lead:e[7] - e[6]}; }).sort((a, b) => a.t - b.t);
    const lastOT = ev.filter(e => e.q > 3).slice(-1)[0], len = !ot ? 60 : lastOT && lastOT.hs !== lastOT.as ? Math.max(62, lastOT.t) : 70;      // el tiempo extra termina con la anotación que lo decide
    let pv = 0, pt = 0, up = 0, dn = 0, tie = 0, mx = 0, mn = 0, leader = 0, chg = 0;
    const add = (t, v) => { const d = t - pt; if (pv > 0) up += d; else if (pv < 0) dn += d; else tie += d; pt = t; };
    for (const e of ev) { add(e.t); pv = e.lead; mx = Math.max(mx, pv); mn = Math.min(mn, pv); const l = Math.sign(pv); if (l && l !== leader) { if (leader) chg++; leader = l; } }
    const end = g.lv ? Math.min(len, g.lv.el / 60) : len; add(end);
    return {ev, len, end, up, dn, tie, mx, mn, chg};
  }
  function playTxt(e) {             // el proveedor describe la jugada en inglés: «Chuba Hubbard 3 Yd Rush (Ryan Fitzgerald Kick)»
    const pm = /\(([^)]*)\)\s*$/.exec(e.c), body = e.c.replace(/\s*\([^)]*\)\s*$/, ''); let m, main, extra = '';
    if ((m = /(\d+) Yds? Field Goal/i.exec(body))) main = `Gol de campo de ${yd(+m[1])}`;
    else if ((m = /(\d+) Yds? pass from (.+)$/i.exec(body))) main = `Pase de ${yd(+m[1])} de ${m[2]}`;
    else if ((m = /(\d+) Yds? Interception Return/i.exec(body))) main = `Intercepción regresada ${yd(+m[1])}`;
    else if ((m = /(\d+) Yds? Fumble (Return|Recovery)/i.exec(body))) main = `Balón suelto regresado ${yd(+m[1])}`;
    else if ((m = /(\d+) Yds? Kickoff Return/i.exec(body))) main = `Patada de salida regresada ${yd(+m[1])}`;
    else if ((m = /(\d+) Yds? Punt Return/i.exec(body))) main = `Despeje regresado ${yd(+m[1])}`;
    else if ((m = /(\d+) Yds? return of blocked punt/i.exec(body))) main = `Despeje bloqueado y regresado ${yd(+m[1])}`;
    else if (/Fumble Recovery in End Zone/i.test(body)) main = 'Balón suelto recuperado en la zona de anotación';
    else if ((m = /(\d+) Yds? (Rush|Run)/i.exec(body))) main = `Acarreo de ${yd(+m[1])}`;
    else if (/Safety/i.test(body)) main = 'Safety';
    else main = body;
    if (pm) { const p = pm[1]; extra = /Two-Point.*Fail/i.test(p) ? 'Conversión de 2 puntos fallada' : /Two-Point/i.test(p) ? 'Conversión de 2 puntos buena' : /(Fail|No Good|Miss|Block)/i.test(p) ? 'Punto extra fallado' : (m = /^(.+) Kick$/i.exec(p)) ? `Punto extra de ${m[1]}` : p; }
    return {main, extra};
  }
  const isRet = e => /Return|Recovery|blocked/i.test(e.c);
  function story(g, tl) {
    const hs = tot(g.hq), as = tot(g.aq), hw = hs > as, W = T(hw ? g.h : g.a).s, Lo = T(hw ? g.a : g.h).s, m = Math.abs(hs - as), s = hw ? -1 : 1, wl = e => s * e.lead, sc = e => hw ? `${e.hs}–${e.as}` : `${e.as}–${e.hs}`;
    const trail = Math.min(0, ...tl.ev.map(wl)), wh = (hw ? g.hq : g.aq).slice(0, 2).reduce((a, b) => a + b, 0), lh = (hw ? g.aq : g.hq).slice(0, 2).reduce((a, b) => a + b, 0);
    let a;
    if (hs === as) return `Empate a ${hs}.`;
    const late = Math.min(0, ...tl.ev.filter(e => e.t >= 30).map(wl), wh - lh), fin = tl.ev[tl.ev.length - 1];
    if (g.hq.length > 4) return `Se fueron a tiempo extra empatados a ${tot((hw ? g.hq : g.aq).slice(0, 4))} y <em>${W}</em> lo ganó${fin && fin.pid ? ` con ${fin.type === 'FG' ? 'un gol de campo' : fin.type === 'TD' ? 'un touchdown' : 'una anotación'} de ${P(fin.pid).n}` : ''}.`;
    if (trail <= -10 || late <= -7) a = `<em>${W}</em> le dio la vuelta: llegó a perder por ${-trail} y ganó por ${m}.`;
    else if (trail === 0) a = `<em>${W}</em> nunca estuvo abajo en el marcador y ganó por ${m}.`;
    else a = `<em>${W}</em> empezó abajo y ganó por ${m}.`;
    const tight = tl.ev.filter(e => e.t > 30 && wl(e) > 0 && wl(e) <= 4 && e.team === (hw ? g.a : g.h)).sort((x, y) => wl(x) - wl(y))[0];
    if (tight) { let run = 0; for (const e of tl.ev.filter(e => e.t > tight.t)) { if (e.team !== (hw ? g.h : g.a)) break; run = wl(e) - wl(tight); }
      if (run >= 7) return `${a} ${Lo} se acercó a ${wl(tight)} en el ${QN[tight.q]} (${sc(tight)}) y ${W} respondió con ${run} puntos seguidos.`; }
    return `${a} Al descanso ${wh > lh ? `ganaba ${wh}–${lh}` : wh < lh ? `perdía ${wh}–${lh}` : `iban empatados a ${wh}`}.`;
  }

  /* ── Estadísticas por jugador de un partido ── */
  const rowsOf = (g, tid, grp) => (((N.X[g.id] || {ps:{}}).ps[tid] || {})[grp] || []);
  const statOf = (g, tid, grp, pid) => (rowsOf(g, tid, grp).find(r => r[0] === pid) || [0, null])[1];
  const teamOf = (g, pid) => [g.a, g.h].find(tid => Object.values((N.X[g.id] || {ps:{}}).ps[tid] || {}).some(l => l.some(r => r[0] === pid))) || [g.a, g.h].find(tid => (N.INJ[tid] || []).some(r => r[0] === pid) || Object.values(N.DC[tid] || {}).some(l => l.includes(pid)));
  const rating = p => { const [c, a] = frac(p['comp att']); if (!a) return null; const cl = v => Math.max(0, Math.min(2.375, v));
    return Math.round((cl((c / a - .3) * 5) + cl((p.yards / a - 3) * .25) + cl(p['passing touch downs'] / a * 20) + cl(2.375 - p.interceptions / a * 25)) / 6 * 1000) / 10; };
  function lines(g, tid, pid) {            // frases del partido de un jugador, por faceta
    const o = [], s = grp => statOf(g, tid, grp, pid); let v;
    if ((v = s('Passing'))) { const [c, a] = frac(v['comp att']); o.push(['Pase', `${c} de ${a} · ${v.yards} yd · ${v['passing touch downs']} TD · ${v.interceptions} INT`, v.yards]); }
    if ((v = s('Rushing'))) o.push(['Carrera', `${pl(v['total rushes'], 'acarreo', 'acarreos')} · ${v.yards} yd${v['rushing touch downs'] ? ` · ${v['rushing touch downs']} TD` : ''}`, v.yards]);
    if ((v = s('Receiving'))) o.push(['Recepción', `${pl(v['total receptions'], 'recepción', 'recepciones')} de ${v.targets} · ${v.yards} yd${v['receiving touch downs'] ? ` · ${v['receiving touch downs']} TD` : ''}`, v.yards]);
    if ((v = s('Defensive'))) { const ex = [v.sacks && pl(v.sacks, 'captura', 'capturas'), v.tfl && `${v.tfl} para pérdida`, v['passes defended'] && pl(v['passes defended'], 'pase defendido', 'pases defendidos'), v['qb hts'] && pl(v['qb hts'], 'golpe al QB', 'golpes al QB'), v.ff && pl(v.ff, 'balón forzado', 'balones forzados')].filter(Boolean);
      o.push(['Defensa', [pl(v.tackles, 'tacleada', 'tacleadas'), ...ex].join(' · '), v.tackles]); }
    if ((v = s('Interceptions'))) o.push(['Intercepciones', `${pl(v['total interceptions'], 'intercepción', 'intercepciones')} · ${v.yards} yd de regreso`, v['total interceptions']]);
    if ((v = s('Fumbles')) && (v.lost || v.rec)) o.push(['Balones sueltos', [v.lost && pl(v.lost, 'balón perdido', 'balones perdidos'), v.rec && pl(v.rec, 'balón recuperado', 'balones recuperados')].filter(Boolean).join(' · '), 0]);
    if ((v = s('Kicking'))) o.push(['Patadas', `Goles de campo ${v['field goals']}${v.long ? ` (largo ${v.long})` : ''} · Puntos extra ${v['extra point']}`, v.points]);
    if ((v = s('Punting'))) o.push(['Despejes', `${pl(v.total, 'despeje', 'despejes')} · ${v.average} yd de promedio · ${v.in20} dentro de la 20`, v.total]);
    if ((v = s('Kick_returns'))) o.push(['Regresos de patada', `${pl(v.total, 'regreso', 'regresos')} · ${v.yards} yd`, v.yards]);
    if ((v = s('Punt_returns'))) o.push(['Regresos de despeje', `${pl(v.total, 'regreso', 'regresos')} · ${v.yards} yd`, v.yards]);
    return o;
  }
  const retTD = (g, pid) => (N.X[g.id].ev || []).filter(e => e[3] === pid && e[4] === 'TD' && /Return|Recovery|blocked/i.test(e[5] || '')).length;      // anotaciones de la defensa o de regreso
  function impact(g, tid, pid) {           // para elegir a la figura: yardas, anotaciones y jugadas grandes
    const s = grp => statOf(g, tid, grp, pid) || {}, a = s('Passing'), b = s('Rushing'), c = s('Receiving'), d = s('Defensive'), i = s('Interceptions');
    return (a.yards || 0) / 25 + (a['passing touch downs'] || 0) * 4 - (a.interceptions || 0) * 2 + (b.yards || 0) / 10 + (b['rushing touch downs'] || 0) * 6 + (c.yards || 0) / 10 + (c['receiving touch downs'] || 0) * 6 + (c['total receptions'] || 0) * .5
      + (d.tackles || 0) * .6 + (d.sacks || 0) * 3 + (d.tfl || 0) + (d['passes defended'] || 0) + (d.ff || 0) * 3 + (i['total interceptions'] || 0) * 5 + retTD(g, pid) * 8;
  }
  const everyone = (g, tid) => [...new Set(Object.values((N.X[g.id] || {ps:{}}).ps[tid] || {}).flatMap(l => l.map(r => r[0])))];
  const subOf = pid => { const p = P(pid); return [POS[p.pos] || p.pos, p.num != null ? '#' + p.num : ''].filter(Boolean).join(' · '); };

  /* ── Resumen ── */
  function mvp(g) {
    const win = tot(g.hq) > tot(g.aq) ? g.h : tot(g.aq) > tot(g.hq) ? g.a : 0;          // la figura sale casi siempre del ganador
    const best = [g.a, g.h].flatMap(tid => everyone(g, tid).map(pid => ({tid, pid, v:impact(g, tid, pid) * (tid === win ? 1.3 : 1)}))).sort((a, b) => b.v - a.v)[0]; if (!best) return '';
    const {tid, pid} = best, s = grp => statOf(g, tid, grp, pid) || {}, a = s('Passing'), b = s('Rushing'), c = s('Receiving'), d = s('Defensive'), it = s('Interceptions')['total interceptions'] || 0, one = (n, x, y) => n === 1 ? x : y;
    const facets = [      // cada faceta con lo que pesó; se muestran las cifras de la que más pesó y, si faltan, de la siguiente
      [(a.yards || 0) / 25 + (a['passing touch downs'] || 0) * 4, [[a.yards, 'yardas por pase'], [a['passing touch downs'], one(a['passing touch downs'], 'pase de anotación', 'pases de anotación')], [a.yards ? rating(a) : 0, 'rating de pasador']]],
      [(b.yards || 0) / 10 + (b['rushing touch downs'] || 0) * 6, [[b.yards, 'yardas por tierra'], [b['rushing touch downs'], one(b['rushing touch downs'], 'anotación por tierra', 'anotaciones por tierra')], [b.yards >= 30 ? b.average : 0, 'por acarreo']]],
      [(c.yards || 0) / 10 + (c['receiving touch downs'] || 0) * 6, [[c.yards, 'yardas por recepción'], [c['receiving touch downs'], one(c['receiving touch downs'], 'anotación por pase', 'anotaciones por pase')], [c['total receptions'], one(c['total receptions'], 'recepción', 'recepciones')]]],
      [(d.tackles || 0) * .6 + (d.sacks || 0) * 3 + it * 5 + retTD(g, pid) * 8, [[retTD(g, pid), one(retTD(g, pid), 'anotación de la defensa', 'anotaciones de la defensa')], [it, one(it, 'intercepción', 'intercepciones')], [d.sacks, one(d.sacks, 'captura', 'capturas')], [d.tackles, 'tacleadas'], [d.tfl, 'para pérdida'], [d['passes defended'], one(d['passes defended'], 'pase defendido', 'pases defendidos')]]]];
    const tiles = facets.sort((x, y) => y[0] - x[0]).flatMap(f => f[1]).filter(t => t[0] > 0);
    return `<button class="blk nfmvp" data-sheet="nfp:${pid}-${g.id}"><h3>Figura del partido</h3><div class="nfmh">${face(pid, 'xl')}<span class="tx"><b>${esc(P(pid).n)}</b><small>${lg(tid)}${esc(T(tid).s)} · ${esc(subOf(pid))}</small></span><span class="chv">›</span></div>
      <div class="tiles c3">${tiles.slice(0, 3).map(([n, l]) => `<div class="tile"><b>${n}</b><span>${l}</span></div>`).join('')}</div></button>`;
  }
  function flowChart(g, tl) {
    const W = 340, H = 196, L = 28, R = 46, Tp = 16, B = 24, mid = Tp + (H - Tp - B) / 2, amp = (H - Tp - B) / 2 - 4, [A, Hm] = [T(g.a), T(g.h)];
    const mxv = Math.max(7, Math.ceil(Math.max(tl.mx, -tl.mn) / 7) * 7), step = mxv > 21 ? 14 : 7, x = t => L + (W - L - R) * t / tl.len, y = v => mid - v / mxv * amp;
    let pts = [[x(0), y(0)]], pv = 0; for (const e of tl.ev) { pts.push([x(e.t), y(pv)], [x(e.t), y(e.lead)]); pv = e.lead; } pts.push([x(tl.end), y(pv)]);
    const line = pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' '), area = `${x(0)},${mid} ${line} ${x(tl.end)},${mid}`, id = 'nf' + g.id;
    let grid = ''; for (let v = step; v <= mxv; v += step) for (const sgn of [1, -1]) grid += `<line class="gl" x1="${L}" x2="${W - R}" y1="${y(v * sgn)}" y2="${y(v * sgn)}"/><text class="ax" x="${L - 5}" y="${y(v * sgn) + 3}" text-anchor="end">+${v}</text>`;
    const nq = tl.len > 60 ? 5 : 4; for (let q = 0; q < nq; q++) { const a = q * 15, b = q < 4 ? a + 15 : tl.len; if (q) grid += `<line class="gl" x1="${x(a)}" x2="${x(a)}" y1="${Tp - 4}" y2="${H - B + 4}"/>`; grid += `<text class="ax" x="${(x(a) + x(b)) / 2}" y="${H - 7}" text-anchor="middle">${QS[q]}</text>`; }
    const marks = tl.ev.map(e => { const c = e.team === g.a ? 'var(--away)' : 'var(--home)', cx = x(e.t), cy = y(e.lead);
      return e.type === 'TD' ? `<circle cx="${cx}" cy="${cy}" r="4.5" fill="${c}" class="en"/>` : `<rect x="${cx - 3.6}" y="${cy - 3.6}" width="7.2" height="7.2" transform="rotate(45 ${cx} ${cy})" fill="${c}" class="en"/>`; }).join('');
    const end = pv ? `${(pv > 0 ? A : Hm).a} +${Math.abs(pv)}` : 'Empate';
    FLOW = {g, tl, x, W, L, R};
    const ctl = [[tl.up, 'var(--away)', `${A.s} al frente`], [tl.tie, 'var(--t3)', 'Empatados'], [tl.dn, 'var(--home)', `${Hm.s} al frente`]];
    const big = tl.mx >= -tl.mn ? [tl.mx, A] : [-tl.mn, Hm];
    return `<div class="blk viz"><h3>Flujo del partido</h3>
      <div class="evw nfw" id="nfw"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Ventaja en el marcador minuto a minuto"><defs><clipPath id="${id}a"><rect x="0" y="0" width="${W}" height="${mid}"/></clipPath><clipPath id="${id}b"><rect x="0" y="${mid}" width="${W}" height="${H - mid}"/></clipPath></defs>
        ${grid}<polygon points="${area}" fill="var(--away)" opacity=".16" clip-path="url(#${id}a)"/><polygon points="${area}" fill="var(--home)" opacity=".16" clip-path="url(#${id}b)"/>
        <line class="zr" x1="${L}" x2="${W - R}" y1="${mid}" y2="${mid}"/><polyline class="ln" points="${line}" stroke="var(--away)" clip-path="url(#${id}a)"/><polyline class="ln" points="${line}" stroke="var(--home)" clip-path="url(#${id}b)"/>
        <line class="ch" id="nfc" y1="${Tp - 4}" y2="${H - B + 4}" x1="-9" x2="-9"/>${marks}<text class="ax el" x="${W - R + 7}" y="${y(pv) + 3.5}">${end}</text></svg>
        <span class="mgl" style="top:${Tp + 6}px">${lg(g.a)}</span><span class="mgl" style="bottom:${B + 10}px">${lg(g.h)}</span><div class="tip" id="nft" hidden></div></div>
      <div class="lg nflg"><span><i class="dot" style="background:var(--away)"></i>${esc(A.s)} arriba</span><span><i class="dot" style="background:var(--home)"></i>${esc(Hm.s)} abajo</span><span><i class="dot" style="background:var(--t3)"></i>Touchdown</span><span><i class="dia" style="background:var(--t3)"></i>Gol de campo${tl.ev.some(e => !['TD', 'FG'].includes(e.type)) ? ' o safety' : ''}</span></div>
      <div class="nfctl"><h4>Quién mandó en el marcador</h4><div class="nfseg">${ctl.filter(c => c[0] > 0).map(c => `<i style="flex:${c[0]};background:${c[1]}"></i>`).join('')}</div>
        <div class="nfk">${ctl.map(c => `<div><i style="background:${c[1]}"></i><span>${esc(c[2])}</span><b>${mmss(c[0] * 60)}</b></div>`).join('')}</div></div>
      <div class="tiles c2" style="margin-top:10px"><div class="tile"><b>+${big[0]}</b><span>Mayor ventaja · ${esc(big[1].s)}</span></div><div class="tile"><b>${tl.chg}</b><span>${tl.chg === 1 ? 'Cambio de líder' : 'Cambios de líder'}</span></div></div>
      <div class="cap">Toca la gráfica para ver el marcador en cada momento.</div></div>`;
  }
  /* Dominio del partido: quién impuso condiciones, sin mirar el marcador. Cada frente reparte 100 entre los dos equipos.
     No es el índice de presión: ese es una onda en el tiempo y necesita las lecturas en vivo (ver nfl_medir.py). */
  function pressure(g) {
    const x = N.X[g.id], a = x.ts[g.a], b = x.ts[g.h]; if (!a || !b) return null;
    const dsum = (tid, f) => rowsOf(g, tid, 'Defensive').reduce((s, r) => s + (r[1][f] || 0), 0), conv = s => { const [m3, a3] = frac(s.first_downs.third_down_efficiency), [m4, a4] = frac(s.first_downs.fourth_down_efficiency); return [m3 + m4, a3 + a4]; };
    const pos = s => { const [m, sec] = s.posession.total.split(':').map(Number); return m * 60 + sec; }, sh = (va, vb) => va + vb > 0 ? va / (va + vb) : .5;
    const ca = conv(a), cb = conv(b), ra = frac(a.red_zone.made_att), rb = frac(b.red_zone.made_att), qa = a.sacks.total * 2 + dsum(g.a, 'qb hts') + dsum(g.a, 'tfl'), qb = b.sacks.total * 2 + dsum(g.h, 'qb hts') + dsum(g.h, 'tfl');
    const F = [
      ['Avance', 25, sh(+a.yards.yards_per_play, +b.yards.yards_per_play), `${a.yards.yards_per_play} yd por jugada`, `${b.yards.yards_per_play} yd por jugada`],
      ['Primeros y diez', 15, sh(a.first_downs.total, b.first_downs.total), a.first_downs.total, b.first_downs.total],
      ['3.ª y 4.ª oportunidad', 15, sh(ca[1] ? ca[0] / ca[1] : 0, cb[1] ? cb[0] / cb[1] : 0), `${ca[0]} de ${ca[1]}`, `${cb[0]} de ${cb[1]}`],
      ['Llegadas a zona roja', 15, sh(ra[1], rb[1]), ra[1], rb[1]],
      ['Cuidado del balón', 10, sh(b.turnovers.total + .5, a.turnovers.total + .5), pl(a.turnovers.total, 'pérdida', 'pérdidas'), pl(b.turnovers.total, 'pérdida', 'pérdidas')],
      ['Presión al mariscal', 10, sh(qa, qb), pl(a.sacks.total, 'captura', 'capturas'), pl(b.sacks.total, 'captura', 'capturas')],
      ['Posesión', 10, sh(pos(a), pos(b)), a.posession.total, b.posession.total]];
    const idx = Math.round(F.reduce((s, f) => s + f[1] * f[2], 0));
    return {F, a:idx, b:100 - idx, wonA:F.filter(f => f[2] > .5).length, wonB:F.filter(f => f[2] < .5).length};
  }
  /* Índice de presión: la onda en el tiempo, como en fútbol, solo para partidos medidos en vivo. Cada minuto de reloj
     suma lo que hizo cada equipo en él, según cambian sus cifras entre dos lecturas: yardas (1 punto cada 10), primeros
     y diez (1.5), llegadas a zona roja (3), capturas (2) y balones recuperados (4). La onda es la diferencia entre los
     dos, suavizada con los minutos vecinos: arriba aprieta la visita, abajo el local. */
  function waveData(g) {
    const L = LV(g), R = seen(g); if (!L || R.length < 3) return null;
    const play = R.filter(r => !['HT', 'FT', 'AOT'].includes(r[1])), lastEl = play.length ? elap(play[play.length - 1]) : 0, ot = play.some(r => r[1] === 'OT');
    const n = ot ? 70 : 60, A = new Array(n).fill(0), H = new Array(n).fill(0), pos = v => Math.max(0, v);
    let pe = 0;          // hasta dónde llegaba el reloj la última vez que cambiaron las cifras: las estadísticas llegan unos segundos después que el reloj
    for (let i = 1; i < R.length; i++) { const p = R[i - 1], r = R[i], d = (sd, k) => lk(L, r, sd, k) - lk(L, p, sd, k); if (String(r[7]) === String(p[7]) && String(r[8]) === String(p[8])) continue;          // lo que cambió se reparte en los minutos de reloj que pasaron desde el cambio anterior
      const el = Math.min(elap(r), lastEl), w1 = Math.max(0, Math.min(n - 1, Math.ceil(el / 60) - 1)), w0 = Math.max(0, Math.min(w1, Math.floor(pe / 60))); pe = Math.max(pe, el);
      const f = sd => d(sd, 'yd') / 10 + 1.5 * pos(d(sd, 'fd')) + 3 * pos(d(sd, 'rza')) + 2 * pos(d(sd, 'sk')) + 4 * pos(d(1 - sd, 'to')), fa = f(0) / (w1 - w0 + 1), fh = f(1) / (w1 - w0 + 1);
      for (let w = w0; w <= w1; w++) { A[w] += fa; H[w] += fh; } }
    const nw = Math.max(1, Math.min(n, Math.ceil(lastEl / 60))), net = A.map((v, k) => pos(v) - pos(H[k])), KR = [1, 2, 3, 2, 1];
    const sm = net.slice(0, nw).map((_, k) => { let a = 0, ws = 0; KR.forEach((kv2, m) => { const x = k + m - 2; if (x >= 0 && x < nw) { a += kv2 * net[x]; ws += kv2; } }); return a / ws; });
    const mx = Math.max(2.5, ...sm.map(Math.abs)), lastN = sm.slice(-5);
    return {n, nw, v:sm.map(x => x / mx), now:lastEl / 60, ot, live:!!g.lv, last:lastN.reduce((a, x) => a + x, 0) / lastN.length / mx};
  }
  function wave(g, d) {
    const W = 100, H = 44, mid = H / 2, amp = mid - 3, X = k => (k + .5) / d.n * 100, tl = timeline(view(g)), xnow = Math.min(100, d.now / d.n * 100);
    const path = sign => { let q = `M${X(0).toFixed(2)} ${mid}`; d.v.forEach((v, k) => { q += `L${X(k).toFixed(2)} ${(mid - sign * Math.max(0, sign * v) * amp).toFixed(2)}`; }); return q + `L${X(d.nw - 1).toFixed(2)} ${mid}Z`; };
    const marks = tl.ev.map(e => `<i class="mk ${e.team === g.a ? 'up' : 'dn'} ${e.type === 'TD' ? '' : 'fg'}" style="left:${Math.min(100, e.t / d.n * 100).toFixed(1)}%;--tc:var(${e.team === g.a ? '--away' : '--home'})" title="${esc(e.clock)} ${esc(e.type)}">${e.type === 'TD' ? '🏈' : ''}</i>`).join('');
    const ql = Array.from({length:d.ot ? 5 : 4}, (_, q) => `<span style="left:${((q * 15 + (q < 4 ? 7.5 : 5)) / d.n * 100).toFixed(1)}%">${QS[q]}</span>`).join('');
    const lines = [15, 30, 45, ...(d.ot ? [60] : [])].map(m => `<path d="M${(m / d.n * 100).toFixed(2)} 2V${H - 2}" class="${m === 30 ? 'ht' : 'qt'}"/>`).join('');
    return `<div class="fbwv nfwv ${d.live ? 'lv' : ''}"><div class="ch">${marks}<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><path d="${path(1)}" class="up"/><path d="${path(-1)}" class="dn"/><path d="M0 ${mid}H${W}" class="ax"/>${lines}
        ${d.live ? `<path d="M${xnow.toFixed(2)} 1V${H - 1}" class="nw"/>` : ''}</svg>${d.live ? `<b class="dot" style="left:${xnow.toFixed(1)}%"></b>` : ''}</div><div class="axl">${ql}<span style="left:50%" class="mt">MT</span></div>
      <div class="lg nflg"><span>🏈 Touchdown</span><span><i class="dia" style="background:var(--t3)"></i>Gol de campo</span></div></div>`;
  }
  function pressureBlock(g) {
    const p = pressure(g), d = waveData(g), A = T(g.a), H = T(g.h), live = !!g.lv; if (!p && !d) return '';
    const fronts = p ? `<div class="nfpf">${p.F.map(f => `<div class="r"><div class="h"><b class="${f[2] >= .5 ? '' : 'dim'}">${f[3]}</b><span>${f[0]}</span><b class="${f[2] <= .5 ? '' : 'dim'}">${f[4]}</b></div><div class="t"><i class="a ${f[2] >= .5 ? '' : 'dimb'}" style="flex:${Math.round(f[2] * 100)}"></i><i class="b ${f[2] <= .5 ? '' : 'dimb'}" style="flex:${100 - Math.round(f[2] * 100)}"></i></div></div>`).join('')}</div>` : '';
    const top = p && (p.a >= p.b ? [A, p.wonA] : [H, p.wonB]), hs = tot(g.hq), as = tot(g.aq), even = p && Math.abs(p.a - p.b) <= 4, lost = p && !live && (p.a > p.b) !== (as > hs) && hs !== as;
    const said = !p ? '' : even ? 'Partido parejo: ningún equipo impuso condiciones.' : `${esc(top[0].s)} ${live ? 'impone' : 'impuso'} condiciones${top[1] >= 4 ? ` en ${top[1]} de ${p.F.length} frentes` : ''}${lost ? ', pero perdió el partido' : ''}.`;
    if (d) { const who = d.last > .12 ? A : d.last < -.12 ? H : null;
      return `<div class="blk nfpi"><h3>Índice de presión${live ? '<span class="fblv">En vivo</span>' : ''}</h3><div class="sides"><span><i style="background:var(--away)"></i>${lg(g.a)}${esc(A.s)}</span><span>${esc(H.s)}${lg(g.h)}<i style="background:var(--home)"></i></span></div>${wave(g, d)}
        ${p ? `<div class="prob fbdm"><div class="nums"><div>${p.a}%</div><small>Dominio del partido</small><div>${p.b}%</div></div><div class="trk"><i style="flex:${p.a}"></i><i style="flex:${p.b}"></i></div></div>` : ''}
        <div class="story sm">${live ? (who ? `<em>${esc(who.s)}</em> aprieta en los últimos minutos.` : 'Partido parejo en los últimos minutos.') : said}</div>${fronts ? `<h4 class="nfh4">Frente por frente</h4>${fronts}` : ''}
        <div class="cap">Arriba, ${esc(A.s)}; abajo, ${esc(H.s)}. Cada minuto de juego suma las yardas, los primeros y diez, las llegadas a zona roja, las capturas y los balones recuperados de cada equipo; la onda muestra quién apretó más. El dominio reparte siete frentes y no usa el marcador.</div></div>`; }
    return `<div class="blk nfpi"><h3>Dominio del partido</h3>
      <div class="prob"><div class="nums"><div>${p.a}%<small>${esc(A.s)}</small></div><div>${p.b}%<small>${esc(H.s)}</small></div></div><div class="trk"><i style="flex:${p.a}"></i><i style="flex:${p.b}"></i></div></div>
      <div class="nfpl">${said}</div>${fronts}
      <div class="cap">Cálculo propio con las estadísticas del partido. No usa el marcador: mide quién movió el balón, sostuvo sus series, llegó a zona roja, cuidó el balón, presionó al mariscal y tuvo la posesión.</div>
      <div class="note" style="margin-top:10px"><b>Sin la onda minuto a minuto.</b> El índice de presión se dibuja con lecturas en vivo y este partido no se siguió así.</div></div>`;
  }
  function scoring(g, tl) {
    if (!tl.ev.length) return ''; let h = '';
    for (let q = 0; q < g.hq.length; q++) { const l = tl.ev.filter(e => e.q === q);
      h += `<div class="nfq"><span>${QN[q]}</span><b>${g.aq[q]}–${g.hq[q]}</b></div>` + (l.length ? l.map(e => { const p = playTxt(e), aw = e.team === g.a;
        return `<button class="nfe" ${e.pid ? `data-sheet="nfp:${e.pid}-${g.id}"` : ''} style="--tc:var(${aw ? '--away' : '--home'})"><span class="ck">${esc(e.clock)}</span><span class="ty ${e.type === 'TD' ? 'td' : ''}">${e.type === 'TD' ? 'TD' : e.type === 'FG' ? 'GC' : /safety/i.test(e.type) ? 'SF' : esc(e.type).slice(0, 2)}</span>
          <span class="tx"><b>${lg(e.team)}${esc(P(e.pid).n !== '?' ? P(e.pid).n : T(e.team).s)}</b><small>${esc(p.main)}${p.extra ? ' · ' + esc(p.extra) : ''}</small></span><span class="rs"><i class="${aw ? 'on' : ''}">${e.as}</i>–<i class="${aw ? '' : 'on'}">${e.hs}</i></span></button>`; }).join('') : '<div class="nfe0">Sin anotaciones</div>'); }
    return `<div class="blk nfsc"><h3>Anotaciones</h3><div class="sides"><span>${lg(g.a)}${esc(T(g.a).s)}</span><span>${esc(T(g.h).s)}${lg(g.h)}</span></div>${h}<div class="cap">El reloj es el tiempo que quedaba en el cuarto.</div></div>`;
  }
  function figures(g) {
    const top = (tid, grp, f) => [...rowsOf(g, tid, grp)].sort((x, y) => (y[1][f] || 0) - (x[1][f] || 0))[0];
    const cats = [['Pase', 'Passing', 'yards', v => { const [c, a] = frac(v['comp att']); return `${c} de ${a} · ${v['passing touch downs']} TD · ${v.interceptions} INT`; }, 'yd'],
      ['Carrera', 'Rushing', 'yards', v => `${pl(v['total rushes'], 'acarreo', 'acarreos')}${v['rushing touch downs'] ? ` · ${v['rushing touch downs']} TD` : ''}`, 'yd'],
      ['Recepción', 'Receiving', 'yards', v => `${v['total receptions']} de ${v.targets}${v['receiving touch downs'] ? ` · ${v['receiving touch downs']} TD` : ''}`, 'yd'],
      ['Defensa', 'Defensive', 'tackles', v => [v.sacks && pl(v.sacks, 'captura', 'capturas'), v.tfl && `${v.tfl} para pérdida`, v['passes defended'] && `${v['passes defended']} ${v['passes defended'] === 1 ? 'pase def.' : 'pases def.'}`].filter(Boolean).slice(0, 2).join(' · ') || 'tacleadas', 'tacl.']];
    const side = (r, f, sub, u, best, rgt) => r ? `<button class="p ${rgt ? 'r' : ''} ${best ? 'best' : ''}" data-sheet="nfp:${r[0]}-${g.id}">${face(r[0])}<span class="v">${r[1][f]}<i>${u}</i></span><b>${esc(last(P(r[0]).n))}</b><small>${esc(sub(r[1]))}</small></button>` : '<span></span>';
    const rows = cats.map(([l, grp, f, sub, u]) => { const a = top(g.a, grp, f), b = top(g.h, grp, f), av = a ? a[1][f] : -1, bv = b ? b[1][f] : -1; if (!a && !b) return '';
      return `<div class="nfd"><div class="k">${l}</div><div class="pp">${side(a, f, sub, u, av >= bv, false)}${side(b, f, sub, u, bv >= av, true)}</div></div>`; }).join('');
    return rows ? `<div class="blk"><h3>Figuras${g.lv ? ' hasta ahora' : ''}</h3><div class="sides"><span>${lg(g.a)}${esc(T(g.a).s)}</span><span>${esc(T(g.h).s)}${lg(g.h)}</span></div>${rows}</div>` : '';
  }
  const info = g => { const i = iso(g), p = lp(i); return `<div class="blk"><h3>Información</h3>${kv('Estadio', esc(g.venue))}${kv('Ciudad', esc(g.city))}${kv('Inicio', `${DOWL[p.w]} ${p.d} ${MES[p.m]} ${p.y} · ${hm(i)}`)}${kv('Competencia', `NFL · ${N.R[g.r].lab}`)}</div>`; };
  /* Serie en curso: quién tiene el balón y qué lleva en esta serie. Sale de cómo cambian las jugadas, las yardas, la
     posesión y el número de series entre lecturas: no hay yarda ni oportunidad de cada jugada. */
  function serie(g) {
    const L = LV(g), R = seen(g), r = R[R.length - 1]; if (!L || !g.lv || R.length < 2) return '';
    if (r[1] === 'HT') return `<div class="blk"><h3>Medio tiempo</h3><div class="story sm">Los equipos están en el vestidor. El segundo tiempo empieza en unos minutos.</div></div>`;
    const start = sd => { for (let i = R.length - 1; i > 0; i--) if (lk(L, R[i], sd, 'dr') > lk(L, R[i - 1], sd, 'dr')) return i; return lk(L, R[0], sd, 'dr') ? 0 : -1; }, sa = start(0), sh = start(1); if (sa < 0 && sh < 0) return '';
    const sd = sa >= sh ? 0 : 1, j = Math.max(sa, sh), base = j > 0 ? R[j - 1] : null, dv = k => lk(L, r, sd, k) - (base ? lk(L, base, sd, k) : 0), tid = sd ? g.h : g.a, rz = dv('rza') > 0, ago = Math.floor((nowS() - r[0]) / 60), pts = r[3 + sd] - (base ? base[3 + sd] : 0);          // si ya anotó, la serie terminó y el rival aún no arranca la suya
    return `<div class="blk nfsr" style="--tc:var(${sd ? '--home' : '--away'})"><h3>${pts > 0 ? 'Última serie' : 'Serie en curso'}<span class="fblv">En vivo</span></h3><div class="who">${lg(tid)}<b>${esc(T(tid).s)}</b><span>${pts > 0 ? `terminó en ${pts === 3 ? 'gol de campo' : 'touchdown'}` : `tiene el balón${rz ? ' · en zona roja' : ''}`}</span></div>
      <div class="tiles c4"><div class="tile"><b>${Math.max(0, dv('pl'))}</b><span>Jugadas</span></div><div class="tile"><b>${dv('yd')}</b><span>Yardas</span></div><div class="tile"><b>${Math.max(0, dv('fd'))}</b><span>1.º y 10</span></div><div class="tile"><b>${mmss(Math.max(0, dv('pos')))}</b><span>Tiempo</span></div></div>
      <div class="cap">Lo que ${pts > 0 ? 'hizo' : 'lleva'} ${esc(T(tid).s)} desde que tomó el balón. Última actualización: ${ago < 1 ? 'hace menos de un minuto' : `hace ${ago} min`}. Las cifras llegan cada pocos minutos, no jugada por jugada; no está disponible la yarda ni la oportunidad de cada jugada.</div></div>`;
  }
  /* En la pestaña En vivo: cómo quedan los dos equipos en su división con el marcador de ahora. */
  function liveTable(g) {
    const as = tot(g.lv.aq), hs = tot(g.lv.hq), ids = Object.keys(N.ST).filter(t => N.T[t]), dv = tid => ids.filter(t => T(t).conf === T(tid).conf && T(t).div === T(tid).div).sort((a, b) => N.ST[a].pos - N.ST[b].pos);
    const say = tid => `${esc(T(tid).s)} ${N.ST[tid].pos === N.ST0[tid].pos ? 'sigue' : N.ST[tid].pos < N.ST0[tid].pos ? 'sube a' : 'baja a'} ${ord(N.ST[tid].pos)} del ${T(tid).div} de la ${T(tid).conf}`;
    const same = T(g.a).conf === T(g.h).conf && T(g.a).div === T(g.h).div;
    return `<div class="blk"><h3>Tabla en vivo<span class="fblv">En vivo</span></h3>${(same ? [g.a] : [g.a, g.h]).map(tid => `<div class="subh">${T(tid).conf} ${T(tid).div}</div>${standRows(dv(tid), [g.a, g.h], false)}`).join('')}
      <div class="story sm">${as === hs ? `Empatados, la tabla no se mueve: ${say(g.a)} y ${say(g.h)}.` : `Con este marcador, <em>${esc(T(as > hs ? g.a : g.h).s)}</em> suma una victoria: ${say(g.a)}; ${say(g.h)}.`}</div>
      <div class="cap">Se mueve con cada anotación y queda firme cuando termina el partido.</div><button class="more" data-set="tab=tabla" style="display:block;width:100%;text-align:center;margin-top:10px;padding-bottom:0">Tabla completa ›</button></div>`;
  }
  function paneVivo(g) {
    const v = view(g), tl = timeline(v);
    return `${pressureBlock(v)}${serie(g)}${tl.ev.length ? scoring(v, tl) + flowChart(v, tl) : `<div class="blk nfsc"><h3>Anotaciones</h3><div class="nfe0">Aún sin anotaciones</div></div>`}${figures(v)}${liveTable(g)}${info(g)}`;
  }
  function paneResumen(g) {
    const tl = timeline(g);
    return `${mvp(g)}${flowChart(g, tl)}${pressureBlock(g)}${scoring(g, tl)}${figures(g)}${info(g)}`;
  }

  /* ── Alineaciones. El estándar de la NFL es el organigrama (depth chart): cada posición con su Titular, 2.º y 3.º,
     más el reporte de lesiones y los inactivos. El proveedor no entrega el organigrama ni las jugadas en el campo, así
     que el orden sale del uso real de los últimos cinco partidos (nfl_prep.py) y se quita a quien no está disponible. ── */
  const GRPS = [['QB', 'Mariscal de campo'], ['RB', 'Corredores'], ['WR', 'Receptores'], ['TE', 'Alas cerradas'], ['DL', 'Línea defensiva'], ['LB', 'Apoyadores'], ['CB', 'Esquineros'], ['S', 'Profundos'], ['K', 'Pateador'], ['P', 'Despejador']];
  const GOF = {QB:'QB', RB:'RB', FB:'RB', WR:'WR', TE:'TE', DT:'DL', DE:'DL', NT:'DL', DL:'DL', LB:'LB', OLB:'LB', ILB:'LB', MLB:'LB', CB:'CB', DB:'CB', S:'S', FS:'S', SS:'S', PK:'K', K:'K', P:'P'}, OFFG = ['QB', 'RB', 'WR', 'TE'];
  /* Reporte de lesiones del proveedor, con las designaciones que usa la liga. Solo conserva el más reciente:
     inactivos del último partido («Inactive for Week 12») o, cuando ya salió, el de la semana siguiente. */
  function injAll(tid) {
    return (N.INJ[tid] || []).map(([pid, date, status, desc]) => {
      const wk = /(?:for|until) Week (\d+)/i.exec(desc), ret = /Expected Return - Week (\d+)/i.exec(desc), [, mm, dd] = date.split('-').map(Number);
      const body = desc.replace(/^I\.L\.\s*-\s*/, '').split(/\s*-?\s*(?:Questionable|Doubtful|Out for|Inactive for|Physically Unable|NFI-R|Expected Return|Suspended|Coach's)/i)[0].split(' - ').map(x => BODY[x.trim()] || x.trim()).filter(Boolean).join(' · ');
      const why = (body || BODY[status] || '') + (ret ? `${body ? ' · ' : ''}regresa en la semana ${ret[1]}` : ''), o = {pid, date, wk:wk ? +wk[1] : null, why, since:`${dd} ${MES[mm - 1]}`};
      if (/Inactive for Week/i.test(desc)) return {...o, kind:'inact', label:'Inactivo', inj:!/Coach's Decision/i.test(desc), why:/Coach's Decision/i.test(desc) ? 'Decisión del entrenador' : BODY[status] || status};
      if (status === 'I.L.') return {...o, kind:'il', label:'Lista de lesionados'};
      if (status === 'PUP' || status === 'NFI') return {...o, kind:'il', label:status};
      if (status === 'Suspension') return {...o, kind:'out', label:'Suspendido', why:wk ? `hasta la semana ${wk[1]}` : ''};
      if (/Out for Week/i.test(desc)) return {...o, kind:'out', label:'Descartado'};
      if (/Doubtful/i.test(desc + status)) return {...o, kind:'q', label:'Dudoso'};
      return {...o, kind:'q', label:status === 'Questionable' ? 'Cuestionable' : status};
    });
  }
  const weekNo = g => { const m = /Semana (\d+)/.exec(N.R[g.r].lab); return m ? +m[1] : null; };
  function injOf(tid, g) {          // lo que aplica a este partido: {inact, out, q, il}
    const fin = !!(g.hq && N.X[g.id]), wk = weekNo(g), day = iso(g).slice(0, 10), o = {inact:[], out:[], q:[], il:[], wk};
    for (const x of injAll(tid)) {
      if (x.kind === 'il') { if (!fin || x.date <= day) o.il.push(x); }
      else if (x.kind === 'inact') { if (fin ? x.wk === wk : x.wk === wk - 1 && x.inj) (fin ? o.inact : o.q).push(fin ? x : {...x, label:'En duda', why:`${x.why} · no jugó la semana ${x.wk}`}); }
      else if (!fin && x.wk === wk) o[x.kind].push(x);
    }
    return o;
  }
  const isFin = g => !!(g.hq && N.X[g.id]);
  function depth(tid, g) {
    const inj = injOf(tid, g), fin = isFin(g), out = new Set([...inj.il, ...inj.inact, ...inj.out].map(x => x.pid));        // fuera: lesionados, inactivos y descartados; los cuestionables siguen en su lugar
    const box = fin ? new Set(everyone(g, tid)) : null, dc = N.DC[tid] || {}, o = {}, use = pid => OFFG.includes(GOF[P(pid).pos]) ? ['Passing', 'Rushing', 'Receiving'].reduce((a, grp) => a + ((statOf(g, tid, grp, pid) || {}).yards || 0), 0) : (statOf(g, tid, 'Defensive', pid) || {}).tackles || 0;
    for (const [k] of GRPS) { let l = (dc[k] || []).filter(id => !out.has(id));
      if (box) { if (OFFG.includes(k) || k === 'K' || k === 'P') l = [...l.filter(id => box.has(id)), ...l.filter(id => !box.has(id))];        // si el habitual no tocó el balón, primero quien sí jugó
        l = [...l, ...[...box].filter(id => GOF[P(id).pos] === k && !l.includes(id) && !out.has(id)).sort((a, b) => use(b) - use(a))]; }
      o[k] = l; }
    return o;
  }
  function lineup(tid, g) {
    const d = depth(tid, g), dl = d.DL.slice(0, 4), lb = d.LB.slice(0, 7 - dl.length), cb = d.CB.slice(0, 2), s = d.S.slice(0, 2), rest = [...d.CB.slice(2), ...d.S.slice(2), ...d.LB.slice(lb.length)];
    while (dl.length + lb.length + cb.length + s.length < 11 && rest.length) { const id = rest.shift(); (GOF[P(id).pos] === 'CB' ? cb : GOF[P(id).pos] === 'S' ? s : lb).push(id); }
    const o = {d, qb:d.QB[0], rb:d.RB[0], wr:d.WR.slice(0, 3), te:d.TE[0], dl, lb, cb, s, k:d.K[0], p:d.P[0], doubt:new Map(injOf(tid, g).q.map(x => [x.pid, x]))};
    o.off = [o.qb, o.rb, ...o.wr, o.te].filter(Boolean); o.def = [...dl, ...lb, ...cb, ...s]; o.n = {QB:1, RB:1, WR:Math.max(1, o.wr.length), TE:1, DL:Math.max(1, dl.length), LB:Math.max(1, lb.length), CB:Math.max(1, cb.length), S:Math.max(1, s.length), K:1, P:1};
    return o;
  }
  const per = (pid, f) => { const ss = P(pid).ss || {}; return ss.gp ? Math.round((ss[f] || 0) / ss.gp * 10) / 10 : 0; }, perInt = (pid, f) => Math.round(per(pid, f));
  const seasonMain = pid => { const k = GOF[P(pid).pos]; return k === 'QB' ? [perInt(pid, 'py'), 'yd'] : k === 'RB' ? [perInt(pid, 'ry'), 'yd'] : k === 'WR' || k === 'TE' ? [perInt(pid, 'cy'), 'yd'] : k === 'K' || k === 'P' ? [null, ''] : [per(pid, 'tk'), 'tacl.']; };
  function seasonLine(pid) {
    const ss = P(pid).ss; if (!ss) return 'Sin estadísticas esta temporada'; const k = GOF[P(pid).pos], o = [], n = (f, one, many) => ss[f] ? pl(ss[f], one, many) : '';
    if (k === 'QB') o.push(`${ss.pc || 0} de ${ss.pa || 0}`, `${(ss.py || 0).toLocaleString('es-MX')} yd`, `${ss.ptd || 0} TD`, `${ss.pin || 0} INT`);
    else if (k === 'RB') o.push(n('rn', 'acarreo', 'acarreos'), `${ss.ry || 0} yd`, `${(ss.rtd || 0) + (ss.ctd || 0)} TD`, ss.cr ? pl(ss.cr, 'recepción', 'recepciones') : '');
    else if (k === 'WR' || k === 'TE') o.push(pl(ss.cr || 0, 'recepción', 'recepciones'), `${ss.cy || 0} yd`, `${ss.ctd || 0} TD`);
    else if (k === 'K') o.push(`Goles de campo ${ss.fgm || 0}/${ss.fga || 0}`, `Puntos extra ${ss.xpm || 0}/${ss.xpa || 0}`);
    else if (k === 'P') o.push(pl(ss.pn || 0, 'despeje', 'despejes'), ss.pn ? `${((ss.pyd || 0) / ss.pn).toFixed(1)} yd de promedio` : '');
    else o.push(pl(ss.tk || 0, 'tacleada', 'tacleadas'), n('sk', 'captura', 'capturas'), n('it', 'intercepción', 'intercepciones'), n('pd', 'pase defendido', 'pases defendidos'));
    return o.filter(Boolean).join(' · ') + ` · ${pl(ss.gp || 0, 'partido', 'partidos')}`;
  }
  const spread = (n, lo, hi) => Array.from({length:n}, (_, k) => n === 1 ? (lo + hi) / 2 : lo + (hi - lo) * k / (n - 1));
  function field(g, c) {
    const fin = isFin(g), att = c.att === 'R' ? g.h : g.a, dfn = att === g.a ? g.h : g.a, O = lineup(att, g), Dn = lineup(dfn, g), [ca, ch] = cols(g), col = tid => tid === g.a ? ca : ch;
    const val = (tid, pid, grp, f) => (statOf(g, tid, grp, pid) || {})[f] || 0, tkl = id => fin ? val(dfn, id, 'Defensive', 'tackles') : per(id, 'tk'), ydv = (id, grp, f) => fin ? val(att, id, grp, 'yards') : perInt(id, f);
    const dot = (tid, pid, x, y, v, role, mx) => { const p = P(pid), cc = col(tid), dq = (tid === att ? O : Dn).doubt.has(pid);
      return `<button class="pl nf" data-sheet="nfp:${pid}-${g.id}" style="left:${x}%;top:${y}%;--tc:${cc};--tt:${lum(cc) > .62 ? '#111827' : '#fff'}"><span class="dot"><span class="jf">${ph(pid)}</span>${v != null ? `<i class="bdg ${mx ? 'mx' : ''}">${v}</i>` : ''}${dq ? '<i class="qm">?</i>' : ''}</span><span class="lb"><b>${esc(last(p.n))}</b><small>${role}${p.num != null ? ' · ' + p.num : ''}</small></span></button>`; };
    // defensiva arriba (de espaldas a su zona), ofensiva abajo; la línea de golpeo queda al centro
    const dmx = Math.max(...Dn.def.map(tkl), 0), dd = (ids, xs, y) => ids.map((id, k) => dot(dfn, id, xs[k], y, tkl(id), P(id).pos, tkl(id) === dmx)).join('');
    let h = dd(Dn.s, spread(Dn.s.length, 36, 64), 6) + dd(Dn.cb, spread(Dn.cb.length, 12, 88), 15) + dd(Dn.lb, spread(Dn.lb.length, Dn.lb.length > 3 ? 20 : 28, Dn.lb.length > 3 ? 80 : 72), 26) + dd(Dn.dl, spread(Dn.dl.length, 17, 83), 39.5);
    const oy = [[O.wr[0], 12, 56], [O.wr[1], 88, 64], [O.wr[2], 28, 64], [O.te, 75, 56]].filter(o => o[0]), omx = Math.max(...oy.map(o => ydv(o[0], 'Receiving', 'cy')), 0);
    h += oy.map(([id, x, y]) => dot(att, id, x, y, ydv(id, 'Receiving', 'cy'), P(id).pos || 'WR', ydv(id, 'Receiving', 'cy') === omx)).join('');
    h += ['T', 'G', 'C', 'G', 'T'].map((l, k) => `<span class="nfol" style="left:${36 + k * 7}%;top:56%">${l}</span>`).join('');
    if (O.qb) h += dot(att, O.qb, 50, 69.5, ydv(O.qb, 'Passing', 'py'), 'QB', true);
    if (O.rb) h += dot(att, O.rb, 50, 84, ydv(O.rb, 'Rushing', 'ry'), P(O.rb).pos || 'RB', true);
    const stripes = Array.from({length:8}, (_, n) => `<rect x="0" y="${n * 100}" width="533" height="100" fill="var(${n % 2 ? '--gf-b' : '--gf-a'})"/>`).join('') + '<rect class="sl" x="0" y="0" width="6" height="800"/><rect class="sl" x="527" y="0" width="6" height="800"/>';          // franjas y las dos bandas laterales
    let lines = ''; for (let n = 0; n <= 8; n++) { const yy = n * 100; lines += `<line x1="0" x2="533" y1="${yy}" y2="${yy}"/>`; }
    for (let n = 0; n < 40; n++) { const yy = n * 20; if (n % 5) lines += `<line x1="0" x2="12" y1="${yy}" y2="${yy}"/><line x1="521" x2="533" y1="${yy}" y2="${yy}"/><line x1="188" x2="198" y1="${yy}" y2="${yy}"/><line x1="335" x2="345" y1="${yy}" y2="${yy}"/>`; }
    const nums = [[100, 20], [200, 30], [300, 40], [500, 50], [600, 40], [700, 30]].map(([yy, n]) => `<text x="46" y="${yy}" transform="rotate(90 46 ${yy})">${n}</text><text x="487" y="${yy}" transform="rotate(-90 487 ${yy})">${n}</text>`).join('');
    return `<div class="blk cblk"><h3>${fin ? '' : 'Formación probable · '}Ofensiva de ${esc(T(att).s)} contra defensiva de ${esc(T(dfn).s)}</h3>
      <div class="tseg sm" style="margin:0 4px 10px">${[['L', g.a], ['R', g.h]].map(([s, t]) => `<button data-set="att=${s}" aria-pressed="${(c.att || 'L') === s}">${lg(t)}Ataca ${esc(T(t).s)}</button>`).join('')}</div>
      <div class="court2 gf"><svg viewBox="0 0 533 800" preserveAspectRatio="none" aria-hidden="true">${stripes}<g class="ln">${lines}</g><g class="yn">${nums}</g><line class="los" x1="0" x2="533" y1="400" y2="400"/></svg>
        <div class="ctag" style="top:10px">${lg(dfn)}${T(dfn).a}</div><div class="ctag" style="bottom:10px">${lg(att)}${T(att).a}</div><span class="nfoll" style="top:52.7%">Línea ofensiva</span>${h}</div>
      <div class="cap">${fin ? 'Titulares según el organigrama: el primero de cada posición por su uso en los últimos cinco partidos, sin los inactivos. La etiqueta es yardas (ofensiva) o tacleadas (defensiva) en este partido.' : 'El primero de cada posición por su uso en los últimos cinco partidos, sin lesionados ni descartados. La etiqueta es su promedio por partido: yardas (ofensiva) o tacleadas (defensiva). El signo ? marca a los cuestionables.'} No se incluye la línea ofensiva.</div>
      <button class="sharebtn" data-toast="La alineación se comparte como imagen, igual que en fútbol.">${shareIc}Compartir</button></div>`;
  }
  function rosterCards(g, tid) {
    const fin = isFin(g), L = lineup(tid, g), d = L.d, inj = injOf(tid, g), STG = ['Kick_returns', 'Punt_returns'];
    const tag = (k, i, pid) => (i < L.n[k] ? '<span class="dpt on">Titular</span>' : `<span class="dpt">${Math.floor(i / L.n[k]) + 1}.º</span>`) + (L.doubt.has(pid) ? `<span class="dpt q">${L.doubt.get(pid).label}</span>` : '');
    const gameMain = (pid, k) => OFFG.includes(k) ? [Math.max((statOf(g, tid, 'Passing', pid) || {}).yards || 0, ((statOf(g, tid, 'Rushing', pid) || {}).yards || 0) + ((statOf(g, tid, 'Receiving', pid) || {}).yards || 0)), 'yd'] : k === 'K' || k === 'P' ? [null, ''] : [(statOf(g, tid, 'Defensive', pid) || {}).tackles || 0, 'tacl.'];
    const row = (pid, k, i, mx) => { const [v, u] = fin ? gameMain(pid, k) : seasonMain(pid), ls = fin ? lines(g, tid, pid).map(l => l[1]).slice(0, 2).join(' · ') || 'Sin estadísticas en este partido' : seasonLine(pid);
      return `<button class="nfr" data-sheet="nfp:${pid}-${g.id}">${face(pid)}<span class="tx"><b>${esc(P(pid).n)}${tag(k, i, pid)}</b><small>${P(pid).num != null ? '#' + P(pid).num + ' · ' : ''}${esc(P(pid).pos || '')}</small><em>${esc(ls)}</em>${mx && v != null ? `<span class="mt"><i style="width:${Math.max(3, v / mx * 100)}%"></i></span>` : ''}</span>${v != null ? `<span class="v">${v}<i>${u}</i></span>` : ''}</button>`; };
    const group = (k, lab) => { const l = d[k].slice(0, fin ? 99 : k === 'WR' ? 6 : k === 'DL' || k === 'LB' ? 6 : 4); if (!l.length) return ''; const mx = Math.max(...l.map(id => (fin ? gameMain(id, k) : seasonMain(id))[0] || 0), 1);
      return `<div class="nfgh">${lab}</div>${l.map((id, i) => row(id, k, i, mx)).join('')}`; };
    const sec = (title, sub, rows) => rows ? `<div class="pc"><div class="pch up"><b>${title}</b><span>${sub || ''}</span></div>${rows}</div>` : '';
    const unit = ks => GRPS.filter(x => ks.includes(x[0])).map(([k, lab]) => group(k, lab)).join('');
    const listed = new Set(GRPS.flatMap(([k]) => d[k])), ret = fin ? everyone(g, tid).filter(id => STG.some(grp => statOf(g, tid, grp, id))) : [], other = fin ? everyone(g, tid).filter(id => !listed.has(id) && !ret.includes(id)) : [];
    const stRow = pid => { const ls = lines(g, tid, pid), sp = ls.filter(l => /Regresos/.test(l[0])); return `<button class="nfr" data-sheet="nfp:${pid}-${g.id}">${face(pid)}<span class="tx"><b>${esc(P(pid).n)}</b><small>${esc(subOf(pid))}</small><em>${esc((sp.length ? sp : ls).map(l => l[1]).join(' · '))}</em></span></button>`; };
    const outRow = x => `<button class="nfr out" data-sheet="nfp:${x.pid}-${g.id}">${face(x.pid)}<span class="tx"><b>${esc(P(x.pid).n)}</b><small>${esc(subOf(x.pid) || '—')}</small></span><span class="rsn ${x.inj === false ? 'dec' : x.kind === 'q' ? 'dbt' : ''}">${esc(x.kind === 'inact' || !x.why ? x.why || x.label : x.kind === 'il' && x.label === 'Lista de lesionados' ? x.why : `${x.label} · ${x.why}`)}</span></button>`;
    const rep = [...inj.out, ...inj.q];
    return `<div class="nfl" style="--c:var(${tid === g.a ? '--away' : '--home'})">
      ${sec('Ofensiva', fin ? 'yardas en el partido' : 'yardas por partido', unit(OFFG))}${sec('Defensiva', fin ? 'tacleadas en el partido' : 'tacleadas por partido', unit(['DL', 'LB', 'CB', 'S']))}
      ${sec('Equipos especiales', '', unit(['K', 'P']) + (ret.length ? `<div class="nfgh">Regresadores</div>${ret.map(stRow).join('')}` : '') + (other.length ? `<div class="nfgh">También jugaron</div>${other.map(stRow).join('')}` : ''))}
      ${fin ? sec('No jugaron', pl(inj.inact.length, 'inactivo', 'inactivos'), inj.inact.map(outRow).join('')) : sec(`Reporte de lesiones · semana ${inj.wk}`, rep.length ? `${rep.length} en el reporte` : '', rep.map(outRow).join('') || '<div class="nfe0" style="padding:10px 14px">Sin jugadores descartados ni en duda.</div>')}${sec('Lista de lesionados', pl(inj.il.length, 'jugador', 'jugadores'), inj.il.map(outRow).join(''))}</div>
      <div class="cap">Organigrama armado con el uso real de los últimos cinco partidos (pases, acarreos, veces buscado y tacleadas); no es el organigrama oficial.${fin ? (inj.inact.length ? '' : ' El reporte de lesiones es el más reciente, por eso aquí ya no aparecen los inactivos de este partido.') : ' Los inactivos del partido se publican 90 minutos antes del inicio.'}</div>`;
  }

  const paneAlin = (g, c) => `${field(g, c)}<div class="tseg">${[['L', g.a], ['R', g.h]].map(([s, t]) => `<button data-set="lt=${s}" aria-pressed="${(c.lt || 'L') === s}">${lg(t)}${esc(T(t).s)}</button>`).join('')}</div>${rosterCards(g, c.lt === 'R' ? g.h : g.a)}`;

  /* ── Estadísticas de equipo ── */
  function drives(g, tid, tl) {
    const s = N.X[g.id].ts[tid], n = +s.yards.total_drives, ev = tl.ev.filter(e => e.team === tid && !isRet(e)), td = ev.filter(e => e.type === 'TD').length, fg = ev.filter(e => e.type === 'FG').length;
    const miss = rowsOf(g, tid, 'Kicking').reduce((a, r) => { const [m, at] = frac(r[1]['field goals']); return a + at - m; }, 0), punt = rowsOf(g, tid, 'Punting').reduce((a, r) => a + (r[1].total || 0), 0), [m4, a4] = frac(s.first_downs.fourth_down_efficiency);
    const parts = [['Touchdown', td, 'td'], ['Gol de campo', fg, 'fg'], ['Gol de campo fallado', miss, 'ms'], ['Despeje', punt, 'pu'], ['Balón perdido', s.turnovers.total, 'to'], ['4.ª fallada', a4 - m4, 'dn']];
    const rest = n - parts.reduce((a, p) => a + p[1], 0); if (rest > 0) parts.push([g.lv ? 'En curso o fin de mitad' : 'Fin de mitad o de partido', rest, 'ot']);
    return {n, parts:parts.filter(p => p[1] > 0)};
  }
  function paneStats(g) {
    const x = N.X[g.id], a = x.ts[g.a], b = x.ts[g.h]; if (!a || !b) return `<div class="note"><b>Sin estadísticas.</b> No están disponibles para este partido.</div>`;
    const A = T(g.a), H = T(g.h), tl = timeline(g), dsum = (tid, f) => rowsOf(g, tid, 'Defensive').reduce((s, r) => s + (r[1][f] || 0), 0);
    const head = `<div class="sides"><span><i style="background:var(--away)"></i>${lg(g.a)}${esc(A.s)}</span><span>${esc(H.s)}${lg(g.h)}<i style="background:var(--home)"></i></span></div>`;
    const ymx = Math.max(a.yards.total, b.yards.total), [c1, c2] = cols(g), yrow = (t, s, v, cc) => `<div class="nfy"><div class="hd"><span>${lg(t)}${esc(T(t).s)}</span><b>${s.yards.total}<small>yardas</small></b></div><div class="nfb" style="width:${s.yards.total / ymx * 100}%;--c:var(${v})"><i style="flex:${Math.max(1, s.passing.total)};color:${lum(cc) > .6 ? '#111827' : '#fff'}">Pase ${s.passing.total}</i><i class="lt" style="flex:${Math.max(1, s.rushings.total)}">Carrera ${s.rushings.total}</i></div></div>`;
    const pips = (m, n, lft) => `<div class="nfp ${lft ? 'l' : ''}">${Array.from({length:n}, (_, k) => `<i class="${(lft ? n - 1 - k : k) < m ? 'on' : ''}"></i>`).join('')}</div>`;
    const opp = (l, fa, fb) => { const [ma, na] = frac(fa), [mb, nb] = frac(fb), ra = na ? ma / na : -1, rb = nb ? mb / nb : -1;
      return `<div class="r"><div class="h"><b class="${ra >= rb ? '' : 'dim'}">${ma} de ${na}${na ? ` <small>${pct(ma, na)}%</small>` : ''}</b><span>${l}</span><b class="${rb >= ra ? '' : 'dim'}">${nb ? `<small>${pct(mb, nb)}%</small> ` : ''}${mb} de ${nb}</b></div><div class="pp">${pips(ma, na, 1)}${pips(mb, nb)}</div></div>`; };
    const sec = s => { const [m, c] = s.posession.total.split(':').map(Number); return m * 60 + c; }, pa = sec(a), pb = sec(b);
    const dr = tid => { const d = drives(g, tid, tl); return `<div class="nfy"><div class="hd"><span>${lg(tid)}${esc(T(tid).s)}</span><b>${d.n}<small>series</small></b></div><div class="nfb dr">${d.parts.map(p => `<i class="${p[2]}" style="flex:${p[1]}" title="${p[0]}">${p[1]}</i>`).join('')}</div></div>`; };
    const dl = [...new Map([...drives(g, g.a, tl).parts, ...drives(g, g.h, tl).parts].map(p => [p[2], p])).values()];
    const order = ['td', 'fg', 'ms', 'pu', 'to', 'dn', 'ot'];
    const cmp = rows => `<div class="cmp">${rows.filter(Boolean).map(r => { const [l, av, bv, an, bn, low, sa, sb] = r, mx = Math.max(an, bn, .0001), aB = low ? an <= bn : an >= bn, bB = low ? bn <= an : bn >= an;
      return `<div class="r"><div class="h"><b class="${aB ? '' : 'dim'}">${av}${sa ? ` <small>${sa}</small>` : ''}</b><span>${l}</span><b class="${bB ? '' : 'dim'}">${sb ? `<small>${sb}</small> ` : ''}${bv}</b></div><div class="t"><div><i class="a ${aB ? '' : 'dimb'}" style="width:${an / mx * 100}%"></i></div><div><i class="b ${bB ? '' : 'dimb'}" style="width:${bn / mx * 100}%"></i></div></div></div>`; }).join('')}</div>`;
    const qblk = (() => { const L = LV(g), R = seen(g); if (!L || R.length < 3) return '';          // solo con lecturas en vivo: lo que cambió entre el final de un cuarto y el del anterior
      const endOf = q => { let x = null; for (const r of R) if (LQ[r[1]] === q) x = r; return x; }, rows = []; let pv = null;
      for (let q = 0; q < 5; q++) { const e = endOf(q); if (!e) continue; const dv = (sd, k) => lk(L, e, sd, k) - (pv ? lk(L, pv, sd, k) : 0), ya = dv(0, 'yd'), yh = dv(1, 'yd'), pts = (sd, l) => `${l[q] || 0} ${(l[q] || 0) === 1 ? 'pt' : 'pts'}`;
        rows.push([QN[q] + (g.lv && g.lv.q === q ? ' · en juego' : ''), ya, yh, Math.max(0, ya), Math.max(0, yh), false, pts(0, g.aq), pts(1, g.hq)]); pv = e; }
      return rows.length ? `<div class="blk"><h3>Yardas por cuarto</h3>${head}${cmp(rows)}<div class="cap">Sale de las lecturas en vivo: lo que cada equipo sumó en cada cuarto, con sus puntos.</div></div>` : ''; })();
    const ca = frac(a.passing.comp_att), cb = frac(b.passing.comp_att), sa = frac(a.passing.sacks_yards_lost), sb = frac(b.passing.sacks_yards_lost), pna = frac(a.penalties.total), pnb = frac(b.penalties.total);
    const fd = s => `${s.first_downs.passing} pase · ${s.first_downs.rushing} carrera${s.first_downs.from_penalties ? ` · ${s.first_downs.from_penalties} castigo` : ''}`;
    return `<div class="blk">${head}<h3>De dónde vinieron las yardas</h3>${yrow(g.a, a, '--away', c1)}${yrow(g.h, b, '--home', c2)}
        <div class="vs nfv"><b>${a.yards.yards_per_play}</b><span>Yardas por jugada</span><b>${b.yards.yards_per_play}</b></div><div class="vs nfv"><b>${a.plays.total}</b><span>Jugadas</span><b>${b.plays.total}</b></div></div>
      ${qblk}<div class="blk"><h3>Oportunidades</h3>${head}<div class="cmp nfo">${opp('3.ª oportunidad', a.first_downs.third_down_efficiency, b.first_downs.third_down_efficiency)}${opp('4.ª oportunidad', a.first_downs.fourth_down_efficiency, b.first_downs.fourth_down_efficiency)}${opp('Zona roja', a.red_zone.made_att, b.red_zone.made_att)}</div>
        <div class="cap">Cada punto es un intento; los rellenos, los que se convirtieron.</div></div>
      <div class="blk"><h3>Posesión del balón</h3><div class="prob"><div class="nums"><div>${a.posession.total}<small>${esc(A.s)} · ${pct(pa, pa + pb)}%</small></div><div>${b.posession.total}<small>${pct(pb, pa + pb)}% · ${esc(H.s)}</small></div></div><div class="trk"><i style="flex:${pa}"></i><i style="flex:${pb}"></i></div></div></div>
      <div class="blk"><h3>Cómo terminaron sus series</h3>${dr(g.a)}${dr(g.h)}<div class="lg nfdl">${order.map(k => dl.find(p => p[2] === k)).filter(Boolean).map(p => `<span><i class="${p[2]}"></i>${p[0]}</span>`).join('')}</div>
        <div class="cap">Lo deducimos de las anotaciones, las patadas, los despejes y las pérdidas de cada equipo.</div></div>
      <div class="blk"><h3>Ataque</h3>${head}${cmp([['Primeros y diez', a.first_downs.total, b.first_downs.total, a.first_downs.total, b.first_downs.total, false], ['Pases completos', `${ca[0]} de ${ca[1]}`, `${cb[0]} de ${cb[1]}`, ca[0] / (ca[1] || 1), cb[0] / (cb[1] || 1), false, pct(ca[0], ca[1]) + '%', pct(cb[0], cb[1]) + '%'],
        ['Yardas por pase', a.passing.yards_per_pass, b.passing.yards_per_pass, +a.passing.yards_per_pass, +b.passing.yards_per_pass, false], ['Yardas por acarreo', a.rushings.yards_per_rush, b.rushings.yards_per_rush, +a.rushings.yards_per_rush, +b.rushings.yards_per_rush, false],
        ['Capturas recibidas', sa[0], sb[0], sa[0], sb[0], true, `−${sa[1]} yd`, `−${sb[1]} yd`], ['Balones perdidos', a.turnovers.total, b.turnovers.total, a.turnovers.total, b.turnovers.total, true]])}
        <div class="cap">Primeros y diez de ${esc(A.s)}: ${fd(a)}. De ${esc(H.s)}: ${fd(b)}.</div></div>
      <div class="blk"><h3>Defensa y disciplina</h3>${head}${cmp([['Capturas', a.sacks.total, b.sacks.total, a.sacks.total, b.sacks.total, false], ['Golpes al mariscal', dsum(g.a, 'qb hts'), dsum(g.h, 'qb hts'), dsum(g.a, 'qb hts'), dsum(g.h, 'qb hts'), false],
        ['Tacleadas para pérdida', dsum(g.a, 'tfl'), dsum(g.h, 'tfl'), dsum(g.a, 'tfl'), dsum(g.h, 'tfl'), false], ['Pases defendidos', dsum(g.a, 'passes defended'), dsum(g.h, 'passes defended'), dsum(g.a, 'passes defended'), dsum(g.h, 'passes defended'), false],
        ['Intercepciones', a.interceptions.total, b.interceptions.total, a.interceptions.total, b.interceptions.total, false], ['Castigos', pna[0], pnb[0], pna[1], pnb[1], true, `${pna[1]} yd`, `${pnb[1]} yd`]])}</div>`;
  }

  /* ── Tabla: el proveedor da el lugar dentro de la división; la siembra de la conferencia se arma con el porcentaje ── */
  const pctOf = s => (s.w + s.l + s.t) ? (s.w + s.t / 2) / (s.w + s.l + s.t) : 0;
  function standRows(ids, hi, seeds) {
    const stk = s => { const k = {W:'G', L:'P', T:'E'}[(s || '')[0]]; return k ? `<span class="${k === 'G' ? 'up' : k === 'P' ? 'dn' : ''}">${k}${s.slice(1)}</span>` : '—'; };
    return `<div class="st-t nft"><table><colgroup><col class="c1"><col class="c2"><col class="cn"><col class="cn"><col class="cn"><col class="cpc"><col class="cl"><col class="cr"></colgroup><tr><th>#</th><th>Equipo</th><th>G</th><th>P</th><th>E</th><th>%</th><th>DIF</th><th>Racha</th></tr>${ids.map((t, n) => { const s = N.ST[t], df = s.pf - s.pa;
      return `<tr data-go="nflt:${t}" class="${seeds ? (n < 4 ? 'z1' : n < 7 ? 'z2' : '') : ''} ${seeds && n === 6 ? 'cut' : ''} ${hi.includes(+t) ? 'me' : ''}"><td>${n + 1}</td><td class="tn"><span>${lg(t)}<i>${esc(T(t).s)}</i>${N.LT && N.LT.has(+t) ? '<u class="nflvd" aria-label="En juego"></u>' : ''}</span></td><td>${s.w}</td><td>${s.l}</td><td>${s.t}</td><td>${pctOf(s).toFixed(3).replace(/^0/, '')}</td><td class="${df >= 0 ? 'up' : 'dn'}">${df > 0 ? '+' : ''}${df}</td><td>${stk(s.stk)}</td></tr>`; }).join('')}</table></div>`;
  }
  /* ── El cuadro de la postemporada (pieza común cuadro(), en el cascarón): va en la pestaña Tabla de un partido de playoffs ──
     l: partidos {id, rd (0 comodines … 3 Super Bowl), ts, a, h, as, hs (null si no se ha jugado), fin, attr}; cid: el partido abierto.
     Es a partido único: el número es el marcador y el de abajo juega en casa. Como la NFL reacomoda las llaves en cada ronda,
     cada partido queda a la altura del que le sigue al ganador. */
  const PO_RD = ['Ronda de comodines', 'Ronda divisional', 'Campeonatos de conferencia', 'Super Bowl'];
  function poBracket(l, cid, key, noCh) {          // key y noCh: el perfil de liga de una temporada anterior, que pone su propia tarjeta de campeón
    const rds = [0, 1, 2, 3].filter(r => l.some(g => g.rd === r)); if (!rds.length) return '';
    const cg = l.find(g => g.id === cid), me = g => g.id === cid;
    const cols = rds.map(r => ({t:PO_RD[r], ties:l.filter(g => g.rd === r).sort((x, y) => (T(x.h).conf === 'NFC') - (T(y.h).conf === 'NFC') || x.ts - y.ts).map(g => { const i = iso(g), p = lp(i), pl = g.hs != null;
      return {a:g.a, b:g.h, v:pl ? [g.as, g.hs] : null, w:g.fin ? (g.as > g.hs ? 0 : 1) : null, done:!!g.fin, cur:me(g), legs:[{t:`${r === 3 ? 'Sede neutral' : T(g.h).conf} · ${p.d} ${MES[p.m]}${pl ? '' : ' · ' + hm(i)}`, attr:me(g) ? '' : g.attr || '', cur:me(g)}]}; })}));
    const sb = rds[rds.length - 1] === 3 ? cols[cols.length - 1].ties[0] : null, ch = sb && sb.w != null ? (sb.w ? sb.b : sb.a) : null;
    return cuadro({key:key || 'nfp' + cid, cols, hi:cg ? [cg.a, cg.h] : [], miss:PO_RD.slice(rds[rds.length - 1] + 1), side:id => ({img:lg(id), n:T(id).s, attr:`data-go="nflt:${id}"`}), champ:ch != null && !noCh ? {n:T(ch).n, img:lg(ch)} : null,
      cap:'Desliza hacia los lados. El número es el marcador del partido y el equipo de abajo juega en casa; toca un equipo para ver su perfil o un partido para abrirlo.'});
  }
  const isPost = g => N.R[g.r].st === 'post';
  const postList = () => { const l = N.G.filter(isPost), rs = [...new Set(l.map(g => g.r))].sort((a, b) => a - b);
    return l.map(g => ({id:g.id, rd:rs.indexOf(g.r), ts:g.ts, a:g.a, h:g.h, as:g.hq ? tot(g.aq) : null, hs:g.hq ? tot(g.hq) : null, fin:!!g.hq && !g.lv, attr:openG(g)})); };
  function paneTabla(hi, c, conf, extra, ko) {          // ko: el partido de postemporada abierto (su pestaña Tabla empieza en el cuadro)
    const cur = c.stand || (ko ? 'cuadro' : conf), ids = Object.keys(N.ST).filter(t => N.T[t]), byPct = (a, b) => pctOf(N.ST[b]) - pctOf(N.ST[a]) || (N.ST[b].pf - N.ST[b].pa) - (N.ST[a].pf - N.ST[a].pa);
    let h = (N.LT && N.LT.size ? `<div class="fblt"><span class="fblv">En vivo</span>La tabla ya cuenta el partido en juego con su marcador de ahora: una victoria para el que va ganando y, si van empatados, nada cambia. Se mueve con cada anotación y queda firme al terminar.</div>` : '') + `<div class="tseg">${(ko ? [['cuadro', 'Cuadro']] : []).concat([['AFC', 'AFC'], ['NFC', 'NFC'], ['div', 'Divisiones']]).map(([k, l]) => `<button data-set="stand=${k}" aria-pressed="${cur === k}">${l}</button>`).join('')}</div>`;
    if (cur === 'cuadro') return h + `<div style="height:12px"></div>` + poBracket(postList(), ko.id);
    if (cur === 'div') { const order = [conf, conf === 'AFC' ? 'NFC' : 'AFC'].flatMap(cf => ['Este', 'Norte', 'Sur', 'Oeste'].map(d => [cf, d])).sort((x, y) => hi.some(t => T(t).conf === y[0] && T(t).div === y[1]) - hi.some(t => T(t).conf === x[0] && T(t).div === x[1]));
      h += order.map(([cf, d]) => `<div class="subh">${cf} ${d}</div>${standRows(ids.filter(t => T(t).conf === cf && T(t).div === d).sort((a, b) => N.ST[a].pos - N.ST[b].pos), hi, false)}`).join(''); }
    else { const cf = ids.filter(t => T(t).conf === cur), champs = cf.filter(t => N.ST[t].pos === 1).sort(byPct), rest = cf.filter(t => N.ST[t].pos !== 1).sort(byPct);
      h += standRows([...champs, ...rest], hi, true) + `<div class="lg"><span><i style="background:var(--emerald)"></i>Campeones de división (1–4)</span><span><i style="background:var(--accent)"></i>Comodines (5–7)</span></div>` + (extra ? extra(cur) : ''); }
    return h + `<div class="cap">Temporada ${N.season}. DIF: puntos a favor menos puntos en contra. Si la temporada terminara hoy, los siete primeros de cada conferencia irían a la postemporada.</div>`;
  }

  /* ── Previa ── */
  const teamGames = tid => N.G.filter(g => N.R[g.r].st === 'reg' && (g.h === tid || g.a === tid)).sort((a, b) => a.ts - b.ts);
  const resOf = (g, tid) => { const m = tot(tid === g.h ? g.hq : g.aq), o = tot(tid === g.h ? g.aq : g.hq); return m > o ? 'g' : m < o ? 'p' : 'e'; };
  const formDots = (tid, before) => `<span class="fb">${teamGames(tid).filter(x => x.hq && x.ts < before).slice(-5).map(x => { const r = resOf(x, tid); return `<i class="${r}">${r.toUpperCase()}</i>`; }).join('')}</span>`;
  const restTxt = (tid, g) => { const pv = teamGames(tid).filter(x => x.ts < g.ts).slice(-1)[0]; if (!pv) return '—'; const d = Math.round((g.ts - pv.ts) / 86400); return d >= 12 ? 'Viene de descanso' : d <= 5 ? `<span class="warn">Semana corta · ${d} días</span>` : `${d} días`; };
  const place = tid => { const s = N.ST[tid]; return s ? `${ord(s.pos)} ${T(tid).conf} ${T(tid).div}` : '—'; };
  const rkTag = n => `<small class="rkt ${n <= 10 ? 'hi' : n >= 23 ? 'lo' : ''}">${ord(n)}</small>`;
  const pg = (tid, f) => { const t = N.TS[tid]; return t && t.gp ? (t[f] || 0) / t.gp : 0; }, f1 = x => (Math.round(x * 10) / 10).toFixed(1);
  const gfOn = g => S.ngf.has(g.id) || ((S.fo.has('af' + g.a) || S.fo.has('af' + g.h)) && !S.ngm.has(g.id));
  const findP = (tid, name) => { const n = norm(name).replace(/[^a-z]/g, ''); return Object.values(N.DC[tid] || {}).flat().find(id => norm(P(id).n).replace(/[^a-z]/g, '') === n); };
  function predictions(g) {      // mismo carrusel que fútbol, NBA y F1; solo porcentajes
    const o = N.O[g.id] || {}, v = k => S.votes[`nf${g.id}:${k}`], seed = n => ((g.id * 7 + n * 13) % 17) - 8, clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
    const pR = clamp((o.ph == null ? 50 : o.ph) + seed(1), 18, 82), pO = clamp(50 + seed(2) * 2, 26, 74), pQ = clamp(50 + seed(3) * 2, 25, 75), qa = lineup(g.a, g).qb, qh = lineup(g.h, g).qb;
    const cards = [{q:'w', t:'¿Quién crees que ganará?', o:[['L', T(g.a).a, T(g.a).s, 100 - pR], ['R', T(g.h).a, T(g.h).s, pR]]}];
    if (o.tot) cards.push({q:'t', t:`¿Habrá más de ${o.tot} puntos?`, o:[['o', 'Más', 'puntos', pO], ['u', 'Menos', 'puntos', 100 - pO]]});
    if (qa && qh) cards.push({q:'q', t:'¿Qué mariscal lanzará más yardas?', o:[['a', ini(P(qa).n), last(P(qa).n), pQ], ['b', ini(P(qh).n), last(P(qh).n), 100 - pQ]]});
    const done = cards.filter(c => v(c.q)).length;
    return `<div class="prh"><i></i><b>Predicciones</b><span>· NFL</span><span class="sp1"></span><em>${done}/${cards.length}</em></div><div class="prc">${cards.map(c => `<div class="prd"><h4>${c.t}</h4><div class="pro">${c.o.map(([k, big, sub, pct]) =>
      `<button class="po ${v(c.q) === k ? 'sel' : ''} ${v(c.q) ? 'done' : ''}" data-vote="nf${g.id}:${c.q}:${k}"><b>${esc(big)}</b><span>${esc(sub)}</span>${v(c.q) ? `<em>${pct}%</em>` : ''}</button>`).join('')}</div></div>`).join('')}</div>`;
  }
  function market(g) {            // lectura de los momios: nunca se nombra una casa
    const o = N.O[g.id]; if (!o || o.ph == null) return ''; const A = T(g.a), H = T(g.h), fav = o.sp > 0 ? A : H, m = Math.abs(o.sp || 0), sc = o.tot && o.sp != null ? [Math.round((o.tot + o.sp) / 2), Math.round((o.tot - o.sp) / 2)] : null;
    const qb = tid => { const r = (o.qb || []).find(q => findP(tid, q[0])); return r ? `${Math.round(r[1])} <small>${esc(last(r[0]))}</small>` : '—'; }, hasQb = (o.qb || []).length > 0;
    const td = (l, tid, v) => (l || []).map(([n, p]) => { const pid = findP(tid, n); return `<div class="nfm" style="--c:var(${v})">${pid ? face(pid) : `<span class="nfa jf">${JSIL}</span>`}<span class="tx"><b>${esc(n)}</b><span class="mt"><i style="width:${p}%"></i></span></span><span class="v">${p}%</span></div>`; }).join('');
    return `<div class="blk"><h3>Hacia dónde se inclina</h3><div class="prob"><div class="nums"><div>${100 - o.ph}%<small>${esc(A.s)}</small></div><div>${o.ph}%<small>${esc(H.s)}</small></div></div><div class="trk"><i style="flex:${100 - o.ph}"></i><i style="flex:${o.ph}"></i></div></div>
      <div class="kvs">${o.sp != null ? kv('Ventaja esperada', m ? `${esc(fav.s)} por ${String(m).replace('.', ',')}` : 'Parejo') : ''}${o.tot ? kv('Puntos esperados', `${String(o.tot).replace('.', ',')} <small>la liga promedia ${String(N.AVG).replace('.', ',')}</small>`) : ''}${sc ? kv('Marcador que sugiere', `${A.a} ${sc[0]} – ${sc[1]} ${H.a}`) : ''}</div>
      ${hasQb ? `<div class="vs nfv2"><b>${qb(g.a)}</b><span>Yardas por pase esperadas</span><b>${qb(g.h)}</b></div>` : ''}
      ${(o.tda || []).length + (o.tdh || []).length ? `<h3 class="h3b">Candidatos a anotar</h3>${td(o.tda, g.a, '--away')}${td(o.tdh, g.h, '--home')}` : ''}
      <div class="cap">Lectura de los momios del mercado, sin nombres de casas. Los porcentajes son la probabilidad que el mercado le da a cada cosa.</div></div>`;
  }
  function how(g) {
    const row = (l, a, b) => `<div class="vs"><b>${a}</b><span>${l}</span><b>${b}</b></div>`, s = t => N.ST[t] || {}, ts = t => N.TS[t] || {rk:{}}, tom = t => { const d = (ts(t).tk || 0) - (ts(t).to || 0); return `${d > 0 ? '+' : ''}${d} ${rkTag(ts(t).rk.tom)}`; }, p3 = t => ts(t).a3 ? pct(ts(t).m3, ts(t).a3) + '%' : '—', rz = t => ts(t).ar ? pct(ts(t).mr, ts(t).ar) + '%' : '—';
    return `<div class="blk"><h3>Cómo llegan</h3><div class="sides"><span>${lg(g.a)}${esc(T(g.a).s)}</span><span>${esc(T(g.h).s)}${lg(g.h)}</span></div>
      ${row('Récord', rec(g.a), rec(g.h))}${row('Lugar en su división', place(g.a), place(g.h))}${row('Últimos 5', formDots(g.a, g.ts), formDots(g.h, g.ts))}${row('De visitante / En casa', s(g.a).road || '—', s(g.h).home || '—')}
      ${row('Descanso', restTxt(g.a, g), restTxt(g.h, g))}${row('Diferencia de balones', tom(g.a), tom(g.h))}${row('3.ª oportunidad', p3(g.a), p3(g.h))}${row('Zona roja', rz(g.a), rz(g.h))}
      <div class="cap">El número pequeño es el lugar entre los 32 equipos.</div></div>`;
  }
  function matchup(g) {           // la ofensiva de uno contra la defensiva del otro, con su lugar en la liga
    const blk = (off, def) => { const o = N.TS[off], d = N.TS[def]; if (!o || !d) return '';
      const row = (l, fo, fd) => `<div class="vs"><b>${f1(pg(off, fo))} ${rkTag(o.rk[fo])}</b><span>${l}</span><b>${rkTag(d.rk[fd])} ${f1(pg(def, fd))}</b></div>`;
      return `<div class="nfmu"><div class="sides"><span>${lg(off)}Ofensiva de ${esc(T(off).s)}</span><span>Defensiva de ${esc(T(def).s)}${lg(def)}</span></div>${row('Puntos por partido', 'pf', 'pa')}${row('Yardas por pase', 'pas', 'pasA')}${row('Yardas por tierra', 'rus', 'rusA')}</div>`; };
    return `<div class="blk"><h3>Ataque contra defensa</h3>${blk(g.a, g.h)}${blk(g.h, g.a)}<div class="cap">A la izquierda, lo que produce la ofensiva por partido; a la derecha, lo que permite la defensiva rival. En verde, entre los 10 mejores de la liga; en rojo, entre los 10 peores.</div></div>`;
  }
  function absences(g) {          // del reporte de lesiones, los que más pesan por lo que han jugado esta temporada
    const w = pid => { const ss = P(pid).ss || {}; return (ss.pa || 0) * .5 + (ss.rn || 0) + (ss.ct || 0) + (ss.tk || 0) + (ss.gp || 0); };
    const side = tid => { const i = injOf(tid, g), l = [...i.out, ...i.q, ...i.il].filter(x => w(x.pid) > 0).sort((a, b) => w(b.pid) - w(a.pid)).slice(0, 3);
      return `<div class="nfgh">${lg(tid)}${esc(T(tid).s)}</div>` + (l.length ? l.map(x => `<button class="nfr out" data-sheet="nfp:${x.pid}-${g.id}">${face(x.pid)}<span class="tx"><b>${esc(P(x.pid).n)}</b><small>${esc(subOf(x.pid) || '—')}</small></span><span class="rsn ${x.kind === 'q' ? 'dbt' : ''}">${esc(x.label === 'Lista de lesionados' ? 'Lesionado' : x.label)}${x.why ? ' · ' + esc(x.why) : ''}</span></button>`).join('') : '<div class="nfe0" style="padding:8px 14px">Sin bajas entre los que han jugado esta temporada.</div>'); };
    return `<div class="pc"><div class="pch up"><b>Bajas y dudas</b><button class="go" data-set="tab=alin">Reporte completo ›</button></div>${side(g.a)}${side(g.h)}</div>`;
  }
  const h2row = x => { const hw = x[4] > x[3], [y, m, d] = x[0].split('-').map(Number); return `<div class="h2"><div class="dd">${d} ${MES[m - 1]} ${y}</div><div class="mm"><div class="ln ${hw ? '' : 'w'}">${lg(x[1])}${esc(T(x[1]).s)}<b>${x[3]}</b></div><div class="ln ${hw ? 'w' : ''}">${lg(x[2])}${esc(T(x[2]).s)}<b>${x[4]}</b></div></div></div>`; };
  function meetings(g) {          // enfrentamientos anteriores: historial del proveedor más los de esta temporada
    const iso10 = x => iso(x).slice(0, 10), season = N.G.filter(x => x.hq && x.id !== g.id && N.R[x.r].st !== 'pre' && x.ts < g.ts && ((x.h === g.h && x.a === g.a) || (x.h === g.a && x.a === g.h))).map(x => [iso10(x), x.a, x.h, tot(x.aq), tot(x.hq)]);
    const all = [...(N.H[g.id] || []).filter(x => x[0] < iso(g).slice(0, 10))]; for (const x of season) if (!all.some(y => Math.abs(Date.parse(y[0]) - Date.parse(x[0])) < 2 * 864e5)) all.push(x);
    return all.sort((a, b) => a[0] < b[0] ? 1 : -1);
  }
  /* «Su camino en la tabla»: el lugar de los dos en su conferencia al cierre de cada semana jugada (pieza común camino()).
     Mismo orden que la pestaña Tabla: primero los cuatro líderes de división y después el resto. Los empates de las semanas
     pasadas se deshacen con la marca en la división, en la conferencia y la diferencia de puntos (el proveedor solo da la
     tabla de hoy); la última semana usa el orden de la Tabla para que el lugar sea el mismo en toda la pantalla. */
  function tablePath(g) {
    const reg = N.G.filter(x => N.R[x.r].st === 'reg'), wks = [...new Set(reg.map(x => x.r))].sort((a, b) => a - b).filter(w => w < g.r && reg.filter(x => x.r === w).every(x => x.hq && !x.lv));
    const ids = Object.keys(N.T).map(Number), rc = {}, pos = {[g.a]:[], [g.h]:[]}, Z = () => ({w:0, l:0, t:0}); for (const t of ids) rc[t] = {...Z(), pf:0, pa:0, d:Z(), c:Z()};
    const by = (a, b) => pctOf(rc[b]) - pctOf(rc[a]) || pctOf(rc[b].d) - pctOf(rc[a].d) || pctOf(rc[b].c) - pctOf(rc[a].c) || (rc[b].pf - rc[b].pa) - (rc[a].pf - rc[a].pa);
    const now = (a, b) => pctOf(N.ST[b]) - pctOf(N.ST[a]) || (N.ST[b].pf - N.ST[b].pa) - (N.ST[a].pf - N.ST[a].pa);
    wks.forEach((w, n) => {
      for (const x of reg) if (x.r === w) { const hp = tot(x.hq), ap = tot(x.aq), H = rc[x.h], A = rc[x.a]; if (!H || !A) continue;
        const add = (R, k) => { R[k]++; }, same = T(x.h).conf === T(x.a).conf, dv = same && T(x.h).div === T(x.a).div, rs = hp > ap ? ['w', 'l'] : ap > hp ? ['l', 'w'] : ['t', 't'];
        H.pf += hp; H.pa += ap; A.pf += ap; A.pa += hp; add(H, rs[0]); add(A, rs[1]); if (same) { add(H.c, rs[0]); add(A.c, rs[1]); } if (dv) { add(H.d, rs[0]); add(A.d, rs[1]); } }
      const hoy = n === wks.length - 1 && ids.every(t => N.ST[t] && N.ST[t].w === rc[t].w && N.ST[t].l === rc[t].l && N.ST[t].t === rc[t].t);          // la tabla de hoy es justo la de esta semana
      for (const t of [g.a, g.h]) { const cf = ids.filter(k => T(k).conf === T(t).conf).sort(hoy ? now : by), lead = new Set(hoy ? cf.filter(k => N.ST[k].pos === 1) : ['Este', 'Norte', 'Sur', 'Oeste'].map(d => cf.find(k => T(k).div === d)));
        pos[t].push([...cf.filter(k => lead.has(k)), ...cf.filter(k => !lead.has(k))].indexOf(t) + 1); }
    });
    const cs = cols(g), tm = (t, i) => ({a:T(t).a, name:T(t).s, logo:lg(t), c:`color-mix(in srgb, ${cs[i]} 86%, var(--t1))`, pos:pos[t], sub:T(t).conf});
    return camino({key:'nf' + g.id, unit:'Semana', pre:'S', rounds:wks.map(w => +N.R[w].lab.replace(/\D/g, '')), n:16, marks:[1, 7, 16], teams:[tm(g.a, 0), tm(g.h, 1)], cap:'Lugar en su conferencia al cierre de cada semana. Los siete primeros van a la postemporada.'});
  }
  function panePrevia(g) {
    const hh = meetings(g), i = iso(g), p = lp(i);
    return `${predictions(g)}${market(g)}${how(g)}${tablePath(g)}${matchup(g)}${absences(g)}
      ${hh.length ? `<div class="blk"><h3>Últimos enfrentamientos</h3>${hh.slice(0, 3).map(h2row).join('')}<button class="more" data-set="tab=h2h" style="display:block;width:100%;text-align:center;margin-top:8px;padding-bottom:0">Ver historial ›</button></div>` : ''}
      <div class="blk"><h3>Información</h3>${kv('Estadio', esc(g.venue || '—'))}${kv('Ciudad', esc(tl(g.city || '—')))}${kv('Inicio', `${DOWL[p.w]} ${p.d} ${MES[p.m]} ${p.y} · ${hm(i)}`)}${kv('Competencia', `NFL · ${N.R[g.r].lab}`)}</div>
      <button class="cta ${gfOn(g) ? 'on' : ''}" data-nf="gf:${g.id}">${gfOn(g) ? '✓ Sigues este partido' : '🔔 Seguir solo este partido'}</button>`;
  }
  function paneH2H(g) {
    const hh = meetings(g), wins = t => hh.filter(x => (x[4] > x[3] ? x[2] : x[3] > x[4] ? x[1] : 0) === t).length;
    const lastOf = tid => teamGames(tid).filter(x => x.hq && x.ts <= g.ts && x.id !== g.id).slice(-5).reverse().map(x => { const home = x.h === tid, opp = home ? x.a : x.h, r = resOf(x, tid), dp = lp(iso(x)), det = !!N.X[x.id];
      return `<${det ? `button data-go="nflg:${x.id}"` : 'div'} class="grow"><span class="dd">${dp.d} ${MES[dp.m]}</span><span class="mm"><span class="ln me">${lg(opp)}${home ? 'vs' : 'en'} ${esc(T(opp).s)}</span></span><span class="scs"><b>${tot(home ? x.hq : x.aq)}–${tot(home ? x.aq : x.hq)}</b></span><span class="res ${r}">${r.toUpperCase()}</span>${det ? '<span class="chv">›</span>' : ''}</${det ? 'button' : 'div'}>`; }).join('');
    let h = hh.length ? `<div class="blk"><h3>Entre ellos · últimos ${hh.length}</h3><div class="series"><div class="s">${lg(g.a)}${esc(T(g.a).s)}</div><span class="n">${wins(g.a)} – ${wins(g.h)}</span><div class="s">${lg(g.h)}${esc(T(g.h).s)}</div></div></div><div class="blk"><h3>Enfrentamientos</h3>${hh.map(h2row).join('')}</div>`
      : `<div class="note"><b>Sin enfrentamientos recientes.</b> No hay partidos anteriores registrados entre estos equipos.</div>`;
    for (const t of [g.a, g.h]) h += `<div class="pc"><div class="pch up"><b>${lg(t)} Últimos 5 de ${esc(T(t).s)}</b><span>${rec(t)}</span></div>${lastOf(t)}</div>`;
    return h + `<div class="cap">Solo temporada regular y postemporada; la pretemporada no cuenta.</div>`;
  }

  /* ── Pantalla del partido ── */
  function game(c) {
    const g = byId(c.id), fin = isFin(g), lv = !!g.lv, v = view(g), tabs = fin || lv ? [['resumen', lv ? 'En vivo' : 'Resumen'], ['alin', 'Alineaciones'], ['stats', 'Estadísticas'], ['tabla', 'Tabla'], ['h2h', 'Historial']] : [['resumen', 'Previa'], ['alin', 'Alineaciones'], ['tabla', 'Tabla'], ['h2h', 'Historial']];
    if (!tabs.some(t => t[0] === c.tab)) c.tab = 'resumen';
    const i = iso(g), p = lp(i), fol = (k, cls) => `<button class="fol ${cls} ${S.fo.has('af' + k) ? 'on' : ''}" data-nf="fol:${k}" aria-label="Seguir a ${esc(T(k).s)}">${S.fo.has('af' + k) ? '✓' : '+'}</button>`;
    const pane = {resumen:() => lv ? paneVivo(g) : fin ? paneResumen(g) : panePrevia(g), alin:() => paneAlin(v, c), stats:() => paneStats(v), tabla:() => paneTabla([g.a, g.h], c, T(g.h).conf, null, isPost(g) ? g : null), h2h:() => paneH2H(g)}[c.tab]();
    const prof = k => `data-go="nflt:${k}"`, ttl = `<button class="ttl" data-go="nfll">${LGI}<span>NFL · ${N.R[g.r].lab}</span></button>`;
    const gt = `<div class="gtabs" role="tablist">${tabs.map(([k, l]) => `<button class="gt" role="tab" data-set="tab=${k}" aria-selected="${c.tab === k}">${l}</button>`).join('')}</div><div class="pane">${pane}</div>`;
    const est = S.estm[g.id], btns = `<button class="ib sm ${gfOn(g) ? 'on' : ''}" data-nf="gf:${g.id}" aria-label="Seguir este partido">${bellIc}</button><button class="ib sm ${est ? 'on' : ''}" data-sheet="nfe:${g.id}" aria-label="Modo Estadio">🏟️</button><button class="ib sm" data-toast="Se comparte el partido como imagen.">${shareIc}</button>`, estp = est ? `<div class="estp">Modo Estadio · avisos ${est} min después</div>` : '';
    if (!fin && !lv) {
      const today = dkey(g.ts * 1000) === dkey(nowMs()), when = `${hm(i)} · ${DOWL[p.w]} ${p.d} ${MES[p.m]}`, side = (k, l) => `<button class="side" ${prof(k)}>${lg(k)}<b>${esc(T(k).s)}</b><small>${l}<br>${rec(k)}</small></button>`;
      return `<div class="view" style="${pair(g)}"><div class="top">${backBtn}<div class="tt">${ttl}<div class="mini">${lg(g.a)}<span class="ms"><b>${hm(i)}</b><small>${today ? 'Hoy' : `${DOWL[p.w]} ${p.d} ${MES[p.m]}`}</small></span>${lg(g.h)}</div></div>
          ${btns}</div>
        <div class="scroll">${laRow('af' + g.id, S.fo.has('af' + g.a) || S.fo.has('af' + g.h), 0, estp, `<div class="whenp"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>${when}</div>`)}
          <div class="hero pre nfh">${fol(g.a, '')}${side(g.a, 'Visitante')}<div class="mid"><div class="vsx">VS</div><div class="cd" data-cd="${g.ts * 1000}">${cdText(g.ts * 1000 - nowMs())}</div></div>${side(g.h, 'Local')}${fol(g.h, '')}</div>${gt}</div></div>`;
    }
    const as = tot(v.aq), hs = tot(v.hq), lw = fin && as > hs, rw = fin && hs > as, cols4 = Math.max(4, v.hq.length), fx = lv ? fxOf(g, as, hs) : null;
    const row = (tid, q, oq, win) => `<tr class="${win || lv ? '' : 'lose'}"><td class="tn">${lg(tid)}${T(tid).a}</td>${Array.from({length:cols4}, (_, k) => q[k] == null ? '<td></td>' : `<td class="${q[k] > oq[k] ? 'hi' : ''} ${lv && k === g.lv.q ? 'now' : ''}">${q[k]}</td>`).join('')}<td class="tot">${tot(q)}</td></tr>`;
    const ls = `<div class="ls"><table><tr><th class="tn"></th>${Array.from({length:cols4}, (_, k) => `<th>${k < 4 ? k + 1 : 'TE'}</th>`).join('')}<th>T</th></tr>${row(g.a, v.aq, v.hq, lw)}${row(g.h, v.hq, v.aq, rw)}</table></div>`;
    const sidew = (k, l) => `<div class="sidew"><button class="side" ${prof(k)}>${lg(k)}<b>${esc(T(k).n)}</b><small>${l}${rec(k) ? ' · ' + rec(k) : ''}</small></button>${fol(k, 'bdg')}</div>`;
    return `<div class="view" style="${pair(g)}"><div class="top">${backBtn}<div class="tt">${ttl}<div class="mini">${lg(g.a)}<span class="ms"><b>${as} – ${hs}</b><small class="${lv ? 'lv' : ''}">${lv ? ckTxt(g) : 'Final'}</small></span>${lg(g.h)}</div></div>${lv ? btns : `<button class="ib sm" data-toast="Se comparte el resultado como imagen.">${shareIc}</button>`}</div>
      <div class="scroll">${lv ? laRow('af' + g.id, S.fo.has('af' + g.a) || S.fo.has('af' + g.h), 1, estp) : ''}<div class="hero">${sidew(g.a, 'Visitante')}<div class="mid"><div class="big">${lv ? fxNum(g, fx, 0, as, 1) : `<span class="${lw ? '' : 'lo'}">${as}</span>`}<span class="d">–</span>${lv ? fxNum(g, fx, 1, hs, 1) : `<span class="${rw ? '' : 'lo'}">${hs}</span>`}</div><div class="st ${lv ? 'lv' : ''}">${lv ? `EN VIVO · ${ckTxt(g)}` : `Final${g.hq.length > 4 ? ' · TE' : ''} · ${p.d} ${MES[p.m]}`}</div></div>${sidew(g.h, 'Local')}</div>${ls}${gt}</div></div>`;
  }
  /* Hojas: ficha del jugador (lo que da el proveedor de la persona, su temporada y lo que hizo en el partido) y Modo Estadio */
  function seasonLines(pid) {
    const ss = P(pid).ss; if (!ss) return []; const o = [];
    if (ss.pa) o.push(['Pase', `${ss.pc || 0} de ${ss.pa} · ${(ss.py || 0).toLocaleString('es-MX')} yd · ${ss.ptd || 0} TD · ${ss.pin || 0} INT`]);
    if (ss.rn) o.push(['Carrera', `${pl(ss.rn, 'acarreo', 'acarreos')} · ${ss.ry || 0} yd · ${ss.rtd || 0} TD`]);
    if (ss.ct) o.push(['Recepción', `${pl(ss.cr || 0, 'recepción', 'recepciones')} de ${ss.ct} · ${ss.cy || 0} yd · ${ss.ctd || 0} TD`]);
    if (ss.tk || ss.sk || ss.it) o.push(['Defensa', [pl(ss.tk || 0, 'tacleada', 'tacleadas'), ss.sk && pl(ss.sk, 'captura', 'capturas'), ss.it && pl(ss.it, 'intercepción', 'intercepciones'), ss.pd && pl(ss.pd, 'pase defendido', 'pases defendidos')].filter(Boolean).join(' · ')]);
    if (ss.fga || ss.xpa) o.push(['Patadas', `Goles de campo ${ss.fgm || 0}/${ss.fga || 0} · Puntos extra ${ss.xpm || 0}/${ss.xpa || 0}`]);
    if (ss.pn) o.push(['Despejes', `${pl(ss.pn, 'despeje', 'despejes')} · ${(ss.pyd / ss.pn).toFixed(1)} yd de promedio`]);
    return o;
  }
  function sheet(kind, arg) {
    if (kind === 'nfel') return {title:'🏟️ Modo Estadio', body:estList()};
    if (kind === 'nfe') { const g = byId(+arg), i = iso(g);
      return {title:'🏟️ Modo Estadio', body:`<div class="estm"><div class="estt">${lg(g.a)}<b>${esc(T(g.a).s)} en ${esc(T(g.h).s)}</b>${lg(g.h)}</div><small>NFL · ${dwl(i)} ${dm(i)} · ${hm(i)}</small>
        <div class="estw">${[[3, 'Cable o antena', '3 minutos'], [5, 'Streaming', '5 minutos']].map(([m, l, d]) => `<button class="esto" data-estm="${g.id}:${m}" aria-pressed="${S.estm[g.id] === m}"><b>${l}</b><span>${d}</span></button>`).join('')}</div></div>
        <div class="cap">Retrasa los avisos de este partido para que no te cuenten una jugada antes de verla. Se apaga solo al terminar.</div>`}; }
    const [pid, gid] = arg.split('-').map(Number), g = view(byId(gid)), p = P(pid), tid = teamOf(g, pid), fin = isFin(g), ls = tid && fin ? lines(g, tid, pid) : [], qb = tid && fin && statOf(g, tid, 'Passing', pid), sl = seasonLines(pid);
    const tiles = [[p.age, 'años'], [p.h ? (p.h / 100).toFixed(2).replace('.', ',') + ' m' : null, 'estatura'], [p.w ? p.w + ' kg' : null, 'peso'], [p.exp === null && p.g ? 'Novato' : p.exp != null ? p.exp : null, p.exp === null ? 'primer año' : p.exp === 1 ? 'año en la liga' : 'años en la liga']].filter(t => t[0] != null);
    const body = `<div class="nfph">${face(pid, 'xl')}<span class="tx"><b>${esc(p.n)}</b><small>${tid ? lg(tid) + esc(T(tid).n) : ''}</small><small>${esc(subOf(pid))}</small></span></div>
      ${tiles.length ? `<div class="tiles c4">${tiles.map(([v, l]) => `<div class="tile"><b>${v}</b><span>${l}</span></div>`).join('')}</div>` : ''}
      ${p.col ? `<div class="kv" style="margin-top:10px"><span>Universidad</span><b>${esc(p.col)}</b></div>` : ''}
      ${fin ? `<div class="k2">En este partido${g.lv ? '<span class="fblv">En vivo</span>' : ''}</div>${ls.length ? ls.map(l => kv(l[0], esc(l[1]))).join('') + (qb ? kv('Rating de pasador', rating(qb)) : '') : `<div class="cap">${g.lv ? 'Aún sin estadísticas en este partido.' : 'No jugó.'}</div>`}` : ''}
      ${sl.length ? `<div class="k2">Temporada ${N.season} · ${pl((p.ss || {}).gp || 0, 'partido', 'partidos')}</div>${sl.map(l => kv(l[0], esc(l[1]))).join('')}` : ''}
      <button class="more" data-go="nflp:${pid}" style="display:block;width:100%;text-align:center;margin-top:10px;padding-bottom:0">Ver perfil ›</button>`;
    return {title:'Jugador', body};
  }
  /* ── Perfiles de equipo, jugador y liga: misma estructura que fútbol y NBA (encabezado, seguir, cifras, pestañas) ── */
  const TIDS = () => Object.keys(N.ST).map(Number).filter(t => N.T[t]);
  const byPct = (a, b) => pctOf(N.ST[b]) - pctOf(N.ST[a]) || (N.ST[b].pf - N.ST[b].pa) - (N.ST[a].pf - N.ST[a].pa);
  const seeds = conf => { const cf = TIDS().filter(t => T(t).conf === conf); return [...cf.filter(t => N.ST[t].pos === 1).sort(byPct), ...cf.filter(t => N.ST[t].pos !== 1).sort(byPct)]; };
  const gamesBack = (a, b) => ((N.ST[b].w - N.ST[a].w) + (N.ST[a].l - N.ST[b].l)) / 2, gbTxt = x => x <= 0 ? 'Empatado con' : x === .5 ? 'A medio juego de' : x === 1 ? 'A 1 juego de' : `A ${x} juegos de`;
  function raceLine(tid) {        // dónde estaría hoy: campeón de división, comodín o cuánto le falta
    const cf = T(tid).conf, sd = seeds(cf), n = sd.indexOf(+tid) + 1;
    if (n <= 4) return ['in', `${ord(n)} sembrado`, `Hoy sería campeón de división`];
    if (n <= 7) return ['pi', `${ord(n)} sembrado`, `Hoy entraría como comodín`];
    return ['out', `${ord(n)} de la ${cf}`, `${gbTxt(gamesBack(tid, sd[6]))} el último comodín`];
  }
  const folBtn = (key, lab) => `<button class="follow ${S.fo.has(key) ? 'on' : ''}" data-nf="fo:${key}">${S.fo.has(key) ? '✓ Siguiendo' : lab || '+ Seguir'}</button>`;
  const topP = (icon, title) => `<div class="top">${backBtn}<div class="tt"><span class="ttl"></span><div class="mini">${icon}<span class="ms"><b>${esc(title)}</b></span></div></div><span class="ib"></span></div>`;
  const openG = g => N.X[g.id] || !g.hq ? `data-go="nflg:${g.id}"` : 'data-toast="En el prototipo, el detalle está cargado para los partidos de la semana 12."';
  function matchCard(g) {
    const fin = !!g.hq, i = iso(g), p = lp(i);
    return `<button class="pc mcard" ${openG(g)}><div class="mtop"><span class="chip">${SPI.nfl} ${N.R[g.r].lab}</span><span>${DOWL[p.w]} ${p.d} ${MES[p.m]}${fin ? '' : ' · ' + hm(i)}</span></div>
      <div class="mrow2"><div class="mt">${lg(g.a)}<b>${esc(T(g.a).s)}</b></div><div class="msc">${fin ? `${tot(g.aq)}<i>–</i>${tot(g.hq)}` : '<em>VS</em>'}</div><div class="mt">${lg(g.h)}<b>${esc(T(g.h).s)}</b></div></div></button>`;
  }
  function gameRow(g, tid) {
    const fin = !!g.hq, home = g.h === tid, opp = home ? g.a : g.h, i = iso(g), p = lp(i), r = fin ? resOf(g, tid) : '';
    return `<button class="grow" ${openG(g)}><span class="dd">${N.R[g.r].lab.replace('Semana', 'Sem')}<small>${p.d} ${MES[p.m]}</small></span><span class="mm"><span class="ln me">${lg(opp)}${home ? 'vs' : 'en'} ${esc(T(opp).s)}</span></span><span class="scs">${fin ? `<b>${tot(home ? g.hq : g.aq)}–${tot(home ? g.aq : g.hq)}</b>` : `<b class="hr">${hm(i)}</b>`}</span>${fin ? `<span class="res ${r}">${r.toUpperCase()}</span>` : '<span class="res n"></span>'}<span class="chv">${N.X[g.id] || !fin ? '›' : ''}</span></button>`;
  }
  const ssRating = ss => ss && ss.pa ? rating({'comp att':`${ss.pc || 0}/${ss.pa}`, yards:ss.py || 0, 'passing touch downs':ss.ptd || 0, interceptions:ss.pin || 0}) : 0;
  const LEAD = [['py', 'Yardas por pase', 'YDS', ss => ss.py || 0], ['ptd', 'Pases de anotación', 'TD', ss => ss.ptd || 0], ['ry', 'Yardas por tierra', 'YDS', ss => ss.ry || 0], ['cy', 'Yardas por recepción', 'YDS', ss => ss.cy || 0],
    ['td', 'Anotaciones', 'TD', ss => (ss.rtd || 0) + (ss.ctd || 0)], ['tk', 'Tacleadas', 'TAC', ss => ss.tk || 0], ['sk', 'Capturas', 'CAP', ss => ss.sk || 0], ['it', 'Intercepciones', 'INT', ss => ss.it || 0]];
  const RKC = {};                 // lugares en la liga, calculados una vez por cifra
  const ranking = (key, fn, ok) => RKC[key] || (RKC[key] = Object.keys(N.P).filter(id => N.P[id].ss && (!ok || ok(N.P[id].ss))).map(id => [+id, fn(N.P[id].ss)]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]));
  const rkm = (l, v, n) => `<div class="rkm"><div class="h"><span>${l}</span><b>${v}</b>${rkTag(n)}</div><div class="t"><i class="${n <= 10 ? 'hi' : n >= 23 ? 'lo' : ''}" style="width:${(33 - n) / 32 * 100}%"></i></div></div>`;
  function team(c) {
    const tid = c.id, t = T(tid), st = N.ST[tid] || {}, ts = N.TS[tid] || {rk:{}}, gs = teamGames(tid), fin = gs.filter(g => g.hq), up = gs.filter(g => !g.hq), tabs = [['resumen', 'Resumen'], ['partidos', 'Partidos'], ['plantilla', 'Plantilla'], ['tabla', 'Tabla']];
    if (!tabs.some(x => x[0] === c.tab)) c.tab = 'resumen';
    const rl = raceLine(tid), byeR = N.R.map((r, i) => i).filter(i => N.R[i].st === 'reg' && gs.length && i > gs[0].r && i < gs[gs.length - 1].r && !gs.some(g => g.r === i)), dots = n => `<span class="fb">${fin.slice(-n).map(x => { const r = resOf(x, tid); return `<i class="${r}">${r.toUpperCase()}</i>`; }).join('')}</span>`;
    let pane = '';
    if (c.tab === 'resumen') {
      const div = TIDS().filter(x => T(x).conf === t.conf && T(x).div === t.div).sort((a, b) => N.ST[a].pos - N.ST[b].pos), mine = Object.keys(N.P).filter(id => N.P[id].t === tid && N.P[id].ss).map(Number);
      const lead = LEAD.filter(l => l[0] !== 'ptd' && l[0] !== 'td').map(([k, lab,, fn]) => { const pid = mine.slice().sort((a, b) => fn(P(b).ss) - fn(P(a).ss))[0]; return pid && fn(P(pid).ss) > 0 ? `<button class="lrow" data-go="nflp:${pid}">${face(pid)}<span class="tx"><b>${esc(P(pid).n)}</b><small>${lab}</small></span><span class="val">${fn(P(pid).ss).toLocaleString('es-MX')}</span></button>` : ''; }).join('');
      const q = [0, 1, 2, 3].map(k => [fin.reduce((a, g) => a + ((g.h === tid ? g.hq : g.aq)[k] || 0), 0), fin.reduce((a, g) => a + ((g.h === tid ? g.aq : g.hq)[k] || 0), 0)]), n = fin.length || 1, d = q.map(x => (x[0] - x[1]) / n), hi = Math.max(...d), lo = Math.min(...d);
      const tom = (ts.tk || 0) - (ts.to || 0), pc3 = ts.a3 ? pct(ts.m3, ts.a3) + '%' : '—', prz = ts.ar ? pct(ts.mr, ts.ar) + '%' : '—';
      pane = `${fin.length ? `<div class="slabel">Último partido</div>${matchCard(fin[fin.length - 1])}` : ''}${up.length ? `<div class="slabel">Próximo partido</div>${matchCard(up[0])}` : ''}
        <div class="pc"><div class="pch"><b>Forma reciente</b><span>${fin.length ? `últimos ${Math.min(10, fin.length)}` : ''}</span></div><div class="pcb">${dots(10)}</div></div>
        <button class="pc" data-set="tab=tabla"><div class="pch"><b>En la tabla</b><em>${ord(st.pos)} ${t.conf} ${t.div}</em></div><table class="mini"><tr><th>#</th><th>Equipo</th><th>G</th><th>P</th><th>E</th><th>%</th></tr>${div.map(x => { const z = N.ST[x]; return `<tr class="${x === tid ? 'me' : ''}"><td>${z.pos}</td><td class="tn"><span>${lg(x)}${esc(T(x).s)}</span></td><td>${z.w}</td><td>${z.l}</td><td>${z.t}</td><td>${pctOf(z).toFixed(3).replace(/^0/, '')}</td></tr>`; }).join('')}</table>
          <div class="race"><span class="rt ${rl[0]}">${rl[1]}</span>${rl[2]}</div><div class="more">Ver tabla completa ›</div></button>
        <div class="pc"><div class="pch"><b>Líderes del equipo</b><span>temporada</span></div>${lead}</div>
        <div class="pc"><div class="pch"><b>Ofensiva</b><span>por partido · lugar en la NFL</span></div><div class="pcb">${rkm('Puntos', f1(pg(tid, 'pf')), ts.rk.pf)}${rkm('Yardas totales', f1(pg(tid, 'yds')), ts.rk.yds)}${rkm('Yardas por pase', f1(pg(tid, 'pas')), ts.rk.pas)}${rkm('Yardas por tierra', f1(pg(tid, 'rus')), ts.rk.rus)}${rkm('3.ª oportunidad', pc3, ts.rk.p3)}${rkm('Zona roja', prz, ts.rk.rz)}</div></div>
        <div class="pc"><div class="pch"><b>Defensiva</b><span>lo que permite · lugar en la NFL</span></div><div class="pcb">${rkm('Puntos', f1(pg(tid, 'pa')), ts.rk.pa)}${rkm('Yardas totales', f1(pg(tid, 'ydsA')), ts.rk.ydsA)}${rkm('Yardas por pase', f1(pg(tid, 'pasA')), ts.rk.pasA)}${rkm('Yardas por tierra', f1(pg(tid, 'rusA')), ts.rk.rusA)}${rkm('Capturas', ts.sk || 0, ts.rk.sk)}${rkm('Diferencia de balones', (tom > 0 ? '+' : '') + tom, ts.rk.tom)}</div>
          <div class="cap" style="padding:0 14px 12px;margin:0">La barra llena es el 1.º de 32. En defensa, menos puntos y yardas es mejor.</div></div>
        <div class="pc"><div class="pch"><b>Puntos por cuarto</b><span>promedio</span></div><div class="pcb"><table class="qt"><tr><th></th><th>1C</th><th>2C</th><th>3C</th><th>4C</th></tr><tr><td>A favor</td>${q.map(x => `<td>${f1(x[0] / n)}</td>`).join('')}</tr><tr><td>En contra</td>${q.map(x => `<td>${f1(x[1] / n)}</td>`).join('')}</tr><tr class="df"><td>Diferencia</td>${d.map(v => `<td class="${v === hi ? 'up' : v === lo ? 'dn' : ''}">${v > 0 ? '+' : ''}${f1(v)}</td>`).join('')}</tr></table></div></div>
        <div class="pc"><div class="pch"><b>Información</b></div><div class="pcb">${kv('Conferencia', t.conf === 'AFC' ? 'Americana (AFC)' : 'Nacional (NFC)')}${kv('División', `${t.conf} ${t.div}`)}${t.venue ? kv('Estadio', esc(t.venue)) : ''}${t.city ? kv('Ciudad', esc(tl(t.city))) : ''}${kv('En casa', st.home || '—')}${kv('De visitante', st.road || '—')}${kv('En su división', st.div || '—')}${kv('En su conferencia', st.conf || '—')}${byeR.length ? kv('Descanso', N.R[byeR[0]].lab) : ''}</div></div>`;
    } else if (c.tab === 'partidos') {
      const bye = byeR.length ? `<div class="grow bye"><span class="dd">${N.R[byeR[0]].lab.replace('Semana', 'Sem')}</span><span class="mm"><span class="ln">Semana de descanso</span></span></div>` : '', byeUp = byeR.length && up.length && byeR[0] > (fin.length ? fin[fin.length - 1].r : -1);
      pane = `<div class="pc"><div class="pch up"><b>Por jugar</b><span>${pl(up.length, 'partido', 'partidos')}</span></div>${up.map(g => (byeUp && byeR[0] === g.r - 1 && !up.some(x => x.r === byeR[0]) ? bye : '') + gameRow(g, tid)).join('') || '<div class="pcb">Sin partidos por jugar en la temporada regular.</div>'}</div>
        <div class="pc"><div class="pch up"><b>Jugados</b><span>${rec(tid)}</span></div>${fin.slice().reverse().map(g => gameRow(g, tid) + (!byeUp && byeR[0] === g.r - 1 ? bye : '')).join('')}</div>`;
    } else if (c.tab === 'plantilla') {
      const mode = c.pl || 'org', g = up[0] || fin[fin.length - 1], all = Object.keys(N.P).filter(id => N.P[id].t === tid && N.P[id].g).map(Number);
      const GN = [['Offense', 'Ofensiva'], ['Defense', 'Defensiva'], ['Special Teams', 'Equipos especiales'], ['Injured Reserve Or O', 'Lista de lesionados'], ['Practice Squad', 'Equipo de práctica']];
      const full = GN.map(([k, lab]) => { const l = all.filter(id => P(id).g === k).sort((a, b) => (P(a).pos || '').localeCompare(P(b).pos || '') || (P(a).num || 99) - (P(b).num || 99));
        return l.length ? `<div class="pc"><div class="pch pos"><i></i><b>${lab}</b><span>${l.length}</span><span class="hc">EDAD</span><span class="hc">EXP</span><span class="hc">#</span></div>${l.map(id => { const p = P(id); return `<button class="prow" data-go="nflp:${id}">${face(id)}<span class="tx"><b>${esc(p.n)}</b><small>${esc(POS[p.pos] || p.pos || '')}</small></span><span class="c">${p.age || '—'}</span><span class="c">${p.exp === null ? 'N' : p.exp == null ? '—' : p.exp}</span><span class="c s">${p.num == null ? '—' : p.num}</span></button>`; }).join('')}</div>` : ''; }).join('');
      pane = `<div class="tseg">${[['org', 'Organigrama'], ['all', 'Plantel completo']].map(([k, l]) => `<button data-set="pl=${k}" aria-pressed="${mode === k}">${l}</button>`).join('')}</div>` + (mode === 'org' ? (g ? rosterCards(g, tid) : '') : `<div class="sline">${all.length} jugadores · EXP: años en la liga (N = novato)</div>${full}<div class="cap">El plantel casi no incluye a la línea ofensiva.</div>`);
    } else pane = paneTabla([tid], c, t.conf);
    return `<div class="view" style="--away:${t.c};--home:${t.c}">${topP(lg(tid), t.n)}<div class="scroll">
      <div class="phero"><div class="lg">NFL · ${t.conf} ${t.div}</div><div class="lbox">${lg(tid)}</div><h2>${esc(t.n)}</h2><div class="rvrow">${folBtn('af' + tid)}${rvBtn('af' + tid)}</div>
        ${strip([[ord(st.pos), 'En su división'], [rec(tid), 'Récord'], [dots(5), 'Forma']])}</div>
      ${ptabs(tabs, c)}<div class="pane p2">${pane}</div></div></div>`;
  }
  /* Qué se muestra de cada tipo de jugador. La bitácora trae [partido, equipo, …cifras] según su posición (nfl_prep.py). */
  const KIND = pid => { const k = GOF[P(pid).pos]; return ['QB', 'RB', 'K', 'P'].includes(k) ? k : k === 'WR' || k === 'TE' ? 'WR' : 'D'; };
  const big = n => (n || 0).toLocaleString('es-MX');
  const SPEC = {
    QB:{cols:['C/I', 'YDS', 'TD', 'INT'], row:r => [`${r[2]}/${r[3]}`, r[4], r[5], r[6]], sp:[['YDS', 4], ['TD', 5], ['INT', 6]], best:[['Yardas', 4], ['Pases de TD', 5], ['Completos', 2]],
      strip:ss => [[big(ss.py), 'Yardas'], [ss.ptd || 0, 'TD'], [ss.pin || 0, 'INT'], [ssRating(ss), 'Rating']],
      bars:[['Yardas por pase', 'py', ss => ss.py || 0], ['Pases de anotación', 'ptd', ss => ss.ptd || 0], ['Rating de pasador', 'rt', ssRating, ss => (ss.pa || 0) >= 100], ['Yardas por tierra', 'ry', ss => ss.ry || 0]],
      hc:['C/I', 'YDS', 'TD', 'INT', 'RTG'], hr:h => [`${h[0] || 0}/${h[1] || 0}`, big(h[2]), h[3] || 0, h[4] || 0, h[5] || '—'], cur:(ss, sx) => [ss.pc, ss.pa, ss.py, ss.ptd, ss.pin, ssRating(ss)]},
    RB:{cols:['ACA', 'YDS', 'TD', 'REC'], row:r => [r[2], r[3], r[4] + r[8], r[6]], sp:[['ACA', 2], ['YDS', 3], ['TD', 4]], best:[['Yardas', 3], ['Acarreos', 2], ['Anotaciones', 4]],
      strip:ss => [[big(ss.ry), 'Yardas'], [(ss.rtd || 0) + (ss.ctd || 0), 'TD'], [ss.rn ? f1((ss.ry || 0) / ss.rn) : '—', 'Por acarreo'], [ss.gp || 0, 'PJ']],
      bars:[['Yardas por tierra', 'ry', ss => ss.ry || 0], ['Anotaciones', 'td', ss => (ss.rtd || 0) + (ss.ctd || 0)], ['Yardas por acarreo', 'ypc', ss => ss.rn ? Math.round((ss.ry || 0) / ss.rn * 10) / 10 : 0, ss => (ss.rn || 0) >= 60], ['Recepciones', 'cr', ss => ss.cr || 0]],
      hc:['ACA', 'YDS', 'TD', 'REC', 'YDS'], hr:h => [h[0] || 0, big(h[1]), h[2] || 0, h[3] || 0, big(h[4])], cur:ss => [ss.rn, ss.ry, ss.rtd, ss.cr, ss.cy]},
    WR:{cols:['BUS', 'REC', 'YDS', 'TD'], row:r => [r[2], r[3], r[4], r[5]], sp:[['REC', 3], ['YDS', 4], ['TD', 5]], best:[['Yardas', 4], ['Recepciones', 3], ['Anotaciones', 5]],
      strip:ss => [[ss.cr || 0, 'Recepciones'], [big(ss.cy), 'Yardas'], [ss.ctd || 0, 'TD'], [ss.gp || 0, 'PJ']],
      bars:[['Yardas por recepción', 'cy', ss => ss.cy || 0], ['Recepciones', 'cr', ss => ss.cr || 0], ['Anotaciones', 'ctd', ss => ss.ctd || 0], ['Veces buscado', 'ct', ss => ss.ct || 0]],
      hc:['BUS', 'REC', 'YDS', 'TD'], hr:h => [h[0] || 0, h[1] || 0, big(h[2]), h[3] || 0], cur:ss => [ss.ct, ss.cr, ss.cy, ss.ctd]},
    D:{cols:['TAC', 'CAP', 'INT', 'PD'], row:r => [r[2], r[3], r[6], r[5]], sp:[['TAC', 2], ['CAP', 3], ['INT', 6]], best:[['Tacleadas', 2], ['Capturas', 3], ['Para pérdida', 4]],
      strip:ss => [[ss.tk || 0, 'Tacleadas'], [ss.sk || 0, 'Capturas'], [ss.it || 0, 'INT'], [ss.gp || 0, 'PJ']],
      bars:[['Tacleadas', 'tk', ss => ss.tk || 0], ['Capturas', 'sk', ss => ss.sk || 0], ['Intercepciones', 'it', ss => ss.it || 0], ['Pases defendidos', 'pd', ss => ss.pd || 0]],
      hc:['TAC', 'CAP', 'INT', 'PD'], hr:h => [h[0] || 0, h[1] || 0, h[2] || 0, h[3] || 0], cur:ss => [ss.tk, ss.sk, ss.it, ss.pd]},
    K:{cols:['GC', 'INT', 'PE'], row:r => [r[2], r[3], `${r[4]}/${r[5]}`], sp:[['GC', 2], ['INT', 3]], best:[['Goles de campo', 2]],
      strip:ss => [[`${ss.fgm || 0}/${ss.fga || 0}`, 'Goles de campo'], [ss.fga ? pct(ss.fgm || 0, ss.fga) + '%' : '—', 'Efectividad'], [`${ss.xpm || 0}/${ss.xpa || 0}`, 'Puntos extra'], [ss.gp || 0, 'PJ']],
      bars:[['Goles de campo', 'fgm', ss => ss.fgm || 0], ['Puntos extra', 'xpm', ss => ss.xpm || 0]],
      hc:['GC', 'LARGO', 'PE'], hr:h => [`${h[0] || 0}/${h[1] || 0}`, h[2] || '—', `${h[3] || 0}/${h[4] || 0}`], cur:(ss, sx) => [ss.fgm, ss.fga, sx.lk, ss.xpm, ss.xpa]},
    P:{cols:['DESP', 'YDS', 'PROM'], row:r => [r[2], r[3], r[2] ? f1(r[3] / r[2]) : '—'], sp:[['DESP', 2], ['YDS', 3]], best:[['Despejes', 2]],
      strip:ss => [[ss.pn || 0, 'Despejes'], [ss.pn ? f1((ss.pyd || 0) / ss.pn) : '—', 'Promedio'], [ss.gp || 0, 'PJ']],
      bars:[['Despejes', 'pn', ss => ss.pn || 0], ['Yardas por despeje', 'pavg', ss => ss.pn ? Math.round((ss.pyd || 0) / ss.pn * 10) / 10 : 0, ss => (ss.pn || 0) >= 15]],
      hc:['DESP', 'PROM', 'EN 20'], hr:h => [h[0] || 0, h[1] || '—', h[2] || 0], cur:(ss, sx) => [ss.pn, ss.pn ? f1((ss.pyd || 0) / ss.pn) : 0, sx.in20]}};
  function player(c) {
    const pid = c.id, p = P(pid), tid = p.t, t = tid && T(tid), ss = p.ss || {}, sx = p.sx || {}, K = SPEC[KIND(pid)], log = p.log || [], tabs = [['resumen', 'Resumen'], ['stats', 'Estadísticas'], ['partidos', 'Partidos'], ['tray', 'Trayectoria']];
    if (!tabs.some(x => x[0] === c.tab)) c.tab = 'resumen';
    const inj = tid ? injAll(tid).find(x => x.pid === pid) : null, grp = GOF[p.pos], dc = tid && grp ? (N.DC[tid] || {})[grp] || [] : [], at = dc.indexOf(pid);
    const logRow = r => { const g = byId(r[0]), home = g.h === r[1], opp = home ? g.a : g.h, res = resOf(g, r[1]), dp = lp(iso(g));
      return `<tr ${N.X[g.id] ? `data-go="nflg:${g.id}"` : ''}><td class="d">${dp.d} ${MES[dp.m]}</td><td class="o"><span>${home ? 'vs' : 'en'} ${lg(opp)}${T(opp).a}</span></td><td><span class="res ${res}">${res.toUpperCase()}</span></td>${K.row(r).map((v, n) => `<td class="${n === 1 ? 's' : ''}">${v}</td>`).join('')}</tr>`; };
    const logTable = l => l.length ? `<div class="glog"><table><tr><th>Fecha</th><th>Rival</th><th></th>${K.cols.map(x => `<th>${x}</th>`).join('')}</tr>${l.map(logRow).join('')}</table></div>` : '<div class="cap">Sin partidos con estadísticas esta temporada.</div>';
    let pane = '';
    if (c.tab === 'resumen') {
      const cols = ['#3b82f6', '#f97316', '#10b981', '#a855f7'], bar = ([l, key, fn, ok], n) => { const R = ranking(`${KIND(pid)}:${key}`, fn, ok), v = fn(ss), rk = R.findIndex(x => x[0] === pid) + 1, mx = R.length ? R[0][1] : v;
        return `<div class="sbar"><div class="h"><span>${l}${rk ? ` <small>${ord(rk)} de la NFL</small>` : ''}</span><b>${typeof v === 'number' ? big(v) : v}</b></div><div class="t"><i style="width:${Math.min(100, v / (mx || 1) * 100)}%;background:${cols[n % 4]}"></i></div></div>`; };
      const sp = f => { const L = log.filter(f), n = L.length || 1; return `<td>${L.length}</td>${K.sp.map(([, j], k) => `<td class="${k === 0 ? 's' : ''}">${f1(L.reduce((a, r) => a + (r[j] || 0), 0) / n)}</td>`).join('')}`; };
      const l3 = log.slice(-3), isHome = r => byId(r[0]).h === r[1], won = r => resOf(byId(r[0]), r[1]) === 'g';
      const tsT = tid && N.TS[tid], share = tsT && grp === 'RB' && tsT.rus ? [pct(ss.ry || 0, tsT.rus), 'de las yardas por tierra'] : tsT && (grp === 'WR' || grp === 'TE') && tsT.pas ? [pct(ss.cy || 0, tsT.pas), 'de las yardas por pase'] : null;
      const nStart = grp === 'WR' ? 3 : grp === 'DL' ? 4 : grp === 'LB' ? 3 : grp === 'CB' || grp === 'S' ? 2 : 1, gl = (GRPS.find(x => x[0] === grp) || [0, ''])[1].toLowerCase();
      pane = `${inj ? `<div class="pc injc ${inj.kind}"><b>${inj.label}</b><span>${esc(inj.why || '')}${inj.wk && inj.kind !== 'il' ? ` · semana ${inj.wk}` : ''}</span></div>` : ''}
        <div class="pc pad"><h4>Temporada ${N.season}</h4><div class="sub">${ss.gp ? `En ${pl(ss.gp, 'partido', 'partidos')}` : 'Sin partidos con estadísticas'}</div>${ss.gp ? K.bars.map(bar).join('') : ''}</div>
        ${t && at >= 0 ? `<div class="pc pad"><h4>Su lugar en ${esc(t.s)}</h4><div class="nfrole"><span class="dpt ${at < nStart ? 'on' : ''}">${at < nStart ? 'Titular' : Math.floor(at / nStart) + 1 + '.º'}</span><span>${ord(at + 1)} de ${dc.length} en ${gl || 'su posición'}, por su uso en los últimos cinco partidos</span></div>${share ? `<div class="sbar"><div class="h"><span>Aporta ${share[1]} de ${esc(t.s)}</span><b>${share[0]}%</b></div><div class="t"><i style="width:${Math.min(100, share[0])}%;background:${t.c}"></i></div></div>` : ''}</div>` : ''}
        <div class="pc pad"><h4>Últimos 5 partidos</h4>${logTable(log.slice(-5).reverse())}</div>
        ${log.length >= 3 ? `<div class="pc pad"><h4>Dónde rinde más</h4><table class="qt sp"><tr><th></th><th>PJ</th>${K.sp.map(x => `<th>${x[0]}</th>`).join('')}</tr><tr><td>En casa</td>${sp(isHome)}</tr><tr><td>De visitante</td>${sp(r => !isHome(r))}</tr><tr><td>En victorias</td>${sp(won)}</tr><tr><td>En derrotas</td>${sp(r => !won(r))}</tr><tr><td>Últimos 3</td>${sp(r => l3.includes(r))}</tr></table><div class="cap">Promedios por partido.</div></div>
        <div class="pc pad"><h4>Mejores marcas de la temporada</h4><div class="tiles c3">${K.best.map(([l, j]) => `<div class="tile"><b>${Math.max(...log.map(r => r[j] || 0))}</b><span>${l}</span></div>`).join('')}</div></div>` : ''}
        <div class="pc pad"><h4>Información personal</h4><div class="tiles c2">${[['Posición', POS[p.pos] || p.pos || '—'], ['Número', p.num == null ? '—' : '#' + p.num], ['Edad', p.age ? p.age + ' años' : '—'], ['Experiencia', p.exp === null ? 'Novato' : p.exp == null ? '—' : pl(p.exp, 'año', 'años')], ['Estatura', p.h ? (p.h / 100).toFixed(2).replace('.', ',') + ' m' : '—'], ['Peso', p.w ? p.w + ' kg' : '—'], ['Universidad', esc(p.col || '—')], ['Equipo', t ? esc(t.s) : '—']].map(([l, v]) => `<div class="tile l"><span>${l}</span><b>${v}</b></div>`).join('')}</div></div>
        ${t ? `<button class="pc tlink" data-go="nflt:${tid}">${lg(tid)}<span class="tx"><b>${esc(t.n)}</b><small>NFL · ${rec(tid)}</small></span><span class="chv">›</span></button>` : ''}`;
    } else if (c.tab === 'stats') {
      const sec = (title, rows) => { const r = rows.filter(x => x && x[1] != null && x[1] !== '' && x[1] !== 0); return r.length ? `<div class="pc pad"><h4>${title}</h4>${r.map(x => kv(x[0], x[1])).join('')}</div>` : ''; }, p100 = (a, b) => b ? ` <small>${pct(a, b)}%</small>` : '';
      const fgd = sx.fgd ? `<div class="pc pad"><h4>Goles de campo por distancia</h4><div class="cmp nfo">${['Hasta 19 yd', '20 a 29 yd', '30 a 39 yd', '40 a 49 yd', '50 o más'].map((l, k) => { const [m, a] = sx.fgd[k]; return a ? `<div class="r"><div class="h"><b>${m} de ${a}</b><span>${l}</span><b><small>${pct(m, a)}%</small></b></div><div class="pp one"><div class="nfp">${Array.from({length:a}, (_, j) => `<i class="${j < m ? 'on' : ''}"></i>`).join('')}</div></div></div>` : ''; }).join('')}</div><div class="cap">Cada punto es un intento; los rellenos, los que entraron.</div></div>` : '';
      pane = (ss.gp ? '' : '<div class="note"><b>Sin estadísticas.</b> No ha jugado esta temporada o no tocó el balón.</div>')
        + sec('Pase', ss.pa ? [['Completos / intentos', `${ss.pc || 0} / ${ss.pa}${p100(ss.pc || 0, ss.pa)}`], ['Yardas', big(ss.py)], ['Yardas por intento', f1((ss.py || 0) / ss.pa)], ['Pases de anotación', ss.ptd || '0'], ['Intercepciones', ss.pin || '0'], ['Rating de pasador', ssRating(ss)], ['Capturas recibidas', sx.skd], ['Pase más largo', sx.lp && sx.lp + ' yd']] : [])
        + sec('Carrera', ss.rn ? [['Acarreos', ss.rn], ['Yardas', big(ss.ry)], ['Yardas por acarreo', f1((ss.ry || 0) / ss.rn)], ['Anotaciones', ss.rtd || '0'], ['Acarreo más largo', sx.lr && sx.lr + ' yd'], ['Primeros y diez', sx.r1], ['Acarreos de 20 o más', sx.r20], ['Balones perdidos', sx.fl]] : [])
        + sec('Recepción', ss.ct ? [['Veces buscado', ss.ct], ['Recepciones', `${ss.cr || 0}${p100(ss.cr || 0, ss.ct)}`], ['Yardas', big(ss.cy)], ['Yardas por recepción', ss.cr ? f1((ss.cy || 0) / ss.cr) : '—'], ['Anotaciones', ss.ctd || '0'], ['Yardas después de atrapar', sx.yac], ['Recepción más larga', sx.lc && sx.lc + ' yd'], ['Primeros y diez', sx.c1], ['Recepciones de 20 o más', sx.c20]] : [])
        + sec('Defensa', ss.tk || ss.sk || ss.it ? [['Tacleadas', ss.tk || '0'], ['Capturas', ss.sk], ['Tacleadas para pérdida', ss.tfl], ['Golpes al mariscal', ss.qh], ['Pases defendidos', ss.pd], ['Intercepciones', ss.it], ['Balones forzados', ss.ff], ['Balones recuperados', sx.fr]] : [])
        + sec('Patadas', ss.fga || ss.xpa ? [['Goles de campo', `${ss.fgm || 0} / ${ss.fga || 0}${p100(ss.fgm || 0, ss.fga)}`], ['Gol de campo más largo', sx.lk && sx.lk + ' yd'], ['Puntos extra', `${ss.xpm || 0} / ${ss.xpa || 0}`], ['Puntos', sx.pts]] : []) + fgd
        + sec('Despejes', ss.pn ? [['Despejes', ss.pn], ['Promedio', f1((ss.pyd || 0) / ss.pn) + ' yd'], ['Promedio neto', sx.net && sx.net + ' yd'], ['Dentro de la 20', sx.in20], ['Más largo', sx.lpu && sx.lpu + ' yd']] : [])
        + (ss.gp ? `<div class="cap">Totales de la temporada ${N.season} en ${pl(ss.gp, 'partido', 'partidos')}.</div>` : '');
    } else if (c.tab === 'partidos') pane = `<div class="pc pad"><h4>Partido a partido</h4><div class="sub">${pl(log.length, 'partido', 'partidos')} con estadísticas esta temporada</div>${logTable(log.slice().reverse())}</div>`;
    else { const H = p.hist || [], row = (y, k, vals) => `<tr><td class="se"><b>${y}</b>${k ? `<span>${lg(k)}${esc(T(k).s)}</span>` : ''}</td>${vals.map((v, n) => `<td class="${n === 1 ? 's' : ''}">${v == null ? '—' : v}</td>`).join('')}</tr>`;
      pane = `<div class="pc pad"><h4>Temporadas recientes</h4><table class="qt hs"><tr><th>Temporada</th>${K.hc.map(x => `<th>${x}</th>`).join('')}</tr>${ss.gp ? row(N.season, tid, K.hr(K.cur(ss, sx))) : ''}${H.map(h => row(h[0], h[1], K.hr(h.slice(2)))).join('')}</table>
        <div class="cap">Totales de temporada regular.${H.length ? '' : ' No hay temporadas anteriores de este jugador.'}</div></div>`; }
    return `<div class="view">${topP(tid ? lg(tid) : '', p.n)}<div class="scroll">
      <div class="phero"><div class="ava nfava jf">${ph(pid)}</div><h2 class="big">${esc(p.n)}</h2>
        <div class="aff">${t ? `<button data-go="nflt:${tid}">${lg(tid)}${esc(t.n)}</button>` : ''}${p.num != null ? `<span>· #${p.num}</span>` : ''}</div><div class="lg">${POS[p.pos] ? POS[p.pos] + ' · ' : ''}NFL</div>${folBtn('afp' + pid)}
        ${ss.gp ? strip(K.strip(ss)) : ''}</div>
      ${ptabs(tabs, c)}<div class="pane p2">${pane}</div></div></div>`;
  }
  function league(c) {
    if (c.ss) return NFH.league(c);          // una temporada anterior: la dibuja nfh.js
    const tabs = [['tabla', 'Clasificación'], ['partidos', 'Partidos'], ['lideres', 'Líderes'], ['equipos', 'Equipos']]; if (!tabs.some(x => x[0] === c.tab)) c.tab = 'tabla';
    const cw = curWeek(), played = N.G.filter(g => g.hq && N.R[g.r].st === 'reg').length, mine = [...S.fo].filter(k => /^af\d+$/.test(k)).map(k => +k.slice(2)); let pane = '';
    if (c.tab === 'tabla') {
      const bracket = cf => { const sd = seeds(cf), tm = n => `<button class="bt" data-go="nflt:${sd[n - 1]}"><i>${n}</i>${lg(sd[n - 1])}<b>${esc(T(sd[n - 1]).s)}</b><small>${rec(sd[n - 1])}</small></button>`;
        return `<div class="pc pad nfbr"><h4>Si la temporada terminara hoy · ${cf}</h4><div class="k">Descansa en la primera ronda</div>${tm(1)}<div class="k">Ronda de comodines</div>${[[2, 7], [3, 6], [4, 5]].map(([a, b]) => `<div class="mu">${tm(b)}<span>en</span>${tm(a)}</div>`).join('')}
          <div class="k">En la pelea</div>${sd.slice(7, 10).map((x, k) => `<button class="rrow" data-go="nflt:${x}"><span class="rp">${k + 8}</span>${lg(x)}<span class="tx"><b>${esc(T(x).s)}</b></span><span class="rt out">${gbTxt(gamesBack(x, sd[6])).replace(/^A /, 'a ').replace(/ de$/, '').replace('Empatado con', 'empatado')}</span></button>`).join('')}</div>`; };
      pane = paneTabla(mine, c, 'AFC', bracket);
    } else if (c.tab === 'partidos') {
      pane = [cw, cw - 1].filter(w => w >= 0).map(w => { const gs = ofWeek(w); return `<div class="pc"><div class="pch up"><b>${N.R[w].lab}${w === cw ? ' · esta semana' : ''}</b><span>${pl(gs.length, 'partido', 'partidos')}</span></div>${gs.map(g => { const fin = !!g.hq, as = fin ? tot(g.aq) : null, hs = fin ? tot(g.hq) : null, dp = lp(iso(g));
        return `<button class="grow" ${openG(g)}><span class="dd">${fin ? 'Final' : DOWL[dp.w] + ' ' + dp.d}<small>${fin ? dp.d + ' ' + MES[dp.m] : hm(iso(g))}</small></span><span class="mm"><span class="ln ${fin && as > hs ? 'me' : ''}">${lg(g.a)}${esc(T(g.a).s)}</span><span class="ln ${fin && hs > as ? 'me' : ''}">${lg(g.h)}${esc(T(g.h).s)}</span></span><span class="scs">${fin ? `<b>${as}</b><b>${hs}</b>` : ''}</span><span class="chv">›</span></button>`; }).join('')}</div>`; }).join('');
    } else if (c.tab === 'lideres') {
      const k = c.lead || 'py', L = LEAD.find(x => x[0] === k), list = ranking('lead:' + k, L[3]).slice(0, 10);
      pane = `<div class="pills nfpills">${LEAD.map(x => `<button class="pill" data-set="lead=${x[0]}" aria-pressed="${k === x[0]}">${x[1]}</button>`).join('')}</div>
        <div class="pc pad"><h4>${L[1]}</h4><div class="lhead"><span>#</span><span>Jugador</span><span>${L[2]}</span></div>${list.map(([pid, v], n) => `<button class="lrow rk${n + 1}" data-go="nflp:${pid}"><span class="rk">${n + 1}</span>${face(pid)}<span class="tx"><b>${esc(P(pid).n)}</b><small>${P(pid).t ? lg(P(pid).t) + esc(T(P(pid).t).s) : ''}</small></span><span class="val">${big(v)}</span></button>`).join('')}
        <div class="cap">Totales de la temporada regular, calculados con las estadísticas de cada partido.</div></div>`;
    } else pane = ['AFC', 'NFC'].flatMap(cf => ['Este', 'Norte', 'Sur', 'Oeste'].map(d => { const l = TIDS().filter(t => T(t).conf === cf && T(t).div === d).sort((a, b) => N.ST[a].pos - N.ST[b].pos);
      return `<div class="pc pad"><h4>${cf} ${d}</h4><div class="tiles c4">${l.map(t => `<button class="tile tm3" data-go="nflt:${t}">${lg(t)}<b>${esc(T(t).s)}</b><span>${rec(t)}</span></button>`).join('')}</div></div>`; })).join('');
    return `<div class="view">${topP(LGI, 'NFL')}<div class="scroll">
      <div class="phero"><div class="lbox xl">${LGI}</div><h2 class="xl">NFL</h2><div class="aff"><span>🇺🇸 Estados Unidos ·</span>${NFH.pill(c)}</div>
        ${strip([[TIDS().length, 'Equipos'], [played, 'Partidos jugados'], [N.R[cw].lab.replace('Semana ', ''), N.R[cw].st === 'reg' ? 'Semana' : 'Ronda']])}${folBtn('lgnfl', 'Seguir liga')}</div>
      ${ptabs(tabs, c)}<div class="pane p2">${pane}</div></div></div>`;
  }
  /* ── Lo común a todos los deportes: Favoritos, Siguiendo y Modo Estadio (las notificaciones viven en el cascarón) ── */
  const teamFol = g => S.fo.has('af' + g.a) || S.fo.has('af' + g.h);
  const fav = () => N ? N.G.filter(g => S.ngf.has(g.id) || (teamFol(g) && !S.ngm.has(g.id))).map(g => ({sp:'nfl', t:g.ts * 1000, st:g.hq ? 'final' : stOf(g), g})) : [];
  const favCard = x => { const g = x.g, only = !teamFol(g);
    return card(g, `<div class="mc-meta"><span>${SPI.nfl}</span>NFL · ${N.R[g.r].lab}${only ? '<span class="why">Sigues este partido</span>' : ''}${S.estm[g.id] ? `<span class="estc" style="margin-left:${only ? '6px' : 'auto'}">🏟️ ${S.estm[g.id]} min</span>` : ''}</div>`); };
  let CAT = null;
  function catalog() {            // lo que se puede seguir de NFL: los 32 equipos, la liga, jugadores y partidos sueltos
    if (!N) return [];
    if (!CAT) CAT = {teams:TIDS().sort((a, b) => T(a).s.localeCompare(T(b).s)).map(t => ({key:'af' + t, kind:'o', sp:'nfl', ty:'team', n:T(t).s, sub:`${T(t).conf} ${T(t).div}`, ic:lg(t), go:`nflt:${t}`})),
      league:{key:'lgnfl', kind:'o', sp:'nfl', ty:'league', n:'NFL', sub:'Estados Unidos', ic:`<span class="em">${LGI}</span>`, go:'nfll'},
      sug:[...new Set(['py', 'ry', 'cy'].flatMap(k => ranking('lead:' + k, LEAD.find(x => x[0] === k)[3]).slice(0, 4).map(x => x[0])))]};
    const pl2 = [...new Set([...[...S.fo].filter(k => /^afp\d+$/.test(k)).map(k => +k.slice(3)), ...CAT.sug])].filter(id => N.P[id]);
    const ev = N.G.filter(g => !g.hq && S.ngf.has(g.id)).map(g => { const p = lp(iso(g)); return {key:'afg' + g.id, kind:'n', id:g.id, sp:'nfl', ty:'event', n:`${T(g.a).s} en ${T(g.h).s}`, sub:`${DOWL[p.w]} ${p.d} ${MES[p.m]} · se quita solo al terminar`, ic:'<span class="em">🏈</span>', go:`nflg:${g.id}`}; });
    return [...CAT.teams, CAT.league, ...pl2.map(id => ({key:'afp' + id, kind:'o', sp:'nfl', ty:'player', n:P(id).n, sub:P(id).t ? T(P(id).t).s : 'NFL', ic:face(id), go:`nflp:${id}`})), ...ev];
  }
  function estList() {            // Modo Estadio desde los ajustes: los próximos partidos de lo que sigues
    const l = fav().filter(x => x.st !== 'final' && x.t + 4 * 3600e3 > nowMs()).sort((a, b) => a.t - b.t).slice(0, 3);
    return l.length ? l.map(({g}) => { const i = iso(g), today = dkey(g.ts * 1000) === dkey(nowMs());
        return `<div class="estm"><div class="estt">${lg(g.a)}<b>${esc(T(g.a).s)} en ${esc(T(g.h).s)}</b>${lg(g.h)}</div><small>NFL · ${N.R[g.r].lab} · ${today ? 'hoy' : `${dwl(i)} ${dm(i)}`} ${hm(i)}</small>
          <div class="estw">${[[3, 'Cable o antena', '3 minutos'], [5, 'Streaming', '5 minutos']].map(([m, l2, d]) => `<button class="esto" data-estm="${g.id}:${m}" aria-pressed="${S.estm[g.id] === m}"><b>${l2}</b><span>${d}</span></button>`).join('')}</div></div>`; }).join('')
        + `<div class="cap">Retrasa los avisos de ese partido para que no te cuenten una jugada antes de verla. Se apaga solo al terminar.</div>`
      : `<div class="empty fe"><div class="big">🏟️</div><b>Tus equipos no tienen partidos próximos</b>Cuando haya uno, aquí podrás retrasar sus avisos.</div>`;
  }
  function click(v) {
    const [k, a] = v.split(':');
    if (k === 'wk') { S.nwk = +a; render(); const sc = $('.scroll'); if (sc) sc.scrollTop = 0; return; }
    if (k === 'fol') { const key = 'af' + a, on = !S.fo.has(key); S.fo[on ? 'add' : 'delete'](key); return toast(on ? `Siguiendo a ${T(a).s}. Te avisaremos de sus partidos.` : `Dejaste de seguir a ${T(a).s}.`); }
    if (k === 'fo') { S.fo[S.fo.has(a) ? 'delete' : 'add'](a); return render(true); }        // sin aviso: el botón ya muestra el cambio
    if (k === 'gf') { const g = byId(+a), teamF = S.fo.has('af' + g.a) || S.fo.has('af' + g.h);            // seguir solo este partido, o silenciarlo si ya sigues a un equipo
      if (gfOn(g)) { if (teamF) S.ngm.add(g.id); S.ngf.delete(g.id); return toast(teamF ? 'Silenciaste este partido. Sigues a tu equipo en los demás.' : 'Dejaste de seguir este partido.'); }
      S.ngm.delete(g.id); if (!teamF) S.ngf.add(g.id); return toast(teamF ? 'Avisos de este partido activados.' : 'Sigues solo este partido: inicio, anotaciones y final. Aparecerá en Favoritos hasta que termine.'); }
  }
  let tick = 0;
  function init() {                 // encabezado compacto al desplazar y lectura del flujo al tocar la gráfica
    const ph = $('#phone'), sc = $('.scroll', ph), top = $('.top', ph), c = cur();
    if (!/^nfl[vaf]$/.test(S.moment)) S.nfm = 0; else if (!S.nfm && N && N.L) { S.nfm = 1; if (S.sport !== 'nfl' || S.tab !== 'main' || S.nav.length) { S.sport = 'nfl'; S.tab = 'main'; S.nav = []; S.nwk = null; return render(); } }      // los momentos «NFL en vivo» abren en NFL
    if (!tick) tick = setInterval(() => { if (window.__t || document.hidden || !N || !N.L || S.sheet || S.menu || S.toast) return; const pv = N.Lsig; sync(); if (N.Lsig === pv) return;          // en vivo, la pantalla se vuelve a dibujar sola con cada lectura
      const k = cur(); if ((k && /^nfl/.test(k.k)) || (!k && S.tab === 'main' && (S.sport === 'nfl' || S.sport === 'mio'))) render(true); }, 5000);
    if (c && /^nfl[gtpl]$/.test(c.k) && sc && top) { const lim = c.k === 'nflg' && (isFin(byId(c.id)) || byId(c.id).lv) ? 118 : 150, f = () => top.classList.toggle('compact', sc.scrollTop > lim); sc.addEventListener('scroll', f, {passive:true}); f(); }
    const el = $('#nfw'); if (!el || !FLOW) return; const {g, tl, x, W, L, R} = FLOW, tip = $('#nft'), ch = $('#nfc');
    const move = e => { const r = el.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * W; let t = Math.max(0, Math.min(tl.len, (px - L) / (W - L - R) * tl.len));
      const nearEv = tl.ev.map(v => [Math.abs(v.t - t), v]).sort((a, b) => a[0] - b[0])[0]; if (nearEv && nearEv[0] < 1.6) t = nearEv[1].t;
      const pv = tl.ev.filter(v => v.t <= t).slice(-1)[0], q = Math.min(tl.len > 60 ? 4 : 3, Math.floor(t / 15)), rem = (q > 3 ? 10 : 15) - (t - q * 15), hit = nearEv && nearEv[0] < 1.6 ? nearEv[1] : null;
      ch.setAttribute('x1', x(t)); ch.setAttribute('x2', x(t)); tip.hidden = false;
      tip.innerHTML = `<b>${QN[q]} · ${hit ? esc(hit.clock) : mmss(Math.max(0, rem) * 60)}</b><span><i style="background:var(--away)"></i>${esc(T(g.a).s)}<em>${pv ? pv.as : 0}</em></span><span><i style="background:var(--home)"></i>${esc(T(g.h).s)}<em>${pv ? pv.hs : 0}</em></span>${hit ? `<span class="pl2">${esc(P(hit.pid).n !== '?' ? P(hit.pid).n : T(hit.team).s)}: ${esc(playTxt(hit).main)}</span>` : ''}`;
      tip.style.left = Math.max(0, Math.min(r.width - 160, x(t) / W * r.width + (x(t) > W / 2 ? -168 : 10))) + 'px'; };
    el.addEventListener('pointermove', move); el.addEventListener('pointerdown', move);
    el.addEventListener('pointerleave', () => { tip.hidden = true; ch.setAttribute('x1', -9); ch.setAttribute('x2', -9); });
  }
  const sy = f => (...a) => { sync(); return f(...a); };          // antes de dibujar, el partido medido se pone a la hora del prototipo
  return {x:{T, lg, LGI, topP, folBtn, poBracket, season:() => N ? N.season : ''}, load:d => { N = d; }, ready:() => !!N, home:sy(home), game:sy(game), team:sy(team), player:sy(player), league:sy(league), sheet:sy(sheet), click, init, fav:sy(fav), favCard:sy(favCard), catalog:sy(catalog), can:(k, id) => !!N && (k === 'nfll' || (k === 'nflt' ? !!N.T[id] : !!N.P[id])), has:sy(id => { const g = N && byId(id); return !!(g && (N.X[id] || !g.hq)); }),
    menu:sy(() => { if (!N) return ''; const w = curWeek(); return ofWeek(w).some(g => stOf(g) === 'live') ? '● En vivo' : N.R[w].lab; })};
})();
