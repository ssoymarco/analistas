/* Sports Recap 2026 · lógica de las tarjetas.
   Lee los paquetes ya calculados (window.RECAP), combina los que eligió la persona y arma el carrete.
   Aquí no se consulta nada en internet: todo viene dentro de la página. */
(function () {
  'use strict';
  const R = window.RECAP;
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => [...(el || document).querySelectorAll(s)];
  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
  const e = (s) => String(s).replace(/[&<>"]/g, (c) => ESC[c]);
  const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const mes = (d) => Math.floor(d / 100) % 100 - 1;
  const fecha = (d) => `${d % 100} de ${MES[mes(d)]}`;
  const fechaC = (d) => `${d % 100} ${MES[mes(d)].slice(0, 3)}`;
  const pct = (t) => Math.round(100 * t.w / t.p);
  const pl = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
  const miles = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const baraja = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const DEPORTE = { fb: 'fútbol', bk: 'NBA', nfl: 'NFL', bb: 'béisbol', f1: 'Fórmula 1' };
  const BG = '<div class="bg"><i></i><i></i><i></i></div>';
  const a = (i) => `style="--i:${i}"`;

  /* ── color: los cromos necesitan un fondo oscuro para que se lea la letra blanca ── */
  function rgb(h) { h = h.replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&'); const n = parseInt(h, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function luz(h) { const [r, g, b] = rgb(h).map((v) => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * r + .7152 * g + .0722 * b; }
  function oscurece(h, tope) { let [r, g, b] = rgb(h), k = 0; while (luz('#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')) > tope && k++ < 30) { r *= .92; g *= .92; b *= .92; } return `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`; }
  function tintas(c) { let [p, s] = c; if (luz(p) > .3 && luz(s) < luz(p)) [p, s] = [s, p]; return [oscurece(p, .2), s]; }

  /* ── estado ── */
  const sel = new Set(R.def);
  let nombre = '', cartas = [], actual = -1, aciertos = 0, contestadas = 0;
  const feed = $('#feed'), hud = $('#hud'), pick = $('#pick'), hoja = $('#hoja'), riel = $('#riel');
  $$('.logo-marca').forEach((i) => { i.src = R.brand; });

  /* ═════════ selección ═════════ */
  const GRUPOS = [['Fútbol', 'fb'], ['NBA', 'bk'], ['NFL', 'nfl'], ['Béisbol', 'bb']];
  function pintaSeleccion() {
    let h = '';
    GRUPOS.forEach(([tit, sp]) => {
      const ts = R.teams.filter((t) => t.sp === sp); if (!ts.length) return;
      h += `<div class="grupo"><h3>${tit}</h3><div class="chips">` + ts.map((t) => `<button class="chip" data-id="${t.id}" aria-pressed="${sel.has(t.id)}"><img src="${t.logo}" alt="">${e(t.n)}</button>`).join('') + '</div></div>';
    });
    h += '<div class="grupo"><h3>Jugadores y pilotos</h3><div class="chips">' + R.players.map((p) => `<button class="chip foto" data-id="${p.id}" aria-pressed="${sel.has(p.id)}">${p.img ? `<img src="${p.img}" alt="">` : `<span class="mono" style="--c:${p.c[1]}">${e(p.a)}</span>`}${e(p.n)}<small>${DEPORTE[p.sp]}</small></button>`).join('') + '</div></div>';
    $('#grupos').innerHTML = h; cuenta();
  }
  function cuenta() {
    const nt = R.teams.filter((t) => sel.has(t.id)).length, np = R.players.filter((p) => sel.has(p.id)).length;
    const b = $('#ver'); b.disabled = nt < 1;
    $('#verTxt').textContent = nt < 1 ? 'Elige al menos un equipo' : `Ver mi 2026 · ${pl(nt, 'equipo', 'equipos')}${np ? ' y ' + pl(np, 'figura', 'figuras') : ''}`;
  }
  $('#grupos').addEventListener('click', (ev) => {
    const c = ev.target.closest('.chip'); if (!c) return;
    const id = c.dataset.id; sel.has(id) ? sel.delete(id) : sel.add(id);
    c.setAttribute('aria-pressed', sel.has(id)); cuenta();
  });
  $('#ver').addEventListener('click', () => {
    nombre = $('#nombre').value.trim().slice(0, 18);
    Sonido.arrancar(); $('#son').classList.toggle('off', !Sonido.activo);
    arma(); pick.classList.add('ida'); hud.classList.remove('fuera');
    setTimeout(() => { activa(0); Sonido.fx('sube'); }, 420);
  });

  /* ═════════ cuentas con lo elegido ═════════ */
  function calcula() {
    const ts = R.teams.filter((t) => sel.has(t.id)), ps = R.players.filter((p) => sel.has(p.id));
    const tot = { p: 0, w: 0, d: 0, l: 0, hrs: 0 }, dias = new Map(), meses = MES.map(() => ({ p: 0, w: 0, d: 0, l: 0 }));
    ts.forEach((t) => {
      tot.p += t.p; tot.w += t.w; tot.d += t.d; tot.l += t.l; tot.hrs += t.p * t.hrs;
      t.g.forEach((g) => {
        if (!dias.has(g[0])) dias.set(g[0], []);
        dias.get(g[0]).push({ t, g });
        const m = meses[mes(g[0])]; m.p++; g[1] > 0 ? m.w++ : g[1] < 0 ? m.l++ : m.d++;
      });
    });
    // mejor y peor día: el de más victorias (o derrotas) juntas
    const dd = [...dias].map(([d, js]) => ({ d, js, w: js.filter((j) => j.g[1] > 0).length, l: js.filter((j) => j.g[1] < 0).length, m: js.reduce((s, j) => s + (j.g[2] - j.g[3]) / ((j.g[2] + j.g[3]) || 1), 0) }));
    const mejor = dd.filter((x) => x.w).sort((x, y) => y.w - x.w || x.l - y.l || y.m - x.m)[0];
    const peor = dd.filter((x) => x.l && (!mejor || x.d !== mejor.d)).sort((x, y) => y.l - x.l || x.w - y.w || x.m - y.m)[0];
    // meses
    const conJuego = meses.map((m, i) => ({ ...m, i })).filter((m) => m.p >= Math.max(3, tot.p / 12 * .35));
    const orden = conJuego.slice().sort((x, y) => y.w / y.p - x.w / x.p || y.w - x.w);
    const mTop = orden[0], mLow = orden.length > 1 ? orden[orden.length - 1] : null;
    // sufrimiento
    const n = ts.length, prom = (f) => ts.reduce((s, t) => s + f(t), 0) / n;
    const nw = prom((t) => (t.l + .5 * t.d) / t.p), cl = prom((t) => t.close / t.p);
    const elim = ts.reduce((s, t) => s + (t.elim || 0), 0), seca = ts.filter((t) => t.dry).sort((x, y) => y.dry - x.dry)[0];
    const closeL = ts.reduce((s, t) => s + (t.closeL || 0), 0), tarde = ts.reduce((s, t) => s + (t.late ? t.late.a : 0), 0);
    const suf = Math.round(100 * Math.min(1, .42 * Math.min(1, nw / .55) + .25 * Math.min(1, cl / .45) + .18 * Math.min(1, elim / Math.max(2, n)) + .15 * Math.min(1, prom((t) => t.dry || 0) / 8)));
    const sufEt = suf >= 85 ? 'Cardiólogo de cabecera' : suf >= 70 ? 'Sufridor profesional' : suf >= 50 ? 'Montaña rusa' : suf >= 30 ? 'Año llevadero' : 'Año de paseo';
    // rivales
    const riv = (k, f) => ts.filter((t) => t[k]).map((t) => ({ t, r: t[k] })).sort((x, y) => f(y.r) - f(x.r) || (y.r.w + y.r.l + y.r.d) - (x.r.w + x.r.l + x.r.d))[0];
    const cli = riv('cli', (r) => r.w - r.l), bes = riv('bes', (r) => r.l - r.w);
    const orden2 = ts.slice().sort((x, y) => y.w / y.p - x.w / x.p);
    const deportes = [...new Set([...ts, ...ps].map((x) => x.sp))];
    const diasCon = dias.size;
    // tipo de aficionado
    const media = prom((t) => t.w / t.p), campeon = ts.find((t) => t.titles && t.titles.length) || ps.find((p) => p.pos === 1);
    let per;
    if (campeon) per = ['campeon', 'El Campeón', `Alguien de los tuyos levantó el trofeo este año (${campeon.n}). Presume, que no pasa siempre.`];
    else if (deportes.length >= 4) per = ['todologo', 'El Todólogo', `${deportes.map((d) => DEPORTE[d]).join(', ').replace(/, ([^,]*)$/, ' y $1').replace(/^./, (c) => c.toUpperCase())}. Tú no ves deportes: los coleccionas. Tu sillón ya tiene tu silueta.`];
    else if (suf >= 75) per = ['sufridor', 'El Sufridor Profesional', 'Tus equipos te deben terapia. Y aun así, el año que viene vas a volver.'];
    else if (media >= .62 && n >= 2) per = ['ganon', 'El Ganón', 'Tus equipos ganaron más de 6 de cada 10. Así cualquiera le va a todos.'];
    else if (media <= .4) per = ['fiel', 'El Fiel', 'Ganaron poco y ahí seguiste. Eso ya no es afición: es matrimonio.'];
    else if (ts.every((t) => t.lg === 'Selección')) per = ['mundialista', 'El Mundialista', 'Lo tuyo es la camiseta del país. Los clubes, que se arreglen solos.'];
    else if (n === 1) per = ['amor', 'De un Solo Amor', 'Un equipo, un corazón. Lo demás es ruido.'];
    else per = ['rusa', 'Montaña Rusa', 'Un día en la cima y al siguiente en el suelo. Aburrirte, nunca.'];
    return { ts, ps, tot, dias, meses, mejor, peor, mTop, mLow, suf, sufEt, elim, seca, closeL, tarde, cli, bes, orden2, deportes, diasCon, per, media };
  }

  /* ═════════ tarjetas ═════════ */
  const SITIOS = [[5, 12], [39, 9], [73, 13], [21, 23], [56, 24], [4, 34], [39, 36], [73, 34]];
  function tPortada(C) {
    const todos = [...C.ts, ...C.ps].slice(0, 8);
    const lluvia = todos.map((x, i) => {
      const s = `style="--x:${SITIOS[i][0]}%;--y:${SITIOS[i][1]}%;--r:${(i % 2 ? 1 : -1) * (5 + i * 2)}deg;--r0:${i % 2 ? 60 : -80}deg;--i:${i};--c:${x.c[1]}"`;
      if (x.k === 'p') return x.img ? `<img class="foto" src="${x.img}" alt="" ${s}>` : `<span class="mono" ${s}><b>${e(x.a)}</b></span>`;
      return `<img src="${x.logo}" alt="" ${s}>`;
    }).join('');
    const cinta = todos.map((x) => e(x.n)).join(' ★ ') + ' ★ ';
    const que = `${pl(C.ts.length, 'equipo', 'equipos')}${C.ps.length ? ', ' + pl(C.ps.length, 'figura', 'figuras') : ''} y <b>${miles(C.tot.p)} partidos</b>`;
    return {
      cls: 'portada', c: ['#2456c9', '#d99a00'],
      html: `<div class="anio num">2026</div><div class="lluvia">${lluvia}</div><div class="cinta"><div>${cinta.repeat(4)}</div></div>
        <div class="in"><div class="kick a" ${a(0)}>Analistas presenta</div>
        <div class="h1 a" ${a(1)}>${nombre ? 'El año de <span>' + e(nombre) + '</span>' : 'Tu año <span>deportivo</span>'}</div>
        <div class="p a" ${a(2)} style="--i:2;margin-top:.7em">${que}. Así te fue en 2026, con datos reales y sin anestesia.</div></div>`,
      cartel: () => ({ c: ['#2456c9', '#d99a00'], kick: 'Así me fue en 2026', title: nombre ? 'El año de ' + nombre : 'Mi año deportivo', logos: C.ts.slice(0, 5).map((t) => t.logo), rows: C.ts.slice(0, 7).map((t) => ({ img: t.logo, l: t.n, s: t.lg, r: `${t.w}-${t.d ? t.d + '-' : ''}${t.l}` })), foot: 'Victorias, empates y derrotas de 2026.' }),
    };
  }

  /* pregunta de adivinar: opciones con valor real; al tocar se revela */
  function tPregunta(q) {
    const max = Math.max(...q.ops.map((o) => o.v));
    const col = q.ops.some((o) => !o.img);
    const ops = q.ops.map((o, i) => `<button class="op pop" data-i="${i}" style="--i:${i + 2};--w:${Math.round(100 * o.v / max)}%"><i class="barra"></i>${o.img ? `<img src="${o.img}" alt="">` : ''}<span>${e(o.n)}</span><span class="v">${e(o.vt)}</span></button>`).join('');
    const carta = {
      cls: 'q', c: q.c || ['#6a35e8', '#e83d84'], q,
      html: `<canvas class="confeti"></canvas><div class="in"><div class="kick a" ${a(0)}>Adivina · pregunta ${q.num}</div><div class="h2 a" ${a(1)} style="--i:1;margin-top:.5em;font-size:2em">${e(q.t)}</div>
        <div class="ops${col ? ' col' : ''}">${ops}</div><div class="veredicto"><div class="tit"></div><div class="p" style="margin-top:.4em"></div></div><div class="sp"></div></div>`,
      monta(el) {
        el.querySelector('.ops').addEventListener('click', (ev) => {
          const b = ev.target.closest('.op'); if (!b || q.resp != null) return;
          q.resp = +b.dataset.i; const ok = q.resp === q.ok; contestadas++; if (ok) aciertos++;
          $$('.op', el).forEach((o, i) => { if (i === q.ok) o.classList.add('ok'); else if (i === q.resp) o.classList.add('mal'); });
          const tit = $('.veredicto .tit', el); tit.textContent = ok ? '¡Correcto!' : 'Incorrecto'; tit.className = 'tit ' + (ok ? 'ok' : 'mal');
          $('.veredicto .p', el).innerHTML = (ok ? q.bien : q.mal) + ' ' + q.dato;
          $('.in', el).classList.add('hecha');
          Sonido.fx(ok ? 'ok' : 'mal'); try { navigator.vibrate && navigator.vibrate(ok ? [25, 40, 25] : 140); } catch (x) { /* sin vibración */ }
          if (ok) confeti($('.confeti', el), carta.c);
        });
      },
      cartel: () => ({ c: carta.c, kick: q.resp == null ? '¿Tú qué dices?' : (q.resp === q.ok ? 'La atiné' : 'No la atiné'), title: q.t, big: null,
        rows: q.ops.map((o, i) => ({ img: o.img, l: o.n, r: q.resp == null ? '?' : o.vt, color: q.resp != null && i === q.ok ? '#1fe08f' : null })), foot: q.resp == null ? 'Responde y haz el tuyo en la app.' : q.pie }),
    };
    return carta;
  }
  function opcionesNum(real) {
    const paso = Math.max(1, Math.round(real * .14)), s = new Set([real]);
    baraja([-3, -2, -1, 1, 2, 3]).forEach((k) => { const v = real + k * paso; if (v > 0 && s.size < 4) s.add(v); });
    return [...s].sort((x, y) => x - y);
  }
  function preguntas(C) {
    const out = [];
    if (C.ts.length >= 2 && pct(C.orden2[0]) > pct(C.orden2[1])) {
      const top = C.orden2[0], cola = C.orden2[C.orden2.length - 1];
      const ops = baraja([top, ...baraja(C.orden2.slice(1)).slice(0, 3)]).map((t) => ({ n: t.n, img: t.logo, v: pct(t), vt: pct(t) + '%', id: t.id }));
      out.push({ t: '¿Cuál de tus equipos ganó más este año?', ops, ok: ops.findIndex((o) => o.id === top.id), bien: 'Lo conoces bien.', mal: 'Ni tú les tienes fe.',
        dato: `<b>${e(top.n)}</b>: ${top.w} victorias en ${top.p} partidos (${pct(top)}%). Al fondo, <b>${e(cola.n)}</b> con ${pct(cola)}%.`, pie: 'Porcentaje de partidos ganados en 2026.' });
    } else {
      const t = C.ts[0], nums = opcionesNum(t.w);
      out.push({ t: `¿Cuántos partidos ganó ${t.n} en 2026?`, c: t.c, ops: nums.map((v) => ({ n: pl(v, 'victoria', 'victorias'), v, vt: v === t.w ? '✓' : '' })), ok: nums.indexOf(t.w), bien: 'Te los sabes de memoria.', mal: 'Casi.',
        dato: `Fueron <b>${t.w} victorias</b> en ${t.p} partidos${t.d ? `, con ${pl(t.d, 'empate', 'empates')}` : ''}.`, pie: `${t.p} partidos en 2026.` });
    }
    const g = C.ts.find((t) => t.sc && t.sc.length >= 4 && t.sc[0].v > t.sc[1].v);
    const racha = C.ts.filter((t) => t.streak).sort((x, y) => y.streak.n - x.streak.n)[0];
    if (g) {
      const ops = baraja(g.sc.slice(0, 4)).map((s) => ({ n: s.n, v: s.v, vt: String(s.v) }));
      out.push({ t: `¿Quién fue el goleador de ${g.n} en 2026?`, c: g.c, ops, ok: ops.findIndex((o) => o.n === g.sc[0].n), bien: 'Ojo de analista.', mal: 'Ese también metió, pero no tantos.',
        dato: `<b>${e(g.sc[0].n)}</b> hizo ${g.sc[0].v} goles en el año. Le siguió ${e(g.sc[1].n)} con ${g.sc[1].v}.`, pie: 'Goles en partidos oficiales de 2026.' });
    } else if (racha && C.ts.length >= 2) {
      const t = racha, nums = opcionesNum(t.streak.n);
      out.push({ t: '¿De cuántas victorias seguidas fue la mejor racha de tus equipos?', c: t.c, ops: nums.map((v) => ({ n: `${v} seguidas`, v, vt: v === t.streak.n ? '✓' : '' })), ok: nums.indexOf(t.streak.n), bien: 'Te acuerdas de lo bueno.', mal: 'Casi.',
        dato: `<b>${e(t.n)}</b> ganó ${t.streak.n} al hilo, del ${fecha(t.streak.a)} al ${fecha(t.streak.b)}.`, pie: 'La racha más larga de 2026.' });
    }
    out.forEach((q, i) => { q.num = i + 1; });
    return out;
  }

  function tNumeros(C) {
    const T = C.tot, horas = Math.round(T.hrs), diasVida = (T.hrs / 24).toFixed(1).replace('.0', '');
    let cal = '';
    for (let m = 0; m < 12; m++) { const nd = new Date(2026, m + 1, 0).getDate(); for (let d = 1; d <= 31; d++) { const k = 20260000 + (m + 1) * 100 + d; cal += d > nd ? '<i style="visibility:hidden"></i>' : `<i${C.dias.has(k) ? ' data-l' : ''}${k > R.corte ? ' style="opacity:.35"' : ''}></i>`; } }
    return {
      cls: 'nums', c: ['#0e8f6a', '#1d4ed8'],
      html: `<div class="in"><div class="kick a" ${a(0)}>Tu año en números</div>
        <div class="num gran a" ${a(1)}><span data-n="${T.p}">0</span></div>
        <div class="h2 a" ${a(2)}>partidos de los tuyos en 2026</div>
        <div class="fila a" ${a(3)}><div class="gan"><b data-n="${T.w}">0</b>victorias</div>${T.d ? `<div><b data-n="${T.d}">0</b>empates</div>` : ''}<div class="per"><b data-n="${T.l}">0</b>derrotas</div><div><b data-n="${horas}">0</b>horas de juego</div></div>
        <div class="anual a" ${a(4)}>${cal}</div>
        <div class="p a" ${a(5)}>Hubo partido de los tuyos en <b>${C.diasCon} días</b> del año. Verlos todos te habría costado <b>${diasVida} días</b> enteros de tu vida.</div>
        <div class="sp"></div><div class="nota a" ${a(6)} style="--i:6;padding-right:9em">Cada cuadrito es un día, cada renglón un mes. Las horas usan la duración típica de un partido.</div></div>`,
      activa(el) { const ls = $$('.anual i[data-l]', el); ls.forEach((i, k) => { i._t = setTimeout(() => i.classList.add('luz'), 700 + k * (1500 / ls.length)); }); },
      apaga(el) { $$('.anual i[data-l]', el).forEach((i) => { clearTimeout(i._t); i.classList.remove('luz'); }); },
      cartel: () => ({ c: ['#0e8f6a', '#1d4ed8'], kick: 'Mi año en números', title: 'Partidos de los míos en 2026', big: { v: miles(T.p), tam: 380 }, logos: [],
        rows: [{ l: 'Victorias', r: String(T.w), color: '#1fe08f' }, ...(T.d ? [{ l: 'Empates', r: String(T.d) }] : []), { l: 'Derrotas', r: String(T.l), color: '#ff6b5e' }, { l: 'Días del año con partido', r: String(C.diasCon) }, { l: 'Horas de juego', s: 'con la duración típica de cada deporte', r: miles(horas) }] }),
    };
  }

  function etiqueta(t) {
    const p = t.w / t.p;
    if (t.titles && t.titles.length) return 'Campeón · ' + t.titles[0];
    if (t.elim >= 3) return `Eliminado ${t.elim} veces`;
    if (p >= .6) return 'Añazo';
    if (p < .4) return 'Puro amor a la camiseta';
    if (t.streak && t.streak.n >= 5) return `Racha de ${t.streak.n} victorias`;
    return 'Año de altibajos';
  }
  function datosEquipo(t) {
    const f = [];
    if (t.best) f.push(['Mejor día', `${t.best.gf}-${t.best.ga} a ${t.best.o} · ${fechaC(t.best.d)}`]);
    if (t.worst) f.push(['Peor día', `${t.worst.gf}-${t.worst.ga} con ${t.worst.o} · ${fechaC(t.worst.d)}`]);
    if (t.streak && t.streak.n >= 3) f.push(['Mejor racha', `${t.streak.n} victorias seguidas`]);
    if (t.sc && t.sc.length) f.push(['Goleador', `${t.sc[0].n} · ${t.sc[0].v} goles`]);
    else if (t.sp === 'fb') f.push(['Goles', `${t.gf} a favor · ${t.ga} en contra`]);
    else if (t.sp === 'bb') f.push(['Carreras', `${t.gf} anotadas · ${t.ga} recibidas`]);
    else f.push(['Promedio', `${(t.gf / t.p).toFixed(1)} puntos por partido`]);
    if (t.titles && t.titles.length) f.push(['Título', t.titles.join(' · ')]);
    else if (t.fin && t.fin.length === 1) f.push([t.fin[0].t, `Fuera en ${t.fin[0].r} · ${t.fin[0].o}${t.fin[0].x ? ' ' + t.fin[0].x : ''}`]);
    else if (t.fin && t.fin.length > 1) { const u = t.fin[t.fin.length - 1]; f.push(['Eliminaciones', `${t.fin.length} · la última, ${u.r} con ${u.o}`]); }
    if (t.now) f.push(['Hoy', t.now.split(' en la ')[0]]);
    return f.slice(0, 6);
  }
  function tEquipo(t, k, n) {
    const [k1, k2] = tintas(t.c), st = datosEquipo(t), tot = t.p;
    return {
      cls: 'eq', c: t.c,
      html: `<div class="in"><div class="kick a" ${a(0)}>Tu álbum · cromo ${k} de ${n}</div>
        <div class="cromo-wrap"><div class="cromo brillo" style="--c1:${k1};--c2:${k2}">
          <div class="cr-top"><div class="cr-ovr"><b><span data-n="${pct(t)}">0</span><sup>%</sup></b><span>de victorias</span></div><div class="cr-liga"><b>${e(t.lg)}</b><br>2026</div></div>
          <div class="cr-esc"><img src="${t.logo}" alt=""></div>
          <div class="cr-nom">${e(t.n)}</div>
          <div class="cr-tag">${e(etiqueta(t))}</div>
          <div class="marca-bar"><i class="g" style="--w:${100 * t.w / tot}%"></i><i class="e" style="--w:${100 * t.d / tot}%"></i><i class="p" style="--w:${100 * t.l / tot}%"></i></div>
          <div class="marca-txt"><span class="g">${pl(t.w, 'victoria', 'victorias')}</span>${t.d ? `<span>${pl(t.d, 'empate', 'empates')}</span>` : ''}<span class="p">${pl(t.l, 'derrota', 'derrotas')}</span></div>
          <div class="cr-st">${st.map(([l, v]) => `<div><span>${e(l)}</span><b>${e(v)}</b></div>`).join('')}</div>
          <div class="cr-pie">${e(t.per)}</div>
        </div></div></div>`,
      cartel: () => ({ c: t.c, kick: `${t.lg} · 2026`, title: t.n, logos: [t.logo], big: { v: pct(t) + '%', tam: 300, k: `de victorias: ${t.w} ganados${t.d ? ', ' + t.d + ' empatados' : ''} y ${t.l} perdidos` }, rows: st.map(([l, v]) => ({ l: v, s: l })), foot: t.per }),
    };
  }
  function tJugador(p) {
    const [k1, k2] = tintas(p.c);
    return {
      cls: 'eq', c: p.c,
      html: `<div class="in"><div class="kick a" ${a(0)}>Tu álbum · ${p.sp === 'f1' ? 'piloto' : 'jugador'}</div>
        <div class="cromo-wrap"><div class="cromo brillo" style="--c1:${k1};--c2:${k2}">
          <div class="cr-top"><div class="cr-ovr"><b>${e(p.num != null ? p.num : p.a)}</b><span>${e(p.team)}</span></div><div class="cr-liga"><b>${e(DEPORTE[p.sp])}</b><br>2026</div></div>
          <div class="cr-foto">${p.img ? `<img src="${p.img}" alt="">` : (p.logo ? `<img src="${p.logo}" alt="" style="object-fit:contain;width:70%;height:70%">` : `<b>${e(p.a)}</b>`)}</div>
          <div class="cr-nom">${e(p.n)}</div>
          ${p.tag ? `<div class="cr-tag">${e(p.tag)}</div>` : ''}
          <div class="cr-hero"><b>${e(p.hero.v)}</b><span>${e(p.hero.k)}</span></div>
          <div class="cr-st">${p.st.map(([l, v]) => `<div><span>${e(l)}</span><b>${e(v)}</b></div>`).join('')}</div>
          <div class="cr-pie">${e(p.per.split(': ')[0])}</div>
        </div></div></div>`,
      cartel: () => ({ c: p.c, kick: `${p.team} · ${DEPORTE[p.sp]}`, title: p.n, logos: p.img ? [p.img] : (p.logo ? [p.logo] : []), redondo: !!p.img, big: { v: p.hero.v, tam: 320, k: p.hero.k }, rows: p.st.map(([l, v]) => ({ l: v, s: l })), foot: p.per }),
    };
  }

  function tDias(C) {
    const fila = (j) => { const o = j.t.on[j.g[4]]; return `<div class="r"><img src="${j.t.logo}" alt="">${e(j.t.n)} <span>vs. ${e(o)}</span><b style="color:${j.g[1] > 0 ? 'var(--verde)' : j.g[1] < 0 ? '#ff8a80' : 'inherit'}">${j.g[2]}-${j.g[3]}</b></div>`; };
    const bloque = (x, cls, et) => x ? `<div class="dia ${cls} a" style="--i:${cls === 'bueno' ? 2 : 4}"><div class="et">${et}</div><div class="f">${fecha(x.d)}</div>${x.js.slice(0, 4).map(fila).join('')}${x.js.length > 4 ? `<div class="r mas">y ${pl(x.js.length - 4, 'partido', 'partidos')} más ese día</div>` : ''}</div>` : '';
    const M = C.mejor, P = C.peor;
    const filaC = (x, s) => x.js.slice(0, 4).map((j) => ({ img: j.t.logo, l: `${j.t.n} vs. ${j.t.on[j.g[4]]}`, s: `${s} · ${fecha(x.d)}`, r: `${j.g[2]}-${j.g[3]}`, color: j.g[1] > 0 ? '#1fe08f' : j.g[1] < 0 ? '#ff6b5e' : null }));
    return {
      cls: 'dias', c: ['#0f9d6a', '#c9342a'],
      html: `<div class="in"><div class="kick a" ${a(0)}>Tus días</div><div class="h2 a" ${a(1)} style="--i:1;margin-top:.4em">${M && M.w > 1 ? `El día que ganaron ${M.w} de los tuyos` : 'El día que todo salió'}${P ? '… y el que mejor ni recordar' : ''}</div>
        ${bloque(M, 'bueno', M && M.w > 1 ? `Tu mejor día · ${M.w} victorias` : 'Tu mejor día')}${bloque(P, 'malo', P && P.l > 1 ? `Tu peor día · ${P.l} derrotas` : 'Tu peor día')}<div class="sp"></div></div>`,
      cartel: () => ({ c: ['#0f9d6a', '#c9342a'], kick: 'Mis días de 2026', title: 'Mi mejor y mi peor día', rows: [...(M ? filaC(M, 'Mejor día') : []), ...(P ? filaC(P, 'Peor día') : [])] }),
    };
  }

  function tMeses(C) {
    const maxP = Math.max(...C.meses.map((m) => m.p)), T = C.mTop, L = C.mLow;
    const cols = C.meses.map((m, i) => {
      const h = m.p ? Math.max(6, Math.round(80 * m.p / maxP)) : 0, cls = T && T.i === i ? ' top' : L && L.i === i ? ' low' : '';
      return `<div class="mes${cls}" style="--h:${h}%;--i:${i}">${m.p ? `<em>${m.w}</em>` : ''}<div class="col" style="--g:${m.p ? Math.round(100 * m.w / m.p) : 0}%"><i></i></div><span>${MES[i].slice(0, 1)}</span></div>`;
    }).join('');
    const caja = (m, et, col) => m ? `<div><small style="color:${col}">${et}</small><b>${MES[m.i]}</b><span>${m.w} de ${m.p} ganados</span></div>` : '';
    return {
      cls: 'mm', c: ['#1f6feb', '#0f9d6a'],
      html: `<div class="in"><div class="kick a" ${a(0)}>Mes por mes</div><div class="h2 a" ${a(1)} style="--i:1;margin-top:.4em">${T ? `${MES[T.i][0].toUpperCase() + MES[T.i].slice(1)} fue tu mes` : 'Así se repartió tu año'}</div>
        <div class="meses a" ${a(2)}>${cols}</div>
        <div class="ley a" ${a(3)}><span><i style="background:var(--verde)"></i>ganados</span><span><i style="background:rgba(255,255,255,.3)"></i>partidos del mes</span><span>el número: victorias</span></div>
        <div class="duo a" ${a(4)}>${caja(T, 'Tu mejor mes', 'var(--amarillo)')}${caja(L, 'Tu peor mes', '#ff8a80')}</div><div class="sp"></div></div>`,
      cartel: () => ({ c: ['#1f6feb', '#0f9d6a'], kick: 'Mi año, mes por mes', title: T ? `${MES[T.i]} fue mi mes` : 'Mi año, mes por mes',
        rows: C.meses.map((m, i) => ({ m, i })).filter((x) => x.m.p).map((x) => ({ l: MES[x.i][0].toUpperCase() + MES[x.i].slice(1), r: `${x.m.w} de ${x.m.p}`, color: T && T.i === x.i ? '#ffd93b' : L && L.i === x.i ? '#ff6b5e' : null })).slice(0, 12), foot: 'Partidos ganados de cada mes.' }),
    };
  }

  function tSufrir(C) {
    const filas = [];
    if (C.closeL) filas.push([C.closeL, 'derrotas cerradas, de las que se deciden al final', 'Derrotas cerradas']);
    if (C.elim) filas.push([C.elim, C.elim === 1 ? 'eliminación en liguillas, copas y playoffs' : 'eliminaciones en liguillas, copas y playoffs', 'Eliminaciones']);
    if (C.seca) filas.push([C.seca.dry, `partidos seguidos sin ganar: la peor sequía (${e(C.seca.n)})`, `Partidos sin ganar (${C.seca.n})`]);
    if (C.tarde) filas.push([C.tarde, 'goles en contra después del minuto 85', 'Goles en contra después del 85′']);
    const frase = C.suf >= 85 ? 'Tu corazón merece un bono.' : C.suf >= 70 ? 'Sufrir también es de aficionados.' : C.suf >= 50 ? 'De todo un poco: sustos y alegrías.' : 'Año tranquilo. Disfrútalo, no dura.';
    return {
      cls: 'suf', c: ['#c2201a', '#5b0f3a'],
      html: `<svg class="latido" viewBox="0 0 400 80" preserveAspectRatio="none"><path pathLength="1" d="M0 40h70l10-6 10 6h20l8-30 12 60 10-44 6 14h60l10-6 10 6h20l8-30 12 60 10-44 6 14h108"/></svg>
        <div class="in"><div class="kick a" ${a(0)}>Índice de sufrimiento</div><div class="h2 a" ${a(1)} style="--i:1;margin-top:.4em">¿Cuánto te hicieron sufrir?</div>
        <div class="medidor a" style="--i:2;--v:${C.suf}"><svg viewBox="0 0 320 178"><path class="arco" d="M30 160A130 130 0 0 1 290 160"/><path class="lleno" pathLength="100" d="M30 160A130 130 0 0 1 290 160"/><g class="aguja"><path d="M160 160L160 56" stroke="#f6f4ee" stroke-width="7" stroke-linecap="round"/><circle cx="160" cy="160" r="13" fill="#f6f4ee"/></g></svg>
          <div class="val"><b class="num" data-n="${C.suf}">0</b><span class="p">de 100</span></div></div>
        <div class="suf-et a" ${a(3)}>${e(C.sufEt)}</div>
        <div class="lista a" ${a(4)}>${filas.map(([n, t]) => `<div><b>${n}</b><span>${t}</span></div>`).join('')}</div>
        <div class="sp"></div><div class="nota a" ${a(5)} style="--i:5;padding-right:9em">${frase} El índice mezcla derrotas, partidos cerrados, eliminaciones y sequías.</div></div>`,
      cartel: () => ({ c: ['#c2201a', '#5b0f3a'], kick: 'Mi índice de sufrimiento 2026', title: C.sufEt, big: { v: String(C.suf), tam: 420, k: 'de 100. ' + frase }, rows: filas.map(([n, , t]) => ({ l: t, r: String(n) })), foot: 'Mezcla derrotas, partidos cerrados, eliminaciones y sequías de mis equipos.' }),
    };
  }

  function tRivales(C) {
    const b = C.bes, c = C.cli, j = (r) => r.w + r.d + r.l, marca = (r) => `${r.w}-${r.d ? r.d + '-' : ''}${r.l}`;
    return {
      cls: 'riv', c: ['#3a4254', '#a3241c'],
      html: `<div class="in"><div class="kick a" ${a(0)}>Rivales</div><div class="h2 a" ${a(1)} style="--i:1;margin-top:.4em">Al que no quieres ver ni en pintura${c ? '… y al que le traes ganas siempre' : ''}</div>
        ${b ? `<div class="vs bes a" ${a(2)}><div class="et">Tu bestia negra</div><div class="balance">${marca(b.r)}</div><div class="n">${e(b.r.o)}</div><div class="d"><b>${e(b.t.n)}</b>: ${pl(b.r.l, 'derrota', 'derrotas')} en ${pl(j(b.r), 'partido', 'partidos')} contra ellos este año. Si lo ves en el calendario, mejor ni prendas la tele.</div></div>` : ''}
        ${c ? `<div class="vs cli a" ${a(3)}><div class="et">Tu cliente favorito</div><div class="balance">${marca(c.r)}</div><div class="n">${e(c.r.o)}</div><div class="d"><b>${e(c.t.n)}</b>: ${pl(c.r.w, 'victoria', 'victorias')} en ${pl(j(c.r), 'partido', 'partidos')}. Pasa a pagar cada vez que se ven.</div></div>` : ''}<div class="sp"></div></div>`,
      cartel: () => ({ c: ['#3a4254', '#a3241c'], kick: 'Mis rivales de 2026', title: b ? 'Mi bestia negra: ' + b.r.o : 'Mi cliente: ' + c.r.o, rows: [...(b ? [{ l: b.r.o, s: `Bestia negra de ${b.t.n} · ${pl(b.r.l, 'derrota', 'derrotas')} en ${j(b.r)}`, r: marca(b.r), color: '#ff6b5e' }] : []), ...(c ? [{ l: c.r.o, s: `Cliente de ${c.t.n} · ${pl(c.r.w, 'victoria', 'victorias')} en ${j(c.r)}`, r: marca(c.r), color: '#1fe08f' }] : [])], foot: 'Balance de 2026: victorias y derrotas.' }),
    };
  }

  /* emblemas dibujados aquí mismo (dibujos propios) */
  const ICONO = {
    campeon: '<path d="M74 66h52v24a26 26 0 0 1-52 0z"/><path d="M74 74H60a14 14 0 0 0 16 22M126 74h14a14 14 0 0 1-16 22M100 116v18M82 138h36"/>',
    todologo: '<circle cx="80" cy="80" r="15"/><ellipse cx="121" cy="80" rx="17" ry="11" transform="rotate(-35 121 80)"/><path d="M80 104l16 16-16 16-16-16z"/><circle cx="121" cy="120" r="15"/><circle cx="121" cy="120" r="4"/>',
    sufridor: '<path d="M100 136C56 106 62 68 84 68c10 0 16 8 16 14 0-6 6-14 16-14 22 0 28 38-16 54z"/><path d="M58 102h22l7-13 11 26 8-19 6 6h30" stroke="#ff4b3e"/>',
    ganon: '<path d="M66 126l-6-46 24 20 16-32 16 32 24-20-6 46z"/><path d="M68 140h64"/>',
    fiel: '<path d="M100 60l36 12v28c0 22-16 34-36 42-20-8-36-20-36-42V72z"/><path d="M100 118c-16-11-14-26-6-26 4 0 6 3 6 6 0-3 2-6 6-6 8 0 10 15-6 26z"/>',
    mundialista: '<circle cx="100" cy="100" r="38"/><ellipse cx="100" cy="100" rx="16" ry="38"/><path d="M62 100h76M68 80h64M68 120h64"/>',
    amor: '<path d="M100 140C50 106 56 62 82 62c11 0 18 9 18 16 0-7 7-16 18-16 26 0 32 44-18 78z" fill="#111"/>',
    rusa: '<path d="M54 124c8-56 26-56 36-8s26 44 34-6 12-36 22-40"/><circle cx="54" cy="124" r="5" fill="#111"/><circle cx="146" cy="70" r="5" fill="#111"/>',
  };
  function emblema(k) {
    return `<svg viewBox="0 0 200 200"><defs><path id="aro" d="M100 100m-84 0a84 84 0 1 1 168 0a84 84 0 1 1-168 0"/></defs>
      <g class="gira"><text font-family="Barlow Condensed, sans-serif" font-weight="800" font-size="13.5" fill="#f6f4ee"><textPath href="#aro" textLength="520" lengthAdjust="spacing">SPORTS RECAP 2026 ★ ANALISTAS ★ SPORTS RECAP 2026 ★ ANALISTAS ★</textPath></text></g>
      <circle cx="100" cy="100" r="66" fill="#ffd93b"/><circle cx="100" cy="100" r="66" fill="none" stroke="rgba(0,0,0,.18)" stroke-width="2" stroke-dasharray="3 5"/>
      <g fill="none" stroke="#111" stroke-width="7" stroke-linecap="round" stroke-linejoin="round">${ICONO[k]}</g></svg>`;
  }
  function razones(C) {
    const r = [pl(C.deportes.length, 'deporte', 'deportes'), `${miles(C.tot.p)} partidos`, `${Math.round(100 * C.media)}% de victorias`, `sufrimiento ${C.suf}/100`];
    if (C.elim) r.push(pl(C.elim, 'eliminación', 'eliminaciones'));
    return r;
  }
  function tPersona(C) {
    const [k, nom, txt] = C.per; let i = 0;
    const letras = nom.split(' ').map((p) => `<span style="white-space:nowrap">${[...p].map((l) => `<span style="--i:${i++}">${e(l)}</span>`).join('')}</span>`).join(' ');
    return {
      cls: 'pers', c: ['#d99a00', '#6a35e8'],
      html: `<div class="in"><div class="kick a" ${a(0)} style="--i:0;text-align:center">Tu tipo de aficionado en 2026</div>
        <div class="emb pop" ${a(1)}>${emblema(k)}</div><div class="nombre${nom.split(' ').some((p) => p.length > 9) ? ' larga' : ''}">${letras}</div>
        <div class="p a" ${a(9)}>${e(txt)}</div><div class="por a" ${a(11)}>${razones(C).map((x) => `<span>${e(x)}</span>`).join('')}</div><div class="sp"></div></div>`,
      cartel: () => ({ c: ['#d99a00', '#6a35e8'], kick: 'Mi tipo de aficionado en 2026', title: nom, logos: C.ts.slice(0, 5).map((t) => t.logo), rows: razones(C).map((x) => { const m = x.match(/^([\d,.%/]+)\s(.*)$/) || x.match(/^(.*)\s([\d/]+)$/); return m ? (/^\d/.test(m[1]) ? { l: m[2][0].toUpperCase() + m[2].slice(1), r: m[1] } : { l: m[1][0].toUpperCase() + m[1].slice(1), r: m[2] }) : { l: x }; }), foot: txt }),
    };
  }
  function tFinal(C) {
    const desc = () => {
      const top = C.orden2[0], rows = [{ l: 'Partidos de los míos', r: miles(C.tot.p) }, { l: 'Victorias', r: String(C.tot.w), color: '#1fe08f' }, { img: top.logo, l: top.n, s: 'mi mejor equipo', r: pct(top) + '%' }, { l: 'Índice de sufrimiento', s: C.sufEt, r: `${C.suf}/100`, color: '#ff6b5e' }];
      if (C.bes) rows.push({ l: C.bes.r.o, s: `mi bestia negra (${C.bes.t.n})`, r: `${C.bes.r.w}-${C.bes.r.l}` });
      if (contestadas) rows.push({ l: 'Preguntas atinadas', r: `${aciertos} de ${contestadas}` });
      return { c: ['#2456c9', '#d99a00'], kick: 'Mi 2026 deportivo', title: C.per[1], logos: [...C.ts.map((t) => t.logo)].slice(0, 5), rows };
    };
    return {
      cls: 'final', c: ['#2456c9', '#d99a00'], sinBoton: true,
      html: `<div class="in"><div class="kick a" ${a(0)}>Tu resumen completo</div><div class="h2 a" ${a(1)} style="--i:1;margin-top:.3em">Ahora sí: preséntalo en sociedad</div>
        <div class="poster a" ${a(2)}><canvas width="1080" height="1920"></canvas></div>
        <div class="btns a" ${a(3)}><button class="cta" data-ac="comp"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>Compartir mi resumen</button>
          <a class="cta sec" href="https://get.analistasapp.com" target="_blank" rel="noopener">Baja Analistas gratis</a></div>
        <button class="otra a" ${a(4)} data-ac="otra">Elegir otros equipos</button></div>`,
      activa(el) { Cartel.dibuja({ ...desc(), name: nombre }, $('canvas', el)); },
      monta(el) {
        el.addEventListener('click', (ev) => {
          const b = ev.target.closest('[data-ac]'); if (!b) return;
          if (b.dataset.ac === 'comp') comparte(desc());
          else { pintaSeleccion(); pick.classList.remove('ida'); hud.classList.add('fuera'); }
        });
      },
      cartel: desc,
    };
  }

  /* ═════════ armar el carrete ═════════ */
  function arma() {
    const C = calcula(), qs = preguntas(C); aciertos = 0; contestadas = 0;
    cartas = [tPortada(C), tPregunta(qs[0]), tNumeros(C)];
    C.ts.forEach((t, i) => cartas.push(tEquipo(t, i + 1, C.ts.length)));
    if (C.mejor) cartas.push(tDias(C));
    cartas.push(tMeses(C), tSufrir(C));
    if (qs[1]) cartas.push(tPregunta(qs[1]));
    C.ps.forEach((p) => cartas.push(tJugador(p)));
    if (C.bes || C.cli) cartas.push(tRivales(C));
    cartas.push(tPersona(C), tFinal(C));
    feed.innerHTML = cartas.map((c, i) => `<section class="card ${c.cls}" data-i="${i}" style="--c1:${c.c[0]};--c2:${c.c[1]}">${BG}${c.html}</section>`).join('');
    riel.innerHTML = cartas.map(() => '<i></i>').join('');
    $$('.card', feed).forEach((el, i) => { cartas[i].el = el; if (cartas[i].monta) cartas[i].monta(el); ojo.observe(el); });
    actual = -1; feed.scrollTop = 0;
  }

  const ojo = new IntersectionObserver((es) => { es.forEach((x) => { if (x.isIntersecting && x.intersectionRatio >= .6 && !pick.matches(':not(.ida)')) activa(+x.target.dataset.i); }); }, { root: feed, threshold: [.6] });
  function activa(i) {
    if (i === actual || !cartas[i]) return;
    const antes = cartas[actual]; if (antes) { antes.el.classList.remove('on'); if (antes.apaga) antes.apaga(antes.el); }
    if (actual >= 0) Sonido.fx('paso');
    actual = i; const c = cartas[i]; c.el.classList.add('on');
    $$('[data-n]', c.el).forEach(sube);
    if (c.activa) c.activa(c.el);
    $$('i', riel).forEach((r, k) => { r.className = k === i ? 'x' : k < i ? 'v' : ''; });
    $('#desliza').style.display = i === 0 ? '' : 'none';
    $('#share').style.display = c.sinBoton ? 'none' : '';
  }
  function sube(el) {
    const fin = +el.dataset.n, t0 = performance.now() + 260, dur = 1300; cancelAnimationFrame(el._r); el.textContent = '0';
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = miles(fin); return; }
    const paso = (t) => { const k = Math.min(1, Math.max(0, (t - t0) / dur)), v = 1 - Math.pow(1 - k, 4); el.textContent = miles(fin * v); if (k < 1) el._r = requestAnimationFrame(paso); };
    el._r = requestAnimationFrame(paso);
  }

  /* confeti al acertar */
  function confeti(cv, cols) {
    const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); cv.width = r.width * d; cv.height = r.height * d;
    const x = cv.getContext('2d'), col = ['#ffd93b', '#1fe08f', '#f6f4ee', cols[0], cols[1]];
    const ps = Array.from({ length: 110 }, (_, i) => ({ x: cv.width * (.5 + (Math.random() - .5) * .3), y: cv.height * .55, vx: (Math.random() - .5) * 26 * d, vy: -(8 + Math.random() * 22) * d, s: (5 + Math.random() * 7) * d, r: Math.random() * 6, vr: (Math.random() - .5) * .5, c: col[i % col.length] }));
    const t0 = performance.now();
    (function cuadro(t) {
      const k = (t - t0) / 2400; x.clearRect(0, 0, cv.width, cv.height); if (k >= 1) return;
      ps.forEach((p) => { p.vy += .75 * d; p.vx *= .985; p.x += p.vx; p.y += p.vy; p.r += p.vr; x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.globalAlpha = Math.min(1, 2.2 - 2.2 * k); x.fillStyle = p.c; x.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); x.restore(); });
      requestAnimationFrame(cuadro);
    })(t0);
  }

  /* cromos: se inclinan y brillan al pasar el dedo */
  feed.addEventListener('pointermove', (ev) => {
    const w = ev.target.closest('.cromo-wrap'); if (!w) return;
    const c = w.firstElementChild, r = c.getBoundingClientRect(), px = (ev.clientX - r.left) / r.width - .5, py = (ev.clientY - r.top) / r.height - .5;
    c.classList.add('vivo'); c.classList.remove('brillo');
    c.style.setProperty('--ry', (px * 16).toFixed(1) + 'deg'); c.style.setProperty('--rx', (-py * 12).toFixed(1) + 'deg');
    c.style.setProperty('--mx', (px * 110).toFixed(0)); c.style.setProperty('--my', (py * 60).toFixed(0));
  });
  const suelta = (ev) => { const w = ev.target.closest && ev.target.closest('.cromo-wrap'); if (!w) return; const c = w.firstElementChild; ['--rx', '--ry'].forEach((p) => c.style.removeProperty(p)); };
  feed.addEventListener('pointerleave', suelta, true); feed.addEventListener('pointercancel', suelta, true); feed.addEventListener('pointerup', suelta, true);

  /* teclado (para revisarlo en computadora) */
  addEventListener('keydown', (ev) => {
    if (!pick.classList.contains('ida') || ev.target.tagName === 'INPUT') return;
    const d = ['ArrowDown', 'PageDown', ' '].includes(ev.key) ? 1 : ['ArrowUp', 'PageUp'].includes(ev.key) ? -1 : 0;
    if (d) { ev.preventDefault(); feed.scrollBy({ top: d * feed.clientHeight, behavior: 'smooth' }); }
  });

  /* ═════════ sonido y compartir ═════════ */
  $('#son').addEventListener('click', () => { $('#son').classList.toggle('off', !Sonido.alternar()); });
  let archivo = null, url = null;
  async function comparte(desc) {
    const cv = await Cartel.dibuja({ ...desc, name: nombre });
    const blob = await new Promise((ok) => cv.toBlob(ok, 'image/png'));
    if (url) URL.revokeObjectURL(url);
    url = URL.createObjectURL(blob); archivo = new File([blob], 'sports-recap-2026.png', { type: 'image/png' });
    $('#hojaImg').src = url;
    let puede = false; try { puede = !!(navigator.canShare && navigator.canShare({ files: [archivo] })); } catch (x) { /* no se puede */ }
    $('#hojaEnviar').style.display = puede ? '' : 'none';
    $('#hojaTxt').textContent = 'Mantén el dedo sobre la imagen para guardarla o enviarla.';
    hoja.classList.add('ab'); Sonido.fx('sube');
  }
  $('#share').addEventListener('click', () => { const c = cartas[actual]; if (c && c.cartel) comparte(c.cartel()); });
  $('#hojaCerrar').addEventListener('click', () => hoja.classList.remove('ab'));
  hoja.addEventListener('click', (ev) => { if (ev.target === hoja) hoja.classList.remove('ab'); });
  $('#hojaEnviar').addEventListener('click', async () => {
    try { await navigator.share({ files: [archivo], text: 'Mi Sports Recap 2026 de Analistas. Haz el tuyo: https://get.analistasapp.com' }); }
    catch (x) { if (x && x.name !== 'AbortError') $('#hojaTxt').textContent = 'Aquí no se puede enviar directo: mantén el dedo sobre la imagen para guardarla.'; }
  });

  pintaSeleccion();
  window.__recap = { cartas: () => cartas, activa, calcula };
})();
