/* ── Temporadas anteriores de béisbol (BBH) ──
   El mismo selector que en fútbol, NBA, NFL y Fórmula 1 (pieza común SEAS, en fbh.js): la temporada del encabezado del
   perfil de liga es una pastilla que abre la hoja «Temporadas». Al elegir una anterior, el perfil muestra esa temporada
   tal como terminó, con las mismas pestañas que la temporada en curso: Clasificación, Postemporada, Números y Equipos.

   bbh.json es el índice (temporadas y campeón de cada una) y llega al abrir. Cada temporada (bbh_<liga>_<año>.json: tabla,
   series de postemporada y números) se pide hasta que alguien la elige. Datos: bbh_prep.py. Usa las piezas de bb.js (BB.x).

   MLB: solo las temporadas que el proveedor tiene completas; a 2010-2014 y 2019 les faltan juegos y el índice las marca
   (se ofrecen o no según decida el dueño, ver MULTIDEPORTE_PENDIENTES.md). LMB: 2021 a 2025, el formato de hoy; de 2019
   hacia atrás sigue pendiente. LMP: 2019-20 a 2025-26 (diez equipos), con la tabla de puntos y las dos vueltas; a las
   anteriores les faltan juegos en el proveedor. Una liga sin temporadas anteriores no lleva pastilla, solo el texto. */
