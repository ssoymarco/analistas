let D, G, DR, TM, M = {};
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const MES = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
const DOW = ['DOM','LUN','MAR','MIÉ','JUE','VIE','SÁB'], DOWL = ['dom','lun','mar','mié','jue','vie','sáb'];
const ord = n => n + '.º', orda = n => n + '.ª';
const km = x => x == null ? '—' : String(Math.round(x * 10) / 10);

/* Estado. Los "momentos" mueven el reloj del prototipo para ver el inicio en distintos puntos del fin de semana. */
const BASE = {hoy:'2026-12-02T10:00:00-06:00', sab:'2026-11-28T10:30:00-06:00', dom:'2026-11-29T12:30:00-06:00'};
const TZN = {'America/Mexico_City':'Ciudad de México', 'America/Tijuana':'Tijuana', 'America/Sao_Paulo':'São Paulo'};
const S = {moment:'hoy', tz:'America/Mexico_City', gp:null, menu:false, sheet:null, toast:'', nav:[], champ:'d', pick:'d',
  fd:new Set([10, 105]), ft:new Set([3]), gf:{}, all:false, votes:{}, t0:Date.now()};
const nowMs = () => Date.parse(BASE[S.moment]) + (Date.now() - S.t0);
const SPORTS = [['mio','⭐','Favoritos','Tus equipos de todos los deportes'],['fb','⚽','Fútbol',''],['bk','🏀','Básquetbol','NBA y LNBP'],['nfl','🏈','NFL',''],['f1','🏎️','F1','Fórmula 1'],['bb','⚾','Béisbol','']];

/* Horas: el proveedor da UTC y la app las muestra en la zona del teléfono (aquí se puede cambiar arriba para probar). */
const fmtc = {}, WD = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
function lp(iso) {
  const f = fmtc[S.tz] || (fmtc[S.tz] = new Intl.DateTimeFormat('en-US', {timeZone:S.tz, hourCycle:'h23', year:'numeric', month:'numeric', day:'numeric', hour:'numeric', minute:'numeric', weekday:'short'}));
  const o = {}; for (const p of f.formatToParts(new Date(iso))) o[p.type] = p.value;
  return {m:+o.month - 1, d:+o.day, h:+o.hour % 24, mi:+o.minute, w:WD.indexOf(o.weekday)};
}
const hm = iso => { const p = lp(iso), h = p.h % 12 || 12; return `${h}:${String(p.mi).padStart(2, '0')} ${p.h >= 12 ? 'pm' : 'am'}`; };
const dm = iso => { const p = lp(iso); return `${p.d} ${MES[p.m]}`; };
const dwl = iso => DOWL[lp(iso).w];
function range(g) {
  const a = lp(g.S[0].d), b = lp(g.S[g.S.length - 1].d);
  return a.m === b.m ? `${a.d}–${b.d} ${MES[b.m]}` : `${a.d} ${MES[a.m]}–${b.d} ${MES[b.m]}`;
}
function cdText(ms) {
  if (ms <= 0) return 'Por empezar';
  const s = Math.floor(ms / 1000), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), z = n => String(n).padStart(2, '0');
  return d ? `${d} d ${z(h)} h ${z(m)} min` : `${z(h)}:${z(m)}:${z(s % 60)}`;
}

/* Sesiones. El proveedor no da la hora de fin: se estima con la duración habitual (o el tiempo del ganador). */
const SN = {fp1:'Práctica 1', fp2:'Práctica 2', fp3:'Práctica 3', sq:'Clasificación sprint', spr:'Sprint', q:'Clasificación', race:'Carrera'};
const SNS = {fp1:'Práctica 1', fp2:'Práctica 2', fp3:'Práctica 3', sq:'Clasif. sprint', spr:'Sprint', q:'Clasificación', race:'Carrera'};
const MIN = {fp1:60, fp2:60, fp3:60, sq:45, spr:35, q:62, race:105};
const out = r => /^D/.test(r[3] || '');                 // DNF, DNS, DSQ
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
const hasRes = s => stt(s) === 'done' && s.R && s.R.length;
const lastDone = g => [...g.S].reverse().find(hasRes);

/* Campeonato a cualquier fecha: se calcula con los resultados (coincide con el del proveedor punto por punto). */
const PTS = {race:[25,18,15,12,10,8,6,4,2,1], spr:[8,7,6,5,4,3,2,1]};
const ptsOf = (s, r) => out(r) ? 0 : PTS[s.k][r[2] - 1] || 0;
function tableAt(t) {
  const d = new Map(D.ST.d.map((x, i) => [x[0], {id:x[0], t:null, pts:0, wins:0, o:i}])), tm = new Map(D.ST.t.map((x, i) => [x[0], {id:x[0], pts:0, o:i}]));
  let left = 0, leftT = 0, races = 0;
  for (const g of rounds()) for (const s of g.S) {
    if (!PTS[s.k]) continue;
    if (t < end(s) || !s.R) { left += PTS[s.k][0]; leftT += PTS[s.k][0] + PTS[s.k][1]; if (s.k === 'race') races++; continue; }
    for (const r of s.R) {
      const e = d.get(r[0]); if (!e) continue;
      if (r[1]) e.t = r[1];
      const p = ptsOf(s, r); e.pts += p; if (r[2] === 1 && s.k === 'race') e.wins++;
      if (r[1] && tm.has(r[1])) tm.get(r[1]).pts += p;
    }
  }
  const by = (a, b) => b.pts - a.pts || (b.wins || 0) - (a.wins || 0) || a.o - b.o;
  const tab = {d:[...d.values()].filter(e => e.t || e.pts).sort(by), t:[...tm.values()].sort(by), left, leftT, races};
  tab.d.forEach((e, i) => e.pos = i + 1); tab.t.forEach((e, i) => e.pos = i + 1);
  return tab;
}
function table() { const key = S.moment + Math.floor(nowMs() / 60e3); if (M.tk !== key) { M.tk = key; M.tab = tableAt(nowMs()); } return M.tab; }

/* Avisos: se puede seguir un solo Gran Premio y elegir sesión por sesión. */
const DEF = ['q', 'sq', 'spr', 'race'];
const gset = i => S.gf[i] || (S.all ? new Set(G[i].S.map(s => s.k).filter(k => DEF.includes(k))) : new Set());
const gOn = i => gset(i).size > 0;

