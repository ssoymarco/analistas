/* ── Temporadas anteriores de la NFL (NFH) ──
   El mismo selector que en fútbol y NBA (pieza común SEAS, en fbh.js): la temporada del encabezado del perfil de liga
   es una pastilla que abre la hoja «Temporadas». Al elegir una anterior, el perfil muestra esa temporada tal como
   terminó: Clasificación, Playoffs, Partidos y Equipos. No hay pestaña de Líderes (ver REDISENO_V2.md).

   nfh.json es el índice (temporadas y campeón de cada una) y llega al abrir. Cada temporada (nfh_<año>.json: tabla y
   todos sus partidos) se pide hasta que alguien la elige. Datos: nfh_prep.py. Usa las piezas de nfl.js (NF.x). */
const NFH = (function () {
  const X = NF.x; let IDX = null; const DATA = {}, WAIT = {};          // DATA[año]: la temporada · -1 no llegó
  const WC = 21, DIV = 22, CONF = 23, SB = 24, RONDA = {21:'Ronda de comodines', 22:'Ronda divisional', 23:'Campeonatos de conferencia', 24:'Super Bowl'}, CORTA = {21:'Comodines', 22:'Divisional', 23:'Campeonatos', 24:'Super Bowl'};
  const AVISO = 'En la app se abre el partido completo. El prototipo no bajó el detalle de las temporadas anteriores.';
  const here = () => { const c = cur(); return c && c.k === 'nfll' ? c : null; };
  fetch('nfh.json').then(r => r.ok ? r.json() : null).catch(() => null).then(d => { IDX = d || {}; if (here()) render(true); });
  const seasons = () => (IDX && IDX.nfl && IDX.nfl.length > 1 && IDX.nfl) || null;
  const entry = y => (seasons() || []).find(e => String(e[0] || '') === String(y || '')) || null;
  function prep(d) {
    d.g = d.G.map(r => ({id:r[0], ts:r[1], a:r[2], h:r[3], as:r[4], hs:r[5], w:r[6], ot:r[7]}));
    d.st = {}; for (const t in d.ST) { const r = d.ST[t]; d.st[t] = {w:r[0], l:r[1], t:r[2], pf:r[3], pa:r[4], dv:[r[11], r[12], r[13]], pos:r[14]}; }
    d.seed = {}; for (const cf in d.C) d.C[cf].forEach((t, n) => { d.seed[t] = n + 1; });
    return d;
  }
  /* Pide una temporada (una sola vez). Devuelve una promesa, para las pruebas. */
  function need(y) {
    if (!WAIT[y]) WAIT[y] = fetch(`nfh_${y}.json`).then(r => r.ok ? r.json() : Promise.reject()).then(d => { DATA[y] = prep(d); }).catch(() => { DATA[y] = -1; }).then(() => { const c = here(); if (c && String(c.ss) === String(y)) render(true); });
    return WAIT[y];
  }
  const pill = c => { const s = seasons(), e = entry(c && c.ss); if (!s) return `<span>Temporada ${X.season()}</span>`;
    return SEAS.pill(SEAS.word(e ? e[1] : s[0][1]), 'seas:nf-nfl', c && c.ss ? 'data-set="ss="' : ''); };
  function sheet() {
    const c = here(), sel = c && c.ss ? String(c.ss) : '', s = seasons() || [];
    const champ = e => e[2] ? `<span class="tr">🏆</span>${X.lg(e[2])}<em>${esc(e[3] || '')}</em>` : '';
    return {title:'NFL · Temporadas', body:SEAS.list(s.map(e => ({lbl:e[1], live:!e[0], on:String(e[0] || '') === sel, sub:champ(e), attr:`data-seas="nf:nfl:${e[0] || ''}"`})))
      + `<div class="cap">Cada temporada abre su tabla, sus playoffs, sus partidos y sus equipos tal como terminaron.</div>`};
  }
  function pick(a) {
    const y = a.split(':')[1] || '', c = here(); S.sheet = null; if (!c) return render();
    if (String(c.ss || '') !== y) { c.ss = y; c.tab = 'tabla'; delete c.wk; delete c.stand; }
    if (y) need(y); render(); const sc = $('.scroll'); if (sc) sc.scrollTop = 0;
  }

  /* ── El perfil de liga de una temporada anterior ── */
  const pl = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const romano = n => n === 50 ? '50' : [[50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']].reduce((s, [v, r]) => { while (n >= v) { s += r; n -= v; } return s; }, '');
  function league(c) {
    const {T, lg, LGI, topP, folBtn} = X, y = c.ss, d = DATA[y], pillH = pill(c);
    const page = (st, inner, tabs) => `<div class="view">${topP(LGI, 'NFL')}<div class="scroll"><div class="phero"><div class="lbox xl">${LGI}</div><h2 class="xl">NFL</h2><div class="aff"><span>🇺🇸 Estados Unidos ·</span>${pillH}</div>
      ${strip(st)}${folBtn('lgnfl', 'Seguir liga')}</div>${tabs || ''}<div class="pane p2">${inner}</div></div></div>`;
    if (!d) { need(y); return page([[32, 'Equipos']], `<div class="note">Cargando Temporada ${esc(String(y))}…</div>`); }
    if (d === -1) return page([[32, 'Equipos']], `<div class="note"><b>No se pudo cargar esa temporada.</b> Revisa tu conexión y vuelve a elegirla.</div>`);
    const tabs = [['tabla', 'Clasificación'], ['playoffs', 'Playoffs'], ['partidos', 'Partidos'], ['equipos', 'Equipos']]; if (!tabs.some(x => x[0] === c.tab)) c.tab = 'tabla';
    const nm = t => esc(T(t).s), rec = t => { const s = d.st[t]; return `${s.w}-${s.l}${s.t ? '-' + s.t : ''}`; }, pct = s => (s.w + s.l + s.t) ? (s.w + s.t / 2) / (s.w + s.l + s.t) : 0;
    const sb = d.g.find(g => g.w === SB), ch = d.ch, lose = sb.a === ch ? sb.h : sb.a, nsb = 'Super Bowl ' + romano(y - 1965);
    const row = (g, tag) => { const hw = g.hs > g.as, aw = g.as > g.hs;          // visitante arriba, como en la temporada en curso
      return `<button class="grow" data-toast="${AVISO}"><span class="dd">Final${g.ot ? ' · TE' : ''}${tag ? `<small>${tag}</small>` : ''}</span><span class="mm"><span class="ln ${aw ? 'me' : ''}">${lg(g.a)}${nm(g.a)}</span><span class="ln ${hw ? 'me' : ''}">${lg(g.h)}${nm(g.h)}</span></span><span class="scs"><b>${g.as}</b><b>${g.hs}</b></span><span class="chv">›</span></button>`; };
    const dia = g => { const p = lp(new Date(g.ts * 1000).toISOString()); return {k:`${p.y}-${p.m}-${p.d}`, t:`${DOWL[p.w]} ${p.d} ${MES[p.m]}`}; };
    let pane = '';
    if (c.tab === 'tabla') {
      const cur2 = ['AFC', 'NFC', 'div'].includes(c.stand) ? c.stand : 'AFC';
      const rows = (ids, seeds) => `<div class="st-t nft"><table><colgroup><col class="c1"><col class="c2"><col class="cn"><col class="cn"><col class="cn"><col class="cpc"><col class="cl"><col class="cr"></colgroup><tr><th>#</th><th>Equipo</th><th>G</th><th>P</th><th>E</th><th>%</th><th>DIF</th><th>Div</th></tr>${ids.map((t, n) => { const s = d.st[t], df = s.pf - s.pa;
        return `<tr data-go="nflt:${t}" class="${seeds ? (n < 4 ? 'z1' : n < d.npo ? 'z2' : '') : ''} ${seeds && n === d.npo - 1 ? 'cut' : ''}"><td>${n + 1}</td><td class="tn"><span>${lg(t)}<i>${nm(t)}</i></span></td><td>${s.w}</td><td>${s.l}</td><td>${s.t}</td><td>${pct(s).toFixed(3).replace(/^0/, '')}</td><td class="${df >= 0 ? 'up' : 'dn'}">${df > 0 ? '+' : ''}${df}</td><td>${s.dv[0]}-${s.dv[1]}${s.dv[2] ? '-' + s.dv[2] : ''}</td></tr>`; }).join('')}</table></div>`;
      pane = `<div class="tseg">${[['AFC', 'AFC'], ['NFC', 'NFC'], ['div', 'Divisiones']].map(([k, l]) => `<button data-set="stand=${k}" aria-pressed="${cur2 === k}">${l}</button>`).join('')}</div>`
        + (cur2 === 'div' ? ['AFC', 'NFC'].flatMap(cf => ['Este', 'Norte', 'Sur', 'Oeste'].map(dv => `<div class="subh">${cf} ${dv}</div>${rows(d.C[cf].filter(t => T(t).div === dv).sort((a, b) => d.st[a].pos - d.st[b].pos), false)}`)).join('')
          : rows(d.C[cur2], true) + `<div class="lg"><span><i style="background:var(--emerald)"></i>Campeones de división (1–4)</span><span><i style="background:var(--accent)"></i>Comodines (5–${d.npo})</span></div>`)
        + `<div class="cap">Tabla final de la temporada regular ${y}, calculada con los resultados de cada partido. DIF: puntos a favor menos puntos en contra. Div: récord contra su división. Los lugares de los clasificados son los oficiales; entre los eliminados, el orden de los empatados puede no coincidir con el oficial.</div>`;
    } else if (c.tab === 'playoffs') {
      const cf = g => T(g.h).conf, bye = cf2 => d.C[cf2].slice(0, d.npo).filter(t => !d.g.some(g => g.w === WC && (g.a === t || g.h === t)));
      pane = `<div class="gpc sov bbo" style="margin:0;width:100%"><button class="chm t" data-go="nflt:${ch}" style="margin-top:0"><span class="lg">${lg(ch)}</span><span class="tx"><small>🏆 Campeón ${y}</small><b>${esc(T(ch).n)}</b><span>${nsb} · ${Math.max(sb.as, sb.hs)}–${Math.min(sb.as, sb.hs)} a ${esc(T(lose).n)}</span></span></button></div>`
        + [SB, CONF, DIV, WC].map(k => { const l = d.g.filter(g => g.w === k).sort((a, b) => (cf(a) === 'NFC') - (cf(b) === 'NFC') || a.ts - b.ts);
          return `<div class="pc"><div class="pch up"><b>${k === SB ? nsb : RONDA[k]}</b><span>${k === SB ? dia(l[0]).t + ' ' + lp(new Date(l[0].ts * 1000).toISOString()).y : pl(l.length, 'partido', 'partidos')}</span></div>${l.map(g => row(g, k === SB ? '' : cf(g))).join('')}
            ${k === WC ? `<div class="cap" style="padding:8px 14px 12px;margin:0">Descansaron en esta ronda: ${['AFC', 'NFC'].flatMap(bye).map(t => `<b>${nm(t)}</b> (${rec(t)})`).join(', ')}.</div>` : ''}</div>`; }).join('')
        + `<div class="cap">El equipo de abajo en cada partido jugó en casa (el Super Bowl es en sede neutral).${d.g.some(g => g.w > d.nreg && g.ot) ? ' TE: tiempo extra.' : ''}</div>`;
    } else if (c.tab === 'partidos') {
      const wks = [...new Set(d.g.map(g => g.w))].sort((a, b) => b - a), sel = wks.includes(+c.wk) ? +c.wk : wks[0], lab = w => w > d.nreg ? CORTA[w] : 'Semana ' + w, days = [];
      for (const g of d.g) { if (g.w !== sel) continue; const x = dia(g); if (!days.length || days[days.length - 1].k !== x.k) days.push({k:x.k, t:x.t, l:[]}); days[days.length - 1].l.push(g); }
      pane = `<div class="pills" style="padding:0 0 10px">${wks.map(w => `<button class="pill" data-set="wk=${w}" aria-pressed="${w === sel}">${lab(w)}</button>`).join('')}</div>`
        + days.map(x => `<div class="pc"><div class="pch up"><b>${x.t}</b><span>${pl(x.l.length, 'partido', 'partidos')}</span></div>${x.l.map(g => row(g, sel === CONF || sel === DIV || sel === WC ? T(g.h).conf : '')).join('')}</div>`).join('')
        + `<div class="cap">${sel > d.nreg ? RONDA[sel] : 'Semana ' + sel + ' de ' + d.nreg} de la temporada ${y}.${d.g.some(g => g.w === sel && g.ot) ? ' TE: tiempo extra.' : ''}</div>`;
    } else pane = ['AFC', 'NFC'].flatMap(cf => ['Este', 'Norte', 'Sur', 'Oeste'].map(dv => { const l = d.C[cf].filter(t => T(t).div === dv).sort((a, b) => d.st[a].pos - d.st[b].pos);
        return `<div class="pc pad"><h4>${cf} ${dv}</h4><div class="tiles c4">${l.map(t => `<button class="tile tm3" data-go="nflt:${t}">${lg(t)}<b>${nm(t)}</b><span>${rec(t)}</span></button>`).join('')}</div></div>`; })).join('')
      + `<div class="cap">Cómo terminó cada equipo la temporada regular ${y}. Al tocar uno se abre su perfil de hoy.</div>`;
    return page([[32, 'Equipos'], [d.g.length, 'Partidos jugados'], [T(ch).a, 'Campeón']], pane, ptabs(tabs, c));
  }
  return {seasons, entry, need, pill, sheet, pick, league};
})();
SEAS.mods.nf = NFH;
