/* ── Temporadas anteriores de la NBA (BKH) ──
   El mismo selector que en fútbol (pieza común SEAS, en fbh.js): la temporada del encabezado del perfil de liga es
   una pastilla que abre la hoja «Temporadas». Al elegir una anterior, el perfil muestra esa temporada tal como
   terminó: Clasificación, Playoffs, Partidos y Equipos. No hay pestaña de Líderes: de las temporadas anteriores
   solo se tienen los partidos y la tabla.

   bkh.json es el índice (temporadas y campeón de cada una) y llega al abrir. Cada temporada (bkh_nba_<año>.json:
   tabla, series de playoffs y todos sus partidos) se pide hasta que alguien la elige. Datos: bkh_prep.py.
   La pantalla la dibuja este archivo con las piezas del módulo de NBA (se las pasa en «kit»), para que se vea igual
   que la temporada en curso. */
const BKH = (function () {
  let IDX = null; const DATA = {}, WAIT = {};                  // DATA[año]: la temporada ya preparada · -1 no llegó
  const K_CUP = 1, K_CUPF = 2, K_PI = 3, K_R1 = 4;
  const RONDA = {1:'Primera ronda', 2:'Semifinales de conferencia', 3:'Finales de conferencia', 4:'Finales'}, CONF = {W:'Oeste', E:'Este'};
  const AVISO = 'En la app se abre el partido completo. El prototipo no bajó el detalle de las temporadas anteriores.';
  const mine = () => { const c = cur(); return c && c.k === 'nba' ? NB.cur() : null; };
  const here = () => { const c = mine(); return c && c.k === 'league' ? c : null; };
  fetch('bkh.json').then(r => r.ok ? r.json() : null).catch(() => null).then(d => { IDX = d || {}; if (here()) render(true); });
  const seasons = () => (IDX && IDX.nba && IDX.nba.length > 1 && IDX.nba) || null;
  const entry = y => (seasons() || []).find(e => String(e[0] || '') === String(y || '')) || null;
  function prep(d) {
    d.g = d.G.map(r => ({id:r[0], ts:r[1], h:'bk' + r[2], a:'bk' + r[3], hs:r[4], as:r[5], k:r[6], ot:r[7]}));
    d.po = d.PO.map(p => { const [rd, cf, a, b, wa, wb] = p, A = 'bk' + a, B = 'bk' + b;
      return {rd, cf, a:A, b:B, wa, wb, win:wa > wb ? A : B, gs:d.g.filter(g => g.k === K_R1 + rd - 1 && ((g.h === A && g.a === B) || (g.h === B && g.a === A)))}; });
    d.rec = {}; for (const cf of 'WE') d.R[cf].forEach((r, n) => { d.rec['bk' + r[0]] = {w:r[1], l:r[2], pos:n + 1, cf}; });
    return d;
  }
  /* Pide una temporada (una sola vez). Devuelve una promesa, para las pruebas. */
  function need(y) {
    if (!WAIT[y]) WAIT[y] = fetch(`bkh_nba_${y}.json`).then(r => r.ok ? r.json() : Promise.reject()).then(d => { DATA[y] = prep(d); }).catch(() => { DATA[y] = -1; }).then(() => { const c = mine(); if (c && (c.k === 'game' || (c.k === 'league' && String(c.season) === String(y)))) render(true); });
    return WAIT[y];
  }
  const pill = c => { const s = seasons(), e = entry(c && c.season); if (!s) return `<span>Temporada 2026/27</span>`;
    return SEAS.pill(SEAS.word(e ? e[1] : s[0][1]), 'seas:bk-nba', c && c.season ? 'data-set="season="' : ''); };
  function sheet() {
    const c = here(), sel = c && c.season ? String(c.season) : '', s = seasons() || [];
    const champ = e => e[2] ? `<span class="tr">🏆</span><img src="img/${e[2]}.webp" alt=""><em>${esc(e[3] || '')}</em>` : '';
    return {title:'NBA · Temporadas', body:SEAS.list(s.map(e => ({lbl:e[1], live:!e[0], on:String(e[0] || '') === sel, sub:champ(e), attr:`data-seas="bk:nba:${e[0] || ''}"`})))
      + `<div class="cap">Cada temporada abre su tabla, sus playoffs, sus partidos y sus equipos tal como terminaron.</div>`};
  }
  function pick(a) {
    const y = a.split(':')[1] || '', c = here(); S.sheet = null; if (!c) return render();
    if (String(c.season || '') !== y) { c.season = y; c.tab = 'tabla'; delete c.mes; delete c.pconf; }
    if (y) need(y); render(); const sc = $('.scroll'); if (sc) sc.scrollTop = 0;
  }

  /* ── El perfil de liga de una temporada anterior ── */
  const f1 = x => (Math.round(x * 10) / 10).toFixed(1);
  const pl = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const pct = (w, l) => w + l ? (w / (w + l)).toFixed(3).replace(/^0/, '') : '—';
  function league(c, kit) {
    const {logo, T, backBtn, strip, follow, ptabs} = kit, y = c.season, e = entry(y), d = DATA[y], lbl = e ? e[1] : String(y);
    const page = (st, inner, tabs) => `<div class="view"><div class="top">${backBtn}<div class="tt"><span class="ttl"></span><div class="mini">${logo('lg_nba')}<span class="ms"><b>NBA</b></span></div></div><span class="ib"></span></div><div class="scroll">
      <div class="phero"><div class="lbox xl">${logo('lg_nba')}</div><h2 class="xl">NBA</h2><div class="aff"><span>🇺🇸 Estados Unidos ·</span>${pill(c)}</div>${strip(st)}${follow('Seguir liga')}</div>${tabs || ''}<div class="pane p2">${inner}</div></div></div>`;
    if (!d) { need(y); return page([[30, 'Equipos']], `<div class="note">Cargando ${esc(SEAS.word(lbl))}…</div>`); }
    if (d === -1) return page([[30, 'Equipos']], `<div class="note"><b>No se pudo cargar esa temporada.</b> Revisa tu conexión y vuelve a elegirla.</div>`);
    const tabs = [['tabla', 'Clasificación'], ['playoffs', 'Playoffs'], ['partidos', 'Partidos'], ['equipos', 'Equipos']]; if (!tabs.some(x => x[0] === c.tab)) c.tab = 'tabla';
    const nm = t => esc(T[t].s), rec = t => `${d.rec[t].w}-${d.rec[t].l}`, ch = 'bk' + d.ch, fin = d.po.find(p => p.rd === 4);
    const row = g => { const hw = g.hs > g.as;          // visitante arriba, como en la temporada en curso
      return `<button class="grow" data-toast="${AVISO}"><div class="dd">Final${g.ot ? ' · TE' : ''}</div><div class="mm"><div class="ln ${hw ? '' : 'me'}">${logo(g.a)}${nm(g.a)}</div><div class="ln ${hw ? 'me' : ''}">${logo(g.h)}${nm(g.h)}</div></div><div class="scs"><b>${g.as}</b><b>${g.hs}</b></div><span class="chv">›</span></button>`; };
    let pane = '';
    if (c.tab === 'tabla') {
      const cf = c.pconf === 'E' ? 'E' : 'W', rows = d.R[cf], top = rows[0], z = n => d.pi ? (n < 6 ? 'z1' : n < 10 ? 'z2' : '') : n < 8 ? 'z1' : '', cut = n => d.pi ? n === 5 || n === 9 : n === 7;
      const gb = r => { const x = ((top[1] - r[1]) + (r[2] - top[2])) / 2; return x ? x : '—'; };
      pane = `<div class="tseg">${[['W', 'Oeste'], ['E', 'Este']].map(([k, l]) => `<button data-set="pconf=${k}" aria-pressed="${cf === k}">${l}</button>`).join('')}</div>
        <div class="st-t wd"><table style="min-width:540px"><tr><th>#</th><th>Equipo</th><th>G</th><th>P</th><th>%</th><th>JD</th><th>Casa</th><th>Visita</th><th>PF</th><th>PC</th><th>DIF</th></tr>${rows.map((r, n) => { const j = r[1] + r[2] || 1, df = (r[7] - r[8]) / j;
          return `<tr data-go="team:bk${r[0]}" class="${z(n)} ${cut(n) ? 'cut' : ''}"><td>${n + 1}</td><td class="tn"><span>${logo('bk' + r[0])}<i>${nm('bk' + r[0])}</i></span></td><td>${r[1]}</td><td>${r[2]}</td><td>${pct(r[1], r[2])}</td><td>${gb(r)}</td><td>${r[3]}-${r[4]}</td><td>${r[5]}-${r[6]}</td><td>${f1(r[7] / j)}</td><td>${f1(r[8] / j)}</td><td class="${df >= 0 ? 'up' : 'dn'}">${df > 0 ? '+' : ''}${f1(df)}</td></tr>`; }).join('')}</table></div>
        <div class="lg">${d.pi ? `<span><i style="background:var(--emerald)"></i>Playoffs directo (1–6)</span><span><i style="background:var(--accent)"></i>Play-In (7–10)</span>` : `<span><i style="background:var(--emerald)"></i>Playoffs (1–8)</span>`}</div>
        <div class="cap">Tabla final de la fase regular ${esc(lbl)}${d.n ? `, de ${d.n} partidos por equipo` : ''}. JD: juegos de diferencia con el primero. PF y PC: puntos a favor y en contra por partido.${d.calc ? ' Está calculada con los resultados de cada partido: en los empates el orden puede no coincidir con el oficial.' : ''}</div>`;
    } else if (c.tab === 'playoffs') {
      const chip = (g, n, s) => { const w = g.hs > g.as ? g.h : g.a, p = lp(new Date(g.ts * 1000).toISOString());
        return `<button data-toast="${AVISO}" class="${w === s.win ? 'w' : ''}"><small>J${n + 1} · ${p.d} ${MES[p.m]}</small><b>${g.as}–${g.hs}</b><i>${T[w].a}</i></button>`; };
      const one = s => { const tr = (t, w) => `<button class="tr ${s.win === t ? 'w' : ''}" data-go="team:${t}">${logo(t)}<span>${nm(t)}</span><small>${d.rec[t].pos}.º del ${CONF[d.rec[t].cf]} · ${rec(t)}</small><b>${w}</b></button>`;
        return `<div class="bbsr"><div class="tm2">${tr(s.a, s.wa)}${tr(s.b, s.wb)}</div><div class="bbsg sm bk">${s.gs.map((g, n) => chip(g, n, s)).join('')}</div></div>`; };
      const lose = fin.win === fin.a ? fin.b : fin.a, pi = d.g.filter(g => g.k === K_PI);
      pane = `<div class="gpc sov bbo" style="margin:0;width:100%"><button class="chm t" data-go="team:${ch}" style="margin-top:0"><span class="lg">${logo(ch)}</span><span class="tx"><small>🏆 Campeón ${esc(lbl)}</small><b>${esc(T[ch].n)}</b><span>Finales · ${Math.max(fin.wa, fin.wb)}–${Math.min(fin.wa, fin.wb)} a ${esc(T[lose].n)}</span></span></button></div>`
        + [4, 3, 2, 1].map(rd => { const l = d.po.filter(p => p.rd === rd).sort((a, b) => (a.cf === 'E') - (b.cf === 'E')); return `<div class="pc"><div class="pch up"><b>${RONDA[rd]}</b><span>al mejor de 7</span></div>${l.map(one).join('')}</div>`; }).join('')
        + (pi.length ? `<div class="pc"><div class="pch up"><b>Play-In</b><span>${pl(pi.length, 'partido', 'partidos')}</span></div>${pi.map(row).join('')}</div>` : '')
        + `<div class="cap">El primer equipo de cada serie es el que la abrió en casa. Las rondas se ordenan por el camino de cada equipo.</div>`;
    } else if (c.tab === 'partidos') {
      const mk = g => { const p = lp(new Date(g.ts * 1000).toISOString()); return {m:`${p.y}-${p.m}`, p}; }, ms = [];
      for (const g of d.g) { const k = mk(g).m; if (ms[ms.length - 1] !== k) ms.push(k); }
      const sel = ms.includes(c.mes) ? c.mes : ms[ms.length - 1], days = [];
      for (const g of d.g) { const x = mk(g); if (x.m !== sel) continue; const k = x.p.d; if (!days.length || days[days.length - 1].k !== k) days.push({k, p:x.p, l:[]}); days[days.length - 1].l.push(g); }
      const fase = l => { const ks = [...new Set(l.map(g => g.k))]; if (ks.length > 1) return ks.every(k => k >= K_R1) ? 'Playoffs' : ''; const k = ks[0]; return k >= K_R1 ? RONDA[k - K_R1 + 1] : k === K_PI ? 'Play-In' : k === K_CUPF ? 'NBA Cup · Final' : ''; };
      const tag = g => g.k === K_CUP ? 'NBA Cup' : g.k === K_CUPF ? 'NBA Cup · Final' : '';
      pane = `<div class="pills" style="padding:0 0 10px">${[...ms].reverse().map(k => { const [yy, m] = k.split('-').map(Number); return `<button class="pill" data-set="mes=${k}" aria-pressed="${k === sel}">${MES[m][0].toUpperCase() + MES[m].slice(1)} ${yy}</button>`; }).join('')}</div>`
        + days.map(x => { const f = fase(x.l); return `<div class="pc"><div class="pch up"><b>${DOWL[x.p.w]} ${x.p.d} ${MES[x.p.m]}</b><span>${f || pl(x.l.length, 'partido', 'partidos')}</span></div>${x.l.map(g => row(g).replace('<div class="dd">Final', `<div class="dd">${tag(g) && !f ? `<small>${tag(g)}</small>` : ''}Final`)).join('')}</div>`; }).join('')
        + `<div class="cap">Fase regular, Play-In y playoffs de la temporada ${esc(lbl)}. TE: tiempo extra.</div>`;
    } else pane = ['W', 'E'].map(cf => `<div class="pc pad"><h4>Conferencia ${CONF[cf]} (15)</h4><div class="tiles c3">${d.R[cf].map(r => `<button class="tile tm3" data-go="team:bk${r[0]}">${logo('bk' + r[0])}<b>${nm('bk' + r[0])}</b><span>${r[1]}-${r[2]}</span></button>`).join('')}</div></div>`).join('')
      + `<div class="cap">Cómo terminó cada equipo la fase regular ${esc(lbl)}. Al tocar uno se abre su perfil de hoy.</div>`;
    const played = d.g.filter(g => g.k !== K_CUPF).length;
    return page([[30, 'Equipos'], [played.toLocaleString('es-MX'), 'Partidos jugados'], [T[ch].a, 'Campeón']], pane, ptabs(tabs, c));
  }
  /* La temporada ya preparada, para el cuadro de playoffs de un partido (pestaña Tabla); si no ha llegado, la pide. */
  const po = y => { if (!DATA[y]) need(y); return DATA[y] || null; };
  return {seasons, entry, need, pill, sheet, pick, league, po};
})();
SEAS.mods.bk = BKH;