/* Piezas */
const tcol = t => (TM[t] || {}).c || '#64748b';
const dv = (id, team, size) => { const p = DR[id] || {n:'?', a:'?'}; return `<span class="dv" style="--c:${tcol(team)}${size ? `;--s:${size}px` : ''}">${p.img ? `<img class="ph" src="img/d${id}.webp" alt="" loading="lazy">` : esc(p.a.slice(0, 2))}</span>`; };
const tlogo = t => `<img src="img/t${t}.webp" alt="" loading="lazy">`;
const tk = t => `<i class="tk" style="--c:${tcol(t)}"></i>`;
const tname = t => (TM[t] || {}).n || '—';
const liveB = `<span class="livebadge"><i></i>EN VIVO</span>`;
const chevR = `<span class="chv">›</span>`;
const backBtn = `<button class="ib bk" data-back="1" aria-label="Volver"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 5-7 7 7 7"/></svg></button>`;
const bellPath = `<path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10.3 21a2 2 0 0 0 3.4 0"/>`;
const bellIc = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${bellPath}</svg>`;
const bell = (on, attr, label) => `<button class="bl ${on ? 'on' : ''}" ${attr} aria-pressed="${!!on}" aria-label="${label}"><svg viewBox="0 0 24 24" fill="${on ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${bellPath}</svg></button>`;
const shareIc = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V4M8 8l4-4 4 4M5 13v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/></svg>`;
const sw = (on, attr, label) => `<button class="sw" role="switch" aria-checked="${!!on}" ${attr} aria-label="${label}"><i></i></button>`;
const PROFILE = 'Los perfiles de piloto y equipo llegan en un paso posterior.';
const gapTxt = s => s ? s.replace(/^\+/, '+').replace(' lap', s.startsWith('+1 ') ? ' vuelta' : ' vueltas') : '';
const bestOf = s => s.k === 'q' || s.k === 'sq' ? (s.R[0][5] || s.R[0][4] || s.R[0][3] || '') : (s.R[0][3] || '').replace(/(\d+:\d+:\d+)\.\d+$/, '$1');

function podium(s) {
  const p = n => { const r = s.R[n]; if (!r) return '<div></div>'; const x = DR[r[0]];
    return `<div class="p p${n + 1}">${dv(r[0], r[1])}<b>${esc(x.s)}</b><small>${n ? esc(r[3] || '') : esc((r[3] || '').replace(/\.\d+$/, ''))}</small><div class="stp">${n + 1}</div></div>`; };
  return `<div class="pod">${p(1)}${p(0)}${p(2)}</div>`;
}
function gpMid(g) {                  // lo que cambia según el momento: cuenta regresiva, lo último o el podio
  const st = gpState(g), nx = nextSession(g), ld = lastDone(g), race = raceOf(g);
  if (st === 'done' && race.R) {
    let h = podium(race);
    if (race.fl) { const f = (race.fast || []).find(x => x[0] === race.fl[0]); h += `<div class="flap">Vuelta rápida: <b>${esc(DR[race.fl[0]].s)} ${race.fl[1]}</b>${f ? ` · vuelta ${f[2]}` : ''}</div>`; }
    return h;
  }
  if (!nx) return '';
  return `<div class="nxt"><div><small>SIGUE</small><b>${SN[nx.k]}</b><span>${dwl(nx.d)} ${dm(nx.d)} · ${hm(nx.d)}</span></div><div class="cd" data-cd="${start(nx)}">${cdText(start(nx) - nowMs())}</div></div>`
    + (ld ? `<div class="flap">Lo último: <b>${SN[ld.k]}</b> · 1.º ${esc(DR[ld.R[0][0]].s)} ${bestOf(ld)}</div>` : '');
}
function badge(g) {
  const st = gpState(g);
  return st === 'live' ? `<span class="bdg lv">EN VIVO</span>` : st === 'done' ? `<span class="bdg">TERMINADO</span>` : st === 'on' ? `<span class="bdg wk">EN CURSO</span>` : g === currentGP() ? `<span class="bdg wk">ESTA SEMANA</span>` : `<span class="bdg">PRÓXIMAMENTE</span>`;
}
const gpBell = g => gpState(g) === 'done' ? '' : bell(gOn(G.indexOf(g)), `data-sheet="bell:${G.indexOf(g)}"`, 'Avisos de este Gran Premio');
function hero(g) {
  const n = rounds().length, i = G.indexOf(g), race = raceOf(g);
  return `<div class="gpc">
    <div class="gpc-top"><span>RONDA ${g.r} DE ${n}${g.r === n ? ' · CIERRE DE TEMPORADA' : ''}</span><span class="gr">${badge(g)}${gpBell(g)}</span></div>
    <div class="gpc-main"><button class="gpc-tx" data-go="gp:${i}"><div class="fl">${g.fl}</div><h2>${esc(g.full)}</h2><p>${esc(g.circ)} · ${range(g)}</p></button>
      <button class="trkb" data-sheet="trk:${i}" aria-label="Ampliar el trazado"><img class="trk" src="img/c${g.cid}.webp" alt="Trazado de ${esc(g.circ)}"><span class="zm">⤢</span></button></div>
    <button class="gpm" data-go="gp:${i}">${gpMid(g)}</button>
    <div class="facts"><div><b>${g.C.laps || race.laps || '—'}</b><span>vueltas</span></div><div><b>${g.C.len ? g.C.len.toFixed(3) : '—'} km</b><span>por vuelta</span></div><div><b>${km(g.C.dist)} km</b><span>carrera</span></div></div>
    <button class="go" data-go="gp:${i}">Ver Gran Premio ›</button></div>`;
}
function sesRow(g, s, prevDay, isNext) {
  const st = stt(s), p = lp(s.d), main = s.k === 'race', i = G.indexOf(g);
  let sub = '', right = '';
  if (st === 'done' && s.R && s.R.length) {
    sub = s.k === 'race' || s.k === 'spr' ? `${s.R[0][5]} vueltas · ${bestOf(s)}` : s.k === 'q' || s.k === 'sq' ? `Pole · ${bestOf(s)}` : `Mejor vuelta · ${bestOf(s)}`;
    right = `<span class="t3">${s.R.slice(0, 3).map(r => `<span>${tk(r[1])}${esc(DR[r[0]].a)}</span>`).join('')}</span>`;
  } else if (st === 'done') { sub = 'Terminada'; right = `<span class="tp">Sin datos</span>`; }
  else if (st === 'live') { sub = 'En pista ahora'; right = liveB; }
  else if (st === 'canc') { sub = 'Cancelada'; right = `<span class="tp">—</span>`; }
  else { sub = main ? `${g.C.laps || s.laps || ''} vueltas · ${km(g.C.dist)} km` : s.k === 'q' ? 'Q1, Q2 y Q3' : s.k === 'sq' ? 'SQ1, SQ2 y SQ3' : s.k === 'spr' ? 'Carrera corta' : '1 hora'; right = `<span class="tp">${hm(s.d)}</span>`; }
  return `<div class="ss ${main ? 'main' : ''} ${isNext ? 'next' : ''}"><button class="ssm" data-go="gp:${i}:${s.k}"><div class="dd ${prevDay === p.d ? 'rep' : ''}"><span>${DOW[p.w]}</span><b>${p.d}</b></div>
    <div class="mm"><b>${SN[s.k]}${isNext ? '<span class="sig">SIGUE</span>' : ''}</b><small>${sub}</small></div>${right}</button>${st === 'sched' ? bell(gset(i).has(s.k), `data-sbell="${i}:${s.k}"`, `Avisarme de ${SN[s.k]}`) : ''}</div>`;
}
function sessions(g) {
  const nx = nextSession(g); let pd = 0;
  return `<div class="sec"><div class="sec-h"><span class="fl">🗓️</span>Sesiones<span class="sp1"></span><small>Tu hora · ${TZN[S.tz]}</small></div>${g.S.map(s => { const h = sesRow(g, s, pd, s === nx && g === currentGP()); pd = lp(s.d).d; return h; }).join('')}</div>`;
}
/* Lo que está en juego: se deduce de la tabla y de los puntos que quedan por repartir.
   Primero los lugares ya asegurados (nadie los alcanza ni pueden subir) y luego la primera pelea abierta. */
function split(rows, left) {
  let i = 0; while (i < Math.min(rows.length - 1, 10) && rows[i].pts - rows[i + 1].pts > left) i++;
  if (i >= Math.min(rows.length - 1, 10)) return {locked:rows.slice(0, 3), fight:[]};
  let j = i + 1; while (j + 1 < rows.length && rows[j].pts - rows[j + 1].pts <= left && j - i < 3) j++;
  return {locked:rows.slice(0, i), fight:rows.slice(i, j + 1)};
}
const fightLabel = c => c[0].pos === 1 ? 'Pelea por el título' : c.length === 2 ? `Pelea por el ${ord(c[0].pos)} lugar` : `Pelea del ${ord(c[0].pos)} al ${ord(c[c.length - 1].pos)} lugar`;
function stakes() {
  const tb = table(); if (!tb.left) return '';
  const part = (rows, left, name, sub) => {
    const sp = split(rows, left);
    const row = (e, f) => `<div class="fr ${f ? '' : 'lk'}"><span class="ps">${ord(e.pos)}</span>${tk(sub ? e.t : e.id)}<span class="nm">${esc(name(e))}${sub ? `<small>${esc(tname(e.t))}</small>` : ''}</span><span class="pts">${e.pts}</span>${
      f ? `<span class="df">${e === sp.fight[0] ? 'pts' : e.pts === sp.fight[0].pts ? '=' : '−' + (sp.fight[0].pts - e.pts)}</span>` : `<span class="lkt ${e.pos === 1 ? 'c' : ''}">${e.pos === 1 ? 'CAMPEÓN' : 'ASEGURADO'}</span>`}</div>`;
    return sp.locked.map(e => row(e, 0)).join('') + (sp.fight.length ? `<span class="k fk">${fightLabel(sp.fight)}</span>` + sp.fight.map(e => row(e, 1)).join('') : '');
  };
  const d = tb.d, t = tb.t, dn = e => DR[e.id].s, lead = d[0].pts - d[1].pts, leadT = t[0].pts - t[1].pts, dDone = lead > tb.left, tDone = leadT > tb.leftT;
  let h = `<div class="it"><span class="k">Pilotos</span><p>${dDone ? `<b>${esc(dn(d[0]))} ya es campeón.</b> Le saca ${lead} puntos a ${esc(dn(d[1]))} y solo quedan ${tb.left}.` : `<b>El título sigue abierto.</b> Quedan ${tb.left} puntos por repartir.`}</p>${part(d, tb.left, dn, 1)}</div>`;
  h += `<div class="it"><span class="k">Constructores</span><p>${tDone ? `<b>${esc(TM[t[0].id].n)} ya es campeón.</b> Ventaja de ${leadT} puntos; un equipo suma como máximo ${tb.leftT}.` : `<b>El título de equipos sigue abierto.</b> Un equipo puede sumar hasta ${tb.leftT} puntos.`}</p>${part(t, tb.leftT, e => TM[e.id].n, 0)}</div>`;
  return `<div class="blk"><h3>Lo que está en juego · ${tb.races === 1 ? 'queda 1 carrera' : `quedan ${tb.races} carreras`}</h3><div class="stk">${h}</div></div>`;
}
function champRows(tb, isD, rows, gain) {
  const top = (isD ? tb.d : tb.t)[0], left = isD ? tb.left : tb.leftT, sec = (isD ? tb.d : tb.t)[1], done = top.pts - sec.pts > left;
  return rows.map(e => { const g = gain && gain(e), mv = g && g.mv ? `<i class="${g.mv > 0 ? 'up' : 'dn'}">${g.mv > 0 ? '▲' : '▼'}${Math.abs(g.mv)}</i>` : '';
    const who = isD ? `${dv(e.id, e.t)}<span class="tx"><b>${esc(DR[e.id].n)}${e.pos === 1 && done ? ' 🏆' : ''}</b><small>${tk(e.t)} ${esc(tname(e.t))}${!gain && e.wins ? ` · ${e.wins} ${e.wins === 1 ? 'victoria' : 'victorias'}` : ''}</small></span>`
      : `<span class="lg">${tlogo(e.id)}</span><span class="tx"><b>${esc(TM[e.id].n)}${e.pos === 1 && done ? ' 🏆' : ''}</b><small>${tb.d.filter(x => x.t === e.id).slice(0, 2).map(x => esc(DR[x.id].s)).join(' · ')}</small></span>`;
    return `<button class="chr ${e.pos === 1 ? 'l1' : ''} ${isD && S.fd.has(e.id) || !isD && S.ft.has(e.id) ? 'me' : ''}" data-toast="${PROFILE}"><span class="ps">${e.pos}${mv}</span>${who}<span class="pts">${e.pts}</span><span class="df">${gain ? (g.p ? '+' + g.p : '—') : e.pos === 1 ? '' : '−' + (top.pts - e.pts)}</span></button>`; }).join('');
}
const champSeg = () => `<div class="pcp"><div class="tseg"><button data-champ="d" aria-pressed="${S.champ === 'd'}">Pilotos</button><button data-champ="t" aria-pressed="${S.champ !== 'd'}">Constructores</button></div></div>`;
const champMore = `<button class="more" data-toast="El campeonato completo (pilotos y constructores) es un paso posterior." style="display:block;width:100%;text-align:center">Ver campeonato completo ›</button>`;
function champBlock() {
  const tb = table(), isD = S.champ === 'd';
  return `<div class="pc">${champSeg()}<div class="chh"><span></span><span>PTS</span><span>DIF</span></div>${champRows(tb, isD, (isD ? tb.d : tb.t).slice(0, 5))}${champMore}</div>`;
}
function mine(g, full) {
  const tb = table(), ld = lastDone(g), lab = ld ? SNS[ld.k] : '', race = raceOf(g), q = g.S.find(s => s.k === 'q');
  const line = (id, e) => { const rr = hasRes(race) && race.R.find(x => x[0] === id), qr = hasRes(q) && q.R.find(x => x[0] === id);
    return full && rr ? `Salió ${rr[6] ? ord(rr[6]) : '—'} · ${out(rr) ? 'no terminó (vuelta ' + rr[5] + ')' : 'terminó ' + ord(rr[2])}${ptsOf(race, rr) ? ' · +' + ptsOf(race, rr) + ' pts' : ''}`
      : full && qr ? `Clasificó ${ord(qr[2])}` : `${tk(e.t)} ${esc(tname(e.t))} · ${ord(e.pos)} del campeonato, ${e.pts} pts`; };
  const drv = [...S.fd].map(id => { const e = tb.d.find(x => x.id === id) || {pts:0, pos:'—', t:null}, r = ld && ld.R.find(x => x[0] === id);
    return `<button class="my" data-toast="${PROFILE}">${dv(id, e.t, 38)}<span class="tx"><b>${esc(DR[id].n)}</b><small>${line(id, e)}</small></span>
      <span class="rs">${r ? `<b>${out(r) ? esc(r[3]) : ord(r[2])}</b><small>${lab}</small>` : ld ? `<b>—</b><small>${lab}</small>` : ''}</span></button>`; }).join('');
  const tms = [...S.ft].map(id => { const e = tb.t.find(x => x.id === id), rs = ld ? ld.R.filter(x => x[1] === id).map(x => out(x) ? x[3] : ord(x[2])) : [];
    return `<button class="my" data-toast="${PROFILE}"><span class="lg">${tlogo(id)}</span><span class="tx"><b>${esc(TM[id].n)}</b><small>${ord(e.pos)} de constructores, ${e.pts} pts</small></span>
      <span class="rs">${rs.length ? `<b>${rs.join(' y ')}</b><small>${lab}</small>` : ''}</span></button>`; }).join('');
  const none = !S.fd.size && !S.ft.size ? `<div class="idle2"><b>Aún no sigues a nadie en F1</b>Sigue a tus pilotos y equipos para ver aquí cómo les fue en cada sesión.</div>` : '';
  return `<div class="slabel">Tus pilotos y equipos<span class="eg">ejemplo</span></div><div class="pc">${none}${drv}${tms}<button class="more addf" data-sheet="pick">＋ Seguir pilotos o equipos</button></div>`;
}
function lastYear(g) {
  if (!g.prev) return '';
  const p = g.prev, rec = g.C.rec;
  return `<div class="blk"><h3>El año pasado aquí · ${p.y}</h3>
    ${p.pod.map((id, n) => `<div class="kv"><span>${ord(n + 1)}</span><b>${esc(DR[id].n)}</b></div>`).join('')}
    ${p.pole ? `<div class="kv"><span>Pole</span><b>${esc(DR[p.pole[0]].n)} · ${p.pole[1]}</b></div>` : ''}
    ${rec ? `<div class="kv"><span>Récord de vuelta</span><b>${rec.time} · ${esc(rec.driver)} (${rec.year})</b></div>` : ''}</div>`;
}
function otherGP(g) {
  const rs = rounds(), i = rs.indexOf(g), cur = currentGP(), st = gpState(g);
  const cardG = (o, lab) => { const race = raceOf(o), w = hasRes(race) ? race.R[0] : null;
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
      <div class="hdr-r"><span class="streak">12 🔥</span><button class="rbtn" data-toast="Esta campana es la bandeja de avisos de toda la app. Los avisos de un Gran Premio se eligen con la campana de su tarjeta.">${bellIc}</button>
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
    return `<div class="cr ${g.x ? 'x' : ''} ${g === cur ? 'cur' : ''}"><button class="crm" ${g.x ? `data-toast="Este Gran Premio se canceló. El proveedor lo sigue listando con estado «Cancelled»."` : `data-gp="${i}"`}><span class="rn">${g.r || '–'}</span><span class="f">${g.fl}</span>
      <span class="tx"><b>${esc(g.n)}${hasS ? '<span class="spt">SPRINT</span>' : ''}</b><small>${!g.x && st === 'done' && gOn(i) ? '<span class="gfl">🔔 Lo seguiste</span> · ' + range(g) : esc(g.city) + ' · ' + range(g)}</small></span>${rt}</button>${!g.x && st !== 'done' ? bell(gOn(i), `data-sheet="bell:${i}"`, 'Avisos de este Gran Premio') : ''}</div>`; };
  return `<div class="view"><div class="top">${backBtn}<div class="ttl">🏎️ Calendario ${D.season}</div><span class="ib"></span></div>
    <div class="scroll"><div class="calh">${rs.length} Grandes Premios · ${run} corridos · ${spr} con sprint · 2 cancelados</div><div class="list" style="padding-top:0"><div class="sec">${G.map(row).join('')}</div></div></div></div>`;
}

/* ── Hojas: trazado ampliado, avisos del Gran Premio, seguir pilotos y equipos ── */
function sheet() {
  const [k, a] = S.sheet.split(':'); let title = '', body = '';
  if (k === 'trk') { const g = G[+a]; title = g.circ;
    body = `<div class="trkbig"><img class="trk" src="img/c${g.cid}.webp" alt="Trazado de ${esc(g.circ)}"></div>
      <div class="leg"><span><i style="background:#22c55e"></i>Zona de detección del DRS</span><span><i style="background:#e879f9"></i>Trampa de velocidad</span><span><i class="s3"></i>Colores del trazado: sectores 1, 2 y 3</span></div>
      <div class="note"><b>Es lo más grande que da el proveedor.</b> La imagen mide 266×150 px y trae las etiquetas en inglés. Para verlo nítido y en español habría que dibujar los 24 trazados nosotros.</div>`; }
  if (k === 'bell') { const i = +a, g = G[i], set = gset(i), on = set.size > 0; title = `Avisos · ${g.full}`;
    body = `<div class="swr big"><span class="tx"><b>Seguir este Gran Premio</b><small>Recibes avisos solo de este fin de semana y aparece en Favoritos mientras dura.</small></span>${sw(on, `data-gbell="${i}"`, 'Seguir este Gran Premio')}</div>
      <div class="k2">Elige de qué sesiones</div>
      ${g.S.map(s => `<div class="swr ${stt(s) !== 'sched' ? 'off' : ''}"><span class="tx"><b>${SN[s.k]}</b><small>${stt(s) === 'sched' ? `${dwl(s.d)} ${dm(s.d)} · ${hm(s.d)}` : 'Ya se corrió'}</small></span>${stt(s) === 'sched' ? sw(set.has(s.k), `data-sbell="${i}:${s.k}"`, SN[s.k]) : ''}</div>`).join('')}
      <div class="note"><b>Qué llega de cada sesión:</b> un recordatorio 15 minutos antes y el resultado al terminar (los tres primeros y tus pilotos). Los avisos durante la carrera se definen cuando midamos el vivo este fin de semana.</div>
      <div class="swr big sep"><span class="tx"><b>Todos los Grandes Premios</b><small>Para quien sigue la temporada completa: clasificación, sprint y carrera de cada fecha.</small></span>${sw(S.all, 'data-allgp="1"', 'Todos los Grandes Premios')}</div>`; }
  if (k === 'pick') { const tb = table(), isD = S.pick === 'd'; title = 'Seguir pilotos y equipos';
    const fb = (on, attr) => `<button class="fbtn ${on ? 'on' : ''}" ${attr}>${on ? 'Siguiendo' : 'Seguir'}</button>`;
    body = `<div class="tseg"><button data-pick="d" aria-pressed="${isD}">Pilotos</button><button data-pick="t" aria-pressed="${!isD}">Equipos</button></div>
      ${isD ? tb.d.filter(e => e.t).sort((x, y) => S.fd.has(y.id) - S.fd.has(x.id)).map(e => `<div class="swr">${dv(e.id, e.t)}<span class="tx"><b>${esc(DR[e.id].n)}</b><small>${tk(e.t)} ${esc(tname(e.t))} · ${ord(e.pos)}, ${e.pts} pts</small></span>${fb(S.fd.has(e.id), `data-fd="${e.id}"`)}</div>`).join('')
        : tb.t.map(e => `<div class="swr"><span class="lg2">${tlogo(e.id)}</span><span class="tx"><b>${esc(TM[e.id].n)}</b><small>${ord(e.pos)} de constructores, ${e.pts} pts</small></span>${fb(S.ft.has(e.id), `data-ft="${e.id}"`)}</div>`).join('')}
      <div class="note">Seguir a un piloto o equipo te avisa cómo le fue en clasificación y carrera de <b>todos</b> los Grandes Premios. También se podrá seguir desde su perfil y desde el campeonato.</div>`; }
  return `<button class="scrim" data-sheet="close" aria-label="Cerrar"></button><div class="sheet" role="dialog" aria-label="${esc(title)}"><div class="grab"></div><div class="sh-h"><b>${esc(title)}</b><button class="ib" data-sheet="close" aria-label="Cerrar">✕</button></div>${body}</div>`;
}

/* ── Detalle del Gran Premio ── */
const beforeGP = g => tableAt(start(g.S[0]) - 1), afterGP = g => tableAt(Math.min(nowMs(), end(raceOf(g)) + 1));
function story(g) {
  const race = raceOf(g), R = race.R, w = R[0], sec = R[1], wn = DR[w[0]].s, grid = w[6];
  const wins = rounds().filter(o => o.r <= g.r && hasRes(raceOf(o)) && raceOf(o).R[0][0] === w[0]).length;
  const gap = /^\+[\d.]+$/.test(sec[3] || '') ? `${(+sec[3]).toFixed(1)} s` : null;
  let h = `<em>${esc(wn)}</em> ganó ${grid === 1 ? 'desde la pole' : grid ? 'saliendo ' + ord(grid) : ''}${gap ? `, con ${gap} de ventaja sobre ${esc(DR[sec[0]].s)}` : ''}. Es su ${orda(wins)} victoria del año.`;
  const b = beforeGP(g), a = afterGP(g), dec = t => t.d[0].pts - t.d[1].pts > t.left;
  if (!dec(b) && dec(a)) h += ` Con este resultado <em>${esc(DR[a.d[0].id].s)} aseguró el campeonato</em>.`;
  const cl = R.filter(r => !out(r) && r[6]), up = cl.slice().sort((x, y) => (y[6] - y[2]) - (x[6] - x[2]))[0], dnf = R.filter(out);
  const li = [];
  if (up && up[6] - up[2] > 1) li.push(`<b>Remontada:</b> ${esc(DR[up[0]].s)} ganó ${up[6] - up[2]} lugares (salió ${ord(up[6])}, terminó ${ord(up[2])}).`);
  if (dnf.length) li.push(`<b>${dnf.length === 1 ? 'Un abandono' : dnf.length + ' abandonos'}:</b> ${dnf.map(r => `${esc(DR[r[0]].s)} (vuelta ${r[5]})`).join(', ')}.`);
  else li.push('<b>Sin abandonos:</b> terminaron los ' + R.length + ' autos.');
  return `<div class="blk"><h3>La carrera</h3><div class="story">${h}</div><ul class="tr">${li.map(x => `<li>${x}</li>`).join('')}</ul></div>`;
}
function raceFacts(g) {
  const race = raceOf(g), tile = (ic, lab, who, val) => `<div class="tile l"><span>${ic} ${lab}</span><b>${who}</b><small>${val}</small></div>`;
  const pole = (race.grid || [])[0], fl = (race.fast || [])[0], pit = (race.pits || []).filter(p => /^\d+\.\d+$/.test(p[3] || '')).sort((a, b) => a[3] - b[3])[0];
  const cl = race.R.filter(r => !out(r) && r[6]), up = cl.slice().sort((x, y) => (y[6] - y[2]) - (x[6] - x[2]))[0];
  const t = [];
  if (pole) t.push(tile('⏱️', 'Pole', esc(DR[pole[0]].s), pole[3] || ''));
  if (fl) t.push(tile('⚡', 'Vuelta rápida', esc(DR[fl[0]].s), `${fl[3]} · vuelta ${fl[2]}`));
  if (pit) t.push(tile('🔧', 'Paso por pits más rápido', esc(DR[pit[0]].s), `${pit[3]} s · vuelta ${pit[2]}`));
  if (up && up[6] > up[2]) t.push(tile('📈', 'Más lugares ganados', esc(DR[up[0]].s), `+${up[6] - up[2]} · del ${ord(up[6])} al ${ord(up[2])}`));
  return `<div class="tiles c2">${t.join('')}</div>`;
}
function form(g) {                      // cómo llegan: últimas cinco carreras de los seis primeros del campeonato
  const tb = table(), past = rounds().filter(o => hasRes(raceOf(o)) && o.r < g.r).slice(-5);
  if (!past.length) return '';
  const chip = r => !r ? '<i class="n">–</i>' : out(r) ? '<i class="x">AB</i>' : `<i class="${r[2] === 1 ? 'w' : r[2] <= 3 ? 'p' : r[2] <= 10 ? 's' : 'n'}">${r[2]}</i>`;
  return `<div class="blk"><h3>Cómo llegan · últimas ${past.length} carreras</h3><div class="fmh"><span></span>${past.map(o => `<span>${o.fl}</span>`).join('')}</div>
    ${tb.d.slice(0, 6).map(e => `<div class="fm">${tk(e.t)}<b>${esc(DR[e.id].s)}</b><span class="fc">${past.map(o => chip(raceOf(o).R.find(r => r[0] === e.id))).join('')}</span></div>`).join('')}
    <div class="lg" style="margin-top:10px"><span><i style="background:#f59e0b"></i>Victoria</span><span><i style="background:#10b981"></i>Podio</span><span><i style="background:#64748b"></i>Puntos</span><span><i style="background:#ef4444"></i>Abandono</span></div></div>`;
}
function poll(g) {                     // misma encuesta que fútbol y NBA: solo porcentajes, nunca número de votos
  const i = G.indexOf(g), tb = table(), opts = tb.d.slice(0, 4), pct = [41, 27, 14, 11, 7], v = S.votes[i];
  return `<div class="blk"><h3>Predicciones · ¿Quién gana la carrera?<span class="eg">ejemplo</span></h3><div class="pvr">
    ${opts.map((e, n) => `<button class="pv ${v === e.id ? 'sel' : ''} ${v ? 'done' : ''}" data-vote="${i}:${e.id}">${dv(e.id, e.t, 40)}<b>${esc(DR[e.id].s)}</b>${v ? `<em>${pct[n]}%</em>` : ''}</button>`).join('')}</div>
    <button class="pv oth ${v === 'o' ? 'sel' : ''} ${v ? 'done' : ''}" data-vote="${i}:o"><b>Otro piloto</b>${v ? `<em>${pct[4]}%</em>` : ''}</button>
    <div class="cap">${v ? 'Así va la votación de los usuarios.' : 'Vota para ver cómo va la votación.'}</div></div>`;
}
function gpResumen(g) {
  const st = gpState(g), race = raceOf(g);
  if (st === 'done' && race.R) return story(g) + raceFacts(g) + mine(g, 1) + `<button class="cta" data-set="tab=ses">Ver resultados completos</button>`;
  return sessions(g) + (g === currentGP() ? stakes() : '') + poll(g) + form(g) + mine(g, 1) + lastYear(g);
}
/* Sesiones: una tabla distinta por tipo de sesión */
const drvCell = (r, extra) => `<span class="tx"><b>${esc(DR[r[0]].n)}</b><small>${tk(r[1])} ${esc(tname(r[1]))}${extra || ''}</small></span>`;
const meCls = r => S.fd.has(r[0]) || S.ft.has(r[1]) ? 'me' : '';
function tblRace(s) {
  return `<div class="pc rt">${s.R.map(r => { const o = out(r), mv = !o && r[6] ? r[6] - r[2] : 0, p = ptsOf(s, r);
    return `<button class="rr ${meCls(r)} ${o ? 'o' : ''}" data-toast="${PROFILE}"><span class="ps">${o ? '–' : r[2]}</span>${dv(r[0], r[1], 30)}${drvCell(r, ` · salió ${r[6] ? ord(r[6]) : 'de pits'}${mv ? ` <i class="${mv > 0 ? 'up' : 'dn'}">${mv > 0 ? '▲' : '▼'}${Math.abs(mv)}</i>` : ''}`)}
      <span class="tm2"><b>${o ? (r[3] === 'DNF' ? 'Abandonó' : r[3] === 'DNS' ? 'No salió' : esc(r[3])) : esc(gapTxt(r[3]))}</b><small>${o ? 'vuelta ' + r[5] : (r[7] != null ? r[7] + (r[7] === 1 ? ' parada' : ' paradas') : '')}</small></span><span class="pp">${p ? '+' + p : ''}</span></button>`; }).join('')}</div>`;
}
function tblGrid(s) {                  // parrilla escalonada, como se forma en la pista
  if (!s.grid || !s.grid.length) return `<div class="note"><b>Sin parrilla.</b> El proveedor no la publicó para esta sesión.</div>`;
  return `<div class="blk"><h3>Parrilla de salida</h3><div class="grd">${s.grid.map(x => `<button class="gs ${x[2] % 2 ? '' : 'r'} ${S.fd.has(x[0]) ? 'me' : ''}" data-toast="${PROFILE}" style="--c:${tcol(x[1])}"><span class="n">${x[2]}</span><span class="b"><b>${esc(DR[x[0]].a)}</b><small>${esc(x[3] || '—')}</small></span></button>`).join('')}</div>
    <div class="cap">Es la parrilla real, con sanciones aplicadas; por eso puede diferir del orden de la clasificación.</div></div>`;
}
function tblFast(s) {
  if (!s.fast || !s.fast.length) return `<div class="note"><b>Sin vueltas rápidas.</b> El proveedor solo las publica para la carrera.</div>`;
  const best = s.fast[0];
  return `<div class="pc rt">${s.fast.map(x => { const r = s.R.find(y => y[0] === x[0]) || [x[0], null];
    return `<button class="rr ${meCls(r)}" data-toast="${PROFILE}"><span class="ps">${x[1]}</span>${dv(x[0], r[1], 30)}${drvCell(r, ` · vuelta ${x[2]}`)}<span class="tm2"><b>${esc(x[3] || '—')}</b><small>${x[4] ? x[4].toFixed(1) + ' km/h' : ''}</small></span></button>`; }).join('')}</div>`;
}
function tblPits(g, s) {               // estrategia: en qué vuelta paró cada quien (el proveedor no dice con qué neumático)
  if (!s.pits || !s.pits.length) return `<div class="note"><b>Sin paradas.</b> El proveedor solo las publica para la carrera.</div>`;
  const laps = s.laps || s.R[0][5], by = {}; s.pits.forEach(p => (by[p[0]] = by[p[0]] || []).push(p));
  const rows = s.R.map(r => { const ps = (by[r[0]] || []).sort((a, b) => a[2] - b[2]), done = r[5] || 0; let prev = 0, segs = '';
    [...ps.map(p => p[2]), done].forEach((l, n) => { if (l > prev) segs += `<i style="left:${prev / laps * 100}%;width:${(l - prev) / laps * 100}%" class="${n % 2 ? 'b' : ''}"><em>${l - prev}</em></i>`; prev = l; });
    return `<div class="stg ${meCls(r)}"><b>${esc(DR[r[0]].a)}</b><span class="bar2" style="--c:${tcol(r[1])}">${segs}${ps.map(p => `<u style="left:${p[2] / laps * 100}%"></u>`).join('')}</span></div>`; }).join('');
  const fast = s.pits.filter(p => /^\d+\.\d+$/.test(p[3] || '')).sort((a, b) => a[3] - b[3]).slice(0, 5);
  return `<div class="blk"><h3>Estrategia · en qué vuelta paró cada uno</h3><div class="stgx"><span>1</span><span>${Math.round(laps / 2)}</span><span>${laps}</span></div>${rows}
      <div class="cap">Cada tramo es una tanda entre paradas; el número son las vueltas que duró. El proveedor no informa el tipo de neumático.</div></div>
    <div class="blk"><h3>Pasos por pits más rápidos</h3>${fast.map((p, n) => { const r = s.R.find(y => y[0] === p[0]) || [p[0], null]; return `<div class="kv"><span>${n + 1}. ${esc(DR[p[0]].n)} <small style="color:var(--t3)">· vuelta ${p[2]}</small></span><b>${p[3]} s</b></div>`; }).join('')}
      <div class="cap">Tiempo total en la calle de pits (entrada, cambio y salida), no solo el cambio de neumáticos.</div></div>`;
}
function tblQuali(s) {
  const lab = s.k === 'sq' ? 'SQ' : 'Q'; let h = '', cut = 0;
  const best = [3, 4, 5].map(c => s.R.map(r => r[c]).filter(Boolean).sort()[0]);
  s.R.forEach((r, n) => { const seg = r[5] ? 3 : r[4] ? 2 : 1;
    if (n && seg !== cut) h += `<div class="qcut">Eliminados en ${lab}${seg}</div>`; cut = seg;
    h += `<button class="rr q ${meCls(r)}" data-toast="${PROFILE}"><span class="ps">${r[2]}</span><span class="tx"><b>${tk(r[1])} ${esc(DR[r[0]].s)}</b></span>${[3, 4, 5].map((c, k) => `<span class="qt2 ${r[c] && r[c] === best[k] ? 'best' : ''} ${k + 1 === seg ? 'fin' : ''}">${r[c] || '—'}</span>`).join('')}</button>`; });
  return `<div class="pc rt"><div class="qh"><span></span><span>${lab}1</span><span>${lab}2</span><span>${lab}3</span></div>${h}</div>
    <div class="cap" style="padding:0 4px">En verde, el mejor tiempo de cada tramo. La parrilla definitiva, con sanciones, está en Carrera › Parrilla.</div>`;
}
function tblPractice(s) {
  return `<div class="pc rt">${s.R.map(r => `<button class="rr ${meCls(r)}" data-toast="${PROFILE}"><span class="ps">${r[2]}</span>${dv(r[0], r[1], 30)}${drvCell(r, r[5] ? ` · ${r[5]} vueltas` : '')}<span class="tm2"><b>${esc(r[3] || 'Sin tiempo')}</b><small>${r[2] === 1 ? '' : esc(r[4] || '')}</small></span></button>`).join('')}</div>`;
}
function gpSes(g, c) {
  const i = G.indexOf(g), s = g.S.find(x => x.k === c.ses) || lastDone(g) || nextSession(g) || g.S[0], st = stt(s);
  const pills = `<div class="pills sp">${g.S.map(x => `<button class="pill" data-set="ses=${x.k}" aria-pressed="${x === s}">${SNS[x.k]}${stt(x) === 'live' ? '<span class="b lv">●</span>' : ''}</button>`).join('')}</div>`;
  let body;
  if (st === 'sched' || st === 'live' || !s.R || !s.R.length) {
    body = `<div class="blk wait"><div class="big">${st === 'live' ? '🔴' : st === 'sched' ? '🕐' : '📭'}</div><b>${st === 'live' ? 'En pista ahora' : st === 'sched' ? `${dwl(s.d)} ${dm(s.d)} · ${hm(s.d)}` : 'Sin resultados del proveedor'}</b>
      ${st === 'sched' ? `<div class="cd" data-cd="${start(s)}">${cdText(start(s) - nowMs())}</div><p>${s.k === 'race' ? 'Aquí verás el resultado, la parrilla, las vueltas rápidas y la estrategia de pits.' : s.k === 'q' || s.k === 'sq' ? 'Aquí verás los tiempos de cada tramo y quién quedó eliminado.' : 'Aquí verás el mejor tiempo de cada piloto y sus vueltas.'}</p>
        <div class="swr big"><span class="tx"><b>Avisarme de esta sesión</b><small>Recordatorio 15 min antes y resultado al terminar.</small></span>${sw(gset(i).has(s.k), `data-sbell="${i}:${s.k}"`, 'Avisarme')}</div>` : st === 'live' ? '<p>La vista en vivo se diseña en el siguiente paso, con lo que midamos este fin de semana.</p>' : ''}</div>`;
  } else if (s.k === 'race' || s.k === 'spr') {
    const subs = [['res','Resultado'],['grid','Parrilla'],['fast','Vueltas rápidas'],['pits','Pits']].filter(x => s.k === 'race' || x[0] === 'res' || x[0] === 'grid'), sub = subs.some(x => x[0] === c.sub) ? c.sub : 'res';
    body = `<div class="tseg sm">${subs.map(([k, l]) => `<button data-set="sub=${k}" aria-pressed="${sub === k}">${l}</button>`).join('')}</div>` + (sub === 'pits' ? tblPits(g, s) : ({res:tblRace, grid:tblGrid, fast:tblFast})[sub](s));
  } else body = (s.k === 'q' || s.k === 'sq' ? tblQuali : tblPractice)(s);
  return pills + `<div class="sline">${SN[s.k]} · ${dwl(s.d)} ${dm(s.d)}, ${hm(s.d)}${hasRes(s) && (s.k === 'race' || s.k === 'spr') ? ` · ${s.R[0][5]} vueltas` : ''}</div>` + body;
}
function gpCirc(g) {
  const i = G.indexOf(g), C = g.C, H = g.H || [], cnt = {}; H.forEach(h => { cnt[h[1]] = (cnt[h[1]] || 0) + 1; });
  const top = Object.entries(cnt).sort((a, b) => b[1] - a[1]).filter(x => x[1] > 1).slice(0, 4);
  return `<div class="blk"><h3>${esc(g.circ)}</h3><button class="trkw" data-sheet="trk:${i}" aria-label="Ampliar el trazado"><img class="trk" src="img/c${g.cid}.webp" alt="Trazado"><span class="zm">⤢ Ampliar</span></button></div>
    <div class="tiles c3"><div class="tile"><b>${C.len ? C.len.toFixed(3) : '—'}</b><span>km por vuelta</span></div><div class="tile"><b>${C.laps || '—'}</b><span>vueltas</span></div><div class="tile"><b>${km(C.dist)}</b><span>km de carrera</span></div></div>
    <div class="blk"><h3>Datos del circuito</h3><div class="kv"><span>Ciudad</span><b>${esc(g.city)}</b></div>
      ${C.rec ? `<div class="kv"><span>Récord de vuelta</span><b>${C.rec.time} · ${esc(C.rec.driver)} (${C.rec.year})</b></div>` : ''}
      ${C.first ? `<div class="kv"><span>Primer Gran Premio</span><b>${C.first}</b></div>` : ''}${C.cap ? `<div class="kv"><span>Capacidad</span><b>${C.cap.toLocaleString('es-MX')}</b></div>` : ''}</div>
    ${top.length ? `<div class="blk"><h3>Más victorias aquí · desde 2012</h3>${top.map(([id, n]) => `<div class="kv"><span>${esc(DR[id].n)}</span><b>${n}</b></div>`).join('')}</div>` : ''}
    ${H.length ? `<div class="blk"><h3>Ganadores anteriores</h3><div class="hh"><span>Año</span><span>Ganador</span><span>Pole</span></div>${H.map(h => `<div class="hr"><span>${h[0]}</span><b>${esc(DR[h[1]].n)}</b><span>${h[4] ? esc(DR[h[4]].s) : '—'}</span></div>`).join('')}</div>` : `<div class="note"><b>Sin historial.</b> Es la primera vez que se corre aquí, o el proveedor no tiene ediciones anteriores (su archivo empieza en 2012).</div>`}`;
}
function gpChamp(g) {
  const st = gpState(g), isD = S.champ === 'd', b = beforeGP(g), a = afterGP(g), ran = g.S.some(s => PTS[s.k] && hasRes(s));
  const tb = ran ? a : b, key = isD ? 'd' : 't', bp = new Map(b[key].map(e => [e.id, e]));
  const gain = e => { const o = bp.get(e.id); return ran ? {p:e.pts - (o ? o.pts : 0), mv:o ? o.pos - e.pos : 0} : {p:0, mv:0}; };
  return `<div class="slabel">${ran ? (st === 'done' ? 'Así quedó tras este Gran Premio' : 'Así va durante el fin de semana') : 'Así llegan a este Gran Premio'}</div>
    <div class="pc">${champSeg()}<div class="chh"><span></span><span>PTS</span><span>${ran ? 'AQUÍ' : 'DIF'}</span></div>${champRows(tb, isD, tb[key].slice(0, isD ? 12 : 11), ran ? gain : null)}${champMore}</div>
    ${ran ? `<div class="cap" style="padding:0 4px">«Aquí» son los puntos sumados en este Gran Premio${g.S.some(s => s.k === 'spr') ? ' (sprint y carrera)' : ''}. Las flechas indican lugares ganados o perdidos en la tabla.</div>` : ''}`;
}
function gp(c) {
  const g = G[c.g], st = gpState(g), i = c.g;
  const tabs = [['resumen', st === 'done' ? 'Resumen' : 'Previa'], ['ses','Sesiones'], ['circ','Circuito'], ['camp','Campeonato']];
  const pane = ({resumen:gpResumen, ses:gpSes, circ:gpCirc, camp:gpChamp})[c.tab](g, c);
  return `<div class="view"><div class="top">${backBtn}<div class="ttl">🏎️ F1 · Ronda ${g.r} de ${rounds().length}</div>${gpBell(g) || '<span class="ib"></span>'}<button class="ib" data-toast="Compartir abre la hoja del sistema, igual que en fútbol.">${shareIc}</button></div>
    <div class="scroll"><div class="gph"><div class="fl">${g.fl}</div><h2>${esc(g.full)}</h2><p>${esc(g.circ)} · ${range(g)}</p>${badge(g)}${gpMid(g)}</div>
      <div class="gtabs" role="tablist">${tabs.map(([k, l]) => `<button class="gt" role="tab" data-set="tab=${k}" aria-selected="${c.tab === k}">${l}</button>`).join('')}</div>
      <div class="pane">${pane}</div></div></div>`;
}

/* ── Render y eventos ── */
let toastTimer;
const cur = () => S.nav[S.nav.length - 1];
function render(keep) {
  const ph = $('#phone'), sc = keep && $('.scroll', ph) ? $('.scroll', ph).scrollTop : 0, gx = keep && $('#gps') ? $('#gps').scrollLeft : null, shs = keep && $('.sheet', ph) ? $('.sheet', ph).scrollTop : 0, c = cur();
  const px = keep && $('.pills.sp', ph) ? $('.pills.sp', ph).scrollLeft : 0;
  ph.innerHTML = (c ? ({cal:calendar, gp})[c.k](c) : home()) + (S.sheet ? sheet() : '') + (S.toast ? `<div class="toast" role="status">${esc(S.toast)}</div>` : '');
  if (keep && $('.scroll', ph)) $('.scroll', ph).scrollTop = sc;
  if ($('.sheet', ph)) $('.sheet', ph).scrollTop = shs;
  if ($('.pills.sp', ph)) { const el = $('.pills.sp', ph), b = $('[aria-pressed="true"]', el); el.scrollLeft = keep ? px : b ? b.offsetLeft - el.offsetLeft - 40 : 0; }
  const gs = $('#gps'); if (gs) { const b = $('[aria-pressed="true"]', gs); gs.scrollLeft = gx != null ? gx : b ? b.offsetLeft - gs.offsetLeft - (gs.clientWidth - b.offsetWidth) / 2 : 0; }
  document.querySelectorAll('#moment button').forEach(b => b.setAttribute('aria-pressed', b.dataset.moment === S.moment));
  document.querySelectorAll('#tz button').forEach(b => b.setAttribute('aria-pressed', b.dataset.tz === S.tz));
}
function toast(msg) { S.toast = msg; render(true); clearTimeout(toastTimer); toastTimer = setTimeout(() => { S.toast = ''; render(true); }, 3000); }
document.addEventListener('click', e => {
  const b = e.target.closest('[data-vote],[data-fd],[data-ft],[data-pick],[data-sbell],[data-gbell],[data-allgp],[data-sheet],[data-toast],[data-set],[data-go],[data-gp],[data-back],[data-moment],[data-tz],[data-sport],[data-menu],[data-champ]'); if (!b || !D) return;
  const d = b.dataset;
  if (d.vote) { const [i, id] = d.vote.split(':'); if (!S.votes[i]) S.votes[i] = id === 'o' ? 'o' : +id; return render(true); }
  if (d.fd || d.ft) { const set = d.fd ? S.fd : S.ft, id = +(d.fd || d.ft), on = !set.has(id), n = d.fd ? DR[id].n : TM[id].n; set[on ? 'add' : 'delete'](id);
    return toast(on ? `Siguiendo a ${n}. Te avisaremos cómo le va en cada Gran Premio.` : `Dejaste de seguir a ${n}.`); }
  if (d.pick) { S.pick = d.pick; return render(true); }
  if (d.sbell) { const [i, k] = d.sbell.split(':'), set = new Set(gset(+i)), on = !set.has(k); set[on ? 'add' : 'delete'](k); S.gf[+i] = set;
    return toast(on ? `Te avisaremos de ${SN[k]} en ${G[+i].n}: recordatorio y resultado.` : `Sin avisos de ${SN[k]} en ${G[+i].n}.`); }
  if (d.gbell) { const i = +d.gbell, on = !gOn(i); S.gf[i] = new Set(on ? G[i].S.filter(s => DEF.includes(s.k) && stt(s) === 'sched').map(s => s.k) : []);
    return toast(on ? `Sigues el ${G[i].full}. Aparecerá en Favoritos durante el fin de semana.` : `Dejaste de seguir el ${G[i].full}.`); }
  if (d.allgp) { S.all = !S.all; if (S.all) S.gf = Object.fromEntries(Object.entries(S.gf).filter(([, v]) => v.size)); return toast(S.all ? 'Sigues toda la temporada: clasificación, sprint y carrera de cada Gran Premio.' : 'Ya no sigues toda la temporada. Se conservan los Grandes Premios que elegiste uno por uno.'); }
  if (d.sheet) { S.sheet = d.sheet === 'close' ? null : d.sheet; return render(true); }
  if (d.toast) return toast(d.toast);
  if (d.moment) { S.t0 = Date.now(); S.moment = d.moment; S.nav = []; S.sheet = null; M = {}; S.gp = G.indexOf(currentGP()); return render(); }
  if (d.tz) { S.tz = d.tz; return render(true); }
  if (d.menu) { if (d.menu === 'edit') { S.menu = false; return toast('Aquí eliges qué deportes sigues. Quien solo sigue fútbol no ve los demás.'); } S.menu = d.menu === 'toggle' ? !S.menu : false; return render(true); }
  if (d.sport) { S.menu = false; return d.sport === 'f1' ? render(true) : toast(d.sport === 'mio' ? 'Cómo entra F1 en Favoritos es un paso posterior de este prototipo.' : 'Este prototipo se centra en F1. Fútbol y NBA viven en el prototipo multideporte.'); }
  if (d.champ) { S.champ = d.champ; return render(true); }
  if (d.set) { const [k, v] = d.set.split('='); cur()[k] = v; render(true); if (k === 'tab') { const sc = $('.scroll'), gt = $('.gtabs'); if (sc && gt && sc.scrollTop > gt.offsetTop) sc.scrollTop = gt.offsetTop; } return; }
  if (d.gp) { const was = S.gp; S.gp = +d.gp; S.nav = []; render(); if (was !== S.gp) $('.scroll').scrollTop = 0; return; }
  if (d.back) { S.nav.pop(); return render(); }
  if (d.go) { const [k, i, ses] = d.go.split(':');
    if (k === 'gp') { if (G[+i].x) return; S.nav.push({k:'gp', g:+i, tab:ses ? 'ses' : 'resumen', ses:ses || '', sub:'res'}); }
    else S.nav.push({k});
    return render(); }
});
setInterval(() => document.querySelectorAll('[data-cd]').forEach(el => { el.textContent = cdText(+el.dataset.cd - nowMs()); }), 1000);
$('#phone').innerHTML = '<div class="empty"><b>Cargando la temporada…</b></div>';
fetch('data.json').then(r => r.json()).then(d => { D = d; G = d.G; DR = d.D; TM = d.T; S.gp = G.indexOf(currentGP());
  const mx = G.findIndex(g => g.k === 21); if (mx >= 0) S.gf[mx] = new Set(['q', 'race']);          // ejemplo: solo se siguió el Gran Premio de México
  render(); })
  .catch(() => { $('#phone').innerHTML = '<div class="empty"><b>No se pudieron cargar los datos</b>Vuelve a abrir la página.</div>'; });
