/* ── Fútbol: el deporte que la app ya tiene, dentro del prototipo común y rediseñado con las piezas de los deportes nuevos. ──
   Datos de API-Sports ya preparados en fb.json (fb_prep.py): partidos por día, eventos, alineaciones, estadísticas de equipo
   y de jugadores con su calificación, tablas, forma, enfrentamientos, bajas y momios.
   Todo se calcula «a la hora del prototipo» (nowMs): un partido que a esa hora va en juego se reconstruye con sus eventos
   (minuto, marcador y lo ocurrido hasta entonces); lo que aún no pasa no se muestra.
   Vive dentro del cascarón: usa su estado (S), su navegación (S.nav), sus hojas y sus piezas (dayHdr, bottomTabs…).
   Regla de fútbol que se conserva: el local va primero. */
const FB = (function () {
  let F = null, ALL = [], BY = {}, MEMO = {};
  const HT = {};          // equipos que solo aparecen en temporadas anteriores (fbh.js): no entran a la búsqueda ni tienen perfil
  const T = id => F.T[id] || HT[id], LGA = id => F.L[id];
  const dlIc = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M8 11l4 4 4-4M5 19h14"/></svg>`;
  const ini = n => n.replace(/[^A-Za-zÁÉÍÓÚÑáéíóúñ ]/g, '').split(' ').filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
  /* Escudos y logotipos: llegan todos en un solo archivo (fbi.json) y aquí se vuelven imágenes locales. Mientras llegan,
     el hueco queda en blanco; si el archivo no llega, se ven las siglas. */
  const ICO = {t:{}, l:{}}, HUECO = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=='; let ICOs = 0;          // 0 en camino · 1 listos · -1 no llegaron
  const lg = id => (T(id).i || ICO.t[id]) && ICOs >= 0 ? `<img src="${ICO.t[id] || HUECO}" alt="">` : `<span class="bbi" style="--tc:${T(id).c[0]}">${esc(T(id).a)}</span>`;
  const sn = id => T(id).s || T(id).n;          // nombre corto para tarjetas y tablas
  const lgi = k => (LGA(k) && LGA(k).sl) || ICOs < 0 || (ICOs && !ICO.l[k]) ? '' : `<img src="${ICO.l[k] || HUECO}" alt="">`;          // sl: liga sin logotipo guardado
  const pl = (n, one, many) => `${n} ${n === 1 ? one : many}`, f1 = x => (Math.round(x * 10) / 10).toFixed(1), pct = (a, b) => a + b ? Math.round(100 * a / (a + b)) : 50;
  const iso = g => new Date(g.ts * 1000).toISOString(), now = () => nowMs() / 1000;
  const memo = (k, fn) => { const m = S.moment + Math.floor(nowMs() / 60e3); if (MEMO._m !== m) MEMO = {_m:m}; return k in MEMO ? MEMO[k] : (MEMO[k] = fn()); };
  /* Días: la clave es año-mes-día en la zona horaria del teléfono. */
  const dk = g => dkey(g.ts * 1000), todayK = () => dkey(nowMs()), keyTs = k => { const [y, m, d] = k.split('-').map(Number); return Date.UTC(y, m - 1, d, 12); };
  const keyAt = (k, off) => { const d = new Date(keyTs(k) + off * 86400e3); return `${d.getUTCFullYear()}-${d.getUTCMonth() + 1}-${d.getUTCDate()}`; };
  const kParts = k => { const d = new Date(keyTs(k)); return {y:d.getUTCFullYear(), m:d.getUTCMonth(), d:d.getUTCDate(), w:d.getUTCDay()}; }, dShort = k => { const p = kParts(k); return `${DOWL[p.w]} ${p.d} ${MES[p.m]}`; };

  function load(d) {
    F = d;
    ALL = d.G.map(a => ({id:a[0], lg:a[1], rd:a[2], ts:a[3], st0:a[4], h:a[5], a:a[6], hs0:a[7], as0:a[8], ht:a[9], pen:a[10], venue:a[11], city:a[12], ref:a[13], det:a[14]}));
    for (const g of ALL) BY[g.id] = g;
    fetch('fbi.json').then(r => r.ok ? r.json() : null).catch(() => null).then(p => { icons(p); render(true); });
    fetch('fbx.json').then(r => r.ok ? r.json() : null).catch(() => null).then(p => { if (p) { F.FX = p; if (cur() && cur().k === 'fbg') render(true); } });          // fotos de los jugadores de las alineaciones
    fetch('fbp.json').then(r => r.ok ? r.json() : null).then(p => { if (p) { more(p); if (S.tab === 'main' && (S.sport === 'fb' || (cur() && /^fb/.test(cur().k)))) render(true); } }).catch(() => {});          // perfiles: llegan después de abrir
  }
  function icons(p) {
    if (!p) { ICOs = -1; return; }
    for (const k of ['t', 'l']) for (const i in p[k]) { const b = atob(p[k][i]), u = new Uint8Array(b.length); for (let j = 0; j < b.length; j++) u[j] = b.charCodeAt(j); ICO[k][i] = URL.createObjectURL(new Blob([u], {type:'image/webp'})); }
    ICOs = 1;
  }
  /* El paquete de perfiles (fbp.json): la temporada completa de 15 equipos y 6 competencias. Sus partidos se pueden abrir,
     pero no entran en la lista del día (ALL), que sigue siendo la de los nueve días descargados con todas las ligas. */
  let SEA = [];
  function more(p) {
    F.TM = p.TM; F.PL = p.PL; F.LX = p.LX; F.cel = p.cel;
    SEA = p.G.map(a => ({id:a[0], lg:a[1], rd:a[2], ts:a[3], st0:a[4], h:a[5], a:a[6], hs0:a[7], as0:a[8], ht:a[9], pen:a[10], venue:a[11], city:a[12], ref:a[13], det:a[14]}));
    for (const g of SEA) if (!BY[g.id]) BY[g.id] = g;
    for (const k in p.D) if (!F.D[k]) F.D[k] = p.D[k];
    MEMO = {};
  }
  const byId = id => BY[id], D = g => F.D[g.id] || null, P = g => F.P[g.id] || null;
  /* Partidos medidos en vivo: cada lectura es [hora, estado, minuto, añadido, goles local, goles visitante, presión, estadísticas].
     Estado: 1 primer tiempo, 2 descanso, 3 segundo tiempo, 4 prórroga, 5 pausa, 6 penales, 7 terminado.
     rd(g) es la última lectura a la hora del prototipo: con ella el partido se vuelve a jugar tal como lo fue dando el proveedor. */
  const MS = g => (F.M && F.M[g.id]) || null;
  const rd = g => { const m = MS(g), t = now(); if (!m || t < m[0][0]) return null; let r = m[0]; for (const x of m) { if (x[0] <= t) r = x; else break; } return r; };
  const rlive = g => { const r = rd(g); return r && r[1] !== 7 ? r : null; };

  /* ── El reloj del prototipo ──
     Un partido dura 47 min de primer tiempo, 15 de descanso y el segundo hasta el minuto 90 más el añadido: se da por
     terminado 113 minutos después de empezar (más la prórroga o los penales si los hubo). */
  const dur = g => (g.st0 === 2 ? 148 : g.st0 === 3 ? 160 : 113) * 60;
  function stt(g) {
    if (g.st0 === 5) return 'post'; if (g.st0 === 6) return 'canc';
    const t = now(), r = rd(g); if (r) return r[1] === 7 ? 'final' : 'live';
    if (t < g.ts) return 'sched';
    if (g.st0 === 4) return g.det && t < g.ts + dur(g) ? 'live' : 'nodata';          // estaba en juego al descargar: vale mientras el prototipo no pase de esa hora
    if (g.st0 >= 1 && g.st0 <= 3) return t >= g.ts + dur(g) ? 'final' : g.det ? 'live' : 'nodata';
    return 'nodata';          // ya debió empezar y el proveedor no tenía su resultado al descargar: «Sin datos», como en la app
  }
  const fin = g => stt(g) === 'final', live = g => stt(g) === 'live', open = g => ['sched', 'live', 'final'].includes(stt(g));
  /* Minuto de juego a la hora del prototipo: [minuto, etiqueta, mitad] */
  function clock(g) {
    const r = rlive(g); if (r) { const l = `${r[2]}${r[3] ? '+' + r[3] : ''}'`; return r[1] === 1 ? [r[2], l, 1] : r[1] === 2 ? [45, 'Descanso', 0] : r[1] === 3 ? [r[2], l, 2] : r[1] === 6 ? [120, 'Penales', 4] : [Math.max(90, r[2]), r[1] === 5 ? 'Prórroga' : l, 3]; }
    const t = (now() - g.ts) / 60;
    if (t < 45) return [Math.floor(t) + 1, `${Math.floor(t) + 1}'`, 1];
    if (t < 47) return [45, `45+${Math.floor(t) - 44}'`, 1];
    if (t < 62) return [45, 'Descanso', 0];
    const m = 46 + Math.floor(t - 62); if (m <= 90) return [m, `${m}'`, 2];
    if (g.st0 === 1) return [90, `90+${m - 90}'`, 2];
    if (m <= 96) return [90, `90+${m - 90}'`, 2];
    const x = m - 96; return x <= 30 ? [90 + x, `${90 + x}'`, 3] : [120, 'Penales', 4];
  }
  /* Eventos ocurridos hasta ahora (todos si ya terminó) y marcador en ese momento. */
  function evs(g) {
    const d = D(g); if (!d) return []; if (fin(g)) return d.e;
    const [m, , half] = clock(g); return d.e.filter(e => half === 0 ? e[0] <= 45 : e[0] < m || (e[0] === m && half !== 1) || (e[0] <= 45 && half === 1 && e[0] <= m));
  }
  const isGoal = e => e[3] === 'g' || e[3] === 'p' || e[3] === 'og';
  const sideOf = e => e[3] === 'og' ? 1 - e[2] : e[2];          // un autogol cuenta para el otro
  function score(g) {
    const r = rlive(g); if (r) return [r[4], r[5]];
    if (fin(g) || !g.det) return [g.hs0, g.as0];
    const s = [0, 0]; for (const e of evs(g)) if (isGoal(e)) s[sideOf(e)]++; return s;
  }
  const reds = (g, side) => evs(g).filter(e => e[2] === side && (e[3] === 'r' || e[3] === 'yr')).length;
  const penN = g => g.pen && g.pen[0] != null;       // hay marcador de la tanda (en copas menores el proveedor solo dice quién avanzó)
  const won = g => { const [a, b] = score(g); return g.pen ? (penN(g) ? (g.pen[0] > g.pen[1] ? 0 : 1) : g.pen[2]) : a > b ? 0 : b > a ? 1 : -1; };

  /* Colores: el de cada equipo; si se parecen demasiado, el visitante usa su alterno (misma regla que NBA, NFL y béisbol). */
  const rgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
  const near = (a, b) => { const [r1, g1, b1] = rgb(a), [r2, g2, b2] = rgb(b); return Math.hypot(r1 - r2, g1 - g2, b1 - b2) < 110; };
  const cols = g => { const a = T(g.h).c[0]; let b = T(g.a).c[0]; if (near(a, b)) b = near(a, T(g.a).c[1]) ? '#94a3b8' : T(g.a).c[1]; return [a, b]; };
  const mix = c => `color-mix(in srgb, ${c} 86%, var(--t1))`, pair = g => { const [a, b] = cols(g); return `--home:${mix(a)};--away:${mix(b)}`; };
  const lum = h => { const [r, g, b] = rgb(h); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };

  /* ── Tabla de la liga ── */
  /* La tabla a la hora del prototipo: a la que dio el proveedor se le suman los partidos jugados después de bajarla, terminados o
     en juego con el marcador de ahora (3 puntos al que va ganando, 1 a cada uno si empatan). Cada fila gana tres datos al final:
     [14] puntos que suma en vivo (null si no juega ahora), [15] su lugar antes de sumar, [16] el partido en juego. */
  const table = k => { const base = F.TB[k]; if (!base) return null;
    return memo('tb' + k + Math.floor(now() / 20), () => { const gs = ALL.filter(g => g.lg === k && g.ts > ((F.TBt || {})[k] || 0) && (live(g) || fin(g)) && g.det); if (!gs.length) return base;
      return base.map(gp => { const zone = gp.r.map(r => [r[10], r[11]]), rows = gp.r.map(r => [...r, null, r[0], null]), by = id => rows.find(r => r[1] === id); let touched = false;
        for (const g of gs) { const [a, b] = score(g), lv = live(g), H = by(g.h), A2 = by(g.a); if (!H || !A2) continue; touched = true;
          for (const [r, f, c] of [[H, a, b], [A2, b, a]]) { const p = f > c ? 3 : f === c ? 1 : 0; r[2] += p; r[3]++; r[f > c ? 4 : f === c ? 5 : 6]++; r[7] += f; r[8] += c; if (lv) { r[14] = p; r[16] = g.id; } } }
        if (!touched) return gp;
        rows.sort((x, y) => y[2] - x[2] || (y[7] - y[8]) - (x[7] - x[8]) || y[7] - x[7] || x[15] - y[15]); rows.forEach((r, i) => { r[0] = i + 1; r[10] = zone[i][0]; r[11] = zone[i][1]; });
        return {...gp, r:rows, live:rows.some(r => r[14] != null)}; }); }); }, rowOf = (k, t) => { for (const gp of table(k) || []) { const r = gp.r.find(r => r[1] === t); if (r) return r; } return null; };
  const rec = r => r ? `${r[4]}-${r[5]}-${r[6]}` : '', place = (k, t) => { const r = rowOf(k, t); return r ? `${ord(r[0])} · ${r[2]} pts` : ''; };
  const dots = f => `<span class="fb">${[...(f || '')].slice(-5).map(r => `<i class="${{W:'g', D:'e', L:'p'}[r]}">${{W:'G', D:'E', L:'P'}[r]}</i>`).join('')}</span>`;
  const lgAvg = k => memo('avg' + k, () => { const t = table(k); if (!t) return null; let g = 0, n = 0; for (const gp of t) for (const r of gp.r) { g += r[7]; n += r[3]; } return n ? g / (n / 2) / 1 : null; });

  /* ── Destello de gol: si el marcador de un partido en vivo sube entre dos dibujos, el número de quien anotó salta y lleva
     unos segundos el color de su equipo, en la tarjeta y en el marcador grande. Sin globo «GOL»: el dueño lo pidió más
     discreto (3-dic-2026). Piezas comunes del destello: `scfx` (el número que salta) y `scfp` (la pastilla de color);
     `scfb` (globo) queda en `ap.css` por si otro deporte necesita decir +2, +3… ── */
  const GOLMS = 8000; let golT = null, golSeen = {}, golOn = {};
  function gol(g, hs, as) {          // null, o [lado, segundos transcurridos] mientras dura el destello
    if (window.__t) return null; if (golT !== S.t0) { golT = S.t0; golSeen = {}; golOn = {}; }          // al cambiar de momento no hay «gol»: el marcador saltó porque saltó el reloj
    const p = golSeen[g.id], t = Date.now(); golSeen[g.id] = [hs, as];
    if (p && hs >= p[0] && as >= p[1] && hs + as > p[0] + p[1]) golOn[g.id] = [hs > p[0] ? 0 : 1, t];
    const f = golOn[g.id]; return f && t - f[1] < GOLMS ? [f[0], (t - f[1]) / 1000] : null; }
  const golNum = (g, fx, side, n, big) => { if (!fx || fx[0] !== side) return `<span>${n}</span>`; const c = T(side ? g.a : g.h).c[0];
    return `<span class="scfx scfp ${big ? 'scfg' : ''}" style="--fxc:${c};--fxt:${lum(c) > .62 ? '#111' : '#fff'};--fxd:-${fx[1].toFixed(2)}s">${n}</span>`; };

  /* ── Tarjeta de partido: la MatchCard de la app, local a la izquierda ── */
  const ST_TXT = {post:'Aplazado', canc:'Cancelado', nodata:'Sin datos'};
  function card(g, meta) {
    const st = stt(g), f = st === 'final', lv = st === 'live', [hs, as] = f || lv ? score(g) : [null, null], w = f ? won(g) : -1;
    const rc = side => { const n = f || lv ? reds(g, side) : 0; return n ? `<i class="fbrc" aria-label="${pl(n, 'tarjeta roja', 'tarjetas rojas')}">${n > 1 ? n : ''}</i>` : ''; };
    const ctr = f ? `<span class="sc"><span class="${w === 1 ? 'lo' : ''}">${hs}</span><span class="d">–</span><span class="${w === 0 ? 'lo' : ''}">${as}</span></span><span class="stt">Final${g.pen ? (penN(g) ? ` · ${g.pen[0]}-${g.pen[1]} pen` : ' · penales') : g.st0 === 2 ? ' · prórroga' : ''}</span>`
      : lv ? (fx => `<span class="sc">${golNum(g, fx, 0, hs)}<span class="d">–</span>${golNum(g, fx, 1, as)}</span><span class="stt lv">${clock(g)[1]}</span>`)(gol(g, hs, as))
      : st === 'sched' ? `<span class="tp">${hm(iso(g))}</span>` : `<span class="tp">${hm(iso(g))}</span><span class="stt fbnd">${ST_TXT[st]}</span>`;
    const act = g.hist ? 'data-toast="En la app se abre el partido completo. El prototipo no bajó el detalle de las temporadas anteriores."' : open(g) ? `data-go="fbg:${g.id}"` : `data-toast="${st === 'nodata' ? 'Sin datos de este partido.' : st === 'post' ? 'Partido aplazado.' : 'Este partido no se jugó.'}"`;
    const cup = LGA(g.lg).cup && g.venue;
    return `<button class="mc" ${act}>${meta || ''}<div class="mc-row"><div class="tm ${w === 0 ? 'w' : ''}">${lg(g.h)}<span>${esc(sn(g.h))}</span>${rc(0)}</div><div class="ctr">${ctr}</div><div class="tm r ${w === 1 ? 'w' : ''}">${rc(1)}<span>${esc(sn(g.a))}</span>${lg(g.a)}</div></div>
      ${cup && !meta ? `<div class="vn">🏟️ ${esc(g.venue)}${g.city ? ' · ' + esc(g.city) : ''}</div>` : ''}${S.estm[g.id] && !meta ? `<div class="vn"><span class="estc">🏟️ ${S.estm[g.id]} min</span></div>` : ''}</button>`;
  }

  /* ── Inicio: día por día ── */
  const on = k => memo('on' + k + S.tz, () => ALL.filter(g => dk(g) === k));
  const dayKeys = () => memo('dks' + S.tz, () => [...new Set(ALL.map(dk))].sort((a, b) => keyTs(a) - keyTs(b)));
  function home() {
    const sp = SPORTS.find(s => s[0] === 'fb'), today = todayK(); if (!S.fbd || S.fbm !== S.moment) { S.fbd = today; S.fbm = S.moment; S.fbf = 'all'; S.fbx = new Set(); }
    const sel = S.fbd, off = Math.round((keyTs(sel) - keyTs(today)) / 86400e3), days = []; for (let k = -16; k <= 16; k++) days.push(keyAt(sel, k));
    const nav = days.map(k => { const o = Math.round((keyTs(k) - keyTs(today)) / 86400e3), p = kParts(k), n = on(k).length, rel = o === 0 ? 'Hoy' : o === -1 ? 'Ayer' : o === 1 ? 'Mañana' : '';
      return `<button class="dnv ${o === 0 ? 'today' : ''}" data-fb="day:${k}" aria-pressed="${k === sel}">${rel ? '' : `<span class="w">${DOW[p.w][0] + DOW[p.w].slice(1).toLowerCase()}</span>`}<span class="n">${rel || p.d + ' ' + MES[p.m]}</span>${n ? `<span class="c">${pl(n, 'partido', 'partidos')}</span>` : ''}</button>`; }).join('');
    const p = kParts(sel), all = on(sel), ix = dayKeys(), pv = [...ix].reverse().find(k => keyTs(k) < keyTs(sel)), nx = ix.find(k => keyTs(k) > keyTs(sel));
    const cnt = {all:all.length, live:all.filter(live).length, fin:all.filter(fin).length, next:all.filter(g => stt(g) === 'sched').length};
    if (off || !cnt[S.fbf]) S.fbf = 'all';
    const list = S.fbf === 'all' ? all : all.filter(g => S.fbf === 'live' ? live(g) : S.fbf === 'fin' ? fin(g) : stt(g) === 'sched');
    const pills = !off && all.length ? `<div class="pills fbp">${[['all', 'Todos'], ['live', 'En vivo'], ['fin', 'Finalizados'], ['next', 'Próximos']].filter(([k]) => k === 'all' || cnt[k]).map(([k, l]) =>
      `<button class="pill" data-fb="f:${k}" aria-pressed="${S.fbf === k}">${l}<span class="b ${k === 'live' ? 'lv' : ''}">${cnt[k]}</span></button>`).join('')}</div>` : '';
    let body = pills + '<div class="list" style="padding-top:12px">';
    if (list.length) { const secs = []; for (const g of list) { const key = g.lg + '|' + g.rd; let s = secs.find(x => x.key === key); if (!s) secs.push(s = {key, lg:g.lg, rd:g.rd, gs:[]}); s.gs.push(g); }
      const pin = k => S.fo.has('lg' + k) ? 0 : 1; secs.sort((a, b) => pin(a.lg) - pin(b.lg) || LGA(a.lg).o - LGA(b.lg).o);          // las ligas que sigues van primero; después, por popularidad en tu país
      body += secs.map(s => { const L = LGA(s.lg), big = s.gs.length > 12 && !S.fbx.has(s.key), gs = big ? s.gs.slice(0, 8) : s.gs;
        return `<div class="sec"><button class="sec-h" data-go="fbl:${s.lg}">${lgi(s.lg)}${esc(L.n)} · ${esc(s.rd)}${s.gs.some(live) ? liveB : ''}<span class="sp1"></span><span class="go">${L.cup ? 'Ver' : 'Tabla'} ›</span></button>${gs.map(g => card(g)).join('')}
          ${big ? `<button class="more" data-fb="more:${s.key}">Ver más partidos (${s.gs.length - 8})</button>` : ''}</div>`; }).join(''); }
    else body += `<div class="empty es"><div class="big">⚽</div><b>${off ? 'Este día no hay partidos' : 'Hoy no hay partidos'}</b>De las ligas que cubre el prototipo.
        <div class="jmp">${pv ? `<button data-fb="day:${pv}"><span class="ar">‹</span><span><small>Último día con partidos</small><b>${dShort(pv)}</b></span></button>` : '<span></span>'}${nx ? `<button data-fb="day:${nx}" class="r"><span><small>Próximo día con partidos</small><b>${dShort(nx)}</b></span><span class="ar">›</span></button>` : '<span></span>'}</div></div>`;
    body += '</div>';
    return `<div class="view">${dayHdr(sp).replace(/data-toast="[^"]*" aria-label="Buscar"/, 'data-go="fbq" aria-label="Buscar en fútbol"')}<div class="dnav"><div class="dnav-s" id="dnav">${nav}</div><button class="cal" data-toast="Aquí se abre el calendario del mes, como hoy en la app." aria-label="Calendario"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg></button></div>
      ${off ? `<div class="dfull">${DFULL[p.w][0].toUpperCase() + DFULL[p.w].slice(1)}, ${p.d} de ${MFULL[p.m]} de ${p.y}</div>` : ''}<div class="scroll">${body}</div>${Math.abs(off) >= 3 ? `<button class="gotoday" data-fb="day:${today}" aria-label="Volver a hoy">↩ Hoy</button>` : ''}${bottomTabs()}${S.menu ? sportMenu() : ''}</div>`;
  }

  /* ── Figura del partido: la mejor calificación, con lo que hizo ── */
  const PST = ['rt', 'm', 'g', 'as', 'sh', 'so', 'kp', 'pa', 'tk', 'in', 'dw', 'dt', 'dr', 'sv', 'fd'];
  const pobj = r => { const o = {id:r[0], n:r[1], side:r[2]}; PST.forEach((k, i) => o[k] = r[3 + i]); return o; };
  const rtCls = v => v >= 8 ? 'a' : v >= 7 ? 'b' : v >= 6 ? 'c' : 'd', rtChip = v => v ? `<i class="fbrt ${rtCls(v)}">${f1(v)}</i>` : '';
  const posOf = (g, pid) => { for (const l of D(g).l) for (const q of [...l.xi, ...l.bn]) if (q[0] === pid) return {G:'Portero', D:'Defensa', M:'Mediocampista', F:'Delantero'}[q[3]] || ''; return ''; };
  function mvp(g) {
    const d = D(g); if (!d || !d.p.length || !d.p[0][3] || !fin(g)) return '';
    const p = pobj(d.p[0]), tid = p.side ? g.a : g.h, gk = posOf(g, p.id) === 'Portero';
    const tiles = (gk ? [[p.sv, 'atajadas'], [p.pa, 'pases'], [p.m + "'", 'minutos']] : [[p.g, p.g === 1 ? 'gol' : 'goles'], p.as ? [p.as, p.as === 1 ? 'asistencia' : 'asistencias'] : [p.sh, 'remates'], p.kp ? [p.kp, 'pases clave'] : [p.dw, 'duelos ganados']]);
    return `<div class="blk"><h3>Figura del partido</h3><button class="fbmv" data-sheet="fbs:pl-${g.id}-${p.id}"><span class="fbav" style="--tc:${T(tid).c[0]}">${esc(ini(p.n))}</span><span class="tx"><b>${esc(p.n)}</b><small>${lg(tid)}${esc(T(tid).n)}${posOf(g, p.id) ? ' · ' + posOf(g, p.id) : ''}</small></span>${rtChip(p.rt)}<span class="chv">›</span></button>
      <div class="tiles c3">${tiles.map(([v, l]) => `<div class="tile"><b>${v}</b><span>${l}</span></div>`).join('')}</div><div class="cap">Calificación de 1 a 10, según lo que hizo cada jugador en el partido.</div></div>`;
  }

  /* ── Índice de presión ──
     La curva minuto a minuto solo existe para partidos seguidos en vivo (el servidor guarda una lectura por minuto). Para los
     demás queda el dominio del partido: el mismo cálculo con los totales finales. Pesos, los de la app: remates al arco 3,
     dentro del área 2, remates 1, córners 1.2, goles esperados 6 y pases 0.04. */
  const SK = k => F.SK.indexOf(k), sv = (g, side, k) => { const r = rlive(g); if (r) return r[7][side][SK(k)]; const d = D(g); return d && d.s ? d.s[side][SK(k)] : null; };
  function dominance(g) {
    const d = D(g); if (!rlive(g) && (!d || !d.s)) return null;
    const w = side => 3 * (sv(g, side, 'Shots on Goal') || 0) + 2 * (sv(g, side, 'Shots insidebox') || 0) + (sv(g, side, 'Total Shots') || 0) + 1.2 * (sv(g, side, 'Corner Kicks') || 0) + 6 * (sv(g, side, 'expected_goals') || 0) + 0.04 * (sv(g, side, 'Total passes') || 0);
    const a = w(0), b = w(1); return a + b ? Math.round(100 * a / (a + b)) : null;
  }
  /* La onda del índice de presión: local arriba, visitante abajo, con los goles y las rojas en su minuto. */
  function wave(g) {
    const m = MS(g), r0 = rd(g); if (!m || !r0) return '';
    const play = m.filter(r => [1, 3, 4].includes(r[1])), seen = play.filter(r => r[0] <= r0[0]), lv = r0[1] !== 7; if (seen.length < 3) return '';
    const off = play[0][1] === 1 ? 0 : 47, N = lv ? Math.max(96, off + seen.length + 1) : off + play.length, X = i => (off + i + .5) / N * 100, W = 100, H = 44, mid = H / 2, amp = mid - 3;
    const idx = (min, half) => { const i = seen.findIndex(r => (half === 2 ? r[1] >= 3 : r[1] === 1) && r[2] >= min); return i < 0 ? null : i; };
    const xMin = (min, ex) => { const half = min > 45 ? 2 : 1, i = idx(Math.min(min, half === 1 ? 45 : 200), half); if (i == null) return null; return X(Math.min(seen.length - 1, i + (ex || 0))); };
    const path = sign => { let d = `M${X(0).toFixed(2)} ${mid}`; seen.forEach((r, i) => { d += `L${X(i).toFixed(2)} ${(mid - sign * Math.max(0, sign * r[6]) * amp).toFixed(2)}`; }); return d + `L${X(seen.length - 1).toFixed(2)} ${mid}Z`; };
    const ht = seen.findIndex(r => r[1] >= 3), xht = ht > 0 ? (off + ht) / N * 100 : off ? off / N * 100 : null, xnow = X(seen.length - 1);
    const marks = evs(g).filter(e => isGoal(e) || e[3] === 'r' || e[3] === 'yr').map(e => { const x = xMin(e[0], e[1]); if (x == null) return ''; const side = isGoal(e) ? sideOf(e) : e[2];
      return `<i class="mk ${side ? 'a' : 'h'} ${isGoal(e) ? '' : 'rd'}" style="left:${x.toFixed(1)}%" title="${esc(e[4] || '')} ${mm(e)}">${isGoal(e) ? '⚽' : ''}</i>`; }).join('');
    const ticks = [[15, 1, "15'"], [30, 1, "30'"], [60, 2, "60'"], [75, 2, "75'"], [90, 2, "90'"]].map(([mn, h, l]) => { const i = idx(mn, h); return i == null ? '' : `<span style="left:${X(i).toFixed(1)}%">${l}</span>`; }).join('');
    return `<div class="fbwv ${lv ? 'lv' : ''}"><div class="ch">${marks}<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
        ${off ? `<rect x="0" y="0" width="${(off / N * 100).toFixed(2)}" height="${H}" class="no"/>` : ''}<path d="${path(1)}" class="h"/><path d="${path(-1)}" class="a"/><path d="M0 ${mid}H${W}" class="ax"/>
        ${xht != null ? `<path d="M${xht.toFixed(2)} 2V${H - 2}" class="ht"/>` : ''}${lv ? `<path d="M${xnow.toFixed(2)} 1V${H - 1}" class="nw"/>` : ''}</svg>${lv ? `<b class="dot" style="left:${xnow.toFixed(1)}%"></b>` : ''}</div>
      <div class="axl"><span style="left:0">0'</span>${ticks}${xht != null ? `<span style="left:${xht.toFixed(1)}%" class="mt">MT</span>` : ''}</div>${off ? `<div class="cap">Sin lecturas del primer tiempo: este partido se empezó a medir en el descanso.</div>` : ''}</div>`;
  }
  function pressure(g) {
    const wv = wave(g);
    if (wv) { const dm = dominance(g), lv = live(g), r = rd(g), last = MS(g).filter(x => x[0] <= r[0] && [1, 3, 4].includes(x[1])).slice(-8), tr = last.reduce((a, x) => a + x[6], 0) / Math.max(1, last.length), who = tr > .08 ? T(g.h) : tr < -.08 ? T(g.a) : null;
      return `<div class="blk"><h3>Índice de presión${lv ? '<span class="fblv">En vivo</span>' : ''}</h3><div class="sides"><span><i style="background:var(--home)"></i>${lg(g.h)}${esc(T(g.h).n)}</span><span>${esc(T(g.a).n)}${lg(g.a)}<i style="background:var(--away)"></i></span></div>${wv}
        ${dm != null ? `<div class="prob fbdm"><div class="nums"><div>${dm}%</div><small>Dominio en el partido</small><div>${100 - dm}%</div></div><div class="trk"><i style="flex:${dm};background:var(--home)"></i><i style="flex:${100 - dm};background:var(--away)"></i></div></div>` : ''}
        <div class="story sm">${lv ? (who ? `<em>${esc(who.n)}</em> aprieta en los últimos minutos.` : 'Partido parejo en los últimos minutos.') : (dm >= 54 ? `<em>${esc(T(g.h).n)}</em> llevó el peso del partido.` : dm <= 46 ? `<em>${esc(T(g.a).n)}</em> llevó el peso del partido.` : 'Partido parejo: ninguno dominó con claridad.')}</div>
        <div class="cap">Arriba, ${esc(T(g.h).n)}; abajo, ${esc(T(g.a).n)}. Cada minuto suma remates, tiros de esquina, goles esperados y pases de cada equipo.</div></div>`; }
    const dm = dominance(g); if (dm == null || !fin(g)) return '';
    const lead = dm >= 54 ? T(g.h) : dm <= 46 ? T(g.a) : null;
    return `<div class="blk"><h3>Índice de presión</h3><div class="sides"><span><i style="background:var(--home)"></i>${lg(g.h)}${esc(T(g.h).n)}</span><span>${esc(T(g.a).n)}${lg(g.a)}<i style="background:var(--away)"></i></span></div>
      <div class="prob fbdm"><div class="nums"><div>${dm}%</div><small>Dominio en el partido</small><div>${100 - dm}%</div></div><div class="trk"><i style="flex:${dm};background:var(--home)"></i><i style="flex:${100 - dm};background:var(--away)"></i></div></div>
      <div class="story sm">${lead ? `<em>${esc(lead.n)}</em> llevó el peso del partido.` : 'Partido parejo: ninguno dominó con claridad.'}</div>
      <div class="note"><b>Sin la curva minuto a minuto.</b> La onda del índice de presión se dibuja con lecturas en vivo, una por minuto, y este partido no se siguió así. El dominio sale de los totales del partido.</div></div>`;
  }

  /* ── Minuto a minuto ── */
  const mm = e => `${e[0]}${e[1] ? '+' + e[1] : ''}'`;
  const EV_IC = {g:'⚽', p:'⚽', og:'⚽', mp:'❌', ps:'⚽', pm:'❌', y:'<i class="fbcd y"></i>', yr:'<i class="fbcd y"></i><i class="fbcd r"></i>', r:'<i class="fbcd r"></i>', s:'<i class="fbsw">⇄</i>', v:'<i class="fbvar">VAR</i>'};
  function timeline(g, c) {
    const E = evs(g); if (!D(g)) return `<div class="note"><b>Sin detalle del partido.</b> No hay jugadas registradas de este partido.</div>`;
    const all = c.tl === 'todo', key = e => all || isGoal(e) || ['mp', 'r', 'yr', 'v', 'ps', 'pm'].includes(e[3]), sc = [0, 0], ps = [0, 0], rows = [], lv = live(g), half = lv ? clock(g)[2] : 9;
    const txt = e => { const k = e[3];
      if (isGoal(e)) { sc[sideOf(e)]++; return `<b>${esc(e[4] || 'Gol')}</b><small>${sc[0]}–${sc[1]}${k === 'og' ? ' · En propia puerta' : k === 'p' ? ' · De penal' : e[5] ? ' · Asistencia: ' + esc(e[5]) : ''}</small>`; }
      if (k === 'ps' || k === 'pm') { if (k === 'ps') ps[e[2]]++; return `<b>${esc(e[4] || '')}</b><small>${k === 'ps' ? 'Anotó' : 'Falló'} · ${ps[0]}–${ps[1]}</small>`; }
      if (k === 'mp') return `<b>${esc(e[4] || '')}</b><small>Penal fallado</small>`;
      if (k === 's') return `<b class="in">▲ ${esc(e[4] || '')}</b><small class="out">▼ ${esc(e[5] || '')}</small>`;
      if (k === 'v') return `<b>${esc(e[6] || 'Revisión del VAR')}</b><small>${esc(e[4] || '')}</small>`;
      return `<b>${esc(e[4] || '')}</b><small>${k === 'yr' ? 'Segunda amarilla' : k === 'r' ? 'Roja directa' : 'Amarilla'}${e[6] ? ' · ' + e[6] : ''}</small>`; };
    const mark = (l, strong) => `<div class="fbtm ${strong ? 'st' : ''}"><span>${l}</span></div>`;
    let period = 0;
    for (const e of E) { const tanda = e[3] === 'ps' || e[3] === 'pm', pe = tanda ? 4 : e[0] <= 45 ? 1 : e[0] <= 90 ? 2 : 3;
      if (pe !== period) { if (period === 1) rows.push(mark(`Medio tiempo · ${sc[0]}–${sc[1]}`)); if (period === 2) rows.push(mark(`Final del tiempo reglamentario · ${sc[0]}–${sc[1]}`)); if (period === 3 && pe === 4) rows.push(mark(`Final de la prórroga · ${sc[0]}–${sc[1]}`)); rows.push(mark(['', 'Primer tiempo', 'Segundo tiempo', 'Prórroga', 'Tanda de penales'][pe])); period = pe; }
      const t = txt(e); if (key(e)) rows.push(`<div class="fbev ${e[2] ? 'r' : ''} ${isGoal(e) || e[3] === 'ps' ? 'gl' : ''}"><div class="tx">${e[2] ? '' : t}</div><div class="md"><span class="ic">${EV_IC[e[3]]}</span><em>${tanda ? (e[1] || '') + '.º' : mm(e)}</em></div><div class="tx">${e[2] ? t : ''}</div></div>`); }
    if (!E.length) rows.push(mark('Primer tiempo'));
    if (period === 1 && (half === 0 || half >= 2)) rows.push(mark(`Medio tiempo · ${sc[0]}–${sc[1]}`));
    if (fin(g)) rows.push(mark(`Final del partido · ${sc[0]}–${sc[1]}${g.pen ? (penN(g) ? ` · penales ${g.pen[0]}–${g.pen[1]}` : ' · se definió en penales') : ''}`, 1));
    const shown = rows.some(r => r.includes('fbev'));
    return `<div class="blk"><h3>Minuto a minuto</h3><div class="tseg fbtg"><button data-set="tl=dest" aria-pressed="${!all}">Destacados</button><button data-set="tl=todo" aria-pressed="${all}">Todo</button></div>
      <div class="sides fbts"><span>${lg(g.h)}${esc(T(g.h).n)}</span><span>${esc(T(g.a).n)}${lg(g.a)}</span></div>${rows.join('')}${shown ? '' : `<div class="fbno">Sin jugadas destacadas${lv ? ' todavía' : ''}. Toca «Todo» para ver cambios y amarillas.</div>`}</div>`;
  }

  /* ── Cómo se jugó: posesión, remates y goles esperados con gráficas ── */
  const cmp = (l, a, b, o = {}) => { if (a == null || b == null) return ''; const mx = o.max || Math.max(a, b, 1e-9), fmt = o.fmt || (v => Number.isInteger(v) ? v : f1(v)), hi = o.low ? a < b : a > b, lo = o.low ? b < a : b > a;
    return `<div class="r"><div class="h"><b class="${hi ? '' : 'dim'}">${fmt(a)}</b><span>${l}</span><b class="${lo ? '' : 'dim'}">${fmt(b)}</b></div><div class="t"><div><i class="b ${hi ? '' : 'dimb'}" style="width:${Math.max(3, 100 * a / mx)}%;background:var(--home)"></i></div><div><i class="a ${lo ? '' : 'dimb'}" style="width:${Math.max(3, 100 * b / mx)}%;background:var(--away)"></i></div></div></div>`; };
  const sidesH = g => `<div class="sides"><span><i style="background:var(--home)"></i>${lg(g.h)}${esc(T(g.h).n)}</span><span>${esc(T(g.a).n)}${lg(g.a)}<i style="background:var(--away)"></i></span></div>`;
  function shots(g) {          // de cada remate: al arco, desviado o tapado; cada cifra lleva su nombre debajo de la barra
    const row = side => { const tot = sv(g, side, 'Total Shots'), onT = sv(g, side, 'Shots on Goal') || 0, off = sv(g, side, 'Shots off Goal') || 0, bl = sv(g, side, 'Blocked Shots') || 0, gl = score(g)[side], col = `var(--${side ? 'away' : 'home'})`; if (!tot) return '';
      return `<div class="fbsh"><div class="fbsd">${lg(side ? g.a : g.h)}<b>${tot}</b><span>${tot === 1 ? 'remate' : 'remates'}</span><em>${gl} ${gl === 1 ? 'gol' : 'goles'}</em></div><div class="bar">${onT ? `<i class="on" style="flex:${onT};background:${col}"></i>` : ''}${off ? `<i class="of" style="flex:${off}"></i>` : ''}${bl ? `<i class="fbk" style="flex:${bl}"></i>` : ''}</div>
        <div class="fbsk"><span><i style="background:${col}"></i><b>${onT}</b> al arco</span><span><i class="fblo"></i><b>${off}</b> ${off === 1 ? 'desviado' : 'desviados'}</span><span><i class="fblb"></i><b>${bl}</b> ${bl === 1 ? 'tapado' : 'tapados'} por un defensa</span></div></div>`; };
    return row(0) + row(1);
  }
  function played(g) {
    const d = D(g), lvm = rlive(g); if (!lvm && (!d || !d.s || !fin(g))) return '';
    const po = sv(g, 0, 'Ball Possession'), xa = sv(g, 0, 'expected_goals'), xb = sv(g, 1, 'expected_goals'), [hs, as] = score(g);
    const xg = xa != null && xb != null ? `<div class="fbxg"><div class="fbxh"><span>Goles esperados y goles</span></div>${[[0, xa, hs], [1, xb, as]].map(([s, x, gl]) => `<div class="fbxr">${lg(s ? g.a : g.h)}<div class="fbxt"><i style="width:${Math.min(100, 100 * x / Math.max(xa, xb, hs, as, 1))}%;background:var(--${s ? 'away' : 'home'})"></i><u style="left:${Math.min(100, 100 * gl / Math.max(xa, xb, hs, as, 1))}%"></u></div><b>${f1(x)}</b><small>${gl} ${gl === 1 ? 'gol' : 'goles'}</small></div>`).join('')}
        <div class="cap">La barra es lo que merecían anotar por la calidad de sus remates; la marca, lo que anotaron.</div></div>` : '';
    return `<div class="blk"><h3>${lvm ? 'Cómo va el juego' : 'Cómo se jugó'}</h3>${sidesH(g)}${po != null ? `<div class="prob fbpo"><div class="nums"><div>${Math.round(po)}%</div><small>Posesión</small><div>${100 - Math.round(po)}%</div></div><div class="trk"><i style="flex:${po};background:var(--home)"></i><i style="flex:${100 - po};background:var(--away)"></i></div></div>` : ''}
      ${shots(g)}${xg}<button class="more" data-set="tab=stats" style="display:block;width:100%;text-align:center;margin-top:10px;padding-bottom:0">Todas las estadísticas ›</button></div>`;
  }
  const info = g => { const i = iso(g), p = lp(i); return `<div class="blk"><h3>Información</h3>${kv('Competencia', `${esc(LGA(g.lg).n)} · ${esc(g.rd)}`)}${kv('Inicio', `${DOWL[p.w]} ${p.d} ${MES[p.m]} ${p.y} · ${hm(i)}`)}${g.venue ? kv('Estadio', esc(g.venue) + (g.city ? ' · ' + esc(g.city) : '')) : ''}${g.ref ? kv('Árbitro', esc(g.ref.split(',')[0])) : ''}</div>`; };

  function paneResumen(g, c) {
    if (live(g)) { return rlive(g) ? `${pressure(g)}${liveTable(g)}${timeline(g, c)}${played(g)}${info(g)}`          // medido en vivo: el índice de presión va primero
        : `${liveTable(g)}${timeline(g, c)}<div class="note"><b>Este partido no se midió minuto a minuto.</b> El índice de presión en vivo se ve en un partido medido: elige el momento «Mié 2 dic · 13:12» y abre Real Sociedad–Real Madrid.</div>${info(g)}`; }
    return `${mvp(g)}${pressure(g)}${timeline(g, c)}${played(g)}${info(g)}`;
  }

  /* ── Alineaciones: una cancha con los dos equipos, local arriba ──
     De arriba abajo: encabezado del local (escudo, nombre, formación y calificación promedio), la cancha con la foto de
     cada jugador (dorsal, apellido, calificación e íconos de lo que hizo), encabezado del visitante, la leyenda de los
     íconos, «Compartir alineación», entrenadores, banca (quién entró, cuándo y por quién) y «Sin actividad». */
  /* En la cancha cabe poco: el apellido (con su partícula) o, si acaba en «Júnior», el nombre. */
  const pshort = n => { n = n.replace(/^[A-ZÁÉÍÓÚ]\. ?/, ''); const w = n.split(' '); if (w.length < 2 || n.length <= 9) return n;
    if (/^(j[úu]nior|jr\.?|neto|filho)$/i.test(w[w.length - 1])) return w[0];
    const k = w.length - 1; return (k > 0 && /^(de|del|da|dos|di|van|von|der|den|ten|el|al|la|le|mac|mc|st\.?)$/i.test(w[k - 1]) ? w[k - 1] + ' ' : '') + w[k]; };
  /* Foto del entrenador: todas van en una sola imagen (img/fbco.webp); si no hay, sus iniciales. */
  const coPic = (id, sz) => { const c = id != null && F.CO ? F.CO[id] : null, [cols] = F.COc || [14, 72];
    return c && c.x != null ? `<i class="fbdp" style="width:${sz}px;height:${sz}px;background-size:${cols * sz}px auto;background-position:-${(c.x % cols) * sz}px -${Math.floor(c.x / cols) * sz}px"></i>` : `<i class="fbdp no" style="width:${sz}px;height:${sz}px">DT</i>`; };
  /* Foto del jugador: recortada en círculo, sin aro, sobre un fondo suave (así se ven igual las que llegan con cuadro
     blanco y las recortadas). Van en hojas de unas 160 fotos (img/fbx<hoja>.webp, fb_fotos.py). Sin foto: la silueta. */
  const SIL = `<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="15.500" r="7.400"/><path d="M5 41c.9-9.800 7.200-15 15-15s14.100 5.200 15 15z"/></svg>`;
  const pPic = (pid, sz) => { const p = F.FX && F.FX.P[pid], [cols] = (F.FX && F.FX.cel) || [8, 64];
    return p ? `<i class="fbph" style="width:${sz}px;height:${sz}px;background-image:url(img/fbx${p[0]}.webp);background-size:${cols * sz}px auto;background-position:-${(p[1] % cols) * sz}px -${Math.floor(p[1] / cols) * sz}px"></i>` : `<i class="fbph no" style="width:${sz}px;height:${sz}px">${SIL}</i>`; };
  const bootIc = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.500 5.500h5.700c.3 2.600 1.700 4.300 4.200 5.100l5.600 1.800c2.300.7 3.500 2.100 3.500 4.100v1H2.500z"/><path d="M4.500 19.300h2.200v1.900H4.500zM9.300 19.300h2.200v1.900H9.300zM14.100 19.300h2.200v1.900h-2.200zM18.900 19.300h2.200v1.900h-2.200z"/></svg>`;
  /* Lo que hizo cada jugador, sacado de los eventos: goles y tarjetas por jugador; cambios por nombre (así llegan). */
  const plEv = g => memo('ple' + g.id, () => { const by = {}, out = {}, inn = {}, as = {};
    for (const e of evs(g)) { if (e[3] === 's') { if (e[5]) out[e[5]] = e[0]; if (e[4]) inn[e[4]] = [e[0], e[5]]; continue; }
      if ((e[3] === 'g' || e[3] === 'p') && e[5]) as[e[5]] = (as[e[5]] || 0) + 1;
      const id = e[7]; if (id == null) continue; const o = by[id] = by[id] || {g:0, y:0, r:0}; if (e[3] === 'g' || e[3] === 'p') o.g++; if (e[3] === 'y') o.y++; if (e[3] === 'r' || e[3] === 'yr') o.r++; }
    return {by, out, inn, as}; });
  const kGl = n => n ? `<i class="fbki gl">⚽${n > 1 ? `<em>${n}</em>` : ''}</i>` : '', kAs = n => n ? `<i class="fbki as">${bootIc}${n > 1 ? `<em>${n}</em>` : ''}</i>` : '', kCd = ev => ev.r ? '<i class="fbcd r"></i>' : ev.y ? '<i class="fbcd y"></i>' : '';
  const avgRt = l => { const v = [...l.xi, ...l.bn].map(q => q[6]).filter(Boolean); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  const POSA = {G:'POR', D:'DEF', M:'MED', F:'DEL'};
  /* opt.plain: sin eventos (antes del partido) · opt.noRt: sin calificaciones (en vivo) · opt.prob: alineación probable */
  /* El dibujo de la cancha mide 100×180 y se estira a 100:PH: los radios verticales van × 180/PH para que el círculo
     central, la media luna y las esquinas se vean redondos. */
  const PH = 204, PK = 180 / PH, pr = x => (x * PK).toFixed(3);
  function pitch(g, lus, opt = {}) {
    const E = opt.plain ? {by:{}, out:{}, inn:{}, as:{}} : plEv(g), d = D(g), best = !opt.plain && !opt.noRt && d && d.p && d.p[0] ? d.p[0][0] : null;
    const dotsOf = (l, side) => { const rows = {}; for (const q of l.xi) (rows[q[4]] = rows[q[4]] || []).push(q); const nR = Math.max(...Object.keys(rows).map(Number), 1);
      return Object.entries(rows).map(([r, qs]) => qs.sort((a, b) => a[5] - b[5]).map((q, i) => { const n = qs.length, y0 = 5.5 + (r - 1) * ((nR > 5 ? 41 : 39.5) / Math.max(nR - 1, 1)), y = side ? 100 - y0 : y0, x = n >= 5 ? 89 - i * 78 / (n - 1) : n === 4 ? 86 - i * 24 : (n - i) * 100 / (n + 1), xx = side ? 100 - x : x, ev = E.by[q[0]] || {}, off = E.out[q[1]], rt = !opt.plain && !opt.noRt && q[6];
        return `<button class="fbpl ${n >= 5 ? 'n5' : n === 4 ? 'n4' : ''}" style="left:${xx}%;top:${y}%" ${opt.prob ? (F.PL && F.PL[q[0]] ? `data-go="fbp:${q[0]}"` : '') : `data-sheet="fbs:pl-${g.id}-${q[0]}"`}><span class="ph">${pPic(q[0], 44)}${rt ? `<i class="fbrt ${rtCls(q[6])} ${q[0] === best ? 'st' : ''}">${q[0] === best ? '<u>★</u>' : ''}${f1(q[6])}</i>` : ''}${off ? `<i class="fbsb">▼${off}'</i>` : ''}${ev.g || E.as[q[1]] ? `<span class="ks">${kGl(ev.g)}${kAs(E.as[q[1]])}</span>` : ''}${kCd(ev)}</span><b>${q[2] != null ? `<em>${q[2]}</em>` : ''}${esc(pshort(q[1]))}${q[10] ? '<s>C</s>' : ''}</b></button>`; }).join('')).join(''); };
    const mitad = `<path d="M20.950 1v27.970h58.100V1M36.800 1v9.320h26.400V1"/><path d="M39.490 28.970A13.190 ${pr(13.19)} 0 0 0 60.510 28.970"/><ellipse cx="50" cy="19.640" rx=".700" ry="${pr(.7)}" class="f"/><path d="M1 ${(1 + 2.2 * PK).toFixed(3)}A2.200 ${pr(2.2)} 0 0 0 3.200 1M96.800 1A2.200 ${pr(2.2)} 0 0 0 99 ${(1 + 2.2 * PK).toFixed(3)}"/>`;
    return `<div class="fbpitch" style="aspect-ratio:100/${PH}"><svg viewBox="0 0 100 180" preserveAspectRatio="none" aria-hidden="true"><rect x="1" y="1" width="98" height="178"/><path d="M1 90h98"/><ellipse cx="50" cy="90" rx="13.190" ry="${pr(13.19)}"/><ellipse cx="50" cy="90" rx=".900" ry="${pr(.9)}" class="f"/>${mitad}<g transform="translate(0,180) scale(1,-1)">${mitad}</g></svg>
      ${opt.prob ? '<span class="fbpw">Probable</span><span class="fbpw b">Probable</span>' : ''}${dotsOf(lus[0], 0)}${dotsOf(lus[1], 1)}</div>`;
  }
  /* La tarjeta completa (lo que también se comparte como imagen): encabezado del local, cancha y encabezado del visitante. */
  function xiCard(g, lus, opt = {}) {
    const head = (s, cls) => { const tid = s ? g.a : g.h, t = T(tid), l = lus[s], av = !opt.plain && !opt.noRt ? avgRt(l) : null;
      return `<div class="fbxq ${cls}"><span class="tm">${lg(tid)}<b>${esc(t.n)}</b>${l.f ? `<small>${esc(l.f)}</small>` : ''}</span>${av ? `<span class="pm"><small>Promedio</small><i class="fbrt ${rtCls(av)}">${f1(av)}</i></span>` : opt.prob && opt.when ? `<span class="pm"><small>Última: ${opt.when[s]}</small></span>` : ''}</div>`; };
    return `<div class="fbxi ${opt.prob ? 'prob' : ''}">${head(0, 't')}${pitch(g, lus, opt)}${head(1, 'b')}</div>`;
  }
  const lastXI = (tid, g) => { const pv = ALL.filter(x => (x.h === tid || x.a === tid) && x.ts < g.ts && fin(x) && D(x) && D(x).l.length === 2).pop(); if (pv) return {g:pv, l:D(pv).l[pv.h === tid ? 0 : 1]}; const x = (F.XI || {})[tid]; return x && x[0] < g.ts ? {g:{ts:x[0]}, l:x[1]} : null; };
  function absences(g) {
    const p = P(g); if (!p || !p.b.length) return '';
    const col = side => { const l = p.b.filter(b => b[0] === side); return `<div><div class="h">${lg(side ? g.a : g.h)}${esc(T(side ? g.a : g.h).n)}</div>${l.length ? l.map(b => `<div class="fbbj"><i class="${b[2]}">${b[2] === 'd' ? '?' : '✕'}</i><span><b>${esc(b[1])}</b><small>${b[2] === 'd' ? 'En duda · ' : ''}${esc(b[3])}</small></span></div>`).join('') : '<div class="fbbj none">Sin bajas</div>'}</div>`; };
    return `<div class="blk"><h3>Bajas y dudas</h3><div class="fbbjs">${col(0)}${col(1)}</div></div>`;
  }
  /* Qué alineación hay: la confirmada (ok), la probable (prob: la última de cada equipo) o ninguna. */
  function alinOf(g) {
    const d = D(g), f = fin(g) || live(g), ft = fin(g);          // las calificaciones solo al terminar: en vivo serían las del partido completo
    if (d && d.l.length === 2 && (f || now() >= g.ts - 75 * 60)) return {k:'ok', lus:d.l, f, ft, opt:{plain:!f, noRt:!ft}, noGrid:d.l.some(x => !x.f || x.xi.some(q => !q[4]))};          // el proveedor la publica cerca de una hora antes
    if (f) return {k:'none', f, ft};
    const a = lastXI(g.h, g), b = lastXI(g.a, g); if (!a || !b) return {k:'wait', f, ft};
    return {k:'prob', lus:[a.l, b.l], a, b, f, ft, opt:{plain:true, prob:true, when:[dShort(dk(a.g)), dShort(dk(b.g))]}};
  }
  const shareBtn = g => `<button class="cta ghost" data-sheet="fbs:sh-${g.id}">${shareIc} Compartir alineación</button>`;
  function paneAlin(g, c) {
    const A = alinOf(g), {f, ft} = A, cuando = 'La confirmada aparece cerca de una hora antes del partido.';
    if (A.k === 'none') return `<div class="note"><b>Sin alineaciones.</b> No están disponibles para este partido.</div>`;
    if (A.k === 'wait') return `<div class="note"><b>Alineación por confirmar.</b> ${cuando}</div>${absences(g)}`;
    if (A.k === 'prob') return `<div class="blk fbpb"><h3>Alineación probable<span class="fbprob">Sin confirmar</span></h3>${xiCard(g, A.lus, A.opt)}
        <div class="cap">Es la última alineación que usó cada equipo, no la de este partido. ${cuando}</div>${shareBtn(g)}</div>${absences(g)}`;
    const d = D(g), side = c.bn === '1' ? 1 : 0, l = d.l[side], E = plEv(g), sheetOf = q => `data-sheet="fbs:pl-${g.id}-${q[0]}"`, nm = q => `<b>${q[2] != null ? `<em>${q[2]}</em>` : ''}${esc(q[1])}</b>`;
    const seg = `<div class="tseg">${[g.h, g.a].map((t, s) => `<button data-set="bn=${s}" aria-pressed="${side === s}">${lg(t)}${esc(T(t).n)}</button>`).join('')}</div>`;
    const coach = `<div class="blk"><h3>Entrenadores</h3><div class="fbdts">${d.l.map((x, s) => `<button data-sheet="fbs:co-${g.id}-${s}">${coPic(x.ci, 44)}<span><small>${esc(T(s ? g.a : g.h).n)}</small><b>${esc(x.co || 'Sin dato')}</b></span><span class="chv">›</span></button>`).join('')}</div></div>`;
    /* Banca: primero los que entraron (minuto, por quién, lo que hicieron y su calificación); el resto, «Sin actividad». */
    const row = (q, sub) => { const ev = E.by[q[0]] || {}; return `<button class="fbbn ${sub || !f ? 'in' : ''}" ${sheetOf(q)}>${pPic(q[0], 40)}<span class="tx">${nm(q)}<small>${sub || POSA[q[3]] || ''}</small></span><span class="ks">${f ? kGl(ev.g) + kAs(E.as[q[1]]) + kCd(ev) : ''}</span>${ft && q[6] ? rtChip(q[6]) : ''}</button>`; };
    const came = l.bn.filter(q => E.inn[q[1]]).sort((a, b) => E.inn[a[1]][0] - E.inn[b[1]][0]), rest = l.bn.filter(q => !E.inn[q[1]]);
    const inRow = q => { const [m, by] = E.inn[q[1]]; return row(q, `<span class="in">▲ ${m}'</span>${by ? ` por ${esc(pshort(by))}` : ''}`); };
    const idle = rest.length ? `<div class="fbna">${rest.map(q => `<button class="fbnx" ${sheetOf(q)}>${pPic(q[0], 34)}<span class="tx"><b>${esc(pshort(q[1]))}</b><small>${q[2] != null ? q[2] + ' · ' : ''}${POSA[q[3]] || ''}</small></span></button>`).join('')}</div>` : '';
    const tn = esc(T(side ? g.a : g.h).n), none = t => `<div class="fbbj none">${t}</div>`;
    const bench = !f ? `<div class="blk"><h3>Banca</h3>${seg}<div class="fbbns">${l.bn.map(q => row(q)).join('') || none('Sin suplentes registrados')}</div></div>`
      : `<div class="blk"><h3>Banca</h3>${seg}<div class="fbbns">${came.map(inRow).join('') || none(ft ? `${tn} no hizo cambios.` : `${tn} aún no hace cambios.`)}</div>
          ${ft ? '' : (idle ? `<div class="fbth l">En la banca</div>${idle}` : '')}</div>
        ${ft ? `<div class="blk"><h3>Sin actividad</h3>${idle || none('Todos los suplentes entraron.')}<div class="cap">Suplentes de ${tn} que no jugaron.</div></div>` : ''}`;
    const hasRt = ft && d.l.some(x => [...x.xi, ...x.bn].some(q => q[6]));          // copas menores: el proveedor no califica
    const legend = f ? `<div class="fblg"><span>${kGl(1)}Gol</span><span>${kAs(1)}Asistencia</span><span><i class="fbcd y"></i>Amarilla</span><span><i class="fbcd r"></i>Roja</span><span><i class="fbsb">▼63'</i>Salió de cambio</span>${hasRt ? '<span><i class="fbrt a st"><u>★</u></i>Figura del partido</span>' : ''}</div>
        ${hasRt ? `<div class="fblg rt"><span><i class="fbrt a">8+</i>Destacado</span><span><i class="fbrt b">7</i>Bien</span><span><i class="fbrt c">6</i>Regular</span><span><i class="fbrt d">5</i>Flojo</span></div>` : ''}` : '';
    if (A.noGrid) {       // sin formación no hay dónde poner a cada uno: van en lista
      const grp = [['G', 'Portero'], ['D', 'Defensas'], ['M', 'Medios'], ['F', 'Delanteros']].map(([k, t]) => { const qs = l.xi.filter(q => q[3] === k);
        return qs.length ? `<div class="fbth l">${t}</div>` + qs.map(q => row(q, E.out[q[1]] != null ? `<span class="out">▼ ${E.out[q[1]]}'</span>` : '')).join('') : ''; }).join('');
      return `<div class="blk"><h3>${f ? 'Titulares' : 'Así salen'}</h3>${seg}<div class="fbbns">${grp}</div>${legend}<div class="cap">Sin formación confirmada para este partido; por eso van en lista y no sobre la cancha.</div></div>${coach}${bench}${f ? '' : absences(g)}`; }
    return `${f ? '' : `<div class="note"><b>Alineaciones confirmadas.</b> Son las oficiales del partido.</div>`}<div class="blk fbpb"><h3>${ft ? 'Así jugaron' : f ? 'Así juegan' : 'Así salen'}</h3>${xiCard(g, d.l, A.opt)}${legend}${shareBtn(g)}</div>
      ${coach}${bench}${f ? '' : absences(g)}`;
  }

  /* ── Estadísticas ── */
  function leaders(g) {
    const d = D(g); if (!d || !d.p.length) return '';
    const ps = d.p.map(pobj), top = (key, l, fmt) => { const r = [...ps].sort((a, b) => (b[key] || 0) - (a[key] || 0))[0]; return r && r[key] ? `<button class="fbld" data-sheet="fbs:pl-${g.id}-${r.id}"><span class="k">${l}</span>${lg(r.side ? g.a : g.h)}<b>${esc(r.n)}</b><em>${fmt ? fmt(r) : r[key]}</em></button>` : ''; };
    return `<div class="blk"><h3>Quién hizo más</h3>${top('sh', 'Remates', r => `${r.sh} <small>${r.so} al arco</small>`)}${top('kp', 'Pases clave')}${top('pa', 'Pases')}${top('dw', 'Duelos ganados', r => `${r.dw} <small>de ${r.dt}</small>`)}${top('tk', 'Entradas')}${top('in', 'Intercepciones')}${top('dr', 'Regates')}${top('sv', 'Atajadas')}</div>`;
  }
  function paneStats(g) {
    const d = D(g), lvm = rlive(g); if (live(g) && !lvm) return `<div class="note"><b>Sin estadísticas en vivo de este partido.</b> No se midió minuto a minuto. Las estadísticas en vivo se ven en un partido medido: momento «Mié 2 dic · 13:12», Real Sociedad–Real Madrid.</div>`;
    if (!fin(g) && !lvm) return `<div class="note"><b>Las estadísticas se activan al empezar el partido.</b> En vivo se actualizan más o menos cada minuto.</div>`;
    if (!lvm && (!d || !d.s)) return `<div class="note"><b>Sin estadísticas.</b> No están disponibles para este partido.</div>` + leaders(g);
    const v = k => [sv(g, 0, k), sv(g, 1, k)], row = (l, k, o) => cmp(l, ...v(k), o), pp = side => { const t = sv(g, side, 'Total passes'), a = sv(g, side, 'Passes accurate'); return t ? Math.round(100 * a / t) : null; };
    const grp = (t, rows) => rows.join('') ? `<div class="blk"><h3>${t}</h3><div class="cmp">${rows.join('')}</div></div>` : '';
    const po = sv(g, 0, 'Ball Possession');
    return `<div class="blk"><h3>Posesión y remates${lvm ? '<span class="fblv">En vivo</span>' : ''}</h3>${sidesH(g)}${po != null ? `<div class="prob fbpo"><div class="nums"><div>${Math.round(po)}%</div><small>Posesión</small><div>${100 - Math.round(po)}%</div></div><div class="trk"><i style="flex:${po};background:var(--home)"></i><i style="flex:${100 - po};background:var(--away)"></i></div></div>` : ''}${shots(g)}</div>
      ${grp('Ataque', [row('Goles esperados', 'expected_goals', {fmt:f1}), row('Remates', 'Total Shots'), row('Remates al arco', 'Shots on Goal'), row('Dentro del área', 'Shots insidebox'), row('Fuera del área', 'Shots outsidebox'), row('Tiros de esquina', 'Corner Kicks'), row('Fueras de juego', 'Offsides', {low:1})])}
      ${grp('Pases', [row('Pases', 'Total passes'), row('Pases precisos', 'Passes accurate'), cmp('Precisión', pp(0), pp(1), {max:100, fmt:x => x + '%'})])}
      ${grp('Defensa y disciplina', [row('Atajadas', 'Goalkeeper Saves'), row('Faltas', 'Fouls', {low:1}), row('Amarillas', 'Yellow Cards', {low:1}), row('Rojas', 'Red Cards', {low:1})])}${lvm ? `<div class="cap" style="padding:0 4px">Se actualizan más o menos cada minuto. Las cifras por jugador llegan al terminar.</div>` : leaders(g)}`;
  }

  /* ── Tabla ── */
  /* ── Zonas de la tabla: a qué clasifica cada lugar. Salen de la descripción que trae cada renglón, leída igual que la app
     (src/screens/match/tabla/zones.ts; reglas del dueño, 5-dic-2026): «Championship» no es «Champions»; en segundas divisiones
     el ascenso directo va en verde y su liguilla en azul; el repechaje por no descender, en rojo claro; las ligas que se parten
     en grupos van sin color; el torneo continental lleva su nombre tal cual, y no se marca lo que el dato no marca. ── */
  const ZN = {1:['var(--emerald)', 'Clasifica'], 2:['var(--accent)', 'Segunda plaza'], 3:['#f59e0b', 'Tercera plaza'], r:['var(--live)', 'Descenso'], rp:['color-mix(in srgb, var(--live) 55%, transparent)', 'Repechaje por no descender']};
  const CONTI = [[/afc champions league 2/i, 'AFC Champions League 2', 2], [/afc champions league/i, 'AFC Champions League', 1], [/caf champions league/i, 'CAF Champions League', 1], [/concacaf champions/i, 'Concacaf Champions Cup', 1], [/gulf club champions league/i, 'Gulf Club Champions League', 3],
    [/champions league/i, 'Champions League', 1], [/europa league/i, 'Europa League', 2], [/conference league/i, 'Conference League', 3], [/libertadores|\blibc\b/i, 'Copa Libertadores', 1], [/sudamericana/i, 'Copa Sudamericana', 2], [/confederation cup/i, 'CAF Confederation Cup', 2]];
  const conti = s => CONTI.find(c => c[0].test(s)) || null, PLAYOFF = /play.?offs?|quadrangular|cuadrangular/i;
  const directPromo = d => { const m = /^promotion(?: - ([^()]+))?$/i.exec(d.trim()); return !!m && !conti(m[1] || ''); };
  function zoneCtx(rows) { const count = {}; let second = false; for (const r of rows) { const d = (r[11] || '').trim(); if (!d) continue; count[d] = (count[d] || 0) + 1; if (directPromo(d)) second = true; } return {second, count}; }
  function zoneInfo(desc, ctx) {          // → [zona, nombre] o null
    const d = (desc || '').trim(); if (!d) return null; const low = d.toLowerCase();
    if (/(championship|relegation|conference league|qualifying) (group|round)/.test(low)) return null;          // la liga se parte en grupos: no es una zona
    if (low.includes('relegation')) return PLAYOFF.test(low) || /\(relegation\)/.test(low) ? ['rp', 'Repechaje por no descender'] : ['r', 'Descenso'];
    const m = /^promotion(?: - ([^(]+?))?\s*(?:\((.*)\))?$/i.exec(d), how = ((m && m[2]) || '').trim();
    if (ctx.second && low.startsWith('promotion') && !conti(d)) return PLAYOFF.test(low) || /semi|quarter|final/.test(low) ? [2, 'Liguilla de ascenso'] : [1, 'Ascenso'];
    if (m && PLAYOFF.test(how) && !conti(how)) return /1\/16/.test(how) ? [2, 'Repechaje'] : [1, 'Fase final'];          // la liguilla por el título de la propia liga o torneo
    const c = conti(d); if (c) return [c[2], c[1]];
    if (/play.?in|reclasif/.test(low)) return [2, 'Repechaje'];
    if (/knockout|quarter|semi|1\/8|final/.test(low)) return [1, 'Fase final'];
    if (PLAYOFF.test(low) || /qualif/.test(low)) return (ctx.count[d] || 0) >= 3 ? [1, 'Fase final'] : [3, 'Fase previa'];
    return null;
  }
  function standRows(k, rows, hi, mini) {          // mini: sin ganados, empatados y perdidos, para que quepan los nombres
    const zc = zoneCtx(rows), zo = r => { const z = zoneInfo(r[11], zc); return z ? ZN[z[0]][0] : ''; };
    return `<div class="st-t fbst ${rows.some(r => r[14] != null) ? 'lvt' : ''}"><table><colgroup><col class="c1"><col class="c2"><col class="cn">${mini ? '' : '<col class="cn"><col class="cn"><col class="cn">'}<col class="cl"><col class="cl"></colgroup><tr><th>#</th><th>Equipo</th><th>J</th>${mini ? '' : '<th>G</th><th>E</th><th>P</th>'}<th>DG</th><th>Pts</th></tr>${rows.map(r => { const dg = r[7] - r[8];
      const mv = r[15] != null && r[14] != null ? r[15] - r[0] : 0;
      return `<tr data-fb="tm:${r[1]}" class="${hi.includes(r[1]) ? 'me' : ''} ${r[14] != null ? 'lv' : ''}"><td style="${zo(r) ? `box-shadow:inset 3px 0 ${zo(r)}` : ''}">${r[0]}${mv ? `<u class="${mv > 0 ? 'fbmu' : 'fbmd'}">${mv > 0 ? '▲' : '▼'}${Math.abs(mv)}</u>` : ''}</td><td class="tn"><span>${lg(r[1])}<i>${esc(sn(r[1]))}</i></span></td><td>${r[3]}</td>${mini ? '' : `<td>${r[4]}</td><td>${r[5]}</td><td>${r[6]}</td>`}<td class="${dg >= 0 ? 'up' : 'dn'}">${dg > 0 ? '+' : ''}${dg}</td><td class="pts">${r[14] != null ? `<u class="fbtp">+${r[14]}</u>` : ''}${r[2]}</td></tr>`; }).join('')}</table></div>`;
  }
  const LVNOTE = `<div class="fblt"><span class="fblv">En vivo</span>La tabla ya cuenta los partidos en juego con su marcador de ahora: 3 puntos al que va ganando, 1 a cada uno si empatan. Cambia con cada gol y queda firme al terminar.</div>`;
  /* En la pestaña En vivo: cómo quedan los dos equipos en la tabla con el marcador de ahora, con sus vecinos. */
  function liveTable(g) {
    const t = table(g.lg); if (!t) return ''; const gp = t.find(x => x.live && x.r.some(r => r[16] === g.id)); if (!gp) return '';
    const H = gp.r.find(r => r[1] === g.h), A2 = gp.r.find(r => r[1] === g.a), keep = new Set(); for (const r of [H, A2]) for (const d of [-1, 0, 1]) keep.add(r[0] + d);
    const rows = gp.r.filter(r => keep.has(r[0])), [a, b] = score(g), say = r => { const mv = r[15] - r[0]; return `${esc(sn(r[1]))} ${mv > 0 ? `sube al ${r[0]}.º` : mv < 0 ? `baja al ${r[0]}.º` : `sigue ${r[0]}.º`}`; };
    return `<div class="blk"><h3>Tabla en vivo<span class="fblv">En vivo</span></h3>${standRows(g.lg, rows, [g.h, g.a], true)}
      <div class="story sm">${a === b ? `Con el empate, cada uno suma 1: ${say(H)} y ${say(A2)}.` : `Con este marcador, <em>${esc(sn(a > b ? g.h : g.a))}</em> suma 3 y ${say(a > b ? H : A2).replace(esc(sn(a > b ? g.h : g.a)) + ' ', '')}; ${say(a > b ? A2 : H)}.`}</div>
      <div class="cap">Se mueve con cada gol y queda firme cuando termina el partido.</div><button class="more" data-set="tab=tabla" style="display:block;width:100%;text-align:center;margin-top:10px;padding-bottom:0">Tabla completa ›</button></div>`;
  }
  /* Partido de eliminatoria: en vez de la tabla va el cuadro de la competencia (el mismo del perfil de liga), con su llave resaltada.
     Si la liga también tiene tabla o grupos, un selector deja cambiar entre los dos. */
  function paneKO(g, c) {
    const k = String(g.lg), br = FBP.bracket(k, g), tb = table(g.lg); if (!br) return paneTabla(g.lg, [g.h, g.a]); if (!tb) return br;
    const v = c.tv === 'tabla' ? 'tabla' : 'cuadro';
    return `<div class="tseg" style="margin-bottom:12px">${[['cuadro', k === '262' ? 'Liguilla' : 'Cuadro'], ['tabla', LGA(k).cup ? 'Grupos' : 'Clasificación']].map(([x, l]) => `<button data-set="tv=${x}" aria-pressed="${v === x}">${l}</button>`).join('')}</div>${v === 'tabla' ? paneTabla(g.lg, [g.h, g.a]) : br}`;
  }
  function paneTabla(k, hi) {
    const t = table(k); if (!t) return (LGA(k).cup && FBP.bracket(String(k))) || `<div class="note"><b>${LGA(k).cup ? 'Es eliminatoria: no hay tabla.' : 'Sin tabla.'}</b> ${LGA(k).cup ? 'El cuadro aparece cuando se sortea la fase final.' : 'No está disponible para esta liga.'}</div>`;
    const zs = []; for (const gp of t) { const zc = zoneCtx(gp.r); for (const r of gp.r) { const z = zoneInfo(r[11], zc); if (z && !zs.some(x => x[0] === z[0] && x[1] === z[1])) zs.push(z); } }
    return (t.some(gp => gp.live) ? LVNOTE : '') + t.map(gp => (t.length > 1 ? `<div class="subh">${esc((gp.n || '').replace(/^.*?: ?/, '').replace('Eastern Conference', 'Conferencia Este').replace('Western Conference', 'Conferencia Oeste').replace('Group', 'Grupo'))}</div>` : '') + standRows(k, gp.r, hi)).join('')
      + (zs.length ? `<div class="lg">${zs.map(z => `<span><i style="background:${ZN[z[0]][0]}"></i>${z[1]}</span>`).join('')}</div>` : '') + `<div class="cap">J: jugados · G-E-P: ganados, empatados y perdidos · DG: diferencia de goles.</div>`;
  }

  /* ── Historial ── */
  const h2list = g => F.H[g.id] || (P(g) ? P(g).h2h : null);
  const h2row = (x, g) => { const p = lp(new Date(x[0] * 1000).toISOString()), w = x[3] > x[4] ? 0 : x[4] > x[3] ? 1 : -1; return `<div class="h2 ${x[6] === g.id ? 'cur' : ''}"><div class="dd">${p.d} ${MES[p.m]} ${p.y}<br>${esc(x[5])}</div><div class="mm"><div class="ln ${w === 0 ? 'w' : ''}">${lg(x[1])}${esc(T(x[1]).n)}<b>${x[3]}</b></div><div class="ln ${w === 1 ? 'w' : ''}">${lg(x[2])}${esc(T(x[2]).n)}<b>${x[4]}</b></div></div></div>`; };
  function h2sum(g, l) {
    let a = 0, b = 0, e = 0; for (const x of l) { const w = x[3] > x[4] ? x[1] : x[4] > x[3] ? x[2] : 0; if (!w) e++; else if (w === g.h) a++; else b++; }
    return `<div class="fbh2"><div class="n"><b>${a}</b><small>${esc(T(g.h).a)}</small></div><div class="n"><b>${e}</b><small>Empates</small></div><div class="n"><b>${b}</b><small>${esc(T(g.a).a)}</small></div></div><div class="prob"><div class="trk"><i style="flex:${a || .15};background:var(--home)"></i><i style="flex:${e || .15};background:var(--border)"></i><i style="flex:${b || .15};background:var(--away)"></i></div></div>`;
  }
  function paneH2H(g) {
    const l = (h2list(g) || []).filter(x => x[0] <= now() && x[6] !== g.id), form = t => { const r = rowOf(g.lg, t); return r && r[9] ? `<div class="pc"><div class="pch up"><b>${lg(t)} Últimos 5 de ${esc(T(t).n)}</b><span>${place(g.lg, t)}</span></div><div class="fbfm">${dots(r[9])}<small>${[...r[9]].slice(-5).reduce((s, x) => s + (x === 'W' ? 3 : x === 'D' ? 1 : 0), 0)} puntos de 15</small></div></div>` : ''; };
    return (l.length ? `<div class="blk"><h3>Entre ellos · últimos ${l.length}</h3>${sidesH(g)}${h2sum(g, l)}</div><div class="blk"><h3>Partidos anteriores</h3>${l.map(x => h2row(x, g)).join('')}</div>` : `<div class="note"><b>Sin historial entre ellos en el prototipo.</b> En la app se muestra siempre; aquí se descargó solo para algunos partidos.</div>`) + form(g.h) + form(g.a);
  }

  /* ── Previa ── */
  function predictions(g) {          // mismo carrusel que en la app; solo porcentajes, de ejemplo
    const o = (P(g) || {}).o, v = k => S.votes[`fb${g.id}:${k}`], seed = n => ((g.id * 7 + n * 13) % 13) - 6, cl = (x, lo, hi) => Math.max(lo, Math.min(hi, Math.round(x)));
    const p = o && o.p ? o.p : [40, 27, 33], p1 = cl(p[0] + seed(1), 6, 86), p2 = cl(p[2] - seed(1), 6, 90 - p1), px = 100 - p1 - p2, bt = cl((o && o.bt || 52) + seed(2), 20, 82), ov = cl((o && o.o25 || 52) + seed(3), 18, 85);
    const cards = [{q:'w', t:'¿Quién crees que ganará?', o:[['1', T(g.h).a, T(g.h).n, p1], ['x', 'X', 'Empate', px], ['2', T(g.a).a, T(g.a).n, p2]]}, {q:'b', t:'¿Ambos equipos anotarán?', o:[['s', 'Sí', 'los dos anotan', bt], ['n', 'No', 'alguno se queda en cero', 100 - bt]]},
      {q:'o', t:'¿Habrá más de 2.5 goles?', o:[['o', 'Más', '3 goles o más', ov], ['u', 'Menos', '2 goles o menos', 100 - ov]]}], done = cards.filter(c => v(c.q)).length;
    return `<div class="prh"><i></i><b>Predicciones</b><span>· ${esc(LGA(g.lg).n)}</span><span class="sp1"></span><em>${done}/${cards.length}</em></div><div class="prc">${cards.map(c => `<div class="prd"><h4>${c.t}</h4><div class="pro">${c.o.map(([k, big, sub, pc]) =>
      `<button class="po ${v(c.q) === k ? 'sel' : ''} ${v(c.q) ? 'done' : ''}" data-vote="fb${g.id}:${c.q}:${k}"><b>${esc(big)}</b><span>${esc(sub)}</span>${v(c.q) ? `<em>${pc}%</em>` : ''}</button>`).join('')}</div></div>`).join('')}</div>`;
  }
  function market(g) {               // lectura de los momios: nunca se nombra una casa
    const o = (P(g) || {}).o; if (!o || !o.p) return `<div class="note"><b>Hacia dónde se inclina:</b> aquí va la lectura de los momios del mercado cuando estén disponibles.</div>`;
    const [a, x, b] = o.p.map(Math.round), avg = lgAvg(g.lg), sc = (o.sc || [])[0], fav = a >= b ? T(g.h) : T(g.a);
    return `<div class="blk"><h3>Hacia dónde se inclina</h3><div class="fb3"><div><b>${a}%</b><small>${esc(T(g.h).n)}</small></div><div><b>${x}%</b><small>Empate</small></div><div><b>${b}%</b><small>${esc(T(g.a).n)}</small></div></div>
      <div class="prob"><div class="trk"><i style="flex:${a};background:var(--home)"></i><i style="flex:${x};background:var(--border)"></i><i style="flex:${b};background:var(--away)"></i></div></div>
      <div class="kvs">${o.tot ? kv('Goles esperados', `${f1(o.tot)}${avg ? `<small>la liga promedia ${f1(avg)}</small>` : ''}`) : ''}${sc ? kv('Marcador que sugiere', `${esc(T(g.h).a)} ${sc.replace(':', ' – ')} ${esc(T(g.a).a)}`) : ''}${o.bt != null ? kv('Anotan los dos', Math.round(o.bt) + '%') : ''}${o.o25 != null ? kv('Tres goles o más', Math.round(o.o25) + '%') : ''}${o.fh ? kv('Al descanso', o.fh[1] >= Math.max(o.fh[0], o.fh[2]) ? `Empate ${Math.round(o.fh[1])}%` : `${esc((o.fh[0] > o.fh[2] ? T(g.h) : T(g.a)).n)} ${Math.round(Math.max(o.fh[0], o.fh[2]))}%`) : ''}</div>
      <div class="story sm">${Math.max(a, b) >= 60 ? `<em>${esc(fav.n)}</em> es claro favorito.` : Math.max(a, b) >= 45 ? `<em>${esc(fav.n)}</em> llega con ventaja, sin ser definitiva.` : 'Partido abierto: ninguno es favorito claro.'}${o.tot ? (avg && o.tot > avg + .35 ? ' Se esperan más goles de lo normal.' : avg && o.tot < avg - .35 ? ' Se esperan pocos goles.' : '') : ''}</div>
      <div class="cap">Lectura de los momios del mercado, sin nombres de casas. Los porcentajes son la probabilidad que el mercado le da a cada cosa.</div></div>`;
  }
  function how(g) {
    const p = P(g); if (!p) return ''; const h = p.h, a = p.a, row = (l, x, y) => `<div class="vs"><b>${x}</b><span>${l}</span><b>${y}</b></div>`, r3 = x => x.join('-'), pg = v => v == null ? '—' : f1(v);
    return `<div class="blk"><h3>Cómo llegan</h3><div class="sides"><span>${lg(g.h)}${esc(T(g.h).n)}</span><span>${esc(T(g.a).n)}${lg(g.a)}</span></div>
      ${rowOf(g.lg, g.h) && rowOf(g.lg, g.a) ? row('Lugar', place(g.lg, g.h), place(g.lg, g.a)) : ''}${row('Ganados-empatados-perdidos', `${h.w}-${h.d}-${h.l}`, `${a.w}-${a.d}-${a.l}`)}${row('Últimos 5', dots(h.f), dots(a.f))}${row('En casa / De visitante', r3(h.hm), r3(a.aw))}
      ${row('Goles por partido', pg(h.gf), pg(a.gf))}${row('Goles recibidos por partido', pg(h.gc), pg(a.gc))}${row('Partidos sin recibir gol', h.cs, a.cs)}${row('Partidos sin anotar', h.fs, a.fs)}<div class="cap">Todo en ${esc(LGA(g.lg).n)}, esta temporada.</div></div>`;
  }
  const gfOn = g => S.fo.has('fbg' + g.id);
  function panePrevia(g) {
    const l = (h2list(g) || []).filter(x => x[0] <= now());
    return `${predictions(g)}${market(g)}${how(g)}${FBP.duo(g)}${absences(g)}${l.length ? `<div class="blk"><h3>Últimos enfrentamientos</h3>${l.slice(0, 3).map(x => h2row(x, g)).join('')}<button class="more" data-set="tab=h2h" style="display:block;width:100%;text-align:center;margin-top:8px;padding-bottom:0">Ver historial ›</button></div>` : ''}${info(g)}
      <button class="cta ${gfOn(g) ? 'on' : ''}" data-fb="gf:${g.id}">${gfOn(g) ? '✓ Sigues este partido' : '🔔 Seguir solo este partido'}</button>`;
  }

  /* ── Pantalla del partido ── */
  function scorers(g) {          // goleadores bajo el marcador, como hoy en la app
    const col = side => { const m = {}; for (const e of evs(g)) if (isGoal(e) && sideOf(e) === side) { const k = (e[4] || 'Gol') + (e[3] === 'og' ? '|og' : ''); (m[k] = m[k] || []).push(mm(e) + (e[3] === 'p' ? ' (p)' : '')); }
      return Object.entries(m).map(([k, v]) => `<span>${esc(k.split('|')[0].replace(/^[A-ZÁÉÍÓÚ]\. /, ''))} ${v.join(', ')}${k.endsWith('|og') ? ' (pp)' : ''}</span>`).join(''); };
    const a = col(0), b = col(1); return a || b ? `<div class="fbgs"><div>${a}</div><i>⚽</i><div>${b}</div></div>` : '';
  }
  function game(c) {
    const g = byId(c.id), st = stt(g), f = st === 'final', lv = st === 'live', pre = !f && !lv, L = LGA(g.lg);
    const tabs = pre ? [['resumen', 'Previa'], ['alin', 'Alineaciones'], ['tabla', 'Tabla'], ['h2h', 'Historial']] : [['resumen', lv ? 'En vivo' : 'Resumen'], ['alin', 'Alineaciones'], ['stats', 'Estadísticas'], ['tabla', 'Tabla'], ['h2h', 'Historial']];
    if (!tabs.some(t => t[0] === c.tab)) c.tab = 'resumen';
    const i = iso(g), p = lp(i), est = S.estm[g.id], fol = (k, cls) => `<button class="fol ${cls} ${S.fo.has('fb' + k) ? 'on' : ''}" data-fb="fol:${k}" aria-label="Seguir a ${esc(T(k).n)}">${S.fo.has('fb' + k) ? '✓' : '+'}</button>`;
    const pane = {resumen:() => pre ? panePrevia(g) : paneResumen(g, c), alin:() => paneAlin(g, c), stats:() => paneStats(g), tabla:() => FBP.isKO(g) ? paneKO(g, c) : paneTabla(g.lg, [g.h, g.a]), h2h:() => paneH2H(g)}[c.tab]();
    const ttl = `<button class="ttl" data-go="fbl:${g.lg}">${lgi(g.lg)}<span>${esc(L.n)} · ${esc(g.rd)}</span></button>`;
    const gt = `<div class="gtabs" role="tablist">${tabs.map(([k, l]) => `<button class="gt" role="tab" data-set="tab=${k}" aria-selected="${c.tab === k}">${l}</button>`).join('')}</div><div class="pane">${pane}</div>`;
    const btns = `<button class="ib sm ${gfOn(g) ? 'on' : ''}" data-fb="gf:${g.id}" aria-label="Seguir este partido">${bellIc}</button><button class="ib sm ${est ? 'on' : ''}" data-sheet="fbs:est-${g.id}" aria-label="Modo Estadio">🏟️</button><button class="ib sm" data-toast="Se comparte el partido, como hoy en la app.">${shareIc}</button>`;
    const estp = est ? `<div class="estp">Modo Estadio · avisos ${est} min después</div>` : '', lugar = k => place(g.lg, k).split(' · ')[0];
    if (pre) { const today = dk(g) === todayK(), side = (k, l) => `<button class="side" data-fb="tm:${k}">${lg(k)}<b>${esc(T(k).n)}</b><small>${l}${lugar(k) ? ' · ' + lugar(k) : ''}</small></button>`;
      return `<div class="view" style="${pair(g)}"><div class="top">${backBtn}<div class="tt">${ttl}<div class="mini">${lg(g.h)}<span class="ms"><b>${hm(i)}</b><small>${today ? 'Hoy' : `${DOWL[p.w]} ${p.d} ${MES[p.m]}`}</small></span>${lg(g.a)}</div></div>${btns}</div>
        <div class="scroll">${laRow('fb' + g.id, S.fo.has('fb' + g.h) || S.fo.has('fb' + g.a), 0, estp, `<div class="whenp"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>${hm(i)} · ${DOWL[p.w]} ${p.d} ${MES[p.m]}</div>`)}
          <div class="hero pre nfh">${fol(g.h, '')}${side(g.h, 'Local')}<div class="mid"><div class="vsx">VS</div>${g.ts - now() > 2 * 86400 ? `<div class="cd">en ${Math.ceil((g.ts - now()) / 86400)} días</div>` : `<div class="cd" data-cd="${g.ts * 1000}">${cdText(g.ts * 1000 - nowMs())}</div>`}</div>${side(g.a, 'Visitante')}${fol(g.a, '')}</div>${gt}</div></div>`; }
    const [hs, as] = score(g), w = f ? won(g) : -1, ck = lv ? clock(g) : null, fx = lv ? gol(g, hs, as) : null;
    const sidew = (k, l) => `<div class="sidew"><button class="side" data-fb="tm:${k}">${lg(k)}<b>${esc(T(k).n)}</b><small>${l}${lugar(k) ? ' · ' + lugar(k) : ''}</small></button>${fol(k, 'bdg')}</div>`;
    const stl = f ? `Final${g.pen ? (penN(g) ? ` · penales ${g.pen[0]}–${g.pen[1]}` : ' · penales') : g.st0 === 2 ? ' · tras prórroga' : ''} · ${p.d} ${MES[p.m]}` : `EN VIVO · ${ck[1]}`;
    return `<div class="view" style="${pair(g)}"><div class="top">${backBtn}<div class="tt">${ttl}<div class="mini">${lg(g.h)}<span class="ms"><b>${hs} – ${as}</b><small class="${lv ? 'lv' : ''}">${f ? 'Final' : ck[1]}</small></span>${lg(g.a)}</div></div>${lv ? btns : `<button class="ib sm" data-toast="Se comparte el resultado, como hoy en la app.">${shareIc}</button>`}</div>
      <div class="scroll">${lv ? laRow('fb' + g.id, S.fo.has('fb' + g.h) || S.fo.has('fb' + g.a), 1, estp) : estp}<div class="hero">${sidew(g.h, 'Local')}<div class="mid"><div class="big">${fx ? golNum(g, fx, 0, hs, 1) : `<span class="${w === 1 ? 'lo' : ''}">${hs}</span>`}<span class="d">–</span>${fx ? golNum(g, fx, 1, as, 1) : `<span class="${w === 0 ? 'lo' : ''}">${as}</span>`}</div><div class="st ${lv ? 'lv' : ''}">${stl}</div></div>${sidew(g.a, 'Visitante')}</div>${scorers(g)}${gt}</div></div>`;
  }

  /* ── Liga: por ahora la tabla y los partidos de estos días (el perfil completo es el siguiente paso) ── */
  const league = c => FBP.league(c);
  function leagueOld(c) {
    const k = c.lg, L = LGA(k), gs = ALL.filter(g => g.lg === +k), near = gs.filter(g => Math.abs(g.ts - now()) < 4 * 86400), by = {}; for (const g of near) (by[dk(g)] = by[dk(g)] || []).push(g);
    const tabs = L.cup ? [['partidos', 'Partidos']] : [['tabla', 'Clasificación'], ['partidos', 'Partidos']]; if (!tabs.some(t => t[0] === c.tab)) c.tab = tabs[0][0];
    const pane = c.tab === 'tabla' ? paneTabla(k, []) : Object.keys(by).sort((a, b) => keyTs(a) - keyTs(b)).map(d => `<div class="subh">${dShort(d)}</div><div class="sec" style="margin:0">${by[d].map(g => card(g, `<div class="mc-meta">${esc(g.rd)}</div>`)).join('')}</div>`).join('') || `<div class="note">Sin partidos estos días.</div>`;
    return `<div class="view"><div class="top">${backBtn}<div class="tt"><span class="ttl">${lgi(k)}<span>${esc(L.n)}</span></span></div><span class="ib"></span></div><div class="scroll"><div class="phero"><div class="pav">${lgi(k)}</div><h2>${esc(L.n)}</h2><div class="psub">${L.fl} ${esc(L.c)} · Temporada 2026${L.cup ? '' : '/27'}</div>
        <button class="follow ${S.fo.has('lg' + k) ? 'on' : ''}" data-fb="fo:lg${k}">${S.fo.has('lg' + k) ? '✓ Siguiendo' : '＋ Seguir liga'}</button></div>${ptabs(tabs, c)}<div class="pane">${pane}<div class="note"><b>Perfil de liga en construcción.</b> Goleadores, asistentes, equipos y el cuadro de las copas llegan en el siguiente paso de fútbol.</div></div></div></div>`;
  }

  /* ── Hojas: ficha del jugador en el partido y Modo Estadio ── */
  const estBlock = g => { const i = iso(g), today = dk(g) === todayK();
    return `<div class="estm"><div class="estt">${lg(g.h)}<b>${esc(T(g.h).n)} – ${esc(T(g.a).n)}</b>${lg(g.a)}</div><small>${esc(LGA(g.lg).n)} · ${today ? 'hoy' : dShort(dk(g))} ${hm(i)}</small>
      <div class="estw">${[[3, 'Cable o antena', '3 minutos'], [5, 'Streaming', '5 minutos']].map(([m, l, d]) => `<button class="esto" data-estm="${g.id}:${m}" aria-pressed="${S.estm[g.id] === m}"><b>${l}</b><span>${d}</span></button>`).join('')}</div></div>`; };
  function sheet(a) {
    if (a.startsWith('ss-')) return FBH.sheet(a.slice(3));          // selector de temporada
    if (a.startsWith('est-')) return {title:'🏟️ Modo Estadio', body:estBlock(byId(+a.slice(4))) + `<div class="cap">Retrasa los avisos de este partido para que no te cuenten un gol antes de verlo. Se apaga solo al terminar.</div>`};
    if (a.startsWith('sh-')) { const g = byId(+a.slice(3)), A = alinOf(g), L = LGA(g.lg), sc = fin(g) || live(g) ? score(g) : null, bar = `<div class="fbsbar"><b>ANALISTAS</b><span>analistasapp.com</span></div>`;
      if (!A.lus) return {title:'Compartir alineación', body:'<div class="note">Aún no hay alineación para compartir.</div>'};
      return {title:'Compartir alineación', body:`<div class="fbshp"><div class="in"><div class="fbshh">${lgi(g.lg)}<span>${esc(L.n)} · ${dShort(dk(g))}</span>${A.k === 'prob' ? '<span class="fbprob">Probable</span>' : ''}</div>${A.noGrid ? `<div class="note">Sin formación confirmada: se comparte la lista de titulares.</div>` : xiCard(g, A.lus, A.opt)}${bar}</div></div>
        <div class="fbshb"><button class="cta" data-toast="Imagen guardada en tus fotos.">${dlIc} Guardar en Fotos</button><button class="cta ghost" data-toast="Se abre la hoja de compartir del teléfono con la imagen.">${shareIc} Compartir</button></div>
        <div class="cap">La imagen va sin publicidad.</div>`}; }
    if (a.startsWith('co-')) { const [, gid, sd] = a.split('-'), g = byId(+gid), l = D(g).l[+sd], tid = +sd ? g.a : g.h, c = (F.CO && F.CO[l.ci]) || null, t = (v, lb) => `<div class="tile"><b>${v}</b><span>${lb}</span></div>`;
      const desde = c && c.car && c.car[0] && !c.car[0][2] ? c.car[0][1] : null;
      return {title:'Entrenador', body:`<div class="fbps">${coPic(l.ci, 56)}<span class="tx"><b>${esc(l.co || 'Sin dato')}</b><small>${lg(tid)}${esc(T(tid).n)}</small></span></div>
        ${c && c.age ? `<div class="tiles c3">${t(c.age, 'años')}${t(esc(c.nat || '—'), 'país')}${t(desde || '—', 'llegó al equipo')}</div>
        ${c.car && c.car.length ? `<div class="kvs fbcar"><div class="l">Trayectoria</div>${c.car.map(([n, s0, e0]) => kv(esc(n), `${s0 || '?'} – ${e0 || 'hoy'}`)).join('')}</div>` : ''}
        <div class="cap">${c.bp ? `Nació en ${esc(c.bp)}. ` : ''}El perfil completo del entrenador puede llegar con los perfiles de fútbol.</div>`
        : `<div class="note"><b>Sin su ficha en el prototipo.</b> En la app la tendrán todos (edad, país y trayectoria); aquí se cargó solo la de los entrenadores de LaLiga.</div>`}`}; }
    if (a.startsWith('pl-')) { const [, gid, pid] = a.split('-'), g = byId(+gid), d = D(g), r = d.p.find(x => x[0] === +pid), q = d.l.flatMap((l, s) => [...l.xi, ...l.bn].map(x => [x, s])).find(([x]) => x[0] === +pid);
      const side = q ? q[1] : r ? r[2] : 0, tid = side ? g.a : g.h, name = q ? q[0][1] : r[1], num = q ? q[0][2] : null, pos = posOf(g, +pid);
      if (!r || !fin(g)) return {title:'Jugador', body:`<div class="fbps"><span class="fbav" style="--tc:${T(tid).c[0]}">${num != null ? num : esc(ini(name))}</span><span class="tx"><b>${esc(name)}</b><small>${lg(tid)}${esc(T(tid).n)}${pos ? ' · ' + pos : ''}</small></span></div><div class="note">${fin(g) ? 'No jugó en este partido.' : 'Sus cifras del partido aparecen cuando se juega.'}</div><div class="cap">El perfil completo del jugador llega en el siguiente paso de fútbol.</div>`};
      const p = pobj(r), gk = pos === 'Portero', t = (v, l) => `<div class="tile"><b>${v}</b><span>${l}</span></div>`;
      return {title:'En este partido', body:`<div class="fbps"><span class="fbav" style="--tc:${T(tid).c[0]}">${num != null ? num : esc(ini(name))}</span><span class="tx"><b>${esc(name)}</b><small>${lg(tid)}${esc(T(tid).n)}${pos ? ' · ' + pos : ''}</small></span>${rtChip(p.rt)}</div>
        <div class="tiles c4">${t(p.m + "'", 'minutos')}${gk ? t(p.sv, 'atajadas') : t(p.g, 'goles')}${gk ? t(p.pa, 'pases') : t(p.as, 'asistencias')}${gk ? t(p.dw, 'duelos gan.') : t(p.sh, 'remates')}</div>
        <div class="kvs">${gk ? '' : kv('Remates al arco', p.so)}${kv('Pases', `${p.pa}<small>${p.kp} clave</small>`)}${kv('Duelos ganados', `${p.dw}<small>de ${p.dt}</small>`)}${kv('Entradas e intercepciones', p.tk + p.in)}${kv('Regates', p.dr)}${kv('Faltas recibidas', p.fd)}</div>
        ${F.PL && F.PL[pid] ? `<button class="cta ghost" data-go="fbp:${pid}" style="margin-top:10px">Ver su perfil ›</button>` : `<div class="cap">Lo que hizo en este partido, con su calificación de 1 a 10.</div>`}`}; }
    return {title:'', body:''};
  }
  function click(v) {
    const i = v.indexOf(':'), k = v.slice(0, i), a = v.slice(i + 1);
    if (k === 'day') { S.fbd = a; S.fbf = 'all'; S.sheet = null; S.nav = []; render(); const sc = $('.scroll'); if (sc) sc.scrollTop = 0; return; }
    if (k === 'f') { S.fbf = a; return render(); }
    if (k === 'more') { S.fbx.add(a); return render(true); }
    if (k === 'ss') return FBH.pick(a);
    if (k === 'tm') { if (!F.T[a]) return toast('Este equipo no tiene perfil en el prototipo: no juega ninguna de las ligas de esta temporada.'); S.sheet = null; S.nav.push({k:'fbt', id:+a, tab:'resumen'}); return render(); }
    if (k === 'fol') { const key = 'fb' + a, onF = !S.fo.has(key); S.fo[onF ? 'add' : 'delete'](key); return render(true); }          // sin aviso: el botón ya muestra el cambio
    if (k === 'fo') { S.fo[S.fo.has(a) ? 'delete' : 'add'](a); return render(true); }
    if (k === 'ej') { const j = a.lastIndexOf(':'); S.fqe = [a.slice(0, j), +a.slice(j + 1)]; return render(true); }          // jornada tocada en «Su camino en la tabla»
    if (k === 'gf') { const g = byId(+a), onF = !gfOn(g); S.fo[onF ? 'add' : 'delete']('fbg' + g.id); return toast(onF ? 'Sigues solo este partido: inicio, goles y final. Aparecerá en Favoritos hasta que termine.' : 'Dejaste de seguir este partido.'); }
  }
  let tick = 0;
  function init() {                  // encabezado compacto al desplazar
    if (!tick) tick = setInterval(() => { if (window.__t || document.hidden || !F || S.sheet || S.menu || S.toast) return; const c = cur();          // en vivo, la pantalla se vuelve a dibujar sola
      if ((c && c.k === 'fbg' && live(byId(c.id))) || (!c && S.tab === 'main' && S.sport === 'fb' && ALL.some(live))) render(true); }, 5000);
    const ph = $('#phone'), sc = $('.scroll', ph), top = $('.top', ph), c = cur();
    if (c && c.k === 'fbg' && sc && top) { const f = () => top.classList.toggle('compact', sc.scrollTop > 118); sc.addEventListener('scroll', f, {passive:true}); f(); }
  }

  /* ── Lo común: Favoritos y menú de deportes ── */
  const teamFol = g => S.fo.has('fb' + g.h) || S.fo.has('fb' + g.a);
  const fav = () => F ? ALL.filter(g => (gfOn(g) || teamFol(g)) && open(g)).map(g => ({sp:'fb', t:g.ts * 1000, st:stt(g), g})) : [];
  const favCard = x => card(x.g, `<div class="mc-meta">${lgi(x.g.lg)}${esc(LGA(x.g.lg).n)} · ${esc(x.g.rd)}${S.estm[x.g.id] ? `<span class="estc">🏟️ ${S.estm[x.g.id]} min</span>` : ''}</div>`);
  const menu = () => { if (!F) return ''; const l = on(todayK()); return l.some(live) ? '● En vivo' : l.length ? pl(l.length, 'partido hoy', 'partidos hoy') : 'Sin partidos hoy'; };
  return {load, ready:() => !!F, home, game, league, sheet, click, init, menu, fav, favCard, favRow:menu,
    nav:(k, i) => k === 'fbg' ? {k, id:+i, tab:'resumen', tl:'dest'} : k === 'fbt' ? {k, id:+i, tab:'resumen'} : k === 'fbp' ? {k, id:+i, tab:'resumen'} : k === 'fbq' ? (S.fbq = '', {k}) : {k, lg:String(i).split('@')[0], ss:+String(i).split('@')[1] || null, tab:''},          // liga@clave: una temporada anterior
    can:(k, i) => !!F && (k === 'fbg' ? !!BY[+i] && open(BY[+i]) : k === 'fbt' ? !!F.T[i] : k === 'fbp' ? !!(F.PL && F.PL[i]) : k === 'fbq' ? true : !!F.L[String(i).split('@')[0]]),
    team:c => FBP.team(c), player:c => FBP.player(c), search:c => FBP.search(c),
    x:{get F() { return F; }, get ico() { return ICOs; }, get ALL() { return ALL; }, BY, HT, addIco:t => { if (ICOs >= 0 && t) icons({t, l:{}}); }, hasIco:id => !!ICO.t[id], T, LGA, lg, lgi, sn, cols, byId, D, card, stt, fin, live, open, score, won, evs, isGoal, sideOf, table, rowOf, paneTabla, standRows, zoneInfo, zoneCtx, dk, dShort, kParts, keyTs, now, pl, f1, iso, rtChip, rtCls, coPic, memo, pshort, ZN, ini},
    /* Para Noticias: la tarjeta común de un partido y los resultados destacados de las últimas horas. */
    mini:id => F && BY[+id] && open(BY[+id]) ? card(BY[+id], '') : '',
    /* Para la bienvenida: equipos populares que no están en el catálogo de ejemplo, con su liga. */
    pop:ids => !F ? [] : ids.filter(i => F.T[i] && F.T[i].i).map(i => { const g = ALL.find(x => (x.h === i || x.a === i) && !LGA(x.lg).cup); return {key:'fb' + i, kind:'o', sp:'fb', ty:'team', n:T(i).n, sub:g ? LGA(g.lg).n : 'Fútbol', ic:lg(i)}; }),
    briefs:(n = 6) => { if (!F) return []; const now = nowMs() / 1000;
      const pts = g => { const [a, b] = score(g), E = evs(g); return (teamFol(g) ? 6 : 0) + (S.fo.has('lg' + g.lg) ? 2 : 0) + (g.pen ? 3 : 0) + (Math.abs(a - b) >= 3 ? 2 : 0) + (a + b >= 5 ? 2 : 0) + (E.some(e => e[3] === 'r' || e[3] === 'yr') ? 1 : 0) + ([140, 39, 262, 135, 13].includes(g.lg) ? 2 : 0); };
      return ALL.filter(g => fin(g) && D(g) && now - g.ts < 44 * 3600).map(g => ({g, p:pts(g)})).sort((x, y) => y.p - x.p || y.g.ts - x.g.ts).slice(0, n)
        .map(({g}) => { const [a, b] = score(g), w = won(g); return {id:g.id, lg:LGA(g.lg).n, h:{n:sn(g.h), l:lg(g.h), s:a, w:w === 0}, a:{n:sn(g.a), l:lg(g.a), s:b, w:w === 1}, pen:penN(g) ? `${g.pen[0]}-${g.pen[1]} pen` : g.pen ? 'penales' : ''}; }); }};
})();
