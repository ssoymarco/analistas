let D, G, DR, TM, TR = {}, FL = {}, FAV = {follow:[], teams:{}, ev:[]}, NBA = {teams:{}, G:[]}, M = {};
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s).replace(/&apos;/g, "'").replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
/* Cara de un jugador, igual en todos los deportes (clase .jf): círculo sin aro sobre un fondo suave; la foto se mezcla
   con ese fondo, así da igual si llega con cuadro blanco o recortada. Sin foto: silueta propia (jfPic sin imagen).
   Donde el proveedor no da ninguna foto (NBA) van las iniciales sobre el mismo círculo (clase .jf.in). */
const JSIL = `<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="15.500" r="7.400"/><path d="M5 41c.9-9.800 7.200-15 15-15s14.100 5.200 15 15z"/></svg>`;
const jfPic = (sz, bg) => bg ? `<i class="jf" style="width:${sz}px;height:${sz}px;${bg}"></i>` : `<i class="jf no" style="width:${sz}px;height:${sz}px">${JSIL}</i>`;
const MES = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
const DOW = ['DOM','LUN','MAR','MIÉ','JUE','VIE','SÁB'], DOWL = ['dom','lun','mar','mié','jue','vie','sáb'];
const ord = n => n + '.º', orda = n => n + '.ª';
const km = x => x == null ? '—' : String(Math.round(x * 10) / 10);

/* Estado. Los "momentos" mueven el reloj del prototipo para ver el inicio en distintos puntos del fin de semana. */
const BASE = {hoy:'2026-12-02T10:00:00-06:00', fbv:'2026-12-02T13:12:00-06:00', fbg:'2026-12-02T13:24:30-06:00', fbf:'2026-12-02T13:53:00-06:00', sab:'2026-11-28T10:30:00-06:00', dom:'2026-11-29T12:30:00-06:00', fin:'2026-12-14T10:00:00-06:00', bb:'2026-08-15T10:00:00-06:00', bbv:'2026-12-02T21:10:00-06:00', nflv:'2026-12-03T21:20:45-06:00', nfla:'2026-12-03T21:40:14-06:00', nflf:'2026-12-03T22:07:25-06:00'};
const TZN = {'America/Mexico_City':'Ciudad de México', 'America/Tijuana':'Tijuana', 'America/Sao_Paulo':'São Paulo'};
const S = {np:{on:true, f1:{on:true, rem:true, lead:15, fp:false, q:true, spr:true, race:true, res:true, live:true}, bk:{on:true, rem:true, lead:15, start:true, close:true, end:true, player:true}, nfl:{on:true, rem:true, lead:15, inact:true, start:true, score:true, close:true, end:true, player:true}, fb:{on:true, rem:true, lead:15, goals:true, cards:true, flow:true, start:true, lineups:true, rival:true}},
  tab:'main', sq:'', ssp:'all', fo:new Set(['fb541', 'fb2287', 'bk145', 'lg262', 'lg140', 'pl1', 'lgnba', 'af17', 'af24']), ngf:new Set(), ngm:new Set(), mute:new Set(), sport:'fb', nwk:null, fday:'', hl:{}, moment:'hoy', tz:'America/Mexico_City', gp:null, menu:false, sheet:null, toast:'', nav:[], champ:'d', pick:'d',
  fd:new Set([10, 105]), ft:new Set([3]), gf:{}, all:true, votes:{}, zv:{k:1, x:0, y:0}, est:{}, estm:{}, t0:Date.now()};
const nowMs = () => Date.parse(BASE[S.moment]) + (Date.now() - S.t0);
/* Íconos propios de cada deporte, con el mismo trazo que los de la barra y los encabezados de Siguiendo, Noticias y Perfil.
   Reemplazan al emoji donde se nombra un deporte (encabezado, menú, filtros, filas): el emoji cambia de dibujo en cada teléfono
   y descuadraba junto a los íconos. Miden lo que la letra que los rodea (1.15em). */
const spi = p => `<svg class="spi" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const SPI = {
  mio:spi('<path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>'),
  fb:spi('<circle cx="12" cy="12" r="9"/><path d="M12 8.400l3.4 2.5-1.3 4H9.900l-1.3-4z"/><path d="M12 8.400V3.200M15.4 10.900l5-1.600M14.1 14.900l3.1 4.200M9.9 14.900l-3.1 4.200M8.6 10.900l-5-1.6"/>'),
  bk:spi('<circle cx="12" cy="12" r="9"/><path d="M12 3v18M3 12h18"/><path d="M5.6 5.600a9 9 0 0 1 0 12.800M18.4 5.600a9 9 0 0 0 0 12.8"/>'),
  nfl:spi('<path d="M4.5 19.500C3.5 11 11 3.5 19.5 4.5 20.5 13 13 20.5 4.5 19.500z"/><path d="M9.6 14.400l4.8-4.800M10 12.200l1.8 1.800M11.1 11.100l1.8 1.800M12.2 10l1.8 1.8"/>'),
  f1:spi('<path d="M5 21V4.5"/><path d="M5 4.500c2.5-1.2 4.5-1.2 7 0s4.5 1.2 7 0v9c-2.5 1.2-4.5 1.2-7 0s-4.5-1.2-7 0"/><path fill="currentColor" stroke="none" d="M5 4.500c2.5-1.2 4.5-1.2 7 0V9c-2.5-1.2-4.5-1.2-7 0zM12 9c2.5 1.2 4.5 1.2 7 0v4.500c-2.5 1.2-4.5 1.2-7 0z"/>'),
  bb:spi('<circle cx="12" cy="12" r="9"/><path d="M6.2 5.100c2.4 2 3.6 4.4 3.6 6.900s-1.2 4.9-3.6 6.900M17.8 5.100c-2.4 2-3.6 4.4-3.6 6.900s1.2 4.9 3.6 6.9"/><path d="M8.2 8.900l1.6-.6M8.8 12h1.700M8.2 15.100l1.6.6M15.8 8.900l-1.6-.6M15.2 12h-1.700M15.8 15.100l-1.6.6" stroke-width="1.3"/>')};
const SPORTS = [['mio',SPI.mio,'Favoritos','Tus equipos de todos los deportes'],['fb',SPI.fb,'Fútbol',''],['bk',SPI.bk,'Básquetbol','NBA y LNBP'],['nfl',SPI.nfl,'NFL',''],['f1',SPI.f1,'Motor','Fórmula 1'],['bb',SPI.bb,'Béisbol','MLB, LMB y LMP']];

/* Horas: el proveedor da UTC y la app las muestra en la zona del teléfono (aquí se puede cambiar arriba para probar). */
const fmtc = {}, WD = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
function lp(iso) {
  const f = fmtc[S.tz] || (fmtc[S.tz] = new Intl.DateTimeFormat('en-US', {timeZone:S.tz, hourCycle:'h23', year:'numeric', month:'numeric', day:'numeric', hour:'numeric', minute:'numeric', weekday:'short'}));
  const o = {}; for (const p of f.formatToParts(new Date(iso))) o[p.type] = p.value;
  return {y:+o.year, m:+o.month - 1, d:+o.day, h:+o.hour % 24, mi:+o.minute, w:WD.indexOf(o.weekday)};
}
const hm = iso => { const p = lp(iso); return `${String(p.h).padStart(2, '0')}:${String(p.mi).padStart(2, '0')}`; };      // 24 h, como el ajuste de hora de la app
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

/* i18n: el proveedor entrega lugares y países en inglés. En la app pasan por el sistema de traducciones (es/en),
   igual que los nombres de selecciones en fútbol; aquí va el diccionario en español. */
const I18N = {Italy:'Italia', England:'Inglaterra', Germany:'Alemania', 'United Kingdom':'Reino Unido', Mexico:'México', Belgium:'Bélgica', 'New Zealand':'Nueva Zelanda', Spain:'España', Monaco:'Mónaco', Canada:'Canadá',
  Finland:'Finlandia', France:'Francia', Japan:'Japón', Switzerland:'Suiza', 'United States':'Estados Unidos', Bologna:'Bolonia', London:'Londres', 'Monte Carlo':'Montecarlo', Paris:'París', Rouen:'Ruan', 'Circuit De Espana':'Madring'};
const tl = s => s == null ? '' : String(s).split(', ').map(p => I18N[p] || p).join(', ');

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
const gset = i => S.gf[i] || (S.all ? new Set(G[i].S.map(s => s.k).filter(k => defK().includes(k))) : new Set());
const gOn = i => gset(i).size > 0;

/* Piezas */
const tcol = t => (TM[t] || {}).c || '#64748b';
const dv = (id, team, size) => { const p = DR[id] || {n:'?', a:'?'}; return `<span class="dv" style="--c:${tcol(team)}${size ? `;--s:${size}px` : ''}">${p.img ? `<img class="ph" src="img/d${id}.webp" alt="" loading="lazy">` : JSIL}</span>`; };          // sin aro, sobre el tono suave de su escudería; sin foto, la silueta común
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
const secs = t => { const m = /^(?:(\d+):)?(\d+):(\d+(?:\.\d+)?)$/.exec(t || ''); return m ? (+(m[1] || 0)) * 3600 + (+m[2]) * 60 + (+m[3]) : null; };
function gapOf(s, r) { const t = r[3] || ''; if (r === s.R[0] || !/^\d+:\d+:\d+/.test(t)) return gapTxt(t); const a = secs(s.R[0][3]), b = secs(t); return a != null && b != null && b >= a ? '+' + (b - a).toFixed(3) : t; }
const bestOf = s => s.k === 'q' || s.k === 'sq' ? (s.R[0][5] || s.R[0][4] || s.R[0][3] || '') : (s.R[0][3] || '').replace(/(\d+:\d+:\d+)\.\d+$/, '$1');

function podium(s) {
  const p = n => { const r = s.R[n]; if (!r) return '<div></div>'; const x = DR[r[0]];
    return `<button class="p p${n + 1}" data-go="drv:${r[0]}">${dv(r[0], r[1])}<b>${esc(x.s)}</b><small>${n ? esc(gapOf(s, r)) : esc((r[3] || '').replace(/\.\d+$/, ''))}</small><div class="stp">${n + 1}</div></button>`; };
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
const gpBell = g => gpState(g) === 'done' ? '' : (S.est[G.indexOf(g)] ? `<span class="estc">🏟️ ${S.est[G.indexOf(g)]} min</span>` : '') + bell(gOn(G.indexOf(g)), `data-sheet="bell:${G.indexOf(g)}"`, 'Avisos de este Gran Premio');
function hero(g) {
  const n = rounds().length, i = G.indexOf(g), race = raceOf(g);
  return `<div class="gpc">
    <div class="gpc-top"><span>RONDA ${g.r} DE ${n}${g.r === n ? ' · CIERRE DE TEMPORADA' : ''}</span><span class="gr">${badge(g)}${gpBell(g)}</span></div>
    <div class="gpc-main"><button class="gpc-tx" data-go="gp:${i}"><div class="fl">${g.fl}</div><h2>${esc(g.full)}</h2><p>${esc(tl(g.circ))} · ${range(g)}</p></button>
      <button class="trkb" data-sheet="trk:${i}" aria-label="Ampliar el trazado">${trackSvg(g, 'mini')}<span class="zm">⤢</span></button></div>
    ${gpState(g) === 'done' ? `<div class="gpm">${gpMid(g)}</div>` : `<button class="gpm" data-go="gp:${i}">${gpMid(g)}</button>`}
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
    return `<button class="chr ${e.pos === 1 ? 'l1' : ''} ${isD && S.fd.has(e.id) || !isD && S.ft.has(e.id) ? 'me' : ''}" data-go="${isD ? 'drv' : 'team'}:${e.id}"><span class="ps">${e.pos}${mv}</span>${who}<span class="pts">${e.pts}</span><span class="df">${gain ? (g.p ? '+' + g.p : '—') : e.pos === 1 ? '' : '−' + (top.pts - e.pts)}</span></button>`; }).join('');
}
const champSeg = () => `<div class="pcp"><div class="tseg"><button data-champ="d" aria-pressed="${S.champ === 'd'}">Pilotos</button><button data-champ="t" aria-pressed="${S.champ !== 'd'}">Constructores</button></div></div>`;
const champMore = `<button class="more" data-go="champ" style="display:block;width:100%;text-align:center">Ver campeonato completo ›</button>`;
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
    return `<button class="my" data-go="drv:${id}">${dv(id, e.t, 44)}<span class="tx"><b>${esc(DR[id].n)}</b><small>${line(id, e)}</small></span>
      <span class="rs">${r ? `<b>${out(r) ? (r[3] === 'DNS' ? 'NS' : 'AB') : ord(r[2])}</b><small>${lab}</small>` : ld ? `<b>—</b><small>${lab}</small>` : ''}</span></button>`; }).join('');
  const tms = [...S.ft].map(id => { const e = tb.t.find(x => x.id === id), rs = ld ? ld.R.filter(x => x[1] === id).map(x => out(x) ? 'AB' : ord(x[2])) : [];
    return `<button class="my" data-go="team:${id}"><span class="lg">${tlogo(id)}</span><span class="tx"><b>${esc(TM[id].n)}</b><small>${ord(e.pos)} de constructores, ${e.pts} pts</small></span>
      <span class="rs">${rs.length ? `<b>${rs.join(' y ')}</b><small>${lab}</small>` : ''}</span></button>`; }).join('');
  const none = !S.fd.size && !S.ft.size ? `<div class="idle2"><b>Aún no sigues a nadie en Fórmula 1</b>Sigue a tus pilotos y escuderías para ver aquí cómo les fue en cada sesión.</div>` : '';
  return `<div class="slabel">Tus pilotos y escuderías<span class="eg">ejemplo</span></div><div class="pc">${none}${drv}${tms}<button class="more addf" data-sheet="pick">＋ Seguir pilotos o escuderías</button></div>`;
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
  if (S.sport === 'mio') return favHome();
  if (S.sport === 'bk') return bkHome();
  if (S.sport === 'nfl' && NF.ready()) return NF.home();
  if (S.sport === 'bb' && BB.ready()) return BB.home();
  if (S.sport === 'fb' && FB.ready()) return FB.home();
  const over = seasonOver(), end2 = S.gp === -1, g = G[end2 ? G.indexOf(currentGP()) : S.gp], cur = currentGP(), st = gpState(g), sp = SPORTS.find(s => s[0] === 'f1');
  const strip = rounds().map(o => { const i = G.indexOf(o), s = gpState(o);
    return `<button class="gpt ${o === cur && !over ? 'cur' : ''} ${s === 'done' ? 'past' : ''}" data-gp="${i}" aria-pressed="${S.gp === i}"><span class="w">${o === cur && !over ? (s === 'done' ? 'ÚLTIMO' : 'ESTA SEMANA') : range(o)}</span><span class="f">${o.fl}</span><span class="c">${esc(o.n)}</span></button>`; }).join('');
  let body;
  if (end2) body = seasonEnd();
  else {
  body = hero(g) + sessions(g);
  if (g === cur && !over) body += polls(g) + stakes();
  body += mine(g);
  body += `<div class="slabel">Campeonato${g !== cur && st === 'done' ? ' · hoy' : ''}</div>` + champBlock();
  if (st !== 'done') body += lastYear(g);
  body += otherGP(g);
  }
  return `<div class="view">
    <div class="hdr"><button class="hdr-b" data-menu="toggle" aria-expanded="${S.menu}" aria-haspopup="true"><span class="chip-ic">${sp[1]}</span><span class="hdr-t">${sp[2]}</span><svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></button>
      <div class="hdr-r"><span class="streak">12 🔥</span><button class="rbtn" data-go="notif:f1" aria-label="Notificaciones de motor">${bellIc}</button>
        <button class="rbtn" data-toast="La búsqueda dentro de Motor encuentra pilotos, equipos y Grandes Premios." aria-label="Buscar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg></button></div></div>
    <div class="gps"><div class="gps-s" id="gps">${strip}${over ? `<button class="gpt cur" data-gp="-1" aria-pressed="${end2}"><span class="w">FINAL</span><span class="f">🏆</span><span class="c">${D.season}</span></button>` : ''}</div>
      <button class="cal" data-go="cal" aria-label="Calendario de la temporada"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg></button></div>
    <div class="scroll"><div class="list" style="padding-top:0">${body}</div></div>${S.gp !== startGP() ? `<button class="gotoday" data-gp="${startGP()}" aria-label="Volver al Gran Premio de la semana">↩ Hoy</button>` : ''}${bottomTabs()}${S.menu ? sportMenu() : ''}
  </div>`;
}
function sportRows() {
  const cur = currentGP(), st = gpState(cur), today = dkey(nowMs()), nb = NBA.G.filter(g => dkey(Date.parse(`${g[0]}T${g[1]}:00-06:00`)) === today).length;
  return SPORTS.map(([k, e, l, sub]) => {
    const on = k === S.sport, f1 = k === 'f1', rt = f1 ? (seasonOver() ? 'Temporada terminada' : st === 'live' ? '● En vivo' : st === 'done' ? 'Terminó el Gran Premio' : 'Gran Premio esta semana') : k === 'bk' ? (nb ? nb + ' hoy' : 'Sin partidos hoy') : k === 'nfl' ? NF.menu() : k === 'bb' ? BB.menu() : k === 'fb' ? FB.menu() : '';
    return `<button class="mi" data-sport="${k}" aria-current="${on}"><span class="e">${e}</span><span class="tx"><b>${l}</b>${sub ? `<small>${sub}</small>` : ''}</span><span class="rt ${f1 && st === 'live' ? 'lv' : ''}">${rt}</span>${on ? '<svg class="ck" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5 9-10"/></svg>' : ''}</button>`;
  }).join('');
}
const sportMenu = () => `<button class="scrim" data-menu="close" aria-label="Cerrar menú"></button><div class="menu" role="menu">${sportRows()}<button class="mi-foot" data-menu="edit">Elegir qué deportes aparecen aquí</button></div>`;
/* La primera pestaña dice qué estás viendo: su nombre y su ícono cambian con el deporte, y al tocarla estando en ella abre el cambio de deporte. */
const TAB1 = {mio:['Favoritos', '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.200 9.500l6.100-.9z"/>'],
  fb:['Partidos', '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 12h16"/><circle cx="12" cy="12" r="2.500"/>'],
  bk:['Partidos', '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3v18M5.600 5.600c3.200 3.400 3.200 9.400 0 12.800M18.400 5.600c-3.200 3.400-3.200 9.400 0 12.800"/>'],
  nfl:['Partidos', '<path d="M4 20c-1-7 5-16 16-16 1 7-5 16-16 16z"/><path d="m9 15 6-6M10.500 11.500l2 2M12.500 9.500l2 2"/>'],
  f1:['Carreras', '<path d="M3 14a9 9 0 0 1 18 0v2a3 3 0 0 1-3 3H9l-6-3z"/><path d="M11 13h10M11 13l-2 6"/>'],
  bb:['Juegos', '<circle cx="12" cy="12" r="9"/><path d="M6 5.500c2.500 3.500 2.500 9.500 0 13M18 5.500c-2.500 3.500-2.500 9.500 0 13"/>']};
