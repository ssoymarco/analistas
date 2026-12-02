let D, G, DR, TM, M = {};
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const MES = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
const DOW = ['DOM','LUN','MAR','MIÉ','JUE','VIE','SÁB'], DOWL = ['dom','lun','mar','mié','jue','vie','sáb'];
const ord = n => n + '.º';
const km = x => x == null ? '—' : String(Math.round(x * 10) / 10);

/* Estado. Los "momentos" mueven el reloj del prototipo para ver el inicio en distintos puntos del fin de semana. */
const BASE = {hoy:'2026-12-02T10:00:00-06:00', sab:'2026-11-28T10:30:00-06:00', dom:'2026-11-29T12:30:00-06:00'};
const S = {moment:'hoy', gp:null, menu:false, toast:'', nav:[], champ:'d', fd:new Set([10, 105]), ft:new Set([3]), t0:Date.now()};
const nowMs = () => Date.parse(BASE[S.moment]) + (Date.now() - S.t0);
const SPORTS = [['mio','⭐','Favoritos','Tus equipos de todos los deportes'],['fb','⚽','Fútbol',''],['bk','🏀','Básquetbol','NBA y LNBP'],['nfl','🏈','NFL',''],['f1','🏎️','F1','Fórmula 1'],['bb','⚾','Béisbol','']];

/* Horas: el proveedor da UTC; la app las muestra en la hora del teléfono. Aquí, centro de México (UTC−6). */
const loc = iso => new Date(Date.parse(iso) - 6 * 3600e3);
const hm = iso => { const d = loc(iso); let h = d.getUTCHours(); const m = d.getUTCMinutes(), p = h >= 12 ? 'pm' : 'am'; h = h % 12 || 12; return `${h}:${String(m).padStart(2, '0')} ${p}`; };
const dm = iso => { const d = loc(iso); return `${d.getUTCDate()} ${MES[d.getUTCMonth()]}`; };
const dwl = iso => DOWL[loc(iso).getUTCDay()];
function range(g) {
  const a = loc(g.S[0].d), b = loc(g.S[g.S.length - 1].d);
  return a.getUTCMonth() === b.getUTCMonth() ? `${a.getUTCDate()}–${b.getUTCDate()} ${MES[b.getUTCMonth()]}` : `${a.getUTCDate()} ${MES[a.getUTCMonth()]}–${b.getUTCDate()} ${MES[b.getUTCMonth()]}`;
}
function cdText(ms) {
  if (ms <= 0) return 'Por empezar';
  const s = Math.floor(ms / 1000), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), z = n => String(n).padStart(2, '0');
  return d ? `${d} d ${z(h)} h ${z(m)} min` : `${z(h)}:${z(m)}:${z(s % 60)}`;
}

/* Sesiones. El proveedor no da la hora de fin: se estima con la duración habitual (o el tiempo del ganador). */
const SN = {fp1:'Práctica 1', fp2:'Práctica 2', fp3:'Práctica 3', sq:'Clasificación sprint', spr:'Sprint', q:'Clasificación', race:'Carrera'};
const MIN = {fp1:60, fp2:60, fp3:60, sq:45, spr:35, q:62, race:105};
function dur(s) {
  let m = MIN[s.k];
  if ((s.k === 'race' || s.k === 'spr') && s.R && s.R[0] && /^\d+:\d+:\d+/.test(s.R[0][3] || '')) { const [h, mi] = s.R[0][3].split(':').map(Number); m = h * 60 + mi + 2; }
  else if (s.k === 'spr' && s.R && s.R[0] && /^\d+:\d+\./.test(s.R[0][3] || '')) m = +s.R[0][3].split(':')[0] + 2;
  return m * 60e3;
}
const start = s => Date.parse(s.d), end = s => start(s) + dur(s);
const stt = (s, t = nowMs()) => s.st === 'canc' ? 'canc' : t < start(s) ? 'sched' : t < end(s) ? 'live' : 'done';
const raceOf = g => g.S.find(s => s.k === 'race');
const rounds = () => G.filter(g => !g.x);
/* El Gran Premio "de la semana": el primero cuya carrera terminó hace menos de 36 horas o aún no se corre.
   Así el lunes sigue a la vista el resultado y desde el martes el inicio pasa al siguiente. */
