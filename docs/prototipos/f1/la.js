/* ══ Live Activities por deporte (maquetas) ════════════════════════════════════════════════════════════════════
   Cómo se ve cada deporte fuera de la app en iPhone: la tarjeta de la pantalla de bloqueo y la Dynamic Island
   (compacta, expandida y mínima), en cinco momentos: antes, en vivo, una jugada, el descanso y el final.
   Se arma sola, como v2.js: agrega sus controles al encabezado de la página y una pantalla de bloqueo encima del
   teléfono. No toca el estado del cascarón ni de los deportes.

   Una sola anatomía para todos (fútbol, NBA, NFL y béisbol): liga y estado arriba, los dos equipos con el marcador,
   lo último que pasó por lado y una franja con el dato propio de cada deporte. Motor cambia el marcador por la
   vuelta y el podio. Los datos son los que cada deporte ya tiene en vivo en el prototipo; nada que no llegue.
   Las medidas respetan los límites de iOS: tarjeta de 160 pt de alto como máximo e isla expandida de 160 pt. */
const LA = (function () {
  const KEY = 'analistas-la', st = {sport:'', fase:'vivo', isla:'compacta', boton:'b'};
  try { Object.assign(st, JSON.parse(sessionStorage.getItem(KEY) || '{}')); } catch (e) {}
  const SPORTS = [['', 'Apagado'], ['fb', 'Fútbol'], ['bk', 'NBA'], ['nfl', 'NFL'], ['bb', 'Béisbol'], ['f1', 'Motor']];
  const FASES = [['pre', 'Antes'], ['vivo', 'En vivo'], ['jugada', 'Jugada'], ['desc', 'Descanso'], ['fin', 'Final']];
  const ISLAS = [['compacta', 'Compacta'], ['expandida', 'Expandida'], ['minima', 'Mínima']];
  const BOTONES = [['a', 'A · Interruptor'], ['b', 'B · Etiqueta con ✓'], ['c', 'C · Ícono arriba']];
  const img = f => `<img src="img/${f}.webp" alt="">`, e = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const fbl = id => { try { return FB.x.lg(id); } catch (x) { return ''; } }, fbi = k => { try { return FB.x.lgi(k); } catch (x) { return ''; } };
  const f1ico = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4M5 4h13l-2.500 4 2.500 4H5"/></svg>';

  /* ── Los cinco partidos de muestra. L va a la izquierda: el local en fútbol, el visitante en los deportes de Estados Unidos. ──
     Por momento: sc marcador · s estado · live punto rojo · hot lado que acaba de anotar · ev lo último (una línea) ·
     l / r lo de cada lado · x franja de datos [etiqueta, izq, der, barra?] · p «hacia dónde se inclina» antes de empezar. */
  const D = {
    fb: {lg:'Liga MX · Semifinal · Ida', ico:() => fbi(262), L:{n:'Toluca', a:'TOL', c:'#d2232a', i:() => fbl(2281), sub:'5.º'}, R:{n:'Cruz Azul', a:'CAZ', c:'#2a5bd7', i:() => fbl(2295), sub:'2.º'},
      pre:{s:'Empieza en 12:34', si:'En 12:34', when:'20:00', p:[44, 26, 30], ev:'Estadio Nemesio Diez · Toluca'},
      vivo:{sc:[2, 1], s:'67\'', live:1, l:['⚽ Paulinho 12\'', '⚽ Angulo 64\''], r:['⚽ Rotondi 31\''], x:[['Posesión', '58%', '42%', 58], ['A puerta', 5, 2], ['Córners', 6, 3], ['Amarillas', 2, 1]]},
      jugada:{sc:[2, 2], s:'78\'', live:1, hot:1, red:[1, 0], l:['⚽ Paulinho 12\', Angulo 64\'', '🟥 Gallardo 71\''], r:['⚽ Rotondi 31\'', '⚽ Sepúlveda 78\''], x:[['Posesión', '54%', '46%', 54], ['A puerta', 5, 4], ['Córners', 6, 5], ['Amarillas', 2, 2]]},
      desc:{sc:[1, 1], s:'Medio tiempo', l:['⚽ Paulinho 12\''], r:['⚽ Rotondi 31\''], x:[['Posesión', '61%', '39%', 61], ['A puerta', 3, 1], ['Córners', 4, 1], ['Amarillas', 1, 1]]},
      fin:{sc:[2, 2], s:'Final', red:[1, 0], l:['⚽ Paulinho 12\', Angulo 64\''], r:['⚽ Rotondi 31\', Sepúlveda 78\''], ev:'⭐ Figura: Paulinho · 8.4', x:[['Posesión', '53%', '47%', 53], ['A puerta', 6, 5], ['Córners', 7, 6], ['Amarillas', 3, 2]]}},
    bk: {lg:'NBA · Temporada regular', ico:() => img('lg_nba'), L:{n:'Lakers', a:'LAL', c:'#fcb424', i:() => img('bk145'), sub:'14-6'}, R:{n:'Rockets', a:'HOU', c:'#cc2424', i:() => img('bk142'), sub:'15-5'},
      pre:{s:'Empieza en 12:34', si:'En 12:34', when:'19:00', p:[46, 0, 54], ev:'Toyota Center · Houston'},
      vivo:{sc:[98, 91], s:'3.er cuarto', live:1, l:['Dončić 31 pts'], r:['Şengün 24 pts'], ev:'🔥 Racha de 9–0 de Lakers', x:[['Triples', 11, 8], ['Rebotes', 34, 29], ['Pérdidas', 7, 11]]},
      jugada:{sc:[101, 102], s:'4.º cuarto', live:1, hot:1, l:['Dončić 33 pts'], r:['Şengün 28 pts'], ev:'🔁 Rockets toma la ventaja · racha de 11–3', x:[['Triples', 11, 10], ['Rebotes', 37, 35], ['Pérdidas', 9, 11]]},
      desc:{sc:[59, 54], s:'Medio tiempo', l:['Dončić 19 pts'], r:['Şengün 14 pts'], ev:'1C 28–24 · 2C 31–30', x:[['Triples', 7, 5], ['Rebotes', 21, 18], ['Pérdidas', 4, 7]]},
      fin:{sc:[118, 112], s:'Final', l:['Dončić 38 pts'], r:['Şengün 31 pts'], ev:'⭐ Dončić · 38 pts · 9 reb · 11 ast', x:[['Triples', 15, 13], ['Rebotes', 46, 44], ['Pérdidas', 11, 14]]}},
    nfl: {lg:'NFL · Semana 13', ico:() => { try { return NF.x.LGI; } catch (x) { return ''; } }, L:{n:'Chiefs', a:'KC', c:'#E31837', i:() => img('af17'), sub:'8-3'}, R:{n:'Rams', a:'LAR', c:'#2A5BD7', i:() => img('af31'), sub:'7-4'},
      pre:{s:'Empieza en 12:34', si:'En 12:34', when:'19:15', p:[47, 0, 53], ev:'SoFi Stadium · Los Ángeles'},
      vivo:{sc:[17, 20], s:'3.er cuarto', live:1, l:['Mahomes 214 yd · 1 TD'], r:['Stafford 187 yd · 2 TD'], ev:'🏈 Touchdown de Rams · Nacua, pase de 12 yd', x:[['Yardas', 287, 312], ['1.º y 10', 15, 18], ['Pérdidas', 1, 0]]},
      jugada:{sc:[24, 20], s:'4.º cuarto', live:1, hot:0, l:['Mahomes 268 yd · 2 TD'], r:['Stafford 201 yd · 2 TD'], ev:'🏈 Touchdown de Chiefs · Kelce, pase de 8 yd', x:[['Yardas', 351, 330], ['1.º y 10', 19, 19], ['Pérdidas', 1, 1]]},
      desc:{sc:[10, 13], s:'Medio tiempo', l:['Mahomes 121 yd'], r:['Stafford 143 yd · 1 TD'], ev:'1C 3–7 · 2C 7–6', x:[['Yardas', 164, 201], ['1.º y 10', 8, 11], ['Pérdidas', 1, 0]]},
      fin:{sc:[27, 23], s:'Final', l:['Mahomes 312 yd · 3 TD'], r:['Stafford 244 yd · 2 TD'], ev:'⭐ Mahomes · 312 yd · 3 pases de anotación', x:[['Yardas', 402, 371], ['1.º y 10', 23, 21], ['Pérdidas', 1, 2]]}},
    bb: {lg:'MLB · Juego 2 de 3', ico:() => { try { return BB.x.lgi('mlb'); } catch (x) { return ''; } }, L:{n:'Yankees', a:'NYY', c:'#3b6fd4', i:() => img('bb25'), sub:'71-49'}, R:{n:'Dodgers', a:'LAD', c:'#1f8fe0', i:() => img('bb18'), sub:'74-46'},
      pre:{s:'Empieza en 12:34', si:'En 12:34', when:'20:10', p:[45, 0, 55], ev:'Dodger Stadium · Los Ángeles'},
      vivo:{sc:[4, 3], s:'▲ 7.ª', live:1, inn:[[0, 1, 0, 2, 0, 0, 1], [1, 0, 0, 0, 2, 0]], h:[9, 6], er:[0, 1], ev:'Carrera de Yankees en la 7.ª · 2 hits en la entrada'},
      jugada:{sc:[4, 5], s:'▼ 8.ª', live:1, hot:1, inn:[[0, 1, 0, 2, 0, 0, 1, 0], [1, 0, 0, 0, 2, 0, 0, 2]], h:[10, 9], er:[0, 1], ev:'Dodgers anota 2 en la 8.ª y le da la vuelta'},
      desc:{sc:[3, 3], s:'Fin de la 6.ª', inn:[[0, 1, 0, 2, 0, 0], [1, 0, 0, 0, 2, 0]], h:[7, 6], er:[0, 1], ev:'Empatados al terminar la 6.ª'},
      fin:{sc:[4, 5], s:'Final', inn:[[0, 1, 0, 2, 0, 0, 1, 0, 0], [1, 0, 0, 0, 2, 0, 0, 2, null]], h:[10, 9], er:[0, 1], ev:'Dodgers gana la serie 2–0'}},
    f1: {lg:'F1 · GP de Abu Dabi · Carrera', me:'PER',
      drv:{NOR:['Norris', '#FF8000'], VER:['Verstappen', '#3671C6'], ANT:['Antonelli', '#27F4D2'], PER:['Pérez', '#C9A227'], RUS:['Russell', '#27F4D2']},
      pre:{s:'Luces en 12:34', si:'En 12:34', lap:[0, 58], top:[['VER', 'Pole'], ['NOR', '+0.084'], ['ANT', '+0.212']], mine:['14', 'Sale 14.º'], ev:'Parrilla de salida · 58 vueltas'},
      vivo:{s:'Vuelta 34/58', si:'En vivo', live:1, lap:[34, 58], top:[['NOR', 'Líder'], ['VER', '+2.4'], ['ANT', '+6.1']], mine:['9', '+41.8', 5], ev:'🔧 Parada de Verstappen · regresa 2.º'},
      jugada:{s:'Vuelta 41/58', si:'En vivo', live:1, lap:[41, 58], hot:0, top:[['VER', 'Líder'], ['NOR', '+0.9'], ['ANT', '+7.3']], mine:['8', '+44.0', 6], ev:'⚡ Nuevo líder · Verstappen pasa a Norris'},
      desc:{s:'Carrera detenida', si:'Bandera roja', flag:1, lap:[41, 58], top:[['VER', 'Líder'], ['NOR', '+0.9'], ['ANT', '+7.3']], mine:['8', '+44.0', 6], ev:'🔴 Bandera roja en la vuelta 41'},
      fin:{s:'Final', lap:[58, 58], top:[['VER', 'Ganador'], ['NOR', '+3.2'], ['ANT', '+9.8']], mine:['8', '+51.6', 6], ev:'⏱ Vuelta rápida · Norris 1:25.912'}},
  };

  /* ── Piezas (todas las clases llevan el prefijo «la» para no chocar con las del prototipo) ── */
  const pick = s => s.si || s.s;
  const stat = (s, isl) => `<span class="las${s.live ? ' la-live' : ''}${s.flag ? ' la-flag' : ''}">${s.live ? '<i></i>' : ''}${e(isl ? pick(s) : s.s)}</span>`;
  const hotc = (s, i) => s.hot === i ? ' la-hot la-h' + (i ? 'r' : 'l') : '', loc = (s, i) => s.s === 'Final' && s.sc[i] < s.sc[1 - i] ? ' la-lo' : '';
  const team = (t, side, s, ab) => `<div class="lat la-${side}"><span class="lag">${t.i()}${s.red && s.red[side === 'r' ? 1 : 0] ? '<u></u>' : ''}</span><span class="lan"><b>${e(ab ? t.a : t.n)}</b><small>${e(t.sub)}</small></span></div>`;
  const score = s => s.sc ? `<div class="lasc${Math.max(...s.sc) > 99 ? ' la-3' : ''}"><b class="${hotc(s, 0)}${loc(s, 0)}">${s.sc[0]}</b><i>–</i><b class="${hotc(s, 1)}${loc(s, 1)}">${s.sc[1]}</b></div>`
    : `<div class="lasc la-pre"><b>${e(s.when)}</b><small>Hoy</small></div>`;
  const sides = s => s.l || s.r ? `<div class="lasd"><div>${(s.l || []).map(x => `<span>${e(x)}</span>`).join('')}</div><div>${(s.r || []).map(x => `<span>${e(x)}</span>`).join('')}</div></div>` : '';
  const evline = s => s.ev ? `<div class="laev${s.hot != null ? ' la-hot la-h' + (s.hot ? 'r' : 'l') : ''}">${e(s.ev)}</div>` : '';
  const strip = (s, n) => s.x ? `<div class="lax">${s.x.slice(0, n || 9).map(([k, a, b, bar]) => bar
      ? `<div class="la-w"><small>${k}</small><b>${a}<span class="laxb"><i style="width:${bar}%"></i></span>${b}</b></div>`
      : `<div><small>${k}</small><b>${a}<i>–</i>${b}</b></div>`).join('')}</div>` : '';
  const prob = (d, s) => s.p ? `<div class="lap"><div class="lapt"><i style="flex:${s.p[0]}" class="la-l"></i>${s.p[1] ? `<i style="flex:${s.p[1]}" class="la-m"></i>` : ''}<i style="flex:${s.p[2]}" class="la-r"></i></div>
      <div class="lapk"><span><b>${s.p[0]}%</b> ${e(d.L.a)}</span>${s.p[1] ? `<span><b>${s.p[1]}%</b> Empate</span>` : '<span class="la-c">Hacia dónde se inclina</span>'}<span>${e(d.R.a)} <b>${s.p[2]}%</b></span></div></div>` : '';
  const grid = (d, s) => { const n = Math.max(9, s.inn[0].length), cell = (r, k) => Array.from({length:n}, (_, j) => `<td class="${j === s.inn[k].length - 1 && s.live && ((k === 0) === (s.s[0] === '▲')) ? 'la-now' : ''}">${r[j] == null ? (j < r.length ? '×' : '') : r[j]}</td>`).join('');
    const row = (t, k) => `<tr><th>${e(t.a)}</th>${cell(s.inn[k], k)}<td class="la-t${hotc(s, k)}">${s.sc[k]}</td><td class="la-t2">${s.h[k]}</td><td class="la-t2">${s.er[k]}</td></tr>`;
    return `<table class="labx"><tr><th></th>${Array.from({length:n}, (_, j) => `<td>${j + 1}</td>`).join('')}<td class="la-t">C</td><td class="la-t2">H</td><td class="la-t2">E</td></tr>${row(d.L, 0)}${row(d.R, 1)}</table>`; };
  const hdr = (d, s) => `<div class="lah"><span class="lahi">${d.ico ? d.ico() : f1ico}</span><span class="lahn">${e(d.lg)}</span>${stat(s)}</div>`;

  /* Motor: la vuelta con su avance, el podio en tres tarjetas y el renglón del piloto que sigues. */
  const lapbar = s => `<div class="lalp"><i style="width:${100 * s.lap[0] / s.lap[1]}%"></i></div>`;
  const pod = (d, s, mini) => `<div class="lapd${mini ? ' la-mini' : ''}">${s.top.map(([a, g], i) => `<div class="${s.hot === i ? 'la-hot' : ''}" style="--c:${d.drv[a][1]}"><small>P${i + 1}</small><b>${a}</b><span>${e(g)}</span></div>`).join('')}</div>`;
  const mine = (d, s) => `<div class="lame" style="--c:${d.drv[d.me][1]}"><span class="la-st">★</span><b>P${s.mine[0]}</b><span class="la-n">${e(d.drv[d.me][0])}</span>${s.mine[2] ? `<u>▲${s.mine[2]}</u>` : ''}<span class="la-g">${e(s.mine[1])}</span></div>`;

  function card(k) {
    const d = D[k], s = d[st.fase];
    /* El nombre corto si cabe en los dos equipos; si no, las siglas en ambos. En NBA el marcador llega a tres cifras y deja menos lugar. */
    const ab = k !== 'f1' && Math.max(d.L.n.length, d.R.n.length) > (k === 'bk' ? 7 : 10);
    if (k === 'f1') return `<div class="lac la-f1" style="--l:${d.drv[s.top[0][0]][1]};--r:${d.drv[d.me][1]}">${hdr(d, s)}${lapbar(s)}${pod(d, s)}${mine(d, s)}${evline(s)}</div>`;
    return `<div class="lac la-${k}" style="--l:${d.L.c};--r:${d.R.c}">${hdr(d, s)}
      <div class="lam">${team(d.L, 'l', s, ab)}${score(s)}${team(d.R, 'r', s, ab)}</div>
      ${k === 'bb' && s.inn ? grid(d, s) + evline(s) : st.fase === 'pre' ? prob(d, s) + evline(s) : sides(s) + evline(s) + strip(s)}</div>`;
  }
  /* La isla. Compacta: escudo y marcador a cada lado de la cámara. Expandida: lo mismo en grande a los lados de la cámara,
     el estado justo debajo de ella y abajo lo último y el dato del deporte. Mínima: solo el marcador (o tu piloto). */
  function island(k) {
    const d = D[k], s = d[st.fase], f1 = k === 'f1', m = st.isla, me = f1 ? d.drv[d.me] : null;
    const crest = t => `<span class="lag">${t.i()}</span>`, col = `--l:${f1 ? me[1] : d.L.c};--r:${f1 ? me[1] : d.R.c}`, cam = '<i class="lacam"></i>';
    if (m === 'minima') return `<div class="lai la-other"><span class="la-o">⏱</span><span class="la-o2">4:12</span></div>${cam}<div class="laim" style="${col}">${f1 ? `<b class="la-one">P${s.mine[0]}</b>` : s.sc ? `<b class="la-l">${s.sc[0]}</b><b class="la-r">${s.sc[1]}</b>` : crest(d.L)}</div>`;
    if (m === 'compacta') return `<button class="lai la-compact" data-la="isla:expandida" aria-label="Expandir la isla" style="${col}">${f1
      ? `<span class="la-a"><i class="lacb"></i><b>P${s.mine[0]}</b><em>${d.me}</em></span><span class="la-b"><b class="la-lap">${s.lap[0] ? s.lap[0] + '<em>/' + s.lap[1] + '</em>' : '12:34'}</b></span>`
      : s.sc ? `<span class="la-a">${crest(d.L)}<b class="${hotc(s, 0)}">${s.sc[0]}</b></span><span class="la-b"><b class="${hotc(s, 1)}">${s.sc[1]}</b>${crest(d.R)}</span>`
      : `<span class="la-a">${crest(d.L)}${crest(d.R)}</span><span class="la-b"><b>${e(s.when)}</b></span>`}</button>${cam}`;
    const side = (t, i) => { const c = `<span class="laxc">${crest(t)}<b>${e(t.a)}</b></span>`, n = s.sc ? `<b class="laxn${Math.max(...s.sc) > 99 ? ' la-3' : ''}${hotc(s, i)}${loc(s, i)}">${s.sc[i]}</b>` : `<small class="laxp">${e(t.sub)}</small>`;
      return `<div class="laxs la-${i ? 'r' : 'l'}">${i ? n + c : c + n}${s.red && s.red[i] ? '<u></u>' : ''}</div>`; };
    return `<button class="lai la-exp la-${k}" data-la="isla:compacta" aria-label="Contraer la isla" style="${col}">${f1
      ? `<div class="laxt"><div class="laxs la-l"><i class="lacb"></i><span class="laxf"><small>★ ${e(me[0])}</small><b>P${s.mine[0]}${s.mine[2] ? `<u>▲${s.mine[2]}</u>` : ''}</b></span></div><div class="laxm">${stat(s, 1)}</div><div class="laxs la-r"><span class="laxf"><small>${s.lap[0] ? 'Vuelta' : 'Vueltas'}</small><b>${s.lap[0] ? s.lap[0] + '<em>/' + s.lap[1] + '</em>' : s.lap[1]}</b></span></div></div>${lapbar(s)}${pod(d, s, 1)}${evline(s)}`
      : `<div class="laxt">${side(d.L, 0)}<div class="laxm">${stat(s, 1)}</div>${side(d.R, 1)}</div>${k === 'bb' && s.inn ? grid(d, s) + evline(s) : st.fase === 'pre' ? prob(d, s) + `<div class="laev">Hoy ${e(s.when)} · ${e(s.ev.split(' · ')[0])}</div>` : sides(s) + evline(s) + strip(s)}`}</button>${cam}`;
  }
  function paint() {
    const el = document.getElementById('la'); if (!el) return;
    document.querySelectorAll('[data-la]').forEach(b => { const [k, v] = b.dataset.la.split(':'); if (b.closest('.seg,.lactl')) b.setAttribute('aria-pressed', String(st[k] === v)); });
    el.hidden = !st.sport; if (!st.sport) { el.innerHTML = ''; return; }
    const now = new Date(), hh = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
    el.dataset.isla = st.isla;
    /* La maqueta se dibuja a 402 pt de ancho (un iPhone con isla) y se encoge entera para caber en el teléfono de la página. */
    const ph = document.getElementById('phone'); if (ph && ph.offsetWidth) { const z = Math.min(1, ph.offsetWidth / 402); el.style.cssText = `zoom:${z};width:402px;max-width:none;min-height:0;height:${Math.round(ph.offsetHeight / z)}px`; }
    el.innerHTML = `<div class="lawall"></div><div class="lasb"><b>${hh}</b><span class="lasbi"><svg viewBox="0 0 18 12"><rect x="0" y="8" width="3" height="4" rx=".8"/><rect x="5" y="5.500" width="3" height="6.500" rx=".8"/><rect x="10" y="3" width="3" height="9" rx=".8"/><rect x="15" y="0" width="3" height="12" rx=".8"/></svg><svg viewBox="0 0 27 13"><rect x=".6" y=".6" width="22.800" height="11.800" rx="3.600" fill="none" stroke="currentColor" opacity=".45"/><rect x="2.200" y="2.200" width="16" height="8.600" rx="2.200"/><rect x="24.600" y="4" width="2" height="5" rx="1" opacity=".5"/></svg></span></div>
      ${island(st.sport)}
      <div class="lalock"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 10V7.500a5 5 0 0 1 10 0V10h.500A1.500 1.500 0 0 1 19 11.500v8a1.500 1.500 0 0 1-1.500 1.500h-11A1.500 1.500 0 0 1 5 19.500v-8A1.500 1.500 0 0 1 6.500 10zm2 0h6V7.500a3 3 0 0 0-6 0z"/></svg></div>
      <div class="ladate">sábado, 5 de diciembre</div><div class="laclock">${hh}</div>
      <div class="lastack">${card(st.sport)}</div>
      <div class="lactl"><div>${SPORTS.slice(1).map(([v, l]) => `<button data-la="sport:${v}" aria-pressed="${st.sport === v}">${l}</button>`).join('')}<button data-la="sport:" class="la-x" aria-label="Cerrar la pantalla de bloqueo">✕</button></div>
        <div>${FASES.map(([v, l]) => `<button data-la="fase:${v}" aria-pressed="${st.fase === v}">${l}</button>`).join('')}</div>
        <div>${ISLAS.map(([v, l]) => `<button data-la="isla:${v}" aria-pressed="${st.isla === v}">Isla ${l.toLowerCase()}</button>`).join('')}</div></div>`;
  }
  function set(k, v) { st[k] = v; try { sessionStorage.setItem(KEY, JSON.stringify(st)); } catch (x) {} paint(); if (k === 'boton') { try { cur() && cur().k === 'nba' ? NB.render() : render(); } catch (x) {} } }
  function mount() {
    const intro = document.querySelector('.intro'), page = document.querySelector('.page'); if (!intro || !page || document.getElementById('la')) return;
    const seg = (k, l) => `<div class="seg" role="group" style="flex-wrap:wrap;margin-bottom:6px">${l.map(([v, t]) => `<button data-la="${k}:${v}" aria-pressed="false">${t}</button>`).join('')}</div>`;
    intro.insertAdjacentHTML('beforeend', `<div class="seg-label" style="margin-top:14px">Live Activities · pantalla de bloqueo e isla</div>${seg('sport', SPORTS)}<br>${seg('fase', FASES)}<br>${seg('isla', ISLAS.map(([v, t]) => [v, 'Isla ' + t.toLowerCase()]))}<div class="seg-label" style="margin-top:10px">Botón en el partido (fútbol)</div>${seg('boton', BOTONES)}`);
    page.insertAdjacentHTML('beforeend', '<div id="la" class="la" hidden aria-label="Pantalla de bloqueo con la Live Activity"></div>');
    document.addEventListener('click', ev => { const b = ev.target.closest('[data-la]'); if (!b) return; const i = b.dataset.la.indexOf(':'); set(b.dataset.la.slice(0, i), b.dataset.la.slice(i + 1)); });
    let t = 0; window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(paint, 120); });
    paint();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
  return {set, state:() => ({...st}), sports:SPORTS.slice(1).map(x => x[0]), fases:FASES.map(x => x[0]), islas:ISLAS.map(x => x[0])};
})();