function bottomTabs() {
  const t1 = TAB1[S.sport] || TAB1.fb, svg = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
  const rest = {Siguiendo:'<path d="M12 20.500s-7.500-4.600-7.500-10.300A4.300 4.300 0 0 1 12 7.600a4.300 4.300 0 0 1 7.500 2.600c0 5.700-7.500 10.300-7.500 10.300z"/>',
    Noticias:AP.tabIcon, Perfil:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.600-7 8-7s8 3 8 7"/>'};
  const sig = S.tab !== 'main', deep = S.nav.length > 0, TK = {Siguiendo:'sig', Noticias:'news', Perfil:'perfil'};          // sig: se ve otra pestaña que no es la del deporte
  return `<div class="tabs"><button class="tab ${sig ? '' : 'on'}" data-tabsw="1" aria-label="${t1[0]}${sig ? '' : deep ? ': volver al inicio' : ': toca para cambiar de deporte'}">${svg(t1[1])}<span>${t1[0]}${sig || deep ? '' : '<i>▴</i>'}</span></button>${Object.keys(rest).map(k => `<button class="tab ${S.tab === TK[k] ? 'on' : ''}" data-tab="${TK[k]}">${svg(rest[k])}${k}</button>`).join('')}</div>`;
}

/* ── Calendario de la temporada ── */
function calendar() {
  const cur = currentGP(), rs = rounds(), run = rs.filter(g => gpState(g) === 'done').length, spr = rs.filter(g => g.S.some(s => s.k === 'spr')).length;
  const row = g => { const i = G.indexOf(g), st = gpState(g), race = raceOf(g), w = st === 'done' && race.R ? race.R[0] : null, hasS = g.S.some(s => s.k === 'spr');
    const rt = g.x ? `<span class="tp">Cancelado</span>` : w ? `<span class="wn">${dv(w[0], w[1])}${esc(DR[w[0]].s)}</span>` : st === 'live' ? liveB : `<span class="tp">${dwl(race.d)} ${hm(race.d)}</span>`;
    return `<div class="cr ${g.x ? 'x' : ''} ${g === cur ? 'cur' : ''}"><button class="crm" ${g.x ? `data-toast="Este Gran Premio se canceló."` : `data-gp="${i}"`}><span class="rn">${g.r || '–'}</span><span class="f">${g.fl}</span>
      <span class="tx"><b>${esc(g.n)}${hasS ? '<span class="spt">SPRINT</span>' : ''}</b><small>${!g.x && st === 'done' && gOn(i) ? '<span class="gfl">🔔 Lo seguiste</span> · ' + range(g) : esc(g.city) + ' · ' + range(g)}</small></span>${rt}</button>${!g.x && st !== 'done' ? bell(gOn(i), `data-sheet="bell:${i}"`, 'Avisos de este Gran Premio') : ''}</div>`; };
  return `<div class="view"><div class="top">${backBtn}<div class="ttl">${SPI.f1} Calendario ${D.season}</div><span class="ib"></span></div>
    <div class="scroll"><div class="calh">${rs.length} Grandes Premios · ${run} corridos · ${spr} con sprint · 2 cancelados</div><div class="list" style="padding-top:0"><div class="sec">${G.map(row).join('')}</div></div></div></div>`;
}

/* ── Hojas: trazado ampliado, avisos del Gran Premio, seguir pilotos y equipos ── */
/* ── Modo Rival: igual en todos los deportes. Se marca a un equipo (o, en Motor, a un piloto o escudería) y solo llegan avisos cuando
   le va mal. Los de fútbol son los cuatro que la app ya manda hoy; los demás salen del marcador o del resultado, que el proveedor sí da. ── */
S.rv = new Set();
const RVA = {
  fb:[['💔', 'Cuando pierde', 'Con el marcador final.'], ['😱', 'Cuando lo golean', 'Pierde por tres goles o más.'], ['🟥', 'Cuando le expulsan a un jugador', 'Tarjeta roja en contra.'], ['❌', 'Cuando falla un penal', 'También en la tanda de penales.']],
  bk:[['💔', 'Cuando pierde', 'Con el marcador final.'], ['😱', 'Cuando le dan una paliza', 'Pierde por 20 puntos o más.'], ['🚪', 'Cuando queda eliminado', 'En playoffs.']],
  nfl:[['💔', 'Cuando pierde', 'Con el marcador final.'], ['😱', 'Cuando le dan una paliza', 'Pierde por 17 puntos o más.'], ['🚪', 'Cuando queda eliminado', 'En playoffs.']],
  bb:[['💔', 'Cuando pierde', 'Con el marcador final.'], ['🥚', 'Cuando lo blanquean', 'Termina el juego sin anotar carrera.'], ['🚪', 'Cuando queda eliminado', 'En postemporada.']],
  d:[['💥', 'Cuando abandona', 'En la carrera o en el sprint.'], ['📉', 'Cuando termina fuera de los puntos', 'Del 11.º lugar hacia atrás.'], ['🐢', 'Cuando cae en la primera ronda', 'Eliminado en la Q1 de la clasificación.']],
  t:[['💥', 'Cuando abandona uno de sus autos', 'En la carrera o en el sprint.'], ['📉', 'Cuando no suma puntos', 'Ninguno de sus dos autos entra en los diez primeros.']]};
const rvKind = k => k.startsWith('fb') ? 'fb' : k.startsWith('bk') ? 'bk' : k.startsWith('af') ? 'nfl' : k.startsWith('bb') ? 'bb' : k[0] === 'd' ? 'd' : 't', rvSp = k => ({d:'f1', t:'f1'})[rvKind(k)] || rvKind(k);
const rvWho = k => ({d:['el piloto', 'este piloto'], t:['la escudería', 'esta escudería']})[rvKind(k)] || ['el equipo', 'este equipo'];
const rvInfo = k => { const it = catalog().find(x => x.key === k); if (it) return {n:it.n, ic:it.ic}; if (rvKind(k) === 'fb' && FB.ready()) { const t = FB.x.T(+k.slice(2)); if (t) return {n:t.n, ic:FB.x.lg(+k.slice(2))}; } return {n:'', ic:''}; };
const rvFol = k => rvKind(k) === 'd' ? S.fd.has(+k.slice(1)) : rvKind(k) === 't' ? S.ft.has(+k.slice(1)) : S.fo.has(k);
const rvSync = () => { for (const k of [...S.rv]) if (rvFol(k)) S.rv.delete(k); };          // si después lo sigues, deja de ser tu rival
const rvBtn = k => { rvSync(); const on = S.rv.has(k); return `<button class="follow rvb ${on ? 'on' : ''}" ${on ? `data-rv="${k}"` : `data-sheet="rv:${k}"`} aria-pressed="${on}">😈 ${on ? 'Es tu rival' : 'Modo Rival'}</button>`; };
const rvRows = sp => { rvSync(); const l = [...S.rv].filter(k => sp === 'all' || rvSp(k) === sp); if (!l.length) return '';          // en Siguiendo: tus rivales, para quitarlos sin ir a su perfil
  return `<div class="sec rvs"><div class="sec-h"><span class="fl">😈</span>Tus rivales<span class="cnt">${l.length}</span><span class="sp1"></span></div>${l.map(k => { const i = rvInfo(k); return `<div class="rvr"><span class="rvi">${i.ic}</span><span class="tx"><b>${esc(i.n)}</b><small>Solo te avisamos cuando le va mal</small></span><button class="fbtn" data-rv="${k}">Quitar</button></div>`; }).join('')}</div>`; };
function sheet() {
  const [k, a] = S.sheet.split(':'); let title = '', body = '';
  if (k === 'trk') { const g = G[+a]; title = tl(g.circ);
    body = `<div class="tzw"><div class="tz" id="tzm">${trackSvg(g, 'full')}</div>${TR[g.cid] ? `<div class="tzb"><button data-zoom="1.6" aria-label="Acercar">＋</button><button data-zoom="0.625" aria-label="Alejar">－</button><button data-zoom="0" aria-label="Ver completo">⟲</button></div>` : ''}</div>
      ${TR[g.cid] ? trackLegend(g) : `<div class="note">Este Gran Premio se canceló.</div>`}`; }
  if (k === 'bell') { const i = +a, g = G[i], set = gset(i), on = set.size > 0; title = `Avisos · ${g.full}`;
    body = `<div class="swr big"><span class="tx"><b>Seguir este Gran Premio</b><small>Recibes avisos solo de este fin de semana y aparece en Favoritos mientras dura.</small></span>${sw(on, `data-gbell="${i}"`, 'Seguir este Gran Premio')}</div>
      <div class="k2">Elige de qué sesiones</div>
      ${g.S.map(s => `<div class="swr ${stt(s) !== 'sched' ? 'off' : ''}"><span class="tx"><b>${SN[s.k]}</b><small>${stt(s) === 'sched' ? `${dwl(s.d)} ${dm(s.d)} · ${hm(s.d)}` : 'Ya se corrió'}</small></span>${stt(s) === 'sched' ? sw(set.has(s.k), `data-sbell="${i}:${s.k}"`, SN[s.k]) : ''}</div>`).join('')}
      <div class="k2">🏟️ Modo Estadio</div>
      <div class="estw">${[[3, 'Cable o antena', '3 minutos'], [5, 'Streaming', '5 minutos']].map(([m, l, d]) => `<button class="esto" data-est="${i}:${m}" aria-pressed="${S.est[i] === m}"><b>${l}</b><span>${d}</span></button>`).join('')}</div>
      <div class="cap">Retrasa los avisos de este Gran Premio para que no te cuenten la carrera antes de verla. Se apaga solo al terminar.</div>
      <div class="swr big sep"><span class="tx"><b>Seguir toda la Fórmula 1</b><small>Es seguir la liga completa: avisos de clasificación, sprint y carrera de cada Gran Premio.</small></span>${sw(S.all, 'data-allgp="1"', 'Seguir toda la Fórmula 1')}</div>`; }
  if (k === 'est' && a === 'nfl') { const r = NF.sheet('nfel'); title = r.title; body = r.body; }
  else if (k === 'est' && a === 'bb') { const r = BB.sheet('estl'); title = r.title; body = r.body; }
  else if (k === 'est') { const now = nowMs(), evs = FAV.ev.filter(e => e.sp === a && S.fo.has(e.mine) && Date.parse(e.d) + DUR[a] > now).slice(0, 3); title = '🏟️ Modo Estadio';
    body = evs.length ? evs.map(e => { const iso = e.d, t = Date.parse(iso), day = dkey(t) === dkey(now) ? 'hoy' : dkey(t) === dkey(now + 86400e3) ? 'mañana' : `${dwl(iso)} ${dm(iso)}`;
        return `<div class="estm"><div class="estt"><img src="img/${e.L}.webp" alt=""><b>${esc(FAV.teams[e.L])} ${a === 'bk' ? 'en' : 'vs'} ${esc(FAV.teams[e.R])}</b><img src="img/${e.R}.webp" alt=""></div><small>${esc(e.lg)} · ${day} ${hm(iso)}</small>
          <div class="estw">${[[3, 'Cable o antena', '3 minutos'], [5, 'Streaming', '5 minutos']].map(([m, l, d]) => `<button class="esto" data-estm="${e.id}:${m}" aria-pressed="${S.estm[e.id] === m}"><b>${l}</b><span>${d}</span></button>`).join('')}</div></div>`; }).join('')
        + `<div class="cap">Retrasa los avisos de ese partido para que no te cuenten una jugada antes de verla. Se apaga solo al terminar.</div>`
      : `<div class="empty fe"><div class="big">🏟️</div><b>Tus equipos no tienen partidos próximos</b>Cuando haya uno, aquí podrás retrasar sus avisos.</div>`; }
  if (k === 'estg') { const gm = NBA.G.find(x => x[6] === +a), id = +a; title = '🏟️ Modo Estadio';
    if (gm) { const iso = new Date(Date.parse(`${gm[0]}T${gm[1]}:00-06:00`)).toISOString();
      body = `<div class="estm"><div class="estt"><img src="img/${gm[3]}.webp" alt=""><b>${esc(NBA.teams[gm[3]])} en ${esc(NBA.teams[gm[2]])}</b><img src="img/${gm[2]}.webp" alt=""></div><small>NBA · ${dwl(iso)} ${dm(iso)} · ${hm(iso)}</small>
        <div class="estw">${[[3, 'Cable o antena', '3 minutos'], [5, 'Streaming', '5 minutos']].map(([m, l, d]) => `<button class="esto" data-estm="${id}:${m}" aria-pressed="${S.estm[id] === m}"><b>${l}</b><span>${d}</span></button>`).join('')}</div></div>
        <div class="cap">Retrasa los avisos de este partido para que no te cuenten una jugada antes de verla. Se apaga solo al terminar.</div>`; }
    else body = `<div class="empty fe"><div class="big">🏟️</div><b>Este partido ya terminó</b>El Modo Estadio se activa antes o durante el partido.</div>`; }
  if (k === 'nfp' || k === 'nfe') { const r = NF.sheet(k, a); title = r.title; body = r.body; }
  if (k === 'bbs') { const r = BB.sheet(a); title = r.title; body = r.body; }
  if (k === 'fbs') { const r = FB.sheet(a); title = r.title; body = r.body; }
  if (k === 'seas') { const r = SEAS.sheet(a); title = r.title; body = r.body; }          // selector de temporada, común a todos los deportes
  if (k === 'rv') { const i = rvInfo(a), w = rvWho(a); title = '😈 Modo Rival';          // se explica cada vez que se activa
    body = `<div class="rvh"><span class="rvi">${i.ic}</span><span class="tx"><b>${esc(i.n)}</b><small>Márcalo como tu rival</small></span></div>
      <div class="cap" style="margin:2px 0 10px">Para ${w[0]} que no soportas. No lo sigues: solo te avisamos cuando le va mal.</div>
      ${rvFol(a) ? `<div class="note" style="margin:0 0 10px"><b>Ahora lo sigues.</b> Seguir y Modo Rival no van juntos: al activarlo dejas de seguirlo.</div>` : ''}
      <div class="sec" style="margin:0">${RVA[rvKind(a)].map(([e, l, d]) => `<div class="mrw nrow st"><span class="e">${e}</span><span class="tx"><b>${l}</b><small>${d}</small></span></div>`).join('')}</div>
      <div class="cap" style="margin-top:10px">Puedes tener varios rivales. No entran en tus Favoritos y lo quitas cuando quieras desde su perfil o desde Siguiendo. Si después lo sigues, deja de ser tu rival.</div>
      <button class="cta" data-rv="${a}" style="margin-top:12px">Activar Modo Rival</button>`; }
  if (k === 'aph') { const r = AP.sheet(a); title = r.title; body = r.body; }
  if (k === 'sports') { title = 'Cambiar de deporte'; body = `<div class="spsh">${sportRows()}</div><button class="mi-foot" data-menu="edit">Elegir qué deportes aparecen aquí</button>`; }
  if (k === 'pick') { const tb = table(), isD = S.pick === 'd'; title = 'Seguir pilotos y escuderías';
    const fb = (on, attr) => `<button class="fbtn ${on ? 'on' : ''}" ${attr}>${on ? 'Siguiendo' : 'Seguir'}</button>`;
    body = `<div class="tseg"><button data-pick="d" aria-pressed="${isD}">Pilotos</button><button data-pick="t" aria-pressed="${!isD}">Escuderías</button></div>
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
  const gs2 = gapOf(race, sec), gap = /^\+[\d.]+$/.test(gs2) ? `${(+gs2).toFixed(1)} s` : null;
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
function gpResumen(g) {
  const st = gpState(g), race = raceOf(g);
  if (st === 'done' && race.R) return flow(g, 1) + raceFacts(g) + mine(g, 1) + polls(g) + `<button class="cta" data-set="tab=ses">Ver resultados completos</button>`;
  return sessions(g) + (g === currentGP() ? stakes() : '') + polls(g) + form(g) + mine(g, 1) + lastYear(g);
}
/* Sesiones: una tabla distinta por tipo de sesión */
const drvCell = (r, extra) => `<span class="tx"><b>${esc(DR[r[0]].n)}</b><small>${tk(r[1])} ${esc(tname(r[1]))}${extra || ''}</small></span>`;
const meCls = r => S.fd.has(r[0]) || S.ft.has(r[1]) ? 'me' : '';
function tblRace(s) {
  return `<div class="pc rt">${s.R.map(r => { const o = out(r), mv = !o && r[6] ? r[6] - r[2] : 0, p = ptsOf(s, r);
    return `<button class="rr ${meCls(r)} ${o ? 'o' : ''}" data-go="drv:${r[0]}"><span class="ps">${o ? '–' : r[2]}</span>${dv(r[0], r[1], 40)}${drvCell(r, ` · salió ${r[6] ? ord(r[6]) : 'de pits'}${mv ? ` <i class="${mv > 0 ? 'up' : 'dn'}">${mv > 0 ? '▲' : '▼'}${Math.abs(mv)}</i>` : ''}`)}
      <span class="tm2"><b>${o ? (r[3] === 'DNF' ? 'Abandonó' : r[3] === 'DNS' ? 'No salió' : esc(r[3])) : esc(gapOf(s, r))}</b><small>${o ? 'vuelta ' + r[5] : (r[7] != null ? r[7] + (r[7] === 1 ? ' parada' : ' paradas') : '')}</small></span><span class="pp">${p ? '+' + p : ''}</span></button>`; }).join('')}</div>`;
}
function tblGrid(s) {                  // parrilla escalonada, como se forma en la pista
  if (!s.grid || !s.grid.length) return `<div class="note"><b>Sin parrilla.</b> No está disponible para esta sesión.</div>`;
  return `<div class="blk"><h3>Parrilla de salida</h3><div class="grd">${s.grid.map(x => `<button class="gs ${x[2] % 2 ? '' : 'r'} ${S.fd.has(x[0]) ? 'me' : ''}" data-go="drv:${x[0]}" style="--c:${tcol(x[1])}"><span class="n">${x[2]}</span>${dv(x[0], x[1], 36)}<span class="b"><b>${esc(DR[x[0]].a)}${DR[x[0]].num != null ? `<i>${DR[x[0]].num}</i>` : ''}</b><small>${esc(x[3] || '—')}</small></span></button>`).join('')}</div>
    <div class="cap">Es la parrilla real, con sanciones aplicadas; por eso puede diferir del orden de la clasificación.</div></div>`;
}
function tblFast(s) {
  if (!s.fast || !s.fast.length) return `<div class="note"><b>Sin vueltas rápidas.</b> Solo están disponibles para la carrera.</div>`;
  const best = s.fast[0];
  return `<div class="pc rt">${s.fast.map(x => { const r = s.R.find(y => y[0] === x[0]) || [x[0], null];
    return `<button class="rr ${meCls(r)}" data-go="drv:${x[0]}"><span class="ps">${x[1]}</span>${dv(x[0], r[1], 40)}${drvCell(r, ` · vuelta ${x[2]}`)}<span class="tm2"><b>${esc(x[3] || '—')}</b><small>${x[4] ? x[4].toFixed(1) + ' km/h' : ''}</small></span></button>`; }).join('')}</div>`;
}
function tblPits(g, s) {               // estrategia: en qué vuelta paró cada quien (el proveedor no dice con qué neumático)
  if (!s.pits || !s.pits.length) return `<div class="note"><b>Sin paradas.</b> No hay paradas registradas de esta ${s.k === 'race' ? 'carrera' : 'sesión'}.</div>`;
  const laps = s.laps || s.R[0][5], by = {}; s.pits.forEach(p => (by[p[0]] = by[p[0]] || []).push(p));
  const rows = s.R.map(r => { const ps = (by[r[0]] || []).sort((a, b) => a[2] - b[2]), done = r[5] || 0; let prev = 0, segs = '';
    [...ps.map(p => p[2]), done].forEach((l, n) => { if (l > prev) segs += `<i style="left:${prev / laps * 100}%;width:${(l - prev) / laps * 100}%" class="${n % 2 ? 'b' : ''}"><em>${l - prev}</em></i>`; prev = l; });
    return `<div class="stg ${meCls(r)}"><b>${esc(DR[r[0]].a)}</b><span class="bar2" style="--c:${tcol(r[1])}">${segs}${ps.map(p => `<u style="left:${p[2] / laps * 100}%"></u>`).join('')}</span></div>`; }).join('');
  const fast = s.pits.filter(p => /^\d+\.\d+$/.test(p[3] || '')).sort((a, b) => a[3] - b[3]).slice(0, 5);
  return `<div class="blk"><h3>Estrategia · en qué vuelta paró cada uno</h3><div class="stgx"><span>1</span><span>${Math.round(laps / 2)}</span><span>${laps}</span></div>${rows}
      <div class="cap">Cada tramo es una tanda entre paradas; el número son las vueltas que duró.</div></div>
    <div class="blk"><h3>Pasos por pits más rápidos</h3>${fast.map((p, n) => { const r = s.R.find(y => y[0] === p[0]) || [p[0], null]; return `<div class="kv"><span>${n + 1}. ${esc(DR[p[0]].n)} <small style="color:var(--t3)">· vuelta ${p[2]}</small></span><b>${p[3]} s</b></div>`; }).join('')}
      <div class="cap">Tiempo total en la calle de pits (entrada, cambio y salida), no solo el cambio de neumáticos.</div></div>`;
}
function tblQuali(s) {
  const lab = s.k === 'sq' ? 'SQ' : 'Q'; let h = '', cut = 0;
  const best = [3, 4, 5].map(c => s.R.map(r => r[c]).filter(Boolean).sort()[0]);
  s.R.forEach((r, n) => { const seg = r[5] ? 3 : r[4] ? 2 : 1;
    if (n && seg !== cut) h += `<div class="qcut">Eliminados en ${lab}${seg}</div>`; cut = seg;
    h += `<button class="rr q ${meCls(r)}" data-go="drv:${r[0]}"><span class="ps">${r[2]}</span><span class="tx"><b>${tk(r[1])} ${esc(DR[r[0]].s)}</b></span>${[3, 4, 5].map((c, k) => `<span class="qt2 ${r[c] && r[c] === best[k] ? 'best' : ''} ${k + 1 === seg ? 'fin' : ''}">${r[c] || '—'}</span>`).join('')}</button>`; });
  return `<div class="pc rt"><div class="qh"><span></span><span>${lab}1</span><span>${lab}2</span><span>${lab}3</span></div>${h}</div>
    <div class="cap" style="padding:0 4px">En verde, el mejor tiempo de cada tramo. La parrilla definitiva, con sanciones, está en Carrera › Parrilla.</div>`;
}
function tblPractice(s) {
  return `<div class="pc rt">${s.R.map(r => `<button class="rr ${meCls(r)}" data-go="drv:${r[0]}"><span class="ps">${r[2]}</span>${dv(r[0], r[1], 40)}${drvCell(r, r[5] ? ` · ${r[5]} vueltas` : '')}<span class="tm2"><b>${esc(r[3] || 'Sin tiempo')}</b><small>${r[2] === 1 ? '' : esc(r[4] || '')}</small></span></button>`).join('')}</div>`;
}
function gpSes(g, c) {
  const i = G.indexOf(g), s = g.S.find(x => x.k === c.ses) || lastDone(g) || nextSession(g) || g.S[0], st = stt(s);
  const pills = `<div class="pills sp">${g.S.map(x => `<button class="pill" data-set="ses=${x.k}" aria-pressed="${x === s}">${SNS[x.k]}${stt(x) === 'live' ? '<span class="b lv">●</span>' : ''}</button>`).join('')}</div>`;
  let body;
  if (st === 'sched' || st === 'live' || !s.R || !s.R.length) {
    body = `<div class="blk wait"><div class="big">${st === 'live' ? '🔴' : st === 'sched' ? '🕐' : '📭'}</div><b>${st === 'live' ? 'En pista ahora' : st === 'sched' ? `${dwl(s.d)} ${dm(s.d)} · ${hm(s.d)}` : 'Sin resultados'}</b>
      ${st === 'sched' ? `<div class="cd" data-cd="${start(s)}">${cdText(start(s) - nowMs())}</div><p>${s.k === 'race' ? 'Aquí verás el resultado, la parrilla, las vueltas rápidas y la estrategia de pits.' : s.k === 'q' || s.k === 'sq' ? 'Aquí verás los tiempos de cada tramo y quién quedó eliminado.' : 'Aquí verás el mejor tiempo de cada piloto y sus vueltas.'}</p>
        <div class="swr big"><span class="tx"><b>Avisarme de esta sesión</b><small>Recordatorio 15 min antes y resultado al terminar.</small></span>${sw(gset(i).has(s.k), `data-sbell="${i}:${s.k}"`, 'Avisarme')}</div>` : st === 'live' ? '<p>La vista en vivo se diseña en el siguiente paso, con lo que midamos este fin de semana.</p>' : ''}</div>`;
  } else if (s.k === 'race' || s.k === 'spr') {
    const subs = [['res','Resultado'],['flow','Flujo'],['grid','Parrilla'],['fast','V. rápidas'],['pits','Pits']].filter(x => s.k === 'race' || x[0] === 'res' || x[0] === 'grid'), sub = subs.some(x => x[0] === c.sub) ? c.sub : 'res';
    body = `<div class="tseg sm">${subs.map(([k, l]) => `<button data-set="sub=${k}" aria-pressed="${sub === k}">${l}</button>`).join('')}</div>` + (sub === 'pits' ? tblPits(g, s) : sub === 'flow' ? flow(g) : ({res:tblRace, grid:tblGrid, fast:tblFast})[sub](s));
  } else body = (s.k === 'q' || s.k === 'sq' ? tblQuali : tblPractice)(s);
  return pills + `<div class="sline">${SN[s.k]} · ${dwl(s.d)} ${dm(s.d)}, ${hm(s.d)}${hasRes(s) && (s.k === 'race' || s.k === 'spr') ? ` · ${s.R[0][5]} vueltas` : ''}</div>` + body;
}
function gpCirc(g) {
  const i = G.indexOf(g), C = g.C, H = g.H || [], cnt = {}; H.forEach(h => { cnt[h[1]] = (cnt[h[1]] || 0) + 1; });
  const top = Object.entries(cnt).sort((a, b) => b[1] - a[1]).filter(x => x[1] > 1).slice(0, 4);
  return `<div class="blk"><h3>${esc(tl(g.circ))}</h3><button class="trkw" data-sheet="trk:${i}" aria-label="Ampliar el trazado">${trackSvg(g, 'full')}<span class="zm">⤢ Ampliar</span></button>${TR[g.cid] ? trackLegend(g) : ''}</div>
    <div class="tiles c3"><div class="tile"><b>${C.len ? C.len.toFixed(3) : '—'}</b><span>km por vuelta</span></div><div class="tile"><b>${C.laps || '—'}</b><span>vueltas</span></div><div class="tile"><b>${turns(g) || km(C.dist)}</b><span>${turns(g) ? 'curvas' : 'km de carrera'}</span></div></div>
    <div class="blk"><h3>Datos del circuito</h3><div class="kv"><span>Ciudad</span><b>${esc(g.city)}</b></div><div class="kv"><span>Distancia de carrera</span><b>${km(C.dist)} km</b></div>
      ${C.rec ? `<div class="kv"><span>Récord de vuelta</span><b>${C.rec.time} · ${esc(C.rec.driver)} (${C.rec.year})</b></div>` : ''}
      ${C.first ? `<div class="kv"><span>Primer Gran Premio</span><b>${C.first}</b></div>` : ''}${C.cap ? `<div class="kv"><span>Capacidad</span><b>${C.cap.toLocaleString('es-MX')}</b></div>` : ''}</div>
    ${top.length ? `<div class="blk"><h3>Más victorias aquí · desde 2012</h3>${top.map(([id, n]) => `<div class="kv"><span>${esc(DR[id].n)}</span><b>${n}</b></div>`).join('')}</div>` : ''}
    ${H.length ? `<div class="blk"><h3>Ganadores anteriores</h3><div class="hh"><span>Año</span><span>Ganador</span><span>Pole</span></div>${H.map(h => `<div class="hr"><span>${h[0]}</span><b>${esc(DR[h[1]].n)}</b><span>${h[4] ? esc(DR[h[4]].s) : '—'}</span></div>`).join('')}</div>` : `<div class="note"><b>Sin historial.</b> Es la primera vez que se corre aquí, o no hay ediciones anteriores registradas (el historial empieza en 2012).</div>`}`;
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
  return `<div class="view"><div class="top">${backBtn}<button class="ttl" data-go="champ" aria-label="Ver la Fórmula 1">${SPI.f1} Fórmula 1 · Ronda ${g.r} de ${rounds().length}</button>${gpBell(g) || '<span class="ib"></span>'}<button class="ib" data-toast="Compartir abre la hoja del sistema, igual que en fútbol.">${shareIc}</button></div>
    <div class="scroll">${st === 'done' ? '' : laRow('f1' + i, S.fd.size > 0 || S.ft.size > 0, st === 'live' ? 1 : 0)}<div class="gph"><div class="fl">${g.fl}</div><h2>${esc(g.full)}</h2><p>${esc(tl(g.circ))} · ${range(g)}</p>${badge(g)}${gpMid(g)}</div>
      <div class="gtabs" role="tablist">${tabs.map(([k, l]) => `<button class="gt" role="tab" data-set="tab=${k}" aria-selected="${c.tab === k}">${l}</button>`).join('')}</div>
      <div class="pane">${pane}</div></div></div>`;
}

/* ── Trazados propios: forma, sectores, meta, sentido y curvas numeradas (tracks.json) ── */
function trackSvg(g, mode) {
  const m = TR[g.cid]; if (!m) return `<img class="trk" src="img/c${g.cid}.webp" alt="Trazado de ${esc(tl(g.circ))}">`;
  const [sx, sy, a] = m.s, full = mode === 'full';
  const cas = full ? m.d.map(d => `<path d="${d}" class="cas"/>`).join('') : '';
  const paths = m.d.map((d, i) => `<path d="${d}" class="${full ? 'sc' + (i + 1) : 'mono'}"/>`).join('');
  const corners = full ? m.c.map(([n, x, y, lx, ly]) => `<line class="ld" x1="${x}" y1="${y}" x2="${lx}" y2="${ly}"/><circle class="cn" cx="${lx}" cy="${ly}" r="${n.length > 2 ? 29 : 25}"/><text class="ct" x="${lx}" y="${ly + 9}">${n}</text>`).join('') : '';
  const fin = `<g transform="translate(${sx} ${sy}) rotate(${a})"><rect class="fin" x="-7" y="${full ? -30 : -42}" width="14" height="${full ? 60 : 84}" rx="3"/>${full ? '<path class="arr" d="M20 -48h36m-12 -11 12 11-12 11"/>' : ''}</g>`;
  return `<svg class="tsvg ${mode}" viewBox="0 0 ${m.w} ${m.h}" role="img" aria-label="Trazado de ${esc(tl(g.circ))}">${cas}${paths}${corners}${fin}</svg>`;
}
const turns = g => { const m = TR[g.cid]; return m && m.c.length ? Math.max(...m.c.map(c => parseInt(c[0]))) : null; };
const trackLegend = g => `<div class="leg"><span><i style="background:var(--s1)"></i>Sector 1</span><span><i style="background:var(--s2)"></i>Sector 2</span><span><i style="background:var(--s3)"></i>Sector 3</span><span><i class="fn"></i>Meta y sentido de la carrera</span>${turns(g) ? `<span><i class="nb">7</i>Número de curva</span>` : ''}</div>`;
function zoomApply() {
  const el = $('#tzm'); if (!el) return; const svg = $('svg', el), [, , W, H] = svg.getAttribute('data-vb').split(' ').map(Number), v = S.zv;
  v.k = Math.max(1, Math.min(6, v.k)); const w = W / v.k, h = H / v.k;
  v.x = Math.max(0, Math.min(W - w, v.x)); v.y = Math.max(0, Math.min(H - h, v.y));
  svg.setAttribute('viewBox', `${v.x} ${v.y} ${w} ${h}`);
}
function zoomBy(f, px, py) {                 // acerca o aleja manteniendo fijo el punto (px, py) de la pantalla, en fracción 0–1
  const el = $('#tzm'); if (!el) return; const [, , W, H] = $('svg', el).getAttribute('data-vb').split(' ').map(Number), v = S.zv;
  const k = Math.max(1, Math.min(6, v.k * f)), ax = v.x + W / v.k * px, ay = v.y + H / v.k * py;
  v.k = k; v.x = ax - W / k * px; v.y = ay - H / k * py; zoomApply();
}
function zoomInit() {
  const el = $('#tzm'); if (!el) return; const svg = $('svg', el); svg.setAttribute('data-vb', svg.getAttribute('viewBox')); zoomApply();
  const pts = new Map(); let last = 0;
  const rel = e => { const r = el.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
  el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); last = 0; });
  el.addEventListener('pointermove', e => { if (!pts.has(e.pointerId)) return; const [, , W, H] = svg.getAttribute('data-vb').split(' ').map(Number), r = el.getBoundingClientRect(), prev = pts.get(e.pointerId);
    if (pts.size === 1) { S.zv.x -= (e.clientX - prev[0]) / r.width * W / S.zv.k; S.zv.y -= (e.clientY - prev[1]) / r.height * H / S.zv.k; zoomApply(); }
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2) { const [p, q] = [...pts.values()], dist = Math.hypot(p[0] - q[0], p[1] - q[1]); if (last) zoomBy(dist / last, ((p[0] + q[0]) / 2 - r.left) / r.width, ((p[1] + q[1]) / 2 - r.top) / r.height); last = dist; } });
  const up = e => { pts.delete(e.pointerId); last = 0; }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.addEventListener('wheel', e => { e.preventDefault(); const [px, py] = rel(e); zoomBy(e.deltaY < 0 ? 1.2 : 1 / 1.2, px, py); }, {passive:false});
  el.addEventListener('dblclick', e => { const [px, py] = rel(e); zoomBy(2, px, py); });
}

/* ── Encuestas (Predicciones): tres preguntas por Gran Premio, solo porcentajes ── */
function questions(g) {
  const b = beforeGP(g).d.filter(e => e.t), top = b.slice(0, 3).map(e => [e.id, DR[e.id].a, DR[e.id].s]), other = ['o', 'Otro', 'piloto'], race = raceOf(g), q = g.S.find(s => s.k === 'q');
  const mineId = [...S.fd].find(id => b.some(e => e.id === id));
  const qs = [
    {k:'win', q:'¿Quién gana la carrera?', closes:start(race), opts:[...top, other], pct:[41, 27, 18, 14], ans:hasRes(race) ? race.R[0][0] : null},
    {k:'pole', q:'¿Quién se lleva la pole?', closes:start(q), opts:[...top, other], pct:[38, 26, 20, 16], ans:hasRes(q) ? q.R[0][0] : null}];
  if (mineId) { const r = hasRes(race) && race.R.find(x => x[0] === mineId);
    qs.push({k:'pts', q:`¿${DR[mineId].s} termina en los puntos?`, closes:start(race), opts:[['si', 'Sí', 'entre los 10'], ['no', 'No', 'fuera de puntos']], pct:[34, 66], ans:r ? (ptsOf(race, r) ? 'si' : 'no') : null}); }
  else qs.push({k:'fl', q:'¿Quién marca la vuelta rápida?', closes:start(race), opts:[...top, other], pct:[35, 29, 19, 17], ans:hasRes(race) && race.fl ? race.fl[0] : null});
  return qs;
}
function polls(g) {                    // encabezado, carrusel y botones iguales a las Predicciones de fútbol; solo porcentajes
  const i = G.indexOf(g), qs = questions(g), now = nowMs(), done = qs.filter(x => S.votes[`${i}:${x.k}`] != null).length;
  const cards = qs.map(x => { const key = `${i}:${x.k}`, v = S.votes[key], closed = now >= x.closes, known = x.ans != null, show = v != null || closed, iso = new Date(x.closes).toISOString();
    const right = k => known && (k === x.ans || k === 'o' && !x.opts.some(o => o[0] === x.ans));
    const st = known ? (v == null ? 'Cerrada' : right(v) ? '✓ Acertaste' : '✗ No acertaste') : closed ? 'Cerrada · esperando el resultado' : `Cierra ${dwl(iso)} ${hm(iso)}`;
    return `<div class="prd"><h4>${esc(x.q)}</h4><div class="pro">${x.opts.map((o, n) => `<button class="po ${String(v) === String(o[0]) ? 'sel' : ''} ${right(o[0]) ? 'win' : ''} ${show ? 'done' : ''}" ${closed || v != null ? 'disabled' : `data-vote="${key}:${o[0]}"`}><b>${esc(o[1])}</b><span>${esc(o[2])}</span>${show ? `<em>${x.pct[n]}%</em>` : ''}</button>`).join('')}</div>
      <div class="prs ${known && v != null ? (right(v) ? 'ok' : 'ko') : ''}">${st}</div></div>`; }).join('');
  return `<div class="prh"><i></i><b>Predicciones</b><span>· Fórmula 1</span><span class="eg">ejemplo</span><span class="sp1"></span><em>${done}/${qs.length}</em></div><div class="prc pq" id="pq">${cards}</div><div class="prhint">Desliza para más →</div>`;
}

/* ── Estadísticas de la temporada, calculadas con los resultados ── */
function season() {
  const key = S.moment + Math.floor(nowMs() / 60e3); if (M.sk === key) return M.ss;
  const d = {}, t = {}, get = (o, id) => o[id] || (o[id] = {id, wins:0, pods:0, poles:0, fl:0, dnf:0, races:0, best:99, gs:0, gn:0, fs:0, fn:0, one2:0, by:{}});
  for (const g of rounds()) { const gi = G.indexOf(g), race = raceOf(g), q = g.S.find(s => s.k === 'q');
    for (const s of g.S) if (PTS[s.k] && hasRes(s)) for (const r of s.R) { const p = ptsOf(s, r); get(d, r[0]).by[gi] = (get(d, r[0]).by[gi] || 0) + p; if (r[1]) get(t, r[1]).by[gi] = (get(t, r[1]).by[gi] || 0) + p; }
    if (hasRes(q)) { get(d, q.R[0][0]).poles++; if (q.R[0][1]) get(t, q.R[0][1]).poles++; }
    if (!hasRes(race)) continue;
    if (race.fl) { get(d, race.fl[0]).fl++; const r = race.R.find(x => x[0] === race.fl[0]); if (r && r[1]) get(t, r[1]).fl++; }
    if (race.R[0][1] && race.R[0][1] === race.R[1][1]) get(t, race.R[0][1]).one2++;
    for (const r of race.R) { const e = get(d, r[0]), te = r[1] ? get(t, r[1]) : null, o = out(r); e.races++;
      if (o) { if (r[3] !== 'DNS') e.dnf++; } else { e.best = Math.min(e.best, r[2]); e.fs += r[2]; e.fn++; if (r[2] === 1) { e.wins++; if (te) te.wins++; } if (r[2] <= 3) { e.pods++; if (te) te.pods++; } }
      if (r[6]) { e.gs += r[6]; e.gn++; } }
  }
  M.sk = key; return M.ss = {d, t};
}
const sd = id => season().d[id] || {wins:0, pods:0, poles:0, fl:0, dnf:0, races:0, best:99, gs:0, gn:0, fs:0, fn:0, by:{}};
const st2 = id => season().t[id] || {wins:0, pods:0, poles:0, fl:0, one2:0, by:{}};
const doneRounds = () => rounds().filter(g => g.S.some(s => PTS[s.k] && hasRes(s)));
function h2h(a, b) {                   // quién quedó delante: clasificación y carrera
  let q = [0, 0], r = [0, 0];
  for (const g of rounds()) { const qs = g.S.find(s => s.k === 'q'), race = raceOf(g);
    if (hasRes(qs)) { const x = qs.R.find(v => v[0] === a), y = qs.R.find(v => v[0] === b); if (x && y) q[x[2] < y[2] ? 0 : 1]++; }
    if (hasRes(race)) { const x = race.R.find(v => v[0] === a), y = race.R.find(v => v[0] === b); if (x && y && !(out(x) && out(y))) r[out(y) || !out(x) && x[2] < y[2] ? 0 : 1]++; } }
  return {q, r};
}
const mate = id => { const e = table().d.find(x => x.id === id); if (!e || !e.t) return null; const c = {}; for (const g of rounds()) { const race = raceOf(g); if (hasRes(race) && race.R.some(r => r[0] === id && r[1] === e.t)) race.R.filter(r => r[1] === e.t && r[0] !== id).forEach(r => c[r[0]] = (c[r[0]] || 0) + 1); } const m = Object.entries(c).sort((x, y) => y[1] - x[1])[0]; return m ? +m[0] : null; };
const numTag = id => DR[id].num != null ? `<span class="cnm">#${DR[id].num}</span>` : '';

/* ── Campeonato completo ── */
function champTable(isD) {
  const tb = table(), rows = isD ? tb.d : tb.t, top = rows[0], prev = tableAt(start((lastDoneGP() || rounds()[0]).S[0]) - 1), pm = new Map(prev[isD ? 'd' : 't'].map(e => [e.id, e.pos]));
  const left = isD ? tb.left : tb.leftT, done = top.pts - rows[1].pts > left;
  return `<div class="pc"><div class="chh"><span></span><span>PTS</span><span>DIF</span></div>${rows.map(e => { const mv = pm.has(e.id) ? pm.get(e.id) - e.pos : 0, x = isD ? sd(e.id) : st2(e.id);
    const sub = [x.wins ? `${x.wins} V` : '', x.pods ? `${x.pods} P` : ''].filter(Boolean).join(' · ');
    const who = isD ? `${dv(e.id, e.t)}<span class="tx"><b>${esc(DR[e.id].n)}${e.pos === 1 && done ? ' 🏆' : ''}</b><small>${tk(e.t)} ${esc(tname(e.t))}${sub ? ' · ' + sub : ''}</small></span>`
      : `<span class="lg">${tlogo(e.id)}</span><span class="tx"><b>${esc(TM[e.id].n)}${e.pos === 1 && done ? ' 🏆' : ''}</b><small>${sub || tb.d.filter(v => v.t === e.id).slice(0, 2).map(v => esc(DR[v.id].s)).join(' · ')}</small>${ptSplit(e.id)}</span>`;
    return `<button class="chr ${e.pos === 1 ? 'l1' : ''} ${isD && S.fd.has(e.id) || !isD && S.ft.has(e.id) ? 'me' : ''}" data-go="${isD ? 'drv' : 'team'}:${e.id}"><span class="ps">${e.pos}${mv ? `<i class="${mv > 0 ? 'up' : 'dn'}">${mv > 0 ? '▲' : '▼'}${Math.abs(mv)}</i>` : ''}</span>${who}<span class="pts">${e.pts}</span><span class="df">${e.pos === 1 ? '' : '−' + (top.pts - e.pts)}</span></button>`; }).join('')}</div>
    <div class="cap" style="padding:0 4px">V: victorias · P: podios. Las flechas comparan con la tabla antes del último Gran Premio.</div>`;
}
const lastDoneGP = () => doneRounds().slice(-1)[0];
function ptSplit(tid) {                  // de dónde salen los puntos del equipo: un tramo por piloto
  const ds = Object.values(season().d).map(x => [x.id, rounds().reduce((s, g) => s + g.S.reduce((a, se) => a + (PTS[se.k] && hasRes(se) ? se.R.filter(r => r[0] === x.id && r[1] === tid).reduce((b, r) => b + ptsOf(se, r), 0) : 0), 0), 0)]).filter(x => x[1]).sort((a, b) => b[1] - a[1]);
  const tot = ds.reduce((s, x) => s + x[1], 0); if (!tot) return '';
  return `<span class="spl" style="--c:${tcol(tid)}">${ds.map((x, n) => `<i style="flex:${x[1]}" class="k${Math.min(n, 2)}"></i>`).join('')}</span><small class="spt2">${ds.map(x => `${esc(DR[x[0]].s)} ${x[1]}`).join(' · ')}</small>`;
}
function leadersBlock() {
  const all = Object.values(season().d), top = (f, lab, ic) => { const r = all.filter(x => x[f]).sort((a, b) => b[f] - a[f]).slice(0, 3); return r.length ? `<div class="tile l ldt"><span>${ic} ${lab}</span>${r.map((x, n) => `<button class="ldr2" data-go="drv:${x.id}"><em>${x[f]}</em>${esc(DR[x.id].s)}</button>`).join('')}</div>` : ''; };
  return `<div class="slabel">Líderes de la temporada</div><div class="tiles c2">${top('wins', 'Victorias', '🏆')}${top('pods', 'Podios', '🥂')}${top('poles', 'Poles', '⏱️')}${top('fl', 'Vueltas rápidas', '⚡')}</div>`;
}
function matrix(isD) {                 // puntos carrera por carrera (también es la vista de tabla de la gráfica)
  const tb = table(), rows = (isD ? tb.d : tb.t), gs = doneRounds(), S_ = season()[isD ? 'd' : 't'];
  return `<div class="st-t wd mx"><table><thead><tr><th>#</th><th>${isD ? 'Piloto' : 'Equipo'}</th>${gs.map(g => `<th title="${esc(g.n)}">${g.fl}</th>`).join('')}<th>PTS</th></tr></thead><tbody>
    ${rows.map(e => { const by = (S_[e.id] || {by:{}}).by; return `<tr class="${isD && S.fd.has(e.id) || !isD && S.ft.has(e.id) ? 'me' : ''}" data-go="${isD ? 'drv' : 'team'}:${e.id}"><td>${e.pos}</td><td class="tn"><span>${tk(isD ? e.t : e.id)}<i>${esc(isD ? DR[e.id].a : TM[e.id].n)}</i></span></td>${gs.map(g => { const p = by[G.indexOf(g)], mx = Math.max(...rows.map(o => ((S_[o.id] || {by:{}}).by[G.indexOf(g)]) || 0)); return `<td class="${p && p === mx ? 'hi' : ''}">${p == null ? '' : p || '·'}</td>`; }).join('')}<td class="tot">${e.pts}</td></tr>`; }).join('')}</tbody></table></div>
    <div class="cap" style="padding:0 4px">Puntos sumados en cada Gran Premio (sprint y carrera). En verde, quien más sumó ese fin de semana. Desliza hacia los lados.</div>`;
}
function evo(isD) {                    // evolución: puntos acumulados ronda por ronda de los cinco primeros
  const tb = table(), rows = (isD ? tb.d : tb.t).slice(0, 5), gs = doneRounds(), S_ = season()[isD ? 'd' : 't'], n = gs.length;
  const ser = rows.map(e => { let a = 0; return {e, v:gs.map(g => a += ((S_[e.id] || {by:{}}).by[G.indexOf(g)]) || 0)}; });
  const W = 340, H = 210, L = 30, R = 8, T = 10, B = 22, max = Math.ceil(Math.max(...ser.map(s => s.v[n - 1])) / 100) * 100, x = i => L + (W - L - R) * (n > 1 ? i / (n - 1) : 0), y = v => T + (H - T - B) * (1 - v / max);
  const grid = Array.from({length:max / 100 + 1}, (_, k) => k * 100).map(v => `<line class="gl" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="ax" x="${L - 5}" y="${y(v) + 3}" text-anchor="end">${v}</text>`).join('');
  const xt = gs.map((g, i) => i === 0 || i === n - 1 || (i + 1) % 5 === 0 ? `<text class="ax" x="${x(i)}" y="${H - 6}" text-anchor="middle">${g.r}</text>` : '').join('');
  const lines = ser.map((s, k) => `<path class="ln sr${k + 1}" d="${s.v.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('')}"/><circle class="en sr${k + 1}" cx="${x(n - 1)}" cy="${y(s.v[n - 1])}" r="4"/>`).join('');
  M.evo = {ser, gs, x, isD, W};
  return `<div class="blk viz"><h3>Puntos acumulados · ${isD ? 'cinco primeros pilotos' : 'cinco primeros equipos'}</h3>
      <div class="evw" id="evo"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Puntos acumulados por ronda">${grid}${xt}<text class="ax" x="${(L + W - R) / 2}" y="${H + 8}" text-anchor="middle">Ronda</text><line class="ch" id="evc" y1="${T}" y2="${H - B}" x1="-9" x2="-9"/>${lines}</svg><div class="tip" id="evt" hidden></div></div>
      <div class="evl">${ser.map((s, k) => `<button data-go="${isD ? 'drv' : 'team'}:${s.e.id}"><i class="sr${k + 1}"></i><span>${esc(isD ? DR[s.e.id].s : TM[s.e.id].n)}</span><b>${s.e.pts}</b></button>`).join('')}</div>
      <div class="cap">Toca la gráfica para ver los puntos en cada ronda. La tabla completa está en «Por carrera».</div></div>`;
}
function evoInit() {
  const el = $('#evo'); if (!el || !M.evo) return; const {ser, gs, x, isD, W} = M.evo, tip = $('#evt'), ch = $('#evc');
  const move = e => { const r = el.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * W; let i = 0, bd = 1e9; gs.forEach((g, k) => { const d = Math.abs(x(k) - px); if (d < bd) { bd = d; i = k; } });
    ch.setAttribute('x1', x(i)); ch.setAttribute('x2', x(i)); tip.hidden = false;
    tip.innerHTML = `<b>${gs[i].fl} Ronda ${gs[i].r} · ${esc(gs[i].n)}</b>${ser.slice().sort((a, b) => b.v[i] - a.v[i]).map(s => `<span><i class="sr${ser.indexOf(s) + 1}"></i>${esc(isD ? DR[s.e.id].s : TM[s.e.id].n)}<em>${s.v[i]}</em></span>`).join('')}`;
    tip.style.left = Math.max(0, Math.min(r.width - 150, x(i) / W * r.width + (x(i) > W / 2 ? -160 : 10))) + 'px'; };
  el.addEventListener('pointermove', move); el.addEventListener('pointerdown', move);
  el.addEventListener('pointerleave', () => { tip.hidden = true; ch.setAttribute('x1', -9); ch.setAttribute('x2', -9); });
}
function champ(c) {
  if (c.ss) return F1H.league(c);          // una temporada anterior (f1h.js)
  const isD = S.champ === 'd', tabs = [['tabla','Tabla'],['carrera','Por carrera'],['evo','Evolución']];
  const seg = `<div class="tseg"><button data-champ="d" aria-pressed="${isD}">Pilotos</button><button data-champ="t" aria-pressed="${!isD}">Constructores</button></div>`;
  const pane = c.tab === 'tabla' ? champTable(isD) + (isD ? leadersBlock() : '') : c.tab === 'carrera' ? matrix(isD) : evo(isD);
  const tb = table();
  return `<div class="view"><div class="top">${backBtn}<div class="ttl">${SPI.f1} Campeonato ${D.season}</div><span class="ib"></span></div>
    <div class="scroll"><div class="calh sea">${F1H.pill(c)}<span>${doneRounds().length} de ${rounds().length} Grandes Premios · ${tb.races ? (tb.races === 1 ? 'queda 1 carrera' : `quedan ${tb.races} carreras`) : 'temporada terminada'}</span></div>
      ${ptabs(tabs, c)}<div class="pane p2">${seg}${pane}</div></div></div>`;
}
const ptabs = (tabs, c) => `<div class="ptabs" role="tablist">${tabs.map(([k, l]) => `<button class="pt" role="tab" data-set="tab=${k}" aria-selected="${c.tab === k}">${l}</button>`).join('')}</div>`;
const strip = arr => `<div class="strip">${arr.map(([v, l]) => `<div><b>${v}</b><span>${l}</span></div>`).join('')}</div>`;
const kv = (l, v) => `<div class="kv"><span>${l}</span><b>${v}</b></div>`;

/* ── «Su camino en la tabla» de los dos equipos de un partido: pieza común de la previa de fútbol, NFL y NBA ──
   Es la gráfica del perfil de equipo (fbp.js, clases «fqev») con dos líneas, una del color de cada equipo. Al tocar una
   jornada o semana se lee el lugar de los dos. Cada deporte calcula sus lugares y llama a camino() con:
   {key, unit:'Jornada'|'Semana', pre:'J'|'S', rounds:[números], n:equipos en la tabla, marks:[lugares con línea y etiqueta],
    teams:[{a:siglas, name, logo, c:color, pos:[lugar por ronda], sub}], cap}. La ronda tocada se guarda por partido. */
/* ── El cuadro de eliminatorias: una sola pieza para todos los deportes (perfil de liga y pestaña Tabla del partido) ──
   o.cols: [{t:'Cuartos de final', ties:[{a, b, w, v, done, cur, g2, legs:[{t, attr, cur}]}]}]. a y b son los equipos (null = por definir);
   w, cuál avanzó (0 o 1); v, los dos números de la llave (global en fútbol, juegos ganados en una serie, marcador si es a partido único);
   cur, la llave del partido que se está viendo; g2, los juegos de una serie van a dos columnas. o.side(id) da {img, n, attr} de un equipo;
   o.miss, las rondas que todavía no tienen partidos; o.champ, {img, n} del campeón; o.hi, los equipos del partido abierto (su camino va
   arriba); o.key distingue un cuadro de otro para centrarlo una sola vez; o.cap, el pie. */
function cuadro(o) {
  const cols = o.cols, hi = new Set(o.hi || []), has = t => hi.has(t.a) || hi.has(t.b) ? 1 : 0;
  for (let i = 0; i < cols.length - 1; i++) { const nxt = new Set(cols[i + 1].ties.flatMap(t => [t.a, t.b])); for (const t of cols[i].ties) if (t.w == null && t.done) t.w = nxt.has(t.a) ? 0 : nxt.has(t.b) ? 1 : null; }          // si quedó igual, avanzó el que aparece en la ronda siguiente
  cols[cols.length - 1].ties.sort((x, y) => (y.cur ? 2 : has(y)) - (x.cur ? 2 : has(x)));
  for (let i = cols.length - 2; i >= 0; i--) { const ord = cols[i + 1].ties.flatMap(t => hi.has(t.b) && !hi.has(t.a) ? [t.b, t.a] : [t.a, t.b]), pos = t => Math.min(...[t.a, t.b].map(z => ord.indexOf(z)).filter(z => z >= 0), 9999);
    cols[i].ties.sort((x, y) => pos(x) - pos(y) || (y.cur ? 2 : has(y)) - (x.cur ? 2 : has(x))); }          // cada llave queda a la altura de la que le sigue
  const side = (t, i) => { const id = i ? t.b : t.a; if (id == null) return `<button disabled><span>Por definir</span><b></b></button>`;
    const s = o.side(id), w = t.w === i, l = t.w != null && !w; return `<button class="${w ? 'w' : l ? 'l' : ''}" ${s.attr}>${s.img}<span>${esc(s.n)}</span><b>${t.v ? t.v[i] : ''}</b></button>`; };
  /* Si la última ronda con partidos tiene dos llaves, la que sigue es la final y no hay misterio: el ganador de una contra el de la otra.
     En vez de «Por definir» va «Toluca o Cruz Azul» (o el que ya avanzó). Con más llaves el cruce depende del sorteo o de la tabla. */
  const lastT = cols[cols.length - 1].ties, fut = i => { const t = lastT.length === 2 ? lastT[i] : null; if (!t || t.a == null || t.b == null) return 'Por definir';
    return esc(t.w != null ? o.side(t.w ? t.b : t.a).n : `${o.side(t.a).n} o ${o.side(t.b).n}`); };
  const tie = t => `<div class="tie${t.cur ? ' cur' : ''}">${side(t, 0)}${side(t, 1)}<div class="legs${t.g2 ? ' g2' : ''}">${t.legs.map(l => `<button ${l.cur ? 'class="on"' : ''} ${l.attr || ''}>${l.t}</button>`).join('')}</div></div>`;
  return `${o.champ ? `<div class="fqcham">🏆<span><small>Campeón</small><b>${esc(o.champ.n)}</b></span>${o.champ.img}</div>` : ''}
      <div class="fqbr" data-k="${o.key}">${cols.map(c => `<div class="col"><h4>${c.t}</h4><div class="ts">${c.ties.map(tie).join('')}</div></div>`).join('')}${(o.miss || []).map((r, n) => `<div class="col"><h4>${r}</h4><div class="ts"><div class="tie tbd"><span>${n ? 'Por definir' : fut(0)}</span><span>${n ? 'Por definir' : fut(1)}</span></div></div></div>`).join('')}</div>
      <div class="cap" style="padding:0 4px">${o.cap}</div>`;
}
/* Al abrir un cuadro con llave resaltada, se desliza solo hasta su ronda; al repintar la misma pantalla se queda donde lo dejó el usuario. */
const CUA = {k:'', x:0};
function cuadroInit() {
  const el = document.querySelector('#phone .fqbr'); if (!el) { CUA.k = ''; return; }
  if (el.dataset.k === CUA.k) el.scrollLeft = CUA.x;
  else { const t = el.querySelector('.tie.cur'), col = t && t.closest('.col'); CUA.k = el.dataset.k; el.scrollLeft = col ? Math.max(0, col.offsetLeft - el.offsetLeft - (el.clientWidth - col.offsetWidth) / 2) : 0; CUA.x = el.scrollLeft;
    if (t) setTimeout(() => { const sc = t.closest('.scroll'); if (!sc || !t.isConnected) return;          // si la llave quedó abajo de lo visible (una final junto a ocho octavos), la pantalla baja hasta ella
      const r = t.getBoundingClientRect(), s = sc.getBoundingClientRect(), z = sc.offsetHeight / s.height || 1; if (r.bottom > s.bottom - 100 / z) sc.scrollTop += ((r.top + r.height / 2) - (s.top + s.height / 2)) * z; }, 0); }
  el.addEventListener('scroll', () => { CUA.x = el.scrollLeft; }, {passive:true});
}
const CAM = {sel:{}, d:{}};
function caminoBody(o) {
  const R = o.rounds.length, W = 100, H = 50, x = i => 2 + i * 96 / Math.max(1, R - 1), y = p => 3 + (p - 1) * 44 / Math.max(1, o.n - 1), yp = p => y(p) / H * 100;
  const sel = CAM.sel[o.key] != null && CAM.sel[o.key] < R ? CAM.sel[o.key] : R - 1, xs = x(sel);
  const step = Math.ceil(R / 7), tk = []; for (let i = 0; i < R; i += step) tk.push(i);          // marcas del eje: unas siete, y siempre la última
  if (tk[tk.length - 1] !== R - 1) { if (R - 1 - tk[tk.length - 1] < step * .6 && tk.length > 1) tk.pop(); tk.push(R - 1); }
  return `<div class="fqev cam"><div class="ch"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${o.marks.map(p => `<path d="M2 ${y(p)}H98" class="gr"/>`).join('')}${tk.map(i => `<path d="M${x(i)} 2V48" class="gv"/>`).join('')}${o.teams.map(t => `<polyline points="${t.pos.map((p, i) => `${x(i).toFixed(2)},${y(p).toFixed(2)}`).join(' ')}" class="on" style="stroke:${t.c}"/>`).join('')}</svg>
      ${o.teams.map(t => t.pos.map((p, i) => `<i class="fqdt" style="left:${x(i)}%;top:${yp(p)}%;background:${t.c}"></i>`).join('')).join('')}
      <i class="fqgl" style="left:${xs}%"></i>${o.teams.map(t => `<b class="fqd" style="left:${xs}%;top:${yp(t.pos[sel])}%;background:${t.c}"></b>`).join('')}
      <span class="fqtip ${xs > 60 ? 'r' : xs < 40 ? 'l' : ''}" style="left:${xs}%">${o.unit} ${o.rounds[sel]}${o.teams.map(t => ` · <i style="background:${t.c}"></i>${esc(t.a)} <b>${ord(t.pos[sel])}</b>`).join('')}</span>
      ${o.rounds.map((r, i) => `<button class="fqcol" data-cam="${o.key}:${i}" style="left:${x(i)}%;width:${96 / Math.max(1, R - 1)}%" aria-label="${o.unit} ${r}: ${o.teams.map(t => `${esc(t.name)}, ${ord(t.pos[i])} lugar`).join('; ')}"></button>`).join('')}
      ${o.marks.map(p => `<span class="yl" style="top:${yp(p)}%">${ord(p)}</span>`).join('')}</div>
    <div class="xl">${tk.map(i => `<span style="left:${x(i)}%">${o.pre}${o.rounds[i]}</span>`).join('')}</div></div>`;
}
function camino(o) {
  if (o.rounds.length < 3 || o.teams.some(t => !t.pos || t.pos.length !== o.rounds.length)) return '';
  CAM.d[o.key] = o; const [a, b] = o.teams, sub = t => t.sub ? `<small>${esc(t.sub)}</small>` : '';
  return `<div class="blk"><h3>Su camino en la tabla</h3><div class="sides cams"><span><i style="background:${a.c}"></i>${a.logo}${esc(a.name)}${sub(a)}</span><span>${esc(b.name)}${sub(b)}${b.logo}<i style="background:${b.c}"></i></span></div>${caminoBody(o)}${o.cap ? `<div class="cap">${o.cap}</div>` : ''}</div>`;
}
document.addEventListener('click', e => {          // tocar una jornada o semana: se redibuja solo la gráfica, sin mover la pantalla
  const b = e.target.closest('[data-cam]'); if (!b) return;
  const j = b.dataset.cam.lastIndexOf(':'), key = b.dataset.cam.slice(0, j), el = b.closest('.cam');
  CAM.sel[key] = +b.dataset.cam.slice(j + 1); if (el && CAM.d[key]) el.outerHTML = caminoBody(CAM.d[key]);
});
const tile = (v, l) => `<div class="tile"><b>${v}</b><span>${l}</span></div>`;
const flagOf = cc => cc ? String.fromCodePoint(...[...cc].map(ch => 127397 + ch.charCodeAt(0))) : '';
const CTRY = {MX:'México',AR:'Argentina',ES:'España',FI:'Finlandia',DE:'Alemania',GB:'Reino Unido',NL:'Países Bajos',FR:'Francia',CA:'Canadá',MC:'Mónaco',TH:'Tailandia',JP:'Japón',NZ:'Nueva Zelanda',AU:'Australia',IT:'Italia',BR:'Brasil',US:'Estados Unidos',DK:'Dinamarca',SE:'Suecia',EE:'Estonia',BG:'Bulgaria'};
const fmtBorn = iso => { const [y, m, d] = iso.split('-').map(Number), now = new Date(nowMs()), age = now.getUTCFullYear() - y - (now.getUTCMonth() + 1 < m || now.getUTCMonth() + 1 === m && now.getUTCDate() < d ? 1 : 0); return `${d} ${MES[m - 1]} ${y} · ${age} años`; };
const vsRow = (a, lab, b) => `<div class="vs"><b class="${a >= b ? '' : 'dim'}">${a}</b><span>${lab}</span><b class="${b >= a ? '' : 'dim'}">${b}</b></div>`;
const posChip = r => !r ? '<i class="n">–</i>' : out(r) ? '<i class="x">AB</i>' : `<i class="${r[2] === 1 ? 'w' : r[2] <= 3 ? 'p' : r[2] <= 10 ? 's' : 'n'}">${r[2]}</i>`;

/* ── Perfil de piloto ── */
function driver(c) {
  const id = c.id, p = DR[id], tb = table(), e = tb.d.find(x => x.id === id) || {pos:'—', pts:0, t:null}, x = sd(id), on = S.fd.has(id), pf = p.pf;
  const tabs = [['resumen','Resumen'],['res','Resultados'],['tray','Trayectoria']];
  let pane = '';
  if (c.tab === 'resumen') {
    const avg = (s, n) => n ? (s / n).toFixed(1) : '—', mt = mate(id), gs = rounds().filter(g => hasRes(raceOf(g))), nx = rounds().find(g => gpState(g) !== 'done');
    pane = `<div class="slabel">Temporada ${D.season}</div><div class="tiles c4">${tile(x.wins, 'Victorias')}${tile(x.pods, 'Podios')}${tile(x.poles, 'Poles')}${tile(x.fl, 'V. rápidas')}${tile(x.best < 99 ? ord(x.best) : '—', 'Mejor')}${tile(avg(x.gs, x.gn), 'Salida prom.')}${tile(avg(x.fs, x.fn), 'Llegada prom.')}${tile(x.dnf, 'Abandonos')}</div>
      <div class="blk"><h3>Carrera por carrera</h3><div class="rbr">${gs.map(g => `<button data-go="gp:${G.indexOf(g)}:race"><span>${g.fl}</span><span class="fc">${posChip(raceOf(g).R.find(r => r[0] === id))}</span></button>`).join('')}</div>
        <div class="lg" style="margin-top:10px"><span><i style="background:#f59e0b"></i>Victoria</span><span><i style="background:#10b981"></i>Podio</span><span><i style="background:#64748b"></i>Puntos</span><span><i style="background:#ef4444"></i>Abandono</span></div></div>`;
    if (mt) { const h = h2h(id, mt), me2 = tb.d.find(v => v.id === mt) || {pts:0};
      pane += `<div class="blk"><h3>Contra su compañero</h3><div class="sides"><span>${dv(id, e.t, 24)}${esc(p.s)}</span><span>${esc(DR[mt].s)}${dv(mt, e.t, 24)}</span></div>${vsRow(h.q[0], 'Clasificación', h.q[1])}${vsRow(h.r[0], 'Carrera', h.r[1])}${vsRow(e.pts, 'Puntos', me2.pts)}
        <button class="more" data-go="drv:${mt}" style="display:block;width:100%;text-align:center;margin-top:8px;padding-bottom:0">Ver a ${esc(DR[mt].n)} ›</button></div>`; }
    if (nx) pane += `<div class="slabel">Siguiente Gran Premio</div><div class="pc"><button class="ogp" data-go="gp:${G.indexOf(nx)}"><span class="f">${nx.fl}</span><span class="tx"><b>${esc(nx.n)}</b><small>Ronda ${nx.r} · ${range(nx)}</small></span><span class="rt"><span class="cd" data-cd="${start(nextSession(nx))}">${cdText(start(nextSession(nx)) - nowMs())}</span>${chevR}</span></button></div>`;
  } else if (c.tab === 'res') {
    const gs = rounds().filter(g => g.S.some(hasRes)).reverse();
    pane = `<div class="pc rt">${gs.map(g => { const race = raceOf(g), q = g.S.find(s => s.k === 'q'), r = hasRes(race) && race.R.find(v => v[0] === id), qr = hasRes(q) && q.R.find(v => v[0] === id), pts = (sd(id).by[G.indexOf(g)]) || 0;
      return `<button class="rr" data-go="gp:${G.indexOf(g)}:race"><span class="f2">${g.fl}</span><span class="tx"><b>${esc(g.n)}</b><small>${qr ? `Clasificó ${ord(qr[2])}` : 'No clasificó'}${r && r[6] ? ` · salió ${ord(r[6])}` : ''}</small></span><span class="tm2"><b>${r ? (out(r) ? (r[3] === 'DNS' ? 'No salió' : 'Abandonó') : ord(r[2])) : hasRes(race) ? 'No corrió' : '—'}</b><small>${r && out(r) && r[3] !== 'DNS' ? 'vuelta ' + r[5] : ''}</small></span><span class="pp">${pts ? '+' + pts : ''}</span></button>`; }).join('')}</div>`;
  } else {
    if (pf) { const groups = []; pf.teams.forEach(([y, tid, nm]) => { const l = groups[groups.length - 1]; if (l && l.tid === tid && l.from === y + 1) l.from = y; else groups.push({tid, nm, from:y, to:y}); });
      pane = `<div class="blk"><h3>Ficha</h3>${pf.born ? kv('Nacimiento', fmtBorn(pf.born)) : ''}${pf.place ? kv('Lugar', esc(tl(pf.place))) : ''}${kv('País', `${flagOf(p.cc)} ${CTRY[p.cc] || ''}`)}${p.num != null ? kv('Número', '#' + p.num) : ''}</div>
        <div class="tiles c3">${tile(pf.gp, 'Grandes Premios')}${tile(pf.wc, pf.wc === 1 ? 'Campeonato' : 'Campeonatos')}${tile(pf.pod, 'Podios')}</div>
        <div class="blk"><h3>En toda su carrera</h3>${kv('Puntos', (+pf.pts).toLocaleString('es-MX'))}${pf.best[0] ? kv('Mejor resultado', `${ord(pf.best[0])}${pf.best[1] ? ` · ${pf.best[1]} ${pf.best[1] === 1 ? 'vez' : 'veces'}` : ''}`) : ''}${pf.grid ? kv('Mejor lugar de salida', ord(pf.grid)) : ''}</div>
        <div class="blk"><h3>Equipos</h3>${groups.map(gr => `<div class="kv"><span>${gr.from === gr.to ? gr.to : gr.from + '–' + gr.to}</span><b>${TM[gr.tid] ? `<button class="lk2" data-go="team:${gr.tid}">${esc(gr.nm)}</button>` : esc(gr.nm)}</b></div>`).join('')}</div>
        <div class="note"><b>Sobre estas cifras.</b> Los totales de carrera pueden ir una o dos carreras atrasados, y el historial de equipos empieza en 2011.</div>`; }
    else pane = `<div class="note"><b>Sin ficha.</b> No hay datos de trayectoria de este piloto.</div>`;
  }
  return `<div class="view"><div class="top">${backBtn}<button class="ttl" data-go="champ" aria-label="Ver la Fórmula 1">${SPI.f1} Fórmula 1 · Piloto</button><button class="ib" data-toast="Compartir abre la hoja del sistema.">${shareIc}</button></div>
    <div class="scroll"><div class="phero">${dv(id, e.t, 96)}<h2 class="big">${esc(p.n)}</h2>
      <div class="aff"><span>${flagOf(p.cc)} ${CTRY[p.cc] || ''}</span>${p.num != null ? `<span class="cnm lg3" style="--c:${tcol(e.t)}">#${p.num}</span>` : ''}${e.t ? `<button data-go="team:${e.t}">${tlogo(e.t)}${esc(tname(e.t))}</button>` : ''}</div>
      <div class="rvrow"><button class="follow ${on ? 'on' : ''}" data-fd="${id}">${on ? '✓ Siguiendo' : 'Seguir'}</button>${rvBtn('d' + id)}</div>
      ${strip([[typeof e.pos === 'number' ? ord(e.pos) : '—', 'Campeonato'], [e.pts, 'Puntos'], [x.wins, 'Victorias'], [x.pods, 'Podios']])}</div>
      ${ptabs(tabs, c)}<div class="pane p2">${pane}</div></div></div>`;
}

/* ── Perfil de equipo ── */
function team(c) {
  const id = c.id, t = TM[id], tb = table(), e = tb.t.find(x => x.id === id) || {pos:'—', pts:0}, x = st2(id), on = S.ft.has(id), ds = tb.d.filter(v => v.t === id);
  const tabs = [['resumen','Resumen'],['res','Resultados'],['datos','Datos']];
  let pane = '';
  if (c.tab === 'resumen') {
    pane = `<div class="slabel">Pilotos</div><div class="tiles c2">${ds.slice(0, 4).map(v => `<button class="tile tm3" data-go="drv:${v.id}">${dv(v.id, id, 52)}<b>${esc(DR[v.id].n)}</b><span>${ord(v.pos)} · ${v.pts} pts</span></button>`).join('')}</div>
      <div class="blk"><h3>De dónde salen sus puntos</h3><div class="splw">${ptSplit(id) || '<span class="cap">Aún sin puntos.</span>'}</div></div>
      <div class="slabel">Temporada ${D.season}</div><div class="tiles c4">${tile(x.wins, 'Victorias')}${tile(x.pods, 'Podios')}${tile(x.poles, 'Poles')}${tile(x.one2 || 0, 'Dobletes')}</div>`;
    if (ds.length >= 2) { const a = ds[0].id, b = ds[1].id, h = h2h(a, b);
      pane += `<div class="blk"><h3>Entre sus pilotos</h3><div class="sides"><span>${dv(a, id, 24)}${esc(DR[a].s)}</span><span>${esc(DR[b].s)}${dv(b, id, 24)}</span></div>${vsRow(h.q[0], 'Clasificación', h.q[1])}${vsRow(h.r[0], 'Carrera', h.r[1])}${vsRow(ds[0].pts, 'Puntos', ds[1].pts)}</div>`; }
  } else if (c.tab === 'res') {
    const gs = rounds().filter(g => hasRes(raceOf(g))).reverse();
    pane = `<div class="pc rt">${gs.map(g => { const rs = raceOf(g).R.filter(r => r[1] === id), pts = (st2(id).by[G.indexOf(g)]) || 0;
      return `<button class="rr" data-go="gp:${G.indexOf(g)}:race"><span class="f2">${g.fl}</span><span class="tx"><b>${esc(g.n)}</b><small>${rs.map(r => `${esc(DR[r[0]].a)} ${out(r) ? 'AB' : ord(r[2])}`).join(' · ')}</small></span><span class="pp w">${pts ? '+' + pts : '0'}</span></button>`; }).join('')}</div>`;
  } else {
    pane = `<div class="blk"><h3>Equipo</h3>${kv('Nombre completo', esc(t.full))}${t.base ? kv('Sede', esc(tl(t.base))) : ''}${t.dir ? kv('Director', esc(t.dir)) : ''}${t.tec ? kv('Director técnico', esc(t.tec)) : ''}${t.pres ? kv('Presidente', esc(t.pres)) : ''}</div>
      <div class="blk"><h3>Auto ${D.season}</h3>${t.chassis ? kv('Chasis', esc(t.chassis)) : ''}${t.engine ? kv('Motor', esc(t.engine)) : ''}</div>
      <div class="tiles c3">${tile(t.wc || 0, 'Campeonatos')}${tile(t.poles || 0, 'Poles')}${tile(t.fl || 0, 'V. rápidas')}</div>
      <div class="blk"><h3>Historia</h3>${t.first ? kv('Primera temporada', t.first) : ''}${t.best[0] ? kv('Mejor resultado', `${ord(t.best[0])}${t.best[1] ? ` · ${t.best[1]} ${t.best[1] === 1 ? 'vez' : 'veces'}` : ''}`) : ''}</div>
      <div class="note"><b>Sobre estas cifras.</b> Los totales históricos pueden ir una o dos carreras atrasados.</div>`;
  }
  return `<div class="view"><div class="top">${backBtn}<button class="ttl" data-go="champ" aria-label="Ver la Fórmula 1">${SPI.f1} Fórmula 1 · Escudería</button><button class="ib" data-toast="Compartir abre la hoja del sistema.">${shareIc}</button></div>
    <div class="scroll"><div class="phero" style="--c:${t.c}"><div class="lbox xl">${tlogo(id)}</div><h2 class="big">${esc(t.n)}</h2><div class="aff"><span>${esc(tl(t.base))}</span></div>
      <div class="rvrow"><button class="follow ${on ? 'on' : ''}" data-ft="${id}">${on ? '✓ Siguiendo' : 'Seguir'}</button>${rvBtn('t' + id)}</div>
      ${strip([[typeof e.pos === 'number' ? ord(e.pos) : '—', 'Constructores'], [e.pts, 'Puntos'], [x.wins, 'Victorias'], [x.pods, 'Podios']])}</div>
      ${ptabs(tabs, c)}<div class="pane p2">${pane}</div></div></div>`;
}

/* ── Flujo de la carrera: posición de cada piloto vuelta por vuelta (flow.json, telemetría abierta) ── */
const flowOf = g => FL[g.S[0].d.slice(0, 10)];
function flowSel(g) { const i = G.indexOf(g); if (!S.hl[i]) { const R = raceOf(g).R; S.hl[i] = new Set([...R.slice(0, 3).map(r => r[0]), ...[...S.fd].filter(id => R.some(r => r[0] === id))]); } return S.hl[i]; }
function flow(g, compact) {
  const f = flowOf(g), race = raceOf(g), gi = G.indexOf(g);
  if (!f || !hasRes(race)) return `<div class="note"><b>Sin flujo de carrera.</b> No hay datos vuelta por vuelta de esta carrera.</div>`;
  const sel = flowSel(g), n = Math.min(f.laps, race.R[0][5] || f.laps), N = race.R.length, W = 340, L = 20, RM = 36, T = 8, rh = 12, H = T + rh * (N - 1) + 22;
  const x = l => L + (W - L - RM) * l / n, y = p => T + rh * (p - 1);
  const ser = race.R.map(r => { const pts = []; if (r[6]) pts.push([0, r[6]]); (f.P[r[0]] || []).forEach((p, k) => { if (p) pts.push([k + 1, p]); }); return {id:r[0], t:r[1], pts}; }).filter(s => s.pts.length > 1);
  const seen = {}, dash = new Set(); ser.filter(s => sel.has(s.id)).forEach(s => { if (seen[s.t]) dash.add(s.id); seen[s.t] = 1; });
  const path = s => s.pts.map(([l, p], k) => `${k ? 'L' : 'M'}${x(l).toFixed(1)} ${y(p).toFixed(1)}`).join('');
  const bg = ser.filter(s => !sel.has(s.id)).map(s => `<path class="fbg" d="${path(s)}"/>`).join('');
  const pitsBy = {}; (race.pits || []).forEach(p => (pitsBy[p[0]] = pitsBy[p[0]] || []).push(p[2]));
  const fg = ser.filter(s => sel.has(s.id)).map(s => { const c = tcol(s.t), [ll, lp2] = s.pts[s.pts.length - 1];
    const pits = (pitsBy[s.id] || []).map(l => { const p = (f.P[s.id] || [])[l - 1]; return p ? `<circle class="fpt" cx="${x(l)}" cy="${y(p)}" r="3" style="stroke:${c}"/>` : ''; }).join('');
    return `<path class="fln" d="${path(s)}" style="stroke:${c}" ${dash.has(s.id) ? 'stroke-dasharray="5 3"' : ''}/>${pits}<circle cx="${x(ll)}" cy="${y(lp2)}" r="3.5" style="fill:${c}" class="fen"/><text class="fla" x="${x(ll) + 7}" y="${y(lp2) + 3.5}">${esc(DR[s.id].a)}</text>`; }).join('');
  const yt = [1, 5, 10, 15, 20].filter(p => p <= N).map(p => `<line class="gl" x1="${L}" x2="${W - RM}" y1="${y(p)}" y2="${y(p)}"/><text class="ax" x="${L - 6}" y="${y(p) + 3}" text-anchor="end">${p}</text>`).join('');
  const xs = [0]; for (let l = 10; l < n - 4; l += 10) xs.push(l); xs.push(n);
  const xt = xs.map(l => `<text class="ax" x="${x(l)}" y="${H - 6}" text-anchor="middle">${l || 'Salida'}</text>`).join('');
  M.flow = {f, sel, x, n, W, race};
  const chips = compact ? '' : `<div class="fpre"><button data-hlp="${gi}:pod">Podio</button><button data-hlp="${gi}:top">Cinco primeros</button>${S.fd.size ? `<button data-hlp="${gi}:mine">Tus pilotos</button>` : ''}<button data-hlp="${gi}:none">Limpiar</button></div>
    <div class="fch">${race.R.map(r => `<button data-hl="${gi}:${r[0]}" aria-pressed="${sel.has(r[0])}">${tk(r[1])}${esc(DR[r[0]].a)}</button>`).join('')}</div>`;
  return `<div class="blk viz"><h3>Flujo de la carrera · posición vuelta por vuelta</h3>
    <div class="evw" id="flw"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Posición de cada piloto en cada vuelta">${yt}${xt}${bg}<line class="ch" id="flc" y1="${T - 4}" y2="${y(N) + 4}" x1="-9" x2="-9"/>${fg}</svg><div class="tip" id="flt" hidden></div></div>
    ${chips}<div class="cap">Toca la gráfica para ver el orden en una vuelta. ○ marca un paso por pits; la línea punteada es el segundo piloto de un mismo equipo.${compact ? '' : ' Toca un piloto para sumarlo o quitarlo.'}</div>
    ${compact ? `<button class="more" data-flow="1" style="display:block;width:100%;text-align:center;margin-top:8px;padding-bottom:0">Elegir pilotos ›</button>` : ''}</div>`;
}
function flowInit() {
  const el = $('#flw'); if (!el || !M.flow) return; const {f, sel, x, n, W, race} = M.flow, tip = $('#flt'), ch = $('#flc');
  const move = e => { const r = el.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * W; let l = Math.round((px - x(0)) / (x(n) - x(0)) * n); l = Math.max(0, Math.min(n, l));
    const rows = [...sel].map(id => { const rr = race.R.find(v => v[0] === id); return [id, l ? (f.P[id] || [])[l - 1] : rr && rr[6], rr && rr[1]]; }).filter(v => v[1]).sort((a, b) => a[1] - b[1]);
    ch.setAttribute('x1', x(l)); ch.setAttribute('x2', x(l)); tip.hidden = false;
    tip.innerHTML = `<b>${l ? 'Vuelta ' + l + ' de ' + n : 'Parrilla de salida'}</b>${rows.map(v => `<span><i style="background:${tcol(v[2])}"></i>${esc(DR[v[0]].s)}<em>${ord(v[1])}</em></span>`).join('') || '<span>Elige pilotos abajo</span>'}`;
    tip.style.left = Math.max(0, Math.min(r.width - 150, x(l) / W * r.width + (x(l) > W / 2 ? -160 : 10))) + 'px'; };
  el.addEventListener('pointermove', move); el.addEventListener('pointerdown', move);
  el.addEventListener('pointerleave', () => { tip.hidden = true; ch.setAttribute('x1', -9); ch.setAttribute('x2', -9); });
}

/* ── Favoritos: tus equipos de todos los deportes y, si dijiste que te interesa, la F1 ── */
const DUR = {fb:115 * 60e3, bk:150 * 60e3}, SPE = {fb:SPI.fb, bk:SPI.bk};
const dkey = t => { const p = lp(new Date(t).toISOString()); return `${p.y}-${p.m + 1}-${p.d}`; };
const evSt = e => { const t = nowMs(), s = Date.parse(e.d); return t < s ? 'sched' : t < s + DUR[e.sp] ? 'live' : 'final'; };
const joinEs = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' y ' + a[a.length - 1];
function f1Why(g) {                   // por qué aparece un Gran Premio en Favoritos (si no hay razón, no aparece)
  const i = G.indexOf(g); if (S.all) return 'Sigues la Fórmula 1'; if (S.gf[i] && S.gf[i].size) return 'Sigues este Gran Premio';
  const names = [...[...S.fd].map(id => DR[id].s), ...[...S.ft].map(id => TM[id].n)]; return names.length ? 'Sigues a ' + (names.length > 2 ? `${names[0]} y ${names.length - 1} más` : joinEs(names)) : null;
}
function f1Shown(g) {                 // qué sesiones entran: las que tienen aviso; por seguir a un piloto o equipo, clasificación, sprint y carrera
  if (g.x || !f1Why(g)) return []; const set = new Set(gset(G.indexOf(g))); if (S.fd.size || S.ft.size) defK().forEach(k => set.add(k));
  return g.S.filter(s => set.has(s.k));
}
function favItems() {
  const it = FAV.ev.filter(e => S.fo.has(e.mine) && !(e.sp === 'fb' && FB.ready())).map(e => ({sp:e.sp, t:Date.parse(e.d), st:evSt(e), e}));      // solo de los equipos que sigues
  for (const g of rounds()) for (const s of f1Shown(g)) { const st = stt(s); it.push({sp:'f1', t:start(s), st:st === 'done' ? 'final' : st, g, s}); }
  it.push(...NF.fav(), ...BB.fav(), ...FB.fav());                                                                                      // NFL: partidos de tus equipos y los que sigues con su campana
  return it.sort((a, b) => a.t - b.t);
}
function f1Card(x) {                  // misma retícula que un partido: Gran Premio a la izquierda, hora o resultado al centro, sesión a la derecha
  // La etiqueta solo dice «Sigues este Gran Premio» cuando entró por su campana, como «Sigues este partido» en los otros deportes.
  // «Sigues a Pérez» y «Sigues la Fórmula 1» ya no se muestran (decisión del dueño, 5-dic-2026): f1Why solo decide si aparece.
  const {g, s} = x, i = G.indexOf(g), done = hasRes(s), w = done ? s.R[0] : null;
  const ctr = x.st === 'live' ? liveB : done ? `<span class="sc f1w">${tk(w[1])}${esc(DR[w[0]].a)}</span><span class="stt">${s.k === 'race' || s.k === 'spr' ? 'Ganó' : s.k === 'q' || s.k === 'sq' ? 'Pole' : 'El más rápido'}</span>` : `<span class="tp">${hm(s.d)}</span>`;
  return `<button class="mc" data-go="gp:${i}:${s.k}"><div class="mc-meta"><span>${SPI.f1}</span>Fórmula 1 · Ronda ${g.r}${S.gf[i] && S.gf[i].size && !S.all ? '<span class="why">Sigues este Gran Premio</span>' : ''}</div>
    <div class="mc-row"><div class="tm"><span class="fg">${g.fl}</span><span>${esc(g.n)}</span></div><div class="ctr">${ctr}</div><div class="tm r"><span>${SN[s.k]}</span></div></div>
    <div class="vn"><span>🏁</span>${esc(tl(g.circ))}</div></button>`;          // solo el ganador: el resto del resultado se ve al entrar (decisión del dueño, 3-dic-2026)
}
function evCard(x) {
  const e = x.e, fin = x.st === 'final', lw = fin && e.ls > e.rs, rw = fin && e.rs > e.ls, img = k => `<img src="img/${k}.webp" alt="" loading="lazy">`;
  const ctr = fin ? `<span class="sc"><span class="${lw ? '' : 'lo'}">${e.ls}</span><span class="d">—</span><span class="${rw ? '' : 'lo'}">${e.rs}</span></span><span class="stt">Final</span>` : x.st === 'live' ? liveB : `<span class="tp">${hm(e.d)}</span>`;
  return `<button class="mc" ${e.sp === 'fb' ? 'data-toast="El detalle de fútbol ya existe en la app."' : `data-nb="game:${e.id}"`}><div class="mc-meta"><span>${SPE[e.sp]}</span>${esc(e.lg)}${S.estm[e.id] ? `<span class="estc" style="margin-left:auto">🏟️ ${S.estm[e.id]} min</span>` : ''}</div>
    <div class="mc-row"><div class="tm ${lw ? 'w' : ''}">${img(e.L)}<span>${esc(FAV.teams[e.L])}</span></div><div class="ctr ${fin && e.sp === 'bk' ? 'wide' : ''}">${ctr}</div><div class="tm r ${rw ? 'w' : ''}"><span>${esc(FAV.teams[e.R])}</span>${img(e.R)}</div></div>
    ${e.venue ? `<div class="vn"><span>🏟️</span>${esc(e.venue)}</div>` : ''}</button>`;
}
const favCard = x => x.sp === 'f1' ? f1Card(x) : x.sp === 'nfl' ? NF.favCard(x) : x.sp === 'bb' ? BB.favCard(x) : x.sp === 'fb' && x.g ? FB.favCard(x) : evCard(x);
const DFULL = ['domingo','lunes','martes','miércoles','jueves','viernes','sábado'], MFULL = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
function dayNav(of, word) {            // el DateNavigator de la app: celdas de 100 px, «Ayer / Hoy / Mañana / 3 dic» y conteo
  const now = nowMs(), today = dkey(now), days = []; for (let k = -16; k <= 16; k++) { const t = now + k * 86400e3, p = lp(new Date(t).toISOString()); days.push({k:dkey(t), off:k, p}); }
  if (!days.some(d => d.k === S.fday)) S.fday = today;
  const sel = days.find(d => d.k === S.fday);
  const nav = days.map(d => { const l = of(d.k), rel = d.off === 0 ? 'Hoy' : d.off === -1 ? 'Ayer' : d.off === 1 ? 'Mañana' : '';
    return `<button class="dnv ${d.off === 0 ? 'today' : ''}" data-fday="${d.k}" aria-pressed="${S.fday === d.k}">${rel ? '' : `<span class="w">${DOW[d.p.w][0] + DOW[d.p.w].slice(1).toLowerCase()}</span>`}<span class="n">${rel || d.p.d + ' ' + MES[d.p.m]}</span>${l.length ? `<span class="c">${word(l)}</span>` : ''}</button>`; }).join('');
  const html = `<div class="dnav"><div class="dnav-s" id="dnav">${nav}</div><button class="cal" data-toast="Abre el calendario del mes, igual que en la app." aria-label="Calendario"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg></button></div>
    ${sel.off ? `<div class="dfull">${DFULL[sel.p.w][0].toUpperCase() + DFULL[sel.p.w].slice(1)}, ${sel.p.d} de ${MFULL[sel.p.m]} de ${sel.p.y}</div>` : ''}`;
  return {html, sel, days, today, goToday:Math.abs(sel.off) >= 3 ? `<button class="gotoday" data-fday="${today}" aria-label="Volver a hoy">↩ Hoy</button>` : ''};      // solo a 3 días o más de hoy
}
const dayHdr = sp => `<div class="hdr"><button class="hdr-b" data-menu="toggle" aria-expanded="${S.menu}" aria-haspopup="true"><span class="chip-ic">${sp[1]}</span><span class="hdr-t">${sp[2]}</span><svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></button>
  <div class="hdr-r"><span class="streak">12 🔥</span><button class="rbtn" data-go="notif:${sp[0] === 'mio' ? 'all' : sp[0]}" aria-label="Notificaciones">${bellIc}</button><button class="rbtn" ${sp[0] === 'mio' ? 'data-go="apq"' : 'data-toast="Dentro de un deporte, la búsqueda cubre solo ese deporte."'} aria-label="Buscar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg></button></div></div>`;
function favHome() {
  const all = favItems(), cur = currentGP(), st = gpState(cur);
  const of = k => all.filter(x => dkey(x.t) === k), word = l => { const n = l.length, f1 = l.some(x => x.sp === 'f1'); return `${n} ${f1 ? (n === 1 ? 'evento' : 'eventos') : n === 1 ? 'partido' : 'partidos'}`; };
  const dn = dayNav(of, word), list = of(S.fday), rank = {live:0, sched:1, final:2};
  list.sort((a, b) => rank[a.st] - rank[b.st] || a.t - b.t);           // en vivo, luego por jugar, luego terminados; dentro de cada grupo, por hora
  let body = '<div class="list" style="padding-top:12px">';
  body += list.length ? `<div class="sec">${list.map(favCard).join('')}</div>`
    : `<div class="empty fe"><div class="big">⭐</div><b>Ninguno de tus favoritos compite ${dn.sel.off ? 'este día' : 'hoy'}</b>Cambia de día en el calendario o explora otro deporte.</div>`;
  body += `<div class="slabel pad">Más de cada deporte</div><div class="sec"><button class="mrw" data-sport="fb"><span class="e">${SPI.fb}</span><b>Fútbol</b><span class="n">${FB.favRow() || 'Todos los partidos'}</span><span class="chv">›</span></button>
    <button class="mrw" data-sport="bk"><span class="e">${SPI.bk}</span><b>Básquetbol</b><span class="n">NBA</span><span class="chv">›</span></button>
    <button class="mrw" data-sport="nfl"><span class="e">${SPI.nfl}</span><b>NFL</b><span class="n">${NF.menu()}</span><span class="chv">›</span></button>
    <button class="mrw" data-sport="bb"><span class="e">${SPI.bb}</span><b>Béisbol</b><span class="n">${BB.favRow()}</span><span class="chv">›</span></button>
    <button class="mrw" data-sport="f1"><span class="e">${SPI.f1}</span><b>Motor</b><span class="n">${seasonOver() ? 'Temporada terminada · campeón ' + esc(DR[table().d[0].id].s) : st === 'done' ? 'Terminó el GP de ' + esc(cur.n) : 'GP de ' + esc(cur.n) + ' · ' + range(cur)}</span>${st === 'live' ? '<span class="lvn">● en vivo</span>' : ''}<span class="chv">›</span></button></div>
    ${f1Why(cur) ? '' : `<div class="note" style="margin:0 16px 10px"><b>No sigues nada de Fórmula 1</b>, así que aquí no aparece. Entra a Motor para seguir la liga, un piloto o un solo Gran Premio con su campana.</div>`}</div>`;
  return `<div class="view">${dayHdr(SPORTS[0])}${dn.html}<div class="scroll">${body}</div>${dn.goToday}${bottomTabs()}${S.menu ? sportMenu() : ''}</div>`;
}
/* ── Un deporte por día (básquetbol): mismo calendario; si no hay partidos, dice cuándo fue el último y cuándo es el próximo ── */
function bkHome() {
  const now = nowMs(), games = NBA.G.map(g => { const t = Date.parse(`${g[0]}T${g[1]}:00-06:00`); return {t, g, st:now < t ? 'sched' : now < t + DUR.bk ? 'live' : 'final'}; });
  const of = k => games.filter(x => dkey(x.t) === k), word = l => `${l.length} ${l.length === 1 ? 'partido' : 'partidos'}`, dn = dayNav(of, word), list = of(S.fday).sort((a, b) => a.t - b.t);
  const img = k => `<img src="img/${k}.webp" alt="" loading="lazy">`, iso = t => new Date(t).toISOString();
  const card = x => { const [, , h, a, hs, as, gid] = x.g, fin = x.st === 'final' && hs != null, lw = fin && as > hs, rw = fin && hs > as;       // visitante primero
    const ctr = fin ? `<span class="sc"><span class="${lw ? '' : 'lo'}">${as}</span><span class="d">—</span><span class="${rw ? '' : 'lo'}">${hs}</span></span><span class="stt">Final</span>` : x.st === 'live' ? liveB : `<span class="tp">${hm(iso(x.t))}</span>`;
    return `<button class="mc" data-nb="game:${gid}"><div class="mc-row"><div class="tm ${lw ? 'w' : ''}">${img(a)}<span>${esc(NBA.teams[a])}</span></div><div class="ctr ${fin ? 'wide' : ''}">${ctr}</div><div class="tm r ${rw ? 'w' : ''}"><span>${esc(NBA.teams[h])}</span>${img(h)}</div></div></button>`; };
  let body = '<div class="list" style="padding-top:12px">';
  if (list.length) body += `<div class="sec"><button class="sec-h" data-nb="league">${img('lg_nba')}NBA · Temporada regular${list.some(x => x.st === 'live') ? liveB : ''}<span class="sp1"></span><span class="go">Tabla ›</span></button>${list.map(card).join('')}</div>`;
  else { const pv = [...dn.days].reverse().find(d => d.off < dn.sel.off && of(d.k).length), nx = dn.days.find(d => d.off > dn.sel.off && of(d.k).length), lab = d => `${dwl(iso(now + d.off * 86400e3))} ${d.p.d} ${MES[d.p.m]}`;
    body += `<div class="empty es"><div class="big">🏀</div><b>${dn.sel.off ? 'Este día no hay partidos de NBA' : 'Hoy no hay partidos de NBA'}</b>
      <div class="jmp">${pv ? `<button data-fday="${pv.k}"><span class="ar">‹</span><span><small>Último día con partidos</small><b>${lab(pv)}</b></span></button>` : '<span></span>'}${nx ? `<button data-fday="${nx.k}" class="r"><span><small>Próximo día con partidos</small><b>${lab(nx)}</b></span><span class="ar">›</span></button>` : '<span></span>'}</div></div>`; }
  body += '</div>';
  return `<div class="view">${dayHdr(SPORTS[2])}${dn.html}<div class="scroll">${body}</div>${dn.goToday}${bottomTabs()}${S.menu ? sportMenu() : ''}</div>`;
}

/* ── Siguiendo: todo lo que sigues, de todos los deportes, en una sola lista ── */
const SPN = {fb:[SPI.fb, 'Fútbol'], bk:[SPI.bk, 'Básquetbol'], nfl:[SPI.nfl, 'NFL'], bb:[SPI.bb, 'Béisbol'], f1:[SPI.f1, 'Motor']}, TYO = ['team', 'player', 'league', 'event'];
const TYN = {team:sp => sp === 'f1' ? 'Escuderías' : 'Equipos', player:sp => sp === 'f1' ? 'Pilotos' : 'Jugadores', league:sp => sp === 'fb' ? 'Ligas y torneos' : 'Ligas', event:() => 'Solo un evento'};
const norm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const ini2 = n => n.split(' ').map(w => w[0]).slice(0, 2).join('');
/* Sugeridos por popularidad. En la app el orden sale de cuánta gente sigue cada cosa en tu país; aquí va un orden de ejemplo para México. */
const POP = ['América', 'Guadalajara', 'Cruz Azul', 'Pumas', 'Tigres', 'Monterrey', 'Real Madrid', 'Toluca', 'Arsenal', 'Lakers', 'Warriors', 'Celtics', 'Bulls', 'Heat', 'Knicks', 'Mavericks', 'Spurs', 'Suns', 'Bucks', 'Cowboys', 'Steelers', '49ers', 'Chiefs', 'Patriots', 'Raiders', 'Packers', 'Eagles', 'Dolphins', 'Broncos', 'Patrick Mahomes', 'Dak Prescott', 'Joe Burrow',
  'Fuerza Regia', 'Diablos Rojos', 'Soles', 'Astros', 'Dorados', 'Liga MX', 'Champions League', 'LaLiga', 'Premier League', 'Copa del Mundo', 'NBA', 'NFL', 'LNBP', 'Santiago Giménez', 'Kylian Mbappé', 'Lamine Yamal', 'Jude Bellingham'];
const pop = it => { const i = POP.indexOf(it.n); return i < 0 ? 999 : i; };
function catalog() {
  const C = FAV.cat || {teams:[], leagues:[], players:[]}, tb = table(), out = [];
  C.teams.forEach(([k, n, sub]) => out.push({key:k, kind:'o', sp:'fb', ty:'team', n, sub, ic:`<img src="img/${k}.webp" alt="">`}));
  C.players.forEach(([k, n, sub, pid]) => out.push({key:k, kind:'o', sp:'fb', ty:'player', n, sub, ic:FB.x.pPic(pid, 44), go:pid && FB.x.F && FB.x.F.PL && FB.x.F.PL[pid] ? `fbp:${pid}` : ''}));
  C.leagues.forEach(([k, n, sub, fl]) => out.push({key:k, kind:'o', sp:'fb', ty:'league', n, sub, ic:`<span class="em">${fl}</span>`}));
  Object.entries(NBA.teams).sort((a, b) => a[1].localeCompare(b[1])).forEach(([k, n]) => out.push({key:k, kind:'o', sp:'bk', ty:'team', n, sub:'NBA', ic:`<img src="img/${k}.webp" alt="">`, nb:`team:${k}`}));
  out.push({key:'lgnba', kind:'o', sp:'bk', ty:'league', n:'NBA', sub:'Estados Unidos', ic:'<img src="img/lg_nba.webp" alt="">', nb:'league'});
  out.push({key:'lglnbp', kind:'o', sp:'bk', ty:'league', n:'LNBP', sub:'México', ic:'<img src="img/lg_lnbp.webp" alt="">'});
  (NBA.lnbp || []).forEach(([k, n, has]) => out.push({key:k, kind:'o', sp:'bk', ty:'team', n, sub:'LNBP', ic:has ? `<img src="img/${k}.webp" alt="">` : `<span class="av">${esc(ini2(n))}</span>`}));
  out.push(...NF.catalog(), ...BB.catalog());
  tb.t.forEach(e => out.push({key:'t' + e.id, kind:'t', id:e.id, sp:'f1', ty:'team', n:TM[e.id].n, sub:`${ord(e.pos)} de constructores`, ic:tlogo(e.id), go:`team:${e.id}`}));
  tb.d.filter(e => e.t).forEach(e => out.push({key:'d' + e.id, kind:'d', id:e.id, sp:'f1', ty:'player', n:DR[e.id].n, sub:tname(e.t), ic:dv(e.id, e.t, 44), go:`drv:${e.id}`}));
  out.push({key:'f1s', kind:'s', sp:'f1', ty:'league', n:'Fórmula 1', sub:'Campeonato mundial', ic:`<span class="em">${SPI.f1}</span>`, go:'champ'});
  rounds().filter(g => gpState(g) !== 'done').forEach(g => { const i = G.indexOf(g); out.push({key:'g' + i, kind:'g', id:i, sp:'f1', ty:'event', n:`GP de ${g.n}`, sub:`${range(g)} · se quita solo al terminar`, ic:`<span class="em">${g.fl}</span>`, go:`gp:${i}`}); });
  return out;
}
const isFol = it => it.kind === 'd' ? S.fd.has(it.id) : it.kind === 't' ? S.ft.has(it.id) : it.kind === 's' ? S.all : it.kind === 'g' ? !!(S.gf[it.id] && S.gf[it.id].size) : it.kind === 'n' ? S.ngf.has(it.id) : S.fo.has(it.key);
function setFol(it, on) {
  if (it.kind === 'd') S.fd[on ? 'add' : 'delete'](it.id); else if (it.kind === 't') S.ft[on ? 'add' : 'delete'](it.id); else if (it.kind === 's') S.all = on;
  else if (it.kind === 'g') S.gf[it.id] = new Set(on ? G[it.id].S.filter(s => defK().includes(s.k)).map(s => s.k) : []); else if (it.kind === 'n') S.ngf[on ? 'add' : 'delete'](it.id); else S.fo[on ? 'add' : 'delete'](it.key);
  M = {};
}
const quiet = it => it.ty === 'league' && it.sp !== 'f1';       // ligas de fútbol, básquetbol…: sin avisos
function sigRow(it, follow) {
  const mute = S.mute.has(it.key), sub = esc(it.sub);
  const bellB = quiet(it) ? `<span class="pin" title="Fijada arriba en su deporte">📌</span>`
    : `<button class="bl ${mute ? '' : 'on'}" data-smute="${it.key}" aria-pressed="${!mute}" aria-label="Avisos de ${esc(it.n)}"><svg viewBox="0 0 24 24" fill="${mute ? 'none' : 'currentColor'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${bellPath}${mute ? '<path d="M4 4l16 16"/>' : ''}</svg></button>`;
  return `<div class="sgr ${!follow && S.snap && S.snap.has(it.key) ? 'off' : ''}"><button class="sgm" ${it.go ? `data-go="${it.go}"` : it.nb ? `data-nb="${it.nb}"` : `data-toast="Abre el perfil de ${esc(it.n)}."`}><span class="sgi">${it.ic}</span><span class="tx"><b>${esc(it.n)}</b>${it.fix ? `<small class="fx"><span>${sub}</span><em>· ${esc(it.fix)}</em></small>` : `<small>${sub}</small>`}</span></button>
    ${follow ? bellB : ''}<button class="sgf ${follow ? 'on' : ''}" data-sfol="${it.key}" aria-pressed="${!!follow}">${follow ? '✓ Siguiendo' : '＋ Seguir'}</button></div>`;
}
const sigSnap = () => { S.snap = new Set(catalog().filter(isFol).map(it => it.key)); };       // foto de lo seguido al entrar o cambiar de filtro
function sigBody() {
  if (!S.snap) sigSnap();
  const cat = catalog(), was = it => S.snap.has(it.key), q = norm(S.sq.trim()), sp = S.ssp, inSp = it => sp === 'all' || it.sp === sp, row = it => sigRow(it, isFol(it));
  const head = (ic, t, n, more) => `<div class="sec-h">${ic ? `<span class="fl">${ic}</span>` : ''}${t}${n != null ? `<span class="cnt">${n}</span>` : ''}<span class="sp1"></span>${more || ''}</div>`;
  const nfol = l => l.filter(isFol).length;
  if (q) {                                                                   // la búsqueda cubre todos los deportes; lo que ya seguías sale primero
    const res = cat.filter(it => inSp(it) && norm(it.n + ' ' + it.sub).includes(q)).sort((a, b) => was(b) - was(a));
    if (!res.length) return `<div class="empty fe"><div class="big">🔎</div><b>Sin resultados</b>Prueba con otro nombre o cambia de deporte.</div>`;
    return Object.keys(SPN).filter(k => res.some(it => it.sp === k)).map(k => `<div class="sec">${head(SPN[k][0], SPN[k][1])}${res.filter(it => it.sp === k).slice(0, 8).map(row).join('')}</div>`).join('');
  }
  if (sp === 'f1') {                                                         // en F1 son pocos: se listan todos, sin «sugeridos»
    const sec = (lab, l) => l.length ? `<div class="sec">${head('', lab, nfol(l) || null)}${l.map(row).join('')}</div>` : '', f1 = cat.filter(it => it.sp === 'f1').sort((x, y) => was(y) - was(x));       // lo que ya seguías, primero; el resto en orden de campeonato
    return sec('Liga', f1.filter(it => it.ty === 'league')) + sec('Pilotos', f1.filter(it => it.ty === 'player')) + sec('Escuderías', f1.filter(it => it.ty === 'team')) + sec('Grandes Premios', f1.filter(it => it.ty === 'event')) + rvRows('f1');
  }
  cat.sort((x, y) => (x.sp === 'f1' || y.sp === 'f1' ? 0 : pop(x) - pop(y)));          // la F1 conserva el orden del campeonato
  const fol = cat.filter(was); let h = '';
  if (sp === 'all') h += Object.keys(SPN).filter(k => fol.some(it => it.sp === k)).map(k => { const l = fol.filter(it => it.sp === k).sort((a, b) => TYO.indexOf(a.ty) - TYO.indexOf(b.ty));
    return `<div class="sec">${head(SPN[k][0], SPN[k][1], nfol(l), `<button class="go" data-ssp="${k}">Ver ›</button>`)}${l.map(row).join('')}</div>`; }).join('');
  else h += TYO.filter(ty => fol.some(it => it.sp === sp && it.ty === ty)).map(ty => { const l = fol.filter(it => it.sp === sp && it.ty === ty); return `<div class="sec">${head('', TYN[ty](sp), nfol(l))}${l.map(row).join('')}</div>`; }).join('');
  if (!fol.some(inSp)) h += `<div class="empty fe"><div class="big">${sp === 'all' ? '🤍' : SPN[sp][0]}</div><b>${sp === 'all' ? 'Aún no sigues nada' : 'Aún no sigues nada de ' + SPN[sp][1]}</b>Empieza con los sugeridos de abajo o busca por nombre.</div>`;
  h += rvRows(sp);
  const sug = ty => { const pool = cat.filter(it => !was(it) && it.ty === ty && inSp(it)), bk = sub => pool.filter(it => it.sp === 'bk' && it.sub === sub);
    return sp === 'all' ? Object.keys(SPN).flatMap(k => k === 'bk' && ty === 'team' ? [...bk('NBA').slice(0, 3), ...bk('LNBP').slice(0, 2)] : pool.filter(it => it.sp === k).slice(0, 4)) : pool.slice(0, 14); };
  const car = (lab, l) => l.length ? `<div class="slabel pad">${lab}</div><div class="sgs">${l.map(it => { const on = isFol(it); return `<button class="sgc ${on ? 'on' : ''}" data-sfol="${it.key}" aria-pressed="${on}"><span class="sgi">${it.ic}</span><b>${esc(it.n)}</b><small>${esc(it.sp === 'f1' || sp !== 'all' ? it.sub : SPN[it.sp][1])}</small><span class="add">${on ? '✓ Siguiendo' : '＋ Seguir'}</span></button>`; }).join('')}</div>` : '';
  if (sp === 'bb') return h + car('Equipos de la MLB', cat.filter(it => !was(it) && it.sp === 'bb' && it.ty === 'team' && it.sub === 'MLB').slice(0, 14)) + car('Equipos de la LMB', cat.filter(it => !was(it) && it.sp === 'bb' && it.ty === 'team' && it.sub === 'LMB').slice(0, 14)) + car('Ligas sugeridas', sug('league'));
  if (sp === 'bk') return h + car('Equipos de la NBA', sug('team').filter(it => it.sub === 'NBA')) + car('Equipos de la LNBP', cat.filter(it => !was(it) && it.sp === 'bk' && it.sub === 'LNBP')) + car('Ligas sugeridas', sug('league'));
  return h + car('Equipos sugeridos', sug('team')) + car(sp === 'all' ? 'Jugadores y pilotos sugeridos' : 'Jugadores sugeridos', sug('player')) + car('Ligas y torneos sugeridos', [...sug('league'), ...sug('event')]);
}
function sigScreen() {
  const fol = catalog().filter(isFol), n = k => fol.filter(it => it.sp === k).length;
  const chip = (k, l, c) => `<button class="sch" data-ssp="${k}" aria-pressed="${S.ssp === k}">${l}${c ? `<span>${c}</span>` : ''}</button>`;
  return `<div class="view"><div class="hdr"><div class="hdr-b"><span class="chip-ic"><svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor" style="color:var(--emerald)"><path d="M12 20.500s-7.500-4.600-7.500-10.300A4.300 4.300 0 0 1 12 7.600a4.300 4.300 0 0 1 7.500 2.600c0 5.700-7.500 10.300-7.500 10.300z"/></svg></span><span class="hdr-t">Siguiendo</span></div>
      <div class="hdr-r"><span class="cntp">${fol.length} ${fol.length === 1 ? 'seguido' : 'seguidos'}</span></div></div>
    <div class="sqw"><label class="sq"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="sgq" type="search" placeholder="Buscar equipos, jugadores, pilotos o ligas" value="${esc(S.sq)}" autocomplete="off"></label></div>
    <div class="schs">${chip('all', 'Todo', fol.length)}${Object.keys(SPN).map(k => chip(k, `${SPN[k][0]} ${SPN[k][1]}`, n(k))).join('')}<button class="sch dim" data-toast="Aquí aparecerán los deportes que se sumen a la app.">＋ Más deportes</button></div>
    <div class="scroll"><div class="list" id="sgb" style="padding-top:10px">${sigBody()}</div></div>${bottomTabs()}</div>`;
}

/* ── Notificaciones: la campana del encabezado abre los ajustes del deporte que estás viendo (en Favoritos, el índice de todos) ── */
const NPD = {
  f1:{title:'Notificaciones de motor', secs:[
    ['', [['on', SPI.f1, 'Recibir avisos de Fórmula 1', 'Apágalo para silenciar todo sin dejar de seguirla.']]],
    ['Antes de la sesión', [['rem', '⏰', 'Recordatorio', 'Te avisamos antes de que empiece cada sesión.']]],
    ['De qué sesiones', [['fp', '🔧', 'Prácticas', 'Las tres prácticas libres.'], ['q', '⏱️', 'Clasificación', 'Incluye la clasificación del sprint.'], ['spr', '⚡', 'Sprint', ''], ['race', '🏁', 'Carrera', '']]],
    ['Qué te avisamos', [['res', '🏆', 'Resultado al terminar', 'Los tres primeros y cómo les fue a tus pilotos y escuderías, en un solo aviso.'], ['live', '🚦', 'Momentos de la carrera', 'Salida, abandono de uno de tus pilotos y bandera a cuadros.']]]],
    foot:'Aplica a todos los Grandes Premios que sigues. Para cambiar uno solo, usa la campana de su tarjeta.'},
  bk:{title:'Notificaciones de básquetbol', secs:[
    ['', [['on', SPI.bk, 'Recibir avisos de básquetbol', 'Apágalo para silenciar todo lo de básquetbol.']]],
    ['Antes del partido', [['rem', '⏰', 'Recordatorio', 'Te avisamos antes de que empiece.']]],
    ['Durante el partido', [['start', '▶️', 'Inicio del partido', ''], ['close', '🔥', 'Cierre apretado', 'Diferencia de 5 puntos o menos en el último cuarto.'], ['end', '🏁', 'Final del partido', ''], ['player', '⭐', 'Jugador seguido', 'Cuando un jugador que sigues tiene una gran noche.']]]],
    foot:'Solo llegan de los equipos y jugadores que sigues. Cada partido se puede silenciar con su campana.'},
  nfl:{title:'Notificaciones de NFL', secs:[
    ['', [['on', SPI.nfl, 'Recibir avisos de NFL', 'Apágalo para silenciar todo lo de NFL.']]],
    ['Antes del partido', [['rem', '⏰', 'Recordatorio', 'Te avisamos antes de la patada inicial.']]],
    ['Estado del partido', [['inact', '📋', 'Inactivos confirmados', 'Quién no juega, 90 minutos antes del inicio.'], ['start', '▶️', 'Inicio del partido', '']]],
    ['Durante el partido', [['score', '🏈', 'Anotaciones', 'Touchdowns y goles de campo.'], ['close', '🔥', 'Cierre apretado', 'Una anotación de diferencia (8 puntos o menos) en el último cuarto.'], ['end', '🏁', 'Final del partido', ''], ['player', '⭐', 'Jugador seguido', 'Cuando un jugador que sigues anota o tiene un gran partido.']]]],
    foot:'Solo llegan de los equipos y jugadores que sigues. Cada partido se puede silenciar con su campana.'},
  fb:{title:'Notificaciones de fútbol', secs:[
    ['', [['on', SPI.fb, 'Recibir avisos de fútbol', 'Apágalo para silenciar todo lo de fútbol.']]],
    ['Antes del partido', [['rem', '⏰', 'Recordatorio del partido', 'Te avisamos minutos antes de que arranque.']]],
    ['Eventos del partido', [['goals', '⚽', 'Goles', 'Incluye goles anulados por el VAR.'], ['cards', '🟨', 'Tarjetas', 'Amarillas y rojas.'], ['flow', '🔄', 'Desarrollo y final del partido', 'Medio tiempo, final, sustituciones, prórroga y penales.']]],
    ['Estado del partido', [['start', '🏁', 'Inicio del partido', ''], ['lineups', '📋', 'Alineaciones confirmadas', '']]],
    ],
    foot:'Son los mismos ajustes que la app tiene hoy para fútbol.'}};
const defK = () => { const p = S.np.f1, o = []; if (p.fp) o.push('fp1', 'fp2', 'fp3'); if (p.q) o.push('q', 'sq'); if (p.spr) o.push('spr'); if (p.race) o.push('race'); return o; };
function notif(c) {
  const sp = c.sp, tg = (path, ic, l, desc) => { const [a, b] = path.split('.'), on = b ? S.np[a][b] : S.np[a]; return `<div class="swr"><span class="nic">${ic}</span><span class="tx"><b>${l}</b>${desc ? `<small>${desc}</small>` : ''}</span>${sw(on, `data-np="${path}"`, l)}</div>`; };
  let body;
  if (sp === 'all') {
    const sum = k => { const p = S.np[k]; return !p.on ? 'Apagadas' : k === 'f1' ? [p.q && 'clasificación', p.spr && 'sprint', p.race && 'carrera', p.fp && 'prácticas'].filter(Boolean).join(', ') || 'sin sesiones' : k === 'bk' ? [p.start && 'inicio', p.close && 'cierre apretado', p.end && 'final'].filter(Boolean).join(', ') : k === 'nfl' ? [p.start && 'inicio', p.score && 'anotaciones', p.end && 'final'].filter(Boolean).join(', ') : k === 'bb' ? [p.start && 'inicio', p.runs && 'carreras', p.flip && 'cambio de ventaja', p.end && 'final'].filter(Boolean).join(', ') : [p.goals && 'goles', p.cards && 'tarjetas', p.flow && 'final'].filter(Boolean).join(', '); };
    body = `<div class="blk nin"><b>Tú decides qué te interrumpe</b>Solo te llegan avisos de lo que sigues. Cada deporte tiene sus propios ajustes.</div>
      <div class="pc">${tg('on', '🔔', 'Recibir notificaciones', 'Apágalo para silenciar todas las alertas temporalmente.')}</div>
      <div class="slabel">Por deporte</div><div class="sec">${[['fb', SPI.fb, 'Fútbol'], ['bk', SPI.bk, 'Básquetbol'], ['nfl', SPI.nfl, 'NFL'], ['bb', SPI.bb, 'Béisbol'], ['f1', SPI.f1, 'Motor']].map(([k, e, l]) => `<button class="mrw nrow" data-go="notif:${k}"><span class="e">${e}</span><span class="tx"><b>${l}</b><small>${sum(k)}</small></span><span class="chv">›</span></button>`).join('')}</div>`;
  } else {
    const d = NPD[sp], p = S.np[sp], rvs = [...S.rv].filter(k => rvSp(k) === sp).map(k => rvInfo(k).n); if (p.rival == null) p.rival = true;
    body = d.secs.map(([lab, rows], n) => `${lab ? `<div class="slabel">${lab}</div>` : ''}<div class="pc ${n && !p.on ? 'dis' : ''}">${rows.map(([k, ic, l, desc]) => tg(`${sp}.${k}`, ic, l, desc)).join('')}${
      rows[0][0] === 'rem' && p.rem ? `<div class="swr"><span class="tx"><b style="overflow:visible">¿Cuánto antes?</b></span><span class="ldc">${[5, 15, 30].map(m => `<button data-lead="${sp}:${m}" aria-pressed="${p.lead === m}">${m} min</button>`).join('')}</span></div>` : ''}</div>`).join('')
      + `<div class="slabel">Modo Estadio</div><div class="sec"><button class="mrw nrow" ${sp === 'f1' && gpState(currentGP()) !== 'done' ? `data-sheet="bell:${G.indexOf(currentGP())}"` : `data-sheet="est:${sp}"`}><span class="e">🏟️</span><span class="tx"><b>Retrasar mis avisos</b><small>Cable o antena, 3 min · Streaming, 5 min. Se activa en cada ${sp === 'f1' ? 'Gran Premio' : sp === 'bb' ? 'juego' : 'partido'}.</small></span><span class="chv">›</span></button></div>
      <div class="slabel">Modo Rival</div><div class="pc ${p.on ? '' : 'dis'}">${tg(`${sp}.rival`, '😈', 'Avisos de tus rivales', rvs.length ? `Cuando le va mal a ${joinEs(rvs)}.` : `Aún no marcas rivales. Se activa desde el perfil de ${sp === 'f1' ? 'un piloto o una escudería' : 'un equipo'}.`)}</div>
      <div class="cap" style="padding:0 4px">${d.foot}</div>`;
  }
  return `<div class="view"><div class="top">${backBtn}<div class="ttl">${sp === 'all' ? 'Notificaciones' : NPD[sp].title}</div><span class="ib"></span></div><div class="scroll"><div class="pane p2">${body}</div></div></div>`;
}

/* ── Temporada terminada: lo que muestra el inicio de F1 entre la última carrera y la primera del año siguiente ── */
const seasonOver = (t = nowMs()) => rounds().every(g => end(raceOf(g)) + 36 * 3600e3 < t);
const startGP = () => seasonOver() ? -1 : G.indexOf(currentGP());
function seasonEnd() {
  const tb = table(), d = tb.d, t = tb.t, ch = d[0], cs = sd(ch.id), tc = t[0], ts = st2(tc.id), all = Object.values(season().d), last = rounds().slice(-1)[0], pend = !hasRes(raceOf(last));
  const winners = new Set(rounds().filter(g => hasRes(raceOf(g))).map(g => raceOf(g).R[0][0])).size, ran = doneRounds().length;
  const pod = n => { const e = d[n]; return `<button class="p p${n + 1}" data-go="drv:${e.id}">${dv(e.id, e.t)}<b>${esc(DR[e.id].s)}</b><small>${e.pts} pts</small><div class="stp">${n + 1}</div></button>`; };
  const mineRows = [...[...S.fd].map(id => { const e = d.find(x => x.id === id), x = sd(id); return e ? `<button class="my" data-go="drv:${id}">${dv(id, e.t, 44)}<span class="tx"><b>${esc(DR[id].n)}</b><small>${tk(e.t)} ${esc(tname(e.t))} · ${e.pts} pts${x.wins ? ` · ${x.wins} ${x.wins === 1 ? 'victoria' : 'victorias'}` : ''}${x.pods ? ` · ${x.pods} ${x.pods === 1 ? 'podio' : 'podios'}` : ''}</small></span><span class="rs"><b>${ord(e.pos)}</b><small>Final</small></span></button>` : ''; }),
    ...[...S.ft].map(id => { const e = t.find(x => x.id === id); return e ? `<button class="my" data-go="team:${id}"><span class="lg">${tlogo(id)}</span><span class="tx"><b>${esc(TM[id].n)}</b><small>${e.pts} pts</small></span><span class="rs"><b>${ord(e.pos)}</b><small>Final</small></span></button>` : ''; })].join('');
  return `<div class="gpc sov"><div class="gpc-top"><span>TEMPORADA ${D.season}</span><span class="bdg">TERMINADA</span></div>
      <button class="chm" data-go="drv:${ch.id}">${dv(ch.id, ch.t, 76)}<span class="tx"><small>🏆 Campeón del mundo</small><b>${esc(DR[ch.id].n)}</b><span>${esc(tname(ch.t))} · ${ch.pts} pts</span><span>${cs.wins} victorias · ${cs.pods} podios</span></span></button>
      <button class="chm t" data-go="team:${tc.id}"><span class="lg">${tlogo(tc.id)}</span><span class="tx"><small>🏆 Campeón de constructores</small><b>${esc(TM[tc.id].n)}</b><span>${tc.pts} pts · ${ts.wins} victorias · ${ts.one2 || 0} dobletes</span></span></button>
      ${pend ? `<div class="flap">Falta cargar el resultado de ${esc(last.n)}; la tabla se cierra con esa carrera.</div>` : ''}</div>
    <div class="blk"><h3>Podio del campeonato</h3><div class="pod">${pod(1)}${pod(0)}${pod(2)}</div><button class="more" data-go="champ" style="display:block;width:100%;text-align:center;margin-top:10px;padding-bottom:0">Ver la tabla final ›</button></div>
    <div class="slabel">La temporada en números</div><div class="tiles c4" style="margin:0 16px 10px">${tile(ran, 'Carreras')}${tile(winners, 'Ganadores')}${tile(all.filter(x => x.pods).length, 'Con podio')}${tile(rounds().filter(g => g.S.some(s => s.k === 'spr')).length, 'Sprints')}</div>
    <div style="margin:0 16px">${leadersBlock().replace('<div class="slabel">Líderes de la temporada</div>', '')}</div>
    ${mineRows ? `<div class="slabel">Cómo les fue a los tuyos</div><div class="pc">${mineRows}</div>` : ''}
    <div class="slabel">Repasa la temporada</div><div class="sec"><button class="mrw" data-go="cal"><span class="e">🗓️</span><b>Las ${ran} carreras</b><span class="n">Ganador de cada una</span><span class="chv">›</span></button>
      <button class="mrw" data-go="champ:evo"><span class="e">📈</span><b>Evolución del campeonato</b><span class="n">Ronda por ronda</span><span class="chv">›</span></button></div>
    <div class="slabel">Lo que sigue</div><div class="blk nx27"><b>Temporada ${D.season + 1}</b>El calendario todavía no está publicado. ${S.all ? 'Como sigues la Fórmula 1, te avisaremos cuando haya fechas y antes de la primera carrera.' : 'Sigue la Fórmula 1 para que te avisemos cuando haya fechas.'}
      ${S.all ? '' : `<button class="cta" data-sfol="f1s" style="margin-top:10px">Seguir la Fórmula 1</button>`}</div>`;
}

/* ── Render y eventos ── */
/* ── Live Activity del partido (pieza común) ──
   Se enciende sola si sigues a alguno de los dos (o a un piloto); el interruptor la cambia solo para ese partido.
   Va arriba del marcador, junto a la franja de Modo Estadio, antes y durante el partido; al terminar desaparece.
   key: 'fb123' · auto: si sigue a alguno · live: si ya se juega. En Android es el aviso fijo. */
const LAT = {}, laOn = (key, auto) => key in LAT ? LAT[key] : !!auto;
const laIc = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6.500" y="2.500" width="11" height="19" rx="3"/><path d="M10.800 5.800h2.400"/><rect x="9" y="12.500" width="6" height="4.500" rx="1.200" fill="currentColor" stroke="none"/></svg>';
/* Etiqueta con + / ✓, como los botones de seguir (elegida por el dueño el 5-dic-2026 entre tres variantes). */
const laAnd = () => !!(window.V2 && V2.state.plat === 'android');
function laPill(key, auto, live) {
  const on = laOn(key, auto), lbl = laAnd() ? 'Aviso fijo' : 'Pantalla de bloqueo';
  return `<button class="lapl ${on ? 'on' : ''}" role="switch" aria-checked="${on}" data-lat="${key}|${auto ? 1 : 0}|${live ? 1 : 0}" aria-label="${lbl}: ${on ? 'encendido' : 'apagado'}">${laIc}<span>${lbl}</span><b>${on ? '✓' : '+'}</b></button>`;
}
/* la fila de modos del partido: fecha y hora (en la previa), Live Activity y, si está encendido, Modo Estadio (en corto) */
const laRow = (key, auto, live, estp, when) => { const h = `${when || ''}${laPill(key, auto, live)}${(estp || '').replace(/ · avisos (\d+) min después/, ' · $1 min')}`; return h ? `<div class="prow">${h}</div>` : ''; };
document.addEventListener('click', e => { const b = e.target.closest('[data-lat]'); if (!b) return; e.stopPropagation();
  const [key, auto, live] = b.dataset.lat.split('|'), on = !laOn(key, auto === '1'), and = window.V2 && V2.state.plat === 'android'; LAT[key] = on;
  toast(!on ? (key.startsWith('f1') ? 'Apagado solo para este Gran Premio.' : 'Apagado solo para este partido.') : live === '1' ? (and ? 'El marcador ya está fijo en tus avisos.' : 'El marcador ya está en tu pantalla de bloqueo.') : (and ? 'El aviso fijo aparecerá cuando empiece.' : 'Aparecerá en tu pantalla de bloqueo cuando empiece.'));
  if (cur() && cur().k === 'nba' && typeof NB !== 'undefined') NB.render(); }, true);
let toastTimer;
const cur = () => S.nav[S.nav.length - 1];
function render(keep) {
  rvSync();
  if (cur() && cur().k === 'nba') return NB.render(keep);          // pantallas de la NBA: las dibuja su módulo
  const ph = $('#phone'), sc = keep && $('.scroll', ph) ? $('.scroll', ph).scrollTop : 0, gx = keep && $('#gps') ? $('#gps').scrollLeft : null, shs = keep && $('.sheet', ph) ? $('.sheet', ph).scrollTop : 0, c = cur();
  const hs = keep ? [...ph.querySelectorAll('.sgs,.schs,.prc')].map(el => el.scrollLeft) : [];
  const px = keep && $('.pills.sp', ph) ? $('.pills.sp', ph).scrollLeft : 0, qx = keep && $('#pq', ph) ? $('#pq', ph).scrollLeft : 0, mxs = keep && $('.mx', ph) ? $('.mx', ph).scrollLeft : 0;
  ph.innerHTML = (c ? ({cal:calendar, gp, champ, drv:driver, team, notif, nflg:NF.game, nflt:NF.team, nflp:NF.player, nfll:NF.league, bbg:BB.game, bbt:BB.team, bbl:BB.league, bbq:BB.search, fbg:FB.game, fbl:FB.league, fbt:FB.team, fbp:FB.player, fbq:FB.search, apn:AP.note, aps:AP.streak, apt:AP.titular, api:AP.icon, apq:AP.search, apo:AP.onboard})[c.k](c) : S.tab === 'sig' ? sigScreen() : S.tab === 'news' && AP.ready() ? AP.news() : S.tab === 'perfil' ? AP.profile() : home()) + (S.sheet ? sheet() : '') + (S.toast ? `<div class="toast" role="status">${esc(S.toast)}</div>` : '');
  if ($('.view', ph) && !$('.tabs', ph) && !$('.view.nobar', ph)) $('.view', ph).insertAdjacentHTML('beforeend', bottomTabs());          // la bienvenida va sin barra
  ph.querySelectorAll('.streak').forEach(e => { e.dataset.go = 'aps'; e.setAttribute('role', 'button'); e.setAttribute('aria-label', 'Tu racha: ' + e.textContent.trim()); });          // la racha del encabezado abre su pantalla
  if (keep && $('.scroll', ph)) $('.scroll', ph).scrollTop = sc;
  if ($('.sheet', ph)) $('.sheet', ph).scrollTop = shs;
  if ($('#pq', ph)) $('#pq', ph).scrollLeft = qx;
  if ($('.mx', ph)) $('.mx', ph).scrollLeft = mxs;
  ph.querySelectorAll('.sgs,.schs,.prc').forEach((el, n) => { if (hs[n]) el.scrollLeft = hs[n]; });          // al votar, el carrusel de Predicciones se queda en su tarjeta
  zoomInit(); cuadroInit(); evoInit(); flowInit(); NF.init(); BB.init(); FB.init(); AP.init();
  document.querySelectorAll('#f1f button').forEach(b => b.setAttribute('aria-pressed', b.dataset.f1f === (S.f1f || 'drv')));
  if ($('.pills.sp', ph)) { const el = $('.pills.sp', ph), b = $('[aria-pressed="true"]', el); el.scrollLeft = keep ? px : b ? b.offsetLeft - el.offsetLeft - 40 : 0; }
  const dn = $('#dnav'); if (dn) { const b = $('[aria-pressed="true"]', dn); if (b) dn.scrollLeft = b.offsetLeft - dn.offsetLeft - (dn.clientWidth - b.offsetWidth) / 2; }
  const gs = $('#gps'); if (gs) { const b = $('[aria-pressed="true"]', gs); gs.scrollLeft = gx != null ? gx : b ? b.offsetLeft - gs.offsetLeft - (gs.clientWidth - b.offsetWidth) / 2 : 0; }
  document.querySelectorAll('#moment button').forEach(b => b.setAttribute('aria-pressed', b.dataset.moment === S.moment));
  document.querySelectorAll('#tz button').forEach(b => b.setAttribute('aria-pressed', b.dataset.tz === S.tz));
}
function toast(msg) { S.toast = msg; render(true); clearTimeout(toastTimer); toastTimer = setTimeout(() => { S.toast = ''; render(true); }, 3000); }
document.addEventListener('click', e => {
  if (cur() && cur().k === 'nba' && e.target.closest('#phone') && !e.target.closest('.sheet,[data-sheet],[data-rv],.tabs')) return;      // dentro de la NBA, los toques son de su módulo (salvo las hojas del cascarón)
  const b = e.target.closest('[data-rv],[data-nf],[data-bb],[data-fb],[data-seas],[data-ap],[data-nb],[data-estm],[data-est],[data-np],[data-lead],[data-tab],[data-ssp],[data-sfol],[data-smute],[data-tabsw],[data-fday],[data-f1f],[data-hl],[data-hlp],[data-flow],[data-zoom],[data-vote],[data-fd],[data-ft],[data-pick],[data-sbell],[data-gbell],[data-allgp],[data-sheet],[data-toast],[data-set],[data-go],[data-gp],[data-back],[data-moment],[data-tz],[data-sport],[data-menu],[data-champ]'); if (!b || !D) return;
  const d = b.dataset;
  if (d.nf) return NF.click(d.nf);
  if (d.bb) return BB.click(d.bb);
  if (d.fb) return FB.click(d.fb);
  if (d.seas) return SEAS.pick(d.seas);
  if (d.ap) return AP.click(d.ap);
  if (d.zoom) { if (+d.zoom) zoomBy(+d.zoom, .5, .5); else { S.zv = {k:1, x:0, y:0}; zoomApply(); } return; }
  if (d.vote) { const [i, k, o] = d.vote.split(':'), key = i + ':' + k; if (S.votes[key] == null) S.votes[key] = /^\d+$/.test(o) ? +o : o; return render(true); }
  if (d.fd || d.ft) { const set = d.fd ? S.fd : S.ft, id = +(d.fd || d.ft), on = !set.has(id), n = d.fd ? DR[id].n : TM[id].n; set[on ? 'add' : 'delete'](id);
    return toast(on ? `Siguiendo a ${n}. Te avisaremos cómo le va en cada Gran Premio.` : `Dejaste de seguir a ${n}.`); }
  if (d.pick) { S.pick = d.pick; return render(true); }
  if (d.sbell) { const [i, k] = d.sbell.split(':'), set = new Set(gset(+i)), on = !set.has(k); set[on ? 'add' : 'delete'](k); S.gf[+i] = set;
    return toast(on ? `Te avisaremos de ${SN[k]} en ${G[+i].n}: recordatorio y resultado.` : `Sin avisos de ${SN[k]} en ${G[+i].n}.`); }
  if (d.gbell) { const i = +d.gbell, on = !gOn(i); S.gf[i] = new Set(on ? G[i].S.filter(s => defK().includes(s.k) && stt(s) === 'sched').map(s => s.k) : []);
    return toast(on ? `Sigues el ${G[i].full}. Aparecerá en Favoritos durante el fin de semana.` : `Dejaste de seguir el ${G[i].full}.`); }
  if (d.allgp) { S.all = !S.all; if (S.all) S.gf = Object.fromEntries(Object.entries(S.gf).filter(([, v]) => v.size)); return toast(S.all ? 'Sigues toda la Fórmula 1: clasificación, sprint y carrera de cada Gran Premio.' : 'Dejaste de seguir la Fórmula 1 completa. Se conservan los Grandes Premios que elegiste uno por uno.'); }
  if (d.sheet) { S.sheet = d.sheet === 'close' ? null : d.sheet; S.zv = {k:1, x:0, y:0}; return render(true); }
  if (d.toast) return toast(d.toast);
  if (d.moment) { S.fday = ''; S.t0 = Date.now(); S.moment = d.moment; S.nav = []; S.sheet = null; M = {}; S.gp = startGP(); return render(); }
  if (d.tz) { S.tz = d.tz; return render(true); }
  if (d.menu) { if (d.menu === 'edit') { S.menu = false; S.sheet = null; return toast('Aquí eliges qué deportes sigues. Quien solo sigue fútbol no ve los demás.'); } S.menu = d.menu === 'toggle' ? !S.menu : false; return render(true); }
  if (d.nb) { const [k, v] = d.nb.split(':'); if (!NB.open(k, v)) return toast('Este partido no tiene detalle en los datos de ejemplo.'); S.sheet = null; S.menu = false; S.nav.push({k:'nba'}); return NB.render(); }
  if (d.estm) { const [id, m] = d.estm.split(':').map(Number), on = S.estm[id] !== m; S.estm[id] = on ? m : 0; return toast(on ? `Modo Estadio activado: los avisos de ese partido llegan ${m} minutos después.` : 'Modo Estadio apagado.'); }
  if (d.est) { const [i, m] = d.est.split(':').map(Number), on = S.est[i] !== m; S.est[i] = on ? m : 0; return toast(on ? `Modo Estadio activado en ${G[i].n}: tus avisos llegan ${m} minutos después. El recordatorio de inicio no se retrasa.` : 'Modo Estadio apagado.'); }
  if (d.rv) { const k = d.rv, on = !S.rv.has(k), n = rvInfo(k).n, seg = on && rvFol(k); if (seg) { if (rvKind(k) === 'd') S.fd.delete(+k.slice(1)); else if (rvKind(k) === 't') S.ft.delete(+k.slice(1)); else S.fo.delete(k); M = {}; }
    S.rv[on ? 'add' : 'delete'](k); if (on && S.np[rvSp(k)]) S.np[rvSp(k)].rival = true; S.sheet = null; render(true);
    return toast(on ? `😈 ${n} es tu rival${seg ? ' y dejaste de seguirlo' : ''}. Te avisaremos cuando le vaya mal.` : `${n} ya no es tu rival.`); }
  if (d.np) { const [a, k] = d.np.split('.'); if (k) S.np[a][k] = !S.np[a][k]; else S.np[a] = !S.np[a]; return render(true); }
  if (d.lead) { const [a, m] = d.lead.split(':'); S.np[a].lead = +m; return render(true); }
  if (d.tab) { S.tab = d.tab; S.menu = false; S.sheet = null; S.nav = []; S.snap = null; return render(); }
  if (d.ssp) { S.ssp = d.ssp; S.snap = null; return render(); }
  if (d.sfol) { const it = catalog().find(x => x.key === d.sfol); setFol(it, !isFol(it)); return render(true); }      // sin aviso: el botón ya muestra el cambio
  if (d.smute) { const it = catalog().find(x => x.key === d.smute), on = S.mute.has(d.smute); S.mute[on ? 'delete' : 'add'](d.smute); return toast(on ? `Avisos de ${it.n} activados.` : `Avisos de ${it.n} apagados. Sigue apareciendo en Favoritos.`); }
  if (d.tabsw) { if (S.tab !== 'main') { S.tab = 'main'; S.nav = []; return render(); }
    if (S.nav.length) { S.nav = []; S.sheet = null; S.menu = false; return render(); }          // dentro de un partido o un perfil, la primera pestaña regresa al inicio del deporte
    S.menu = false; S.sheet = 'sports'; return render(true); }
  if (d.sport) { S.menu = false; S.sheet = null; if (['f1', 'mio', 'bk', 'nfl', 'bb', 'fb'].includes(d.sport)) { S.tab = 'main'; S.sport = d.sport; S.nav = []; S.fday = ''; S.nwk = null; return render(); } return toast('Fútbol es la pantalla que ya tiene la app.'); }
  if (d.fday) { S.fday = d.fday; return render(); }
  if (d.f1f) { const cur = G.indexOf(currentGP()); S.fd = new Set(d.f1f === 'drv' ? [10, 105] : d.f1f === 'one' ? [10] : []); S.ft = new Set(d.f1f === 'drv' ? [3] : []); S.all = d.f1f === 'all' || d.f1f === 'drv'; S.gf = d.f1f === 'gp' ? {[cur]:new Set(['q', 'race'])} : {}; M = {}; S.f1f = d.f1f; return render(true); }
  if (d.hl) { const [i, id] = d.hl.split(':').map(Number), set = flowSel(G[i]); set[set.has(id) ? 'delete' : 'add'](id); return render(true); }
  if (d.hlp) { const [i, k] = d.hlp.split(':'), R = raceOf(G[+i]).R; S.hl[+i] = new Set(k === 'pod' ? R.slice(0, 3).map(r => r[0]) : k === 'top' ? R.slice(0, 5).map(r => r[0]) : k === 'mine' ? [...S.fd].filter(id => R.some(r => r[0] === id)) : []); return render(true); }
  if (d.flow) { const c = cur(); c.tab = 'ses'; c.ses = 'race'; c.sub = 'flow'; render(true); const sc = $('.scroll'), gt = $('.gtabs'); if (sc && gt) sc.scrollTop = gt.offsetTop; return; }
  if (d.champ) { S.champ = d.champ; return render(true); }
  if (d.set) { const [k, v] = d.set.split('='); cur()[k] = v; render(true); if (k === 'tab') { const sc = $('.scroll'), gt = $('.gtabs'); if (sc && gt && sc.scrollTop > gt.offsetTop) sc.scrollTop = gt.offsetTop; } return; }
  if (d.gp) { const was = S.gp; S.gp = +d.gp; S.nav = []; render(); if (was !== S.gp) $('.scroll').scrollTop = 0; return; }
  if (d.back) { S.nav.pop(); S.sheet = null; return render(); }
  if (d.go) { const [k, i, ses] = d.go.split(':');
    if (k === 'gp') { if (!G[+i] || G[+i].x) return; S.nav.push({k:'gp', g:+i, tab:ses ? 'ses' : 'resumen', ses:ses || '', sub:'res'}); }
    else if (k === 'drv' || k === 'team') { if (k === 'drv' && !DR[+i]) return; S.sheet = null; S.nav.push({k, id:+i, tab:'resumen'}); }
    else if (k === 'champ') S.nav.push({k, tab:i || 'tabla'});
    else if (k === 'notif') { if (i !== 'all' && !NPD[i]) return; S.nav.push({k, sp:i}); }
    else if (k === 'nflg') { if (!NF.has(+i)) return; S.nav.push({k, id:+i, tab:'resumen'}); }
    else if (k === 'nflt' || k === 'nflp' || k === 'nfll') { if (!NF.can(k, +i)) return; S.sheet = null; S.nav.push({k, id:+i, tab:k === 'nfll' ? 'tabla' : 'resumen'}); }
    else if (/^bb[gtlq]$/.test(k)) { if (!BB.can(k, i)) return; S.sheet = null; S.nav.push(BB.nav(k, i, ses)); }
    else if (/^fb[gltpq]$/.test(k)) { if (!FB.can(k, i)) return; S.sheet = null; S.nav.push(FB.nav(k, i)); }
    else if (/^ap[nstqoi]$/.test(k)) { if (!AP.can(k, i)) return; S.sheet = null; S.menu = false; S.nav.push(AP.nav(k, i)); }
    else S.nav.push({k});
    return render(); }
});
document.addEventListener('input', e => { if (e.target.id !== 'sgq') return; if (!e.target.value) S.snap = null; S.sq = e.target.value; $('#sgb').innerHTML = sigBody(); });
setInterval(() => document.querySelectorAll('[data-cd]').forEach(el => { el.textContent = cdText(+el.dataset.cd - nowMs()); }), 1000);
$('#phone').innerHTML = '<div class="empty"><b>Cargando la temporada…</b></div>';
const opt = (f, def) => fetch(f).then(r => r.json()).catch(() => def);
Promise.all([fetch('data.json').then(r => r.json()), opt('tracks.json', {}), opt('flow.json', {}), opt('fav.json', FAV), opt('nba.json', NBA), opt('nfl.json', null), opt('bb.json', null), opt('fb.json', null), opt('ap.json', null)]).then(([d, tr, fl, fv, nb, nf, bb, fb, ap]) => { if (nf) NF.load(nf); if (bb) BB.load(bb); if (fb) FB.load(fb); if (ap) AP.load(ap); D = d; TR = tr; FL = fl; FAV = fv; NBA = nb; G = d.G; DR = d.D; TM = d.T; S.gp = startGP();
  const mx = G.findIndex(g => g.k === 21); if (mx >= 0) S.gf[mx] = new Set(['q', 'race']);          // ejemplo: solo se siguió el Gran Premio de México
  render(); })
  .catch(e => { console.error(e); $('#phone').innerHTML = '<div class="empty"><b>No se pudieron cargar los datos</b>Vuelve a abrir la página.</div>'; });