const currentGP = (t = nowMs()) => rounds().find(g => end(raceOf(g)) + 36 * 3600e3 > t) || rounds().slice(-1)[0];
function gpState(g, t = nowMs()) {
  if (g.x) return 'canc';
  const st = g.S.map(s => stt(s, t));
  if (st.includes('live')) return 'live';
  if (st.every(x => x === 'done')) return 'done';
  if (st.some(x => x === 'done')) return 'on';
  return g === currentGP(t) ? 'week' : 'future';
}
const nextSession = (g, t = nowMs()) => g.S.find(s => stt(s, t) === 'sched');
const lastDone = (g, t = nowMs()) => [...g.S].reverse().find(s => stt(s, t) === 'done' && s.R && s.R.length);

/* Campeonato a cualquier fecha: se calcula con los resultados (coincide con el del proveedor punto por punto). */
const PTS = {race:[25,18,15,12,10,8,6,4,2,1], spr:[8,7,6,5,4,3,2,1]};
function table(t = nowMs()) {
  const key = Math.floor(t / 60e3); if (M.tk === key) return M.tab;
  const d = new Map(D.ST.d.map((x, i) => [x[0], {id:x[0], t:null, pts:0, wins:0, o:i}])), tm = new Map(D.ST.t.map((x, i) => [x[0], {id:x[0], pts:0, o:i}]));
  let left = 0, leftT = 0, races = 0;
  for (const g of rounds()) for (const s of g.S) {
    if (!PTS[s.k]) continue;
    if (stt(s, t) !== 'done' || !s.R) { left += PTS[s.k][0]; leftT += PTS[s.k][0] + PTS[s.k][1]; if (s.k === 'race') races++; continue; }
    for (const [id, team, pos, time] of s.R) {
      const e = d.get(id); if (!e) continue;
      if (team) e.t = team;
      const p = /^D/.test(time || '') ? 0 : PTS[s.k][pos - 1] || 0;
      e.pts += p; if (pos === 1 && s.k === 'race') e.wins++;
      if (team && tm.has(team)) tm.get(team).pts += p;
    }
  }
  const by = (a, b) => b.pts - a.pts || (b.wins || 0) - (a.wins || 0) || a.o - b.o;
  M.tk = key; M.tab = {d:[...d.values()].filter(e => e.t || e.pts).sort(by), t:[...tm.values()].sort(by), left, leftT, races};
  M.tab.d.forEach((e, i) => e.pos = i + 1); M.tab.t.forEach((e, i) => e.pos = i + 1);
  return M.tab;
}

/* Piezas */
const tcol = t => (TM[t] || {}).c || '#64748b';
const dv = (id, team, size) => { const p = DR[id] || {n:'?', a:'?'}; return `<span class="dv" style="--c:${tcol(team)}${size ? `;--s:${size}px` : ''}">${p.img ? `<img class="ph" src="img/d${id}.webp" alt="" loading="lazy">` : esc(p.a.slice(0, 2))}</span>`; };
const tlogo = t => `<img src="img/t${t}.webp" alt="" loading="lazy">`;
const tk = t => `<i class="tk" style="--c:${tcol(t)}"></i>`;
const liveB = `<span class="livebadge"><i></i>EN VIVO</span>`;
const chevR = `<span class="chv">›</span>`;
const backBtn = `<button class="ib bk" data-back="1" aria-label="Volver"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 5-7 7 7 7"/></svg></button>`;
const bellIc = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10.3 21a2 2 0 0 0 3.4 0"/></svg>`;
const NEXT_STEP = 'El detalle del Gran Premio y de cada sesión es el siguiente paso.';

