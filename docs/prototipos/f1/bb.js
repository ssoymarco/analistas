
/* ── Béisbol (MLB y LMB): día por día y detalle del juego. Datos de API-Sports ya preparados en bb.json (bb_prep.py). ──
   El proveedor solo entrega el juego (carreras por entrada, hits y errores): no hay jugadores, alineaciones ni jugadas.
   Todo lo demás se calcula aquí con esos juegos: tabla, series, flujo del juego y probabilidad de ganar por entrada.
   Vive dentro del cascarón: usa su estado (S), su navegación (S.nav), sus hojas y sus piezas (dayHdr, bottomTabs…). */
const BB = (function () {
  let B = null, ALL = [], BY = {}, FLOW = null, DAYS = {}, MEMO = {};
  const T = id => B.T[id];
  const LGS = {mlb:{n:'MLB', full:'Grandes Ligas', img:'bbl1', fl:'🇺🇸', country:'Estados Unidos', fo:'lgmlb'}, lmb:{n:'LMB', full:'Liga Mexicana de Béisbol', img:'bbl21', fl:'🇲🇽', country:'México', fo:'lglmb'}};
  const KIND = {r:'Temporada regular', asg:'Juego de Estrellas', wc:'Serie de Comodines', ds:'Serie Divisional', cs:'Serie de Campeonato', ws:'Serie Mundial', p1:'Primer Playoff', p2:'Serie de Zona', p3:'Serie de Campeonato', p4:'Serie del Rey'};
  const BEST = {wc:3, ds:5, cs:7, ws:7, p1:7, p2:7, p3:7, p4:7}, CONF = {LA:'Liga Americana', LN:'Liga Nacional', Norte:'Zona Norte', Sur:'Zona Sur'};
  const pic = k => `<img src="img/${k}.webp" alt="" loading="lazy">`;
  // Cinco equipos de LMB llegan sin logo útil (imagen de relleno, la de la selección o nada): se dibujan sus siglas con su color.
  const lg = id => T(id).nl ? `<span class="bbi" style="--tc:${T(id).c}">${T(id).a}</span>` : pic('bb' + id), lgi = k => pic(LGS[k].img);
  const iso = g => new Date(g.ts * 1000).toISOString(), sum = a => a.reduce((s, v) => s + (v || 0), 0);
  const pl = (n, one, many) => `${n} ${n === 1 ? one : many}`, pct3 = (w, l) => w + l ? (w / (w + l)).toFixed(3).replace(/^0/, '') : '—';
  const f1 = x => (Math.round(x * 10) / 10).toFixed(1), f2 = x => (Math.round(x * 100) / 100).toFixed(2);
  const fin = g => g.st === 'final', won = g => g.as > g.hs ? g.a : g.h, lost = g => g.as > g.hs ? g.h : g.a;
  const memo = (k, fn) => k in MEMO ? MEMO[k] : (MEMO[k] = fn());

  /* Colores: principal de cada equipo; si se parecen demasiado, el local usa su alterno (misma regla que en fútbol, NBA y NFL). */
  const rgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
  const near = (a, b) => { const [r1, g1, b1] = rgb(a), [r2, g2, b2] = rgb(b); return Math.hypot(r1 - r2, g1 - g2, b1 - b2) < 110; };
  const cols = g => { const a = T(g.a).c; let b = T(g.h).c; if (near(a, b)) b = near(a, T(g.h).c2) ? '#94a3b8' : T(g.h).c2; return [a, b]; };
  const lum = h => { const [r, g, b] = rgb(h); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };
  // los colores muy oscuros o muy claros se acercan más al color del texto, para que se lean en los dos temas
  const pair = g => { const [a, b] = cols(g), mix = c => `color-mix(in srgb, ${c} ${lum(c) < .24 || lum(c) > .72 ? 58 : 86}%, var(--t1))`; return `--away:${mix(a)};--home:${mix(b)}`; };

  function load(d) {
    B = d; const ST = ['final', 'sched', 'post', 'canc', 'abd', 'nodata'];
    ALL = d.G.map(r => { const g = {id:r[0], ts:r[1], a:r[2], h:r[3], st:ST[r[4]], k:r[r.length - 1], lg:d.T[r[3]].lg, y:d.season};
      if (g.st === 'final') { [g.ai, g.hi, g.ax, g.hx, g.aH, g.aE, g.hH, g.hE] = r.slice(5, 13); g.as = sum(g.ai) + (g.ax || 0); g.hs = sum(g.hi) + (g.hx || 0); }
      return g; }).concat(d.N27.map(r => ({id:r[0], ts:r[1], a:r[2], h:r[3], st:'sched', k:-1, lg:'mlb', y:d.season + 1})));
    ALL.sort((a, b) => a.ts - b.ts || a.id - b.id); BY = {}; for (const g of ALL) BY[g.id] = g;
    if (location.hash === '#bb') S.sport = 'bb';
  }
  const byId = id => BY[id];

  /* ── Días ── */
  const keyTs = k => { const [y, m, d] = k.split('-').map(Number); return Date.UTC(y, m - 1, d, 12); };
  const keyAt = (k, off) => { const d = new Date(keyTs(k) + off * 86400e3); return `${d.getUTCFullYear()}-${d.getUTCMonth() + 1}-${d.getUTCDate()}`; };
  const kParts = k => { const d = new Date(keyTs(k)); return {y:d.getUTCFullYear(), m:d.getUTCMonth(), d:d.getUTCDate(), w:d.getUTCDay()}; };
  const dayIx = () => DAYS[S.tz] || (DAYS[S.tz] = (() => { const m = new Map(); for (const g of ALL) { const k = dkey(g.ts * 1000); g._d = g._d || {}; g._d[S.tz] = k; (m.get(k) || m.set(k, []).get(k)).push(g); } return {m, keys:[...m.keys()].sort((a, b) => keyTs(a) - keyTs(b))}; })());
  const dk = g => { dayIx(); return g._d[S.tz]; }, on = k => dayIx().m.get(k) || [], todayK = () => dkey(nowMs());
  const dShort = k => { const p = kParts(k); return `${DOWL[p.w]} ${p.d} ${MES[p.m]}${p.y !== kParts(todayK()).y ? ' ' + p.y : ''}`; };

  /* ── Series: los juegos seguidos contra el mismo rival. En postemporada, la ronda la deduce bb_prep.py. ── */
  function serie(g) {
    if (g.k < 0) return null;
    return memo('s' + g.k, () => { const s = B.SR[g.k], kind = s[0], gs = s.slice(1).map(byId), a = gs[0].a, b = gs[0].h, w = t => gs.filter(x => fin(x) && won(x) === t).length;
      const o = {kind, gs, a, b, wa:w(a), wb:w(b), best:BEST[kind] || 0, post:kind !== 'r' && kind !== 'asg', miss:gs.filter(x => x.st === 'nodata').length};
      o.done = !o.post || Math.max(o.wa, o.wb) > o.best / 2 || o.miss > 0;
      o.win = o.wa > o.wb ? a : o.wb > o.wa ? b : 0;
      if (o.post && o.miss && Math.max(o.wa, o.wb) <= o.best / 2) {            // faltan marcadores: avanzó el que aparece en la ronda siguiente
        const later = t => ALL.some(x => x.k > g.k && x.k >= 0 && B.SR[x.k][0] !== 'r' && (x.a === t || x.h === t) && x.ts > gs[gs.length - 1].ts); o.win = later(a) ? a : later(b) ? b : 0; o.inc = true; }
      return o; });
  }
  const gameNo = g => { const s = serie(g); return s ? s.gs.indexOf(g) + 1 : 0; };
  function serieAt(g) {             // cómo iba la serie después de este juego
    const s = serie(g); if (!s) return null; const upto = s.gs.slice(0, s.gs.indexOf(g) + 1), w = t => upto.filter(x => fin(x) && won(x) === t).length;
    return {wa:w(s.a), wb:w(s.b), last:s.gs[s.gs.length - 1] === g};
  }
  function serieTxt(g, long) {       // «Brewers gana la serie 4–1», «Serie 1–1», «Rays barre la serie»
    const s = serie(g); if (!s || s.kind === 'asg') return ''; const at = serieAt(g), n = gameNo(g), tot = s.gs.length;
    if (!s.post) { if (tot < 2) return ''; if (!fin(g)) return `Juego ${n} de ${tot}`;
      const lead = at.wa > at.wb ? s.a : at.wb > at.wa ? s.b : 0, hi = Math.max(at.wa, at.wb), lo = Math.min(at.wa, at.wb);
      return `Juego ${n} de ${tot} · ` + (at.last ? (lead ? (lo === 0 && tot >= 3 ? `${T(lead).s} barre la serie` : `${T(lead).s} gana la serie ${hi}–${lo}`) : `Serie dividida ${hi}–${lo}`) : lead ? `${T(lead).s} arriba ${hi}–${lo}` : `Serie ${hi}–${lo}`); }
    if (g.st === 'nodata') return `Juego ${n}`;
    if (s.miss && s.gs.slice(0, n).some(x => x.st === 'nodata')) return `Juego ${n}` + (at.last && s.win ? ` · ${T(s.win).s} avanzó` : '');      // faltan marcadores anteriores: no se puede decir cómo iba la serie
    const lead = at.wa > at.wb ? s.a : at.wb > at.wa ? s.b : 0, hi = Math.max(at.wa, at.wb), lo = Math.min(at.wa, at.wb), over = hi > s.best / 2;
    return `Juego ${n} · ` + (over ? `${T(lead).s} gana la serie ${hi}–${lo}` : lead ? `${T(lead).s} arriba ${hi}–${lo}` : `Serie empatada ${hi}–${lo}`);
  }
  const stageOf = g => { const s = serie(g); return s ? KIND[s.kind] : 'Temporada regular'; };

  /* ── Tabla: el proveedor trae la de 2026 en ceros y no tiene la de LMB, así que sale de los juegos ── */
  const regular = k => memo('reg' + k, () => ALL.filter(g => g.lg === k && g.y === B.season && fin(g) && g.k >= 0 && B.SR[g.k][0] === 'r'));
  const teamsOf = k => memo('tm' + k, () => Object.keys(B.T).map(Number).filter(t => T(t).lg === k && !T(t).as));
  function stand(k) {
    return memo('st' + k, () => { const o = {}; for (const t of teamsOf(k)) o[t] = {t, w:0, l:0, rf:0, ra:0, hw:0, hl:0, aw:0, al:0, h:0, e:0, hn:0, r1w:0, r1l:0, xw:0, xl:0, sho:0, shd:0, res:[], inF:Array(9).fill(0), inA:Array(9).fill(0), g:[]};
      for (const g of regular(k)) for (const [me, op, home] of [[g.h, g.a, 1], [g.a, g.h, 0]]) { const s = o[me]; if (!s) continue; const my = home ? g.hs : g.as, th = home ? g.as : g.hs, w = my > th, mi = home ? g.hi : g.ai, oi = home ? g.ai : g.hi;
        s[w ? 'w' : 'l']++; s.rf += my; s.ra += th; s[(home ? 'h' : 'a') + (w ? 'w' : 'l')]++; s.res.push(w ? 'g' : 'p'); s.g.push(g);
        if (Math.abs(my - th) === 1) s[w ? 'r1w' : 'r1l']++; if (g.ax != null || g.hx != null) s[w ? 'xw' : 'xl']++; if (th === 0) s.sho++; if (my === 0) s.shd++;
        const hh = home ? g.hH : g.aH, ee = home ? g.hE : g.aE; if (hh != null) { s.h += hh; s.e += ee || 0; s.hn++; }
        mi.forEach((v, i) => { s.inF[i] += v || 0; }); oi.forEach((v, i) => { s.inA[i] += v || 0; }); }
      for (const s of Object.values(o)) { s.pct = s.w + s.l ? s.w / (s.w + s.l) : 0; let n = 0; const last = s.res[s.res.length - 1]; for (let i = s.res.length - 1; i >= 0 && s.res[i] === last; i--) n++; s.stk = last ? (last === 'g' ? 'G' : 'P') + n : ''; }
      return o; });
  }
  const byPct = (a, b) => b.pct - a.pct || (b.rf - b.ra) - (a.rf - a.ra);
  const rec = t => { const s = stand(T(t).lg)[t]; return s ? `${s.w}-${s.l}` : ''; };
  const gb = (a, b) => ((b.w - a.w) + (a.l - b.l)) / 2, gbTxt = x => x === 0 ? '—' : (Number.isInteger(x) ? String(Math.abs(x)) : `${Math.floor(Math.abs(x)) || ''}½`);
  function seeds(k, conf) {          // MLB: tres campeones de división y tres comodines por liga. LMB: los seis primeros de cada zona.
    const st = stand(k), l = teamsOf(k).filter(t => T(t).conf === conf).map(t => st[t]).sort(byPct);
    if (k === 'lmb') return {order:l, champs:6, wild:0, cut:6};
    const ch = ['Este', 'Central', 'Oeste'].map(d => l.filter(s => T(s.t).div === d)[0]).sort(byPct), rest = l.filter(s => !ch.includes(s));
    return {order:[...ch, ...rest], champs:3, wild:3, cut:6};
  }
  const rankOf = (k, fn, low) => memo('rk' + k + fn, () => { const st = stand(k), l = teamsOf(k).map(t => [t, fn(st[t])]).sort((a, b) => low ? a[1] - b[1] : b[1] - a[1]); return Object.fromEntries(l.map((x, i) => [x[0], i + 1])); });

  /* ── Lo que se deduce de la pizarra: marcador media entrada por media entrada y probabilidad de ganar ── */
  const ordIn = i => i + (i === 1 || i === 3 ? '.ª' : '.ª');
  function timeline(g) {
    return memo('tl' + g.id, () => { const wp = (B.WP[g.lg] || B.WP.mlb).t, n = g.ai.length, shift = Math.max(0, 9 - n), base = memo('hw' + g.lg, () => { const r = regular(g.lg); return r.filter(x => x.hs > x.as).length / (r.length || 1); });
      const ev = []; let as = 0, hs = 0; const P = (i, half) => { const row = wp[`${Math.min(9, i + shift)}${half}`]; return row[Math.max(-8, Math.min(8, hs - as)) + 8]; };
      for (let i = 1; i <= n; i++) { const a = g.ai[i - 1]; if (a != null) { as += a; ev.push({i, half:0, r:a, as, hs, p:P(i, 0)}); }
        const h = g.hi[i - 1]; if (h != null) { hs += h; ev.push({i, half:1, r:h, as, hs, p:P(i, 1)}); } }
      if (g.ax != null || g.hx != null) { as += g.ax || 0; hs += g.hx || 0; ev.push({i:'x', half:2, ra:g.ax || 0, rh:g.hx || 0, r:(g.ax || 0) + (g.hx || 0), as, hs, p:hs > as ? 1 : 0}); }
      if (ev.length) ev[ev.length - 1].p = hs > as ? 1 : hs < as ? 0 : .5;
      let pv = base, lead = 0, chg = 0, up = 0, dn = 0, tie = 0, mx = 0, mn = 0, key = null;
      for (const e of ev) { e.p0 = pv; e.sw = e.p - pv; pv = e.p; const d = e.as - e.hs; e.lead = d;
        if (e.half < 2 && e.r && (!key || Math.abs(e.sw) > Math.abs(key.sw))) key = e;
        const l = Math.sign(d); if (l && l !== lead) { if (lead) chg++; lead = l; } if (d > 0) up++; else if (d < 0) dn++; else tie++; mx = Math.max(mx, d); mn = Math.min(mn, d); }
      return {ev, base, chg, up, dn, tie, mx, mn, key, n}; });
  }
  const halfTxt = e => e.i === 'x' ? 'Entradas extra' : `${e.half ? 'Baja' : 'Alta'} de la ${e.i}.ª`;
  const walkoff = g => fin(g) && g.hs > g.as && (g.hx != null || (g.hi.length === g.ai.length && g.hs - g.hi[g.hi.length - 1] <= g.as));     // el local ganó en su último turno
  function story(g) {
    const W = T(won(g)).s, L = T(lost(g)).s, hw = g.hs > g.as, ws = Math.max(g.as, g.hs), ls = Math.min(g.as, g.hs), tl = timeline(g), sc = `${ws}–${ls}`, m = ws - ls, wi = hw ? g.hi : g.ai, wl = e => hw ? -e.lead : e.lead;
    const ext = g.ax != null || g.hx != null, trail = Math.max(0, ...tl.ev.map(e => -wl(e))), tAt = tl.ev.find(e => -wl(e) === trail), bigV = Math.max(...wi.map(v => v || 0)), bigI = wi.indexOf(bigV) + 1, lH = hw ? g.aH : g.hH;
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
  function card(g, meta) {
    const f = fin(g), lw = f && g.as > g.hs, rw = f && g.hs > g.as, ext = f && (g.ax != null || g.hx != null), short = f && !ext && g.ai.length < 9, sx = serieTxt(g);
    const ctr = f ? `<span class="sc"><span class="${lw ? '' : 'lo'}">${g.as}</span><span class="d">—</span><span class="${rw ? '' : 'lo'}">${g.hs}</span></span><span class="stt">Final${ext ? ' · EE' : short ? ` · ${g.ai.length} ent.` : ''}</span>`
      : g.st === 'sched' ? `<span class="tp">${hm(iso(g))}</span>` : `<span class="tp off">${{post:'Pospuesto', canc:'Cancelado', abd:'Suspendido', nodata:'Sin marcador'}[g.st]}</span>`;
    const act = g.st === 'final' || g.st === 'sched' ? `data-go="bbg:${g.id}"` : `data-toast="${g.st === 'nodata' ? 'El proveedor marca este juego como terminado, pero no tiene el marcador.' : g.st === 'post' ? 'Juego pospuesto. El proveedor no informa la nueva fecha.' : 'Este juego no se jugó.'}"`;
    return `<button class="mc" ${act}>${meta || ''}<div class="mc-row"><div class="tm ${lw ? 'w' : ''}">${lg(g.a)}<span>${esc(T(g.a).s)}</span></div><div class="ctr">${ctr}</div><div class="tm r ${rw ? 'w' : ''}"><span>${esc(T(g.h).s)}</span>${lg(g.h)}</div></div>
      ${sx ? `<div class="vn bbsx">${esc(sx)}</div>` : ''}${S.estm[g.id] && !meta ? `<div class="vn"><span class="estc">🏟️ ${S.estm[g.id]} min</span></div>` : ''}</button>`;
  }
  const span = k => memo('sp' + k, () => { const l = ALL.filter(g => g.lg === k && g.y === B.season && g.st !== 'canc'), r = l.filter(g => g.k >= 0 && B.SR[g.k][0] === 'r'); return {t0:r[0].ts, t1:l[l.length - 1].ts, r1:r[r.length - 1].ts}; });
  const inSeason = (k, t = nowMs() / 1000) => t >= span(k).t0 - 86400 && t <= span(k).t1 + 36 * 3600;
  const champ = k => { const f = ALL.filter(g => g.lg === k && g.y === B.season && g.k >= 0 && ['ws', 'p4'].includes(B.SR[g.k][0])).pop(); return f ? serie(f) : null; };
  const nextOf = k => ALL.find(g => g.lg === k && g.st === 'sched' && g.ts * 1000 > nowMs());
  function offSeason() {            // entre el último juego de la postemporada y el día inaugural: campeón, cuadro, números y lo que sigue
    const blk = k => { const s = champ(k), L = LGS[k], nx = nextOf(k), sp = span(k); if (!s || !s.win) return ''; const w = s.win, l = w === s.a ? s.b : s.a, hi = Math.max(s.wa, s.wb), lo = Math.min(s.wa, s.wb), last = s.gs[s.gs.length - 1];
      const reg = regular(k), ng = reg.length, runs = reg.reduce((a, g) => a + g.as + g.hs, 0), one = reg.filter(g => Math.abs(g.as - g.hs) === 1).length, ext = reg.filter(g => g.ax != null || g.hx != null).length, sho = reg.filter(g => !g.as || !g.hs).length, wo = reg.filter(walkoff).length;
      return `<div class="gpc sov bbo"><div class="gpc-top"><span class="bbl">${lgi(k)}${L.n} · TEMPORADA ${B.season}</span><span class="bdg">TERMINADA</span></div>
          <button class="chm t" data-go="bbg:${last.id}"><span class="lg">${lg(w)}</span><span class="tx"><small>🏆 Campeón · ${KIND[s.kind]}</small><b>${esc(T(w).n)}</b><span>${hi}–${lo} sobre ${esc(T(l).n)}</span><span>${rec(w)} en temporada regular</span></span></button>
          <div class="bbsg">${s.gs.map((x, n) => `<button data-go="bbg:${x.id}" class="${won(x) === w ? 'w' : ''}"><small>J${n + 1}</small><b>${x.as}–${x.hs}</b><i>${T(won(x)).a}</i></button>`).join('')}</div>
          <div class="tiles c4" style="margin-top:12px">${tile(f1(runs / ng), 'Carreras por juego')}${tile(Math.round(one / ng * 100) + '%', 'Por una carrera')}${tile(ext, 'Con extras')}${tile(wo, 'Dejados en el terreno')}</div>
          <div class="bbacts"><button data-go="bbl:${k}:post">Postemporada ›</button><button data-go="bbl:${k}">Tabla final ›</button><button data-go="bbl:${k}:nums">La temporada en números ›</button></div></div>
        <div class="blk nx27 bbnx"><b>${L.n} ${B.season + 1}</b>${nx ? `${B.pre && k === 'mlb' ? `La pretemporada arranca el ${dShort(dkey(B.pre[0] * 1000))}. ` : ''}Día inaugural: <strong>${dShort(dk(nx))}</strong>, con ${pl(on(dk(nx)).filter(g => g.lg === k).length, 'juego', 'juegos')}. Faltan ${Math.ceil((nx.ts * 1000 - nowMs()) / 86400e3)} días.
          <button class="cta" data-bb="day:${dk(nx)}" style="margin-top:10px">Ver el día inaugural</button>` : 'El calendario todavía no está publicado. Sigue la liga para que te avisemos cuando haya fechas.'}</div>`; };
    return blk('mlb') + blk('lmb');
  }
  function home() {
    const sp = SPORTS.find(s => s[0] === 'bb'), today = todayK(); if (!S.bbd) S.bbd = today;
    const sel = S.bbd, off = Math.round((keyTs(sel) - keyTs(today)) / 86400e3), days = []; for (let k = -16; k <= 16; k++) days.push(keyAt(sel, k));
    const nav = days.map(k => { const o = Math.round((keyTs(k) - keyTs(today)) / 86400e3), p = kParts(k), n = on(k).length, rel = o === 0 ? 'Hoy' : o === -1 ? 'Ayer' : o === 1 ? 'Mañana' : '';
      return `<button class="dnv ${o === 0 ? 'today' : ''}" data-bb="day:${k}" aria-pressed="${k === sel}">${rel ? '' : `<span class="w">${DOW[p.w][0] + DOW[p.w].slice(1).toLowerCase()}</span>`}<span class="n">${rel || p.d + ' ' + MES[p.m]}</span>${n ? `<span class="c">${pl(n, 'juego', 'juegos')}</span>` : ''}</button>`; }).join('');
    const p = kParts(sel), list = on(sel), ix = dayIx().keys, pv = [...ix].reverse().find(k => keyTs(k) < keyTs(sel)), nx = ix.find(k => keyTs(k) > keyTs(sel));
    let body = '<div class="list" style="padding-top:12px">';
    if (list.length) { const secs = []; for (const g of list) { const key = g.lg + '|' + stageOf(g); let s = secs.find(x => x.key === key); if (!s) secs.push(s = {key, lgk:g.lg, st:stageOf(g), gs:[]}); s.gs.push(g); }
      secs.sort((a, b) => (a.lgk === b.lgk ? 0 : a.lgk === 'mlb' ? -1 : 1));
      body += secs.map(s => `<div class="sec"><button class="sec-h" data-go="bbl:${s.lgk}">${lgi(s.lgk)}${LGS[s.lgk].n} · ${s.st}<span class="sp1"></span><small>${pl(s.gs.length, 'juego', 'juegos')}</small><span class="go">Tabla ›</span></button>${s.gs.map(g => card(g)).join('')}</div>`).join(''); }
    else { const out = !inSeason('mlb', keyTs(sel) / 1000) && !inSeason('lmb', keyTs(sel) / 1000);
      body += `<div class="empty es ${out ? 'bbe' : ''}"><div class="big">⚾</div><b>${off ? 'Este día no hay juegos' : 'Hoy no hay juegos'}</b>${out ? 'La MLB y la LMB están fuera de temporada.' : ''}
        <div class="jmp">${pv ? `<button data-bb="day:${pv}"><span class="ar">‹</span><span><small>Último día con juegos</small><b>${dShort(pv)}</b></span></button>` : '<span></span>'}${nx ? `<button data-bb="day:${nx}" class="r"><span><small>Próximo día con juegos</small><b>${dShort(nx)}</b></span><span class="ar">›</span></button>` : '<span></span>'}</div></div>`;
      if (out && !off) body += offSeason(); }
    body += '</div>';
    return `<div class="view">${dayHdr(sp)}<div class="dnav"><div class="dnav-s" id="dnav">${nav}</div><button class="cal" data-sheet="bbs:cal" aria-label="Calendario"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg></button></div>
      ${off ? `<div class="dfull">${DFULL[p.w][0].toUpperCase() + DFULL[p.w].slice(1)}, ${p.d} de ${MFULL[p.m]} de ${p.y}</div>` : ''}<div class="scroll">${body}</div>${Math.abs(off) >= 3 ? `<button class="gotoday" data-bb="day:${today}" aria-label="Volver a hoy">↩ Hoy</button>` : ''}${bottomTabs()}${S.menu ? sportMenu() : ''}</div>`;
  }

  /* ── Resumen del juego ── */
  function flowChart(g) {            // probabilidad de ganar media entrada por media entrada: visitante arriba, local abajo
    const tl = timeline(g), ev = tl.ev, W = 340, H = 190, L = 30, R = 50, Tp = 14, Bt = 24, n = ev.length, mid = Tp + (H - Tp - Bt) / 2, amp = (H - Tp - Bt) / 2, A = T(g.a), Hm = T(g.h);
    const x = k => L + (W - L - R) * k / n, y = p => mid + (p - .5) * 2 * amp;                 // p = probabilidad del local; 0 arriba (gana el visitante)
    const pts = [[x(0), y(tl.base)], ...ev.map((e, k) => [x(k + 1), y(e.p)])], line = pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' '), area = `${x(0)},${mid} ${line} ${x(n)},${mid}`, id = 'bb' + g.id;
    let grid = ''; for (const [p, lab] of [[0, '100%'], [.25, '75%'], [.75, '75%'], [1, '100%']]) grid += `<line class="gl" x1="${L}" x2="${W - R}" y1="${y(p)}" y2="${y(p)}"/><text class="ax" x="${L - 5}" y="${y(p) + 3}" text-anchor="end">${lab}</text>`;
    let k0 = 0; const inns = [...new Set(ev.map(e => e.i))]; for (const i of inns) { const cnt = ev.filter(e => e.i === i).length; if (k0) grid += `<line class="gl" x1="${x(k0)}" x2="${x(k0)}" y1="${Tp - 4}" y2="${H - Bt + 4}"/>`; grid += `<text class="ax" x="${(x(k0) + x(k0 + cnt)) / 2}" y="${H - 7}" text-anchor="middle">${i === 'x' ? 'EE' : i}</text>`; k0 += cnt; }
    const marks = ev.map((e, k) => { if (!e.r) return ''; const cx = x(k + 1), cy = y(e.p);
      if (e.half === 2) return `<circle cx="${cx}" cy="${cy}" r="6.5" fill="var(${e.hs > e.as ? '--home' : '--away'})" class="en"/><text class="bbr" x="${cx}" y="${cy + 3}">${e.r}</text>`;
      return `<circle cx="${cx}" cy="${cy}" r="${e.r >= 3 ? 7.5 : 6}" fill="var(${e.half ? '--home' : '--away'})" class="en"/><text class="bbr" x="${cx}" y="${cy + 3}">${e.r}</text>`; }).join('');
    const hw = g.hs > g.as; FLOW = {g, tl, x, W, L, R, n};
    const seg = [[tl.up, 'var(--away)', `${A.s} al frente`], [tl.tie, 'var(--t3)', 'Empatados'], [tl.dn, 'var(--home)', `${Hm.s} al frente`]], halves = v => v % 2 ? `${Math.floor(v / 2) || ''}½` : String(v / 2);
    const big = tl.mx >= -tl.mn ? [tl.mx, A] : [-tl.mn, Hm], key = tl.key, kt = key ? T(key.half ? g.h : g.a) : null;
    return `<div class="blk viz"><h3>Flujo del juego · probabilidad de ganar</h3>
      <div class="evw nfw" id="bbw"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Probabilidad de ganar de cada equipo, entrada por entrada"><defs><clipPath id="${id}a"><rect x="0" y="0" width="${W}" height="${mid}"/></clipPath><clipPath id="${id}b"><rect x="0" y="${mid}" width="${W}" height="${H - mid}"/></clipPath></defs>
        ${grid}<polygon points="${area}" fill="var(--away)" opacity=".16" clip-path="url(#${id}a)"/><polygon points="${area}" fill="var(--home)" opacity=".16" clip-path="url(#${id}b)"/>
        <line class="zr" x1="${L}" x2="${W - R}" y1="${mid}" y2="${mid}"/><text class="ax" x="${L - 5}" y="${mid + 3}" text-anchor="end">50%</text><polyline class="ln" points="${line}" stroke="var(--away)" clip-path="url(#${id}a)"/><polyline class="ln" points="${line}" stroke="var(--home)" clip-path="url(#${id}b)"/>
        <line class="ch" id="bbc" y1="${Tp - 4}" y2="${H - Bt + 4}" x1="-9" x2="-9"/>${marks}<text class="ax el" x="${W - R + 10}" y="${y(hw ? 1 : 0) + (hw ? 0 : 7)}">Gana ${(hw ? Hm : A).a}</text></svg>
        <span class="mgl" style="top:${Tp + 4}px">${lg(g.a)}</span><span class="mgl" style="bottom:${Bt + 8}px">${lg(g.h)}</span><div class="tip" id="bbt" hidden></div></div>
      <div class="lg nflg"><span><i class="dot" style="background:var(--away)"></i>${esc(A.s)} arriba</span><span><i class="dot" style="background:var(--home)"></i>${esc(Hm.s)} abajo</span><span><i class="dot" style="background:var(--t3)"></i>Carreras en esa media entrada</span></div>
      ${key ? `<div class="bbkey"><b>La entrada que lo movió</b>${halfTxt(key)}: ${esc(kt.s)} anotó ${key.r} y su probabilidad de ganar pasó de ${Math.round((key.half ? key.p0 : 1 - key.p0) * 100)}% a ${Math.round((key.half ? key.p : 1 - key.p) * 100)}%.</div>` : ''}
      <div class="nfctl"><h4>Quién mandó en el marcador</h4><div class="nfseg">${seg.filter(c => c[0] > 0).map(c => `<i style="flex:${c[0]};background:${c[1]}"></i>`).join('')}</div>
        <div class="nfk">${seg.map(c => `<div><i style="background:${c[1]}"></i><span>${esc(c[2])}</span><b>${halves(c[0])} ${c[0] === 1 || c[0] === 2 ? 'entrada' : 'entradas'}</b></div>`).join('')}</div></div>
      <div class="tiles c2" style="margin-top:10px"><div class="tile"><b>+${big[0]}</b><span>Mayor ventaja${big[0] ? ' · ' + esc(big[1].s) : ''}</span></div><div class="tile"><b>${tl.chg}</b><span>${tl.chg === 1 ? 'Cambio de líder' : 'Cambios de líder'}</span></div></div>
      <div class="cap">Toca la gráfica para ver el marcador en cada media entrada. La probabilidad sale de ${B.WP[g.lg].n.toLocaleString('es-MX')} juegos de ${LGS[g.lg].n} desde ${B.WP[g.lg].y0}: cuántas veces ganó el equipo que iba así en esa entrada.</div></div>`;
  }
  function inningBars(g) {           // carreras por entrada, visitante hacia arriba y local hacia abajo
    const ext = g.ax != null || g.hx != null, n = g.ai.length, colsN = n + (ext ? 1 : 0), a = [...g.ai, ...(ext ? [g.ax || 0] : [])], h = [...g.hi, ...Array(Math.max(0, n - g.hi.length)).fill(null), ...(ext ? [g.hx || 0] : [])];
    const mx = Math.max(1, ...a.map(v => v || 0), ...h.map(v => v || 0)), W = 340, H = 150, L = 12, R = 12, mid = 75, amp = 52, cw = (W - L - R) / colsN, bw = Math.min(22, cw - 8);
    let s = `<line class="zr" x1="${L}" x2="${W - R}" y1="${mid}" y2="${mid}"/>`;
    for (let k = 0; k < colsN; k++) { const cx = L + cw * (k + .5), av = a[k], hv = h[k], lab = ext && k === colsN - 1 ? 'EE' : k + 1;
      s += `<text class="ax bbil" x="${cx}" y="${mid + 3.5}" text-anchor="middle">${lab}</text>`;
      if (av) { const hh = av / mx * amp; s += `<rect x="${cx - bw / 2}" y="${mid - 10 - hh}" width="${bw}" height="${hh}" rx="4" fill="var(--away)"/><text class="ax bbv" x="${cx}" y="${mid - 14 - hh}" text-anchor="middle">${av}</text>`; } else s += `<circle cx="${cx}" cy="${mid - 14}" r="1.8" fill="var(--border)"/>`;
      if (hv) { const hh = hv / mx * amp; s += `<rect x="${cx - bw / 2}" y="${mid + 10}" width="${bw}" height="${hh}" rx="4" fill="var(--home)"/><text class="ax bbv" x="${cx}" y="${mid + 21 + hh}" text-anchor="middle">${hv}</text>`; } else if (hv === null) s += `<text class="ax" x="${cx}" y="${mid + 20}" text-anchor="middle">X</text>`; else s += `<circle cx="${cx}" cy="${mid + 14}" r="1.8" fill="var(--border)"/>`; }
    const sc = arr => arr.filter(v => v > 0).length, zero = arr => arr.filter(v => v === 0).length;
    return `<div class="blk viz"><h3>Carreras por entrada</h3><div class="sides"><span><i style="background:var(--away)"></i>${lg(g.a)}${esc(T(g.a).s)}</span><span>${esc(T(g.h).s)}${lg(g.h)}<i style="background:var(--home)"></i></span></div>
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Carreras de cada equipo en cada entrada">${s}</svg>
      <div class="vs"><b>${sc(g.ai)}</b><span>Entradas en que anotó</span><b>${sc(g.hi)}</b></div><div class="vs"><b>${zero(g.ai)}</b><span>Entradas en cero</span><b>${zero(g.hi)}</b></div>
      ${g.hi.length < n ? `<div class="cap">X: el local no bateó en la baja de la ${n}.ª porque ya iba ganando.</div>` : ''}${ext ? `<div class="cap">EE: el proveedor junta todas las entradas extra en una sola casilla; no dice cuántas se jugaron.</div>` : ''}</div>`;
  }
  function rheBlock(g) {             // hits, errores y qué tanto rindió cada hit
    if (g.aH == null) return `<div class="note"><b>Sin hits ni errores.</b> El proveedor no los tiene para este juego.</div>`;
    const cmp = rows => `<div class="cmp">${rows.map(([l, av, bv, an, bn, low]) => { const mx = Math.max(an, bn, .0001), aB = low ? an <= bn : an >= bn, bB = low ? bn <= an : bn >= an;
      return `<div class="r"><div class="h"><b class="${aB ? '' : 'dim'}">${av}</b><span>${l}</span><b class="${bB ? '' : 'dim'}">${bv}</b></div><div class="t"><div><i class="a ${aB ? '' : 'dimb'}" style="width:${an / mx * 100}%"></i></div><div><i class="b ${bB ? '' : 'dimb'}" style="width:${bn / mx * 100}%"></i></div></div></div>`; }).join('')}</div>`;
    const rph = (r, h) => h ? r / h : 0;
    return `<div class="blk"><h3>Carreras, hits y errores</h3><div class="sides"><span><i style="background:var(--away)"></i>${lg(g.a)}${esc(T(g.a).s)}</span><span>${esc(T(g.h).s)}${lg(g.h)}<i style="background:var(--home)"></i></span></div>
      ${cmp([['Carreras', g.as, g.hs, g.as, g.hs], ['Hits', g.aH, g.hH, g.aH, g.hH], ['Errores', g.aE, g.hE, g.aE, g.hE, true], ['Carreras por cada hit', f2(rph(g.as, g.aH)), f2(rph(g.hs, g.hH)), rph(g.as, g.aH), rph(g.hs, g.hH)]])}</div>`;
  }
  const noLine = `<div class="note bbno"><b>Sin alineaciones.</b> Nuestro proveedor de datos no entrega orden al bat, lanzadores ni estadísticas de jugadores en béisbol, así que no las mostramos.</div>`;
  const venueOf = g => { const t = T(g.h); return [t.ven, t.city].filter(Boolean).join(' · '); };
  const info = g => { const i = iso(g), p = lp(i), s = serie(g), n = gameNo(g); return `<div class="blk"><h3>Información</h3>${venueOf(g) ? kv('Sede', esc(venueOf(g))) : ''}${kv('Inicio', `${DOWL[p.w]} ${p.d} ${MES[p.m]} ${p.y} · ${hm(i)}`)}${kv('Competencia', `${LGS[g.lg].n} · ${stageOf(g)}${s && s.post ? ` · Juego ${n}` : ''}`)}</div>`; };
  function serieBlock(g) {           // la serie completa, juego por juego
    const s = serie(g); if (!s || s.gs.length < 2) return ''; const hi = Math.max(s.wa, s.wb), lo = Math.min(s.wa, s.wb);
    const head = s.post ? (s.win ? `${esc(T(s.win).s)} ${s.inc ? 'avanzó' : `ganó ${hi}–${lo}`}` : `Serie ${s.wa}–${s.wb}`) : (s.gs.every(x => x.st !== 'sched') ? (s.win ? `${esc(T(s.win).s)} ${lo === 0 && s.gs.length >= 3 ? 'barrió' : 'ganó'} ${hi}–${lo}` : `Dividida ${hi}–${lo}`) : `Serie ${s.wa}–${s.wb}`);
    return `<div class="blk"><h3>${s.post ? KIND[s.kind] : 'La serie'} · ${head}</h3><div class="bbsg">${s.gs.map((x, n) => { const p = lp(iso(x)); return fin(x) ? `<button data-go="bbg:${x.id}" class="${x === g ? 'on' : ''}"><small>J${n + 1} · ${p.d} ${MES[p.m]}</small><b>${x.as}–${x.hs}</b><i>${T(won(x)).a}</i></button>` : `<button class="${x === g ? 'on' : ''} off" ${x.st === 'sched' ? `data-go="bbg:${x.id}"` : ''}><small>J${n + 1} · ${p.d} ${MES[p.m]}</small><b>${x.st === 'sched' ? hm(iso(x)) : '—'}</b><i>${{post:'Pospuesto', nodata:'Sin marcador', canc:'Cancelado', abd:'Suspendido', sched:'Por jugar'}[x.st]}</i></button>`; }).join('')}</div>
      ${s.inc ? `<div class="cap">El proveedor marca ${pl(s.miss, 'juego', 'juegos')} de esta serie como terminado${s.miss > 1 ? 's' : ''}, pero sin marcador. ${esc(T(s.win).s)} es quien aparece en la ronda siguiente.</div>` : ''}</div>`;
  }
  const paneResumen = g => `<div class="blk"><h3>El juego en una línea</h3><div class="story">${story(g)}</div></div>${flowChart(g)}${inningBars(g)}${rheBlock(g)}${serieBlock(g)}${noLine}${info(g)}`;

  /* ── Estadísticas: lo poco que da el proveedor, contra lo que cada equipo hizo en la temporada ── */
  function paneStats(g) {
    const st = stand(g.lg), sa = st[g.a], sh = st[g.h], A = T(g.a), H = T(g.h), head = `<div class="sides"><span><i style="background:var(--away)"></i>${lg(g.a)}${esc(A.s)}</span><span>${esc(H.s)}${lg(g.h)}<i style="background:var(--home)"></i></span></div>`;
    const part = (arr, x) => [sum(arr.slice(0, 3)), sum(arr.slice(3, 6)), sum(arr.slice(6, 9)), x || 0], pa = part(g.ai, g.ax), ph = part(g.hi, g.hx), ext = g.ax != null || g.hx != null, labs = ['1.ª a 3.ª', '4.ª a 6.ª', '7.ª a 9.ª', 'Extra'];
    const prow = (tid, p, v, tot) => `<div class="nfy"><div class="hd"><span>${lg(tid)}${esc(T(tid).s)}</span><b>${tot}<small>carreras</small></b></div><div class="nfb bbp" style="--c:var(${v})">${p.map((x, k) => k === 3 && !ext ? '' : `<i class="${x ? '' : 'z'}" style="flex:${Math.max(x, .6)}">${x}</i>`).join('')}</div></div>`;
    const vsAvg = (tid, s, home) => { if (!s || !s.hn) return ''; const n = s.w + s.l, rows = [['Carreras', home ? g.hs : g.as, s.rf / n, false], ['Carreras permitidas', home ? g.as : g.hs, s.ra / n, true]];
      if (g.aH != null) rows.push(['Hits', home ? g.hH : g.aH, s.h / s.hn, false], ['Errores', home ? g.hE : g.aE, s.e / s.hn, true]);
      const mx = k => Math.max(rows[k][1], rows[k][2]) * 1.25 || 1;
      return `<div class="bbav" style="--c:var(${home ? '--home' : '--away'})"><div class="nfgh">${lg(tid)}${esc(T(tid).s)}</div>${rows.map(([l, v, avg, low], k) => { const good = low ? v < avg : v > avg, same = Math.abs(v - avg) < Math.max(.5, avg * .2);
        return `<div class="r"><span>${l}</span><div class="t"><i style="width:${v / mx(k) * 100}%"></i><em style="left:${avg / mx(k) * 100}%"></em></div><b class="${same ? '' : good ? 'up' : 'dn'}">${v}</b><small>prom. ${f1(avg)}</small></div>`; }).join('')}</div>`; };
    const reg = regular(g.lg), key = x => `${Math.max(x.as, x.hs)}–${Math.min(x.as, x.hs)}`, freq = memo('fq' + g.lg, () => { const c = {}; for (const x of reg) c[key(x)] = (c[key(x)] || 0) + 1; return Object.entries(c).sort((a, b) => b[1] - a[1]); });
    const fi = freq.findIndex(f => f[0] === key(g)), avgR = reg.reduce((a, x) => a + x.as + x.hs, 0) / reg.length, tot = g.as + g.hs;
    return `${rheBlock(g)}<div class="blk"><h3>En qué tramo del juego anotaron</h3>${prow(g.a, pa, '--away', g.as)}${prow(g.h, ph, '--home', g.hs)}<div class="lg bbpl">${labs.slice(0, ext ? 4 : 3).map((l, k) => `<span><i style="opacity:${1 - k * .22}"></i>${l}</span>`).join('')}</div></div>
      ${sa && sh && sa.hn ? `<div class="pc"><div class="pch up"><b>Contra su promedio de la temporada</b></div>${vsAvg(g.a, sa, 0)}${vsAvg(g.h, sh, 1)}<div class="cap" style="padding:0 14px 12px;margin:0">La barra es lo de este juego; la marca, su promedio por juego en ${B.season}.</div></div>` : ''}
      <div class="blk"><h3>Qué tan común fue este marcador</h3><div class="tiles c3">${tile(fi >= 0 ? freq[fi][1] : 0, `${fi >= 0 && freq[fi][1] === 1 ? 'vez' : 'veces'} un ${key(g)} en ${B.season}`)}${tile(fi >= 0 ? ord(fi + 1) : '—', 'marcador más repetido')}${tile(tot, `carreras · la liga promedia ${f1(avgR)}`)}</div>
        <div class="bbfq">${(fi < 8 ? freq.slice(0, 8) : [...freq.slice(0, 7), freq[fi]]).map(f => `<div class="${f[0] === key(g) ? 'on' : ''}"><i style="height:${f[1] / freq[0][1] * 100}%"></i><b>${f[0]}</b><small>${f[1]}</small></div>`).join('')}</div><div class="cap">Los marcadores más repetidos de la temporada regular de ${LGS[g.lg].n}${fi >= 8 ? ' y, al final, el de este juego' : ''}.</div></div>${noLine}`;
  }

  /* ── Tabla ── */
  function standRows(rows, hi, o) {
    const stk = s => s ? `<span class="${s[0] === 'G' ? 'up' : 'dn'}">${s}</span>` : '—';
    return `<div class="st-t nft"><table><colgroup><col class="c1"><col class="c2"><col class="cn"><col class="cn"><col class="cpc"><col class="cn"><col class="cl"><col class="cr"></colgroup><tr><th>#</th><th>Equipo</th><th>G</th><th>P</th><th>%</th><th>JD</th><th>DIF</th><th>Racha</th></tr>${rows.map((s, n) => { const df = s.rf - s.ra, ref = o.ref ? o.ref(s, n) : rows[0], d = ref === s ? 0 : gb(s, ref);
      return `<tr data-bb="team:${s.t}" class="${o.champs ? (n < o.champs ? 'z1' : n < o.cut ? 'z2' : '') : ''} ${o.cut && n === o.cut - 1 ? 'cut' : ''} ${hi.includes(+s.t) ? 'me' : ''}"><td>${n + 1}</td><td class="tn"><span>${lg(s.t)}<i>${esc(T(s.t).s)}</i></span></td><td>${s.w}</td><td>${s.l}</td><td>${pct3(s.w, s.l)}</td><td>${d < 0 ? '+' : ''}${gbTxt(d)}</td><td class="${df >= 0 ? 'up' : 'dn'}">${df > 0 ? '+' : ''}${df}</td><td>${stk(s.stk)}</td></tr>`; }).join('')}</table></div>`;
  }
  function paneTabla(k, hi, c) {
    const st = stand(k), confs = k === 'mlb' ? ['LA', 'LN'] : ['Norte', 'Sur'], mine = hi.length ? T(hi[hi.length - 1]).conf : confs[0], cur = c.stand || mine || confs[0];
    let h = `<div class="tseg">${[...confs.map(x => [x, k === 'mlb' ? CONF[x] : CONF[x]]), ...(k === 'mlb' ? [['div', 'Divisiones']] : [])].map(([x, l]) => `<button data-set="stand=${x}" aria-pressed="${cur === x}">${l}</button>`).join('')}</div>`;
    if (cur === 'div') h += confs.flatMap(cf => ['Este', 'Central', 'Oeste'].map(d => [cf, d])).sort((x, y) => hi.some(t => T(t).conf === y[0] && T(t).div === y[1]) - hi.some(t => T(t).conf === x[0] && T(t).div === x[1]))
      .map(([cf, d]) => `<div class="subh">${CONF[cf]} · ${d}</div>${standRows(teamsOf(k).filter(t => T(t).conf === cf && T(t).div === d).map(t => st[t]).sort(byPct), hi, {})}`).join('');
    else { const sd = seeds(k, cur), cutS = sd.order[sd.cut - 1];
      h += standRows(sd.order, hi, {champs:sd.champs, cut:sd.cut, ref:k === 'mlb' ? (s, n) => n < sd.champs ? s : cutS : null})
        + `<div class="lg">${k === 'mlb' ? `<span><i style="background:var(--emerald)"></i>Campeones de división (1–3)</span><span><i style="background:var(--accent)"></i>Comodines (4–6)</span>` : `<span><i style="background:var(--emerald)"></i>Clasificados a la postemporada (1–6)</span>`}</div>`; }
    return h + `<div class="cap">Temporada regular ${B.season}, calculada con los resultados de cada juego. JD: juegos de diferencia${k === 'mlb' && cur !== 'div' ? ' respecto al último comodín (los que entran llevan +)' : ' respecto al primero'}. DIF: carreras anotadas menos permitidas.</div>`;
  }

  /* ── Historial ── */
  const teamGames = t => memo('tg' + t, () => ALL.filter(g => (g.a === t || g.h === t) && g.y === B.season && (g.k < 0 || B.SR[g.k][0] !== 'asg')));
  const resOf = (g, t) => won(g) === t ? 'g' : 'p';
  const h2row = (x, cur) => { const p = lp(new Date(x[0] * 1000).toISOString()), hw = x[4] > x[3]; return `<${x[5] ? `button data-go="bbg:${x[5]}"` : 'div'} class="h2 ${cur ? 'cur' : ''}"><div class="dd">${p.d} ${MES[p.m]} ${p.y}</div><div class="mm"><div class="ln ${hw ? '' : 'w'}">${lg(x[1])}${esc(T(x[1]).s)}<b>${x[3]}</b></div><div class="ln ${hw ? 'w' : ''}">${lg(x[2])}${esc(T(x[2]).s)}<b>${x[4]}</b></div></div></${x[5] ? 'button' : 'div'}>`; };
  function meetings(g) {
    const season = ALL.filter(x => fin(x) && x.y === B.season && ((x.a === g.a && x.h === g.h) || (x.a === g.h && x.h === g.a))).map(x => [x.ts, x.a, x.h, x.as, x.hs, x.id]).reverse();
    const key = [g.a, g.h].sort((a, b) => a - b).join('-'), H = B.H[key], first = +key.split('-')[0];
    return {season, old:H ? H[3] : [], all:H ? {[first]:H[0], [first === g.a ? g.h : g.a]:H[1], y0:H[2]} : null};
  }
  function paneH2H(g) {
    const m = meetings(g), w = t => m.season.filter(x => (x[4] > x[3] ? x[2] : x[1]) === t).length, A = T(g.a), H = T(g.h);
    const lastOf = tid => teamGames(tid).filter(x => fin(x) && x.ts <= g.ts && x.id !== g.id).slice(-5).reverse().map(x => { const home = x.h === tid, opp = home ? x.a : x.h, r = resOf(x, tid), dp = lp(iso(x));
      return `<button data-go="bbg:${x.id}" class="grow"><span class="dd">${dp.d} ${MES[dp.m]}</span><span class="mm"><span class="ln me">${lg(opp)}${home ? 'vs' : 'en'} ${esc(T(opp).s)}</span></span><span class="scs"><b>${home ? x.hs : x.as}–${home ? x.as : x.hs}</b></span><span class="res ${r}">${r.toUpperCase()}</span><span class="chv">›</span></button>`; }).join('');
    let h = m.season.length ? `<div class="blk"><h3>Entre ellos en ${B.season}</h3><div class="series"><div class="s">${lg(g.a)}${esc(A.s)}</div><span class="n">${w(g.a)} – ${w(g.h)}</span><div class="s">${lg(g.h)}${esc(H.s)}</div></div>
        ${m.all ? `<div class="bbat"><span>Desde ${m.all.y0}</span><div class="trk"><i style="flex:${m.all[g.a] + w(g.a)};background:var(--away)"></i><i style="flex:${m.all[g.h] + w(g.h)};background:var(--home)"></i></div><b>${m.all[g.a] + w(g.a)} – ${m.all[g.h] + w(g.h)}</b></div>` : ''}</div>
      <div class="blk"><h3>Juegos de ${B.season}</h3>${m.season.map(x => h2row(x, x[5] === g.id)).join('')}</div>` : '';
    if (m.old.length) h += `<div class="blk"><h3>Temporadas anteriores</h3>${m.old.map(x => h2row(x)).join('')}</div>`;
    if (!m.season.length && !m.old.length) h += `<div class="note"><b>Sin enfrentamientos anteriores.</b> El proveedor no tiene juegos entre estos equipos.</div>`;
    for (const t of [g.a, g.h]) h += `<div class="pc"><div class="pch up"><b>${lg(t)} Últimos 5 de ${esc(T(t).s)}</b><span>${rec(t)}</span></div>${lastOf(t)}</div>`;
    return h + `<div class="cap">Temporada regular y postemporada; la pretemporada no cuenta.</div>`;
  }

  /* ── Previa (primera versión: lo que ya hay antes del día del juego) ── */
  function panePrevia(g) {
    const st = stand(g.lg), row = (l, a, b) => `<div class="vs"><b>${a}</b><span>${l}</span><b>${b}</b></div>`, s = t => st[t], m = meetings(g), i = iso(g), p = lp(i), dots = t => `<span class="fb">${s(t).res.slice(-5).map(r => `<i class="${r}">${r.toUpperCase()}</i>`).join('')}</span>`;
    const place = t => { const sd = seeds(g.lg, T(t).conf), n = sd.order.indexOf(s(t)) + 1; return `${ord(n)} · ${CONF[T(t).conf]}`; }, old = [...m.season.map(x => x.slice(0, 5)), ...m.old];
    return `<div class="blk"><h3>Cómo terminaron ${B.season}</h3><div class="sides"><span>${lg(g.a)}${esc(T(g.a).s)}</span><span>${esc(T(g.h).s)}${lg(g.h)}</span></div>
        ${row('Récord', rec(g.a), rec(g.h))}${row('Lugar', place(g.a), place(g.h))}${row('Últimos 5', dots(g.a), dots(g.h))}${row('De visitante / En casa', `${s(g.a).aw}-${s(g.a).al}`, `${s(g.h).hw}-${s(g.h).hl}`)}${row('Carreras por juego', f1(s(g.a).rf / (s(g.a).w + s(g.a).l)), f1(s(g.h).rf / (s(g.h).w + s(g.h).l)))}${row('Carreras permitidas', f1(s(g.a).ra / (s(g.a).w + s(g.a).l)), f1(s(g.h).ra / (s(g.h).w + s(g.h).l)))}</div>
      ${old.length ? `<div class="blk"><h3>Últimos enfrentamientos</h3>${old.slice(0, 3).map(x => h2row(x)).join('')}<button class="more" data-set="tab=h2h" style="display:block;width:100%;text-align:center;margin-top:8px;padding-bottom:0">Ver historial ›</button></div>` : ''}
      <div class="note"><b>Predicciones y lectura de momios:</b> llegan en el siguiente paso. El proveedor publica los momios el mismo día del juego.</div>${noLine}
      <div class="blk"><h3>Información</h3>${venueOf(g) ? kv('Sede', esc(venueOf(g))) : ''}${kv('Inicio', `${DOWL[p.w]} ${p.d} ${MES[p.m]} ${p.y} · ${hm(i)}`)}${kv('Competencia', `${LGS[g.lg].n} · Temporada ${g.y}`)}</div>`;
  }

  /* ── Pantalla del juego ── */
  function game(c) {
    const g = byId(c.id), f = fin(g), tabs = f ? [['resumen', 'Resumen'], ['stats', 'Estadísticas'], ['tabla', 'Tabla'], ['h2h', 'Historial']] : [['resumen', 'Previa'], ['tabla', 'Tabla'], ['h2h', 'Historial']];
    if (!tabs.some(t => t[0] === c.tab)) c.tab = 'resumen';
    const i = iso(g), p = lp(i), s = serie(g), fol = (k, cls) => T(k).as ? '' : `<button class="fol ${cls} ${S.fo.has('bb' + k) ? 'on' : ''}" data-bb="fol:${k}" aria-label="Seguir a ${esc(T(k).s)}">${S.fo.has('bb' + k) ? '✓' : '+'}</button>`;
    const pane = {resumen:() => f ? paneResumen(g) : panePrevia(g), stats:() => paneStats(g), tabla:() => paneTabla(g.lg, [g.a, g.h].filter(t => !T(t).as), c), h2h:() => paneH2H(g)}[c.tab]();
    const ttl = `<button class="ttl" data-go="bbl:${g.lg}">${lgi(g.lg)}<span>${LGS[g.lg].n} · ${f || g.k >= 0 ? stageOf(g) + (s && s.post ? ` · Juego ${gameNo(g)}` : '') : `Temporada ${g.y}`}</span></button>`, prof = k => T(k).as ? '' : `data-bb="team:${k}"`;
    const gt = `<div class="gtabs" role="tablist">${tabs.map(([k, l]) => `<button class="gt" role="tab" data-set="tab=${k}" aria-selected="${c.tab === k}">${l}</button>`).join('')}</div><div class="pane">${pane}</div>`;
    if (!f) { const today = dk(g) === todayK(), side = (k, l) => `<button class="side" ${prof(k)}>${lg(k)}<b>${esc(T(k).s)}</b><small>${l}<br>${rec(k)} en ${B.season}</small></button>`;
      return `<div class="view" style="${pair(g)}"><div class="top">${backBtn}<div class="tt">${ttl}<div class="mini">${lg(g.a)}<span class="ms"><b>${hm(i)}</b><small>${today ? 'Hoy' : `${DOWL[p.w]} ${p.d} ${MES[p.m]}`}</small></span>${lg(g.h)}</div></div><button class="ib sm" data-toast="Se comparte el juego como imagen.">${shareIc}</button></div>
        <div class="scroll"><div class="whenp"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>${hm(i)} · ${DOWL[p.w]} ${p.d} ${MES[p.m]} ${p.y}</div>
          <div class="hero pre nfh">${fol(g.a, '')}${side(g.a, 'Visitante')}<div class="mid"><div class="vsx">VS</div><div class="cd" data-cd="${g.ts * 1000}">${cdText(g.ts * 1000 - nowMs())}</div></div>${side(g.h, 'Local')}${fol(g.h, '')}</div>${gt}</div></div>`; }
    const lw = g.as > g.hs, rw = g.hs > g.as, ext = g.ax != null || g.hx != null, n = g.ai.length;
    const cell = (v, k, home) => v == null ? (home && k === n - 1 ? '<td class="x">X</td>' : '<td></td>') : `<td class="${v > 0 ? 'hi' : ''}">${v}</td>`;
    const row = (tid, q, x, R, Hh, E, win, home) => `<tr class="${win ? '' : 'lose'}"><td class="tn">${lg(tid)}${T(tid).a}</td>${Array.from({length:n}, (_, k) => cell(q[k], k, home)).join('')}${ext ? `<td class="${x > 0 ? 'hi' : ''}">${x || 0}</td>` : ''}<td class="tot">${R}</td><td class="he">${Hh == null ? '–' : Hh}</td><td class="he">${E == null ? '–' : E}</td></tr>`;
    const ls = `<div class="ls bbls"><table><tr><th class="tn"></th>${Array.from({length:n}, (_, k) => `<th>${k + 1}</th>`).join('')}${ext ? '<th>EE</th>' : ''}<th class="tot">C</th><th>H</th><th>E</th></tr>${row(g.a, g.ai, g.ax, g.as, g.aH, g.aE, lw, 0)}${row(g.h, g.hi, g.hx, g.hs, g.hH, g.hE, rw, 1)}</table></div>`;
    const sidew = (k, l) => `<div class="sidew"><button class="side" ${prof(k)}>${lg(k)}<b>${esc(T(k).n)}</b><small>${l}${rec(k) ? ' · ' + rec(k) : ''}</small></button>${fol(k, 'bdg')}</div>`, sx = serieTxt(g);
    return `<div class="view" style="${pair(g)}"><div class="top">${backBtn}<div class="tt">${ttl}<div class="mini">${lg(g.a)}<span class="ms"><b>${g.as} – ${g.hs}</b><small>Final</small></span>${lg(g.h)}</div></div><button class="ib sm" data-toast="Se comparte el resultado como imagen.">${shareIc}</button></div>
      <div class="scroll"><div class="hero">${sidew(g.a, 'Visitante')}<div class="mid"><div class="big"><span class="${lw ? '' : 'lo'}">${g.as}</span><span class="d">–</span><span class="${rw ? '' : 'lo'}">${g.hs}</span></div><div class="st">Final${ext ? ' · entradas extra' : n < 9 ? ` · ${n} entradas` : ''} · ${p.d} ${MES[p.m]}</div></div>${sidew(g.h, 'Local')}</div>
        ${sx ? `<div class="bbser">${esc(sx.replace(/^Juego \d+( de \d+)? · /, s && s.post ? '' : '$&'))}</div>` : ''}${ls}${gt}</div></div>`;
  }

  /* ── Liga: clasificación, postemporada, números y equipos ── */
  const folBtn = (key, lab) => `<button class="follow ${S.fo.has(key) ? 'on' : ''}" data-bb="fo:${key}">${S.fo.has(key) ? '✓ Siguiendo' : lab || '+ Seguir'}</button>`;
  const topP = (icon, title) => `<div class="top">${backBtn}<div class="tt"><span class="ttl"></span><div class="mini">${icon}<span class="ms"><b>${esc(title)}</b></span></div></div><span class="ib"></span></div>`;
  function bracket(k) {
    const order = k === 'mlb' ? ['ws', 'cs', 'ds', 'wc'] : ['p4', 'p3', 'p2', 'p1'], all = B.SR.map((s, n) => ({n, kind:s[0], g:byId(s[1])})).filter(x => x.g.lg === k && order.includes(x.kind)), ch = champ(k);
    const one = x => { const s = serie(x.g), row = (t, w, o) => `<div class="tr ${s.win === t ? 'w' : ''}">${lg(t)}<span>${esc(T(t).s)}</span><small>${rec(t)}</small><b>${w}</b></div>`;
      return `<div class="bbsr"><div class="tm2">${row(s.a, s.wa)}${row(s.b, s.wb)}</div><div class="bbsg sm">${s.gs.map((y, n) => fin(y) ? `<button data-go="bbg:${y.id}" class="${won(y) === s.win ? 'w' : ''}"><small>J${n + 1}</small><b>${y.as}–${y.hs}</b><i>${T(won(y)).a}</i></button>` : `<button class="off" data-toast="El proveedor no tiene el marcador de este juego."><small>J${n + 1}</small><b>—</b><i>s/d</i></button>`).join('')}</div>
        ${s.inc ? `<div class="cap" style="margin-top:6px">Faltan marcadores en el proveedor; avanzó ${esc(T(s.win).s)}.</div>` : ''}</div>`; };
    return (ch && ch.win ? `<div class="gpc sov bbo" style="margin:0;width:100%"><button class="chm t" data-go="bbg:${ch.gs[ch.gs.length - 1].id}" style="margin-top:0"><span class="lg">${lg(ch.win)}</span><span class="tx"><small>🏆 Campeón ${B.season}</small><b>${esc(T(ch.win).n)}</b><span>${KIND[ch.kind]} · ${Math.max(ch.wa, ch.wb)}–${Math.min(ch.wa, ch.wb)}</span></span></button></div>` : '')
      + order.map(kd => { const l = all.filter(x => x.kind === kd); return l.length ? `<div class="pc"><div class="pch up"><b>${KIND[kd]}</b><span>al mejor de ${BEST[kd]}</span></div>${l.map(one).join('')}</div>` : ''; }).join('')
      + `<div class="cap">El proveedor etiqueta mal las rondas (la de comodines y la Serie Mundial llegan con el mismo nombre): aquí se ordenan por fechas y cruces.</div>`;
  }
  function numbers(k) {              // la temporada regular en números, todo calculado con las pizarras
    const reg = regular(k), n = reg.length, runs = reg.reduce((a, g) => a + g.as + g.hs, 0), wh = reg.filter(g => g.aH != null), hits = wh.reduce((a, g) => a + g.aH + g.hH, 0), errs = wh.reduce((a, g) => a + g.aE + g.hE, 0);
    const one = reg.filter(g => Math.abs(g.as - g.hs) === 1).length, ext = reg.filter(g => g.ax != null || g.hx != null).length, sho = reg.filter(g => !g.as || !g.hs).length, wo = reg.filter(walkoff).length, hw = reg.filter(g => g.hs > g.as).length;
    const inn = Array(9).fill(0); for (const g of reg) { g.ai.forEach((v, i) => { inn[i] += v || 0; }); g.hi.forEach((v, i) => { inn[i] += v || 0; }); } const mx = Math.max(...inn), bi = inn.indexOf(mx);
    const first = reg.filter(g => { const e = timeline(g).ev.find(x => x.r); return e && ((e.half === 1) === (g.hs > g.as)); }).length;
    const come = reg.filter(g => { const hwn = g.hs > g.as; return Math.max(0, ...timeline(g).ev.map(e => hwn ? e.lead : -e.lead)) >= 3; }).length;
    const st = stand(k), top = (fn, low) => teamsOf(k).map(t => st[t]).sort((a, b) => low ? fn(a) - fn(b) : fn(b) - fn(a))[0], gp = s => s.w + s.l;
    const ldr = (lab, s, v) => `<button class="lrow" data-bb="team:${s.t}">${lg(s.t)}<span class="tx"><b>${esc(T(s.t).s)}</b><small>${lab}</small></span><span class="val">${v}</span></button>`;
    const a = top(s => s.rf / gp(s)), b = top(s => s.ra / gp(s), true), c = top(s => s.h / (s.hn || 1)), d = top(s => s.e / (s.hn || 1), true), e = top(s => s.r1w / ((s.r1w + s.r1l) || 1)), f = top(s => s.sho), g2 = top(s => s.hw / ((s.hw + s.hl) || 1)), h = top(s => s.aw / ((s.aw + s.al) || 1));
    return `<div class="tiles c3">${tile(n.toLocaleString('es-MX'), 'Juegos')}${tile(f1(runs / n), 'Carreras por juego')}${tile(f1(hits / (wh.length || 1)), 'Hits por juego')}${tile(Math.round(hw / n * 100) + '%', 'Gana el local')}${tile(Math.round(one / n * 100) + '%', 'Por una carrera')}${tile(Math.round(first / n * 100) + '%', 'Gana quien anota primero')}${tile(ext, 'Con entradas extra')}${tile(sho, 'Blanqueadas')}${tile(wo, 'Dejados en el terreno')}</div>
      <div class="blk viz"><h3>En qué entrada cae la carrera</h3><div class="bbin">${inn.map((v, i) => `<div class="${i === bi ? 'on' : ''}"><small>${Math.round(v / runs * 100)}%</small><i style="height:${v / mx * 100}%"></i><b>${i + 1}</b></div>`).join('')}</div><div class="cap">Parte de todas las carreras de la temporada que se anotó en cada entrada. La ${bi + 1}.ª es la más productiva. En ${pl(come, 'juego', 'juegos')} ganó un equipo que perdía por 3 o más.</div></div>
      <div class="pc"><div class="pch up"><b>Los mejores equipos en…</b><span>temporada regular</span></div>${ldr('Carreras por juego', a, f1(a.rf / gp(a)))}${ldr('Menos carreras permitidas por juego', b, f1(b.ra / gp(b)))}${ldr('Hits por juego', c, f1(c.h / c.hn))}${ldr('Menos errores por juego', d, f2(d.e / d.hn))}${ldr('Juegos de una carrera', e, `${e.r1w}-${e.r1l}`)}${ldr('Blanqueadas a favor', f, f.sho)}${ldr('En casa', g2, `${g2.hw}-${g2.hl}`)}${ldr('De visitante', h, `${h.aw}-${h.al}`)}</div>
      <div class="cap">Sin jugadores: el proveedor no entrega estadísticas individuales, por eso aquí no hay líderes de bateo ni de pitcheo.</div>`;
  }
  function league(c) {
    const k = c.lg, L = LGS[k], tabs = [['tabla', 'Clasificación'], ['post', 'Postemporada'], ['nums', 'Números'], ['equipos', 'Equipos']]; if (!tabs.some(x => x[0] === c.tab)) c.tab = 'tabla';
    const ch = champ(k), st = stand(k), confs = k === 'mlb' ? ['LA', 'LN'] : ['Norte', 'Sur'];
    const pane = c.tab === 'tabla' ? paneTabla(k, [], c) : c.tab === 'post' ? bracket(k) : c.tab === 'nums' ? numbers(k)
      : (k === 'mlb' ? confs.flatMap(cf => ['Este', 'Central', 'Oeste'].map(d => [`${CONF[cf]} · ${d}`, teamsOf(k).filter(t => T(t).conf === cf && T(t).div === d)])) : confs.map(cf => [CONF[cf], teamsOf(k).filter(t => T(t).conf === cf)]))
        .map(([lab, l]) => `<div class="pc pad"><h4>${lab}</h4><div class="tiles ${k === 'mlb' ? 'c5' : 'c4'}">${l.map(t => st[t]).sort(byPct).map(s => `<button class="tile tm3" data-bb="team:${s.t}">${lg(s.t)}<b>${esc(T(s.t).s)}</b><span>${s.w}-${s.l}</span></button>`).join('')}</div></div>`).join('');
    return `<div class="view">${topP(lgi(k), L.n)}<div class="scroll"><div class="phero"><div class="lbox xl">${lgi(k)}</div><h2 class="xl">${L.full}</h2><div class="aff"><span>${L.fl} ${L.country} · Temporada ${B.season}</span></div>
        ${strip([[teamsOf(k).length, 'Equipos'], [regular(k).length.toLocaleString('es-MX'), 'Juegos'], [ch && ch.win ? T(ch.win).a : '—', 'Campeón']])}${folBtn(L.fo, 'Seguir liga')}</div>${ptabs(tabs, c)}<div class="pane p2">${pane}</div></div></div>`;
  }

  /* ── Hojas, toques y lo común ── */
  function sheet(a) {
    if (a === 'cal') { const first = (k, kind) => ALL.find(g => g.lg === k && g.k >= 0 && B.SR[g.k][0] === kind), lastG = (k, kind) => [...ALL].reverse().find(g => g.lg === k && g.k >= 0 && B.SR[g.k][0] === kind), nx = nextOf('mlb');
      const rows = [['mlb', 'Día inaugural', first('mlb', 'r')], ['lmb', 'Día inaugural', first('lmb', 'r')], ['lmb', 'Juego de Estrellas', ALL.find(g => g.lg === 'lmb' && g.k >= 0 && B.SR[g.k][0] === 'asg')], ['mlb', 'Juego de Estrellas', ALL.find(g => g.lg === 'mlb' && g.k >= 0 && B.SR[g.k][0] === 'asg')],
        ['lmb', 'Empieza la postemporada', first('lmb', 'p1')], ['lmb', 'Serie del Rey · último juego', lastG('lmb', 'p4')], ['mlb', 'Último día de temporada regular', lastG('mlb', 'r')], ['mlb', 'Empieza la postemporada', first('mlb', 'wc')], ['mlb', 'Serie Mundial · Juego 1', first('mlb', 'ws')], ['mlb', 'Serie Mundial · último juego', lastG('mlb', 'ws')], ['mlb', `Día inaugural ${B.season + 1}`, nx]]
        .filter(r => r[2]).sort((x, y) => x[2].ts - y[2].ts);
      return {title:'Calendario de béisbol', body:`<div class="cap" style="margin:0 0 8px">En la app abre el calendario del mes. Aquí van las fechas clave para saltar rápido.</div><div class="sec" style="margin:0">${rows.map(([k, l, g]) => `<button class="mrw" data-bb="day:${dk(g)}">${lgi(k)}<b>${l}</b><span class="n" style="text-align:right">${dShort(dk(g))}</span><span class="chv">›</span></button>`).join('')}</div>`}; }
    return {title:'', body:''};
  }
  function click(v) {
    const [k, a] = v.split(':');
    if (k === 'day') { S.bbd = a; S.sheet = null; S.nav = []; render(); const sc = $('.scroll'); if (sc) sc.scrollTop = 0; return; }
    if (k === 'fol') { const key = 'bb' + a, onF = !S.fo.has(key); S.fo[onF ? 'add' : 'delete'](key); return toast(onF ? `Siguiendo a ${T(a).s}. Te avisaremos de sus juegos.` : `Dejaste de seguir a ${T(a).s}.`); }
    if (k === 'fo') { S.fo[S.fo.has(a) ? 'delete' : 'add'](a); return render(true); }
    if (k === 'team') return toast(`El perfil de ${T(a).s} llega en el siguiente paso.`);
  }
  function init() {                  // encabezado compacto al desplazar y lectura del flujo al tocar la gráfica
    const ph = $('#phone'), sc = $('.scroll', ph), top = $('.top', ph), c = cur();
    if (c && /^bb[gl]$/.test(c.k) && sc && top) { const lim = c.k === 'bbg' && fin(byId(c.id)) ? 118 : 150, f = () => top.classList.toggle('compact', sc.scrollTop > lim); sc.addEventListener('scroll', f, {passive:true}); f(); }
    const el = $('#bbw'); if (!el || !FLOW) return; const {g, tl, x, W, L, R, n} = FLOW, tip = $('#bbt'), ch = $('#bbc');
    const move = e => { const r = el.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * W, k = Math.max(0, Math.min(n, Math.round((px - L) / (W - L - R) * n))), ev = k ? tl.ev[k - 1] : null, ph2 = ev ? ev.p : tl.base;
      ch.setAttribute('x1', x(k)); ch.setAttribute('x2', x(k)); tip.hidden = false;
      tip.innerHTML = `<b>${ev ? halfTxt(ev) : 'Antes del primer lanzamiento'}</b><span><i style="background:var(--away)"></i>${esc(T(g.a).s)}<em>${ev ? ev.as : 0}</em></span><span><i style="background:var(--home)"></i>${esc(T(g.h).s)}<em>${ev ? ev.hs : 0}</em></span>
        <span class="pl2">${ev && ev.r ? `${ev.half === 2 ? 'Se anotaron' : esc(T(ev.half ? g.h : g.a).s) + ' anotó'} ${ev.r}. ` : ''}Probabilidad de ganar: ${esc(T(g.a).a)} ${Math.round((1 - ph2) * 100)}% · ${esc(T(g.h).a)} ${Math.round(ph2 * 100)}%</span>`;
      tip.style.left = Math.max(0, Math.min(r.width - 170, x(k) / W * r.width + (x(k) > W / 2 ? -178 : 10))) + 'px'; };
    el.addEventListener('pointermove', move); el.addEventListener('pointerdown', move);
    el.addEventListener('pointerleave', () => { tip.hidden = true; ch.setAttribute('x1', -9); ch.setAttribute('x2', -9); });
  }
  const menu = () => { if (!B) return ''; const n = on(todayK()).length; return n ? pl(n, 'juego hoy', 'juegos hoy') : inSeason('mlb') || inSeason('lmb') ? 'Sin juegos hoy' : 'Fuera de temporada'; };
  return {load, ready:() => !!B, home, game, league, sheet, click, init, menu,
    nav:(k, i, x) => k === 'bbg' ? {k, id:+i, tab:'resumen'} : {k, lg:i || 'mlb', tab:x || 'tabla'},
    can:(k, i) => !!B && (k === 'bbg' ? !!BY[+i] && ['final', 'sched'].includes(BY[+i].st) : k === 'bbl' ? !i || !!LGS[i] : false)};
})();
