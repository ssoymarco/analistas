
/* ── Béisbol (MLB, LMB y LMP): día por día, detalle del juego, equipo y liga. Datos de API-Sports ya preparados en bb.json (bb_prep.py). ──
   El proveedor solo entrega el juego (carreras por entrada, hits y errores): no hay jugadores, alineaciones ni jugadas.
   Todo lo demás se calcula aquí con esos juegos: tabla, series, flujo del juego y probabilidad de ganar por entrada.
   Todo se calcula «a la hora del prototipo» (nowMs): lo que aún no se juega no cuenta ni se muestra su resultado.
   Vive dentro del cascarón: usa su estado (S), su navegación (S.nav), sus hojas y sus piezas (dayHdr, bottomTabs…).
   Liga Mexicana del Pacífico (LMP): liga de invierno (octubre a enero) con una sola tabla. La temporada regular se juega en
   dos vueltas y cada una reparte puntos por lugar; pasan a playoffs los ocho con más puntos. El proveedor no da vueltas ni
   puntos: se calculan aquí. Charros de Jalisco juega en LMB y LMP: son dos perfiles (uno por liga) que se siguen juntos. */
const BB = (function () {
  let B = null, ALL = [], BY = {}, FLOW = null, MEMO = {};
  const T = id => B.T[id];
  const LGS = {mlb:{n:'MLB', full:'Grandes Ligas', img:'bbl1', fl:'🇺🇸', country:'Estados Unidos', fo:'lgmlb'}, lmb:{n:'LMB', full:'Liga Mexicana de Béisbol', img:'bbl21', fl:'🇲🇽', country:'México', fo:'lglmb'},
    lmp:{n:'LMP', full:'Liga Mexicana del Pacífico', img:'bbl22', fl:'🇲🇽', country:'México', fo:'lglmp', win:1}};
  const LKS = ['mlb', 'lmb', 'lmp'], CONFS = {mlb:['LA', 'LN'], lmb:['Norte', 'Sur'], lmp:['G']}, POST = k => k === 'lmp' ? 'Playoffs' : 'Postemporada';
  const sl = (k, d = 0) => LGS[k].win ? `${B.season + d}-${String(B.season + d + 1).slice(2)}` : String(B.season + d);          // la temporada de invierno cruza el año: 2026-27
  const KIND = {r:'Temporada regular', asg:'Juego de Estrellas', wc:'Serie de Comodines', ds:'Serie Divisional', cs:'Serie de Campeonato', ws:'Serie Mundial', p1:'Primer Playoff', p2:'Serie de Zona', p3:'Serie de Campeonato', p4:'Serie del Rey', q1:'Primera ronda', q2:'Semifinal', q3:'Serie Final'};
  const BEST = {wc:3, ds:5, cs:7, ws:7, p1:7, p2:7, p3:7, p4:7, q1:7, q2:7, q3:7}, CONF = {LA:'Liga Americana', LN:'Liga Nacional', Norte:'Zona Norte', Sur:'Zona Sur', G:'Tabla general'};
  const pic = k => `<img src="img/${k}.webp" alt="" loading="lazy">`;
  // Cinco equipos de LMB llegan sin logo útil (imagen de relleno, la de la selección o nada): se dibujan sus siglas con su color.
  const lg = id => T(id).nl ? `<span class="bbi" style="--tc:${T(id).c}">${T(id).a}</span>` : pic('bb' + (T(id).im || id)), lgi = k => pic(LGS[k].img);
  const iso = g => new Date(g.ts * 1000).toISOString(), sum = a => a.reduce((s, v) => s + (v || 0), 0);
  const pl = (n, one, many) => `${n} ${n === 1 ? one : many}`, pct3 = (w, l) => w + l ? (w / (w + l)).toFixed(3).replace(/^0/, '') : '—';
  const f1 = x => (Math.round(x * 10) / 10).toFixed(1), f2 = x => (Math.round(x * 100) / 100).toFixed(2);
  /* El reloj del prototipo: un juego cuenta como terminado tres horas después de su inicio. */
  const now = () => nowMs() / 1000, DURS = 3 * 3600;
  /* Un juego con lecturas guardadas del vivo (g.R) sigue esas lecturas. Uno programado cuya hora ya pasó en el reloj del prototipo
     y que no tiene marcador en los datos queda «sin marcador». */
  const stt = g => { if (g.R) { const s = lvAt(g).st; return s === 'final' ? g.st : s; }
    return now() < g.ts ? 'sched' : g.st === 'sched' ? (now() < g.ts + DURS ? 'live' : 'nodata') : g.st === 'final' && now() < g.ts + DURS ? 'live' : g.st; };
  const fk = t => 'bb' + (T(t).club || t), folT = t => S.fo.has(fk(t));          // la clave para seguir a un equipo: la del club si juega en dos ligas
  const fin = g => stt(g) === 'final', open = g => stt(g) === 'sched' || stt(g) === 'live', won = g => g.as > g.hs ? g.a : g.h, lost = g => g.as > g.hs ? g.h : g.a;
  const memo = (k, fn) => { const m = S.moment + Math.floor(nowMs() / 60e3); if (MEMO._m !== m) MEMO = {_m:m}; return k in MEMO ? MEMO[k] : (MEMO[k] = fn()); };
  const extra = g => g.ax != null || g.hx != null;

  /* Colores: principal de cada equipo; si se parecen demasiado, el local usa su alterno (misma regla que en fútbol, NBA y NFL). */
  const rgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
  const near = (a, b) => { const [r1, g1, b1] = rgb(a), [r2, g2, b2] = rgb(b); return Math.hypot(r1 - r2, g1 - g2, b1 - b2) < 110; };
  const cols = g => { const a = T(g.a).c; let b = T(g.h).c; if (near(a, b)) b = near(a, T(g.h).c2) ? '#94a3b8' : T(g.h).c2; return [a, b]; };
  const lum = h => { const [r, g, b] = rgb(h); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };
  // los colores muy oscuros o muy claros se acercan más al color del texto, para que se lean en los dos temas
  const mix = c => `color-mix(in srgb, ${c} ${lum(c) < .24 || lum(c) > .72 ? 58 : 86}%, var(--t1))`;
  const pair = g => { const [a, b] = cols(g); return `--away:${mix(a)};--home:${mix(b)}`; };

  function load(d) {
    B = d; const ST = ['final', 'sched', 'post', 'canc', 'abd', 'nodata']; B.O = B.O || {}; B.HV = B.HV || {};
    ALL = d.G.map(r => { const g = {id:r[0], ts:r[1], a:r[2], h:r[3], st:ST[r[4]], k:r[r.length - 1], lg:d.T[r[3]].lg, y:d.season};
      if (g.st === 'final') { [g.ai, g.hi, g.ax, g.hx, g.aH, g.aE, g.hH, g.hE] = r.slice(5, 13); g.as = sum(g.ai) + (g.ax || 0); g.hs = sum(g.hi) + (g.hx || 0); }
      return g; }).concat(d.N27.map(r => ({id:r[0], ts:r[1], a:r[2], h:r[3], st:'sched', k:-1, lg:'mlb', y:d.season + 1})));
    ALL.sort((a, b) => a.ts - b.ts || a.id - b.id); BY = {}; for (const g of ALL) BY[g.id] = g;
    S.bgm = new Set(); const byA = a => Object.keys(d.T).find(k => d.T[k].a === a);
    for (const a of ['LAD', 'MEX', 'CUL']) S.fo.add(fk(byA(a)));                         // ejemplo: sigues a Dodgers, a Diablos Rojos y a Tomateros
    S.fo.add('lglmb');
    S.np.bb = {on:true, rem:true, lead:15, start:true, runs:false, flip:true, close:true, extra:true, end:true};
    NPD.bb = {title:'Notificaciones de béisbol', secs:[
      ['', [['on', SPI.bb, 'Recibir avisos de béisbol', 'Apágalo para silenciar todo lo de béisbol.']]],
      ['Antes del juego', [['rem', '⏰', 'Recordatorio', 'Te avisamos antes del primer lanzamiento.']]],
      ['Durante el juego', [['start', '▶️', 'Inicio del juego', ''], ['runs', '🏃', 'Cada carrera', 'Un aviso cada vez que alguien anota. Pueden ser muchos.'], ['flip', '🔄', 'Cambio de ventaja', 'Cuando un equipo toma la delantera o empata el juego.'],
        ['close', '🔥', 'Cierre apretado', 'Empate o una carrera de diferencia a partir de la 8.ª entrada.'], ['extra', '➕', 'Entradas extra', ''], ['end', '🏁', 'Final del juego', 'Con la pizarra y cómo queda la serie.']]]],
      foot:'Solo llegan de los equipos que sigues y de los juegos que sigues con su campana. En béisbol no hay avisos de jugadores.'};
    if (location.hash === '#bb') S.sport = 'bb';
    fetch('bb_live.json').then(r => r.ok ? r.json() : null).then(x => { if (x) { loadLive(x); render(true); } }).catch(() => {});      // el vivo guardado es opcional
  }
  const byId = id => BY[id], kindOf = g => g.k >= 0 ? B.SR[g.k][0] : 'r', has = (g, t) => g.a === t || g.h === t;
  /* Postemporada: un juego futuro solo se muestra si su serie ya se conoce (los dos equipos terminaron lo anterior) y es el siguiente por jugar. */
  const vis = g => { const kd = kindOf(g); if (kd === 'r' || kd === 'asg' || g.ts <= now()) return true;
    return memo('v' + g.k, () => { const gs = B.SR[g.k].slice(1).map(byId), t0 = gs[0].ts; if (![gs[0].a, gs[0].h].every(t => !ALL.some(x => has(x, t) && x.ts < t0 && x.ts + DURS > now()))) return 0; const nx = gs.find(x => x.ts > now()); return nx ? nx.id : 0; }) === g.id; };

  /* ── Días ── */
  const keyTs = k => { const [y, m, d] = k.split('-').map(Number); return Date.UTC(y, m - 1, d, 12); };
  const keyAt = (k, off) => { const d = new Date(keyTs(k) + off * 86400e3); return `${d.getUTCFullYear()}-${d.getUTCMonth() + 1}-${d.getUTCDate()}`; };
  const kParts = k => { const d = new Date(keyTs(k)); return {y:d.getUTCFullYear(), m:d.getUTCMonth(), d:d.getUTCDate(), w:d.getUTCDay()}; };
  const dk = g => { g._d = g._d || {}; return g._d[S.tz] || (g._d[S.tz] = dkey(g.ts * 1000)); };
  const dayIx = () => memo('dix' + S.tz, () => { const m = new Map(); for (const g of ALL) if (vis(g)) { const k = dk(g); (m.get(k) || m.set(k, []).get(k)).push(g); } return {m, keys:[...m.keys()].sort((a, b) => keyTs(a) - keyTs(b))}; });
  const on = k => dayIx().m.get(k) || [], todayK = () => dkey(nowMs());
  const dShort = k => { const p = kParts(k); return `${DOWL[p.w]} ${p.d} ${MES[p.m]}${p.y !== kParts(todayK()).y ? ' ' + p.y : ''}`; };

  /* ── Series: los juegos seguidos contra el mismo rival. En postemporada, la ronda la deduce bb_prep.py. ── */
  function serie(g) {
    if (g.k < 0) return null;
    return memo('s' + g.k, () => { const s = B.SR[g.k], kind = s[0], gs = s.slice(1).map(byId), a = gs[0].a, b = gs[0].h, w = t => gs.filter(x => fin(x) && won(x) === t).length;
      const o = {kind, gs, a, b, wa:w(a), wb:w(b), best:BEST[kind] || 0, post:kind !== 'r' && kind !== 'asg', miss:gs.filter(x => stt(x) === 'nodata').length, open:gs.some(open), show:gs.filter(vis)};
      const clinch = o.post && Math.max(o.wa, o.wb) > o.best / 2; o.lead = o.wa > o.wb ? a : o.wb > o.wa ? b : 0; o.over = clinch || !o.open; o.inc = o.post && o.over && !clinch && o.miss > 0;
      const later = t => ALL.some(x => x.k > g.k && kindOf(x) !== 'r' && has(x, t) && x.ts > gs[gs.length - 1].ts);        // faltan marcadores: avanzó el que aparece en la ronda siguiente
      o.win = !o.over ? 0 : o.inc ? (later(a) ? a : later(b) ? b : 0) : o.lead;
      return o; });
  }
  const gameNo = g => { const s = serie(g); return s ? s.gs.indexOf(g) + 1 : 0; };
  function serieTxt(g) {             // «Juego 2 de 3 · Serie 1–1», «Juego 5 · Brewers gana la serie 4–1»; en un juego por jugar, cómo llega la serie
    const s = serie(g); if (!s || s.kind === 'asg') return ''; const i = s.gs.indexOf(g), tot = s.gs.length, f = fin(g); if (!s.post && tot < 2) return '';
    const l = s.gs.slice(0, f ? i + 1 : i), w = t => l.filter(x => fin(x) && won(x) === t).length, wa = w(s.a), wb = w(s.b), lead = wa > wb ? s.a : wb > wa ? s.b : 0, hi = Math.max(wa, wb), lo = Math.min(wa, wb), last = i === tot - 1;
    const head = s.post ? `Juego ${i + 1}` : `Juego ${i + 1} de ${tot}`;
    if (stt(g) === 'nodata') return head;
    if (s.miss && s.gs.slice(0, i + 1).some(x => stt(x) === 'nodata')) return head + (f && last && s.win ? ` · ${T(s.win).s} avanzó` : '');      // faltan marcadores anteriores: no se puede decir cómo iba
    if (!f) return i === 0 ? head : `${head} · ${lead ? `${T(lead).s} arriba ${hi}–${lo}` : `Serie ${hi}–${lo}`}`;
    if (s.post) return `${head} · ` + (hi > s.best / 2 ? `${T(lead).s} gana la serie ${hi}–${lo}` : lead ? `${T(lead).s} arriba ${hi}–${lo}` : `Serie empatada ${hi}–${lo}`);
    return `${head} · ` + (last ? (lead ? (lo === 0 && tot >= 3 ? `${T(lead).s} barre la serie` : `${T(lead).s} gana la serie ${hi}–${lo}`) : `Serie dividida ${hi}–${lo}`) : lead ? `${T(lead).s} arriba ${hi}–${lo}` : `Serie ${hi}–${lo}`);
  }
  const hv = k => B.HV[k], half = g => g.ts >= hv(g.lg) ? 1 : 0, VN = ['Primera vuelta', 'Segunda vuelta'];
  const stageOf = g => hv(g.lg) && kindOf(g) === 'r' && g.y === B.season ? VN[half(g)] : g.k >= 0 ? KIND[kindOf(g)] : 'Temporada regular';

  /* ── Tabla: el proveedor trae la de 2026 en ceros y no tiene la de LMB, así que sale de los juegos ── */
  const regular = k => memo('reg' + k, () => ALL.filter(g => g.lg === k && g.y === B.season && fin(g) && kindOf(g) === 'r' && g.k >= 0));
  const teamsOf = k => memo('tm' + k, () => Object.keys(B.T).map(Number).filter(t => T(t).lg === k && !T(t).as));
  const stand = k => memo('st' + k, () => standOf(k, regular(k)));
  function standOf(k, gs) {
    { const o = {}; for (const t of teamsOf(k)) o[t] = {t, w:0, l:0, rf:0, ra:0, hw:0, hl:0, aw:0, al:0, h:0, e:0, hn:0, r1w:0, r1l:0, xw:0, xl:0, sho:0, shd:0, res:[], inF:Array(9).fill(0), inA:Array(9).fill(0)};
      for (const g of gs) for (const [me, home] of [[g.h, 1], [g.a, 0]]) { const s = o[me]; if (!s) continue; const my = home ? g.hs : g.as, th = home ? g.as : g.hs, w = my > th, mi = home ? g.hi : g.ai, oi = home ? g.ai : g.hi;
        s[w ? 'w' : 'l']++; s.rf += my; s.ra += th; s[(home ? 'h' : 'a') + (w ? 'w' : 'l')]++; s.res.push(w ? 'g' : 'p');
        if (Math.abs(my - th) === 1) s[w ? 'r1w' : 'r1l']++; if (extra(g)) s[w ? 'xw' : 'xl']++; if (th === 0) s.sho++; if (my === 0) s.shd++;
        const hh = home ? g.hH : g.aH, ee = home ? g.hE : g.aE; if (hh != null) { s.h += hh; s.e += ee || 0; s.hn++; }
        mi.forEach((v, i) => { s.inF[i] += v || 0; }); oi.forEach((v, i) => { s.inA[i] += v || 0; }); }
      for (const s of Object.values(o)) { s.n = s.w + s.l; s.pct = s.n ? s.w / s.n : 0; let n = 0; const last = s.res[s.res.length - 1]; for (let i = s.res.length - 1; i >= 0 && s.res[i] === last; i--) n++; s.stk = last ? (last === 'g' ? 'G' : 'P') + n : ''; }
      return o; }
  }
  /* ── LMP: dos vueltas. Cada una reparte puntos por lugar (10 al primero, 3.5 al décimo) y la suma decide quién pasa a playoffs.
     Empates en una vuelta: porcentaje, luego los juegos entre ellos y luego carreras anotadas entre permitidas. ── */
  const PTS = [10, 9, 8, 7, 6, 5.5, 5, 4.5, 4, 3.5], fpt = x => x == null ? '—' : Number.isInteger(x) ? String(x) : x.toFixed(1);
  const h2h = (gs, a, b) => { let d = 0; for (const g of gs) if (has(g, a) && has(g, b)) d += won(g) === a ? 1 : -1; return d; };
  /* Empates de la LMP: entre dos equipos, quién ganó más juegos entre ellos; entre tres o más, carreras anotadas entre
     permitidas. Con esa regla salen 13 de las 14 tablas de vuelta oficiales de 2019-20 a 2025-26 (bbh_prep.py). */
  const tieSort = (rows, gs, key) => { const ra = s => s.rf / (s.ra || 1), K = s => key(s).map(x => Math.round(x * 1e6)), cmp = (a, b) => { const x = K(a), y = K(b); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return y[i] - x[i]; return 0; };
    const l = [...rows].sort(cmp), out = [];
    for (let i = 0; i < l.length;) { let j = i + 1; while (j < l.length && !cmp(l[i], l[j])) j++; const g = l.slice(i, j);
      if (g.length === 2) { const d = h2h(gs, g[0].t, g[1].t); if (d < 0 || (!d && ra(g[1]) > ra(g[0]))) g.reverse(); } else if (g.length > 2) g.sort((x, y) => ra(y) - ra(x));
      out.push(...g); i = j; }
    return out; };
  function vuelta(k, v) {
    return memo('vt' + k + v, () => { const mine = g => g.lg === k && g.y === B.season && kindOf(g) === 'r' && half(g) === v, gs = regular(k).filter(mine), all = ALL.filter(mine), st = standOf(k, gs), rows = tieSort(teamsOf(k).map(t => st[t]), gs, s => [s.pct]);
      const started = gs.length > 0, over = started && !all.some(open), last = [...all].reverse().find(g => g.st !== 'canc' && g.st !== 'post'), first = all[0];
      return {v, st, rows, started, over, first, last, pts:Object.fromEntries(rows.map((s, i) => [s.t, started ? PTS[i] : null]))}; });
  }
  function general(k) {              // la tabla de puntos: los de la primera vuelta más los de la segunda (al día de hoy mientras se juega)
    return memo('gn' + k, () => { const v1 = vuelta(k, 0), v2 = vuelta(k, 1), st = stand(k), gs = regular(k);
      const l = tieSort(teamsOf(k).map(t => { const s = st[t]; s.p1 = v1.pts[t]; s.p2 = v2.pts[t]; s.pts = (s.p1 || 0) + (s.p2 || 0); return s; }), gs, s => [s.pts, s.pct]);
      return {l, v1, v2}; });
  }
  const byPct = (a, b) => b.pct - a.pct || (b.rf - b.ra) - (a.rf - a.ra);
  const rec = t => { const s = stand(T(t).lg)[t]; return s ? `${s.w}-${s.l}` : ''; };
  const gb = (a, b) => ((b.w - a.w) + (a.l - b.l)) / 2, gbTxt = x => x === 0 ? '—' : (Number.isInteger(x) ? String(Math.abs(x)) : `${Math.floor(Math.abs(x)) || ''}½`);
  function seeds(k, conf) {          // MLB: tres campeones de división y tres comodines por liga. LMB: los seis primeros de cada zona.
    return memo('sd' + k + conf, () => { const st = stand(k), l = teamsOf(k).filter(t => T(t).conf === conf).map(t => st[t]).sort(byPct);
      if (k === 'lmb') return {order:l, champs:6, wild:0, cut:6};
      if (k === 'lmp') return {order:general(k).l, champs:8, wild:0, cut:8};
      const ch = ['Este', 'Central', 'Oeste'].map(d => l.filter(s => T(s.t).div === d)[0]).sort(byPct), rest = l.filter(s => !ch.includes(s));
      return {order:[...ch, ...rest], champs:3, wild:3, cut:6}; });
  }
  const span = k => memo('sp' + k, () => { const l = ALL.filter(g => g.lg === k && g.y === B.season && g.st !== 'canc'), r = l.filter(g => kindOf(g) === 'r' && g.k >= 0); return {t0:r[0].ts, t1:l[l.length - 1].ts, r1:r[r.length - 1].ts}; });
  const inSeason = (k, t = now()) => t >= span(k).t0 - 86400 && t <= span(k).t1 + 36 * 3600, regOver = k => now() > span(k).r1 + DURS;
  const placeOf = t => { const sd = seeds(T(t).lg, T(t).conf); return sd.order.findIndex(s => s.t === t) + 1; };
  function raceLine(t) {             // dónde está o estaría: campeón de división, comodín o cuánto le falta
    const k = T(t).lg, sd = seeds(k, T(t).conf), n = placeOf(t), s = sd.order[n - 1], over = regOver(k), cut = sd.order[sd.cut - 1], d = gb(s, cut), far = d === .5 ? 'medio juego' : d === 1 ? '1 juego' : `${gbTxt(d)} juegos`;
    if (k === 'lmp') { const pd = n <= 8 ? 0 : cut.pts - s.pts, pt = pd === 0 ? 'Empatado en puntos con el 8.º lugar' : `${over ? 'Quedó a' : 'A'} ${fpt(pd)} ${pd === 1 ? 'punto' : 'puntos'} del 8.º lugar`;
      return n <= 8 ? ['in', `${ord(n)} lugar`, over ? 'Clasificó a los playoffs' : 'Hoy estaría en los playoffs'] : ['out', `${ord(n)} lugar`, pt]; }
    if (k === 'lmb') return n <= 6 ? ['in', `${ord(n)} lugar`, over ? 'Clasificó a la postemporada' : 'Hoy estaría en la postemporada'] : ['out', `${ord(n)} lugar`, over ? `Quedó a ${far} del 6.º lugar` : `A ${far} del 6.º lugar`];
    if (n <= 3) return ['in', `${ord(n)} sembrado`, over ? 'Campeón de división' : 'Hoy sería campeón de división'];
    if (n <= 6) return ['pi', `${ord(n)} sembrado`, over ? 'Entró como comodín' : 'Hoy entraría como comodín'];
    return ['out', `${ord(n)} lugar`, over ? `Quedó a ${far} del último comodín` : `A ${far} del último comodín`];
  }
  const rankOf = (k, key, fn, low) => memo('rk' + k + key, () => { const st = stand(k), l = teamsOf(k).map(t => [t, fn(st[t])]).sort((a, b) => low ? a[1] - b[1] : b[1] - a[1]); return Object.fromEntries(l.map((x, i) => [x[0], i + 1])); });
  const RK = {rf:[s => s.rf / (s.n || 1)], ra:[s => s.ra / (s.n || 1), true], h:[s => s.h / (s.hn || 1)], e:[s => s.e / (s.hn || 1), true], rph:[s => s.rf / (s.h || 1)], sho:[s => s.sho], r1:[s => s.r1w / ((s.r1w + s.r1l) || 1)], dif:[s => s.rf - s.ra]};
  const rk = (t, key) => rankOf(T(t).lg, key, ...RK[key])[t];
  const rkTag = (n, tot) => `<small class="rkt ${n <= tot / 3 ? 'hi' : n > tot * 2 / 3 ? 'lo' : ''}">${ord(n)}</small>`;

  /* ── Lo que se deduce de la pizarra: marcador media entrada por media entrada y probabilidad de ganar ── */
  const TLC = {};
  function timeline(g) {
    if (!g.live && TLC[g.id]) return TLC[g.id];
    const wp = (B.WP[g.lg] || B.WP.mlb).t, n = g.ai.length, shift = g.live ? 0 : Math.max(0, 9 - n), base = .53;                 // antes del primer lanzamiento: lo que gana el local
    const ev = []; let as = 0, hs = 0; const P = (i, half) => { const row = wp[`${Math.min(9, i + shift)}${half}`]; return row[Math.max(-8, Math.min(8, hs - as)) + 8]; };
    for (let i = 1; i <= n; i++) { const a = g.ai[i - 1]; if (a != null) { as += a; ev.push({i, half:0, r:a, as, hs, p:P(i, 0)}); }
      const h = g.hi[i - 1]; if (h != null) { hs += h; ev.push({i, half:1, r:h, as, hs, p:P(i, 1)}); } }
    if (extra(g)) { as += g.ax || 0; hs += g.hx || 0; ev.push({i:'x', half:2, r:(g.ax || 0) + (g.hx || 0), as, hs, p:g.live ? P(9, 1) : hs > as ? 1 : 0}); }
    // en vivo, la media entrada en curso no ha terminado: vale la fila de la anterior con el marcador de ahora
    if (g.live) { const e = ev[ev.length - 1]; if (e && e.half < 2) e.p = e.half ? P(e.i, 0) : e.i > 1 ? P(e.i - 1, 1) : P(1, 0); }
    else if (ev.length) ev[ev.length - 1].p = hs > as ? 1 : hs < as ? 0 : .5;
    let pv = base, lead = 0, chg = 0, up = 0, dn = 0, tie = 0, mx = 0, mn = 0, key = null;
    for (const e of ev) { e.p0 = pv; e.sw = e.p - pv; pv = e.p; const d = e.as - e.hs; e.lead = d;
      if (e.half < 2 && e.r && (!key || Math.abs(e.sw) > Math.abs(key.sw))) key = e;
      const l = Math.sign(d); if (l && l !== lead) { if (lead) chg++; lead = l; } if (d > 0) up++; else if (d < 0) dn++; else tie++; mx = Math.max(mx, d); mn = Math.min(mn, d); }
    const tl = {ev, base, chg, up, dn, tie, mx, mn, key, n}; if (!g.live) TLC[g.id] = tl; return tl;
  }
  const halfTxt = e => e.i === 'x' ? 'Entradas extra' : `${e.half ? 'Baja' : 'Alta'} de la ${e.i}.ª`;
  const walkoff = g => g.hs > g.as && (g.hx != null || (g.hi.length === g.ai.length && g.hs - g.hi[g.hi.length - 1] <= g.as));     // el local ganó en su último turno
  function story(g) {
    const W = T(won(g)).s, L = T(lost(g)).s, hw = g.hs > g.as, ws = Math.max(g.as, g.hs), ls = Math.min(g.as, g.hs), tl = timeline(g), sc = `${ws}–${ls}`, m = ws - ls, wi = hw ? g.hi : g.ai, wl = e => hw ? -e.lead : e.lead;
    const ext = extra(g), trail = Math.max(0, ...tl.ev.map(e => -wl(e))), tAt = tl.ev.find(e => -wl(e) === trail), bigV = Math.max(...wi.map(v => v || 0)), bigI = wi.indexOf(bigV) + 1, lH = hw ? g.aH : g.hH;
    const goA = [...tl.ev].reverse().find((e, k, arr) => wl(e) > 0 && (arr[k + 1] ? wl(arr[k + 1]) <= 0 : true));        // la entrada en que tomó la ventaja definitiva
    if (g.as === g.hs) return `Empate a ${g.as}.`;
    if (walkoff(g)) return ext ? `<em>${W}</em> lo dejó en el terreno en entradas extra: ${sc}. Llegaron empatados a ${sum(g.ai)} al final de la ${g.ai.length}.ª.` : `<em>${W}</em> lo dejó en el terreno: anotó ${g.hi[g.hi.length - 1]} en la baja de la ${g.hi.length}.ª y ganó ${sc}.`;
    if (ext) return `Se fueron a entradas extra empatados a ${sum(g.ai)} y <em>${W}</em> lo ganó ${sc}.`;
    if (ls === 0) return `<em>${W}</em> blanqueó a ${L}: ${sc}${lH != null ? ` y solo le permitió ${pl(lH, 'hit', 'hits')}` : ''}.`;
    if (trail >= 3) return `<em>${W}</em> remontó: perdía por ${trail} en la ${tAt.i}.ª y ganó ${sc}.`;
    if (m >= 7) return `Paliza de <em>${W}</em>: ${sc}${bigV >= 4 ? `, con ${bigV} carreras en la ${bigI}.ª` : ''}.`;
    if (bigV >= 4) return `<em>${W}</em> lo resolvió con un racimo de ${bigV} carreras en la ${bigI}.ª: ${sc}.`;
    if (trail === 0 && goA) return `<em>${W}</em> nunca estuvo abajo: tomó la ventaja en la ${goA.i === 'x' ? 'entrada extra' : goA.i + '.ª'} y ganó ${sc}.`;
    if (m === 1 && goA) return `Juego de una carrera: <em>${W}</em> ganó ${sc} con la ventaja que tomó en la ${goA.i}.ª.`;
    return `<em>${W}</em> ${trail ? 'le dio la vuelta' : 'tomó la ventaja'} en la ${goA ? goA.i + '.ª' : 'recta final'} y ganó ${sc}.`;
  }

  /* ── Tarjeta e inicio ── */
  const teamFol = g => folT(g.a) || folT(g.h), gfOn = g => S.fo.has('bbg' + g.id) || (teamFol(g) && !S.bgm.has(g.id));
  function card(g, meta) {
    const st = stt(g), f = st === 'final', lw = f && g.as > g.hs, rw = f && g.hs > g.as, ext = f && extra(g), short = f && !ext && g.ai.length < 9;
    const v = st === 'live' && g.R ? lvAt(g) : null, G = v && lvG(g, v), fl = v ? flashOf(g, v) : -1, cr = v && v.cur, bk = cr && cr.half < 2 ? cr.half : -1;      // en vivo con lecturas: marcador, media entrada y lo que va de ella
    const sx = bk >= 0 && cr.C[bk] ? `${pl(cr.C[bk], 'carrera', 'carreras')} de ${T(bk ? g.h : g.a).s} en esta entrada` : serieTxt(g);
    const ctr = v ? `<span class="sc"><span class="${fl === 0 ? 'bbfl' : ''}">${G.as}</span><span class="d">—</span><span class="${fl === 1 ? 'bbfl' : ''}">${G.hs}</span></span><span class="stt lv">${segShort(cr)}</span>` : f ? `<span class="sc"><span class="${lw ? '' : 'lo'}">${g.as}</span><span class="d">—</span><span class="${rw ? '' : 'lo'}">${g.hs}</span></span><span class="stt">Final${ext ? ' · EE' : short ? ` · ${g.ai.length} ent.` : ''}</span>`
      : st === 'live' ? liveB : st === 'sched' ? `<span class="tp">${hm(iso(g))}</span>` : `<span class="tp off">${{post:'Pospuesto', canc:'Cancelado', abd:'Suspendido', nodata:'Sin marcador'}[st]}</span>`;
    const act = f || open(g) ? `data-go="bbg:${g.id}"` : `data-toast="${st === 'nodata' ? 'Juego terminado. El marcador no está disponible.' : st === 'post' ? 'Juego pospuesto. Aún no hay nueva fecha.' : 'Este juego no se jugó.'}"`;
    return `<button class="mc" ${act}>${meta || ''}<div class="mc-row"><div class="tm ${lw ? 'w' : ''}">${lg(g.a)}<span>${esc(T(g.a).s)}</span></div><div class="ctr">${ctr}</div><div class="tm r ${rw ? 'w' : ''}"><span>${esc(T(g.h).s)}</span>${lg(g.h)}</div></div>
      ${sx ? `<div class="vn bbsx">${esc(sx)}</div>` : ''}${S.estm[g.id] && !meta ? `<div class="vn"><span class="estc">🏟️ ${S.estm[g.id]} min</span></div>` : ''}</button>`;
  }
  const champ = k => memo('ch' + k, () => { const f = ALL.filter(g => g.lg === k && g.y === B.season && ['ws', 'p4', 'q3'].includes(kindOf(g))).pop(), s = f && vis(f) ? serie(f) : null; return s && s.win ? s : null; });
  const nextOf = k => ALL.find(g => g.lg === k && vis(g) && g.ts > now());
  const leagueNums = k => memo('ln' + k, () => { const reg = regular(k), n = reg.length || 1, wh = reg.filter(g => g.aH != null);
    return {n:reg.length, rpg:reg.reduce((a, g) => a + g.as + g.hs, 0) / n, hpg:wh.reduce((a, g) => a + g.aH + g.hH, 0) / (wh.length || 1), one:reg.filter(g => Math.abs(g.as - g.hs) === 1).length, ext:reg.filter(extra).length, sho:reg.filter(g => !g.as || !g.hs).length, wo:reg.filter(walkoff).length, hw:reg.filter(g => g.hs > g.as).length}; });
  function offSeason() {            // entre el último juego de la postemporada y el día inaugural: campeón, cuadro, números y lo que sigue
    const blk = k => { const s = champ(k), L = LGS[k], nx = nextOf(k); if (!s) return ''; const w = s.win, l = w === s.a ? s.b : s.a, hi = Math.max(s.wa, s.wb), lo = Math.min(s.wa, s.wb), last = s.gs[s.gs.length - 1], N = leagueNums(k);
      return `<div class="gpc sov bbo"><div class="gpc-top"><span class="bbl">${lgi(k)}${L.n} · TEMPORADA ${sl(k)}</span><span class="bdg">TERMINADA</span></div>
          <button class="chm t" data-go="bbt:${w}"><span class="lg">${lg(w)}</span><span class="tx"><small>🏆 Campeón · ${KIND[s.kind]}</small><b>${esc(T(w).n)}</b><span>${hi}–${lo} sobre ${esc(T(l).n)}</span><span>${rec(w)} en temporada regular</span></span></button>
          <div class="bbsg">${s.gs.map((x, n) => `<button data-go="bbg:${x.id}" class="${won(x) === w ? 'w' : ''}"><small>J${n + 1}</small><b>${x.as}–${x.hs}</b><i>${T(won(x)).a}</i></button>`).join('')}</div>
          <div class="tiles c4" style="margin-top:12px">${tile(f1(N.rpg), 'Carreras por juego')}${tile(Math.round(N.one / N.n * 100) + '%', 'Por una carrera')}${tile(N.ext, 'Con extras')}${tile(N.wo, 'Dejados en el terreno')}</div>
          <div class="bbacts"><button data-go="bbl:${k}:post">${POST(k)} ›</button><button data-go="bbl:${k}">Tabla final ›</button><button data-go="bbl:${k}:nums">La temporada en números ›</button></div></div>
        <div class="blk nx27 bbnx"><b>${L.n} ${sl(k, 1)}</b>${nx ? `${B.pre && k === 'mlb' ? `La pretemporada arranca el ${dShort(dkey(B.pre[0] * 1000))}. ` : ''}Día inaugural: <strong>${dShort(dk(nx))}</strong>, con ${pl(on(dk(nx)).filter(g => g.lg === k).length, 'juego', 'juegos')}. Faltan ${Math.ceil((nx.ts - now()) / 86400)} días.
          <button class="cta" data-bb="day:${dk(nx)}" style="margin-top:10px">Ver el día inaugural</button>` : 'El calendario todavía no está publicado. Sigue la liga para que te avisemos cuando haya fechas.'}</div>`; };
    return LKS.map(blk).join('');
  }
  function offRows() {               // con una liga en temporada, las que descansan van en una fila cada una: campeón y cuándo vuelven
    const ks = LKS.filter(k => !inSeason(k)); if (!ks.length || ks.length === LKS.length) return '';
    return `<div class="sec bboff"><div class="sec-h">Fuera de temporada</div>${ks.map(k => { const ch = champ(k), nx = nextOf(k);
      return `<button class="mrw" data-go="bbl:${k}">${lgi(k)}<b>${LGS[k].n}</b><span class="n">${[ch ? `🏆 ${esc(T(ch.win).s)}` : '', nx ? `${ch ? 'vuelve' : 'empieza'} el ${dShort(dk(nx))}` : ''].filter(Boolean).join(' · ')}</span><span class="chv">›</span></button>`; }).join('')}</div>`;
  }
  function home() {
    const sp = SPORTS.find(s => s[0] === 'bb'), today = todayK(); if (!S.bbd || S.bbm !== S.moment) { S.bbd = today; S.bbm = S.moment; }
    const sel = S.bbd, off = Math.round((keyTs(sel) - keyTs(today)) / 86400e3), days = []; for (let k = -16; k <= 16; k++) days.push(keyAt(sel, k));
    const nav = days.map(k => { const o = Math.round((keyTs(k) - keyTs(today)) / 86400e3), p = kParts(k), n = on(k).length, rel = o === 0 ? 'Hoy' : o === -1 ? 'Ayer' : o === 1 ? 'Mañana' : '';
      return `<button class="dnv ${o === 0 ? 'today' : ''}" data-bb="day:${k}" aria-pressed="${k === sel}">${rel ? '' : `<span class="w">${DOW[p.w][0] + DOW[p.w].slice(1).toLowerCase()}</span>`}<span class="n">${rel || p.d + ' ' + MES[p.m]}</span>${n ? `<span class="c">${pl(n, 'juego', 'juegos')}</span>` : ''}</button>`; }).join('');
    const p = kParts(sel), list = on(sel), ix = dayIx().keys, pv = [...ix].reverse().find(k => keyTs(k) < keyTs(sel)), nx = ix.find(k => keyTs(k) > keyTs(sel));
    let body = '<div class="list" style="padding-top:12px">';
    if (list.length) { const secs = []; for (const g of list) { const key = g.lg + '|' + stageOf(g); let s = secs.find(x => x.key === key); if (!s) secs.push(s = {key, lgk:g.lg, st:stageOf(g), gs:[]}); s.gs.push(g); }
      const pin = k => S.fo.has(LGS[k].fo) ? 0 : 1; secs.sort((a, b) => pin(a.lgk) - pin(b.lgk) || LKS.indexOf(a.lgk) - LKS.indexOf(b.lgk));        // la liga que sigues va primero
      body += secs.map(s => `<div class="sec"><button class="sec-h" data-go="bbl:${s.lgk}">${lgi(s.lgk)}${LGS[s.lgk].n} · ${s.st}${s.gs.some(g => stt(g) === 'live') ? liveB : ''}<span class="sp1"></span><small>${pl(s.gs.length, 'juego', 'juegos')}</small><span class="go">Tabla ›</span></button>${s.gs.map(g => card(g)).join('')}</div>`).join('');
      if (!off) body += offRows(); }
    else { const outs = LKS.filter(k => !inSeason(k, keyTs(sel) / 1000)), out = outs.length === LKS.length, names = outs.map(k => 'la ' + LGS[k].n).join(', ').replace(/, ([^,]*)$/, ' y $1').replace(/^l/, 'L');
      body += `<div class="empty es ${out ? 'bbe' : ''}"><div class="big">⚾</div><b>${off ? 'Este día no hay juegos' : 'Hoy no hay juegos'}</b>${out ? `${names} están fuera de temporada.` : ''}
        <div class="jmp">${pv ? `<button data-bb="day:${pv}"><span class="ar">‹</span><span><small>Último día con juegos</small><b>${dShort(pv)}</b></span></button>` : '<span></span>'}${nx ? `<button data-bb="day:${nx}" class="r"><span><small>Próximo día con juegos</small><b>${dShort(nx)}</b></span><span class="ar">›</span></button>` : '<span></span>'}</div></div>`;
      if (!off) body += out ? offSeason() : offRows(); }
    body += '</div>';
    return `<div class="view">${dayHdr(sp).replace(/data-toast="[^"]*" aria-label="Buscar"/, 'data-go="bbq" aria-label="Buscar en béisbol"')}<div class="dnav"><div class="dnav-s" id="dnav">${nav}</div><button class="cal" data-sheet="bbs:cal" aria-label="Calendario"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg></button></div>
      ${off ? `<div class="dfull">${DFULL[p.w][0].toUpperCase() + DFULL[p.w].slice(1)}, ${p.d} de ${MFULL[p.m]} de ${p.y}</div>` : ''}<div class="scroll">${body}</div>${Math.abs(off) >= 3 ? `<button class="gotoday" data-bb="day:${today}" aria-label="Volver a hoy">↩ Hoy</button>` : ''}${bottomTabs()}${S.menu ? sportMenu() : ''}</div>`;
  }

  /* ── Resumen del juego ── */
  const sidesH = g => `<div class="sides"><span><i style="background:var(--away)"></i>${lg(g.a)}${esc(T(g.a).s)}</span><span>${esc(T(g.h).s)}${lg(g.h)}<i style="background:var(--home)"></i></span></div>`;
  function flowChart(g) {            // probabilidad de ganar media entrada por media entrada: visitante arriba, local abajo
    const tl = timeline(g), ev = tl.ev, W = 340, H = 190, L = 30, R = 50, Tp = 14, Bt = 24, m = ev.length, n = g.live ? Math.max(18, m) : m, wk = B.WP[g.lg] ? g.lg : 'mlb', mid = Tp + (H - Tp - Bt) / 2, amp = (H - Tp - Bt) / 2, A = T(g.a), Hm = T(g.h);
    const x = k => L + (W - L - R) * k / n, y = p => mid + (p - .5) * 2 * amp;                 // p = probabilidad del local; 0 arriba (gana el visitante)
    const pts = [[x(0), y(tl.base)], ...ev.map((e, k) => [x(k + 1), y(e.p)])], line = pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' '), area = `${x(0)},${mid} ${line} ${x(m)},${mid}`, id = 'bb' + g.id;
    let grid = ''; for (const [p, lab] of [[0, '100%'], [.25, '75%'], [.75, '75%'], [1, '100%']]) grid += `<line class="gl" x1="${L}" x2="${W - R}" y1="${y(p)}" y2="${y(p)}"/><text class="ax" x="${L - 5}" y="${y(p) + 3}" text-anchor="end">${lab}</text>`;
    let k0 = 0; const inns = [...new Set(ev.map(e => e.i))]; for (const i of inns) { const cnt = ev.filter(e => e.i === i).length; if (k0) grid += `<line class="gl" x1="${x(k0)}" x2="${x(k0)}" y1="${Tp - 4}" y2="${H - Bt + 4}"/>`; grid += `<text class="ax" x="${(x(k0) + x(k0 + cnt)) / 2}" y="${H - 7}" text-anchor="middle">${i === 'x' ? 'EE' : i}</text>`; k0 += cnt; }
    const marks = ev.map((e, k) => { if (!e.r) return ''; const cx = x(k + 1), cy = y(e.p);
      return `<circle cx="${cx}" cy="${cy}" r="${e.r >= 3 ? 7.5 : 6}" fill="var(${e.half === 2 ? (e.hs > e.as ? '--home' : '--away') : e.half ? '--home' : '--away'})" class="en"/><text class="bbr" x="${cx}" y="${cy + 3}">${e.r}</text>`; }).join('');
    const hw = g.hs > g.as, pn = m ? ev[m - 1].p : tl.base, pa = Math.round((1 - pn) * 100); FLOW = {g, tl, x, W, L, R, n, m};
    const seg = [[tl.up, 'var(--away)', `${A.s} al frente`], [tl.tie, 'var(--t3)', 'Empatados'], [tl.dn, 'var(--home)', `${Hm.s} al frente`]], halves = v => v % 2 ? `${Math.floor(v / 2) || ''}½` : String(v / 2);
    const big = tl.mx >= -tl.mn ? [tl.mx, A] : [-tl.mn, Hm], key = tl.key, kt = key ? T(key.half ? g.h : g.a) : null;
    return `<div class="blk viz"><h3>${g.live ? 'Probabilidad de ganar · ahora' : 'Flujo del juego · probabilidad de ganar'}</h3>
      ${g.live ? `<div class="bbpb"><b>${esc(A.a)} ${pa}%</b><div class="t"><i style="width:${pa}%;background:var(--away)"></i><i style="background:var(--home)"></i></div><b>${100 - pa}% ${esc(Hm.a)}</b></div>` : ''}
      <div class="evw nfw" id="bbw"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Probabilidad de ganar de cada equipo, entrada por entrada"><defs><clipPath id="${id}a"><rect x="0" y="0" width="${W}" height="${mid}"/></clipPath><clipPath id="${id}b"><rect x="0" y="${mid}" width="${W}" height="${H - mid}"/></clipPath></defs>
        ${grid}<polygon points="${area}" fill="var(--away)" opacity=".16" clip-path="url(#${id}a)"/><polygon points="${area}" fill="var(--home)" opacity=".16" clip-path="url(#${id}b)"/>
        <line class="zr" x1="${L}" x2="${W - R}" y1="${mid}" y2="${mid}"/><text class="ax" x="${L - 5}" y="${mid + 3}" text-anchor="end">50%</text><polyline class="ln" points="${line}" stroke="var(--away)" clip-path="url(#${id}a)"/><polyline class="ln" points="${line}" stroke="var(--home)" clip-path="url(#${id}b)"/>
        <line class="ch" id="bbc" y1="${Tp - 4}" y2="${H - Bt + 4}" x1="-9" x2="-9"/>${marks}${g.live ? `<circle class="bbcur" cx="${x(m)}" cy="${y(pn)}" r="4" fill="var(--live)"/>` : `<text class="ax el" x="${W - R + 10}" y="${y(hw ? 1 : 0) + (hw ? 0 : 7)}">Gana ${(hw ? Hm : A).a}</text>`}</svg>
        <span class="mgl" style="top:${Tp + 4}px">${lg(g.a)}</span><span class="mgl" style="bottom:${Bt + 8}px">${lg(g.h)}</span><div class="tip" id="bbt" hidden></div></div>
      <div class="lg nflg"><span><i class="dot" style="background:var(--away)"></i>${esc(A.s)} arriba</span><span><i class="dot" style="background:var(--home)"></i>${esc(Hm.s)} abajo</span><span><i class="dot" style="background:var(--t3)"></i>Carreras en esa media entrada</span></div>
      ${key ? `<div class="bbkey"><b>${g.live ? 'La entrada que más lo ha movido' : 'La entrada que lo movió'}</b>${halfTxt(key)}: ${esc(kt.s)} anotó ${key.r} y su probabilidad de ganar pasó de ${Math.round((key.half ? key.p0 : 1 - key.p0) * 100)}% a ${Math.round((key.half ? key.p : 1 - key.p) * 100)}%.</div>` : ''}
      <div class="nfctl"><h4>${g.live ? 'Quién ha mandado en el marcador' : 'Quién mandó en el marcador'}</h4><div class="nfseg">${seg.filter(c => c[0] > 0).map(c => `<i style="flex:${c[0]};background:${c[1]}"></i>`).join('')}</div>
        <div class="nfk">${seg.map(c => `<div><i style="background:${c[1]}"></i><span>${esc(c[2])}</span><b>${halves(c[0])} ${c[0] === 1 || c[0] === 2 ? 'entrada' : 'entradas'}</b></div>`).join('')}</div></div>
      <div class="tiles c2" style="margin-top:10px"><div class="tile"><b>+${big[0]}</b><span>Mayor ventaja${big[0] ? ' · ' + esc(big[1].s) : ''}</span></div><div class="tile"><b>${tl.chg}</b><span>${tl.chg === 1 ? 'Cambio de líder' : 'Cambios de líder'}</span></div></div>
      <div class="cap">Toca la gráfica para ver el marcador en cada media entrada. La probabilidad sale de ${B.WP[wk].n.toLocaleString('es-MX')} juegos de ${LGS[wk].n} desde ${B.WP[wk].y0}: cuántas veces ganó el equipo que iba así en esa entrada.${g.live ? ' No sabe de outs ni de corredores en base: se mueve con cada carrera y al cerrar cada media entrada.' : ''}</div></div>`;
  }
  function inningBars(g) {           // carreras por entrada, visitante hacia arriba y local hacia abajo
    const ext = extra(g), n = g.ai.length, colsN = n + (ext ? 1 : 0), a = [...g.ai, ...(ext ? [g.ax || 0] : [])], h = [...g.hi, ...Array(Math.max(0, n - g.hi.length)).fill(null), ...(ext ? [g.hx || 0] : [])];
    const mx = Math.max(1, ...a.map(v => v || 0), ...h.map(v => v || 0)), W = 340, H = 150, L = 12, R = 12, mid = 75, amp = 52, cw = (W - L - R) / colsN, bw = Math.min(22, cw - 8);
    let s = `<line class="zr" x1="${L}" x2="${W - R}" y1="${mid}" y2="${mid}"/>`;
    for (let k = 0; k < colsN; k++) { const cx = L + cw * (k + .5), av = a[k], hv = h[k], lab = ext && k === colsN - 1 ? 'EE' : k + 1;
      s += `<text class="ax bbil" x="${cx}" y="${mid + 3.5}" text-anchor="middle">${lab}</text>`;
      if (av) { const hh = av / mx * amp; s += `<rect x="${cx - bw / 2}" y="${mid - 10 - hh}" width="${bw}" height="${hh}" rx="4" fill="var(--away)"/><text class="ax bbv" x="${cx}" y="${mid - 14 - hh}" text-anchor="middle">${av}</text>`; } else s += `<circle cx="${cx}" cy="${mid - 14}" r="1.8" fill="var(--border)"/>`;
      if (hv) { const hh = hv / mx * amp; s += `<rect x="${cx - bw / 2}" y="${mid + 10}" width="${bw}" height="${hh}" rx="4" fill="var(--home)"/><text class="ax bbv" x="${cx}" y="${mid + 21 + hh}" text-anchor="middle">${hv}</text>`; } else if (hv === null) s += `<text class="ax" x="${cx}" y="${mid + 20}" text-anchor="middle">X</text>`; else s += `<circle cx="${cx}" cy="${mid + 14}" r="1.8" fill="var(--border)"/>`; }
    const sc = arr => arr.filter(v => v > 0).length, zero = arr => arr.filter(v => v === 0).length;
    return `<div class="blk viz"><h3>Carreras por entrada</h3>${sidesH(g)}<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Carreras de cada equipo en cada entrada">${s}</svg>
      <div class="vs"><b>${sc(g.ai)}</b><span>Entradas en que anotó</span><b>${sc(g.hi)}</b></div><div class="vs"><b>${zero(g.ai)}</b><span>Entradas en cero</span><b>${zero(g.hi)}</b></div>
      ${g.hi.length < n ? `<div class="cap">X: el local no bateó en la baja de la ${n}.ª porque ya iba ganando.</div>` : ''}${ext ? `<div class="cap">EE: todas las entradas extra van juntas en una sola casilla.</div>` : ''}</div>`;
  }
  const cmpRows = rows => `<div class="cmp">${rows.map(([l, av, bv, an, bn, low]) => { const mx = Math.max(an, bn, .0001), aB = low ? an <= bn : an >= bn, bB = low ? bn <= an : bn >= an;
    return `<div class="r"><div class="h"><b class="${aB ? '' : 'dim'}">${av}</b><span>${l}</span><b class="${bB ? '' : 'dim'}">${bv}</b></div><div class="t"><div><i class="a ${aB ? '' : 'dimb'}" style="width:${an / mx * 100}%"></i></div><div><i class="b ${bB ? '' : 'dimb'}" style="width:${bn / mx * 100}%"></i></div></div></div>`; }).join('')}</div>`;
  function rheBlock(g) {             // hits, errores y qué tanto rindió cada hit
    if (g.aH == null) return `<div class="note"><b>Sin hits ni errores.</b> No están disponibles para este juego.</div>`;
    const rph = (r, h) => h ? r / h : 0;
    return `<div class="blk"><h3>Carreras, hits y errores</h3>${sidesH(g)}${cmpRows([['Carreras', g.as, g.hs, g.as, g.hs], ['Hits', g.aH, g.hH, g.aH, g.hH], ['Errores', g.aE, g.hE, g.aE, g.hE, true], ['Carreras por cada hit', f2(rph(g.as, g.aH)), f2(rph(g.hs, g.hH)), rph(g.as, g.aH), rph(g.hs, g.hH)]])}</div>`;
  }
  const noLine = `<div class="note bbno"><b>Sin alineaciones.</b> En béisbol todavía no mostramos orden al bat, lanzadores ni estadísticas de jugadores.</div>`;
  const venueOf = g => { const t = T(g.h); return [t.ven, t.city].filter(Boolean).join(' · '); };
  const info = g => { const i = iso(g), p = lp(i), s = serie(g); return `<div class="blk"><h3>Información</h3>${venueOf(g) ? kv('Sede', esc(venueOf(g))) : ''}${kv('Inicio', `${DOWL[p.w]} ${p.d} ${MES[p.m]} ${p.y} · ${hm(i)}`)}${kv('Competencia', `${LGS[g.lg].n} · ${g.k >= 0 ? stageOf(g) : 'Temporada ' + g.y}${s && s.post ? ` · Juego ${gameNo(g)}` : ''}`)}</div>`; };
  const chip = (x, n, cur, w) => { const p = lp(iso(x)), st = stt(x), lab = `J${n + 1} · ${p.d} ${MES[p.m]}`;
    return st === 'final' ? `<button data-go="bbg:${x.id}" class="${x === cur ? 'on' : ''} ${won(x) === w ? 'w' : ''}"><small>${lab}</small><b>${x.as}–${x.hs}</b><i>${T(won(x)).a}</i></button>`
      : `<button class="${x === cur ? 'on' : ''} off" ${open(x) ? `data-go="bbg:${x.id}"` : ''}><small>${lab}</small><b>${st === 'sched' ? hm(iso(x)) : st === 'live' ? '●' : '—'}</b><i>${{post:'Pospuesto', nodata:'Sin marcador', canc:'Cancelado', abd:'Suspendido', sched:'Por jugar', live:'En vivo'}[st]}</i></button>`; };
  function serieBlock(g) {           // la serie completa, juego por juego
    const s = serie(g); if (!s || s.show.length < 2) return ''; const hi = Math.max(s.wa, s.wb), lo = Math.min(s.wa, s.wb);
    const head = s.over ? (s.win ? `${esc(T(s.win).s)} ${s.inc ? 'avanzó' : s.post ? `ganó ${hi}–${lo}` : `${lo === 0 && s.gs.length >= 3 ? 'barrió' : 'ganó'} ${hi}–${lo}`}` : `Dividida ${hi}–${lo}`) : s.lead ? `${esc(T(s.lead).s)} arriba ${hi}–${lo}` : `Serie ${hi}–${lo}`;
    return `<div class="blk"><h3>${s.post ? KIND[s.kind] : 'La serie'} · ${head}</h3><div class="bbsg">${s.show.map((x, n) => chip(x, n, g, s.win || s.lead)).join('')}</div>
      ${s.post && !s.over ? `<div class="cap">Al mejor de ${s.best}: gana quien llegue a ${Math.ceil(s.best / 2 + .1)}.</div>` : ''}${s.inc ? `<div class="cap">Falta el marcador de ${pl(s.miss, 'juego', 'juegos')} de esta serie. ${esc(T(s.win).s)} es quien aparece en la ronda siguiente.</div>` : ''}</div>`;
  }
  const paneResumen = (g, c) => `${flowChart(g)}${g.R ? wave(g, lvAt(g)) : ''}${inningBars(g)}${rheBlock(g)}${serieBlock(g)}${g.R ? feedBlk(g, lvAt(g), c) : ''}${noLine}${info(g)}`;        // un juego seguido en vivo conserva su onda y su minuto a minuto

  /* ── Estadísticas: lo poco que da el proveedor, contra lo que cada equipo hizo en la temporada ── */
  function paneStats(g) {
    const st = stand(g.lg), sa = st[g.a], sh = st[g.h];
    const part = (arr, x) => [sum(arr.slice(0, 3)), sum(arr.slice(3, 6)), sum(arr.slice(6, 9)), x || 0], pa = part(g.ai, g.ax), ph = part(g.hi, g.hx), ext = extra(g), labs = ['1.ª a 3.ª', '4.ª a 6.ª', '7.ª a 9.ª', 'Extra'];
    const prow = (tid, p, v, tot) => `<div class="nfy"><div class="hd"><span>${lg(tid)}${esc(T(tid).s)}</span><b>${tot}<small>carreras</small></b></div><div class="nfb bbp" style="--c:var(${v})">${p.map((x, k) => k === 3 && !ext ? '' : `<i class="${x ? '' : 'z'}" style="flex:${Math.max(x, .6)}">${x}</i>`).join('')}</div></div>`;
    const vsAvg = (tid, s, home) => { if (!s || !s.hn) return ''; const rows = [['Carreras', home ? g.hs : g.as, s.rf / s.n, false], ['Carreras permitidas', home ? g.as : g.hs, s.ra / s.n, true]];
      if (g.aH != null) rows.push(['Hits', home ? g.hH : g.aH, s.h / s.hn, false], ['Errores', home ? g.hE : g.aE, s.e / s.hn, true]);
      const mx = k => Math.max(rows[k][1], rows[k][2]) * 1.25 || 1;
      return `<div class="bbav" style="--c:var(${home ? '--home' : '--away'})"><div class="nfgh">${lg(tid)}${esc(T(tid).s)}</div>${rows.map(([l, v, avg, low], k) => { const good = low ? v < avg : v > avg, same = Math.abs(v - avg) < Math.max(.5, avg * .2);
        return `<div class="r"><span>${l}</span><div class="t"><i style="width:${v / mx(k) * 100}%"></i><em style="left:${avg / mx(k) * 100}%"></em></div><b class="${same ? '' : good ? 'up' : 'dn'}">${v}</b><small>prom. ${f1(avg)}</small></div>`; }).join('')}</div>`; };
    const reg = regular(g.lg), key = x => `${Math.max(x.as, x.hs)}–${Math.min(x.as, x.hs)}`, freq = memo('fq' + g.lg, () => { const c = {}; for (const x of reg) c[key(x)] = (c[key(x)] || 0) + 1; return Object.entries(c).sort((a, b) => b[1] - a[1]); });
    const fi = freq.findIndex(f => f[0] === key(g)), avgR = leagueNums(g.lg).rpg, tot = g.as + g.hs;
    return `${rheBlock(g)}<div class="blk"><h3>En qué tramo del juego anotaron</h3>${prow(g.a, pa, '--away', g.as)}${prow(g.h, ph, '--home', g.hs)}<div class="lg bbpl">${labs.slice(0, ext ? 4 : 3).map((l, k) => `<span><i style="opacity:${1 - k * .22}"></i>${l}</span>`).join('')}</div></div>
      ${sa && sh && sa.hn ? `<div class="pc"><div class="pch up"><b>Contra su promedio de la temporada</b></div>${vsAvg(g.a, sa, 0)}${vsAvg(g.h, sh, 1)}<div class="cap" style="padding:0 14px 12px;margin:0">La barra es lo de este juego; la marca, su promedio por juego en ${B.season}.</div></div>` : ''}
      ${freq.length ? `<div class="blk"><h3>Qué tan común fue este marcador</h3><div class="tiles c3">${tile(fi >= 0 ? freq[fi][1] : 0, `${fi >= 0 && freq[fi][1] === 1 ? 'vez' : 'veces'} un ${key(g)} en ${sl(g.lg)}`)}${tile(fi >= 0 ? ord(fi + 1) : '—', 'marcador más repetido')}${tile(tot, `carreras · la liga promedia ${f1(avgR)}`)}</div>
        <div class="bbfq">${(fi < 8 ? freq.slice(0, 8) : [...freq.slice(0, 7), freq[fi]]).map(f => `<div class="${f[0] === key(g) ? 'on' : ''}"><i style="height:${f[1] / freq[0][1] * 100}%"></i><b>${f[0]}</b><small>${f[1]}</small></div>`).join('')}</div><div class="cap">Los marcadores más repetidos de la temporada regular de ${LGS[g.lg].n}${fi >= 8 ? ' y, al final, el de este juego' : ''}.</div></div>` : ''}${noLine}`;
  }

  /* ── Tabla ── */
  function standRows(rows, hi, o) {
    const stk = s => s ? `<span class="${s[0] === 'G' ? 'up' : 'dn'}">${s}</span>` : '—';
    return `<div class="st-t nft"><table><colgroup><col class="c1"><col class="c2"><col class="cn"><col class="cn"><col class="cpc"><col class="cn"><col class="cl"><col class="cr"></colgroup><tr><th>#</th><th>Equipo</th><th>G</th><th>P</th><th>%</th><th>JD</th><th>DIF</th><th>Racha</th></tr>${rows.map((s, n) => { const df = s.rf - s.ra, ref = o.ref ? o.ref(s, n) : rows[0], d = ref === s ? 0 : gb(s, ref);
      return `<tr data-go="bbt:${s.t}" class="${o.champs ? (n < o.champs ? 'z1' : n < o.cut ? 'z2' : '') : ''} ${o.cut && n === o.cut - 1 ? 'cut' : ''} ${hi.includes(+s.t) ? 'me' : ''}"><td>${n + 1}</td><td class="tn"><span>${lg(s.t)}<i>${esc(T(s.t).s)}</i></span></td><td>${s.w}</td><td>${s.l}</td><td>${pct3(s.w, s.l)}</td><td>${d < 0 ? '+' : ''}${gbTxt(d)}</td><td class="${df >= 0 ? 'up' : 'dn'}">${df > 0 ? '+' : ''}${df}</td><td>${stk(s.stk)}</td></tr>`; }).join('')}</table></div>`;
  }
  function paneTablaV(k, hi, c) {    // LMP: puntos (lo que decide), y cada vuelta con los puntos que reparte
    const G = general(k), cur = ['v1', 'v2'].includes(c.stand) ? c.stand : 'pts', over = regOver(k), me = t => hi.includes(+t) ? 'me' : '', V = cur === 'v1' ? G.v1 : G.v2, dd = g => { const p = lp(iso(g)); return `${p.d} ${MES[p.m]}`; };
    const tn = s => `<td class="tn"><span>${lg(s.t)}<i>${esc(T(s.t).s)}</i></span></td>`, cols = '<colgroup><col class="c1"><col class="c2"><col class="cn"><col class="cn"><col class="cpc"><col class="cn"><col class="cl"><col class="cr"></colgroup>';
    let h = `<div class="tseg">${[['pts', 'Puntos'], ['v1', '1.ª vuelta'], ['v2', '2.ª vuelta']].map(([x, l]) => `<button data-set="stand=${x}" aria-pressed="${cur === x}">${l}</button>`).join('')}</div>`;
    if (!G.v1.started) return `<div class="note"><b>La temporada ${sl(k)} aún no empieza.</b>${G.v1.first ? ` Arranca el ${dShort(dk(G.v1.first))}.` : ''} Se juega en dos vueltas; cada una da puntos por lugar y pasan a playoffs los ocho con más puntos.</div>`;
    if (cur === 'pts') h += `<div class="st-t nft bbpt"><table>${cols}<tr><th>#</th><th>Equipo</th><th>G</th><th>P</th><th>%</th><th>1.ª</th><th>2.ª</th><th>Pts</th></tr>${G.l.map((s, n) =>
        `<tr data-go="bbt:${s.t}" class="${n < 8 ? 'z1' : ''} ${n === 7 ? 'cut' : ''} ${me(s.t)}"><td>${n + 1}</td>${tn(s)}<td>${s.w}</td><td>${s.l}</td><td>${pct3(s.w, s.l)}</td><td>${fpt(s.p1)}</td><td class="${G.v2.over ? '' : 'bbpv'}">${fpt(s.p2)}</td><td class="pt">${fpt(s.pts)}</td></tr>`).join('')}</table></div>
      <div class="lg"><span><i style="background:var(--emerald)"></i>${over ? 'Clasificados' : 'Hoy clasifican'} a los playoffs (1–8)</span></div>
      <div class="cap">Temporada ${sl(k)}${over ? '' : ', al día de hoy'}. Cada vuelta da puntos por lugar: 10 al primero y 3.5 al décimo. Pasan los ocho con más puntos.${G.v2.started && !G.v2.over ? ' Los de la 2.ª vuelta son los que tendría cada equipo si terminara hoy.' : ''}</div>`;
    else if (!V.started) h += `<div class="note"><b>La ${VN[V.v].toLowerCase()} aún no empieza.</b>${V.first ? ` Arranca el ${dShort(dk(V.first))}.` : ''}</div>`;
    else h += `<div class="st-t nft bbpt"><table>${cols}<tr><th>#</th><th>Equipo</th><th>G</th><th>P</th><th>%</th><th>JD</th><th>DIF</th><th>Pts</th></tr>${V.rows.map((s, n) => { const df = s.rf - s.ra, d = n ? gb(s, V.rows[0]) : 0;
        return `<tr data-go="bbt:${s.t}" class="${me(s.t)}"><td>${n + 1}</td>${tn(s)}<td>${s.w}</td><td>${s.l}</td><td>${pct3(s.w, s.l)}</td><td>${gbTxt(d)}</td><td class="${df >= 0 ? 'up' : 'dn'}">${df > 0 ? '+' : ''}${df}</td><td class="pt ${V.over ? '' : 'bbpv'}">${fpt(PTS[n])}</td></tr>`; }).join('')}</table></div>
      <div class="cap">${VN[V.v]}${V.over ? `: terminó el ${dd(V.last)}` : `, al día de hoy: termina el ${dd(V.last)}`}. Pts: los puntos que ${V.over ? 'dio' : 'da'} cada lugar. JD: juegos de diferencia respecto al primero. DIF: carreras anotadas menos permitidas.</div>`;
    return h;
  }
  function paneTabla(k, hi, c) {
    if (k === 'lmp') return paneTablaV(k, hi, c);
    const st = stand(k), confs = CONFS[k], mine = hi.length ? T(hi[hi.length - 1]).conf : confs[0], cur = c.stand || mine || confs[0], over = regOver(k);
    let h = `<div class="tseg">${[...confs.map(x => [x, CONF[x]]), ...(k === 'mlb' ? [['div', 'Divisiones']] : [])].map(([x, l]) => `<button data-set="stand=${x}" aria-pressed="${cur === x}">${l}</button>`).join('')}</div>`;
    if (cur === 'div') h += confs.flatMap(cf => ['Este', 'Central', 'Oeste'].map(d => [cf, d])).sort((x, y) => hi.some(t => T(t).conf === y[0] && T(t).div === y[1]) - hi.some(t => T(t).conf === x[0] && T(t).div === x[1]))
      .map(([cf, d]) => `<div class="subh">${CONF[cf]} · ${d}</div>${standRows(teamsOf(k).filter(t => T(t).conf === cf && T(t).div === d).map(t => st[t]).sort(byPct), hi, {})}`).join('');
    else { const sd = seeds(k, cur), cutS = sd.order[sd.cut - 1];
      h += standRows(sd.order, hi, {champs:sd.champs, cut:sd.cut, ref:k === 'mlb' ? (s, n) => n < sd.champs ? s : cutS : null})
        + `<div class="lg">${k === 'mlb' ? `<span><i style="background:var(--emerald)"></i>Campeones de división (1–3)</span><span><i style="background:var(--accent)"></i>Comodines (4–6)</span>` : `<span><i style="background:var(--emerald)"></i>${over ? 'Clasificados' : 'Hoy clasifican'} a la postemporada (1–6)</span>`}</div>`; }
    return h + `<div class="cap">Temporada regular ${B.season}${over ? '' : ', al día de hoy'}, calculada con los resultados de cada juego. JD: juegos de diferencia${k === 'mlb' && cur !== 'div' ? ' respecto al último comodín (los que entran llevan +)' : ' respecto al primero'}. DIF: carreras anotadas menos permitidas.</div>`;
  }

  /* ── Historial ── */
  const teamGames = t => memo('tg' + t, () => ALL.filter(g => has(g, t) && g.y === B.season && kindOf(g) !== 'asg' && vis(g)));
  const resOf = (g, t) => won(g) === t ? 'g' : 'p';
  const h2row = (x, cur) => { const p = lp(new Date(x[0] * 1000).toISOString()), hw = x[4] > x[3]; return `<${x[5] ? `button data-go="bbg:${x[5]}"` : 'div'} class="h2 ${cur ? 'cur' : ''}"><div class="dd">${p.d} ${MES[p.m]} ${p.y}</div><div class="mm"><div class="ln ${hw ? '' : 'w'}">${lg(x[1])}${esc(T(x[1]).s)}<b>${x[3]}</b></div><div class="ln ${hw ? 'w' : ''}">${lg(x[2])}${esc(T(x[2]).s)}<b>${x[4]}</b></div></div></${x[5] ? 'button' : 'div'}>`; };
  function meetings(g) {
    const season = ALL.filter(x => fin(x) && x.y === B.season && ((x.a === g.a && x.h === g.h) || (x.a === g.h && x.h === g.a))).map(x => [x.ts, x.a, x.h, x.as, x.hs, x.id]).reverse();
    const key = [g.a, g.h].sort((a, b) => a - b).join('-'), H = B.H[key], first = +key.split('-')[0];
    return {season, old:H ? H[3] : [], all:H ? {[first]:H[0], [first === g.a ? g.h : g.a]:H[1], y0:H[2]} : null};
  }
  function gameRow(g, t) {
    const st = stt(g), f = st === 'final', home = g.h === t, opp = home ? g.a : g.h, i = iso(g), p = lp(i), r = f ? resOf(g, t) : '', can = f || open(g);
    return `<${can ? `button data-go="bbg:${g.id}"` : 'div'} class="grow"><span class="dd">${p.d} ${MES[p.m]}</span><span class="mm"><span class="ln me">${lg(opp)}${home ? 'vs' : 'en'} ${esc(T(opp).s)}</span></span><span class="scs">${f ? `<b>${home ? g.hs : g.as}–${home ? g.as : g.hs}</b>` : `<b class="hr">${st === 'sched' ? hm(i) : st === 'live' ? '●' : {post:'Posp.', canc:'Canc.', abd:'Susp.', nodata:'s/d'}[st]}</b>`}</span>${f ? `<span class="res ${r}">${r.toUpperCase()}</span>` : '<span class="res n"></span>'}<span class="chv">${can ? '›' : ''}</span></${can ? 'button' : 'div'}>`;
  }
  const lastRows = (tid, g, n) => teamGames(tid).filter(x => fin(x) && x.ts <= g.ts && x.id !== g.id).slice(-n).reverse().map(x => gameRow(x, tid)).join('');
  function paneH2H(g) {
    const m = meetings(g), w = t => m.season.filter(x => (x[4] > x[3] ? x[2] : x[1]) === t).length, A = T(g.a), H = T(g.h);
    let h = m.season.length || m.all ? `<div class="blk"><h3>Entre ellos en ${sl(g.lg)}</h3><div class="series"><div class="s">${lg(g.a)}${esc(A.s)}</div><span class="n">${w(g.a)} – ${w(g.h)}</span><div class="s">${lg(g.h)}${esc(H.s)}</div></div>
        ${m.all ? `<div class="bbat"><span>Desde ${m.all.y0}</span><div class="trk"><i style="flex:${m.all[g.a] + w(g.a)};background:var(--away)"></i><i style="flex:${m.all[g.h] + w(g.h)};background:var(--home)"></i></div><b>${m.all[g.a] + w(g.a)} – ${m.all[g.h] + w(g.h)}</b></div>` : ''}</div>` : '';
    if (m.season.length) h += `<div class="blk"><h3>Juegos de ${sl(g.lg)}</h3>${m.season.map(x => h2row(x, x[5] === g.id)).join('')}</div>`;
    if (m.old.length) h += `<div class="blk"><h3>Temporadas anteriores</h3>${m.old.map(x => h2row(x)).join('')}</div>`;
    if (!m.season.length && !m.old.length) h += `<div class="note"><b>Sin enfrentamientos anteriores.</b> No hay juegos registrados entre estos equipos.</div>`;
    for (const t of [g.a, g.h]) if (!T(t).as) h += `<div class="pc"><div class="pch up"><b>${lg(t)} Últimos 5 de ${esc(T(t).s)}</b><span>${rec(t)}</span></div>${lastRows(t, g, 5)}</div>`;
    return h + `<div class="cap">Temporada regular y postemporada; la pretemporada no cuenta.</div>`;
  }

  /* ── Previa ── */
  const pg = (s, f) => s.n ? s[f] / s.n : 0;
  function lean(g) {                 // sin momios todavía: lo que dicen el récord y las carreras de cada equipo (log5 con ventaja de local)
    const st = stand(g.lg), a = st[g.a], h = st[g.h]; if (!a || !h || a.n < 20 || h.n < 20) return null;
    const N = leagueNums(g.lg), hw = N.n ? N.hw / N.n : .53, pa = Math.min(.8, Math.max(.2, a.pct)), ph = Math.min(.8, Math.max(.2, h.pct));
    const odds = (ph * (1 - pa)) / (pa * (1 - ph)) * (hw / (1 - hw)), p = odds / (1 + odds), half = N.rpg / 2;
    const ex = (off, def) => pg(off, 'rf') * pg(def, 'ra') / (half || 1);                     // lo que anota uno por lo que permite el otro, contra el promedio de la liga
    return {ph:Math.round(p * 100), ra:ex(a, h), rh:ex(h, a), avg:N.rpg};
  }
  const totLine = g => { const o = B.O[g.id], l = lean(g); return o && o.tot ? o.tot : l ? Math.round(l.ra + l.rh) + .5 : null; };
  function predictions(g) {          // mismo carrusel que fútbol, NBA, NFL y Motor; solo porcentajes
    const o = B.O[g.id] || {}, l = lean(g), v = k => S.votes[`bb${g.id}:${k}`], seed = n => ((g.id * 7 + n * 13) % 17) - 8, clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
    const pR = clamp((o.ph != null ? o.ph : l ? l.ph : 52) + seed(1), 18, 82), pO = clamp(50 + seed(2) * 2, 26, 74), p1 = clamp(48 + seed(3) * 2, 25, 75), tot = totLine(g);
    const cards = [{q:'w', t:'¿Quién crees que ganará?', o:[['L', T(g.a).a, T(g.a).s, 100 - pR], ['R', T(g.h).a, T(g.h).s, pR]]}];
    if (tot) cards.push({q:'t', t:`¿Habrá más de ${tot} carreras?`, o:[['o', 'Más', 'carreras', pO], ['u', 'Menos', 'carreras', 100 - pO]]});
    cards.push({q:'i', t:'¿Habrá carrera en la primera entrada?', o:[['s', 'Sí', 'alguien anota', p1], ['n', 'No', 'se va en cero', 100 - p1]]});
    const done = cards.filter(c => v(c.q)).length;
    return `<div class="prh"><i></i><b>Predicciones</b><span>· ${LGS[g.lg].n}</span><span class="sp1"></span><em>${done}/${cards.length}</em></div><div class="prc">${cards.map(c => `<div class="prd"><h4>${c.t}</h4><div class="pro">${c.o.map(([k, big, sub, pct]) =>
      `<button class="po ${v(c.q) === k ? 'sel' : ''} ${v(c.q) ? 'done' : ''}" data-vote="bb${g.id}:${c.q}:${k}"><b>${esc(big)}</b><span>${esc(sub)}</span>${v(c.q) ? `<em>${pct}%</em>` : ''}</button>`).join('')}</div></div>`).join('')}</div>`;
  }
  function market(g) {               // lectura de los momios (nunca se nombra una casa); mientras no los haya, lo que dicen sus temporadas
    const o = B.O[g.id], A = T(g.a), H = T(g.h), bar = ph => `<div class="prob"><div class="nums"><div>${100 - ph}%<small>${esc(A.s)}</small></div><div>${ph}%<small>${esc(H.s)}</small></div></div><div class="trk"><i style="flex:${100 - ph}"></i><i style="flex:${ph}"></i></div></div>`;
    if (o && o.ph != null) { const fav = o.rl ? T(o.rl[0] === 'h' ? g.h : g.a) : null, avg = leagueNums(g.lg).rpg;
      return `<div class="blk"><h3>Hacia dónde se inclina</h3>${bar(o.ph)}<div class="kvs">${o.tot ? kv('Carreras esperadas', `${o.tot} <small>la liga promedia ${f1(avg)}</small>`) : ''}${o.ta && o.th ? kv('Marcador que sugiere', `${A.a} ${Math.round(o.ta)} – ${Math.round(o.th)} ${H.a}`) : ''}${fav ? kv(`${esc(fav.s)} gana por 2 o más`, o.rl[1] + '%') : ''}${o.f5 != null ? kv('Al frente tras 5 entradas', `${esc((o.f5 >= 50 ? H : A).s)} ${Math.max(o.f5, 100 - o.f5)}%`) : ''}${o.r1 != null ? kv('Carrera en la 1.ª entrada', o.r1 + '%') : ''}${o.xi != null ? kv('Se va a entradas extra', o.xi + '%') : ''}</div>
        <div class="cap">Lectura de los momios del mercado, sin nombres de casas. Los porcentajes son la probabilidad que el mercado le da a cada cosa.</div></div>`; }
    const l = lean(g); if (!l) return `<div class="note"><b>Hacia dónde se inclina:</b> el mercado publica los momios el día del juego. Aquí se mostrará su lectura.</div>`;
    return `<div class="blk"><h3>Hacia dónde se inclina · según su temporada</h3>${bar(l.ph)}<div class="kvs">${kv('Carreras esperadas', `${f1(l.ra + l.rh)} <small>la liga promedia ${f1(l.avg)}</small>`)}${kv('Marcador esperado', `${A.a} ${f1(l.ra)} – ${f1(l.rh)} ${H.a}`)}</div>
      <div class="cap">Cálculo propio con el récord y las carreras de cada equipo${g.y > B.season ? ` en ${B.season}` : ''}, más la ventaja de jugar en casa. El mercado publica los momios el día del juego; cuando existan, aquí va su lectura (sin nombres de casas).</div></div>`;
  }
  function how(g) {
    const st = stand(g.lg), s = t => st[t], row = (l, a, b) => `<div class="vs"><b>${a}</b><span>${l}</span><b>${b}</b></div>`, tot = teamsOf(g.lg).length, past = g.y > B.season;
    const dots = t => `<span class="fb">${s(t).res.slice(-5).map(r => `<i class="${r}">${r.toUpperCase()}</i>`).join('')}</span>`, l10 = t => { const r = s(t).res.slice(-10); return `${r.filter(x => x === 'g').length}-${r.filter(x => x === 'p').length}`; };
    const place = t => T(t).lg === 'lmp' ? `${ord(placeOf(t))} · ${fpt(s(t).pts)} pts` : `${ord(placeOf(t))} · ${CONF[T(t).conf].replace('Liga ', '').replace('Zona ', '')}`, stk = t => { const k = s(t).stk; return k ? `<span class="${k[0] === 'G' ? 'up' : 'dn'}">${k[0] === 'G' ? 'Ganó' : 'Perdió'} ${k.slice(1)}</span>` : '—'; };
    const rest = t => { const pv = teamGames(t).filter(x => x.ts < g.ts && x.id !== g.id).pop(); if (!pv || past) return null; const d = Math.round((keyTs(dk(g)) - keyTs(dk(pv))) / 86400e3); return d <= 0 ? 'Doble cartelera' : d === 1 ? 'Jugó ayer' : `<span class="up">${d - 1} ${d === 2 ? 'día' : 'días'} de descanso</span>`; };
    const v = (t, key, f) => `${f(s(t))} ${rkTag(rk(t, key), tot)}`;
    return `<div class="blk"><h3>${past ? `Cómo terminaron ${B.season}` : 'Cómo llegan'}</h3><div class="sides"><span>${lg(g.a)}${esc(T(g.a).s)}</span><span>${esc(T(g.h).s)}${lg(g.h)}</span></div>
      ${row('Récord', rec(g.a), rec(g.h))}${row('Lugar', place(g.a), place(g.h))}${row('Últimos 5', dots(g.a), dots(g.h))}${row('Últimos 10', l10(g.a), l10(g.h))}${row('Racha', stk(g.a), stk(g.h))}${row('De visitante / En casa', `${s(g.a).aw}-${s(g.a).al}`, `${s(g.h).hw}-${s(g.h).hl}`)}
      ${row('Juegos de una carrera', v(g.a, 'r1', x => `${x.r1w}-${x.r1l}`), v(g.h, 'r1', x => `${x.r1w}-${x.r1l}`))}${rest(g.a) && rest(g.h) ? row('Descanso', rest(g.a), rest(g.h)) : ''}<div class="cap">El número pequeño es el lugar entre los ${tot} equipos.</div></div>`;
  }
  function matchup(g) {              // lo que anota uno contra lo que permite el otro, con su lugar en la liga
    const st = stand(g.lg), tot = teamsOf(g.lg).length, blk = (off, def) => { const o = st[off], d = st[def];
      return `<div class="nfmu"><div class="sides"><span>${lg(off)}Ataque de ${esc(T(off).s)}</span><span>Pitcheo de ${esc(T(def).s)}${lg(def)}</span></div><div class="vs"><b>${f1(pg(o, 'rf'))} ${rkTag(rk(off, 'rf'), tot)}</b><span>Carreras por juego</span><b>${rkTag(rk(def, 'ra'), tot)} ${f1(pg(d, 'ra'))}</b></div>
        ${o.hn && d.hn ? `<div class="vs"><b>${f1(o.h / o.hn)} ${rkTag(rk(off, 'h'), tot)}</b><span>Hits por juego / Blanqueadas</span><b>${rkTag(rk(def, 'sho'), tot)} ${d.sho}</b></div>` : ''}</div>`; };
    return `<div class="blk"><h3>Ataque contra pitcheo</h3>${blk(g.a, g.h)}${blk(g.h, g.a)}<div class="cap">A la izquierda, lo que produce un equipo; a la derecha, lo que permite el rival. En verde, el tercio alto de la liga; en rojo, el bajo. Es por equipo, no por abridor.</div></div>`;
  }
  function innGrid(rows, per) {      // carreras por entrada como mapa de calor: más intenso, más carreras
    const mx = Math.max(...rows.flatMap(r => r[1].slice(0, 9).map(v => v / (per ? r[2] || 1 : 1))), .0001);
    return `<div class="bbhg"><div class="hr"><span></span>${Array.from({length:9}, (_, i) => `<b>${i + 1}</b>`).join('')}</div>${rows.map(([lab, arr, n, col]) => `<div class="rw"><span>${lab}</span>${arr.slice(0, 9).map(v => { const x = v / (per ? n || 1 : 1); return `<i style="--o:${Math.round((.12 + .88 * x / mx) * 100)}%;--c:${col}">${per ? f1(x).replace(/^0/, '') : v}</i>`; }).join('')}</div>`).join('')}</div>`;
  }
  function whenScore(g) {
    const st = stand(g.lg), a = st[g.a], h = st[g.h], best = arr => arr.indexOf(Math.max(...arr.slice(0, 9))) + 1;
    return `<div class="blk"><h3>En qué entradas hace daño cada uno</h3>${innGrid([[`${lg(g.a)}${T(g.a).a}`, a.inF, a.n, 'var(--away)'], [`${lg(g.h)}${T(g.h).a}`, h.inF, h.n, 'var(--home)']], true)}
      <div class="cap">Carreras por juego en cada entrada${g.y > B.season ? `, temporada ${B.season}` : ''}. ${esc(T(g.a).s)} anota más en la ${best(a.inF)}.ª; ${esc(T(g.h).s)}, en la ${best(h.inF)}.ª.</div></div>`;
  }
  function panePrevia(g) {
    const m = meetings(g), old = [...m.season.map(x => x.slice(0, 6)), ...m.old], live = stt(g) === 'live', ok = !T(g.a).as && !T(g.h).as && stand(g.lg)[g.a].n > 0;
    return `${live ? `<div class="note"><b>Juego en curso.</b> El prototipo no guardó el vivo de este juego; mientras, se muestra la previa.</div>` : predictions(g)}${ok ? market(g) + serieBlock(g) + how(g) + matchup(g) + whenScore(g) : serieBlock(g)}
      ${old.length ? `<div class="blk"><h3>Últimos enfrentamientos</h3>${old.slice(0, 3).map(x => h2row(x)).join('')}<button class="more" data-set="tab=h2h" style="display:block;width:100%;text-align:center;margin-top:8px;padding-bottom:0">Ver historial ›</button></div>` : ''}
      <div class="note bbno"><b>Sin abridores ni alineaciones.</b> En béisbol todavía no mostramos lanzadores probables, orden al bat ni estadísticas de jugadores.</div>${info(g)}
      ${live ? '' : `<button class="cta ${gfOn(g) ? 'on' : ''}" data-bb="gf:${g.id}">${gfOn(g) ? '✓ Sigues este juego' : '🔔 Seguir solo este juego'}</button>`}`;
  }

  /* ── Pantalla del juego ── */
  /* ── En vivo ──
     El proveedor da en vivo lo mismo que al final (carreras por entrada, hits y errores), nada más. Lo que aquí se ve de más sale de
     guardar cada lectura: en qué media entrada cayó cada hit, cada error y cada carrera, y cuánto duró cada una.
     La parte alta y la baja se distinguen por las casillas: al empezar la entrada N se llena la casilla N del visitante; la del local
     se llena cuando empieza la baja. En el prototipo, los juegos con vivo son los de la Liga Mexicana del Pacífico leídos el
     2-dic-2026 (bb_medir.py → bb_live_prep.py → bb_live.json): sus lecturas se cuelgan del juego (g.R) y el juego las sigue. */
  let LV = null, LSIG = '', LVW = null; const FL = {};
  function loadLive(d) { LV = d.G.map(x => { const g = BY[x.id]; if (g) g.R = x.R; return g; }).filter(Boolean); MEMO = {}; }
  const dec = s => [...s].map(ch => ch === '.' ? null : ch <= '9' ? +ch : ch.charCodeAt(0) - 87), cnt = a => a.filter(q => q != null).length;
  function lvAt(g) {                 // el juego a la hora del prototipo, reconstruido lectura por lectura
    const t = now(), R = g.R.filter(r => r[0] <= t); if (g._n === R.length) return g._v;
    const v = {st:'sched', segs:[], feed:[]}, ix = {}; let pv = null, cur = null;
    const get = (i, half, tt) => ix[i + '|' + half] || (v.segs.push(ix[i + '|' + half] = {i, half, t0:tt, t1:null, H:[0, 0], C:[0, 0], E:[0, 0]}), ix[i + '|' + half]);
    const lastBat = k => [...v.segs].reverse().find(s => s.half === k || s.half === 2);
    for (const r of R) {
      let late = null;               // el cierre de la media entrada se anota después de lo que llegó en esa misma lectura
      const x = {t:r[0], inn:r[1], c:[dec(r[2]), dec(r[3])], H:[r[4], r[6]], E:[r[5], r[7]], X:[r[8] || 0, r[9] || 0], hasX:r.length > 8}; x.tot = [0, 1].map(k => sum(x.c[k]) + x.X[k]);
      if (x.inn === 0) { pv = x; continue; }
      if (!pv && (x.inn > 1 || x.tot[0] + x.tot[1] + x.H[0] + x.H[1] + x.E[0] + x.E[1] > 0)) { v.part = 1; for (const k of [0, 1]) x.c[k].forEach((q, j) => { if (q != null) get(j + 1, k, null).C[k] = q; }); for (const s of v.segs) s.old = 1; }      // la lectura empezó con el juego en curso
      else if (!pv) { pv = {inn:0, c:[[], []], H:[0, 0], E:[0, 0], X:[0, 0], tot:[0, 0]}; }
      if (x.inn !== 99) { const i = x.inn > 9 ? 'x' : x.inn, half = x.inn > 9 ? 2 : cnt(x.c[1]) < cnt(x.c[0]) ? 0 : 1;
        if (!cur || cur.i !== i || cur.half !== half) { if (cur) { cur.t1 = x.t; late = {t:x.t, k:'half', seg:cur}; } else if (pv) v.feed.push({t:x.t, k:'start'}); cur = get(i, half, x.t); cur.old = 0; if (cur.t0 == null) cur.t0 = x.t; } }
      if (pv) for (const k of [0, 1]) { const dH = x.H[k] - pv.H[k], dE = x.E[k] - pv.E[k]; let dC = 0;
        for (let j = 0; j < 9; j++) { const d = (x.c[k][j] || 0) - (pv.c[k][j] || 0); if (d > 0) { get(j + 1, k, x.t).C[k] += d; dC += d; } }
        if (x.X[k] > pv.X[k]) { get('x', 2, x.t).C[k] += x.X[k] - pv.X[k]; dC += x.X[k] - pv.X[k]; }
        // un hit del equipo que no batea llegó tarde: es de su turno anterior. Un error es del que está a la defensiva.
        if (dH > 0) { const s = cur && (cur.half === k || cur.half === 2) ? cur : lastBat(k) || cur; if (s) s.H[k] += dH; v.feed.push({t:x.t, k:'hit', side:k, n:dH, aft:pv.inn === 99}); }
        if (dE > 0) { const s = cur && (cur.half === 1 - k || cur.half === 2) ? cur : lastBat(1 - k) || cur; if (s) s.E[k] += dE; v.feed.push({t:x.t, k:'err', side:k, n:dE, aft:pv.inn === 99}); }
        if (dC > 0) { v.feed.push({t:x.t, k:'run', side:k, n:dC, as:x.tot[0], hs:x.tot[1]}); v.runT = x.t; v.runS = k; } }
      if (late) v.feed.push(late);
      if (x.inn === 99 && (!pv || pv.inn !== 99)) { if (cur) { cur.t1 = x.t; v.feed.push({t:x.t, k:'half', seg:cur}); } v.feed.push({t:x.t, k:'end', as:x.tot[0], hs:x.tot[1]}); cur = null; }
      pv = x; }
    if (pv && pv.inn !== 0) Object.assign(v, {st:pv.inn === 99 ? 'final' : 'live', inn:pv.inn, cur, c:pv.c, X:pv.X, hasX:pv.hasX, H:pv.H, E:pv.E, tot:pv.tot, upd:pv.t});
    v.segs.sort((a, b) => (a.i === 'x' ? 99 : a.i) - (b.i === 'x' ? 99 : b.i) || a.half - b.half); g._n = R.length; return g._v = v;
  }
  // el mismo juego con la forma de uno terminado, para reutilizar la pizarra, el flujo y la comparación de hits y errores
  const lvG = (g, v) => ({...g, R:null, live:v.st === 'live', ai:v.c[0].slice(0, cnt(v.c[0])), hi:v.c[1].slice(0, cnt(v.c[1])), ax:v.hasX ? v.X[0] : null, hx:v.hasX ? v.X[1] : null, as:v.tot[0], hs:v.tot[1], aH:v.H[0], aE:v.E[0], hH:v.H[1], hE:v.E[1]});
  const segTxt = s => s.half === 2 ? 'Entradas extra' : `${s.half ? 'Baja' : 'Alta'} de la ${s.i}.ª`, segShort = s => s.half === 2 ? 'Extra' : `${s.half ? 'Baja' : 'Alta'} ${s.i}.ª`;
  const flashOf = (g, v) => { const was = FL[g.id], f = v.runT && was !== undefined && was !== v.runT && now() - v.runT < 120 ? v.runS : -1; FL[g.id] = v.runT || 0; return f; };
  /* La onda: en cada media entrada, lo que hizo el equipo al bat. Cada hit suma 1, cada error del rival 1 y cada carrera 2. */
  const pval = (s, k) => s.old ? 2 * s.C[k] : s.H[k] + s.E[1 - k] + 2 * s.C[k];
  function wave(g, v) {
    const live = v.st === 'live', N = 9, hasX = v.segs.some(s => s.i === 'x'), slots = N * 2 + (hasX ? 2 : 0), W = 340, H = 172, L = 10, R = 10, mid = 80, amp = 56, sw = (W - L - R) / slots, A = T(g.a), Hm = T(g.h);
    const bats = s => s.half === 2 ? [0, 1] : [s.half], mx = Math.max(5, ...v.segs.flatMap(s => bats(s).map(k => pval(s, k))));
    let s = ''; for (let i = 0; i < N + (hasX ? 1 : 0); i++) { const x0 = L + sw * 2 * i; if (i) s += `<line class="gl" x1="${x0.toFixed(1)}" x2="${x0.toFixed(1)}" y1="${mid - amp - 10}" y2="${mid + amp + 10}"/>`; s += `<text class="ax" x="${(x0 + sw).toFixed(1)}" y="${H - 5}" text-anchor="middle">${i < N ? i + 1 : 'EE'}</text>`; }
    let humps = '', marks = '', tot = [0, 0], top = null;
    for (const sg of v.segs) for (const k of bats(sg)) { const val = pval(sg, k), slot = sg.i === 'x' ? N * 2 + k : (sg.i - 1) * 2 + k, xc = L + sw * (slot + .5), w = sw * 1.9, x0 = xc - w / 2, x1 = xc + w / 2, dir = k ? 1 : -1, isCur = live && sg === v.cur, col = k ? 'var(--home)' : 'var(--away)';
      tot[k] += val; if (val && (!top || val > top.val)) top = {sg, k, val};
      if (!val) { humps += `<circle cx="${xc.toFixed(1)}" cy="${mid + dir * 9}" r="${isCur ? 3 : 1.8}" fill="${isCur ? col : 'var(--border)'}" class="${isCur ? 'bbcur' : ''}"/>`; continue; }
      const pk = mid + dir * Math.max(9, val / mx * amp), f = n => n.toFixed(1);
      humps += `<path d="M${f(x0)},${mid} C${f(x0 + w * .36)},${mid} ${f(xc - w * .24)},${f(pk)} ${f(xc)},${f(pk)} C${f(xc + w * .24)},${f(pk)} ${f(x1 - w * .36)},${mid} ${f(x1)},${mid} Z" fill="${col}" opacity="${sg.old ? .45 : .92}" class="${isCur ? 'bbcur' : ''}"/>`;
      if (sg.C[k]) { const cy = mid + dir * Math.max(15, val / mx * amp + 2); marks += `<circle cx="${f(xc)}" cy="${f(cy)}" r="6.5" fill="${col}" class="en"/><text class="bbr" x="${f(xc)}" y="${f(cy + 3)}">${sg.C[k]}</text>`; } }
    LVW = {g, v, L, sw, W, N};
    const tx = top ? `<div class="bbkey"><b>${live ? 'La entrada más pesada hasta ahora' : 'La entrada más pesada'}</b>${segTxt(top.sg)}: ${esc(T(top.k ? g.h : g.a).s)} ${top.sg.old ? `anotó ${top.sg.C[top.k]}` : `conectó ${pl(top.sg.H[top.k], 'hit', 'hits')} y anotó ${pl(top.sg.C[top.k], 'carrera', 'carreras')}`}${top.sg.t1 && top.sg.t0 ? ` en ${Math.round((top.sg.t1 - top.sg.t0) / 60)} minutos` : ''}.</div>` : '';
    return `<div class="blk viz"><h3>Ofensiva por entrada</h3>${sidesH(g)}
      <div class="evw" id="bbpw"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Lo que produjo cada equipo al bat en cada media entrada">${s}<line class="zr" x1="${L}" x2="${W - R}" y1="${mid}" y2="${mid}"/>${humps}${marks}</svg><div class="tip" id="bbpt" hidden></div></div>
      <div class="lg nflg"><span><i class="dot" style="background:var(--away)"></i>${esc(A.s)} arriba</span><span><i class="dot" style="background:var(--home)"></i>${esc(Hm.s)} abajo</span><span><i class="dot" style="background:var(--t3)"></i>Carreras de esa media entrada</span></div>${tx}
      ${tot[0] + tot[1] ? `<div class="nfctl"><h4>${live ? 'Quién ha apretado más' : 'Quién apretó más'}</h4><div class="nfseg">${[0, 1].filter(k => tot[k]).map(k => `<i style="flex:${tot[k]};background:var(--${k ? 'home' : 'away'})"></i>`).join('')}</div>
        <div class="nfk">${[0, 1].map(k => `<div><i style="background:var(--${k ? 'home' : 'away'})"></i><span>${esc((k ? Hm : A).s)}</span><b>${tot[k]}</b></div>`).join('')}</div></div>` : ''}
      <div class="cap">Cada hit suma 1, cada error del rival 1 y cada carrera 2, en la media entrada en que ocurrieron. Toca la gráfica para ver el detalle. Solo existe en los juegos seguidos en vivo: los hits por entrada no quedan guardados después.${v.part ? ' La lectura empezó con el juego en curso: de las entradas anteriores solo se conocen las carreras.' : ''}</div></div>`;
  }
  function nowStrip(g, v) {
    const c = v.cur; if (!c) return ''; const k = c.half === 2 ? -1 : c.half, mins = c.t0 && now() - v.upd < 1800 ? Math.max(0, Math.round((now() - c.t0) / 60)) : null;      // sin lecturas nuevas en media hora, no se presume el tiempo
    return `<div class="bbnow"><div><b><i class="${c.half === 1 ? 'dn' : 'up'}"></i>${segTxt(c)}</b><span>${k < 0 ? 'Todas las entradas extra van en una sola casilla' : 'Batea ' + esc(T(k ? g.h : g.a).s)}</span></div>
      <div class="r"><b>${k < 0 ? '' : `${pl(c.H[k], 'hit', 'hits')} · ${pl(c.C[k], 'carrera', 'carreras')}`}</b><span>en esta entrada${mins == null ? '' : ` · ${mins} min`}</span></div></div>`;
  }
  function lvLine(g, v) {            // la pizarra, con la media entrada en curso marcada
    const f = v.st === 'final', c = v.cur, lw = v.tot[0] > v.tot[1], rw = v.tot[1] > v.tot[0];
    const cell = (k, j) => { const q = v.c[k][j], on = c && c.half === k && c.i === j + 1; return `<td class="${q > 0 ? 'hi' : ''} ${on ? 'now' : ''} ${q == null && f && k && j === cnt(v.c[0]) - 1 ? 'x' : ''}">${q == null ? (f && k && j === cnt(v.c[0]) - 1 ? 'X' : '') : q}</td>`; };
    const row = (tid, k, win) => `<tr class="${f && !win ? 'lose' : ''}"><td class="tn">${lg(tid)}${T(tid).a}</td>${Array.from({length:9}, (_, j) => cell(k, j)).join('')}${v.hasX ? `<td class="${v.X[k] > 0 ? 'hi' : ''} ${c && c.half === 2 ? 'now' : ''}">${v.X[k]}</td>` : ''}<td class="tot">${v.tot[k]}</td><td class="he">${v.H[k]}</td><td class="he">${v.E[k]}</td></tr>`;
    return `<div class="ls bbls"><table><tr><th class="tn"></th>${Array.from({length:9}, (_, j) => `<th>${j + 1}</th>`).join('')}${v.hasX ? '<th>EE</th>' : ''}<th class="tot">C</th><th>H</th><th>E</th></tr>${row(g.a, 0, lw)}${row(g.h, 1, rw)}</table></div>`;
  }
  function feedBlk(g, v, c) {        // minuto a minuto: cada cambio entre dos lecturas del proveedor
    const A = [T(g.a), T(g.h)], all = [...v.feed].reverse(), show = c.all ? all : all.slice(0, 10), col = k => `var(--${k ? 'home' : 'away'})`, aft = '<small>Se anotó después del final</small>';
    const row = e => { let ic, tx, cls = '';
      if (e.k === 'run') { ic = `<span class="bbfb" style="background:${col(e.side)}">${e.n}</span>`; tx = `<b>${e.n === 1 ? 'Carrera' : e.n + ' carreras'} de ${esc(A[e.side].s)}</b><small>${A[0].a} ${e.as} – ${e.hs} ${A[1].a}</small>`; }
      else if (e.k === 'hit') { ic = `<span class="bbfb h" style="border-color:${col(e.side)}">H</span>`; tx = `${e.n === 1 ? 'Hit' : e.n + ' hits'} de ${esc(A[e.side].s)}${e.aft ? aft : ''}`; }
      else if (e.k === 'err') { ic = `<span class="bbfb e">E</span>`; tx = `${e.n === 1 ? 'Error' : e.n + ' errores'} de ${esc(A[e.side].s)}${e.aft ? aft : ''}`; }
      else if (e.k === 'half') { const s = e.seg, k = s.half; cls = 'hf'; ic = `<span class="bbfb s">—</span>`; tx = `Termina ${k === 2 ? 'la entrada extra' : `la ${k ? 'baja' : 'alta'} de la ${s.i}.ª`}${k < 2 && !s.old ? `<small>${esc(A[k].s)}: ${pl(s.H[k], 'hit', 'hits')}, ${pl(s.C[k], 'carrera', 'carreras')}${s.t0 ? ` · ${Math.round((s.t1 - s.t0) / 60)} min` : ''}</small>` : ''}`; }
      else if (e.k === 'start') { ic = `<span class="bbfb s">⚾</span>`; tx = '<b>Primer lanzamiento</b>'; }
      else { ic = `<span class="bbfb s">🏁</span>`; tx = `<b>Final</b><small>${esc(A[0].s)} ${e.as}, ${esc(A[1].s)} ${e.hs}</small>`; }
      return `<div class="r ${cls}"><time>${hm(new Date(e.t * 1000).toISOString())}</time>${ic}<div class="tx">${tx}</div></div>`; };
    return `<div class="blk"><h3>Minuto a minuto</h3><div class="bbfd">${show.map(row).join('')}</div>${all.length > show.length ? `<button class="bbmore" data-set="all=1">Ver todo el juego (${all.length})</button>` : ''}
      <div class="cap">Se arma solo, comparando cada lectura del marcador con la anterior. La hora es la de la lectura.</div></div>`;
  }
  function game(c) {
    const g = byId(c.id), f = fin(g), v = g.R && stt(g) === 'live' ? lvAt(g) : null, tabs = f ? [['resumen', 'Resumen'], ['stats', 'Estadísticas'], ['tabla', 'Tabla'], ['h2h', 'Historial']] : [['resumen', v ? 'En vivo' : 'Previa'], ['tabla', 'Tabla'], ['h2h', 'Historial']];
    if (!tabs.some(t => t[0] === c.tab)) c.tab = 'resumen';
    const i = iso(g), p = lp(i), s = serie(g), fol = (k, cls) => T(k).as ? '' : `<button class="fol ${cls} ${folT(k) ? 'on' : ''}" data-bb="fol:${k}" aria-label="Seguir a ${esc(T(k).s)}">${folT(k) ? '✓' : '+'}</button>`;
    const nohay = () => `<div class="note"><b>Lo que todavía no mostramos en vivo:</b> outs, corredores en base, cuenta de bolas y strikes, ni quién lanza y quién batea. El marcador se mueve cada pocos minutos, no jugada por jugada, y algunos hits se anotan cuando ya cambió la media entrada.${v.hasX ? ' En entradas extra todo va en una sola casilla y el juego se da por terminado cuando el marcador deja de moverse.' : ''}</div>`;
    const paneVivo = () => { const G = lvG(g, v); return `${wave(g, v)}${flowChart(G)}${rheBlock(G)}${feedBlk(g, v, c)}${nohay()}`; };
    const pane = {resumen:() => f ? paneResumen(g, c) : v ? paneVivo() : panePrevia(g), stats:() => paneStats(g), tabla:() => paneTabla(g.lg, [g.a, g.h].filter(t => !T(t).as), c), h2h:() => paneH2H(g)}[c.tab]();
    const ttl = `<button class="ttl" data-go="bbl:${g.lg}">${lgi(g.lg)}<span>${LGS[g.lg].n} · ${g.k >= 0 || g.y === B.season ? stageOf(g) + (s && s.post ? ` · Juego ${gameNo(g)}` : '') : `Temporada ${g.y}`}</span></button>`, prof = k => T(k).as ? '' : `data-go="bbt:${k}"`;
    const gt = `<div class="gtabs" role="tablist">${tabs.map(([k, l]) => `<button class="gt" role="tab" data-set="tab=${k}" aria-selected="${c.tab === k}">${l}</button>`).join('')}</div><div class="pane">${pane}</div>`, sx = serieTxt(g);
    const sidew = (k, l) => `<div class="sidew"><button class="side" ${prof(k)}>${lg(k)}<b>${esc(T(k).n)}</b><small>${l}${rec(k) ? ' · ' + rec(k) : ''}</small></button>${fol(k, 'bdg')}</div>`;
    const acts = est => `<button class="ib sm ${gfOn(g) ? 'on' : ''}" data-bb="gf:${g.id}" aria-label="Seguir este juego">${bellIc}</button><button class="ib sm ${est ? 'on' : ''}" data-sheet="bbs:est-${g.id}" aria-label="Modo Estadio">🏟️</button>`;
    if (v) { const G = lvG(g, v), fl = flashOf(g, v), cr = v.cur, est = S.estm[g.id];          // en vivo: el marcador sale de las lecturas; arriba, la campana y el Modo Estadio de siempre
      return `<div class="view" style="${pair(g)}"><div class="top">${backBtn}<div class="tt">${ttl}<div class="mini">${lg(g.a)}<span class="ms"><b>${G.as} – ${G.hs}</b><small class="bblv">${segShort(cr)}</small></span>${lg(g.h)}</div></div>
          ${acts(est)}<button class="ib sm" data-toast="Se comparte el marcador como imagen.">${shareIc}</button></div>
        <div class="scroll">${laRow('bb' + g.id, teamFol(g), 1, est ? `<div class="estp">Modo Estadio · avisos ${est} min después</div>` : '')}
          <div class="hero">${sidew(g.a, 'Visitante')}<div class="mid"><div class="big"><span class="${fl === 0 ? 'bbfl' : ''}">${G.as}</span><span class="d">–</span><span class="${fl === 1 ? 'bbfl' : ''}">${G.hs}</span></div><div class="st lv bbst"><i></i>${segTxt(cr)}</div></div>${sidew(g.h, 'Local')}</div>
          ${sx ? `<div class="bbser">${esc(sx)}</div>` : ''}${nowStrip(g, v)}${lvLine(g, v)}${gt}</div></div>`; }
    if (!f) { const today = dk(g) === todayK(), live = stt(g) === 'live', est = S.estm[g.id], side = (k, l) => `<button class="side" ${prof(k)}>${lg(k)}<b>${esc(T(k).s)}</b><small>${l}<br>${rec(k)}${g.y > B.season ? ' en ' + B.season : ''}</small></button>`;
      return `<div class="view" style="${pair(g)}"><div class="top">${backBtn}<div class="tt">${ttl}<div class="mini">${lg(g.a)}<span class="ms"><b>${hm(i)}</b><small>${today ? 'Hoy' : `${DOWL[p.w]} ${p.d} ${MES[p.m]}`}</small></span>${lg(g.h)}</div></div>
          ${acts(est)}<button class="ib sm" data-toast="Se comparte el juego como imagen.">${shareIc}</button></div>
        <div class="scroll">${laRow('bb' + g.id, teamFol(g), live ? 1 : 0, est ? `<div class="estp">Modo Estadio · avisos ${est} min después</div>` : '', `<div class="whenp"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>${hm(i)} · ${DOWL[p.w]} ${p.d} ${MES[p.m]}${p.y !== kParts(todayK()).y ? ' ' + p.y : ''}</div>`)}
          <div class="hero pre nfh">${fol(g.a, '')}${side(g.a, 'Visitante')}<div class="mid"><div class="vsx">VS</div>${live ? liveB : g.ts - now() > 2 * 86400 ? `<div class="cd">en ${Math.ceil((g.ts - now()) / 86400)} días</div>` : `<div class="cd" data-cd="${g.ts * 1000}">${cdText(g.ts * 1000 - nowMs())}</div>`}</div>${side(g.h, 'Local')}${fol(g.h, '')}</div>${sx ? `<div class="bbser">${esc(sx)}</div>` : ''}${gt}</div></div>`; }
    const lw = g.as > g.hs, rw = g.hs > g.as, ext = extra(g), n = g.ai.length;
    const cell = (v, k, home) => v == null ? (home && k === n - 1 ? '<td class="x">X</td>' : '<td></td>') : `<td class="${v > 0 ? 'hi' : ''}">${v}</td>`;
    const row = (tid, q, x, R, Hh, E, win, home) => `<tr class="${win ? '' : 'lose'}"><td class="tn">${lg(tid)}${T(tid).a}</td>${Array.from({length:n}, (_, k) => cell(q[k], k, home)).join('')}${ext ? `<td class="${x > 0 ? 'hi' : ''}">${x || 0}</td>` : ''}<td class="tot">${R}</td><td class="he">${Hh == null ? '–' : Hh}</td><td class="he">${E == null ? '–' : E}</td></tr>`;
    const ls = `<div class="ls bbls"><table><tr><th class="tn"></th>${Array.from({length:n}, (_, k) => `<th>${k + 1}</th>`).join('')}${ext ? '<th>EE</th>' : ''}<th class="tot">C</th><th>H</th><th>E</th></tr>${row(g.a, g.ai, g.ax, g.as, g.aH, g.aE, lw, 0)}${row(g.h, g.hi, g.hx, g.hs, g.hH, g.hE, rw, 1)}</table></div>`;
    return `<div class="view" style="${pair(g)}"><div class="top">${backBtn}<div class="tt">${ttl}<div class="mini">${lg(g.a)}<span class="ms"><b>${g.as} – ${g.hs}</b><small>Final</small></span>${lg(g.h)}</div></div><button class="ib sm" data-toast="Se comparte el resultado como imagen.">${shareIc}</button></div>
      <div class="scroll"><div class="hero">${sidew(g.a, 'Visitante')}<div class="mid"><div class="big"><span class="${lw ? '' : 'lo'}">${g.as}</span><span class="d">–</span><span class="${rw ? '' : 'lo'}">${g.hs}</span></div><div class="st">Final${ext ? ' · entradas extra' : n < 9 ? ` · ${n} entradas` : ''} · ${p.d} ${MES[p.m]}</div></div>${sidew(g.h, 'Local')}</div>
        ${sx ? `<div class="bbser">${esc(s && s.post ? sx.replace(/^Juego \d+ · /, '') : sx)}</div>` : ''}${ls}${gt}</div></div>`;
  }

  /* ── Equipo: misma estructura que fútbol, NBA y NFL (encabezado, seguir, cifras y pestañas). Sin plantilla: el proveedor no da jugadores. ── */
  const tabsH = (tabs, c) => ptabs(tabs, c).replace('class="ptabs"', 'class="ptabs bbtabs"');
  const folBtn = (key, lab) => `<button class="follow ${S.fo.has(key) ? 'on' : ''}" data-bb="fo:${key}">${S.fo.has(key) ? '✓ Siguiendo' : lab || '+ Seguir'}</button>`;
  const topP = (icon, title) => `<div class="top">${backBtn}<div class="tt"><span class="ttl"></span><div class="mini">${icon}<span class="ms"><b>${esc(title)}</b></span></div></div><span class="ib"></span></div>`;
  function teamX(t) {                // todo lo que se deduce de las pizarras de un equipo
    return memo('tx' + t, () => { const k = T(t).lg, gs = regular(k).filter(g => has(g, t)), z = () => [0, 0];
      const o = {gs, a7:{up:z(), dn:z(), tie:z()}, first:z(), nofirst:z(), come:0, blown:0, wo:0, wod:0, mon:{}, vs:{div:z(), lg:z(), il:z()}, opp:{}, hist:Array.from({length:11}, z), line:[], bw:0, bl:0, ser:{w:0, l:0, s:0, sw:0, swd:0}};
      let d = 0, cw = 0, cl = 0;
      for (const g of gs) { const home = g.h === t, mi = home ? g.hi : g.ai, oi = home ? g.ai : g.hi, my = home ? g.hs : g.as, th = home ? g.as : g.hs, w = my > th, ix = w ? 0 : 1, op = home ? g.a : g.h, tl = timeline(g), leads = tl.ev.map(e => home ? -e.lead : e.lead);
        const cut = g.ai.length >= 9 ? 7 : Math.max(1, g.ai.length - 2), l7 = sum(mi.slice(0, cut)) - sum(oi.slice(0, cut)); o.a7[l7 > 0 ? 'up' : l7 < 0 ? 'dn' : 'tie'][ix]++;
        const e1 = tl.ev.find(x => x.r && x.half < 2); if (e1) o[(e1.half === 1) === home ? 'first' : 'nofirst'][ix]++;
        if (w && Math.max(0, ...leads.map(v => -v)) >= 3) o.come++; if (!w && Math.max(0, ...leads) >= 3) o.blown++; if (walkoff(g)) o[home ? 'wo' : 'wod']++;
        const m = lp(iso(g)).m; (o.mon[m] = o.mon[m] || z())[ix]++; (o.opp[op] = o.opp[op] || z())[ix]++; o.hist[Math.min(my, 10)][ix]++;
        o.vs[T(op).conf !== T(t).conf ? 'il' : k === 'mlb' && T(op).div === T(t).div ? 'div' : 'lg'][ix]++;
        d += w ? 1 : -1; o.line.push(d); if (w) { cw++; cl = 0; } else { cl++; cw = 0; } o.bw = Math.max(o.bw, cw); o.bl = Math.max(o.bl, cl); }
      for (const s of B.SR) { if (s[0] !== 'r' || s.length < 3) continue; const f = byId(s[1]); if (!has(f, t)) continue; const l = s.slice(1).map(byId); if (l.some(open)) continue; const pd = l.filter(fin), mw = pd.filter(x => won(x) === t).length, ow = pd.length - mw; if (!pd.length) continue;
        o.ser[mw > ow ? 'w' : ow > mw ? 'l' : 's']++; if (pd.length >= 3 && ow === 0) o.ser.sw++; if (pd.length >= 3 && mw === 0) o.ser.swd++; }
      return o; });
  }
  const postOf = t => memo('po' + t, () => B.SR.map(s => ({kind:s[0], g:byId(s[1])})).filter(x => x.kind !== 'r' && x.kind !== 'asg' && has(x.g, t) && vis(x.g)).map(x => serie(x.g)));
  function matchCard(g) {
    const f = fin(g), i = iso(g), p = lp(i), sx = serieTxt(g);
    return `<button class="pc mcard" data-go="bbg:${g.id}"><div class="mtop"><span class="chip">${stageOf(g)}</span><span>${DOWL[p.w]} ${p.d} ${MES[p.m]}${p.y !== kParts(todayK()).y ? ' ' + p.y : ''}${f ? '' : ' · ' + hm(i)}</span></div>
      <div class="mrow2"><div class="mt">${lg(g.a)}<b>${esc(T(g.a).s)}</b></div><div class="msc">${f ? `${g.as}<i>–</i>${g.hs}` : stt(g) === 'live' ? liveB : '<em>VS</em>'}</div><div class="mt">${lg(g.h)}<b>${esc(T(g.h).s)}</b></div></div>${sx ? `<div class="vn bbsx">${esc(sx)}</div>` : ''}</button>`;
  }
  const rkm = (l, v, n, tot) => `<div class="rkm"><div class="h"><span>${l}</span><b>${v}</b>${rkTag(n, tot)}</div><div class="t"><i class="${n <= tot / 3 ? 'hi' : n > tot * 2 / 3 ? 'lo' : ''}" style="width:${(tot + 1 - n) / tot * 100}%"></i></div></div>`;
  const wlBar = (l, r) => { const n = r[0] + r[1]; return `<div class="bbwl"><div class="h"><span>${l}</span><b>${r[0]}-${r[1]}</b><em>${n ? pct3(r[0], r[1]) : '—'}</em></div><div class="t"><i style="width:${n ? r[0] / n * 100 : 0}%"></i></div></div>`; };
  function seasonLine(t, x) {        // la temporada juego a juego: cuántos juegos por encima o por debajo de .500
    const l = x.line; if (l.length < 5) return ''; const W = 340, H = 120, L = 26, R = 34, Tp = 10, Bt = 16, mx = Math.max(4, ...l.map(Math.abs)), mid = Tp + (H - Tp - Bt) / 2, amp = (H - Tp - Bt) / 2, X = i => L + (W - L - R) * i / l.length, Y = v => mid - v / mx * amp, id = 'bbs' + t;
    const pts = [[X(0), Y(0)], ...l.map((v, i) => [X(i + 1), Y(v)])], line = pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' '), area = `${X(0)},${mid} ${line} ${X(l.length)},${mid}`, end = l[l.length - 1], hiV = Math.max(...l), loV = Math.min(...l), hiI = l.indexOf(hiV), loI = l.indexOf(loV);
    return `<div class="blk viz"><h3>La temporada, juego a juego</h3><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Juegos por encima o por debajo de .500 a lo largo de la temporada"><defs><clipPath id="${id}a"><rect x="0" y="0" width="${W}" height="${mid}"/></clipPath><clipPath id="${id}b"><rect x="0" y="${mid}" width="${W}" height="${H - mid}"/></clipPath></defs>
        <text class="ax" x="${L - 5}" y="${Y(mx) + 3}" text-anchor="end">+${mx}</text><text class="ax" x="${L - 5}" y="${Y(-mx) + 3}" text-anchor="end">−${mx}</text><text class="ax" x="${L - 5}" y="${mid + 3}" text-anchor="end">.500</text>
        <polygon points="${area}" fill="var(--emerald)" opacity=".18" clip-path="url(#${id}a)"/><polygon points="${area}" fill="var(--live)" opacity=".18" clip-path="url(#${id}b)"/><line class="zr" x1="${L}" x2="${W - R}" y1="${mid}" y2="${mid}"/>
        <polyline class="ln" points="${line}" stroke="var(--emerald)" clip-path="url(#${id}a)"/><polyline class="ln" points="${line}" stroke="var(--live)" clip-path="url(#${id}b)"/><circle cx="${X(l.length)}" cy="${Y(end)}" r="3.5" fill="var(${end >= 0 ? '--emerald' : '--live'})"/>
        <text class="ax el" x="${X(l.length) + 6}" y="${Y(end) + 3.5}">${end > 0 ? '+' : end < 0 ? '−' : ''}${Math.abs(end)}</text><text class="ax" x="${L}" y="${H - 3}">Juego 1</text><text class="ax" x="${W - R}" y="${H - 3}" text-anchor="end">Juego ${l.length}</text></svg>
      <div class="cap">Juegos ganados menos perdidos.${hiV > 0 ? ` Su punto más alto fue +${hiV} (juego ${hiI + 1}).` : ''}${loV < 0 ? ` El más bajo, −${-loV} (juego ${loI + 1}).` : ''}</div></div>`;
  }
  function team(c) {
    const t = c.id, tm = T(t), k = tm.lg, st = stand(k)[t], x = teamX(t), tot = teamsOf(k).length, tabs = [['resumen', 'Resumen'], ['juegos', 'Juegos'], ['nums', 'Números'], ['tabla', 'Tabla']]; if (!tabs.some(y => y[0] === c.tab)) c.tab = 'resumen';
    const all = teamGames(t), done = all.filter(fin), up = all.filter(open), nx27 = up.length ? null : ALL.find(g => has(g, t) && g.ts > now() && vis(g)), rl = st.n ? raceLine(t) : null, ch = champ(k), po = postOf(t), cap = s => s[0].toUpperCase() + s.slice(1);
    let pane = '';
    if (c.tab === 'resumen') { const sd = seeds(k, tm.conf), lmp = k === 'lmp', mini = k === 'mlb' ? teamsOf(k).filter(y => T(y).conf === tm.conf && T(y).div === tm.div).map(y => stand(k)[y]).sort(byPct) : sd.order, dif = st.inF.map((v, i) => v - st.inA[i]), hi = Math.max(...dif), lo = Math.min(...dif), l10 = st.res.slice(-10);
      const poCard = po.length ? `<div class="pc"><div class="pch up"><b>Su postemporada</b><span>${ch && ch.win === t ? '🏆 Campeón' : ''}</span></div>${po.map(s => { const op = s.a === t ? s.b : s.a, mw = s.a === t ? s.wa : s.wb, ow = s.a === t ? s.wb : s.wa;
        return `<div class="bbsr"><div class="tr ${s.win === t ? 'w' : ''}">${lg(op)}<span>${KIND[s.kind]} · ${esc(T(op).s)}</span><small>${s.over ? (s.win === t ? (s.inc ? 'Avanzó' : 'Ganó') : s.inc ? 'Eliminado' : 'Perdió') : 'En curso'}</small><b>${s.inc ? '' : `${mw}–${ow}`}</b></div><div class="bbsg sm">${s.show.map((y, n) => chip(y, n, null, t)).join('')}</div></div>`; }).join('')}</div>` : '';
      pane = `${done.length ? `<div class="slabel">Último juego</div>${matchCard(done[done.length - 1])}` : ''}${up.length ? `<div class="slabel">Próximo juego</div>${matchCard(up[0])}` : nx27 ? `<div class="slabel">Próximo juego · temporada ${nx27.y}</div>${matchCard(nx27)}` : ''}${poCard}
        ${st.n ? `<div class="pc"><div class="pch"><b>Forma reciente</b><span>${l10.filter(r => r === 'g').length}-${l10.filter(r => r === 'p').length} en los últimos ${l10.length}</span></div><div class="pcb"><span class="fb">${l10.map(r => `<i class="${r}">${r.toUpperCase()}</i>`).join('')}</span></div></div>
        ${seasonLine(t, x)}
        <button class="pc" data-set="tab=tabla"><div class="pch"><b>En la tabla</b><em>${k === 'mlb' ? `${CONF[tm.conf]} · ${tm.div}` : lmp ? 'Puntos de las dos vueltas' : CONF[tm.conf]}</em></div><table class="mini"><tr><th>#</th><th>Equipo</th><th>G</th><th>P</th><th>%</th><th>${lmp ? 'Pts' : 'JD'}</th></tr>${mini.map((z, n) => `<tr class="${z.t === t ? 'me' : ''}"><td>${n + 1}</td><td class="tn"><span>${lg(z.t)}${esc(T(z.t).s)}</span></td><td>${z.w}</td><td>${z.l}</td><td>${pct3(z.w, z.l)}</td><td>${lmp ? `<b>${fpt(z.pts)}</b>` : gbTxt(gb(z, mini[0]))}</td></tr>`).join('')}</table>
          <div class="race"><span class="rt ${rl[0]}">${rl[1]}</span>${rl[2]}</div><div class="more">Ver tabla completa ›</div></button>
        <div class="pc"><div class="pch"><b>Carreras por entrada</b><span>totales de la temporada</span></div><div class="pcb">${innGrid([['A favor', st.inF, st.n, 'var(--emerald)'], ['En contra', st.inA, st.n, 'var(--live)']])}
          <div class="bbhg df"><div class="rw"><span>Diferencia</span>${dif.map(v => `<i class="${v === hi ? 'up' : v === lo ? 'dn' : ''}">${v > 0 ? '+' : ''}${v}</i>`).join('')}</div></div><div class="cap">Su mejor entrada es la ${dif.indexOf(hi) + 1}.ª; la peor, la ${dif.indexOf(lo) + 1}.ª.</div></div></div>
        <div class="pc"><div class="pch"><b>Ataque</b><span>por juego · lugar entre ${tot}</span></div><div class="pcb">${rkm('Carreras', f1(pg(st, 'rf')), rk(t, 'rf'), tot)}${st.hn ? rkm('Hits', f1(st.h / st.hn), rk(t, 'h'), tot) + rkm('Carreras por cada hit', f2(st.rf / (st.h || 1)), rk(t, 'rph'), tot) : ''}</div></div>
        <div class="pc"><div class="pch"><b>Pitcheo y defensa</b><span>lo que permite · lugar entre ${tot}</span></div><div class="pcb">${rkm('Carreras permitidas', f1(pg(st, 'ra')), rk(t, 'ra'), tot)}${rkm('Blanqueadas', st.sho, rk(t, 'sho'), tot)}${st.hn ? rkm('Errores', f2(st.e / st.hn), rk(t, 'e'), tot) : ''}${rkm('Diferencia de carreras', (st.rf - st.ra > 0 ? '+' : '') + (st.rf - st.ra), rk(t, 'dif'), tot)}</div>
          <div class="cap" style="padding:0 14px 12px;margin:0">La barra llena es el 1.º de ${tot}. En carreras permitidas y errores, menos es mejor.</div></div>
        <div class="pc"><div class="pch"><b>Cuando el juego se aprieta</b></div><div class="pcb">${wlBar('Juegos de una carrera', [st.r1w, st.r1l])}${wlBar('Entradas extra', [st.xw, st.xl])}${wlBar('Ganando después de la 7.ª', x.a7.up)}${wlBar('Perdiendo después de la 7.ª', x.a7.dn)}
          <div class="tiles c4" style="margin-top:12px">${tile(x.come, 'Remontadas')}${tile(x.blown, 'Ventajas perdidas')}${tile(x.wo, 'Dejó en el terreno')}${tile(x.wod, 'Lo dejaron')}</div><div class="cap">Remontada: ganó tras ir perdiendo por 3 o más. Ventaja perdida: perdió tras ir ganando por 3 o más. Lo que pasa después de la 7.ª habla del relevo.</div></div></div>` : ''}
        <div class="pc"><div class="pch"><b>Información</b></div><div class="pcb">${kv('Liga', LGS[k].full)}${k === 'lmp' ? '' : kv(k === 'mlb' ? 'División' : 'Zona', k === 'mlb' ? `${CONF[tm.conf]} · ${tm.div}` : tm.conf)}${tm.ven ? kv('Estadio', esc(tm.ven)) : ''}${tm.city ? kv('Ciudad', esc(tm.city)) : ''}${st.n ? kv('En casa', `${st.hw}-${st.hl}`) + kv('De visitante', `${st.aw}-${st.al}`) : ''}</div></div>`;
    } else if (c.tab === 'juegos') { const months = [...new Set(all.map(g => lp(iso(g)).m))], curM = lp(new Date(nowMs()).toISOString()).m, def = months.includes(curM) && inSeason(k) ? curM : months[months.length - 1], m = c.mon != null && months.includes(+c.mon) ? +c.mon : def, list = all.filter(g => lp(iso(g)).m === m);
      const groups = []; for (const g of list) { const last = groups[groups.length - 1]; if (last && last.k === g.k && g.k >= 0) last.gs.push(g); else groups.push({k:g.k, gs:[g]}); }
      const mon = x.mon[m] || [0, 0];
      pane = `<div class="pills bbmon">${months.map(y => `<button class="pill" data-set="mon=${y}" aria-pressed="${y === m}">${cap(MFULL[y])}</button>`).join('')}</div>
        <div class="pc"><div class="pch up"><b>${cap(MFULL[m])}</b><span>${mon[0] + mon[1] ? `${mon[0]}-${mon[1]} en temporada regular` : ''}</span></div>${groups.map(gr => { const g0 = gr.gs[0], s = serie(g0), op = g0.a === t ? g0.h : g0.a, home = g0.h === t, mw = s ? (s.a === t ? s.wa : s.wb) : 0, ow = s ? (s.a === t ? s.wb : s.wa) : 0;
          const res = !s || s.gs.length < 2 ? '' : s.over ? (s.inc ? '' : mw > ow ? `ganó la serie ${mw}–${ow}` : ow > mw ? `perdió la serie ${mw}–${ow}` : `serie dividida ${mw}–${ow}`) : mw + ow ? `serie ${mw}–${ow}` : '';
          return `<div class="nfgh">${lg(op)}${s && s.post ? KIND[s.kind] + ' · ' : ''}${home ? 'vs' : 'en'} ${esc(T(op).s)}${res ? `<span class="sp1"></span><span class="${s.over ? (mw > ow ? 'up' : ow > mw ? 'dn' : '') : ''}">${res}</span>` : ''}</div>${gr.gs.map(g => gameRow(g, t)).join('')}`; }).join('')}</div>`;
    } else if (c.tab === 'nums') { if (!st.n) pane = `<div class="note">Aún no hay juegos de temporada regular.</div>`; else { const py = Math.pow(st.rf, 1.83) / (Math.pow(st.rf, 1.83) + Math.pow(st.ra, 1.83)), pw = Math.round(py * st.n), luck = st.w - pw, hmx = Math.max(...x.hist.map(h => h[0] + h[1]), 1), addR = l => l.reduce((a, h) => [a[0] + h[0], a[1] + h[1]], [0, 0]), four = addR(x.hist.slice(4)), three = addR(x.hist.slice(0, 4));
      const mons = Object.keys(x.mon).map(Number).sort((a, b) => a - b), mmx = Math.max(...mons.map(m => x.mon[m][0] + x.mon[m][1])), opps = Object.entries(x.opp).map(([o, r]) => [+o, r]).filter(o => o[1][0] + o[1][1] >= 3), best = [...opps].sort((a, b) => b[1][0] / (b[1][0] + b[1][1]) - a[1][0] / (a[1][0] + a[1][1]) || b[1][0] - a[1][0]), rivals = k === 'mlb' ? opps.filter(o => T(o[0]).div === tm.div && T(o[0]).conf === tm.conf) : [];
      const oppRow = ([o, r]) => `<button class="lrow" data-go="bbt:${o}">${lg(o)}<span class="tx"><b>${esc(T(o).s)}</b></span><span class="val">${r[0]}-${r[1]}</span></button>`;
      const stack = (r, h, lab, top) => `<div><small>${top}</small><span style="height:${h}%"><i class="l" style="flex:${r[1]}"></i><i class="w" style="flex:${r[0]}"></i></span><b>${lab}</b></div>`;
      pane = `<div class="tiles c2">${tile(`${st.w}-${st.l}`, 'Récord')}${tile(`${pw}-${st.n - pw}`, 'Récord que sugieren sus carreras')}${tile(x.bw, 'Mejor racha ganadora')}${tile(x.bl, 'Peor racha perdedora')}</div>
        <div class="cap" style="margin:-2px 2px 0">${luck === 0 ? 'Ganó justo lo que sus carreras sugieren.' : `Ganó ${Math.abs(luck)} ${Math.abs(luck) === 1 ? 'juego' : 'juegos'} ${luck > 0 ? 'más' : 'menos'} de lo que sugieren sus ${st.rf} carreras anotadas y ${st.ra} permitidas.`}</div>
        <div class="pc"><div class="pch"><b>Series</b><span>temporada regular</span></div><div class="pcb"><div class="tiles c3">${tile(x.ser.w, 'Ganadas')}${tile(x.ser.l, 'Perdidas')}${tile(x.ser.s, 'Divididas')}</div><div class="vs" style="margin-top:8px"><b>${x.ser.sw}</b><span>Barridas a favor / en contra</span><b>${x.ser.swd}</b></div></div></div>
        <div class="blk viz"><h3>Mes a mes</h3><div class="bbmo">${mons.map(m => { const r = x.mon[m]; return stack(r, (r[0] + r[1]) / mmx * 100, MES[m], `${r[0]}-${r[1]}`); }).join('')}</div><div class="lg" style="margin-top:8px"><span><i style="background:var(--emerald)"></i>Ganados</span><span><i style="background:var(--border)"></i>Perdidos</span></div></div>
        <div class="pc"><div class="pch"><b>Dónde y contra quién</b></div><div class="pcb">${wlBar('En casa', [st.hw, st.hl])}${wlBar('De visitante', [st.aw, st.al])}${k === 'mlb' ? wlBar('Contra su división', x.vs.div) + wlBar(`Resto de la ${CONF[tm.conf]}`, x.vs.lg) + wlBar('Interligas', x.vs.il) : k === 'lmp' ? [0, 1].map(v => { const z = vuelta(k, v).st[t]; return z.n ? wlBar(VN[v], [z.w, z.l]) : ''; }).join('') : wlBar(`Contra la ${CONF[tm.conf]}`, x.vs.lg) + wlBar(`Contra la ${CONF[tm.conf === 'Norte' ? 'Sur' : 'Norte']}`, x.vs.il)}${wlBar('Cuando anota primero', x.first)}${wlBar('Cuando le anotan primero', x.nofirst)}</div></div>
        <div class="blk viz"><h3>Cuántas carreras anota</h3><div class="bbmo rh">${x.hist.map((h, i) => stack(h, (h[0] + h[1]) / hmx * 100, i === 10 ? '10+' : i, h[0] + h[1] || '')).join('')}</div>
          <div class="vs" style="margin-top:10px"><b>${three[0]}-${three[1]}</b><span>Con 3 o menos / con 4 o más</span><b>${four[0]}-${four[1]}</b></div><div class="cap">Cada barra es cuántos juegos terminó con esas carreras; en verde, los que ganó.</div></div>
        ${rivals.length ? `<div class="pc"><div class="pch up"><b>Contra los de su división</b></div>${rivals.sort((a, b) => b[1][0] - a[1][0]).map(oppRow).join('')}</div>` : ''}
        ${best.length > 4 ? `<div class="pc"><div class="pch up"><b>Su mejor y su peor rival</b><span>3 juegos o más</span></div>${oppRow(best[0])}${oppRow(best[best.length - 1])}</div>` : ''}`; }
    } else pane = paneTabla(k, [t], c);
    return `<div class="view">${topP(lg(t), tm.s)}<div class="scroll"><div class="phero"><div class="lbox xl bblb">${lg(t)}</div><h2 class="big">${esc(tm.n)}</h2><div class="aff"><button data-go="bbl:${k}">${lgi(k)}${LGS[k].n}</button><span>· ${k === 'mlb' ? `${CONF[tm.conf]} · ${tm.div}` : k === 'lmp' ? `Temporada ${sl(k)}` : CONF[tm.conf]}</span></div>${ch && ch.win === t ? `<div class="bbch">🏆 Campeón ${sl(k)}</div>` : ''}
        ${tm.alt ? `<div class="tseg sm bbclub" role="tablist" aria-label="Sus dos ligas">${[t, tm.alt].sort((a, b) => inSeason(T(b).lg) - inSeason(T(a).lg)).map(y => `<button role="tab" data-bb="club:${y}" aria-pressed="${y === t}">${LGS[T(y).lg].n} · ${sl(T(y).lg)}</button>`).join('')}</div>` : ''}
        ${strip(k === 'lmp' ? [[st.n ? `${st.w}-${st.l}` : '—', 'Récord'], [st.n ? ord(placeOf(t)) : '—', 'Tabla general'], [st.n ? fpt(st.pts) : '—', 'Puntos']] : [[st.n ? `${st.w}-${st.l}` : '—', 'Récord'], [st.n ? ord(placeOf(t)) : '—', CONF[tm.conf].replace('Liga ', 'L. ')], [st.stk || '—', 'Racha']])}<div class="rvrow">${folBtn(fk(t))}${rvBtn(fk(t))}</div></div>${tabsH(tabs, c)}<div class="pane p2">${pane}</div></div></div>`;
  }

  /* ── Liga: clasificación, postemporada, números y equipos ── */
  function bracket(k) {
    const order = k === 'mlb' ? ['ws', 'cs', 'ds', 'wc'] : k === 'lmp' ? ['q3', 'q2', 'q1'] : ['p4', 'p3', 'p2', 'p1'], all = B.SR.map(s => ({kind:s[0], g:byId(s[1])})).filter(x => x.g.lg === k && order.includes(x.kind) && vis(x.g)), ch = champ(k);
    const one = x => { const s = serie(x.g), row = (t, w) => `<button class="tr ${(s.win || s.lead) === t ? 'w' : ''}" data-go="bbt:${t}">${lg(t)}<span>${esc(T(t).s)}</span><small>${rec(t)}</small><b>${w}</b></button>`;
      return `<div class="bbsr"><div class="tm2">${row(s.a, s.wa)}${row(s.b, s.wb)}</div><div class="bbsg sm">${s.show.map((y, n) => chip(y, n, null, s.win || s.lead)).join('')}</div>
        ${s.inc ? `<div class="cap" style="margin-top:6px">Faltan marcadores de esta serie; avanzó ${esc(T(s.win).s)}.</div>` : ''}</div>`; };
    let h = ch ? `<div class="gpc sov bbo" style="margin:0;width:100%"><button class="chm t" data-go="bbt:${ch.win}" style="margin-top:0"><span class="lg">${lg(ch.win)}</span><span class="tx"><small>🏆 Campeón ${sl(k)}</small><b>${esc(T(ch.win).n)}</b><span>${KIND[ch.kind]} · ${Math.max(ch.wa, ch.wb)}–${Math.min(ch.wa, ch.wb)}</span></span></button></div>` : '';
    h += order.map(kd => { const l = all.filter(x => x.kind === kd); return l.length ? `<div class="pc"><div class="pch up"><b>${KIND[kd]}</b><span>al mejor de ${BEST[kd]}</span></div>${l.map(one).join('')}</div>` : ''; }).join('');
    if (!regOver(k)) { const confs = CONFS[k], mu = (a, b) => `<div class="bbsr"><div class="tm2">${[a, b].map(s => `<button class="tr w" data-go="bbt:${s[1].t}">${lg(s[1].t)}<span>${esc(T(s[1].t).s)}</span><small>${k === 'lmp' ? fpt(s[1].pts) + ' pts' : `${s[1].w}-${s[1].l}`}</small><b class="sd">${s[0]}.º</b></button>`).join('')}</div></div>`;
      if (k === 'lmp' && !general(k).v1.started) return h + `<div class="note"><b>La temporada ${sl(k)} aún no empieza.</b> Los playoffs se juegan en enero, con los ocho equipos con más puntos.</div>`;
      if (k === 'lmp') { const o = general(k).l, S2 = n => [n, o[n - 1]];
        return h + `<div class="note"><b>Los playoffs aún no empiezan.</b> Así quedarían los cruces si la temporada regular terminara hoy.</div>
          <div class="pc"><div class="pch up"><b>${KIND.q1}</b><span>al mejor de 7</span></div>${mu(S2(1), S2(8))}${mu(S2(2), S2(7))}${mu(S2(3), S2(6))}${mu(S2(4), S2(5))}</div>
          <div class="cap">Pasan los ocho con más puntos; los cuatro primeros abren en casa. Después vienen la semifinal y la Serie Final, también al mejor de 7. El campeón va a la Serie del Caribe.</div>`; }
      h += `<div class="note"><b>La postemporada aún no empieza.</b> Así quedarían los cruces si la temporada regular terminara hoy.</div>` + confs.map(cf => { const o = seeds(k, cf).order, S2 = n => [n, o[n - 1]];
        return `<div class="pc"><div class="pch up"><b>${CONF[cf]}</b><span>${k === 'mlb' ? 'Serie de Comodines' : 'Primer Playoff'}</span></div>${k === 'mlb' ? `<div class="bbbye">Descansan: <b>${esc(T(o[0].t).s)}</b> (1.º) y <b>${esc(T(o[1].t).s)}</b> (2.º)</div>${mu(S2(3), S2(6))}${mu(S2(4), S2(5))}` : mu(S2(1), S2(6)) + mu(S2(2), S2(5)) + mu(S2(3), S2(4))}</div>`; }).join(''); }
    return h + (all.length ? `<div class="cap">Las rondas se ordenan por fechas y cruces.</div>` : '');
  }
  function numbers(k) {              // la temporada regular en números, todo calculado con las pizarras
    const reg = regular(k), N = leagueNums(k), n = N.n; if (!n) return `<div class="note">Aún no hay juegos de temporada regular.</div>`;
    const runs = N.rpg * n, inn = Array(9).fill(0); for (const g of reg) { g.ai.forEach((v, i) => { inn[i] += v || 0; }); g.hi.forEach((v, i) => { inn[i] += v || 0; }); } const mx = Math.max(...inn), bi = inn.indexOf(mx);
    const first = reg.filter(g => { const e = timeline(g).ev.find(x => x.r); return e && e.half < 2 && ((e.half === 1) === (g.hs > g.as)); }).length;
    const come = reg.filter(g => { const hwn = g.hs > g.as; return Math.max(0, ...timeline(g).ev.map(e => hwn ? e.lead : -e.lead)) >= 3; }).length;
    const st = stand(k), top = (fn, low) => teamsOf(k).map(t => st[t]).sort((a, b) => low ? fn(a) - fn(b) : fn(b) - fn(a))[0];
    const ldr = (lab, s, v) => `<button class="lrow" data-go="bbt:${s.t}">${lg(s.t)}<span class="tx"><b>${esc(T(s.t).s)}</b><small>${lab}</small></span><span class="val">${v}</span></button>`;
    const a = top(RK.rf[0]), b = top(RK.ra[0], true), c = top(RK.h[0]), d = top(RK.e[0], true), e = top(RK.r1[0]), f = top(RK.sho[0]), g2 = top(s => s.hw / ((s.hw + s.hl) || 1)), h = top(s => s.aw / ((s.aw + s.al) || 1));
    return `<div class="tiles c3">${tile(n.toLocaleString('es-MX'), 'Juegos')}${tile(f1(N.rpg), 'Carreras por juego')}${tile(f1(N.hpg), 'Hits por juego')}${tile(Math.round(N.hw / n * 100) + '%', 'Gana el local')}${tile(Math.round(N.one / n * 100) + '%', 'Por una carrera')}${tile(Math.round(first / n * 100) + '%', 'Gana quien anota primero')}${tile(N.ext, 'Con entradas extra')}${tile(N.sho, 'Blanqueadas')}${tile(N.wo, 'Dejados en el terreno')}</div>
      <div class="blk viz"><h3>En qué entrada cae la carrera</h3><div class="bbin">${inn.map((v, i) => `<div class="${i === bi ? 'on' : ''}"><small>${Math.round(v / runs * 100)}%</small><i style="height:${v / mx * 100}%"></i><b>${i + 1}</b></div>`).join('')}</div><div class="cap">Parte de todas las carreras de la temporada que se anotó en cada entrada. La ${bi + 1}.ª es la más productiva. En ${pl(come, 'juego', 'juegos')} ganó un equipo que perdía por 3 o más.</div></div>
      <div class="pc"><div class="pch up"><b>Los mejores equipos en…</b><span>temporada regular</span></div>${ldr('Carreras por juego', a, f1(pg(a, 'rf')))}${ldr('Menos carreras permitidas por juego', b, f1(pg(b, 'ra')))}${c.hn ? ldr('Hits por juego', c, f1(c.h / c.hn)) + ldr('Menos errores por juego', d, f2(d.e / d.hn)) : ''}${ldr('Juegos de una carrera', e, `${e.r1w}-${e.r1l}`)}${ldr('Blanqueadas a favor', f, f.sho)}${ldr('En casa', g2, `${g2.hw}-${g2.hl}`)}${ldr('De visitante', h, `${h.aw}-${h.al}`)}</div>
      <div class="cap">Por ahora sin líderes de bateo ni de pitcheo: en béisbol todavía no mostramos estadísticas individuales.</div>`;
  }
  function league(c) {
    if (c.ss) return BBH.league(c);          // una temporada anterior: bbh.js
    const k = c.lg, L = LGS[k], tabs = [['tabla', 'Clasificación'], ['post', POST(k)], ['nums', 'Números'], ['equipos', 'Equipos']]; if (!tabs.some(x => x[0] === c.tab)) c.tab = 'tabla';
    const ch = champ(k), st = stand(k), confs = CONFS[k], ord2 = k === 'lmp' ? (a, b) => general(k).l.indexOf(a) - general(k).l.indexOf(b) : byPct;
    const pane = c.tab === 'tabla' ? paneTabla(k, [], c) : c.tab === 'post' ? bracket(k) : c.tab === 'nums' ? numbers(k)
      : (k === 'mlb' ? confs.flatMap(cf => ['Este', 'Central', 'Oeste'].map(d => [`${CONF[cf]} · ${d}`, teamsOf(k).filter(t => T(t).conf === cf && T(t).div === d)])) : confs.map(cf => [k === 'lmp' ? 'Por lugar en la tabla de puntos' : CONF[cf], teamsOf(k).filter(t => T(t).conf === cf)]))
        .map(([lab, l]) => `<div class="pc pad"><h4>${lab}</h4><div class="tiles ${k === 'mlb' ? 'c5' : 'c4'}">${l.map(t => st[t]).sort(ord2).map(s => `<button class="tile tm3" data-go="bbt:${s.t}">${lg(s.t)}<b>${esc(T(s.t).s)}</b><span>${s.w}-${s.l}</span></button>`).join('')}</div></div>`).join('');
    return `<div class="view">${topP(lgi(k), L.n)}<div class="scroll"><div class="phero"><div class="lbox xl">${lgi(k)}</div><h2 class="xl">${L.full}</h2><div class="aff"><span>${L.fl} ${L.country} ·</span>${BBH.pill(c)}</div>
        ${strip([[teamsOf(k).length, 'Equipos'], [regular(k).length.toLocaleString('es-MX'), 'Juegos jugados'], [ch ? T(ch.win).a : inSeason(k) ? 'En curso' : '—', ch ? 'Campeón' : 'Temporada']])}${folBtn(L.fo, 'Seguir liga')}</div>${tabsH(tabs, c)}<div class="pane p2">${pane}</div></div></div>`;
  }

  /* ── Lo común a todos los deportes: Favoritos, Siguiendo y Modo Estadio (las notificaciones se declaran en load) ── */
  const fav = () => B ? ALL.filter(g => (S.fo.has('bbg' + g.id) || (teamFol(g) && !S.bgm.has(g.id))) && vis(g)).map(g => { const st = stt(g); return {sp:'bb', t:g.ts * 1000, st:st === 'sched' || st === 'live' ? st : 'final', g}; }) : [];
  const favCard = x => { const g = x.g, only = !teamFol(g);
    return card(g, `<div class="mc-meta"><span>${SPI.bb}</span>${LGS[g.lg].n} · ${g.k >= 0 || g.y === B.season ? stageOf(g) : 'Temporada ' + g.y}${only ? '<span class="why">Sigues este juego</span>' : ''}${S.estm[g.id] ? `<span class="estc" style="margin-left:${only ? '6px' : 'auto'}">🏟️ ${S.estm[g.id]} min</span>` : ''}</div>`); };
  const POPO = ['LAD', 'NYY', 'CUL', 'HMO', 'MEX', 'JAL', 'MZT', 'HOU', 'MTY', 'OBR', 'TIJ', 'MXL', 'SD', 'BOS', 'GSV', 'MOC', 'NAV', 'NAY', 'TOR', 'NYM', 'CHC', 'SF', 'ATL'];          // orden de ejemplo para México; en la app sale de cuánta gente sigue a cada equipo
  function catalog() {               // lo que se puede seguir de béisbol: los equipos de MLB, LMB y LMP, las tres ligas y juegos sueltos
    if (!B) return [];
    /* Un club que juega en dos ligas (Charros) aparece una sola vez y abre el perfil de la liga que está en temporada.
       «tag» es la liga: en la bienvenida va bajo el nombre, para distinguir a los equipos de México y de Estados Unidos
       (y a los dos Algodoneros, el de Guasave y el de Unión Laguna). */
    const CAT = memo('cat', () => { const rank = t => { const i = POPO.indexOf(T(t).a); return i < 0 ? 99 : i; }, live = t => inSeason(T(t).lg) ? 0 : 1, all = LKS.flatMap(teamsOf), lgs = t => T(t).alt ? [t, T(t).alt].map(y => LGS[T(y).lg].n).join(' y ') : LGS[T(t).lg].n;
      const ids = all.filter(t => !T(t).alt || live(t) < live(T(t).alt) || live(t) === live(T(t).alt) && t < T(t).alt).sort((a, b) => rank(a) - rank(b) || T(a).s.localeCompare(T(b).s));
      return [...ids.map(t => ({key:fk(t), id:t, kind:'o', sp:'bb', ty:'team', n:T(t).s, sub:lgs(t), tag:lgs(t), ic:lg(t), go:`bbt:${t}`})),
        ...LKS.map(k => ({key:LGS[k].fo, kind:'o', sp:'bb', ty:'league', n:LGS[k].n, sub:LGS[k].country, ic:lgi(k), go:`bbl:${k}`}))]; });
    const ev = [...S.fo].filter(k => /^bbg\d+$/.test(k)).map(k => byId(+k.slice(3))).filter(g => g && open(g)).map(g => { const p = lp(iso(g)); return {key:'bbg' + g.id, kind:'o', sp:'bb', ty:'event', n:`${T(g.a).s} en ${T(g.h).s}`, sub:`${DOWL[p.w]} ${p.d} ${MES[p.m]} · se quita solo al terminar`, ic:'<span class="em">⚾</span>', go:`bbg:${g.id}`}; });
    return [...CAT, ...ev];
  }
  const estBlock = g => { const i = iso(g), today = dk(g) === todayK();
    return `<div class="estm"><div class="estt">${lg(g.a)}<b>${esc(T(g.a).s)} en ${esc(T(g.h).s)}</b>${lg(g.h)}</div><small>${LGS[g.lg].n} · ${today ? 'hoy' : `${dwl(i)} ${dm(i)}`} ${hm(i)}</small>
      <div class="estw">${[[3, 'Cable o antena', '3 minutos'], [5, 'Streaming', '5 minutos']].map(([m, l, d]) => `<button class="esto" data-estm="${g.id}:${m}" aria-pressed="${S.estm[g.id] === m}"><b>${l}</b><span>${d}</span></button>`).join('')}</div></div>`; };
  function estList() {               // Modo Estadio desde los ajustes: los próximos juegos de lo que sigues
    const l = fav().filter(x => x.st !== 'final').sort((a, b) => a.t - b.t).slice(0, 3);
    return l.length ? l.map(x => estBlock(x.g)).join('') + `<div class="cap">Retrasa los avisos de ese juego para que no te cuenten una jugada antes de verla. Se apaga solo al terminar.</div>`
      : `<div class="empty fe"><div class="big">🏟️</div><b>Tus equipos no tienen juegos próximos</b>Cuando haya uno, aquí podrás retrasar sus avisos.</div>`;
  }
  const favRow = () => { if (!B) return ''; const l = on(todayK()), ch = champ('mlb'); return l.some(g => stt(g) === 'live') ? '● En vivo' : l.length ? pl(l.length, 'juego hoy', 'juegos hoy') : LKS.some(k => inSeason(k)) ? 'Sin juegos hoy' : `Fuera de temporada${ch ? ' · campeón ' + T(ch.win).s : ''}`; };

  /* ── Búsqueda: dentro de un deporte busca solo en ese deporte (equipos y ligas; en béisbol no hay jugadores). Lo que sigues sale primero. ── */
  const hay = it => memo('hy' + it.key, () => { if (it.ty === 'league') { const k = LKS.find(x => LGS[x].fo === it.key); return norm(`${LGS[k].n} ${LGS[k].full} ${LGS[k].country} ${{mlb:'major league baseball grandes ligas', lmb:'liga mexicana de beisbol verano', lmp:'liga arco mexicana del pacifico invierno'}[k]}`); }
    const t = T(it.id); return norm(`${t.n} ${t.s} ${t.a} ${t.city} ${t.ven} ${it.sub} ${LGS[t.lg].full} ${t.lg === 'lmp' ? '' : CONF[t.conf]} ${t.div}`); });
  const qSub = it => { if (it.ty !== 'team') return it.sub; const id = it.id, t = T(id); return `${it.sub} · ${t.lg === 'mlb' ? `${CONF[t.conf].replace('Liga ', '')} ${t.div}` : t.lg === 'lmp' ? t.city : CONF[t.conf]}`; };
  const qRec = it => { if (it.ty !== 'team') return ''; const r = rec(it.id); return r && r !== '0-0' ? r : ''; };          // el récord va aparte: nunca se corta (decisión del dueño, 5-dic-2026)
  function searchBody() {
    const cat = catalog().filter(it => it.ty !== 'event').map(it => ({...it, sub:qSub(it), fix:qRec(it)})), q = norm((S.bbq || '').trim()), fol = it => S.fo.has(it.key), row = it => sigRow(it, fol(it));
    const sec = (lab, l) => l.length ? `<div class="sec"><div class="sec-h">${lab}<span class="cnt">${l.length}</span></div>${l.map(row).join('')}</div>` : '';
    if (!q) return sec('Lo que sigues', cat.filter(fol)) + sec('Populares', cat.filter(it => it.ty === 'team' && !fol(it)).slice(0, 6)) + sec('Ligas', cat.filter(it => it.ty === 'league' && !fol(it)));
    const words = q.split(/\s+/), res = cat.filter(it => words.every(w => hay(it).includes(w))).sort((a, b) => fol(b) - fol(a) || hay(a).indexOf(words[0]) - hay(b).indexOf(words[0]));
    if (!res.length) return `<div class="empty fe"><div class="big">🔎</div><b>Sin resultados en béisbol</b>Prueba con el nombre del equipo, su ciudad o sus siglas.</div>`;
    return sec('Equipos', res.filter(it => it.ty === 'team').slice(0, 8)) + sec('Ligas', res.filter(it => it.ty === 'league'));
  }
  const search = () => `<div class="view"><div class="top bbqt">${backBtn}<label class="sq"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="bbq" type="search" placeholder="Buscar en béisbol" value="${esc(S.bbq || '')}" autocomplete="off"></label></div>
    <div class="scroll"><div class="list" id="bbqr" style="padding-top:10px">${searchBody()}</div></div></div>`;

  /* ── Hojas y toques ── */
  function sheet(a) {
    if (a === 'cal') { const first = (k, kind) => ALL.find(g => g.lg === k && kindOf(g) === kind && g.k >= 0), lastG = (k, kind) => [...ALL].reverse().find(g => g.lg === k && kindOf(g) === kind && g.k >= 0), nx = ALL.find(g => g.y > B.season);
      const rows = [['mlb', 'Día inaugural', first('mlb', 'r')], ['lmb', 'Día inaugural', first('lmb', 'r')], ['lmb', 'Juego de Estrellas', first('lmb', 'asg')], ['mlb', 'Juego de Estrellas', first('mlb', 'asg')],
        ['lmb', 'Empieza la postemporada', first('lmb', 'p1')], ['lmb', 'Serie del Rey · último juego', lastG('lmb', 'p4')], ['mlb', 'Último día de temporada regular', lastG('mlb', 'r')], ['mlb', 'Empieza la postemporada', first('mlb', 'wc')], ['mlb', 'Serie Mundial · Juego 1', first('mlb', 'ws')], ['mlb', 'Serie Mundial · último juego', lastG('mlb', 'ws')], ['mlb', `Día inaugural ${B.season + 1}`, nx],
        ['lmp', 'Día inaugural', first('lmp', 'r')], ['lmp', 'Empieza la segunda vuelta', ALL.find(g => g.lg === 'lmp' && g.ts >= hv('lmp'))], ['lmp', 'Último día de temporada regular', lastG('lmp', 'r')]]
        .filter(r => r[2] && vis(r[2])).sort((x, y) => x[2].ts - y[2].ts);
      return {title:'Calendario de béisbol', body:`<div class="cap" style="margin:0 0 8px">En la app abre el calendario del mes. Aquí van las fechas clave para saltar rápido.</div><div class="sec" style="margin:0">${rows.map(([k, l, g]) => `<button class="mrw" data-bb="day:${dk(g)}">${lgi(k)}<b>${l}</b><span class="n" style="text-align:right">${dShort(dk(g))}</span><span class="chv">›</span></button>`).join('')}</div>`}; }
    if (a === 'estl') return {title:'🏟️ Modo Estadio', body:estList()};
    if (a.startsWith('est-')) return {title:'🏟️ Modo Estadio', body:estBlock(byId(+a.slice(4))) + `<div class="cap">Retrasa los avisos de este juego para que no te cuenten una jugada antes de verla. Se apaga solo al terminar.</div>`};
    return {title:'', body:''};
  }
  function click(v) {
    const [k, a] = v.split(':');
    if (k === 'clk') { if (S.moment !== 'bbv') return toast('Elige antes el momento «béisbol en vivo».'); S.t0 -= +a * 1000; return render(true); }
    if (k === 'day') { S.bbd = a; S.sheet = null; S.nav = []; render(); const sc = $('.scroll'); if (sc) sc.scrollTop = 0; return; }
    if (k === 'club') { const c = cur(); c.id = +a; c.mon = null; return render(); }          // el mismo club en su otra liga
    if (k === 'fol') { const key = fk(a), onF = !S.fo.has(key); S.fo[onF ? 'add' : 'delete'](key); return toast(onF ? `Siguiendo a ${T(a).s}. Te avisaremos de sus juegos.` : `Dejaste de seguir a ${T(a).s}.`); }
    if (k === 'fo') { S.fo[S.fo.has(a) ? 'delete' : 'add'](a); return render(true); }        // sin aviso: el botón ya muestra el cambio
    if (k === 'gf') { const g = byId(+a), teamF = teamFol(g);            // seguir solo este juego, o silenciarlo si ya sigues a un equipo
      if (gfOn(g)) { if (teamF) S.bgm.add(g.id); S.fo.delete('bbg' + g.id); return toast(teamF ? 'Silenciaste este juego. Sigues a tu equipo en los demás.' : 'Dejaste de seguir este juego.'); }
      S.bgm.delete(g.id); if (!teamF) S.fo.add('bbg' + g.id); return toast(teamF ? 'Avisos de este juego activados.' : 'Sigues solo este juego: inicio, carreras y final. Aparecerá en Favoritos hasta que termine.'); }
  }
  function waveTip() {               // detalle de cada media entrada al tocar la onda
    const el = $('#bbpw'), tip = $('#bbpt'); if (!el || !LVW) return; const {g, v, L, sw, W, N} = LVW;
    const move = e => { const r = el.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * W, slot = Math.floor((px - L) / sw), isX = slot >= N * 2, k = isX ? slot - N * 2 : slot % 2, sg = v.segs.find(s => isX ? s.i === 'x' : s.i === Math.floor(slot / 2) + 1 && s.half === k);
      if (!sg || k < 0 || k > 1) { tip.hidden = true; return; } const col = `var(--${k ? 'home' : 'away'})`, dur = sg.t0 ? Math.round(((sg.t1 || now()) - sg.t0) / 60) : null;
      tip.hidden = false; tip.innerHTML = `<b>${segTxt(sg)} · ${esc(T(k ? g.h : g.a).s)}</b>${sg.old ? '' : `<span><i style="background:${col}"></i>Hits<em>${sg.H[k]}</em></span>`}<span><i style="background:${col}"></i>Carreras<em>${sg.C[k]}</em></span>${sg.old ? '' : `<span><i style="background:var(--t3)"></i>Errores del rival<em>${sg.E[1 - k]}</em></span>`}${dur == null || isX ? '' : `<span class="pl2">${sg.t1 ? 'Duró' : 'Lleva'} ${dur} min</span>`}`;
      const cx = (L + sw * (slot + .5)) / W * r.width; tip.style.left = Math.max(0, Math.min(r.width - 170, cx + (cx > r.width / 2 ? -178 : 10))) + 'px'; };
    el.addEventListener('pointermove', move); el.addEventListener('pointerdown', move); el.addEventListener('pointerleave', () => { tip.hidden = true; });
  }
  function init() {                  // encabezado compacto al desplazar y lectura del flujo al tocar la gráfica
    const ph = $('#phone'), sc = $('.scroll', ph), top = $('.top', ph), c = cur(), ck = $('#bbclk');
    if (S.moment !== 'bbv') S.bbv = 0; else if (!S.bbv && LV) { S.bbv = 1; if (S.sport !== 'bb' || S.tab !== 'main') { S.sport = 'bb'; S.tab = 'main'; S.nav = []; return render(); } }      // el momento «en vivo» abre en béisbol
    if (ck) ck.textContent = S.moment === 'bbv' ? `Reloj del prototipo: ${hm(new Date(nowMs()).toISOString())}` : 'Elige antes el momento «béisbol en vivo»';
    waveTip();
    if (c && /^bb[gtl]$/.test(c.k) && sc && top) { const lim = c.k === 'bbg' && (fin(byId(c.id)) || byId(c.id).R && stt(byId(c.id)) === 'live') ? 118 : 150, f = () => top.classList.toggle('compact', sc.scrollTop > lim); sc.addEventListener('scroll', f, {passive:true}); f(); }
    const qi = $('#bbq', ph); if (qi) { qi.addEventListener('input', e => { S.bbq = e.target.value; $('#bbqr').innerHTML = searchBody(); }); }          // sin enfocar la caja al entrar: el teclado sube al tocarla
    const pm = $('.bbmon', ph); if (pm) { const b = $('[aria-pressed="true"]', pm); if (b) pm.scrollLeft = b.offsetLeft - pm.offsetLeft - 60; }
    const el = $('#bbw'); if (!el || !FLOW) return; const {g, tl, x, W, L, R, n} = FLOW, tip = $('#bbt'), ch = $('#bbc');
    const move = e => { const r = el.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * W, k = Math.max(0, Math.min(FLOW.m, Math.round((px - L) / (W - L - R) * n))), ev = k ? tl.ev[k - 1] : null, ph2 = ev ? ev.p : tl.base;
      ch.setAttribute('x1', x(k)); ch.setAttribute('x2', x(k)); tip.hidden = false;
      tip.innerHTML = `<b>${ev ? halfTxt(ev) : 'Antes del primer lanzamiento'}</b><span><i style="background:var(--away)"></i>${esc(T(g.a).s)}<em>${ev ? ev.as : 0}</em></span><span><i style="background:var(--home)"></i>${esc(T(g.h).s)}<em>${ev ? ev.hs : 0}</em></span>
        <span class="pl2">${ev && ev.r ? `${ev.half === 2 ? 'Se anotaron' : esc(T(ev.half ? g.h : g.a).s) + ' anotó'} ${ev.r}. ` : ''}Probabilidad de ganar: ${esc(T(g.a).a)} ${Math.round((1 - ph2) * 100)}% · ${esc(T(g.h).a)} ${Math.round(ph2 * 100)}%</span>`;
      tip.style.left = Math.max(0, Math.min(r.width - 170, x(k) / W * r.width + (x(k) > W / 2 ? -178 : 10))) + 'px'; };
    el.addEventListener('pointermove', move); el.addEventListener('pointerdown', move);
    el.addEventListener('pointerleave', () => { tip.hidden = true; ch.setAttribute('x1', -9); ch.setAttribute('x2', -9); });
  }
  setInterval(() => { if (!LV || S.moment !== 'bbv' || S.sheet || S.menu) return; const t = now(), sig = LV.map(g => g.R.filter(r => r[0] <= t).length).join() + '|' + Math.floor(t / 60); if (sig === LSIG) return; LSIG = sig; MEMO = {};
    const c = cur(); if (c ? c.k === 'bbg' && byId(c.id).R : S.tab === 'main' && (S.sport === 'bb' || S.sport === 'mio')) render(true); }, 4000);
  const menu = () => { if (!B) return ''; const l = on(todayK()); return l.some(g => stt(g) === 'live') ? '● En vivo' : l.length ? pl(l.length, 'juego hoy', 'juegos hoy') : LKS.some(k => inSeason(k)) ? 'Sin juegos hoy' : 'Fuera de temporada'; };
  return {x:{T, lg, lgi, LGS, CONF, topP, folBtn, tabsH, season:() => B ? B.season : '', sl:k => B ? sl(k) : ''}, load, ready:() => !!B, home, game, team, league, search, sheet, click, init, menu, fav, favCard, favRow, catalog,
    nav:(k, i, x) => { if (k === 'bbq') { S.bbq = ''; return {k}; } return k === 'bbg' || k === 'bbt' ? {k, id:+i, tab:'resumen'} : {k, lg:i || 'mlb', tab:x || 'tabla'}; },
    can:(k, i) => !!B && (k === 'bbg' ? !!BY[+i] && (fin(BY[+i]) || open(BY[+i])) : k === 'bbt' ? !!B.T[+i] && !B.T[+i].as : k === 'bbl' ? !i || !!LGS[i] : k === 'bbq')};
})();