function podium(s) {
  const p = n => { const r = s.R[n]; if (!r) return '<div></div>'; const x = DR[r[0]];
    return `<div class="p p${n + 1}">${dv(r[0], r[1])}<b>${esc(x.s)}</b><small>${n ? esc(r[3] || '') : esc((r[3] || '').replace(/\.\d+$/, ''))}</small><div class="stp">${n + 1}</div></div>`; };
  return `<div class="pod">${p(1)}${p(0)}${p(2)}</div>`;
}
function hero(g) {
  const st = gpState(g), n = rounds().length, nx = nextSession(g), ld = lastDone(g), race = raceOf(g), isCur = g === currentGP();
  const bd = st === 'live' ? `<span class="bdg lv">EN VIVO</span>` : st === 'done' ? `<span class="bdg">TERMINADO</span>` : st === 'on' ? `<span class="bdg wk">EN CURSO</span>` : isCur ? `<span class="bdg wk">ESTA SEMANA</span>` : `<span class="bdg">PRÓXIMAMENTE</span>`;
  let mid = '';
  if (st === 'done' && race.R) {
    mid = podium(race);
    if (race.fl) { const f = (race.fast || []).find(x => x[0] === race.fl[0]); mid += `<div class="flap">Vuelta rápida: <b>${esc(DR[race.fl[0]].s)} ${race.fl[1]}</b>${f ? ` · vuelta ${f[2]}` : ''}</div>`; }
  } else if (nx) {
    mid = `<div class="nxt"><div><small>SIGUE</small><b>${SN[nx.k]}</b><span>${dwl(nx.d)} ${dm(nx.d)} · ${hm(nx.d)}</span></div><div class="cd" data-cd="${start(nx)}">${cdText(start(nx) - nowMs())}</div></div>`;
    if (ld) mid += `<div class="flap">Lo último: <b>${SN[ld.k]}</b> · 1.º ${esc(DR[ld.R[0][0]].s)} ${bestOf(ld)}</div>`;
  }
  return `<button class="gpc" data-toast="${NEXT_STEP}">
    <div class="gpc-top"><span>RONDA ${g.r} DE ${n}${g.r === n ? ' · CIERRE DE TEMPORADA' : ''}</span>${bd}</div>
    <div class="gpc-main"><div class="gpc-tx"><div class="fl">${g.fl}</div><h2>${esc(g.full)}</h2><p>${esc(g.circ)} · ${range(g)}</p></div><img class="trk" src="img/c${g.cid}.webp" alt="Trazado de ${esc(g.circ)}"></div>
    ${mid}
    <div class="facts"><div><b>${g.C.laps || race.laps || '—'}</b><span>vueltas</span></div><div><b>${g.C.len ? g.C.len.toFixed(3) : '—'} km</b><span>por vuelta</span></div><div><b>${km(g.C.dist)} km</b><span>carrera</span></div></div>
    <span class="go">Ver Gran Premio ›</span></button>`;
}
const bestOf = s => s.k === 'q' || s.k === 'sq' ? (s.R[0][5] || s.R[0][4] || s.R[0][3] || '') : (s.R[0][3] || '').replace(/(\d+:\d+:\d+)\.\d+$/, '$1');
function sesRow(g, s, prevDay, isNext) {
  const st = stt(s), d = loc(s.d), day = d.getUTCDate(), main = s.k === 'race';
  let sub = '', right = '';
  if (st === 'done' && s.R && s.R.length) {
    sub = s.k === 'race' || s.k === 'spr' ? `${s.R[0][5]} vueltas · ${bestOf(s)}` : s.k === 'q' || s.k === 'sq' ? `Pole · ${bestOf(s)}` : `Mejor vuelta · ${bestOf(s)}`;
    right = `<span class="t3">${s.R.slice(0, 3).map(r => `<span>${tk(r[1])}${esc(DR[r[0]].a)}</span>`).join('')}</span>`;
  } else if (st === 'done') { sub = 'Terminada'; right = `<span class="tp">Sin datos</span>`; }
  else if (st === 'live') { sub = 'En pista ahora'; right = liveB; }
  else if (st === 'canc') { sub = 'Cancelada'; right = `<span class="tp">—</span>`; }
  else { sub = main ? `${g.C.laps || s.laps || ''} vueltas · ${km(g.C.dist)} km` : s.k === 'q' ? 'Q1, Q2 y Q3' : s.k === 'sq' ? 'SQ1, SQ2 y SQ3' : s.k === 'spr' ? 'Carrera corta' : '1 hora'; right = `<span class="tp">${hm(s.d)}</span>`; }
  return `<button class="ss ${main ? 'main' : ''} ${isNext ? 'next' : ''}" data-toast="${NEXT_STEP}"><div class="dd ${prevDay === day ? 'rep' : ''}"><span>${DOW[d.getUTCDay()]}</span><b>${day}</b></div>
    <div class="mm"><b>${SN[s.k]}${isNext ? '<span class="sig">SIGUE</span>' : ''}</b><small>${sub}</small></div>${right}</button>`;
}
function sessions(g) {
  const nx = nextSession(g); let pd = 0;
  return `<div class="sec"><div class="sec-h"><span class="fl">🗓️</span>Sesiones<span class="sp1"></span><small>Hora del centro de México</small></div>${g.S.map(s => { const h = sesRow(g, s, pd, s === nx && g === currentGP()); pd = loc(s.d).getUTCDate(); return h; }).join('')}</div>`;
}
/* Lo que está en juego: se deduce de la tabla y de los puntos que quedan por repartir. */
function chain(rows, left, from) {            // pilotos o equipos seguidos que aún pueden cambiar de lugar entre sí
  for (let i = from; i < Math.min(rows.length - 1, 10); i++) {
    if (rows[i].pts - rows[i + 1].pts > left) continue;
    let j = i + 1; while (j + 1 < rows.length && rows[j].pts - rows[j + 1].pts <= left && j - i < 3) j++;
    return rows.slice(i, j + 1);
  }
  return null;
}
const fight = c => c.length === 2 ? `Pelea por el ${ord(c[0].pos)} lugar` : `Pelea del ${ord(c[0].pos)} al ${ord(c[c.length - 1].pos)} lugar`;
function stakes() {
  const tb = table(); if (!tb.left) return '';
  const d = tb.d, t = tb.t, dn = e => DR[e.id].s, lead = d[0].pts - d[1].pts, leadT = t[0].pts - t[1].pts;
  const frD = c => c.map(e => `<div class="fr"><span class="ps">${ord(e.pos)}</span>${tk(e.t)}<span class="nm">${esc(dn(e))}<small>${esc((TM[e.t] || {}).n || '')}</small></span><span class="pts">${e.pts}</span><span class="df">${e === c[0] ? 'pts' : '−' + (c[0].pts - e.pts)}</span></div>`).join('');
  const frT = c => c.map(e => `<div class="fr"><span class="ps">${ord(e.pos)}</span>${tk(e.id)}<span class="nm">${esc(TM[e.id].n)}</span><span class="pts">${e.pts}</span><span class="df">${e === c[0] ? 'pts' : e.pts === c[0].pts ? '=' : '−' + (c[0].pts - e.pts)}</span></div>`).join('');
  const dDone = lead > tb.left, tDone = leadT > tb.leftT, cD = chain(d, tb.left, dDone ? 1 : 0), cT = chain(t, tb.leftT, tDone ? 1 : 0);
  let h = `<div class="it"><span class="k">Pilotos</span><p>${dDone ? `<b>${esc(dn(d[0]))} ya es campeón.</b> Le saca ${lead} puntos a ${esc(dn(d[1]))} y solo ${tb.left === 25 ? 'quedan 25' : 'quedan ' + tb.left}.` : `<b>El título sigue abierto.</b> Quedan ${tb.left} puntos por repartir.`}</p>${cD ? `<span class="k">${cD[0].pos > 1 ? fight(cD) : 'Pelea por el título'}</span>${frD(cD)}` : ''}</div>`;
  h += `<div class="it"><span class="k">Constructores</span><p>${tDone ? `<b>${esc(TM[t[0].id].n)} ya es campeón.</b> Ventaja de ${leadT} puntos; un equipo suma como máximo ${tb.leftT}.` : `<b>El título de equipos sigue abierto.</b>`}</p>${cT ? `<span class="k">${fight(cT)}</span>${frT(cT)}` : ''}</div>`;
  return `<div class="blk"><h3>Lo que está en juego · ${tb.races === 1 ? 'queda 1 carrera' : `quedan ${tb.races} carreras`}</h3><div class="stk">${h}</div></div>`;
}
function champBlock() {
  const tb = table(), isD = S.champ === 'd', rows = (isD ? tb.d : tb.t).slice(0, 5), top = rows[0], left = isD ? tb.left : tb.leftT, done = top.pts - rows[1].pts > left;
  const r = e => isD
    ? `<button class="chr ${e.pos === 1 ? 'l1' : ''}" data-toast="Los perfiles de piloto y equipo llegan en un paso posterior."><span class="ps">${e.pos}</span>${dv(e.id, e.t)}<span class="tx"><b>${esc(DR[e.id].n)}${e.pos === 1 && done ? ' 🏆' : ''}</b><small>${tk(e.t)} ${esc((TM[e.t] || {}).n || '—')}${e.wins ? ` · ${e.wins} ${e.wins === 1 ? 'victoria' : 'victorias'}` : ''}</small></span><span class="pts">${e.pts}</span><span class="df">${e.pos === 1 ? '' : '−' + (top.pts - e.pts)}</span></button>`
    : `<button class="chr ${e.pos === 1 ? 'l1' : ''}" data-toast="Los perfiles de piloto y equipo llegan en un paso posterior."><span class="ps">${e.pos}</span><span class="lg">${tlogo(e.id)}</span><span class="tx"><b>${esc(TM[e.id].n)}${e.pos === 1 && done ? ' 🏆' : ''}</b><small>${tb.d.filter(x => x.t === e.id).slice(0, 2).map(x => esc(DR[x.id].s)).join(' · ')}</small></span><span class="pts">${e.pts}</span><span class="df">${e.pos === 1 ? '' : '−' + (top.pts - e.pts)}</span></button>`;
  return `<div class="pc"><div class="pcp"><div class="tseg"><button data-champ="d" aria-pressed="${isD}">Pilotos</button><button data-champ="t" aria-pressed="${!isD}">Constructores</button></div></div>
    <div class="chh"><span></span><span>PTS</span><span>DIF</span></div>${rows.map(r).join('')}<button class="more" data-toast="El campeonato completo (pilotos y constructores) es un paso posterior." style="display:block;width:100%;text-align:center">Ver campeonato completo ›</button></div>`;
}
function mine(g) {
  const tb = table(), ld = lastDone(g), lab = ld ? SN[ld.k] : '';
  const drv = [...S.fd].map(id => { const e = tb.d.find(x => x.id === id) || {pts:0, pos:'—', t:null}, r = ld && ld.R.find(x => x[0] === id), out = r && /^D/.test(r[3] || '');
    return `<button class="my" data-toast="Los perfiles de piloto y equipo llegan en un paso posterior.">${dv(id, e.t, 38)}<span class="tx"><b>${esc(DR[id].n)}</b><small>${tk(e.t)} ${esc((TM[e.t] || {}).n || '—')} · ${ord(e.pos)} del campeonato, ${e.pts} pts</small></span>
      <span class="rs">${r ? `<b>${out ? esc(r[3]) : ord(r[2])}</b><small>${lab}</small>` : ld ? `<b>—</b><small>${lab}</small>` : ''}</span></button>`; }).join('');
  const tms = [...S.ft].map(id => { const e = tb.t.find(x => x.id === id), rs = ld ? ld.R.filter(x => x[1] === id).map(x => /^D/.test(x[3] || '') ? x[3] : ord(x[2])) : [];
    return `<button class="my" data-toast="Los perfiles de piloto y equipo llegan en un paso posterior."><span class="lg">${tlogo(id)}</span><span class="tx"><b>${esc(TM[id].n)}</b><small>${ord(e.pos)} de constructores, ${e.pts} pts</small></span>
      <span class="rs">${rs.length ? `<b>${rs.join(' y ')}</b><small>${lab}</small>` : ''}</span></button>`; }).join('');
  return `<div class="slabel">Tus pilotos y equipos<span class="eg">ejemplo</span></div><div class="pc">${drv}${tms}</div>`;
}
function lastYear(g) {
  if (!g.prev) return '';
  const p = g.prev, rec = g.C.rec;
  return `<div class="blk"><h3>El año pasado aquí · ${p.y}</h3>
    ${p.pod.map((id, n) => `<div class="kv"><span>${ord(n + 1)}</span><b>${esc(DR[id].n)}</b></div>`).join('')}
    ${p.pole ? `<div class="kv"><span>Pole</span><b>${esc(DR[p.pole[0]].n)} · ${p.pole[1]}</b></div>` : ''}
    ${rec ? `<div class="kv"><span>Récord de vuelta</span><b>${rec.time} · ${esc(rec.driver)} (${rec.year})</b></div>` : ''}
    ${g.C.first ? `<div class="kv"><span>Primer Gran Premio</span><b>${g.C.first}</b></div>` : ''}</div>`;
}
function otherGP(g) {
  const rs = rounds(), i = rs.indexOf(g), cur = currentGP(), st = gpState(g);
  const cardG = (o, lab) => { const race = raceOf(o), done = stt(race) === 'done' && race.R, w = done ? race.R[0] : null;
    return `<div class="slabel">${lab}</div><div class="pc"><button class="ogp" data-gp="${G.indexOf(o)}"><span class="f">${o.fl}</span><span class="tx"><b>${esc(o.n)}</b><small>Ronda ${o.r} · ${range(o)}</small></span>
      <span class="rt">${w ? `${dv(w[0], w[1], 28)}Ganó ${esc(DR[w[0]].s)}` : `<span class="cd" data-cd="${start(o.S[0])}">${cdText(start(o.S[0]) - nowMs())}</span>`}${chevR}</span></button></div>`; };
  let h = '';
  if (st !== 'done' && i > 0) h += cardG(rs[i - 1], 'Gran Premio anterior');
  if (st === 'done' && rs[i + 1]) h += cardG(rs[i + 1], 'Siguiente Gran Premio');
  if (g !== cur && Math.abs(rs.indexOf(cur) - i) > 1) h += cardG(cur, 'Gran Premio de la semana');
  return h;
}