const BBH = (function () {
  const X = BB.x; let IDX = null; const DATA = {}, WAIT = {};          // DATA['mlb:2015']: la temporada · -1 no llegó
  const KIND = {wc:'Serie de Comodines', ds:'Serie Divisional', cs:'Serie de Campeonato', ws:'Serie Mundial', p1:'Primer Playoff', p2:'Serie de Zona', p3:'Serie de Campeonato', p4:'Serie del Rey', q1:'Primera ronda', q2:'Semifinal', q3:'Serie Final'}, WINS = {ds:3, cs:4, ws:4, p1:4, p2:4, p3:4, p4:4, q1:4, q2:4, q3:4};
  const AVISO = 'En la app se abre el juego completo. El prototipo no bajó el detalle de las temporadas anteriores.';
  const here = () => { const c = cur(); return c && c.k === 'bbl' ? c : null; };
  fetch('bbh.json').then(r => r.ok ? r.json() : null).catch(() => null).then(d => { IDX = d || {}; if (here()) render(true); });
  const seasons = k => { const s = IDX && IDX[k] && IDX[k].filter(e => !e[5]); return s && s.length > 1 ? s : null; };          // e[5]: juegos que le faltan a esa temporada
  const entry = (k, y) => (seasons(k) || []).find(e => String(e[0] || '') === String(y || '')) || null;
  function prep(d) {
    d.st = {}; for (const t in d.ST) { const r = d.ST[t]; d.st[t] = {t:+t, w:r[0], l:r[1], rf:r[2], ra:r[3], hw:r[4], hl:r[5], aw:r[6], al:r[7], h:r[8], hn:r[9], e:r[10], sho:r[11], r1w:r[12], r1l:r[13], n:r[0] + r[1]}; }
    d.seed = {}; for (const cf in d.C) d.C[cf].forEach((t, n) => { d.seed[t] = n + 1; });
    d.po = d.PO.map(p => ({k:p[0], cf:p[1], a:p[2], b:p[3], wa:p[4], wb:p[5], win:p[4] > p[5] ? p[2] : p[3], gs:p[6].map(g => ({id:g[0], ts:g[1], a:g[2], h:g[3], as:g[4], hs:g[5], x:g[6]}))}));
    if (d.V) d.v = d.V.map(v => ({a:v.a, b:v.b, r:v.r.map(r => ({t:r[0], w:r[1], l:r[2], rf:r[3], ra:r[4], pts:r[5]}))}));
    const N = d.N; d.nu = {n:N[0], r:N[1], h:N[2], hn:N[3], hw:N[4], one:N[5], ext:N[6], sho:N[7], wo:N[8], ni:N[9], first:N[10], come:N[11], inn:N[12]};
    return d;
  }
  /* Pide una temporada (una sola vez). Devuelve una promesa, para las pruebas. */
  function need(k, y) {
    const id = k + ':' + y;
    if (!WAIT[id]) WAIT[id] = fetch(`bbh_${k}_${y}.json`).then(r => r.ok ? r.json() : Promise.reject()).then(d => { DATA[id] = prep(d); }).catch(() => { DATA[id] = -1; }).then(() => { const c = here(); if (c && c.lg === k && String(c.ss) === String(y)) render(true); });
    return WAIT[id];
  }
  const pill = c => { const s = seasons(c.lg), e = entry(c.lg, c.ss); if (!s) return `<span>Temporada ${X.sl(c.lg)}</span>`;
    return SEAS.pill(SEAS.word(e ? e[1] : s[0][1]), 'seas:bb-' + c.lg, c.ss ? 'data-set="ss="' : ''); };
  function sheet(k) {
    const c = here(), sel = c && c.ss ? String(c.ss) : '', s = seasons(k) || [];
    const champ = e => e[2] ? `<span class="tr">🏆</span>${X.lg(e[2])}<em>${esc(e[3] || '')}</em>` : '';
    return {title:`${X.LGS[k].n} · Temporadas`, body:SEAS.list(s.map(e => ({lbl:e[1], live:!e[0], on:String(e[0] || '') === sel, sub:champ(e), attr:`data-seas="bb:${k}:${e[0] || ''}"`})))
      + `<div class="cap">Cada temporada abre su tabla, ${k === 'lmp' ? 'sus playoffs' : 'su postemporada'}, sus números y sus equipos tal como terminaron.</div>`};
  }
  function pick(a) {
    const [k, y = ''] = a.split(':'), c = here(); S.sheet = null; if (!c) return render();
    if (String(c.ss || '') !== y) { c.ss = y; c.tab = 'tabla'; delete c.stand; }
    if (y) need(k, y); render(); const sc = $('.scroll'); if (sc) sc.scrollTop = 0;
  }

  /* ── El perfil de liga de una temporada anterior ── */
  const pl = (n, one, many) => `${n} ${n === 1 ? one : many}`, f1 = x => (Math.round(x * 10) / 10).toFixed(1), f2 = x => (Math.round(x * 100) / 100).toFixed(2);
  const pct3 = (w, l) => w + l ? (w / (w + l)).toFixed(3).replace(/^0/, '') : '—';
  const gbTxt = x => x === 0 ? '—' : (Number.isInteger(x) ? String(Math.abs(x)) : `${Math.floor(Math.abs(x)) || ''}½`);
  function league(c) {
    const {T, lgi, LGS, CONF, topP, folBtn, tabsH} = X, k = c.lg, L = LGS[k], y = c.ss, d = DATA[k + ':' + y], pillH = pill(c), e0 = entry(k, y), yl = e0 ? e0[1] : y, nT = k === 'mlb' ? 30 : k === 'lmp' ? 10 : 20;          // yl: cómo se escribe la temporada («2019-20» en la LMP)
    const page = (st, inner, tabs) => `<div class="view">${topP(lgi(k), L.n)}<div class="scroll"><div class="phero"><div class="lbox xl">${lgi(k)}</div><h2 class="xl">${L.full}</h2><div class="aff"><span>${L.fl} ${L.country} ·</span>${pillH}</div>
      ${strip(st)}${folBtn(L.fo, 'Seguir liga')}</div>${tabs || ''}<div class="pane p2">${inner}</div></div></div>`;
    if (!d) { need(k, y); return page([[nT, 'Equipos']], `<div class="note">Cargando Temporada ${esc(String(yl))}…</div>`); }
    if (d === -1) return page([[nT, 'Equipos']], `<div class="note"><b>No se pudo cargar esa temporada.</b> Revisa tu conexión y vuelve a elegirla.</div>`);
    const lmp = k === 'lmp', tabs = [['tabla', 'Clasificación'], ['post', lmp ? 'Playoffs' : 'Postemporada'], ['nums', 'Números'], ['equipos', 'Equipos']]; if (!tabs.some(x => x[0] === c.tab)) c.tab = 'tabla';
    /* El equipo como era esa temporada: nombre y siglas de entonces; si el escudo de hoy no corresponde, van sus siglas con su color. */
    const H = t => d.T[t], nm = t => esc(H(t)[1]), lg = t => H(t)[3] ? `<span class="bbi bbhi" style="--tc:${T(t).c}">${H(t)[2]}</span>` : X.lg(t), rec = t => `${d.st[t].w}-${d.st[t].l}`;
    const mlb = k === 'mlb', confs = mlb ? ['LA', 'LN'] : lmp ? ['G'] : ['Norte', 'Sur'], DIVS = ['Este', 'Central', 'Oeste'], ch = d.ch, ws = d.po.find(p => p.k === (mlb ? 'ws' : lmp ? 'q3' : 'p4')), lose = ws.a === ch ? ws.b : ws.a;
    const fpt = x => Number.isInteger(x) ? String(x) : x.toFixed(1), ptsOf = t => d.PT[t][0] + d.PT[t][1];
    const lugar = t => lmp ? `${d.seed[t]}.º · ${fpt(ptsOf(t))} pts` : `${d.seed[t]}.º ${mlb ? 'de la ' + H(t)[4] : 'del ' + H(t)[4]}`, top = mlb ? 3 : d.nq;          // top: los que entran directo por su lugar (campeones de división en MLB)
    let pane = '';
    if (c.tab === 'tabla' && lmp) {          // LMP: puntos (lo que decidió) y cada vuelta con los puntos que dio
      const cur2 = ['v1', 'v2'].includes(c.stand) ? c.stand : 'pts', V = d.v[cur2 === 'v2' ? 1 : 0], dd = ts => { const p = lp(new Date(ts * 1000).toISOString()); return `${p.d} ${MES[p.m]}`; };
      const tn = t => `<td class="tn"><span>${lg(t)}<i>${nm(t)}</i></span></td>`, cols = '<colgroup><col class="c1"><col class="c2"><col class="cn"><col class="cn"><col class="cpc"><col class="cn"><col class="cl"><col class="cr"></colgroup>';
      pane = `<div class="tseg">${[['pts', 'Puntos'], ['v1', '1.ª vuelta'], ['v2', '2.ª vuelta']].map(([x, l]) => `<button data-set="stand=${x}" aria-pressed="${cur2 === x}">${l}</button>`).join('')}</div>`
        + (cur2 === 'pts' ? `<div class="st-t nft bbpt"><table>${cols}<tr><th>#</th><th>Equipo</th><th>G</th><th>P</th><th>%</th><th>1.ª</th><th>2.ª</th><th>Pts</th></tr>${d.C.G.map((t, n) => { const s = d.st[t], p = d.PT[t];
            return `<tr data-go="bbt:${t}" class="${n < d.nq ? 'z1' : ''} ${n === d.nq - 1 ? 'cut' : ''}"><td>${n + 1}</td>${tn(t)}<td>${s.w}</td><td>${s.l}</td><td>${pct3(s.w, s.l)}</td><td>${fpt(p[0])}</td><td>${fpt(p[1])}</td><td class="pt">${fpt(p[0] + p[1])}</td></tr>`; }).join('')}</table></div>
            <div class="lg"><span><i style="background:var(--emerald)"></i>Clasificados a los playoffs (1–${d.nq})</span></div>
            <div class="cap">Tabla final de la temporada regular ${yl}, calculada con los resultados de cada juego. Cada vuelta dio puntos por lugar: 10 al primero y 3.5 al décimo. Pasaron a los playoffs los ocho con más puntos.${d.nj ? ` ${pl(d.nj, 'juego no se jugó', 'juegos no se jugaron')}.` : ''}${d.nota ? ' ' + esc(d.nota) : ''}</div>`
          : `<div class="st-t nft bbpt"><table>${cols}<tr><th>#</th><th>Equipo</th><th>G</th><th>P</th><th>%</th><th>JD</th><th>DIF</th><th>Pts</th></tr>${V.r.map((s, n) => { const df = s.rf - s.ra, f = V.r[0], g = ((f.w - s.w) + (s.l - f.l)) / 2;
            return `<tr data-go="bbt:${s.t}"><td>${n + 1}</td>${tn(s.t)}<td>${s.w}</td><td>${s.l}</td><td>${pct3(s.w, s.l)}</td><td>${gbTxt(g)}</td><td class="${df >= 0 ? 'up' : 'dn'}">${df > 0 ? '+' : ''}${df}</td><td class="pt">${fpt(s.pts)}</td></tr>`; }).join('')}</table></div>
            <div class="cap">${cur2 === 'v1' ? 'Primera' : 'Segunda'} vuelta de la temporada ${yl}: del ${dd(V.a)} al ${dd(V.b)}. Pts: los puntos que dio cada lugar. JD: juegos de diferencia respecto al primero. DIF: carreras anotadas menos permitidas.</div>`);
    } else if (c.tab === 'tabla') {
      const cur2 = [...confs, ...(mlb ? ['div'] : [])].includes(c.stand) ? c.stand : confs[0];
      const rows = (ids, seeds) => { const first = d.st[ids[0]], cutS = seeds ? d.st[ids[d.nq - 1]] : null;
        return `<div class="st-t nft"><table><colgroup><col class="c1"><col class="c2"><col class="cn"><col class="cn"><col class="cpc"><col class="cn"><col class="cl"><col class="cr"></colgroup><tr><th>#</th><th>Equipo</th><th>G</th><th>P</th><th>%</th><th>JD</th><th>DIF</th><th>Casa</th></tr>${ids.map((t, n) => { const s = d.st[t], df = s.rf - s.ra, ref = seeds && mlb ? (n < 3 ? s : cutS) : first, g = ((ref.w - s.w) + (s.l - ref.l)) / 2;
          return `<tr data-go="bbt:${t}" class="${seeds ? (n < top ? 'z1' : n < d.nq ? 'z2' : '') : ''} ${seeds && n === d.nq - 1 ? 'cut' : ''}"><td>${n + 1}</td><td class="tn"><span>${lg(t)}<i>${nm(t)}</i></span></td><td>${s.w}</td><td>${s.l}</td><td>${pct3(s.w, s.l)}</td><td>${g < 0 ? '+' : ''}${gbTxt(g)}</td><td class="${df >= 0 ? 'up' : 'dn'}">${df > 0 ? '+' : ''}${df}</td><td>${s.hw}-${s.hl}</td></tr>`; }).join('')}</table></div>`; };
      pane = `<div class="tseg">${[...confs.map(x => [x, CONF[x]]), ...(mlb ? [['div', 'Divisiones']] : [])].map(([x, l]) => `<button data-set="stand=${x}" aria-pressed="${cur2 === x}">${l}</button>`).join('')}</div>`
        + (cur2 === 'div' ? confs.flatMap(cf => DIVS.map(dv => `<div class="subh">${CONF[cf]} · ${dv}</div>${rows(d.C[cf].filter(t => H(t)[5] === dv), false)}`)).join('')
          : rows(d.C[cur2], true) + `<div class="lg">${mlb ? `<span><i style="background:var(--emerald)"></i>Campeones de división (1–3)</span><span><i style="background:var(--accent)"></i>${d.nq === 8 ? 'Segundos lugares y comodines' : 'Comodines'} (4–${d.nq})</span>` : `<span><i style="background:var(--emerald)"></i>Clasificados a la postemporada (1–${d.nq})</span>`}</div>`)
        + `<div class="cap">Tabla final de la temporada regular ${yl}${d.n ? `, de ${d.n} juegos por equipo` : ''}, calculada con los resultados de cada juego. JD: juegos de diferencia${cur2 === 'div' || !mlb ? ' respecto al primero' : ' respecto al último clasificado (los que entraron llevan +)'}. DIF: carreras anotadas menos permitidas. Casa: récord como local.${mlb ? '' : ' Entre equipos empatados fuera de la postemporada, el orden puede no coincidir con el oficial.'}</div>`;
    } else if (c.tab === 'post') {
      const best = kd => 2 * (kd === 'wc' ? d.wc : WINS[kd]) - 1;
      const chip = (g, n, s) => { const w = g.hs > g.as ? g.h : g.a, p = lp(new Date(g.ts * 1000).toISOString());
        return `<button data-toast="${AVISO}" class="${w === s.win ? 'w' : ''}"><small>J${n + 1} · ${p.d} ${MES[p.m]}</small><b>${g.as}–${g.hs}</b><i>${H(w)[2]}</i></button>`; };
      const one = s => { const tr = (t, w) => `<button class="tr ${s.win === t ? 'w' : ''}" data-go="bbt:${t}">${lg(t)}<span>${nm(t)}</span><small>${lugar(t)} · ${rec(t)}</small><b>${w}</b></button>`;
        return `<div class="bbsr"><div class="tm2">${tr(s.a, s.wa)}${tr(s.b, s.wb)}</div><div class="bbsg sm">${s.gs.map((g, n) => chip(g, n, s)).join('')}</div></div>`; };
      const bye = !mlb ? [] : confs.flatMap(cf => d.C[cf].slice(0, d.nq).filter(t => !d.po.some(p => p.k === 'wc' && (p.a === t || p.b === t))));
      pane = `<div class="gpc sov bbo" style="margin:0;width:100%"><button class="chm t" data-go="bbt:${ch}" style="margin-top:0"><span class="lg">${lg(ch)}</span><span class="tx"><small>🏆 Campeón ${yl}</small><b>${esc(H(ch)[0])}</b><span>${KIND[ws.k]} · ${Math.max(ws.wa, ws.wb)}–${Math.min(ws.wa, ws.wb)} a ${esc(H(lose)[0])}</span></span></button></div>`
        + (mlb ? ['ws', 'cs', 'ds', 'wc'] : lmp ? ['q3', 'q2', 'q1'] : ['p4', 'p3', 'p2', 'p1']).map(kd => { const l = d.po.filter(p => p.k === kd); if (!l.length) return '';
          return `<div class="pc"><div class="pch up"><b>${best(kd) === 1 ? 'Juego de Comodines' : KIND[kd]}</b><span>${best(kd) === 1 ? 'a un solo juego' : 'al mejor de ' + best(kd)}</span></div>${l.map(one).join('')}
            ${kd === 'wc' && bye.length ? `<div class="bbbye">Pasaron directo a la Serie Divisional: ${bye.map(t => `<b>${nm(t)}</b> (${lugar(t)})`).join(', ')}.</div>` : ''}</div>`; }).join('')
        + `<div class="cap">El primer equipo de cada serie es el que la abrió en casa${mlb && +y === 2020 ? ' (en 2020, desde la Serie Divisional se jugó en sedes neutrales)' : ''}. En cada juego va primero el marcador del visitante.${mlb || lmp ? '' : ' A las Series de Zona pasaron los tres ganadores del Primer Playoff de cada zona y el mejor perdedor.'}</div>`;
    } else if (c.tab === 'nums') {
      const N = d.nu, ni = N.ni || 1, runs = N.inn.reduce((a, v) => a + v, 0) || 1, mx = Math.max(...N.inn), bi = N.inn.indexOf(mx), all = Object.values(d.st);
      const top = (fn, low) => all.slice().sort((a, b) => low ? fn(a) - fn(b) : fn(b) - fn(a))[0];
      const ldr = (lab, s, v) => `<button class="lrow" data-go="bbt:${s.t}">${lg(s.t)}<span class="tx"><b>${nm(s.t)}</b><small>${lab}</small></span><span class="val">${v}</span></button>`;
      const a = top(s => s.rf / s.n), b = top(s => s.ra / s.n, true), h = top(s => s.h / (s.hn || 1)), e = top(s => s.e / (s.hn || 1), true), r1 = top(s => s.r1w / ((s.r1w + s.r1l) || 1)), sh = top(s => s.sho), hm2 = top(s => s.hw / ((s.hw + s.hl) || 1)), aw = top(s => s.aw / ((s.aw + s.al) || 1));
      pane = `<div class="tiles c3">${tile(N.n.toLocaleString('es-MX'), 'Juegos')}${tile(f1(N.r / N.n), 'Carreras por juego')}${tile(f1(N.h / (N.hn || 1)), 'Hits por juego')}${tile(Math.round(N.hw / N.n * 100) + '%', 'Gana el local')}${tile(Math.round(N.one / N.n * 100) + '%', 'Por una carrera')}${tile(Math.round(N.first / ni * 100) + '%', 'Gana quien anota primero')}${tile(N.ext, 'Con entradas extra')}${tile(N.sho, 'Blanqueadas')}${tile(N.wo, 'Dejados en el terreno')}</div>
        <div class="blk viz"><h3>En qué entrada cayó la carrera</h3><div class="bbin">${N.inn.map((v, i) => `<div class="${i === bi ? 'on' : ''}"><small>${Math.round(v / runs * 100)}%</small><i style="height:${v / mx * 100}%"></i><b>${i + 1}</b></div>`).join('')}</div><div class="cap">Parte de las carreras de las primeras nueve entradas que se anotó en cada una. La ${bi + 1}.ª fue la más productiva. En ${pl(N.come, 'juego', 'juegos')} ganó un equipo que perdía por 3 o más.</div></div>
        <div class="pc"><div class="pch up"><b>Los mejores equipos en…</b><span>temporada regular ${yl}</span></div>${ldr('Carreras por juego', a, f1(a.rf / a.n))}${ldr('Menos carreras permitidas por juego', b, f1(b.ra / b.n))}${ldr('Hits por juego', h, f1(h.h / (h.hn || 1)))}${ldr('Menos errores por juego', e, f2(e.e / (e.hn || 1)))}${ldr('Juegos de una carrera', r1, `${r1.r1w}-${r1.r1l}`)}${ldr('Blanqueadas a favor', sh, sh.sho)}${ldr('En casa', hm2, `${hm2.hw}-${hm2.hl}`)}${ldr('De visitante', aw, `${aw.aw}-${aw.al}`)}</div>
        <div class="cap">La temporada regular ${yl} en números, calculados con la pizarra de cada juego. Sin líderes de bateo ni de pitcheo: en béisbol todavía no mostramos estadísticas individuales.</div>`;
    } else pane = (mlb ? confs.flatMap(cf => DIVS.map(dv => [`${CONF[cf]} · ${dv}`, d.C[cf].filter(t => H(t)[5] === dv)])) : confs.map(cf => [CONF[cf], d.C[cf]])).map(([lab, l]) => {
        return `<div class="pc pad"><h4>${lab}</h4><div class="tiles ${mlb ? 'c5' : 'c4'}">${l.map(t => `<button class="tile tm3" data-go="bbt:${t}">${lg(t)}<b>${nm(t)}</b><span>${rec(t)}</span></button>`).join('')}</div></div>`; }).join('')
      + `<div class="cap">Cómo terminó cada equipo la temporada regular ${yl}, con el nombre que tenía entonces. Al tocar uno se abre su perfil de hoy.</div>`;
    return page([[Object.keys(d.T).length, 'Equipos'], [d.nu.n.toLocaleString('es-MX'), 'Juegos jugados'], [H(ch)[2], 'Campeón']], pane, tabsH(tabs, c));
  }
  return {seasons, entry, need, pill, sheet, pick, league};
})();
SEAS.mods.bb = BBH;
