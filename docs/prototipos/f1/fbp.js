/* ── Fútbol: perfiles de equipo, jugador y liga (con el cuadro de las copas) y la búsqueda de fútbol ──
   Usa lo que entrega el proveedor (fb_prep.py → fbp.json): estadísticas de temporada del equipo, goles por tramo, formaciones,
   plantilla con foto, cifras de cada jugador por competencia, traspasos, títulos, lesiones, goleadores y el calendario entero
   de seis competencias. Lo que se puede ver mejor en una gráfica va en gráfica, y varias se pueden tocar.
   Perfil completo: 15 equipos y sus 488 jugadores. Los demás equipos muestran lo que hay de ellos (tabla, forma, partidos).
   Clases propias con prefijo «fq». */
const FBP = (function () {
  const X = FB.x, {T, LGA, lg, lgi, sn, byId, D, card, stt, fin, live, open, score, won, table, rowOf, paneTabla, dk, dShort, kParts, keyTs, now, pl, f1, iso, rtChip, rtCls, coPic, memo, pshort, ini, ZN} = X;
  const TM = id => (X.F.TM || {})[id], PL = id => { const p = (X.F.PL || {})[id]; if (p && p.id == null) p.id = +id; return p; }, LX = k => FBH.lx(k) || (X.F.LX || {})[k];
  const POSN = {G:'Portero', D:'Defensa', M:'Mediocampista', F:'Delantero'}, POSG = {G:'Porteros', D:'Defensas', M:'Mediocampistas', F:'Delanteros'};
  const MF = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s, sum = (a, f) => a.reduce((t, x) => t + (f(x) || 0), 0), pc = (a, b) => b ? Math.round(100 * a / b) : null;
  const shIc = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V4M8 8l4-4 4 4M5 13v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/></svg>`;
  const lupa = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.500-3.500"/></svg>`;
  const tabs = (list, c) => `<div class="ptabs fqpt" role="tablist">${list.map(([k, l]) => `<button class="pt" role="tab" data-set="tab=${k}" aria-selected="${c.tab === k}">${l}</button>`).join('')}</div>`;
  const seg = (key, opts, cur, cls = '') => `<div class="tseg ${cls}">${opts.map(([v, l]) => `<button data-set="${key}=${v}" aria-pressed="${String(cur) === String(v)}">${l}</button>`).join('')}</div>`;
  const chips = (key, opts, cur) => `<div class="schs fqch">${opts.map(([v, l]) => `<button class="sch" data-set="${key}=${v}" aria-pressed="${String(cur) === String(v)}">${l}</button>`).join('')}</div>`;
  const top = (title, share) => `<div class="top">${backBtn}<div class="tt"><span class="ttl">${title}</span></div><button class="ib sm" data-toast="${share}" aria-label="Compartir">${shIc}</button></div>`;
  const folBtn = (key, on, l1 = '＋ Seguir', l2 = '✓ Siguiendo') => `<button class="follow ${on ? 'on' : ''}" data-fb="fo:${key}" aria-pressed="${on}">${on ? l2 : l1}</button>`;

  /* ── Partidos de un equipo: toda su temporada si tiene perfil completo; si no, los que hay descargados ── */
  const allFx = () => memo('fqall', () => Object.values(X.BY));
  const teamFx = id => memo('fqt' + id, () => allFx().filter(g => (g.h === id || g.a === id) && g.st0 < 5).sort((a, b) => a.ts - b.ts));
  const lgFx = k => memo('fql' + k, () => (FBH.fx(k) || allFx().filter(g => g.lg === +k && g.st0 < 5)).slice().sort((a, b) => a.ts - b.ts));          // FBH.fx: los de una temporada anterior
  const res = (g, id) => { const [a, b] = score(g), w = won(g); return w < 0 ? 'E' : (w === 0) === (g.h === id) ? 'G' : 'P'; };
  const RC = {G:'g', E:'e', P:'p'};
  /* Fila compacta de un partido visto desde un equipo: fecha, competencia, rival, marcador y resultado. */
  function frow(g, id) {
    const home = g.h === id, riv = home ? g.a : g.h, p = kParts(dk(g)), f = fin(g), lv = live(g), [a, b] = f || lv ? score(g) : [null, null], r = f ? res(g, id) : '';
    return `<button class="fqm" ${open(g) ? `data-go="fbg:${g.id}"` : 'data-toast="Este partido no tiene detalle en el prototipo."'}><span class="d"><b>${p.d} ${MES[p.m]}</b><small>${esc((LGA(g.lg) || {}).n || '')}</small></span>
      <span class="rv">${lg(riv)}<span><b>${esc(sn(riv))}</b><small>${home ? 'En casa' : 'De visitante'} · ${esc(g.rd)}</small></span></span>
      ${f || lv ? `<span class="fqsc ${lv ? 'lv' : ''}">${home ? a : b}–${home ? b : a}${g.pen ? '<small>pen</small>' : ''}</span>${f ? `<i class="fqr ${RC[r]}">${r}</i>` : '<i class="fqr lv">●</i>'}` : `<span class="fqsc tp">${hm(iso(g))}</span><i class="fqr"></i>`}</button>`;
  }

  /* ── Evolución en la tabla: el lugar de cada equipo después de cada jornada, calculado con los resultados ── */
  const evo = k => memo('fqevo' + k, () => {
    const gs = lgFx(k).filter(g => /^Jornada \d+$/.test(g.rd) && fin(g)), rounds = [...new Set(gs.map(g => +g.rd.slice(8)))].sort((a, b) => a - b), tb = {}, out = {}, ids = new Set();
    for (const g of gs) { ids.add(g.h); ids.add(g.a); }
    for (const id of ids) { tb[id] = [0, 0, 0]; out[id] = []; }
    for (const r of rounds) {
      for (const g of gs) if (+g.rd.slice(8) === r) { const [a, b] = score(g); tb[g.h][0] += a > b ? 3 : a === b ? 1 : 0; tb[g.a][0] += b > a ? 3 : a === b ? 1 : 0; tb[g.h][1] += a - b; tb[g.a][1] += b - a; tb[g.h][2] += a; tb[g.a][2] += b; }
      [...ids].sort((x, y) => tb[y][0] - tb[x][0] || tb[y][1] - tb[x][1] || tb[y][2] - tb[x][2]).forEach((id, i) => out[id].push(i + 1));
    }
    return {rounds, pos:out, n:ids.size};
  });
  function evoChart(k, list, hi) {          // list: equipos a dibujar; hi: el resaltado. Cada jornada se puede tocar para leer su lugar.
    const e = evo(k); if (!e.rounds.length || e.rounds.length < 3) return '';
    const W = 100, H = 50, R = e.rounds.length, x = i => 2 + i * 96 / Math.max(1, R - 1), y = p => 3 + (p - 1) * 44 / Math.max(1, e.n - 1), yp = p => y(p) / H * 100;
    const line = id => { const ps = e.pos[id]; if (!ps) return ''; const on = id === hi; return `<polyline points="${ps.map((p, i) => `${x(i).toFixed(2)},${y(p).toFixed(2)}`).join(' ')}" class="${on ? 'on' : ''}" style="stroke:${T(id).c[0]}"/>`; };
    const cur = e.pos[hi] || [], key = `${k}-${hi}`, sel = S.fqe && S.fqe[0] === key && S.fqe[1] < cur.length ? S.fqe[1] : cur.length - 1, mid = Math.ceil(e.n / 2);
    const step = Math.ceil(R / 7), tk = []; for (let i = 0; i < R; i += step) tk.push(i);          // marcas del eje: unas siete, y siempre la última jornada
    if (tk[tk.length - 1] !== R - 1) { if (R - 1 - tk[tk.length - 1] < step * .6 && tk.length > 1) tk.pop(); tk.push(R - 1); }
    return `<div class="fqev"><div class="ch"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${[1, mid, e.n].map(p => `<path d="M2 ${y(p)}H98" class="gr"/>`).join('')}${tk.map(i => `<path d="M${x(i)} 2V48" class="gv"/>`).join('')}${list.filter(id => id !== hi).map(line).join('')}${line(hi)}</svg>
        ${cur.map((p, i) => `<i class="fqdt" style="left:${x(i)}%;top:${yp(p)}%;background:${T(hi).c[0]}"></i>`).join('')}
        ${cur.length ? `<i class="fqgl" style="left:${x(sel)}%"></i><b class="fqd" style="left:${x(sel)}%;top:${yp(cur[sel])}%;background:${T(hi).c[0]}"></b><span class="fqtip ${x(sel) > 70 ? 'r' : x(sel) < 30 ? 'l' : ''}" style="left:${x(sel)}%">Jornada ${e.rounds[sel]} · <b>${cur[sel]}.º</b></span>` : ''}
        ${cur.map((p, i) => `<button class="fqcol" data-fb="ej:${key}:${i}" style="left:${x(i)}%;width:${96 / Math.max(1, R - 1)}%" aria-label="Jornada ${e.rounds[i]}: ${p}.º lugar"></button>`).join('')}
        ${[1, mid, e.n].map(p => `<span class="yl" style="top:${yp(p)}%">${p}.º</span>`).join('')}</div>
      <div class="xl">${tk.map(i => `<span style="left:${x(i)}%">J${e.rounds[i]}</span>`).join('')}</div></div>`;
  }

  /* ── Foto de un jugador: van todas las de un equipo en una sola imagen (img/fbs<equipo>.webp) ── */
  const foto = (pid, sz) => { const p = PL(pid), [cols] = X.F.cel || [8, 64];
    return p && p.x != null ? `<i class="fqph" style="width:${sz}px;height:${sz}px;background-image:url(img/fbs${p.t}.webp);background-size:${cols * sz}px auto;background-position:-${(p.x % cols) * sz}px -${Math.floor(p.x / cols) * sz}px"></i>`
      : `<i class="fqph no" style="width:${sz}px;height:${sz}px">${esc(ini(p ? p.n : '?'))}</i>`; };
  /* Totales de la temporada de un jugador, de todas sus competencias o de una. Índices de cada fila: ver fb_prep.py. */
  const tot = (p, lgk) => { const one = lgk && lgk !== 'all', rows = p.ss.filter(z => !one || String(z[0]) === String(lgk)), s = i => sum(rows, z => z[i]), ap = s(1);
    const lg2 = plog(p.id).filter(o => o.rt && (!one || String(o.g.lg) === String(lgk))), rt = lg2.length ? sum(lg2, o => o.rt) / lg2.length : null;          // promedio de sus calificaciones partido a partido
    return {ap, st:s(2), min:s(3), rt, g:s(5), a:s(6), sh:s(7), so:s(8), pa:s(9), kp:s(10), acc:rows.length ? Math.round(sum(rows, z => (z[11] || 0) * z[9]) / Math.max(1, sum(rows, z => z[11] ? z[9] : 0))) : null, tk:s(12), ic:s(13), du:s(14), dw:s(15),
      da:s(16), ds:s(17), fd:s(18), fc:s(19), yc:s(20), rc:s(21), ps:s(22), pm:s(23), sv:s(24), gc:s(25), in:s(26)}; };
  /* Su partido a partido: sale de las cifras por jugador de cada partido con detalle. */
  const plog = pid => memo('fqlog' + pid, () => { const p = PL(pid), out = []; if (!p) return out;
    for (const g of teamFx(p.t)) { if (!fin(g)) continue; const d = D(g); if (!d || !d.p) continue; const r = d.p.find(z => z[0] === pid); if (r && r[4]) out.push({g, rt:r[3], m:r[4], gl:r[5], as:r[6], sh:r[7], kp:r[9]}); }
    return out; });

  /* La misma gráfica con los dos equipos del partido, para la previa (pieza común camino() de app.js).
     Solo en ligas con jornadas y con la temporada completa a la mano: en copas, Liguilla y eliminatorias no sale. */
  function duo(g) {
    const L = LGA(g.lg); if (!L || L.cup || !/^Jornada \d+$/.test(g.rd)) return '';
    const e = evo(g.lg); if (e.rounds[0] !== 1 || !e.pos[g.h] || !e.pos[g.a]) return '';
    const cs = X.cols(g), mid = Math.ceil(e.n / 2), tm = (id, i) => ({a:T(id).a, name:sn(id), logo:lg(id), c:`color-mix(in srgb, ${cs[i]} 86%, var(--t1))`, pos:e.pos[id]});
    return camino({key:'fb' + g.id, unit:'Jornada', pre:'J', rounds:e.rounds, n:e.n, marks:[1, mid, e.n], teams:[tm(g.h, 0), tm(g.a, 1)]});
  }

  /* ════ Equipo ════ */
  function teamHdr(id, c, tabsHtml, body) {
    const t = T(id), m = TM(id), k = m ? m.lg : (teamFx(id).map(g => g.lg).find(l => table(l)) || (teamFx(id)[0] || {}).lg), r = k ? rowOf(k, id) : null, fol = S.fo.has('fb' + id);
    return `<div class="view" style="--home:${t.c[0]};--away:${t.c[1]}">${top(esc(t.n), 'Se comparte el perfil del equipo con su enlace.')}
      <div class="scroll"><div class="phero fqh"><div class="pav">${lg(id)}</div><h2>${esc(t.n)}</h2>
        <div class="psub">${k ? `<button data-go="fbl:${k}">${lgi(k)}${esc(LGA(k).n)}</button>` : ''}${m && m.ve[1] ? ` · ${esc(m.ve[1])}` : ''}</div>
        <div class="fqfb">${folBtn('fb' + id, fol)}${rvBtn('fb' + id)}</div>
        ${r ? `<div class="fqtl"><div><b>${r[0]}.º</b><span>lugar</span></div><div><b>${r[2]}</b><span>puntos</span></div><div><b>${r[4]}-${r[5]}-${r[6]}</b><span>G-E-P</span></div><div class="fqf5">${[...(r[9] || '')].slice(-5).map(x => `<i class="${{W:'g', D:'e', L:'p'}[x]}">${{W:'G', D:'E', L:'P'}[x]}</i>`).join('')}<span>últimos 5</span></div></div>` : ''}</div>
      ${tabsHtml}<div class="pane">${body}</div></div></div>`;
  }
  function team(c) {
    const id = c.id, t = T(id), m = TM(id), fx = teamFx(id), k = m ? m.lg : (fx.map(g => g.lg).find(l => table(l)) || null);
    const list = [['resumen', 'Resumen'], ['partidos', 'Partidos']].concat(m ? [['plantilla', 'Plantilla'], ['stats', 'Estadísticas']] : []).concat(k && table(k) ? [['tabla', 'Tabla']] : []);
    if (!list.some(x => x[0] === c.tab)) c.tab = 'resumen';
    const past = fx.filter(fin), next = fx.filter(g => !fin(g) && !live(g)), lv = fx.filter(live);
    let body = '';
    if (c.tab === 'resumen') {
      const cards = [...lv.map(g => ['En juego', g]), ...past.slice(-1).map(g => ['Último', g]), ...next.slice(0, 1).map(g => ['Próximo', g])];
      body += cards.length ? `<div class="blk fqnx"><h3>${lv.length ? 'Ahora, lo último y lo que sigue' : 'Lo último y lo que sigue'}</h3>${cards.map(([l, g]) => `<div class="it"><span class="l">${l} · ${esc(LGA(g.lg).n)}</span>${card(g, '')}</div>`).join('')}</div>` : '';
      if (k && evo(k).pos[id]) body += `<div class="blk"><h3>Su camino en la tabla</h3>${evoChart(k, [id], id)}</div>`;
      if (m) { const s = m.st, i = c.ha === 'h' ? 0 : c.ha === 'a' ? 1 : 2, pj = s.pj[i] || 0;
        body += `<div class="blk"><h3>Así va en ${esc(LGA(m.lg).n)}</h3>${seg('ha', [['t', 'Todo'], ['h', 'En casa'], ['a', 'De visitante']], c.ha || 't')}
          <div class="fqwdl"><i class="g" style="flex:${s.w[i]}">${s.w[i] || ''}</i><i class="e" style="flex:${s.d[i]}">${s.d[i] || ''}</i><i class="p" style="flex:${s.l[i]}">${s.l[i] || ''}</i></div>
          <div class="lg"><span><i style="background:var(--emerald)"></i>Ganados</span><span><i style="background:var(--t3)"></i>Empatados</span><span><i style="background:var(--live)"></i>Perdidos</span></div>
          <div class="tiles c4 fqt4"><div class="tile"><b>${pj}</b><span>jugados</span></div><div class="tile"><b>${s.gf[i]}</b><span>goles a favor</span></div><div class="tile"><b>${s.ga[i]}</b><span>en contra</span></div><div class="tile"><b>${s.cs[i]}</b><span>porterías en cero</span></div></div></div>`;
        const pls = m.sq.map(pid => ({pid, p:PL(pid), s:tot(PL(pid), m.lg)})).filter(o => o.s.ap), best = (f, lab, fmt, un) => { const o = [...pls].sort((a, b) => f(b) - f(a))[0]; return o && f(o) > 0 ? `<button class="fqfg" data-go="fbp:${o.pid}">${foto(o.pid, 44)}<span class="tx"><small>${lab}</small><b>${esc(o.p.n)}</b></span><em>${fmt(o)}<small>${un(o)}</small></em></button>` : ''; };
        body += `<div class="blk"><h3>Sus figuras</h3>${best(o => o.s.g, 'Goleador', o => o.s.g, o => o.s.g === 1 ? 'gol' : 'goles')}${best(o => o.s.a, 'Más asistencias', o => o.s.a, o => o.s.a === 1 ? 'asistencia' : 'asistencias')}${best(o => o.s.min >= 400 ? o.s.rt || 0 : 0, 'Mejor calificado', o => f1(o.s.rt), () => 'de calificación')}${best(o => o.s.min, 'Más minutos', o => o.s.min.toLocaleString('es-MX'), () => 'minutos')}</div>`; }
      const ld = [...past].reverse().find(g => D(g) && D(g).l.length === 2), ln = ld ? D(ld).l[ld.h === id ? 0 : 1] : null;
      if (ln && ln.co) body += `<div class="blk"><h3>Entrenador</h3><div class="fbdts one"><button data-sheet="fbs:co-${ld.id}-${ld.h === id ? 0 : 1}">${coPic(ln.ci, 40)}<span><small>Desde el banquillo</small><b>${esc(ln.co)}</b></span><span class="chv">›</span></button></div></div>`;
      if (m && m.tr.length) { const all = c.mv === '1', rows = all ? m.tr : m.tr.slice(0, 5);
        body += `<div class="blk"><h3>Altas y bajas de 2026</h3>${rows.map(([d, n, ty, inn, other]) => `<div class="fqmv"><i class="${inn ? 'in' : 'out'}">${inn ? '▲' : '▼'}</i><span class="tx"><b>${esc(n)}</b><small>${inn ? 'Llega de' : 'Sale a'} ${esc(other || '—')}${ty ? ' · ' + esc(ty) : ''}</small></span><em>${+d.slice(8, 10)} ${MES[+d.slice(5, 7) - 1]}</em></div>`).join('')}
          ${m.tr.length > 5 ? `<button class="more" data-set="mv=${all ? 0 : 1}" style="display:block;width:100%;text-align:center;margin-top:8px;padding-bottom:0">${all ? 'Ver menos' : `Ver los ${m.tr.length}`} ›</button>` : ''}</div>`; }
      if (m) body += `<div class="blk"><h3>Información</h3>${m.f ? kv('Fundado', m.f) : ''}${m.ve[0] ? kv('Estadio', esc(m.ve[0])) : ''}${m.ve[1] ? kv('Ciudad', esc(m.ve[1])) : ''}${m.ve[2] ? kv('Capacidad', m.ve[2].toLocaleString('es-MX') + ' personas') : ''}</div>`;
      else body += `<div class="note"><b>Perfil básico.</b> En el prototipo, la plantilla y las estadísticas de temporada están cargadas para 15 equipos (por ejemplo Real Madrid, Barcelona, Guadalajara o América). De los demás se muestra lo que hay descargado: sus partidos y su tabla.</div>`;
    }
    if (c.tab === 'partidos') {
      const comps = [...new Set(fx.map(g => g.lg))], cf = c.cf && comps.includes(+c.cf) ? +c.cf : 0, flt = g => !cf || g.lg === cf, nx = next.filter(flt), ps = past.filter(flt).reverse();
      const byM = {}; for (const g of ps) { const p = kParts(dk(g)), key = `${cap(MF[p.m])} de ${p.y}`; (byM[key] = byM[key] || []).push(g); }
      const rec = ps.reduce((o, g) => { o[res(g, id)]++; return o; }, {G:0, E:0, P:0});
      body += `${comps.length > 1 ? chips('cf', [[0, 'Todos']].concat(comps.map(l => [l, esc(LGA(l).n)])), cf) : ''}
        ${lv.filter(flt).length ? `<div class="subh">En juego</div><div class="sec fqms">${lv.filter(flt).map(g => frow(g, id)).join('')}</div>` : ''}
        ${nx.length ? `<div class="subh">Próximos</div><div class="sec fqms">${nx.slice(0, c.nx === '1' ? 99 : 4).map(g => frow(g, id)).join('')}${nx.length > 4 ? `<button class="more" data-set="nx=${c.nx === '1' ? 0 : 1}">${c.nx === '1' ? 'Ver menos' : `Ver los ${nx.length} que faltan`} ›</button>` : ''}</div>` : ''}
        ${ps.length ? `<div class="fqrec"><b>${ps.length} jugados</b><span><i class="fqr g">G</i>${rec.G}</span><span><i class="fqr e">E</i>${rec.E}</span><span><i class="fqr p">P</i>${rec.P}</span></div>` : ''}
        ${Object.entries(byM).map(([mth, gs]) => `<div class="subh">${mth}</div><div class="sec fqms">${gs.map(g => frow(g, id)).join('')}</div>`).join('') || (nx.length ? '' : '<div class="note">Sin partidos descargados de este equipo.</div>')}`;
    }
    if (c.tab === 'plantilla' && m) {
      const so = c.so || 'pos', rows = m.sq.map(pid => ({pid, p:PL(pid), s:tot(PL(pid), 'all')})), val = {min:o => o.s.min, gol:o => o.s.g * 100 + o.s.a, cal:o => o.s.min >= 200 ? o.s.rt || 0 : 0}[so];
      const prow = o => `<button class="fqp ${o.s.ap ? '' : 'off'}" data-go="fbp:${o.pid}">${foto(o.pid, 40)}<span class="nu">${o.p.num != null ? o.p.num : ''}</span><span class="tx"><b>${esc(o.p.n)}</b><small>${POSN[o.p.pos]}${o.p.age ? ' · ' + o.p.age + ' años' : ''}${o.p.inj ? ' · <u>lesionado</u>' : ''}</small></span>
        <span class="st"><b>${o.s.ap}</b><small>PJ</small></span><span class="st"><b>${o.p.pos === 'G' ? o.s.sv : o.s.g}</b><small>${o.p.pos === 'G' ? 'ataj.' : 'goles'}</small></span><span class="st">${o.s.rt && o.s.ap ? rtChip(o.s.rt) : '<b>—</b>'}<small>calif.</small></span></button>`;
      body += `${seg('so', [['pos', 'Por posición'], ['min', 'Minutos'], ['gol', 'Goles'], ['cal', 'Calificación']], so, 'sm4')}
        ${so === 'pos' ? ['G', 'D', 'M', 'F'].map(k2 => { const l = rows.filter(o => o.p.pos === k2).sort((a, b) => b.s.min - a.s.min || (a.p.num || 99) - (b.p.num || 99)); return l.length ? `<div class="subh">${POSG[k2]} · ${l.length}</div><div class="sec fqps">${l.map(prow).join('')}</div>` : ''; }).join('')
          : `<div class="sec fqps">${[...rows].sort((a, b) => val(b) - val(a)).map(prow).join('')}</div>`}
        <div class="cap" style="padding:0 4px">PJ: partidos jugados en todas las competencias de la temporada. Calificación de 1 a 10.</div>`;
    }
    if (c.tab === 'stats' && m) {
      const s = m.st, mx = Math.max(1, ...s.gm[0], ...s.gm[1]), BK = ["0-15'", "16-30'", "31-45'", "46-60'", "61-75'", "76-90'"];
      const bars = `<div class="fqgb">${BK.map((l, i) => `<div><div class="b"><i class="f" style="height:${100 * s.gm[0][i] / mx}%"><u>${s.gm[0][i] || ''}</u></i><i class="a" style="height:${100 * s.gm[1][i] / mx}%"><u>${s.gm[1][i] || ''}</u></i></div><span>${l}</span></div>`).join('')}</div>`;
      const pk = s.gm[0].indexOf(Math.max(...s.gm[0])), wk = s.gm[1].indexOf(Math.max(...s.gm[1]));
      const lgm = fx.filter(g => g.lg === m.lg && fin(g) && D(g) && D(g).s && D(g).s[0][0] != null).slice(-20), xs = lgm.map(g => { const sd = g.h === id ? 0 : 1; return {g, f:D(g).s[sd][0], a:D(g).s[1 - sd][0], r:res(g, id)}; }), xm = Math.max(.5, ...xs.map(o => Math.max(o.f, o.a)));
      const xg = xs.length >= 3 ? `<div class="blk"><h3>Lo que genera y lo que le generan</h3><div class="fqxg">${xs.map(o => `<button data-go="fbg:${o.g.id}" title="${esc(sn(o.g.h === id ? o.g.a : o.g.h))}"><i class="f" style="height:${50 * o.f / xm}%"></i><i class="a" style="height:${50 * o.a / xm}%"></i><u class="fqr ${RC[o.r]}">${o.r}</u></button>`).join('')}</div>
          <div class="lg"><span><i style="background:var(--home)"></i>Goles esperados a favor</span><span><i style="background:var(--t3)"></i>En contra</span></div>
          <div class="cap">Sus últimos ${xs.length} partidos de liga, del más antiguo al más reciente. Promedia ${f1(sum(xs, o => o.f) / xs.length)} a favor y ${f1(sum(xs, o => o.a) / xs.length)} en contra. Toca una barra para abrir el partido.</div></div>` : '';
      const fmx = Math.max(1, ...s.fo.map(x => x[1])), ymx = Math.max(1, ...s.yc);
      const cmp2 = (l, a, b) => `<div class="fqc2"><b>${a}</b><span>${l}</span><b>${b}</b></div>`;
      body += `<div class="blk"><h3>Cuándo hace y recibe los goles</h3>${bars}<div class="lg"><span><i style="background:var(--home)"></i>A favor</span><span><i style="background:var(--t3)"></i>En contra</span></div>
          <div class="story sm">${s.gm[0][pk] ? `Anota más entre el <em>${BK[pk]}</em>` : 'Aún sin goles'}${s.gm[1][wk] ? ` y recibe más entre el <em>${BK[wk]}</em>.` : '.'}</div></div>
        ${xg}
        <div class="blk"><h3>En casa y de visitante</h3><div class="fqc2 h"><b>En casa</b><span></span><b>De visitante</b></div>${cmp2('Jugados', s.pj[0], s.pj[1])}${cmp2('G-E-P', `${s.w[0]}-${s.d[0]}-${s.l[0]}`, `${s.w[1]}-${s.d[1]}-${s.l[1]}`)}${cmp2('Goles a favor', s.gf[0], s.gf[1])}${cmp2('Goles en contra', s.ga[0], s.ga[1])}${cmp2('Porterías en cero', s.cs[0], s.cs[1])}${cmp2('Partidos sin anotar', s.fts[0], s.fts[1])}${s.big[0] || s.big[1] ? cmp2('Mayor victoria', s.big[0] || '—', s.big[1] || '—') : ''}</div>
        ${s.fo.length ? `<div class="blk"><h3>Cómo se para</h3>${s.fo.map(([f, n]) => `<div class="fqhb"><span>${esc(f)}</span><div><i style="width:${100 * n / fmx}%"></i></div><b>${pl(n, 'vez', 'veces')}</b></div>`).join('')}</div>` : ''}
        <div class="blk"><h3>Rachas, penales y tarjetas</h3><div class="tiles c3"><div class="tile"><b>${s.rk[0]}</b><span>victorias seguidas, su mejor racha</span></div><div class="tile"><b>${s.pen[0]}<small style="display:inline"> de ${s.pen[0] + s.pen[1]}</small></b><span>penales anotados</span></div><div class="tile"><b>${sum(s.yc, x => x)}</b><span>amarillas${sum(s.rc, x => x) ? ` · ${sum(s.rc, x => x)} rojas` : ''}</span></div></div>
          <div class="fqyc">${BK.map((l, i) => `<div><i style="height:${100 * s.yc[i] / ymx}%"></i><span>${l}</span></div>`).join('')}</div><div class="cap">Amarillas por tramo del partido. Todo en ${esc(LGA(m.lg).n)}, esta temporada.</div></div>`;
    }
    if (c.tab === 'tabla' && k) body += paneTabla(k, [id]);
    return teamHdr(id, c, tabs(list, c), body);
  }

  /* ════ Jugador ════ */
  function player(c) {
    const pid = c.id, p = PL(pid), t = T(p.t), comps = p.ss.map(z => z[0]), cf = c.cf && comps.includes(+c.cf) ? +c.cf : 'all', all = tot(p, 'all'), s = tot(p, cf), log = plog(pid), gk = p.pos === 'G', fol = S.fo.has('fbp' + pid);
    const list = [['resumen', 'Resumen'], ['stats', 'Estadísticas'], ['partidos', 'Partidos'], ['tray', 'Trayectoria']]; if (!list.some(x => x[0] === c.tab)) c.tab = 'resumen';
    const bd = p.bd ? `${+p.bd.slice(8, 10)} ${MES[+p.bd.slice(5, 7) - 1]} ${p.bd.slice(0, 4)}` : null;
    let body = '';
    if (c.tab === 'resumen') {
      if (log.length >= 3) { const avg = sum(log, o => o.rt) / log.filter(o => o.rt).length, h = v => Math.max(6, (v - 4.500) / 5.500 * 100);
        body += `<div class="blk"><h3>Calificación, partido a partido</h3><div class="fqrt"><span class="fqav" style="bottom:${h(avg)}%"><u>${f1(avg)}</u></span>${log.slice(-24).map(o => `<button data-go="fbg:${o.g.id}" class="${o.rt ? rtCls(o.rt) : 'x'}" style="height:${o.rt ? h(o.rt) : 6}%" title="${esc(sn(o.g.h === p.t ? o.g.a : o.g.h))} · ${o.rt ? f1(o.rt) : 'sin calificación'}">${o.gl ? `<i>⚽${o.gl > 1 ? o.gl : ''}</i>` : ''}</button>`).join('')}</div>
          <div class="lg fbrl"><span><i class="fbrt a">8+</i>Destacado</span><span><i class="fbrt b">7</i>Bien</span><span><i class="fbrt c">6</i>Regular</span><span><i class="fbrt d">5</i>Flojo</span></div>
          <div class="cap">Sus últimos ${Math.min(24, log.length)} partidos con ${esc(t.n)}; la línea es su promedio. Toca una barra para abrir el partido.</div></div>`; }
      const per = all.min ? 90 / all.min : 0, share = pc(all.st, all.ap);
      body += `<div class="blk"><h3>Su temporada</h3>${p.ss.map(z => { const mxm = Math.max(1, ...p.ss.map(y => y[3])); return `<div class="fqcp">${lgi(z[0])}<span class="tx"><b>${esc(LGA(z[0]).n)}</b><small>${pl(z[1], 'partido', 'partidos')} · ${z[3]}'</small><div class="fqb"><i style="width:${100 * z[3] / mxm}%"></i></div></span><span class="st"><b>${gk ? z[24] : z[5]}</b><small>${gk ? 'ataj.' : 'goles'}</small></span><span class="st"><b>${gk ? z[25] : z[6]}</b><small>${gk ? 'recib.' : 'asist.'}</small></span><span class="st">${tot(p, z[0]).rt ? rtChip(tot(p, z[0]).rt) : '<b>—</b>'}<small>calif.</small></span></div>`; }).join('') || '<div class="note">Aún sin minutos esta temporada.</div>'}</div>`;
      if (all.ap) body += `<div class="blk"><h3>Su papel en el equipo</h3><div class="fqrl"><div class="fqdn" style="--p:${share || 0}"><b>${share == null ? '—' : share + '%'}</b></div><div class="tx"><b>Titular en ${all.st} de sus ${all.ap} partidos</b><small>${all.in ? `Entró de cambio en ${all.in}. ` : ''}${Math.round(all.min / all.ap)} minutos por partido.</small></div></div>
          ${gk ? '' : `<div class="tiles c3" style="margin-top:10px"><div class="tile"><b>${f1((all.g + all.a) * per)}</b><span>goles y asistencias cada 90'</span></div><div class="tile"><b>${all.g ? Math.round(all.min / all.g) + "'" : '—'}</b><span>minutos por gol</span></div><div class="tile"><b>${f1(all.kp * per)}</b><span>pases clave cada 90'</span></div></div>`}</div>`;
      body += `<div class="blk"><h3>Datos</h3>${kv('Nombre completo', esc(p.fn))}${p.age ? kv('Edad', `${p.age} años${bd ? `<small>${bd}</small>` : ''}`) : ''}${p.nat ? kv('País', esc(p.nat)) : ''}${p.bp ? kv('Nació en', esc(p.bp)) : ''}${p.h ? kv('Estatura', `${(p.h / 100).toFixed(2).replace('.', ',')} m`) : ''}${p.w ? kv('Peso', `${p.w} kg`) : ''}${kv('Posición', POSN[p.pos])}${p.num != null ? kv('Dorsal', p.num) : ''}</div>`;
    }
    if (c.tab === 'stats') {
      const p90 = c.p90 === '1', f = v => p90 ? (s.min ? f1(v * 90 / s.min) : '—') : v, mins = s.min || 1;
      const bar = (l, v, max, extra = '') => `<div class="fqsb"><div class="h"><span>${l}</span><b>${f(v)}${extra}</b></div><div class="t"><i style="width:${Math.min(100, max ? 100 * v / max : 0)}%"></i></div></div>`;
      const ring = (l, a, b, sub) => `<div class="fqrg"><div class="fqdn" style="--p:${pc(a, b) || 0}"><b>${pc(a, b) == null ? '—' : pc(a, b) + '%'}</b></div><span><b>${l}</b><small>${sub}</small></span></div>`;
      body += `${chips('cf', [['all', 'Toda la temporada']].concat(p.ss.map(z => [z[0], esc(LGA(z[0]).n)])), cf)}${seg('p90', [['0', 'Totales'], ['1', "Cada 90 minutos"]], p90 ? '1' : '0')}
        <div class="tiles c4 fqt4"><div class="tile"><b>${s.ap}</b><span>partidos</span></div><div class="tile"><b>${s.min}'</b><span>minutos</span></div><div class="tile"><b>${gk ? f(s.sv) : f(s.g)}</b><span>${gk ? 'atajadas' : 'goles'}</span></div><div class="tile"><b>${s.rt ? f1(s.rt) : '—'}</b><span>calificación</span></div></div>
        ${gk ? `<div class="blk"><h3>Bajo los tres palos</h3>${bar('Atajadas', s.sv, s.sv + s.gc)}${bar('Goles recibidos', s.gc, s.sv + s.gc)}<div class="fqrgs">${ring('Remates detenidos', s.sv, s.sv + s.gc, `${s.sv} de ${s.sv + s.gc} al arco`)}${ring('Pases completados', Math.round(s.pa * (s.acc || 0) / 100), s.pa, `${s.pa} pases`)}</div></div>`
          : `<div class="blk"><h3>Ataque</h3>${bar('Goles', s.g, Math.max(s.sh, 1))}${bar('Remates', s.sh, Math.max(s.sh, 1))}${bar('Remates al arco', s.so, Math.max(s.sh, 1))}${bar('Asistencias', s.a, Math.max(s.kp, 1))}${bar('Pases clave', s.kp, Math.max(s.kp, 1))}
            <div class="fqrgs">${ring('Remates al arco', s.so, s.sh, `${s.so} de ${s.sh}`)}${ring('Regates logrados', s.ds, s.da, `${s.ds} de ${s.da}`)}</div>${s.ps + s.pm ? `<div class="cap">Penales: ${s.ps} anotados de ${s.ps + s.pm}.</div>` : ''}</div>
          <div class="blk"><h3>Pases y juego</h3>${bar('Pases', s.pa, Math.max(s.pa, 1))}<div class="fqrgs">${ring('Precisión de pase', s.acc || 0, 100, `${s.pa} pases`)}${ring('Duelos ganados', s.dw, s.du, `${s.dw} de ${s.du}`)}</div></div>
          <div class="blk"><h3>Defensa y disciplina</h3>${bar('Entradas', s.tk, Math.max(s.tk + s.ic, 1))}${bar('Intercepciones', s.ic, Math.max(s.tk + s.ic, 1))}${bar('Faltas recibidas', s.fd, Math.max(s.fd + s.fc, 1))}${bar('Faltas cometidas', s.fc, Math.max(s.fd + s.fc, 1))}
            <div class="fqcd"><span><i class="fbcd y"></i>${s.yc} ${s.yc === 1 ? 'amarilla' : 'amarillas'}</span><span><i class="fbcd r"></i>${s.rc} ${s.rc === 1 ? 'roja' : 'rojas'}</span></div></div>`}`;
    }
    if (c.tab === 'partidos') {
      body += log.length ? `<div class="fqrec"><b>${log.length} partidos con detalle</b><span>${sum(log, o => o.gl)} goles</span><span>${sum(log, o => o.as)} asist.</span></div><div class="sec fqms">${[...log].reverse().map(o => { const g = o.g, riv = g.h === p.t ? g.a : g.h, pp = kParts(dk(g)), [a, b] = score(g), r = res(g, p.t);
          return `<button class="fqm fql" data-go="fbg:${g.id}"><span class="d"><b>${pp.d} ${MES[pp.m]}</b><small>${esc(LGA(g.lg).n)}</small></span><span class="rv">${lg(riv)}<span><b>${esc(sn(riv))}</b><small>${g.h === p.t ? a : b}–${g.h === p.t ? b : a} <i class="fqr ${RC[r]}">${r}</i></small></span></span>
            <span class="ev">${o.gl ? `<u>⚽${o.gl > 1 ? o.gl : ''}</u>` : ''}${o.as ? `<u>🅰${o.as > 1 ? o.as : ''}</u>` : ''}</span><span class="mn">${o.m}'</span>${o.rt ? rtChip(o.rt) : '<i class="fbrt x">—</i>'}</button>`; }).join('')}</div>`
        : `<div class="note"><b>Sin partidos con detalle.</b> Aquí aparece cada partido que juega, con sus minutos, goles y calificación.</div>`;
    }
    if (c.tab === 'tray') {
      if (p.tr) { const hmx = Math.max(1, ...(p.hist || []).map(h => h[2]));
        body += `${p.hist && p.hist.length ? `<div class="blk"><h3>Temporadas anteriores</h3>${p.hist.map(([y, tn, ap, g, a, mn, rt]) => `<div class="fqhs"><span class="y">${y}/${String(y + 1).slice(2)}</span><span class="tx"><b>${esc(tn)}</b><div class="fqb"><i style="width:${100 * ap / hmx}%"></i></div></span><span class="st"><b>${ap}</b><small>PJ</small></span><span class="st"><b>${g}</b><small>goles</small></span><span class="st"><b>${a}</b><small>asist.</small></span><span class="st">${rt ? rtChip(rt) : '<b>—</b>'}<small>calif.</small></span></div>`).join('')}</div>` : ''}
          ${p.tr.length ? `<div class="blk"><h3>Su carrera</h3><div class="fqtl2">${p.tr.map(([d, from, to, ty]) => `<div><i></i><span class="y">${d ? d.slice(0, 4) : ''}</span><span class="tx"><b>${esc(to || '—')}</b><small>Llegó de ${esc(from || '—')}${ty ? ' · ' + esc(ty) : ''}</small></span></div>`).join('')}</div></div>` : ''}`;
        const wins = (p.tro || []).filter(x => x[3] === 'Winner'), byT = {}; for (const w of wins) (byT[TRO[w[0]] || w[0]] = byT[TRO[w[0]] || w[0]] || []).push(w[2]);
        if (wins.length) body += `<div class="blk"><h3>Títulos · ${wins.length}</h3><div class="fqtr">${Object.entries(byT).sort((a, b) => b[1].length - a[1].length).map(([n, ys]) => `<div><b>${ys.length}</b><span class="tx"><b>${esc(n)}</b><small>${ys.filter(Boolean).slice(0, 6).map(esc).join(' · ')}${ys.filter(Boolean).length > 6 ? '…' : ''}</small></span></div>`).join('')}</div></div>`;
        if (p.sl && p.sl.length) body += `<div class="blk"><h3>Lesiones y ausencias</h3>${p.sl.slice(0, 6).map(([ty, a, b]) => { const dd = a && b ? Math.round((Date.parse(b) - Date.parse(a)) / 864e5) : null; return kv(esc(BAJA[ty] || (/unknown/i.test(ty) ? 'Sin especificar' : / Injury$/.test(ty) ? 'Lesión' : ty)), `${a ? `${+a.slice(8, 10)} ${MES[+a.slice(5, 7) - 1]} ${a.slice(0, 4)}` : ''}${dd != null ? `<small>${pl(dd, 'día', 'días')}</small>` : ''}`); }).join('')}</div>`;
      } else body += `<div class="note"><b>Sin su trayectoria en el prototipo.</b> En la app la tendrán todos (equipos anteriores, traspasos, títulos y lesiones); aquí se cargó la de diez jugadores, por ejemplo Mbappé, Bellingham, Lamine Yamal o Henry Martín, para no gastar llamadas.</div>`;
    }
    return `<div class="view" style="--home:${t.c[0]};--away:${t.c[1]}">${top(esc(p.n), 'Se comparte una imagen con sus cifras de la temporada.')}
      <div class="scroll"><div class="phero fqh fqpl"><div class="pav">${foto(pid, 84)}${p.num != null ? `<b class="nb">${p.num}</b>` : ''}</div><h2>${esc(p.n)}</h2>
        <div class="psub"><button data-go="fbt:${p.t}">${lg(p.t)}${esc(t.n)}</button> · ${POSN[p.pos]}${p.inj ? ' · <u class="inj">Lesionado</u>' : ''}</div><div class="fqfb">${folBtn('fbp' + pid, fol)}</div>
        <div class="fqtl"><div><b>${all.ap}</b><span>partidos</span></div><div><b>${gk ? all.sv : all.g}</b><span>${gk ? 'atajadas' : 'goles'}</span></div><div><b>${gk ? all.gc : all.a}</b><span>${gk ? 'recibidos' : 'asistencias'}</span></div><div><b>${all.rt ? f1(all.rt) : '—'}</b><span>calificación</span></div></div></div>
      ${tabs(list, c)}<div class="pane">${body}</div></div></div>`;
  }
  const TRO = {'FIFA World Cup': 'Copa del Mundo', 'UEFA Nations League': 'Liga de Naciones', 'UEFA Super Cup': 'Supercopa de Europa', 'FIFA Intercontinental Cup': 'Copa Intercontinental', 'UEFA Champions League': 'Champions League', 'La Liga': 'LaLiga',
    'Super Cup': 'Supercopa', 'UEFA U19 Championship': 'Europeo Sub-19', 'Coupe de France': 'Copa de Francia', 'Trophée des Champions': 'Supercopa de Francia', 'FIFA Club World Cup': 'Mundial de Clubes', 'DFB Pokal': 'Copa de Alemania',
    'UEFA European Championship': 'Eurocopa', 'Copa America': 'Copa América', 'CONCACAF Gold Cup': 'Copa Oro', 'UEFA Europa League': 'Europa League', 'Community Shield': 'Community Shield', 'CONCACAF Champions League': 'Copa de Campeones Concacaf',
    'Campeón de Campeones': 'Campeón de Campeones', 'Supercopa de España': 'Supercopa de España', 'UEFA U21 Championship': 'Europeo Sub-21', 'Olympics - Men': 'Juegos Olímpicos', 'CONCACAF Nations League': 'Liga de Naciones Concacaf'};
  const BAJA = {'Knee Injury': 'Lesión de rodilla', 'Ankle Injury': 'Lesión de tobillo', 'Muscle Injury': 'Lesión muscular', 'Hamstring Injury': 'Lesión en el muslo', 'Thigh Injury': 'Lesión en el muslo', 'Illness': 'Enfermedad', 'Suspended': 'Suspendido',
    'Groin Injury': 'Lesión en la ingle', 'Calf Injury': 'Lesión en la pantorrilla', 'Foot Injury': 'Lesión en el pie', 'Back Injury': 'Lesión de espalda', 'Shoulder Injury': 'Lesión de hombro', 'Knock': 'Golpe', 'Virus': 'Virus', 'Bowel Disease': 'Malestar estomacal',
    'Nose Injury': 'Lesión en la nariz', 'Hip Injury': 'Lesión de cadera', 'Concussion': 'Conmoción', 'Broken nose': 'Fractura de nariz', 'Cruciate Ligament Injury': 'Lesión de ligamento cruzado', 'Red Card': 'Suspendido por roja', 'Yellow Cards': 'Suspendido por amarillas'};

  /* ════ Liga ════ */
  const KO = ['Octavos de final', 'Cuartos de final', 'Semifinales', 'Final'];
  /* Eliminatorias de una ronda: los partidos se juntan por pareja de equipos (ida y vuelta) y se suma el global. */
  function ties(k, rd) {
    const m = new Map();
    for (const g of lgFx(k).filter(g => g.rd === rd)) { const key = [g.h, g.a].sort((a, b) => a - b).join('-'); (m.get(key) || m.set(key, []).get(key)).push(g); }
    return [...m.values()].map(gs => { const a = gs[0].h, b = gs[0].a, tot = [0, 0]; let done = gs.every(fin), pen = null;
      for (const g of gs) if (fin(g) || live(g)) { const [x, y] = score(g); tot[g.h === a ? 0 : 1] += x; tot[g.h === a ? 1 : 0] += y; if (g.pen) pen = g.h === a ? won(g) : 1 - won(g); }
      return {a, b, gs, tot, done, w:done ? (tot[0] !== tot[1] ? (tot[0] > tot[1] ? 0 : 1) : pen) : null}; });
  }
  function bracket(k) {
    const rds = KO.filter(r => lgFx(k).some(g => g.rd === r)); if (!rds.length) return '';
    const cols = rds.map(r => ties(k, r));
    for (let i = 0; i < cols.length - 1; i++) { const nxt = new Set(cols[i + 1].flatMap(t => [t.a, t.b])); for (const t of cols[i]) if (t.w == null && t.done) t.w = nxt.has(t.a) ? 0 : nxt.has(t.b) ? 1 : null; }          // si el global queda igual, avanzó el que aparece en la ronda siguiente
    for (let i = cols.length - 2; i >= 0; i--) { const ord = cols[i + 1].flatMap(t => [t.a, t.b]); cols[i].sort((x, y) => { const px = Math.min(...[x.a, x.b].map(z => ord.indexOf(z)).filter(z => z >= 0), 99), py = Math.min(...[y.a, y.b].map(z => ord.indexOf(z)).filter(z => z >= 0), 99); return px - py; }); }
    const side = (t, i) => { const id = i ? t.b : t.a, w = t.w === i, l = t.w != null && !w; return `<button class="${w ? 'w' : l ? 'l' : ''}" data-fb="tm:${id}">${lg(id)}<span>${esc(sn(id))}</span><b>${t.gs.some(g => fin(g) || live(g)) ? t.tot[i] : ''}</b></button>`; };
    const tie = t => `<div class="tie">${side(t, 0)}${side(t, 1)}<div class="legs">${t.gs.map((g, j) => { const [x, y] = fin(g) || live(g) ? score(g) : [null, null], p = kParts(dk(g)); return `<button ${open(g) && !g.hist ? `data-go="fbg:${g.id}"` : ''}>${t.gs.length > 1 ? (j ? 'Vuelta' : 'Ida') : 'Único'} · ${x != null ? `${esc(T(g.h).a)} ${x}–${y} ${esc(T(g.a).a)}${g.pen && g.pen[0] != null ? ` (${g.pen[0]}-${g.pen[1]} pen)` : g.pen ? ' (pen)' : ''}` : `${p.d} ${MES[p.m]}`}</button>`; }).join('')}</div></div>`;
    const miss = KO.slice(KO.indexOf(rds[rds.length - 1]) + 1);
    const champ = cols[cols.length - 1].length === 1 && rds[rds.length - 1] === 'Final' && cols[cols.length - 1][0].w != null ? cols[cols.length - 1][0] : null;
    return `${champ ? `<div class="fqcham">🏆<span><small>Campeón</small><b>${esc(T(champ.w ? champ.b : champ.a).n)}</b></span>${lg(champ.w ? champ.b : champ.a)}</div>` : ''}
      <div class="fqbr">${cols.map((ts, i) => `<div class="col"><h4>${rds[i]}</h4><div class="ts">${ts.map(tie).join('')}</div></div>`).join('')}${miss.map(r => `<div class="col"><h4>${r}</h4><div class="ts"><div class="tie tbd"><span>Por definir</span><span>Por definir</span></div></div></div>`).join('')}</div>
      <div class="cap" style="padding:0 4px">Desliza hacia los lados. El número es el global de la eliminatoria; toca un equipo para ver su perfil o un partido para abrirlo.</div>`;
  }
  /* c.lg es la liga; c.ss, la temporada anterior elegida (null = la actual). kb es la liga de siempre (nombre, logotipo,
     seguir y casos especiales); k es de dónde salen los datos: la liga, o la clave de la temporada anterior. */
  function league(c) {
    const kb = String(c.lg), st = FBH.state(c), past = st !== 'now', k = st === 'ok' ? FBH.key(c) : kb, L = LGA(kb), fol = S.fo.has('lg' + kb);
    const ss = FBH.seasons(kb), lbl = ss ? SEAS.word((past && FBH.label(c)) || ss[0][1]) : `Temporada 2026${L.cup && kb !== '2' ? '' : '/27'}`;
    const page = inner => `<div class="view">${top(`${lgi(kb)}<span>${esc(L.n)}</span>`, 'Se comparte la liga con su enlace.')}<div class="scroll"><div class="phero fqh"><div class="pav">${lgi(kb) || '🏆'}</div><h2>${esc(L.n)}</h2>
        <div class="psub">${L.fl} ${esc(L.c)} · ${ss ? SEAS.pill(lbl, `fbs:ss-${kb}`, past ? `data-fb="ss:${kb}:0"` : '') : lbl}</div><div class="fqfb">${folBtn('lg' + kb, fol, '＋ Seguir liga')}</div></div>${inner}</div></div>`;
    if (st === 'wait') return page(`<div class="pane"><div class="note">Cargando ${esc(lbl)}…</div></div>`);
    if (st === 'fail') return page(`<div class="pane"><div class="note"><b>No se pudo cargar esa temporada.</b> Revisa tu conexión y vuelve a elegirla.</div></div>`);
    const x = LX(k), tb = table(k), fx = lgFx(k), hasKO = KO.some(r => fx.some(g => g.rd === r)), info = past ? FBH.info(k) : null, LDK = ['g', 'a', 'y', 'r'];
    const groups = tb && L.cup && (kb === '13' || tb.length > 1);          // copa con fase de grupos: la pestaña se llama Grupos y va después del cuadro
    const list = [].concat(tb && !groups ? [['tabla', 'Clasificación']] : []).concat(hasKO ? [['cuadro', kb === '262' ? 'Liguilla' : 'Cuadro']] : []).concat(groups ? [['tabla', 'Grupos']] : [])
      .concat([['partidos', 'Partidos']]).concat(x && LDK.some(v => x[v]) ? [['lideres', 'Líderes']] : []).concat([['equipos', 'Equipos']]);
    if (!list.some(z => z[0] === c.tab)) c.tab = list[0][0];
    const teams = [...new Set(tb ? tb.flatMap(gp => gp.r.map(r => r[1])) : fx.flatMap(g => [g.h, g.a]))];
    let body = '';
    if (c.tab === 'tabla') { const e = !L.cup || kb === '2' ? evo(k) : null, top5 = tb[0].r.slice(0, 5).map(r => r[1]), hi = c.hl && top5.includes(+c.hl) ? +c.hl : top5[0], ch = info && !L.cup && kb !== '262' ? info.ch : null;
      body += `${ch ? `<div class="fqcham" style="margin-bottom:12px">🏆<span><small>Campeón</small><b>${esc(T(ch).n)}</b></span>${lg(ch)}</div>` : ''}${paneTabla(k, [])}
        ${info && info.calc ? `<div class="cap" style="padding:0 4px">Tabla calculada con los resultados de la fase regular.</div>` : ''}
        ${info && kb === '262' && !info.ch ? `<div class="cap" style="padding:0 4px">Este torneo no tuvo campeón: no se jugó la final.</div>` : ''}
        ${e && e.rounds.length >= 3 && tb.length === 1 ? `<div class="blk" style="margin-top:12px"><h3>La carrera por el primer lugar</h3><div class="fqhl">${top5.map(id => `<button data-set="hl=${id}" aria-pressed="${id === hi}" style="--tc:${T(id).c[0]}"><i></i>${esc(sn(id))}</button>`).join('')}</div>${evoChart(k, top5, hi)}</div>` : ''}
        ${kb === '2' && !past ? `<div class="note"><b>Fase de liga.</b> Los ocho primeros pasan directo a octavos; del 9 al 24 juegan un repechaje. El cuadro aparece cuando se sortean las eliminatorias.</div>` : ''}`; }
    if (c.tab === 'cuadro') body += bracket(k);
    if (c.tab === 'partidos') {
      const med = {}; for (const g of fx) (med[g.rd] = med[g.rd] || []).push(g.ts);          // las rondas van por la fecha en que se juega la mayoría de sus partidos (hay partidos adelantados)
      const rds = Object.keys(med).sort((a, b) => med[a].sort((u, v) => u - v)[med[a].length >> 1] - med[b][med[b].sort((u, v) => u - v).length >> 1]), t = now(); let cur = rds.length - 1;
      for (let i = 0; i < rds.length; i++) if (med[rds[i]][med[rds[i]].length >> 1] > t - 2 * 86400) { cur = i; break; }
      const ri = c.rd != null && rds[+c.rd] ? +c.rd : cur, gs = fx.filter(g => g.rd === rds[ri]), by = {}; for (const g of gs) (by[dk(g)] = by[dk(g)] || []).push(g);
      const yr = d => past ? ' ' + kParts(d).y : '';          // en una temporada anterior la fecha lleva el año
      body += rds.length ? `<div class="fqrd"><button ${ri > 0 ? `data-set="rd=${ri - 1}"` : 'disabled'} aria-label="Ronda anterior">‹</button><div><b>${esc(rds[ri])}</b><small>${gs.length ? `${dShort(dk(gs[0]))}${dk(gs[0]) !== dk(gs[gs.length - 1]) ? ' a ' + dShort(dk(gs[gs.length - 1])) : ''}${yr(dk(gs[gs.length - 1]))}` : ''}${ri === cur && !past ? ' · en curso' : ''}</small></div><button ${ri < rds.length - 1 ? `data-set="rd=${ri + 1}"` : 'disabled'} aria-label="Ronda siguiente">›</button></div>
        ${Object.keys(by).sort((a, b) => keyTs(a) - keyTs(b)).map(d => `<div class="subh">${cap(dShort(d))}${yr(d)}</div><div class="sec" style="margin:0">${by[d].map(g => card(g, '')).join('')}</div>`).join('')}
        ${kb === '143' ? `<div class="cap" style="padding:0 4px">La Copa del Rey se sortea ronda por ronda: no hay cuadro fijo hasta las semifinales.</div>` : ''}` : `<div class="note">Sin partidos descargados de esta liga.</div>`;
    }
    if (c.tab === 'lideres' && x) { const kd = c.ld && x[c.ld] ? c.ld : LDK.find(v => x[v]), rows = x[kd] || [], mx = Math.max(1, ...rows.map(r => r[3])), UN = {g:'goles', a:'asistencias', y:'amarillas', r:'rojas'};
      const cuando = !past ? 'esta temporada' : info.lxs ? `suma de toda la temporada ${esc(info.lxs)} (Apertura y Clausura juntos)` : esc(lbl.replace(/^Temporada/, 'temporada'));
      body += `${seg('ld', [['g', 'Goles'], ['a', 'Asistencias'], ['y', 'Amarillas'], ['r', 'Rojas']].filter(([v]) => x[v]), kd, 'sm4')}
        <div class="sec fqld">${rows.slice(0, 15).map((r, i) => `<button ${PL(r[0]) ? `data-go="fbp:${r[0]}"` : `data-fb="tm:${r[2]}"`}><span class="rk">${i + 1}</span>${PL(r[0]) ? foto(r[0], 36) : `<span class="lgw">${lg(r[2])}</span>`}<span class="tx"><b>${esc(r[1])}</b><small>${esc(sn(r[2]))}${r[4] ? ' · ' + pl(r[4], 'partido', 'partidos') : ''}${kd === 'g' && r[6] ? ` · ${r[6]} de penal` : ''}</small><div class="fqb"><i style="width:${100 * r[3] / mx}%;background:${T(r[2]).c[0]}"></i></div></span><em>${r[3]}</em></button>`).join('')}</div>
        <div class="cap" style="padding:0 4px">${cap(UN[kd])} en ${esc(L.n)}, ${cuando}.${past && kb === '262' && !info.lxs ? ' Cuenta la fase regular y la Liguilla.' : ''} Los jugadores con foto tienen perfil en el prototipo.</div>`; }
    if (c.tab === 'equipos') body += `<div class="fqtg">${teams.sort((a, b) => T(a).n.localeCompare(T(b).n)).map(id => `<button data-fb="tm:${id}" class="${S.fo.has('fb' + id) ? 'on' : ''}">${lg(id)}<b>${esc(sn(id))}</b>${S.fo.has('fb' + id) ? '<i>✓</i>' : ''}</button>`).join('')}</div>`;
    return page(`${tabs(list, c)}<div class="pane">${body}</div>`);
  }

  /* ════ Búsqueda de fútbol: equipos, jugadores y ligas ════ */
  function searchBody() {
    const q = norm((S.fbq || '').trim()), F2 = X.F, full = Object.keys(F2.TM || {}).map(Number);
    const trow = id => { const on = S.fo.has('fb' + id), m = TM(id), l0 = m ? m.lg : (teamFx(id).find(g => !LGA(g.lg).cup) || teamFx(id)[0] || {}).lg; return `<div class="fqs"><button class="m" data-fb="tm:${id}">${lg(id)}<span class="tx"><b>${esc(T(id).n)}</b><small>${l0 ? esc(LGA(l0).n) : 'Equipo'}</small></span></button><button class="sgf ${on ? 'on' : ''}" data-fb="fo:fb${id}" aria-pressed="${on}">${on ? '✓ Siguiendo' : '＋ Seguir'}</button></div>`; };
    const prow = pid => { const p = PL(pid), on = S.fo.has('fbp' + pid); return `<div class="fqs"><button class="m" data-go="fbp:${pid}">${foto(pid, 38)}<span class="tx"><b>${esc(p.n)}</b><small>${esc(sn(p.t))} · ${POSN[p.pos]}</small></span></button><button class="sgf ${on ? 'on' : ''}" data-fb="fo:fbp${pid}" aria-pressed="${on}">${on ? '✓ Siguiendo' : '＋ Seguir'}</button></div>`; };
    const lrow = k => { const on = S.fo.has('lg' + k); return `<div class="fqs"><button class="m" data-go="fbl:${k}"><span class="lgw">${lgi(k) || '🏆'}</span><span class="tx"><b>${esc(LGA(k).n)}</b><small>${esc(LGA(k).c || 'Competencia')}</small></span></button><button class="sgf ${on ? 'on' : ''}" data-fb="fo:lg${k}" aria-pressed="${on}">${on ? '✓ Siguiendo' : '＋ Seguir'}</button></div>`; };
    const sec = (t, rows, n) => rows.length ? `<div class="aps"><b>${t}</b>${n != null ? `<span>${n}</span>` : ''}</div><div class="sec fqss">${rows.join('')}</div>` : '';
    const lgs = Object.keys(F2.L).filter(k => !F2.L[k].sl && F2.L[k].o < 99).sort((a, b) => F2.L[a].o - F2.L[b].o);
    if (!q) { const mine = Object.keys(F2.T).map(Number).filter(id => S.fo.has('fb' + id)), mp = Object.keys(F2.PL || {}).map(Number).filter(id => S.fo.has('fbp' + id));
      return `${sec('Lo que sigues', [...mine.map(trow), ...mp.map(prow), ...lgs.filter(k => S.fo.has('lg' + k)).map(lrow)])}${sec('Equipos populares', full.filter(id => !S.fo.has('fb' + id)).slice(0, 6).map(trow))}
        ${sec('Jugadores destacados', [278, 386828, 129718, 35603, 1100].filter(id => PL(id)).map(prow))}${sec('Ligas y copas', lgs.filter(k => !S.fo.has('lg' + k)).slice(0, 6).map(lrow))}`; }
    const rank = (n, fo) => (fo ? 0 : 10) + (norm(n).startsWith(q) ? 0 : norm(n).split(' ').some(w => w.startsWith(q)) ? 1 : 2);
    const ts = Object.keys(F2.T).map(Number).filter(id => norm(F2.T[id].n + ' ' + (F2.T[id].s || '') + ' ' + F2.T[id].a).includes(q)).sort((a, b) => rank(T(a).n, S.fo.has('fb' + a)) - rank(T(b).n, S.fo.has('fb' + b)) || (full.includes(b) - full.includes(a)) || (T(b).i || 0) - (T(a).i || 0));
    const ps = Object.keys(F2.PL || {}).map(Number).filter(id => norm(PL(id).n + ' ' + PL(id).fn).includes(q)).sort((a, b) => rank(PL(a).n, S.fo.has('fbp' + a)) - rank(PL(b).n, S.fo.has('fbp' + b)) || sum(PL(b).ss, z => z[3]) - sum(PL(a).ss, z => z[3]));
    const ls = lgs.filter(k => norm(F2.L[k].n + ' ' + (F2.L[k].c || '')).includes(q));
    if (!ts.length && !ps.length && !ls.length) return `<div class="empty fe"><div class="big">🔍</div><b>Sin resultados</b>No encontramos nada de fútbol con «${esc(S.fbq.trim())}». Prueba con el nombre del equipo, del jugador o de la liga.</div>`;
    return `${sec('Equipos', ts.slice(0, 6).map(trow), ts.length)}${sec('Jugadores', ps.slice(0, 8).map(prow), ps.length)}${sec('Ligas y copas', ls.map(lrow), ls.length)}
      ${ts.length > 6 || ps.length > 8 ? `<div class="cap" style="padding:8px 18px">Hay más resultados: escribe más letras para afinar.</div>` : ''}`;
  }
  function search() {
    return `<div class="view"><div class="top bbqt">${backBtn}<label class="sq">${lupa}<input id="fbqi" type="search" placeholder="Equipos, jugadores y ligas de fútbol" value="${esc(S.fbq || '')}" autocomplete="off"></label></div>
      <div class="scroll"><div class="list apn" id="fbqr" style="padding-top:4px">${searchBody()}</div></div></div>`;
  }
  document.addEventListener('input', e => { if (e.target.id === 'fbqi') { S.fbq = e.target.value; const r = $('#fbqr'); if (r) r.innerHTML = searchBody(); } });
  new MutationObserver(() => { const c = S.nav[S.nav.length - 1], q = $('#fbqi'); if (q && c && c.k === 'fbq' && !c.fx) { c.fx = 1; q.focus(); } }).observe($('#phone'), {childList:true});
  return {team, player, league, search, duo};
})();
