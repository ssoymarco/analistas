
/* ── NFL: semana por semana y detalle del partido. Datos de API-Sports ya preparados en nfl.json (nfl_prep.py). ──
   Vive dentro del cascarón: usa su estado (S), su navegación (S.nav), sus hojas y sus piezas (dayHdr, bottomTabs…). */
const NF = (function () {
  let N = null, FLOW = null;
  const T = id => N.T[id], P = id => N.P[id] || {n:'?'};
  const pic = k => `<img src="img/${k}.webp" alt="" loading="lazy">`, lg = id => pic('af' + id);
  const iso = g => new Date(g.ts * 1000).toISOString(), tot = q => q.reduce((s, v) => s + (v || 0), 0);
  const byId = id => N.G.find(g => g.id === id);
  const stOf = g => g.hq ? 'final' : /^(Q[1-4]|OT|HT)$/.test(g.st) ? 'live' : 'sched';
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
    Oblique:'Oblicuo', Thigh:'Muslo', Heel:'Talón', Personal:'Motivos personales', ACL:'LCA', PCL:'LCP', MCL:'LCM'};

  /* Colores: principal de cada equipo; si se parecen demasiado, el local usa su alterno (misma regla que en fútbol y NBA). */
  const rgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
  const near = (a, b) => { const [r1, g1, b1] = rgb(a), [r2, g2, b2] = rgb(b); return Math.hypot(r1 - r2, g1 - g2, b1 - b2) < 110; };
  const lum = h => { const [r, g, b] = rgb(h); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };
  const cols = g => { const a = T(g.a).c; let b = T(g.h).c; if (near(a, b)) b = near(a, T(g.h).c2) ? '#94a3b8' : T(g.h).c2; return [a, b]; };
  const pair = g => { const [a, b] = cols(g), mix = c => `color-mix(in srgb, ${c} 86%, var(--t1))`; return `--away:${mix(a)};--home:${mix(b)}`; };
  const ph = pid => { const p = P(pid); if (!p.sp) return esc(ini(p.n)); const [t, k] = p.sp, rows = N.SP[t];        // las fotos van en una hoja por equipo, 10 por fila
    return `<i class="ph" style="background-image:url(img/afs${t}.webp);background-size:1000% ${rows * 100}%;background-position:${(k % 10) / 9 * 100}% ${rows > 1 ? Math.floor(k / 10) / (rows - 1) * 100 : 0}%"></i>`; };
  const face = (pid, cls) => `<span class="nfa ${cls || ''}">${ph(pid)}</span>`;
  const rec = tid => { const s = N.ST[tid]; return s ? `${s.w}-${s.l}${s.t ? '-' + s.t : ''}` : ''; };

  /* ── Semanas ── */
  const weeks = () => N.R.map((_, i) => i), ofWeek = w => N.G.filter(g => g.r === w), STAGE = {pre:'Pretemporada', reg:'Temporada regular', post:'Postemporada'};
  const curWeek = () => { const t = nowMs() / 1000, w = weeks(), k = w.find(k => Math.max(...ofWeek(k).map(g => g.ts)) + 30 * 3600 > t); return k == null ? w[w.length - 1] : k; };
  const rangeTxt = gs => { const a = lp(iso(gs[0])), b = lp(iso(gs[gs.length - 1])); return a.m === b.m ? (a.d === b.d ? `${a.d} ${MES[a.m]}` : `${a.d}–${b.d} ${MES[a.m]}`) : `${a.d} ${MES[a.m]} – ${b.d} ${MES[b.m]}`; };
  function card(g) {
    const st = stOf(g), fin = st === 'final', as = fin ? tot(g.aq) : null, hs = fin ? tot(g.hq) : null, lw = fin && as > hs, rw = fin && hs > as, det = !!N.X[g.id];
    const ctr = fin ? `<span class="sc"><span class="${lw ? '' : 'lo'}">${as}</span><span class="d">—</span><span class="${rw ? '' : 'lo'}">${hs}</span></span><span class="stt">Final${g.hq.length > 4 ? ' · TE' : ''}</span>` : st === 'live' ? liveB : `<span class="tp">${hm(iso(g))}</span>`;
    const act = det ? `data-go="nflg:${g.id}"` : fin ? 'data-toast="En el prototipo, el detalle está cargado para los 16 partidos de la semana 12."' : 'data-toast="La previa del partido es el siguiente paso."';
    return `<button class="mc" ${act}><div class="mc-row"><div class="tm ${lw ? 'w' : ''}">${lg(g.a)}<span>${esc(T(g.a).s)}</span></div><div class="ctr">${ctr}</div><div class="tm r ${rw ? 'w' : ''}"><span>${esc(T(g.h).s)}</span>${lg(g.h)}</div></div>
      ${g.nv ? `<div class="vn"><span>🏟️</span>${esc(g.venue)}, ${esc(tl(g.city))}</div>` : ''}</button>`;
  }
  function home() {
    const sp = SPORTS.find(s => s[0] === 'nfl'), wks = weeks(), cw = curWeek(); if (!wks.includes(S.nwk)) S.nwk = cw;
    const strip = wks.map(w => { const gs = ofWeek(w); return `<button class="dnv ${w === cw ? 'today' : ''}" data-nf="wk:${w}" aria-pressed="${S.nwk === w}"><span class="w">${w === cw ? 'Esta semana' : rangeTxt(gs)}</span><span class="n">${N.R[w].lab}</span><span class="c">${pl(gs.length, 'partido', 'partidos')}</span></button>`; }).join('');
    const gs = ofWeek(S.nwk), days = [...new Set(gs.map(g => dkey(g.ts * 1000)))], playing = new Set(gs.flatMap(g => [g.h, g.a])), bye = N.R[S.nwk].st === 'reg' ? Object.keys(N.T).filter(k => !playing.has(+k)).map(k => T(k).s).sort() : [];
    let body = '<div class="list" style="padding-top:12px">';
    for (const d of days) { const l = gs.filter(g => dkey(g.ts * 1000) === d), p = lp(iso(l[0]));
      body += `<div class="sec"><div class="sec-h">${DFULL[p.w][0].toUpperCase() + DFULL[p.w].slice(1)} ${p.d} de ${MFULL[p.m]}${l.some(g => stOf(g) === 'live') ? liveB : ''}<span class="sp1"></span><small>${pl(l.length, 'partido', 'partidos')}</small></div>${l.map(card).join('')}</div>`; }
    if (bye.length && bye.length <= 6) body += `<div class="nfbye"><b>Descansan</b>${esc(joinEs(bye))}</div>`;
    body += '</div>';
    return `<div class="view">${dayHdr(sp)}<div class="dnav nfs"><div class="dnav-s" id="dnav">${strip}</div><button class="cal" data-toast="Abre el calendario de la temporada: 18 semanas y la postemporada." aria-label="Calendario"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg></button></div>
      <div class="dfull nfst">${pic('lg_nfl')}${STAGE[N.R[S.nwk].st]} · ${rangeTxt(gs)}</div><div class="scroll">${body}</div>${bottomTabs()}${S.menu ? sportMenu() : ''}</div>`;
  }

  /* ── Lo que se deduce de las anotaciones: marcador minuto a minuto, quién mandó y cuánto tiempo ── */
  function timeline(g) {
    const x = N.X[g.id], ot = g.hq.length > 4;
    const ev = (x.ev || []).map(e => { const q = QI[e[0]] ?? 0, [m, s] = String(e[1] || '0:00').split(':').map(Number), rem = m + (s || 0) / 60; return {q, clock:e[1], t:Math.min(ot ? 70 : 60, q * 15 + ((q > 3 ? 10 : 15) - rem)), team:e[2], pid:e[3], type:e[4], c:e[5] || '', hs:e[6], as:e[7], lead:e[7] - e[6]}; }).sort((a, b) => a.t - b.t);
    const lastOT = ev.filter(e => e.q > 3).slice(-1)[0], len = !ot ? 60 : lastOT && lastOT.hs !== lastOT.as ? Math.max(62, lastOT.t) : 70;      // el tiempo extra termina con la anotación que lo decide
    let pv = 0, pt = 0, up = 0, dn = 0, tie = 0, mx = 0, mn = 0, leader = 0, chg = 0;
    const add = (t, v) => { const d = t - pt; if (pv > 0) up += d; else if (pv < 0) dn += d; else tie += d; pt = t; };
    for (const e of ev) { add(e.t); pv = e.lead; mx = Math.max(mx, pv); mn = Math.min(mn, pv); const l = Math.sign(pv); if (l && l !== leader) { if (leader) chg++; leader = l; } }
    add(len);
    return {ev, len, up, dn, tie, mx, mn, chg};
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
  const rowsOf = (g, tid, grp) => ((N.X[g.id].ps[tid] || {})[grp] || []);
  const statOf = (g, tid, grp, pid) => (rowsOf(g, tid, grp).find(r => r[0] === pid) || [0, null])[1];
  const teamOf = (g, pid) => [g.a, g.h].find(tid => Object.values(N.X[g.id].ps[tid] || {}).some(l => l.some(r => r[0] === pid))) || [g.a, g.h].find(tid => (N.X[g.id].inj[tid] || []).some(r => r[0] === pid));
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
  const everyone = (g, tid) => [...new Set(Object.values(N.X[g.id].ps[tid] || {}).flatMap(l => l.map(r => r[0])))];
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
    let pts = [[x(0), y(0)]], pv = 0; for (const e of tl.ev) { pts.push([x(e.t), y(pv)], [x(e.t), y(e.lead)]); pv = e.lead; } pts.push([x(tl.len), y(pv)]);
    const line = pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' '), area = `${x(0)},${mid} ${line} ${x(tl.len)},${mid}`, id = 'nf' + g.id;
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
  /* Índice de presión: quién impuso condiciones, sin mirar el marcador. Cada frente reparte 100 entre los dos equipos. */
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
  function pressureBlock(g) {
    const p = pressure(g); if (!p) return ''; const A = T(g.a), H = T(g.h), top = p.a >= p.b ? [A, p.wonA] : [H, p.wonB], hs = tot(g.hq), as = tot(g.aq), even = Math.abs(p.a - p.b) <= 4, lost = (p.a > p.b) !== (as > hs) && hs !== as;
    return `<div class="blk nfpi"><h3>Índice de presión</h3>
      <div class="prob"><div class="nums"><div>${p.a}<small>${esc(A.s)}</small></div><div>${p.b}<small>${esc(H.s)}</small></div></div><div class="trk"><i style="flex:${p.a}"></i><i style="flex:${p.b}"></i></div></div>
      <div class="nfpl">${even ? 'Partido parejo: ningún equipo impuso condiciones.' : `${esc(top[0].s)} impuso condiciones${top[1] >= 4 ? ` en ${top[1]} de ${p.F.length} frentes` : ''}${lost ? ', pero perdió el partido' : ''}.`}</div>
      <div class="nfpf">${p.F.map(f => `<div class="r"><div class="h"><b class="${f[2] >= .5 ? '' : 'dim'}">${f[3]}</b><span>${f[0]}</span><b class="${f[2] <= .5 ? '' : 'dim'}">${f[4]}</b></div><div class="t"><i class="a ${f[2] >= .5 ? '' : 'dimb'}" style="flex:${Math.round(f[2] * 100)}"></i><i class="b ${f[2] <= .5 ? '' : 'dimb'}" style="flex:${100 - Math.round(f[2] * 100)}"></i></div></div>`).join('')}</div>
      <div class="cap">Índice propio con las estadísticas del partido. No usa el marcador: mide quién movió el balón, sostuvo sus series, llegó a zona roja, cuidó el balón, presionó al mariscal y tuvo la posesión.</div></div>`;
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
    return `<div class="blk"><h3>Figuras</h3><div class="sides"><span>${lg(g.a)}${esc(T(g.a).s)}</span><span>${esc(T(g.h).s)}${lg(g.h)}</span></div>${cats.map(([l, grp, f, sub, u]) => { const a = top(g.a, grp, f), b = top(g.h, grp, f), av = a ? a[1][f] : -1, bv = b ? b[1][f] : -1;
      return `<div class="nfd"><div class="k">${l}</div><div class="pp">${side(a, f, sub, u, av >= bv, false)}${side(b, f, sub, u, bv >= av, true)}</div></div>`; }).join('')}</div>`;
  }
  const info = g => { const i = iso(g), p = lp(i); return `<div class="blk"><h3>Información</h3>${kv('Estadio', esc(g.venue))}${kv('Ciudad', esc(g.city))}${kv('Inicio', `${DOWL[p.w]} ${p.d} ${MES[p.m]} ${p.y} · ${hm(i)}`)}${kv('Competencia', `NFL · ${N.R[g.r].lab}`)}</div>`; };
  function paneResumen(g) {
    const tl = timeline(g);
    return `<div class="blk"><h3>El partido en una línea</h3><div class="story">${story(g, tl)}</div></div>${mvp(g)}${flowChart(g, tl)}${pressureBlock(g)}${scoring(g, tl)}${figures(g)}${info(g)}`;
  }

  /* ── Alineaciones: el proveedor no marca titulares ni da la línea ofensiva; se ordena por participación ── */
  const DLP = ['DT', 'DE', 'NT', 'DL'], LBP = ['LB', 'OLB', 'ILB', 'MLB'], CBP = ['CB', 'DB'], SP = ['S', 'FS', 'SS'];
  function lineup(g, tid) {
    const by = (grp, f) => [...rowsOf(g, tid, grp)].sort((x, y) => (y[1][f] || 0) - (x[1][f] || 0)).map(r => r[0]), pos = pid => P(pid).pos;
    const qb = by('Passing', 'yards')[0], used = new Set([qb]), take = l => { const p = l.find(id => !used.has(id)); if (p) used.add(p); return p; };
    const rb = take(by('Rushing', 'total rushes').filter(id => pos(id) !== 'QB')), rec = by('Receiving', 'targets'), te = take(rec.filter(id => pos(id) === 'TE'));
    const wr = [take(rec.filter(id => pos(id) === 'WR')), take(rec.filter(id => pos(id) === 'WR')), take(rec.filter(id => pos(id) === 'WR'))].filter(Boolean);
    while (wr.length < 3) { const p = take(rec); if (!p) break; wr.push(p); }
    const def = by('Defensive', 'tackles').filter(id => P(id).g === 'Defense'), du = new Set(), pick = (set, n) => { const o = def.filter(id => set.includes(pos(id)) && !du.has(id)).slice(0, n); o.forEach(id => du.add(id)); return o; };
    const dl = pick(DLP, 4), lb = pick(LBP, 7 - dl.length), cb = pick(CBP, 2), s = pick(SP, 2); let extra = def.filter(id => !du.has(id));
    while (dl.length + lb.length + cb.length + s.length < 11 && extra.length) { const id = extra.shift(); (CBP.includes(pos(id)) ? cb : SP.includes(pos(id)) ? s : LBP.includes(pos(id)) ? lb : dl).push(id); du.add(id); }
    return {qb, rb, te, wr, dl, lb, cb, s, off:[qb, rb, ...wr, te].filter(Boolean), def:[...dl, ...lb, ...cb, ...s]};
  }
  const spread = (n, lo, hi) => Array.from({length:n}, (_, k) => n === 1 ? (lo + hi) / 2 : lo + (hi - lo) * k / (n - 1));
  function field(g, c) {
    const att = c.att === 'R' ? g.h : g.a, dfn = att === g.a ? g.h : g.a, O = lineup(g, att), Dn = lineup(g, dfn), [ca, ch] = cols(g), col = tid => tid === g.a ? ca : ch;
    const val = (tid, pid, grp, f) => (statOf(g, tid, grp, pid) || {})[f];
    const dot = (tid, pid, x, y, v, role, mx) => { const p = P(pid), cc = col(tid);
      return `<button class="pl nf" data-sheet="nfp:${pid}-${g.id}" style="left:${x}%;top:${y}%;--tc:${cc};--tt:${lum(cc) > .62 ? '#111827' : '#fff'}"><span class="dot">${ph(pid)}${v != null ? `<i class="bdg ${mx ? 'mx' : ''}">${v}</i>` : ''}</span><span class="lb"><b>${esc(last(p.n))}</b><small>${role}${p.num != null ? ' · ' + p.num : ''}</small></span></button>`; };
    // defensiva arriba (de espaldas a su zona), ofensiva abajo; la línea de golpeo queda al centro
    const dvals = Dn.def.map(id => val(dfn, id, 'Defensive', 'tackles') || 0), dmx = Math.max(...dvals, 0), dd = (ids, xs, y, role) => ids.map((id, k) => dot(dfn, id, xs[k], y, val(dfn, id, 'Defensive', 'tackles') || 0, role || P(id).pos, (val(dfn, id, 'Defensive', 'tackles') || 0) === dmx)).join('');
    let h = dd(Dn.s, spread(Dn.s.length, 36, 64), 5.5) + dd(Dn.cb, spread(Dn.cb.length, 10, 90), 14.5) + dd(Dn.lb, spread(Dn.lb.length, Dn.lb.length > 3 ? 20 : 28, Dn.lb.length > 3 ? 80 : 72), 24.5) + dd(Dn.dl, spread(Dn.dl.length, 20, 80), 39);
    const oy = [[O.wr[0], 10, 56], [O.wr[1], 91, 63], [O.wr[2], 25, 63], [O.te, 76, 56]], omx = Math.max(...oy.map(o => o[0] ? val(att, o[0], 'Receiving', 'yards') || 0 : 0));
    h += oy.filter(o => o[0]).map(([id, x, y]) => dot(att, id, x, y, val(att, id, 'Receiving', 'yards') || 0, P(id).pos || 'WR', (val(att, id, 'Receiving', 'yards') || 0) === omx)).join('');
    h += ['T', 'G', 'C', 'G', 'T'].map((l, k) => `<span class="nfol" style="left:${36 + k * 7}%;top:56%">${l}</span>`).join('');
    if (O.qb) h += dot(att, O.qb, 50, 69, val(att, O.qb, 'Passing', 'yards'), 'QB', true);
    if (O.rb) h += dot(att, O.rb, 50, 83.5, val(att, O.rb, 'Rushing', 'yards'), P(O.rb).pos || 'RB', true);
    const stripes = Array.from({length:8}, (_, n) => `<rect x="0" y="${n * 100}" width="533" height="100" fill="var(${n % 2 ? '--gf-b' : '--gf-a'})"/>`).join('');
    let lines = ''; for (let n = 0; n <= 8; n++) { const yy = n * 100; lines += `<line x1="0" x2="533" y1="${yy}" y2="${yy}"/>`; }
    for (let n = 0; n < 40; n++) { const yy = n * 20; if (n % 5) lines += `<line x1="0" x2="12" y1="${yy}" y2="${yy}"/><line x1="521" x2="533" y1="${yy}" y2="${yy}"/><line x1="188" x2="198" y1="${yy}" y2="${yy}"/><line x1="335" x2="345" y1="${yy}" y2="${yy}"/>`; }
    const nums = [[100, 20], [200, 30], [300, 40], [500, 50], [600, 40], [700, 30]].map(([yy, n]) => `<text x="46" y="${yy}" transform="rotate(90 46 ${yy})">${n}</text><text x="487" y="${yy}" transform="rotate(-90 487 ${yy})">${n}</text>`).join('');
    return `<div class="blk cblk"><h3>Ofensiva de ${esc(T(att).s)} contra defensiva de ${esc(T(dfn).s)}</h3>
      <div class="tseg sm" style="margin:0 4px 10px">${[['L', g.a], ['R', g.h]].map(([s, t]) => `<button data-set="att=${s}" aria-pressed="${(c.att || 'L') === s}">${lg(t)}Ataca ${esc(T(t).s)}</button>`).join('')}</div>
      <div class="court2 gf"><svg viewBox="0 0 533 800" preserveAspectRatio="none" aria-hidden="true">${stripes}<g class="ln">${lines}</g><g class="yn">${nums}</g><line class="los" x1="0" x2="533" y1="400" y2="400"/></svg>
        <div class="ctag" style="top:10px">${lg(dfn)}${T(dfn).a}</div><div class="ctag" style="bottom:10px">${lg(att)}${T(att).a}</div><span class="nfoll" style="top:60.8%">Línea ofensiva</span>${h}</div>
      <div class="cap">El proveedor no marca titulares ni informa la línea ofensiva: se muestra a quienes más participaron. La etiqueta es yardas (ofensiva) o tacleadas (defensiva). Toca a un jugador para ver su ficha.</div>
      <button class="sharebtn" data-toast="La alineación se comparte como imagen, igual que en fútbol.">${shareIc}Compartir</button></div>`;
  }
  function injOf(g, tid) {
    const out = {inact:[], il:[]};
    for (const [pid, date, status, desc] of (N.X[g.id].inj[tid] || [])) {
      const tr = s => s.split(' - ').map(x => BODY[x.trim()] || x.trim()).join(' · '), [, mm, dd] = date.split('-').map(Number), since = `${dd} ${MES[mm - 1]}`;
      if (/Inactive for Week/i.test(desc)) out.inact.push({pid, why:/Coach's Decision/i.test(desc) ? 'Decisión del entrenador' : BODY[status] || status, inj:!/Coach's Decision/i.test(desc)});
      else if (status === 'I.L.') out.il.push({pid, tag:'Lesionados', why:tr(desc.replace(/^I\.L\.\s*-\s*/, '')), since});
      else { const ret = /Expected Return - Week (\d+)/i.exec(desc); out.il.push({pid, tag:status, why:tr(desc.split(' - ')[0]) + (ret ? ` · regreso esperado: semana ${ret[1]}` : ''), since}); }
    }
    return out;
  }
  function paneAlin(g, c) {
    const tid = c.lt === 'R' ? g.h : g.a, U = lineup(g, tid), all = everyone(g, tid), inj = injOf(g, tid);
    const main = (pid, grp, f) => (statOf(g, tid, grp, pid) || {})[f] || 0;
    const row = (pid, v, u, mx) => { const ls = lines(g, tid, pid);
      return `<button class="nfr" data-sheet="nfp:${pid}-${g.id}">${face(pid)}<span class="tx"><b>${esc(P(pid).n)}</b><small>${esc(subOf(pid))}</small><em>${esc(ls.map(l => l[1]).slice(0, 2).join(' · '))}</em>${mx ? `<span class="mt"><i style="width:${Math.max(3, v / mx * 100)}%"></i></span>` : ''}</span>${v != null ? `<span class="v">${v}<i>${u}</i></span>` : ''}</button>`; };
    const offV = pid => Math.max(main(pid, 'Passing', 'yards'), main(pid, 'Rushing', 'yards') + main(pid, 'Receiving', 'yards')), defV = pid => main(pid, 'Defensive', 'tackles');
    const sec = (title, sub, rows) => rows ? `<div class="pc"><div class="pch up"><b>${title}</b><span>${sub || ''}</span></div>${rows}</div>` : '';
    const offAll = all.filter(id => ['Passing', 'Rushing', 'Receiving'].some(grp => statOf(g, tid, grp, id))), offR = offAll.filter(id => !U.off.includes(id)).sort((a, b) => offV(b) - offV(a));
    const defAll = all.filter(id => statOf(g, tid, 'Defensive', id) && P(id).g === 'Defense'), defR = defAll.filter(id => !U.def.includes(id)).sort((a, b) => defV(b) - defV(a));
    const STG = ['Kicking', 'Punting', 'Kick_returns', 'Punt_returns'], STL = ['Patadas', 'Despejes', 'Regresos de patada', 'Regresos de despeje'];
    const st = all.filter(id => STG.some(grp => statOf(g, tid, grp, id))).sort((a, b) => STG.findIndex(grp => statOf(g, tid, grp, a)) - STG.findIndex(grp => statOf(g, tid, grp, b))), stx = all.filter(id => !offAll.includes(id) && !defAll.includes(id) && !st.includes(id));
    const omx = Math.max(...offAll.map(offV), 1), dmx = Math.max(...defAll.map(defV), 1);
    const stRow = pid => { const all2 = lines(g, tid, pid), sp = all2.filter(l => STL.includes(l[0])), ls = sp.length ? sp : all2; return `<button class="nfr" data-sheet="nfp:${pid}-${g.id}">${face(pid)}<span class="tx"><b>${esc(P(pid).n)}</b><small>${esc(subOf(pid))}</small><em>${esc(ls.map(l => l[1]).join(' · '))}</em></span></button>`; };
    const outRow = (x, sub) => `<button class="nfr out" data-sheet="nfp:${x.pid}-${g.id}">${face(x.pid)}<span class="tx"><b>${esc(P(x.pid).n)}</b><small>${esc(subOf(x.pid) || '—')}</small></span><span class="rsn ${x.inj === false ? 'dec' : ''}">${esc(sub)}</span></button>`;
    return `${field(g, c)}<div class="tseg">${[['L', g.a], ['R', g.h]].map(([s, t]) => `<button data-set="lt=${s}" aria-pressed="${(c.lt || 'L') === s}">${lg(t)}${esc(T(t).s)}</button>`).join('')}</div><div class="nfl" style="--c:var(${tid === g.a ? '--away' : '--home'})">
      ${sec('Ofensiva · titulares', 'yardas', U.off.map(id => row(id, offV(id), 'yd', omx)).join(''))}${sec('Ofensiva · rotación', '', offR.map(id => row(id, offV(id), 'yd', omx)).join(''))}
      ${sec('Defensiva · titulares', 'tacleadas', U.def.sort((a, b) => defV(b) - defV(a)).map(id => row(id, defV(id), 'tacl.', dmx)).join(''))}${sec('Defensiva · rotación', '', defR.map(id => row(id, defV(id), 'tacl.', dmx)).join(''))}
      ${sec('Equipos especiales', '', [...st, ...stx].map(stRow).join(''))}
      ${sec('No jugaron', `${inj.inact.length} inactivos`, inj.inact.map(x => outRow(x, x.why)).join(''))}${sec('Lista de lesionados', '', inj.il.map(x => outRow(x, x.why)).join(''))}</div>
      <div class="cap">Titulares por participación: los que más pases, acarreos, recepciones o tacleadas tuvieron. Inactivos y lesionados son los que informa el proveedor.</div>`;
  }

  /* ── Estadísticas de equipo ── */
  function drives(g, tid, tl) {
    const s = N.X[g.id].ts[tid], n = +s.yards.total_drives, ev = tl.ev.filter(e => e.team === tid && !isRet(e)), td = ev.filter(e => e.type === 'TD').length, fg = ev.filter(e => e.type === 'FG').length;
    const miss = rowsOf(g, tid, 'Kicking').reduce((a, r) => { const [m, at] = frac(r[1]['field goals']); return a + at - m; }, 0), punt = rowsOf(g, tid, 'Punting').reduce((a, r) => a + (r[1].total || 0), 0), [m4, a4] = frac(s.first_downs.fourth_down_efficiency);
    const parts = [['Touchdown', td, 'td'], ['Gol de campo', fg, 'fg'], ['Gol de campo fallado', miss, 'ms'], ['Despeje', punt, 'pu'], ['Balón perdido', s.turnovers.total, 'to'], ['4.ª fallada', a4 - m4, 'dn']];
    const rest = n - parts.reduce((a, p) => a + p[1], 0); if (rest > 0) parts.push(['Fin de mitad o de partido', rest, 'ot']);
    return {n, parts:parts.filter(p => p[1] > 0)};
  }
  function paneStats(g) {
    const x = N.X[g.id], a = x.ts[g.a], b = x.ts[g.h]; if (!a || !b) return `<div class="note"><b>Sin estadísticas.</b> El proveedor no tiene las estadísticas de este partido.</div>`;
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
    const ca = frac(a.passing.comp_att), cb = frac(b.passing.comp_att), sa = frac(a.passing.sacks_yards_lost), sb = frac(b.passing.sacks_yards_lost), pna = frac(a.penalties.total), pnb = frac(b.penalties.total);
    const fd = s => `${s.first_downs.passing} pase · ${s.first_downs.rushing} carrera${s.first_downs.from_penalties ? ` · ${s.first_downs.from_penalties} castigo` : ''}`;
    return `<div class="blk">${head}<h3>De dónde vinieron las yardas</h3>${yrow(g.a, a, '--away', c1)}${yrow(g.h, b, '--home', c2)}
        <div class="vs nfv"><b>${a.yards.yards_per_play}</b><span>Yardas por jugada</span><b>${b.yards.yards_per_play}</b></div><div class="vs nfv"><b>${a.plays.total}</b><span>Jugadas</span><b>${b.plays.total}</b></div></div>
      <div class="blk"><h3>Oportunidades</h3>${head}<div class="cmp nfo">${opp('3.ª oportunidad', a.first_downs.third_down_efficiency, b.first_downs.third_down_efficiency)}${opp('4.ª oportunidad', a.first_downs.fourth_down_efficiency, b.first_downs.fourth_down_efficiency)}${opp('Zona roja', a.red_zone.made_att, b.red_zone.made_att)}</div>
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
      return `<tr class="${seeds ? (n < 4 ? 'z1' : n < 7 ? 'z2' : '') : ''} ${seeds && n === 6 ? 'cut' : ''} ${hi.includes(+t) ? 'me' : ''}"><td>${n + 1}</td><td class="tn"><span>${lg(t)}<i>${esc(T(t).s)}</i></span></td><td>${s.w}</td><td>${s.l}</td><td>${s.t}</td><td>${pctOf(s).toFixed(3).replace(/^0/, '')}</td><td class="${df >= 0 ? 'up' : 'dn'}">${df > 0 ? '+' : ''}${df}</td><td>${stk(s.stk)}</td></tr>`; }).join('')}</table></div>`;
  }
  function paneTabla(g, c) {
    const hi = [g.a, g.h], cur = c.stand || T(g.h).conf, ids = Object.keys(N.ST).filter(t => N.T[t]), byPct = (a, b) => pctOf(N.ST[b]) - pctOf(N.ST[a]) || (N.ST[b].pf - N.ST[b].pa) - (N.ST[a].pf - N.ST[a].pa);
    let h = `<div class="tseg">${[['AFC', 'AFC'], ['NFC', 'NFC'], ['div', 'Divisiones']].map(([k, l]) => `<button data-set="stand=${k}" aria-pressed="${cur === k}">${l}</button>`).join('')}</div>`;
    if (cur === 'div') { const order = [T(g.h).conf, T(g.h).conf === 'AFC' ? 'NFC' : 'AFC'].flatMap(cf => ['Este', 'Norte', 'Sur', 'Oeste'].map(d => [cf, d])).sort((x, y) => hi.some(t => T(t).conf === y[0] && T(t).div === y[1]) - hi.some(t => T(t).conf === x[0] && T(t).div === x[1]));
      h += order.map(([cf, d]) => `<div class="subh">${cf} ${d}</div>${standRows(ids.filter(t => T(t).conf === cf && T(t).div === d).sort((a, b) => N.ST[a].pos - N.ST[b].pos), hi, false)}`).join(''); }
    else { const cf = ids.filter(t => T(t).conf === cur), champs = cf.filter(t => N.ST[t].pos === 1).sort(byPct), rest = cf.filter(t => N.ST[t].pos !== 1).sort(byPct);
      h += standRows([...champs, ...rest], hi, true) + `<div class="lg"><span><i style="background:var(--emerald)"></i>Campeones de división (1–4)</span><span><i style="background:var(--accent)"></i>Comodines (5–7)</span></div>`; }
    return h + `<div class="cap">Temporada ${N.season}. DIF: puntos a favor menos puntos en contra. Si la temporada terminara hoy, los siete primeros de cada conferencia irían a la postemporada.</div>`;
  }

  /* ── Pantalla del partido ── */
  function game(c) {
    const g = byId(c.id), tabs = [['resumen', 'Resumen'], ['alin', 'Alineaciones'], ['stats', 'Estadísticas'], ['tabla', 'Tabla']]; if (!tabs.some(t => t[0] === c.tab)) c.tab = 'resumen';
    const as = tot(g.aq), hs = tot(g.hq), lw = as > hs, rw = hs > as, i = iso(g), p = lp(i), cols4 = Math.max(4, g.hq.length);
    const row = (tid, q, oq, win) => `<tr class="${win ? '' : 'lose'}"><td class="tn">${lg(tid)}${T(tid).a}</td>${Array.from({length:cols4}, (_, k) => `<td class="${q[k] > oq[k] ? 'hi' : ''}">${q[k]}</td>`).join('')}<td class="tot">${tot(q)}</td></tr>`;
    const ls = `<div class="ls"><table><tr><th class="tn"></th>${Array.from({length:cols4}, (_, k) => `<th>${k < 4 ? k + 1 : 'TE'}</th>`).join('')}<th>T</th></tr>${row(g.a, g.aq, g.hq, lw)}${row(g.h, g.hq, g.aq, rw)}</table></div>`;
    const sidew = (k, l) => `<div class="sidew"><button class="side" data-toast="El perfil del equipo llega en un paso posterior.">${lg(k)}<b>${esc(T(k).n)}</b><small>${l}${rec(k) ? ' · ' + rec(k) : ''}</small></button><button class="fol bdg ${S.fo.has('af' + k) ? 'on' : ''}" data-nf="fol:${k}" aria-label="Seguir a ${esc(T(k).s)}">${S.fo.has('af' + k) ? '✓' : '+'}</button></div>`;
    const pane = {resumen:() => paneResumen(g), alin:() => paneAlin(g, c), stats:() => paneStats(g), tabla:() => paneTabla(g, c)}[c.tab]();
    return `<div class="view" style="${pair(g)}"><div class="top">${backBtn}<div class="tt"><button class="ttl" data-toast="La tabla y los líderes de la NFL llegan con la temporada completa.">${pic('lg_nfl')}<span>NFL · ${N.R[g.r].lab}</span></button>
        <div class="mini">${lg(g.a)}<span class="ms"><b>${as} – ${hs}</b><small>Final</small></span>${lg(g.h)}</div></div><button class="ib sm" data-toast="Se comparte el resultado como imagen.">${shareIc}</button></div>
      <div class="scroll"><div class="hero">${sidew(g.a, 'Visitante')}<div class="mid"><div class="big"><span class="${lw ? '' : 'lo'}">${as}</span><span class="d">–</span><span class="${rw ? '' : 'lo'}">${hs}</span></div><div class="st">Final${g.hq.length > 4 ? ' · TE' : ''} · ${p.d} ${MES[p.m]}</div></div>${sidew(g.h, 'Local')}</div>${ls}
        <div class="gtabs" role="tablist">${tabs.map(([k, l]) => `<button class="gt" role="tab" data-set="tab=${k}" aria-selected="${c.tab === k}">${l}</button>`).join('')}</div><div class="pane">${pane}</div></div></div>`;
  }
  /* Ficha del jugador (hoja): lo que da el proveedor de la persona y lo que hizo en el partido */
  function sheet(arg) {
    const [pid, gid] = arg.split('-').map(Number), g = byId(gid), p = P(pid), tid = teamOf(g, pid), ls = tid ? lines(g, tid, pid) : [], qb = tid && statOf(g, tid, 'Passing', pid);
    const tiles = [[p.age, 'años'], [p.h ? (p.h / 100).toFixed(2).replace('.', ',') + ' m' : null, 'estatura'], [p.w ? p.w + ' kg' : null, 'peso'], [p.exp === null && p.g ? 'Novato' : p.exp != null ? p.exp : null, p.exp === null ? 'primer año' : p.exp === 1 ? 'año en la liga' : 'años en la liga']].filter(t => t[0] != null);
    const body = `<div class="nfph">${face(pid, 'xl')}<span class="tx"><b>${esc(p.n)}</b><small>${tid ? lg(tid) + esc(T(tid).n) : ''}</small><small>${esc(subOf(pid))}</small></span></div>
      ${tiles.length ? `<div class="tiles c4">${tiles.map(([v, l]) => `<div class="tile"><b>${v}</b><span>${l}</span></div>`).join('')}</div>` : ''}
      ${p.col ? `<div class="kv" style="margin-top:10px"><span>Universidad</span><b>${esc(p.col)}</b></div>` : ''}
      <div class="k2">En este partido</div>${ls.length ? ls.map(l => kv(l[0], esc(l[1]))).join('') + (qb ? kv('Rating de pasador', rating(qb)) : '') : `<div class="cap">No jugó.</div>`}
      <button class="more" data-toast="El perfil completo del jugador llega en un paso posterior." style="display:block;width:100%;text-align:center;margin-top:10px;padding-bottom:0">Ver perfil ›</button>`;
    return {title:'Jugador', body};
  }
  function click(v) {
    const [k, a] = v.split(':');
    if (k === 'wk') { S.nwk = +a; render(); const sc = $('.scroll'); if (sc) sc.scrollTop = 0; return; }
    if (k === 'fol') { const key = 'af' + a, on = !S.fo.has(key); S.fo[on ? 'add' : 'delete'](key); return toast(on ? `Siguiendo a ${T(a).s}. Te avisaremos de sus partidos.` : `Dejaste de seguir a ${T(a).s}.`); }
  }
  function init() {                 // encabezado compacto al desplazar y lectura del flujo al tocar la gráfica
    const ph = $('#phone'), sc = $('.scroll', ph), top = $('.top', ph), c = cur();
    if (c && c.k === 'nflg' && sc && top) { const f = () => top.classList.toggle('compact', sc.scrollTop > 118); sc.addEventListener('scroll', f, {passive:true}); f(); }
    const el = $('#nfw'); if (!el || !FLOW) return; const {g, tl, x, W, L, R} = FLOW, tip = $('#nft'), ch = $('#nfc');
    const move = e => { const r = el.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * W; let t = Math.max(0, Math.min(tl.len, (px - L) / (W - L - R) * tl.len));
      const nearEv = tl.ev.map(v => [Math.abs(v.t - t), v]).sort((a, b) => a[0] - b[0])[0]; if (nearEv && nearEv[0] < 1.6) t = nearEv[1].t;
      const pv = tl.ev.filter(v => v.t <= t).slice(-1)[0], q = Math.min(tl.len > 60 ? 4 : 3, Math.floor(t / 15)), rem = (q > 3 ? tl.len - 60 : 15) - (t - q * 15), hit = nearEv && nearEv[0] < 1.6 ? nearEv[1] : null;
      ch.setAttribute('x1', x(t)); ch.setAttribute('x2', x(t)); tip.hidden = false;
      tip.innerHTML = `<b>${QN[q]} · ${mmss(Math.max(0, rem) * 60)}</b><span><i style="background:var(--away)"></i>${esc(T(g.a).s)}<em>${pv ? pv.as : 0}</em></span><span><i style="background:var(--home)"></i>${esc(T(g.h).s)}<em>${pv ? pv.hs : 0}</em></span>${hit ? `<span class="pl2">${esc(P(hit.pid).n)}: ${esc(playTxt(hit).main)}</span>` : ''}`;
      tip.style.left = Math.max(0, Math.min(r.width - 160, x(t) / W * r.width + (x(t) > W / 2 ? -168 : 10))) + 'px'; };
    el.addEventListener('pointermove', move); el.addEventListener('pointerdown', move);
    el.addEventListener('pointerleave', () => { tip.hidden = true; ch.setAttribute('x1', -9); ch.setAttribute('x2', -9); });
  }
  return {load:d => { N = d; }, ready:() => !!N, home, game, sheet, click, init, has:id => !!(N && byId(id) && N.X[id]),
    menu:() => { if (!N) return ''; const w = curWeek(); return ofWeek(w).some(g => stOf(g) === 'live') ? '● En vivo' : N.R[w].lab; }};
})();