/* ── Inicio de F1 ── */
function home() {
  const g = G[S.gp], cur = currentGP(), st = gpState(g), sp = SPORTS.find(s => s[0] === 'f1');
  const strip = rounds().map(o => { const i = G.indexOf(o), s = gpState(o);
    return `<button class="gpt ${o === cur ? 'cur' : ''} ${s === 'done' ? 'past' : ''}" data-gp="${i}" aria-pressed="${S.gp === i}"><span class="w">${o === cur ? (s === 'done' ? 'ÚLTIMO' : 'ESTA SEMANA') : range(o)}</span><span class="f">${o.fl}</span><span class="c">${esc(o.n)}</span></button>`; }).join('');
  let body = hero(g) + sessions(g);
  if (g === cur) body += stakes();
  body += mine(g);
  body += `<div class="slabel">Campeonato${g !== cur && st === 'done' ? ' · hoy' : ''}</div>` + champBlock();
  if (st !== 'done') body += lastYear(g);
  body += otherGP(g);
  return `<div class="view">
    <div class="hdr"><button class="hdr-b" data-menu="toggle" aria-expanded="${S.menu}" aria-haspopup="true"><span class="chip-ic">${sp[1]}</span><span class="hdr-t">${sp[2]}</span><svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></button>
      <div class="hdr-r"><span class="streak">12 🔥</span><span class="rbtn">${bellIc}</span>
        <button class="rbtn" data-toast="La búsqueda dentro de F1 encuentra pilotos, equipos y Grandes Premios." aria-label="Buscar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg></button></div></div>
    <div class="gps"><div class="gps-s" id="gps">${strip}</div>
      <button class="cal" data-go="cal" aria-label="Calendario de la temporada"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg></button></div>
    <div class="scroll"><div class="list" style="padding-top:0">${body}</div></div>${bottomTabs()}${S.menu ? sportMenu() : ''}
  </div>`;
}
function sportMenu() {
  const cur = currentGP(), st = gpState(cur);
  const rows = SPORTS.map(([k, e, l, sub]) => {
    const on = k === 'f1', rt = on ? (st === 'live' ? '● En vivo' : st === 'done' ? 'Terminó el Gran Premio' : 'Gran Premio esta semana') : k === 'bb' ? 'Pronto' : '';
    return `<button class="mi ${k === 'bb' ? 'soon' : ''}" data-sport="${k}" aria-current="${on}"><span class="e">${e}</span><span class="tx"><b>${l}</b>${sub ? `<small>${sub}</small>` : ''}</span><span class="rt ${on && st === 'live' ? 'lv' : ''}">${rt}</span>${on ? '<svg class="ck" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5 9-10"/></svg>' : ''}</button>`;
  }).join('');
  return `<button class="scrim" data-menu="close" aria-label="Cerrar menú"></button><div class="menu" role="menu">${rows}<button class="mi-foot" data-menu="edit">Elegir qué deportes aparecen aquí</button></div>`;
}
function bottomTabs() {
  const ic = {Partidos:'<path d="M4 6h16M4 12h16M4 18h10"/>', Siguiendo:'<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.200 9.500l6.100-.9z"/>',
    Noticias:'<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 9h8M8 13h8M8 17h5"/>', Perfil:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.600-7 8-7s8 3 8 7"/>'};
  return `<div class="tabs">${Object.keys(ic).map((k, n) => `<div class="tab ${n ? '' : 'on'}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ic[k]}</svg>${k}</div>`).join('')}</div>`;
}

/* ── Calendario de la temporada ── */
function calendar() {
  const cur = currentGP(), rs = rounds(), run = rs.filter(g => gpState(g) === 'done').length, spr = rs.filter(g => g.S.some(s => s.k === 'spr')).length;
  const row = g => { const i = G.indexOf(g), st = gpState(g), race = raceOf(g), w = st === 'done' && race.R ? race.R[0] : null, hasS = g.S.some(s => s.k === 'spr');
    const rt = g.x ? `<span class="tp">Cancelado</span>` : w ? `<span class="wn">${dv(w[0], w[1])}${esc(DR[w[0]].s)}</span>` : st === 'live' ? liveB : `<span class="tp">${dwl(race.d)} ${hm(race.d)}</span>`;
    return `<button class="cr ${g.x ? 'x' : ''} ${g === cur ? 'cur' : ''}" ${g.x ? `data-toast="Este Gran Premio se canceló. El proveedor lo sigue listando con estado «Cancelled»."` : `data-gp="${i}"`}><span class="rn">${g.r || '–'}</span><span class="f">${g.fl}</span>
      <span class="tx"><b>${esc(g.n)}${hasS ? '<span class="spt">SPRINT</span>' : ''}</b><small>${esc(g.city)} · ${range(g)}</small></span>${rt}</button>`; };
  return `<div class="view"><div class="top">${backBtn}<div class="ttl">🏎️ Calendario ${D.season}</div><span class="ib"></span></div>
    <div class="scroll"><div class="calh">${rs.length} Grandes Premios · ${run} corridos · ${spr} con sprint · 2 cancelados</div><div class="list" style="padding-top:0"><div class="sec">${G.map(row).join('')}</div></div></div></div>`;
}

/* ── Render y eventos ── */
let toastTimer;
const cur = () => S.nav[S.nav.length - 1];
function render(keep) {
  const ph = $('#phone'), sc = keep && $('.scroll', ph) ? $('.scroll', ph).scrollTop : 0, gx = keep && $('#gps') ? $('#gps').scrollLeft : null, c = cur();
  ph.innerHTML = (c ? ({cal:calendar})[c.k](c) : home()) + (S.toast ? `<div class="toast" role="status">${esc(S.toast)}</div>` : '');
  if (keep && $('.scroll', ph)) $('.scroll', ph).scrollTop = sc;
  const gs = $('#gps'); if (gs) { const b = $('[aria-pressed="true"]', gs); gs.scrollLeft = gx != null ? gx : b ? b.offsetLeft - gs.offsetLeft - (gs.clientWidth - b.offsetWidth) / 2 : 0; }
  document.querySelectorAll('#moment button').forEach(b => b.setAttribute('aria-pressed', b.dataset.moment === S.moment));
}
function toast(msg) { S.toast = msg; render(true); clearTimeout(toastTimer); toastTimer = setTimeout(() => { S.toast = ''; render(true); }, 2800); }
document.addEventListener('click', e => {
  const b = e.target.closest('[data-toast],[data-go],[data-gp],[data-back],[data-moment],[data-sport],[data-menu],[data-champ]'); if (!b || !D) return;
  const d = b.dataset;
  if (d.toast) return toast(d.toast);
  if (d.moment) { S.t0 = Date.now(); S.moment = d.moment; S.nav = []; M = {}; S.gp = G.indexOf(currentGP()); return render(); }
  if (d.menu) { if (d.menu === 'edit') { S.menu = false; return toast('Aquí eliges qué deportes sigues. Quien solo sigue fútbol no ve los demás.'); } S.menu = d.menu === 'toggle' ? !S.menu : false; return render(true); }
  if (d.sport) { S.menu = false; return d.sport === 'f1' ? render(true) : toast(d.sport === 'mio' ? 'Cómo entra F1 en Favoritos es un paso posterior de este prototipo.' : 'Este prototipo se centra en F1. Fútbol y NBA viven en el prototipo multideporte.'); }
  if (d.champ) { S.champ = d.champ; return render(true); }
  if (d.gp) { const was = S.gp; S.gp = +d.gp; S.nav = []; render(); if (was !== S.gp) $('.scroll').scrollTop = 0; return; }
  if (d.back) { S.nav.pop(); return render(); }
  if (d.go) { S.nav.push({k:d.go}); return render(); }
});
setInterval(() => document.querySelectorAll('[data-cd]').forEach(el => { el.textContent = cdText(+el.dataset.cd - nowMs()); }), 1000);
$('#phone').innerHTML = '<div class="empty"><b>Cargando la temporada…</b></div>';
fetch('data.json').then(r => r.json()).then(d => { D = d; G = d.G; DR = d.D; TM = d.T; S.gp = G.indexOf(currentGP()); render(); })
  .catch(() => { $('#phone').innerHTML = '<div class="empty"><b>No se pudieron cargar los datos</b>Vuelve a abrir la página.</div>'; });
