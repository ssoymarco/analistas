/* ── Selector de temporada ──
   Pieza común a todos los deportes (SEAS) y, debajo, las temporadas anteriores de fútbol (FBH). Las de la NBA: bkh.js.

   SEAS: una pastilla con la temporada que se está viendo, en el encabezado del perfil de liga, que abre una hoja con la
   lista: la actual primero, marcada «En curso», y cada temporada anterior con su campeón. Al ver una temporada anterior
   aparece al lado «↩ Actual» (la misma idea que «↩ Hoy» en las fechas). Si una liga solo tiene una temporada no hay
   pastilla: se lee el texto y nada más, igual que en la app de hoy. Clases con prefijo «sea». */
const SEAS = {
  /* Cada deporte se da de alta aquí (SEAS.mods.bk = BKH) con su hoja y su elección; fútbol usa las suyas (FBH).
     La hoja se abre con data-sheet="seas:<deporte>-<liga>" y cada fila elige con data-seas="<deporte>:<liga>:<temporada>". */
  mods:{},
  sheet:a => { const i = a.indexOf('-'), m = SEAS.mods[a.slice(0, i)]; return m ? m.sheet(a.slice(i + 1)) : {title:'Temporadas', body:''}; },
  pick:a => { const i = a.indexOf(':'), m = SEAS.mods[a.slice(0, i)]; if (m) m.pick(a.slice(i + 1)); },
  chev:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>`,
  /* «2024/25» → «Temporada 2024/25»; un torneo con nombre («Apertura 2025») se queda como está. */
  word:l => /^\d/.test(l) ? 'Temporada ' + l : l,
  /* lbl: lo que se ve · sheet: la hoja que abre · back: atributo del botón «↩ Actual» ('' si ya es la actual) */
  pill:(lbl, sheet, back) => `<button class="seap" data-sheet="${sheet}" aria-haspopup="dialog" aria-label="${esc(lbl)}. Cambiar de temporada">${esc(lbl)}${SEAS.chev}</button>${back ? `<button class="seab" ${back} aria-label="Volver a la temporada actual">↩ Actual</button>` : ''}`,
  /* rows: [{lbl, live, on, sub (HTML: el campeón), attr}] */
  list:rows => `<div class="seal" role="listbox">${rows.map(r => `<button class="sear ${r.on ? 'on' : ''}" role="option" aria-selected="${!!r.on}" ${r.attr}><span class="tx"><b>${esc(r.lbl)}</b>${r.live ? '<i class="seav">En curso</i>' : ''}</span><span class="ch">${r.sub || ''}</span><span class="ck" aria-hidden="true">${r.on ? '✓' : ''}</span></button>`).join('')}</div>`,
};

/* FBH: temporadas anteriores de fútbol (fbh_prep.py).
   fbh.json es el índice (qué temporadas hay de cada liga y quién ganó cada una) y llega al abrir. Lo demás de una liga
   (fbh_<liga>.json: tablas, partidos, líderes, equipos y escudos de todas sus temporadas anteriores) se pide hasta que
   alguien elige una. Cada temporada anterior tiene una clave numérica propia y se da de alta como una liga más, así el
   perfil de liga la dibuja con el mismo código que la actual. Sus partidos van aparte: no entran al inicio, a la
   búsqueda ni a los perfiles de equipo. */
const FBH = (function () {
  const X = FB.x; let IDX = null; const LOAD = {}, WAIT = {}, HS = {}, HG = {};          // LOAD[liga]: 1 en camino · 2 lista · -1 no llegó
  const here = lg => { const c = cur(); return c && c.k === 'fbl' && (lg == null || String(c.lg) === String(lg)) ? c : null; };
  fetch('fbh.json').then(r => r.ok ? r.json() : null).catch(() => null).then(d => { IDX = d || {}; if (here() && X.F) render(true); });
  const seasons = lg => (IDX && IDX[lg] && IDX[lg].length > 1 && IDX[lg]) || null;
  const entry = (lg, key) => (seasons(lg) || []).find(e => (e[0] || 0) === (+key || 0)) || null;
  function reg(lg, p) {
    const F = X.F; Object.assign(X.HT, p.T); X.addIco(p.I);
    for (const key in p.S) { const s = p.S[key], e = entry(lg, key);
      F.L[key] = {...F.L[lg], o:99, b:String(lg), lbl:e ? e[1] : ''}; if (s.TB) F.TB[key] = s.TB; HS[key] = s;
      HG[key] = s.G.filter(a => a[3] < 5).map(a => ({id:a[0], lg:+key, rd:a[1], ts:a[2], st0:a[3], h:a[4], a:a[5], hs0:a[6], as0:a[7], ht:null, pen:a[8], det:0, hist:1})); }
  }
  /* Pide las temporadas anteriores de una liga (una sola vez). Devuelve una promesa, para las pruebas. */
  function need(lg) {
    if (!WAIT[lg]) { LOAD[lg] = 1;
      WAIT[lg] = fetch(`fbh_${lg}.json`).then(r => r.ok ? r.json() : Promise.reject()).then(p => { reg(lg, p); LOAD[lg] = 2; }).catch(() => { LOAD[lg] = -1; }).then(() => { if (here(lg)) render(true); }); }
    return WAIT[lg];
  }
  /* De una pantalla de liga: la clave de la temporada elegida si sus datos ya están; null si es la actual o aún no llegan. */
  const key = c => c.ss && LOAD[c.lg] === 2 && HS[c.ss] ? String(c.ss) : null;
  const state = c => !c.ss ? 'now' : key(c) ? 'ok' : LOAD[c.lg] === -1 || LOAD[c.lg] === 2 ? 'fail' : (need(c.lg), 'wait');
  const label = c => { const e = entry(c.lg, c.ss); return e ? e[1] : null; };
  function sheet(lg) {
    const c = here(lg), sel = c && c.ss ? +c.ss : 0, s = seasons(lg) || []; need(lg);          // al abrir la lista ya se piden los datos: quien la abre va a elegir una
    const champ = e => e[2] ? `<span class="tr">🏆</span>${X.hasIco(e[2]) ? X.lg(e[2]) : ''}<em>${esc(e[3] || '')}</em>` : e[0] ? '<em class="no">Sin campeón</em>' : '';
    return {title:`${X.LGA(lg).n} · Temporadas`, body:SEAS.list(s.map(e => ({lbl:e[1], live:!e[0], on:(e[0] || 0) === sel, sub:champ(e), attr:`data-fb="ss:${lg}:${e[0] || 0}"`})))
      + `<div class="cap">Cada temporada abre su tabla, su fase final, sus partidos, sus líderes y sus equipos tal como terminaron.</div>`};
  }
  function pick(a) {
    const [lg, k] = a.split(':'), c = here(lg), nk = +k || null; S.sheet = null; if (!c) return render();
    if ((c.ss || null) !== nk) { c.ss = nk; c.tab = ''; delete c.rd; delete c.hl; delete c.ld; }
    if (nk) need(lg); render(); const sc = $('.scroll'); if (sc) sc.scrollTop = 0;
  }
  return {seasons, entry, need, key, state, label, sheet, pick, fx:k => HG[k] || null, lx:k => (HS[k] || {}).LX || null, info:k => HS[k] || null};
})();
