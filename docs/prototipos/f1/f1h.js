/* ── Temporadas anteriores de Fórmula 1 (F1H) ──
   El mismo selector que en los demás deportes (pieza común SEAS, en fbh.js): en «Campeonato» la temporada es una
   pastilla que abre la hoja «Temporadas». Al elegir una anterior, la pantalla muestra ese campeonato tal como terminó:
   Tabla (pilotos y constructores), Carreras (cada Gran Premio, con su clasificación al tocarlo) y Escuderías.

   f1h.json es el índice (temporadas y campeones) y llega al abrir. Cada temporada (f1h_<año>.json) se pide hasta que
   alguien la elige. Datos: f1h_prep.py. Los equipos llevan el nombre y el color de esa época. */
const F1H = (function () {
  let IDX = null; const DATA = {}, WAIT = {};          // DATA[año]: la temporada · -1 no llegó
  const here = () => { const c = cur(); return c && c.k === 'champ' ? c : null; };
  fetch('f1h.json').then(r => r.ok ? r.json() : null).catch(() => null).then(d => { IDX = d || {}; if (here()) render(true); });
  const seasons = () => (IDX && IDX.f1 && IDX.f1.length > 1 && IDX.f1) || null;
  const entry = y => (seasons() || []).find(e => String(e[0] || '') === String(y || '')) || null;
  /* Pide una temporada (una sola vez). Devuelve una promesa, para las pruebas. */
  function need(y) {
    if (!WAIT[y]) WAIT[y] = fetch(`f1h_${y}.json`).then(r => r.ok ? r.json() : Promise.reject()).then(d => { DATA[y] = d; }).catch(() => { DATA[y] = -1; }).then(() => { const c = here(); if (c && String(c.ss) === String(y)) render(true); });
    return WAIT[y];
  }
  const pill = c => { const s = seasons(), e = entry(c && c.ss); if (!s) return '';
    return SEAS.pill(SEAS.word(e ? e[1] : s[0][1]), 'seas:f1-wc', c && c.ss ? 'data-set="ss="' : ''); };
  function sheet(a) {
    if (a[0] === 'r') return raceSheet(+a.slice(1));
    const c = here(), sel = c && c.ss ? String(c.ss) : '', s = seasons() || [];
    const champ = e => e[2] ? `<span class="tr">🏆</span><i class="tk" style="--c:${e[4]}"></i><em>${esc(e[3] || '')}</em>` : '';
    return {title:'Fórmula 1 · Temporadas', body:SEAS.list(s.map(e => ({lbl:e[1], live:!e[0], on:String(e[0] || '') === sel, sub:champ(e), attr:`data-seas="f1:wc:${e[0] || ''}"`})))
      + `<div class="cap">Cada temporada abre su campeonato de pilotos y de constructores, sus carreras y sus escuderías tal como terminaron.</div>`};
  }
  function pick(a) {
    const y = a.split(':')[1] || '', c = here(); S.sheet = null; if (!c) return render();
    if (String(c.ss || '') !== y) { c.ss = y; c.tab = 'tabla'; }
    if (y) need(y); render(); const sc = $('.scroll'); if (sc) sc.scrollTop = 0;
  }

  /* ── Piezas ── */
  const pl = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const num = n => Number.isInteger(n) ? String(n) : n.toFixed(1);
  const ini = n => { const w = n.split(/[\s-]+/); return (w.length > 1 ? w[0][0] + w[1][0] : n.slice(0, 2)).toUpperCase(); };
  const tcl = (d, t) => (d.T[t] || [])[1] || '#64748b', tnm = (d, t) => (d.T[t] || ['—'])[0];
  const av = (d, id, t, size) => { const p = d.D[id]; return `<span class="dv" style="--c:${tcl(d, t)}${size ? `;--s:${size}px` : ''}">${p && p[3] ? `<img class="ph" src="img/d${id}.webp" alt="" loading="lazy">` : esc((p ? p[2] : '?').slice(0, 2))}</span>`; };
  const tlg = (d, t) => (d.T[t] || [])[2] ? `<span class="lg">${tlogo(t)}</span>` : `<span class="lg"><i class="f1hb" style="--c:${tcl(d, t)}">${esc(ini(tnm(d, t)))}</i></span>`;
  const tick = (d, t) => `<i class="tk" style="--c:${tcl(d, t)}"></i>`;
  const goD = id => season().d[id] ? `data-go="drv:${id}"` : `data-toast="En la app se abre su perfil. El prototipo solo tiene los perfiles de los pilotos de ${D.season}."`;
  const goT = (d, t) => TM[t] && d.T[t][2] ? `data-go="team:${t}"` : `data-toast="En la app se abre su perfil. El prototipo solo tiene los perfiles de las escuderías de ${D.season}."`;
  const fecha = ts => { const p = lp(new Date(ts * 1000).toISOString()); return `${p.d} ${MES[p.m]}`; };
  const fuera = r => !r[2];

  function raceSheet(id) {
    const c = here(), d = c && DATA[c.ss], g = d && d !== -1 && d.G.find(x => x[0] === id); if (!g) return {title:'Gran Premio', body:''};
    const [, ts, , full, fl, city, circ, laps, vr, p1, res] = g, n = d.G.indexOf(g) + 1, team = i => (res.find(r => r[0] === i) || [])[1];
    const who = i => `${av(d, i, team(i), 22)}<b>${esc(d.D[i][1])}</b>`;
    const head = `<div class="blk" style="margin:0 0 12px">${kv('Ronda', `${n} de ${d.G.length}`)}${kv('Fecha', `${fecha(ts)} ${d.y}`)}${kv('Circuito', esc(circ))}${laps ? kv('Vueltas', laps) : ''}
      ${p1 ? `<div class="kv"><span>Largó primero</span><span class="f1hw">${who(p1)}</span></div>` : ''}${vr ? `<div class="kv"><span>Vuelta rápida</span><span class="f1hw">${who(vr[0])}${vr[1] ? `<small>${esc(vr[1])}</small>` : ''}</span></div>` : ''}</div>`;
    const rows = res.map(r => `<div class="f1hr ${r[2] === 1 ? 'l1' : ''} ${fuera(r) ? 'out' : ''}"><span class="ps">${fuera(r) ? '—' : r[2]}</span>${av(d, r[0], r[1], 30)}<span class="tx"><b>${esc(d.D[r[0]][0])}</b><small>${tick(d, r[1])} ${esc(tnm(d, r[1]))}${r[5] ? ` · salió ${ord(r[5])}` : ''}</small></span><span class="tm">${esc(r[3] || (fuera(r) ? 'Abandonó' : ''))}</span></div>`).join('');
    return {title:`${fl} ${esc(full)} ${d.y}`, body:head + `<div class="f1hl">${rows}</div><div class="cap">${esc(city)}. «Largó primero» sale de la parrilla de salida, con las sanciones ya aplicadas.</div>`};
  }

  /* ── El campeonato de una temporada anterior ── */
  function league(c) {
    const y = c.ss, d = DATA[y];
    const page = (sub, inner, tabs) => `<div class="view"><div class="top">${backBtn}<div class="ttl">${SPI.f1} Campeonato ${esc(String(y))}</div><span class="ib"></span></div>
      <div class="scroll"><div class="calh sea">${pill(c)}<span>${sub}</span></div>${tabs || ''}<div class="pane p2">${inner}</div></div></div>`;
    if (!d) { need(y); return page('', `<div class="note">Cargando Temporada ${esc(String(y))}…</div>`); }
    if (d === -1) return page('', `<div class="note"><b>No se pudo cargar esa temporada.</b> Revisa tu conexión y vuelve a elegirla.</div>`);
    const tabs = [['tabla', 'Tabla'], ['carreras', 'Carreras'], ['equipos', 'Escuderías']]; if (!tabs.some(x => x[0] === c.tab)) c.tab = 'tabla';
    const isD = S.champ === 'd', cd = d.RD[0], ct = d.RT[0]; let pane = '';
    if (c.tab === 'tabla') {
      const seg = `<div class="tseg"><button data-champ="d" aria-pressed="${isD}">Pilotos</button><button data-champ="t" aria-pressed="${!isD}">Constructores</button></div>`;
      const sub = (w, p) => [w ? `${w} V` : '', p ? `${p} P` : ''].filter(Boolean).join(' · ');
      const rowsD = d.RD.map((r, n) => `<button class="chr ${n ? '' : 'l1'} ${S.fd.has(r[0]) ? 'me' : ''}" ${goD(r[0])}><span class="ps">${n + 1}</span>${av(d, r[0], r[1])}<span class="tx"><b>${esc(d.D[r[0]][0])}${n ? '' : ' 🏆'}</b><small>${tick(d, r[1])} ${esc(tnm(d, r[1]))}${sub(r[3], r[4]) ? ' · ' + sub(r[3], r[4]) : ''}</small></span><span class="pts">${num(r[2])}</span><span class="df">${n ? '−' + num(cd[2] - r[2]) : ''}</span></button>`).join('');
      const rowsT = d.RT.map((r, n) => `<button class="chr ${n ? '' : 'l1'} ${S.ft.has(r[0]) && d.T[r[0]][2] ? 'me' : ''}" ${goT(d, r[0])}><span class="ps">${n + 1}</span>${tlg(d, r[0])}<span class="tx"><b>${esc(tnm(d, r[0]))}${n ? '' : ' 🏆'}</b><small>${sub(r[2], r[3]) || d.RD.filter(x => x[1] === r[0]).slice(0, 2).map(x => esc(d.D[x[0]][1])).join(' · ')}</small></span><span class="pts">${num(r[1])}</span><span class="df">${n ? '−' + num(ct[1] - r[1]) : ''}</span></button>`).join('');
      pane = `${seg}<div class="pc"><div class="chh"><span></span><span>PTS</span><span>DIF</span></div>${isD ? rowsD : rowsT}</div>
        <div class="cap" style="padding:0 4px">Tabla final del campeonato ${y}. V: victorias · P: podios.</div>`;
    } else if (c.tab === 'carreras') {
      pane = `<div class="list" style="padding:0"><div class="sec">${d.G.map((g, n) => { const w = g[10][0];
        return `<div class="cr"><button class="crm" data-sheet="seas:f1-r${g[0]}" aria-haspopup="dialog"><span class="rn">${n + 1}</span><span class="f">${g[4]}</span><span class="tx"><b>${esc(g[2])}</b><small>${esc(g[5])} · ${fecha(g[1])}</small></span><span class="wn">${av(d, w[0], w[1])}${esc(d.D[w[0]][1])}</span></button></div>`; }).join('')}</div></div>
        <div class="cap" style="padding:0 4px">Quién ganó cada Gran Premio de ${y}. Toca uno para ver cómo terminó la carrera.</div>`;
    } else {
      const corr = {}; for (const g of d.G) for (const r of g[10]) { const k = r[1] + ':' + r[0]; corr[k] = (corr[k] || 0) + 1; }
      pane = d.RT.map((r, n) => { const t = r[0], ds = Object.keys(corr).filter(k => +k.split(':')[0] === t).map(k => [+k.split(':')[1], corr[k]]).sort((a, b) => b[1] - a[1]);
        return `<div class="pc"><button class="chr f1ht" ${goT(d, t)}>${tlg(d, t)}<span class="tx"><b>${esc(tnm(d, t))}</b><small>${ord(n + 1)} de constructores${r[2] ? ` · ${pl(r[2], 'victoria', 'victorias')}` : ''}</small></span><span class="pts">${num(r[1])}</span><span class="df">pts</span></button>
          ${ds.map(([id, k]) => { const x = d.RD.findIndex(z => z[0] === id);
            return `<button class="chr" ${goD(id)}><span class="ps"></span>${av(d, id, t, 30)}<span class="tx"><b>${esc(d.D[id][0])}</b><small>${pl(k, 'Gran Premio', 'Grandes Premios')}${x >= 0 ? ` · ${ord(x + 1)} del campeonato` : ''}</small></span></button>`; }).join('')}</div>`; }).join('')
        + `<div class="cap" style="padding:0 4px">Cada escudería con el nombre que tenía en ${y} y los pilotos que corrieron con ella. Las que siguen en la parrilla abren su perfil de hoy.</div>`;
    }
    const sub = `${pl(d.G.length, 'Gran Premio', 'Grandes Premios')} · temporada terminada`;
    const st = `<div class="f1hs">${strip([[esc(d.D[cd[0]][2]), 'Campeón'], [esc(tnm(d, ct[0])), 'Constructores'], [cd[3], cd[3] === 1 ? 'Victoria del campeón' : 'Victorias del campeón']])}</div>`;
    return page(sub, pane, st + ptabs(tabs, c));
  }
  return {seasons, entry, need, pill, sheet, pick, league};
})();
SEAS.mods.f1 = F1H;
