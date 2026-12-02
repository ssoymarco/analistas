/* Pantallas comunes de la app, rediseñadas para la versión 2 (docs/REDISENO_V2.md, paso 5): Noticias (lista y nota),
   Perfil, Racha, Hazte Titular y la búsqueda global. Van dentro del cascarón común: usan sus piezas (encabezado, filas,
   interruptores, hojas, barra inferior) y lo que ya existe (seguir, notificaciones, catálogo de lo que se puede seguir).
   Qué hace hoy cada pantalla en la app: docs/APP_COMUN_INVENTARIO.md.
   El estado de la cuenta (invitado, con cuenta, Titular) se elige en la barra «Rediseño v2» de la página. */
const AP = (function () {
  let D = null;
  const A = () => S.ap || (S.ap = {f:'all', q:null, sv:new Set(['e10']), rx:{}, per:'7', h24:true, lang:'es', rem:true, plan:'y', gq:'', gsp:'all', rec:['Real Madrid', 'Lakers', 'Liga MX']});
  const acct = () => (window.V2 && V2.state.cuenta) || 'cta', pro = () => acct() === 'pro', guest = () => acct() === 'inv';
  const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const ic = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
  const IC = {news:'<path d="M5 4h11a2 2 0 0 1 2 2v13a1 1 0 0 0 2 0V9"/><path d="M5 4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h14"/><path d="M7 8h7M7 12h7M7 16h4"/>',
    mark:'<path d="M7 4h10a1 1 0 0 1 1 1v15l-6-4-6 4V5a1 1 0 0 1 1-1z"/>', lupa:'<circle cx="11" cy="11" r="7"/><path d="m20 20-3.500-3.500"/>', clock:'<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500V12l3 2"/>',
    crown:'<path d="M4 18h16M5 15 3.500 7l5 3.500L12 5l3.500 5.500 5-3.500L19 15z"/>', user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.600-7 8-7s8 3 8 7"/>', check:'<path d="m5 12 5 5 9-10"/>', play:'<path d="M8 5.500v13l11-6.500z" fill="currentColor"/>'};
  const load = d => { D = d; };
  const ready = () => !!D;
  const byId = id => D.N.find(n => n.id === id);
  const feed = () => D.N.filter(n => Date.parse(n.t) <= nowMs());          // nada del futuro: la lista cambia con el momento del prototipo
  const lp = t => { const d = new Date(Date.parse(t) - 6 * 3600e3); return {y:d.getUTCFullYear(), m:d.getUTCMonth(), d:d.getUTCDate(), h:d.getUTCHours(), mi:d.getUTCMinutes(), k:Math.floor((Date.parse(t) - 6 * 3600e3) / 864e5)}; };
  const hora = p => A().h24 ? `${String(p.h).padStart(2, '0')}:${String(p.mi).padStart(2, '0')}` : `${p.h % 12 || 12}:${String(p.mi).padStart(2, '0')} ${p.h < 12 ? 'a. m.' : 'p. m.'}`;
  /* Hace cuánto: minutos y horas el mismo día, «ayer», días hasta una semana y después la fecha (nunca «hace 24 semanas»). */
  const ago = t => { const ms = nowMs() - Date.parse(t), min = Math.floor(ms / 6e4), p = lp(t), n = lp(new Date(nowMs()).toISOString()), dd = n.k - p.k;
    return min < 1 ? 'ahora' : min < 60 ? `hace ${min} min` : dd === 0 ? `hace ${Math.floor(min / 60)} h` : dd === 1 ? 'ayer' : dd < 7 ? `hace ${dd} días` : `${p.d} ${MESES[p.m]}${p.y !== n.y ? ' ' + p.y : ''}`; };
  const fresh = n => nowMs() - Date.parse(n.t) < 90 * 6e4;
  const mins = n => Math.max(1, Math.round((n.su + ' ' + n.body.filter(b => b[0] !== 'img' && b[0] !== 'vid').map(b => b[1]).join(' ')).split(/\s+/).length / 200));
  const mine = n => (n.tm || []).some(k => S.fo.has(k)) || (n.lgk && S.fo.has(n.lgk));
  const SPL = {fb:['⚽', 'Fútbol'], nfl:['🏈', 'NFL'], f1:['🏎️', 'Motor'], bk:['🏀', 'Básquetbol'], bb:['⚾', 'Béisbol']};

  /* Portada: la foto de la nota o, si llega sin foto, una dibujada con los colores y escudos de los equipos. */
  const badge = t => t.i ? `<img src="${t.i}" alt="" class="${t.nd ? 'nd' : ''}">` : `<span class="bbi" style="--tc:${t.c}">${esc(t.a)}</span>`;
  const cover = (n, cls = '') => n.img ? `<span class="apc ${cls}"><img src="img/${n.img}" alt="" loading="lazy"></span>`
    : `<span class="apc dr ${cls} ${n.cv.length < 2 ? 'one' : ''}" style="--c1:${n.cv[0].c};--c2:${(n.cv[1] || n.cv[0]).c}" aria-hidden="true"><i></i>${n.cv.slice(0, 2).map(badge).join('')}</span>`;
  const kick = n => `<span class="apk">${esc(n.lg)}${n.tipo ? `<i>${n.tipo}</i>` : ''}${fresh(n) ? '<em>Nuevo</em>' : ''}</span>`;
  const meta = n => `<span class="apm">${ago(n.t)} · ${mins(n)} min de lectura</span>`;
  const row = n => `<button class="apr" data-go="apn:${n.id}"><span class="tx">${kick(n)}<b>${esc(n.ti)}</b>${meta(n)}</span>${cover(n, 'th')}</button>`;
  const hero = n => `<button class="aph" data-go="apn:${n.id}">${cover(n)}<span class="tx">${kick(n)}<b>${esc(n.ti)}</b><span class="su">${esc(n.su)}</span>${meta(n)}</span></button>`;
  const ad = () => pro() ? '' : `<div class="apad" role="note"><span>Publicidad</span>Con Titular, sin anuncios</div>`;
  const briefs = () => { const b = FB.ready() ? FB.briefs(6) : []; if (b.length < 2) return '';
    return `<div class="aps"><b>Resultados en una línea</b><span>Automático</span></div><div class="apbs">${b.map(x => `<button class="apb" data-go="fbg:${x.id}"><span class="lg">${esc(x.lg)} · Final${x.pen ? ' · ' + x.pen : ''}</span>
      <span class="t ${x.h.w ? 'w' : ''}">${x.h.l}<span>${esc(x.h.n)}</span><b>${x.h.s}</b></span><span class="t ${x.a.w ? 'w' : ''}">${x.a.l}<span>${esc(x.a.n)}</span><b>${x.a.s}</b></span><span class="st">${x.tx}</span></button>`).join('')}</div>`; };

  /* ── Noticias: la pestaña ── */
  function listBody() {
    const a = A(), all = feed(), q = a.q != null ? norm(a.q.trim()) : '';
    if (a.q != null && q) { const r = all.filter(n => norm(n.ti + ' ' + n.lg + ' ' + n.su + ' ' + (n.tags || []).join(' ')).includes(q));
      return r.length ? `<div class="aps"><b>${r.length} ${r.length === 1 ? 'nota' : 'notas'}</b></div><div class="sec apl">${r.map(row).join('')}</div>` : `<div class="empty fe"><div class="big">🔍</div><b>Sin resultados</b>No hay notas con «${esc(a.q.trim())}».</div>`; }
    if (a.f === 'saved') { const r = all.filter(n => a.sv.has(n.id));
      return r.length ? `<div class="aps"><b>Guardadas</b><span>${r.length} ${r.length === 1 ? 'nota' : 'notas'}</span></div><div class="sec apl">${r.map(row).join('')}</div>` : `<div class="empty fe"><div class="big">🔖</div><b>Nada guardado todavía</b>Toca el marcador en una nota para leerla después.</div>`; }
    const list = a.f === 'all' ? all : a.f === 'me' ? all.filter(mine) : all.filter(n => n.sp === a.f);
    if (!list.length) return a.f === 'me' ? `<div class="empty fe"><div class="big">📰</div><b>Aún no hay notas de lo que sigues</b>Sigue a tus equipos y ligas para armar esta lista.<br><button class="cta ghost" data-ap="f:all" style="margin-top:14px">Ver todas las noticias</button></div>`
      : `<div class="empty fe"><div class="big">📰</div><b>Sin noticias por ahora</b>Desliza hacia abajo para actualizar.</div>`;
    const [h, ...rest] = list;
    return `${hero(h)}${ad()}${a.f === 'all' || a.f === 'fb' ? briefs() : ''}${rest.length ? `<div class="aps"><b>${a.f === 'me' ? 'De lo que sigues' : 'Lo último'}</b></div><div class="sec apl">${rest.map(row).join('')}</div>` : ''}
      <div class="apend">Estás al día${rest.length ? '' : ' con esta sección'}</div>`;
  }
  function news() {
    const a = A(), all = feed(), sps = Object.keys(SPL).filter(k => all.some(n => n.sp === k)), nMe = all.filter(mine).length;
    const chip = (k, l, c) => `<button class="sch" data-ap="f:${k}" aria-pressed="${a.f === k}">${l}${c ? `<span>${c}</span>` : ''}</button>`;
    return `<div class="view"><div class="hdr"><div class="hdr-b"><span class="chip-ic apic">${ic(IC.news)}</span><span class="hdr-t">Noticias</span></div>
        <div class="hdr-r"><button class="rbtn ${a.f === 'saved' ? 'on' : ''}" data-ap="f:${a.f === 'saved' ? 'all' : 'saved'}" aria-pressed="${a.f === 'saved'}" aria-label="Notas guardadas">${ic(IC.mark)}</button><button class="rbtn" data-ap="q" aria-label="Buscar noticias">${ic(IC.lupa)}</button></div></div>
      ${a.q != null ? `<div class="sqw apq"><label class="sq">${ic(IC.lupa)}<input id="apq" type="search" placeholder="Buscar noticias" value="${esc(a.q)}" autocomplete="off"></label><button class="apx" data-ap="qx">Cancelar</button></div>`
        : `<div class="schs apf">${chip('all', 'Todo')}${chip('me', 'Para ti', nMe)}${sps.map(k => chip(k, `${SPL[k][0]} ${SPL[k][1]}`)).join('')}</div>`}
      <div class="scroll"><div class="list apn" id="apb">${listBody()}</div></div>${bottomTabs()}</div>`;
  }

  /* ── La nota ── */
  const REACT = ['🔥', '❤️', '😮', '👏', '😂', '😤'];
  function note(c) {
    const n = byId(c.id), a = A(), p = lp(n.t), saved = a.sv.has(n.id), mine2 = a.rx[n.id];
    const blk = b => b[0] === 'h' ? `<h3>${esc(b[1])}</h3>` : b[0] === 'q' ? `<blockquote>${esc(b[1])}</blockquote>` : b[0] === 'img' ? `<figure><img src="img/${b[1]}" alt="" loading="lazy" style="aspect-ratio:${b[3] || 1.6}">${b[2] ? `<figcaption>${esc(b[2])}</figcaption>` : ''}</figure>`
      : b[0] === 'vid' ? `<button class="apv" data-toast="El video se abre en ${esc(b[1])}.">${ic(IC.play)}<span><b>Ver el video</b><small>Se abre en ${esc(b[1])}</small></span><span class="chv">›</span></button>` : `<p>${esc(b[1])}</p>`;
    const cat = catalog(), team = t => { const it = cat.find(x => x.key === t.k), on = S.fo.has(t.k);
      return `<div class="apt"><span class="lg">${badge(t)}</span><b>${esc(t.n)}</b><button class="sgf ${on ? 'on' : ''}" ${it ? `data-sfol="${t.k}"` : `data-ap="fo:${t.k}"`} aria-pressed="${on}">${on ? '✓ Siguiendo' : '＋ Seguir'}</button></div>`; };
    const rel = n.rel ? (n.rel.startsWith('fbg:') ? FB.mini(n.rel.slice(4)) : `<button class="mrw apgo" data-go="${n.rel}"><span class="e">🏈</span><b>Ver el partido</b><span class="n"></span><span class="chv">›</span></button>`) : '';
    const more = feed().filter(x => x.id !== n.id).map(x => ({x, s:(x.lg === n.lg ? 3 : 0) + (x.sp === n.sp ? 1 : 0) + (x.tm || []).filter(k => (n.tm || []).includes(k)).length * 4})).sort((u, v) => v.s - u.s || Date.parse(v.x.t) - Date.parse(u.x.t)).slice(0, 3).map(o => o.x);
    return `<div class="view"><div class="top apnt">${backBtn}<div class="ttl">${esc(n.lg)}</div><button class="ib sm ${saved ? 'on' : ''}" data-ap="sv:${n.id}" aria-pressed="${saved}" aria-label="${saved ? 'Quitar de guardadas' : 'Guardar para después'}">${ic(saved ? IC.mark.replace('<path', '<path fill="currentColor"') : IC.mark)}</button><button class="ib sm" data-toast="Se comparte el título con el enlace a la nota." aria-label="Compartir">${shareIc}</button></div>
      <div class="scroll"><article class="apa">${cover(n, 'big')}
        <div class="in">${kick(n)}<h1>${esc(n.ti)}</h1><p class="su">${esc(n.su)}</p>
          <div class="apby"><span class="av">A</span><span><b>Redacción Analistas</b><small>${p.d} ${MESES[p.m]} ${p.y} · ${hora(p)} · ${mins(n)} min de lectura</small></span></div>
          ${rel ? `<div class="aprel"><span class="l">El partido</span>${rel}</div>` : ''}
          <div class="apbody">${n.body.map(blk).join('')}</div>
          ${n.tags && n.tags.length ? `<div class="aptg">${n.tags.map(t => `<span>${esc(t)}</span>`).join('')}</div>` : ''}
          ${n.cv && n.cv.length ? `<div class="apsec"><h4>De quién se habla</h4>${n.cv.map(team).join('')}</div>` : ''}
          <div class="apsec aprx"><h4>¿Qué te pareció?</h4><div class="rxs">${REACT.map(e => `<button data-ap="rx:${n.id}:${e}" aria-pressed="${mine2 === e}" aria-label="Reaccionar con ${e}">${e}</button>`).join('')}</div><small>${mine2 ? `Reaccionaste con ${mine2}. Toca otra para cambiarla.` : 'Elige una reacción.'}</small></div>
          ${n.real ? `<button class="mrw apgo" data-toast="Abre la nota en somosanalistas.com."><span class="e">🌐</span><b>Ver en somosanalistas.com</b><span class="n"></span><span class="chv">›</span></button>` : ''}
        </div>
        ${more.length ? `<div class="aps"><b>Sigue leyendo</b></div><div class="sec apl">${more.map(row).join('')}</div>` : ''}
      </article></div></div>`;
  }

  /* ── Perfil ── */
  const RACHA = {n:12, best:31, rec:3};          // datos de ejemplo de la racha
  const HITOS = [[3, '🌱', 'Primer brote', 'Debutante'], [7, '🔥', 'En llamas', 'Semana completa'], [15, '⚡', 'Electrizante', 'Quincena imparable'], [30, '🏆', 'Campeón del mes', 'Mes entero'], [50, '💎', 'Diamante en bruto', 'Casi leyenda'],
    [100, '💯', 'Crack centenario', '100 días seguidos'], [200, '⭐', 'Ídolo absoluto', 'Nivel élite'], [300, '🦁', 'Leyenda viviente', 'Inalcanzable'], [365, '🐐', 'GOAT de Analistas', 'El más grande']];
  const LANGS = [['es', '🇲🇽', 'Español'], ['en', '🇺🇸', 'English'], ['pt', '🇧🇷', 'Português'], ['fr', '🇫🇷', 'Français'], ['de', '🇩🇪', 'Deutsch'], ['it', '🇮🇹', 'Italiano'], ['tr', '🇹🇷', 'Türkçe']];
  const semana = () => { const n = lp(new Date(nowMs()).toISOString()), dow = (new Date(nowMs() - 6 * 3600e3).getUTCDay() + 6) % 7;
    return ['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((l, i) => `<span class="${i < dow ? 'ok' : i === dow ? 'ok hoy' : ''}"><i>${i <= dow ? '✓' : ''}</i>${l}</span>`).join(''); };
  const rowL = (e, l, sub, attr, right = '<span class="chv">›</span>') => `<button class="mrw nrow" ${attr}><span class="e">${e}</span><span class="tx"><b>${l}</b>${sub ? `<small>${sub}</small>` : ''}</span>${right}</button>`;
  const segm = (k, opts, cur) => `<span class="ldc">${opts.map(([v, l]) => `<button data-ap="${k}:${v}" aria-pressed="${cur === v}">${l}</button>`).join('')}</span>`;
  function profile() {
    const a = A(), g = guest(), P = pro(), nFol = catalog().filter(isFol).length, tema = window.V2 ? V2.state.tema || 'sys' : 'sys', L = LANGS.find(x => x[0] === a.lang);
    const st = a.per === '7' ? [18, 9] : [64, 31];
    const user = g ? `<div class="appu inv"><span class="av">${ic(IC.user)}</span><div class="tx"><b>Visitante</b><small>Lo que sigues vive solo en este teléfono</small></div></div>
        <div class="apg"><b>Guarda tu progreso</b><p>Crea tu cuenta gratis para no perder tus equipos, tu racha ni tus avisos al cambiar de teléfono.</p>
          <button class="apsi ap" data-toast="Inicia sesión con Apple (solo en iPhone).">Continuar con Apple</button><button class="apsi" data-toast="Inicia sesión con Google."><i>G</i>Continuar con Google</button><button class="apsi tx" data-toast="Abre el registro con correo.">Usar mi correo</button></div>`
      : `<div class="appu"><span class="av" style="--tc:#1d4ed8">DR</span><div class="tx"><b>Diego Ramírez</b><small>@diegor · desde mayo de 2025</small></div><button class="fbtn" data-toast="Abre la edición del nombre, el usuario y la foto.">Editar</button></div>
        <button class="aplv ${P ? 'pro' : ''}" data-go="apt"><span class="e">${P ? '👑' : '🛡️'}</span><span class="tx"><b>${P ? 'Titular' : 'Aficionado'}</b><small>${P ? 'Sin anuncios · tu ícono · se renueva el 14 ene 2027' : 'Plan gratis, con anuncios'}</small></span>${P ? '<span class="chv">›</span>' : '<span class="apup">Hazte Titular</span>'}</button>`;
    return `<div class="view"><div class="hdr"><div class="hdr-b"><span class="chip-ic apic">${ic(IC.user)}</span><span class="hdr-t">Perfil</span></div><div class="hdr-r"><button class="rbtn" data-go="notif:all" aria-label="Notificaciones">${bellIc}</button></div></div>
      <div class="scroll"><div class="pane p2 app">${user}
        <button class="aprc" data-go="aps"><span class="fl">🔥</span><span class="tx"><b>${RACHA.n} días de racha</b><small>Entra mañana para llegar a ${RACHA.n + 1}</small></span><span class="wk">${semana()}</span></button>
        <div class="apst"><div class="h"><b>Tu actividad</b>${segm('per', [['7', '7 días'], ['30', '30 días']], a.per)}</div><div class="tiles c3"><div class="tile"><b>${st[0]}</b><span>partidos vistos</span></div><div class="tile"><b>${st[1]}</b><span>notas leídas</span></div><button class="tile" data-tab="sig"><b>${nFol}</b><span>siguiendo ›</span></button></div></div>
        ${P || g ? '' : `<button class="appr" data-go="apt"><span class="cr">${ic(IC.crown)}</span><span class="tx"><b>Sal de las gradas</b><small>Sin anuncios y con tu propio ícono de la app</small></span><span class="apup">Ver planes</span></button>`}
        <div class="slabel">Preferencias</div><div class="sec">
          ${rowL('🔔', 'Notificaciones', 'Por deporte, equipo y partido', 'data-go="notif:all"')}
          ${rowL('🏟️', 'Modo Estadio', 'Retrasa tus avisos si ves el partido con retraso', 'data-go="notif:all"')}
          ${rowL('🧩', 'Deportes que ves', 'Fútbol, básquetbol, NFL, béisbol y motor', 'data-menu="edit"')}
          <div class="mrw nrow st"><span class="e">🌗</span><span class="tx"><b>Apariencia</b></span>${segm('tema', [['sys', 'Sistema'], ['light', 'Claro'], ['dark', 'Oscuro']], tema)}</div>
          <div class="mrw nrow st"><span class="e">🕒</span><span class="tx"><b>Formato de hora</b></span>${segm('h24', [['1', '24 h'], ['0', '12 h']], a.h24 ? '1' : '0')}</div>
          ${rowL('🌐', 'Idioma', '', 'data-sheet="aph:lang"', `<span class="apval">${L[1]} ${L[2]}</span><span class="chv">›</span>`)}
          ${rowL('🎨', 'Ícono de la app', P ? '13 diseños' : 'Para titulares', P ? 'data-toast="Abre la elección del ícono (siguiente paso del rediseño)."' : 'data-go="apt"', P ? '<span class="chv">›</span>' : '<span class="lock">🔒</span>')}</div>
        <div class="slabel">Analistas</div><div class="sec">
          ${rowL('🎁', 'Invitar amigos', 'Comparte la app', 'data-toast="Abre el menú de compartir con el enlace de la app."')}
          ${rowL('⭐', 'Califica la app', '', 'data-toast="Abre la ficha de la app en la tienda."')}
          ${rowL('✉️', 'Contáctanos', '', 'data-toast="Abre un correo con la versión de la app y tu teléfono."')}
          ${rowL('ℹ️', 'Sobre Analistas', '', 'data-sheet="aph:about"')}</div>
        <div class="slabel">Legal y datos</div><div class="sec">
          ${rowL('🔒', 'Política de privacidad', '', 'data-toast="Abre la política de privacidad."')}
          ${rowL('📄', 'Términos y condiciones', '', 'data-toast="Abre los términos y condiciones."')}
          ${rowL('🧹', 'Liberar espacio', 'Borra imágenes y datos guardados en el teléfono', 'data-toast="Se liberaron 38 MB. Lo que sigues no se toca."', '')}</div>
        ${g ? '' : `<button class="apout" data-sheet="aph:out">Cerrar sesión</button><button class="apdel" data-sheet="aph:del">Eliminar mi cuenta</button>`}
        <div class="apft">Analistas · Versión 2.0<br>Hecho con ❤️ desde Ciudad de México</div></div></div>${bottomTabs()}</div>`;
  }

  /* ── Racha ── */
  function streak() {
    const a = A(), n = RACHA.n, cur = [...HITOS].reverse().find(h => h[0] <= n), nx = HITOS.find(h => h[0] > n), prev = cur ? cur[0] : 0, pct = nx ? Math.round(100 * (n - prev) / (nx[0] - prev)) : 100;
    const DAY = 864e5, t0 = nowMs() - 6 * 3600e3, dow = (new Date(t0).getUTCDay() + 6) % 7, start = t0 - (dow + 28) * DAY;          // lunes de hace cuatro semanas
    const cal = [...Array(35)].map((_, i) => { const d = new Date(start + i * DAY), back = dow + 28 - i;          // back: hace cuántos días
      return `<span class="${back >= 0 && back < n ? 'on' : ''} ${back === 0 ? 'hoy' : ''} ${back < 0 ? 'fu' : ''}">${d.getUTCDate() === 1 ? `<small>${MESES[d.getUTCMonth()]}</small>` : ''}${d.getUTCDate()}</span>`; }).join('');
    return `<div class="view"><div class="top">${backBtn}<div class="ttl">Tu racha</div><button class="ib sm" data-toast="Se comparte una imagen con tu racha." aria-label="Compartir">${shareIc}</button></div>
      <div class="scroll"><div class="pane p2 apk2">
        <div class="apsh"><span class="fl">🔥</span><b>${n}</b><span>días de racha</span>${cur ? `<em>${cur[1]} ${cur[2]} · ${cur[3]}</em>` : ''}</div>
        <div class="tiles c3"><div class="tile"><b>${RACHA.best}</b><span>tu mejor racha</span></div><div class="tile"><b>${RACHA.rec}<small style="display:inline;font-size:12px"> de 3</small></b><span>recuperaciones</span></div><div class="tile"><b>${nx ? nx[0] - n : 0}</b><span>días al siguiente logro</span></div></div>
        ${nx ? `<div class="blk"><h3>Siguiente logro</h3><div class="apnx"><span class="e">${nx[1]}</span><span class="tx"><b>${nx[2]}</b><small>${nx[3]} · ${nx[0]} días</small></span><b class="pc2">${pct}%</b></div><div class="apbar"><i style="width:${pct}%"></i></div><div class="apbl"><span>${prev} días</span><span>${nx[0]} días</span></div></div>` : ''}
        <div class="blk"><h3>Últimas cinco semanas</h3><div class="apcal h">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(l => `<span>${l}</span>`).join('')}</div><div class="apcal">${cal}</div>
          <div class="lg"><span><i class="aplg on"></i>Entraste</span><span><i class="aplg hoy"></i>Hoy</span></div></div>
        <div class="blk"><h3>Tus logros</h3><div class="aphs">${HITOS.map(h => `<div class="${h[0] <= n ? 'ok' : ''}"><span class="e">${h[1]}</span><b>${h[2]}</b><small>${h[0]} días</small>${h[0] <= n ? '<i>✓</i>' : ''}</div>`).join('')}</div></div>
        <div class="pc"><div class="swr"><span class="nic">🔔</span><span class="tx"><b>Avísame si voy a perderla</b><small>Un aviso por la noche si ese día no has entrado.</small></span>${sw(a.rem, 'data-ap="tg:rem"', 'Avísame si voy a perder la racha')}</div></div>
        <div class="blk apho"><h3>Cómo funciona</h3><p><b>Suma un día</b> cada día que abres la app.</p><p><b>Tres recuperaciones al mes:</b> si faltas un día, se usa una sola y tu racha sigue.</p><p><b>Sin recuperaciones</b>, la racha vuelve a 1.</p></div>
      </div></div></div>`;
  }

  /* ── Hazte Titular ── */
  function titular() {
    const a = A(), P = pro(), y = a.plan === 'y';
    const ben = [['🚫', 'Sin anuncios', 'Ni en las listas ni dentro de los partidos y las notas.'], ['🎨', 'Tu ícono de la app', '13 diseños para tu pantalla de inicio.'], ['💚', 'Apoyas a Analistas', 'Nos ayudas a sumar deportes y funciones.']];
    const plan = (k, name, price, per, sub, tag) => `<button class="appl" data-ap="plan:${k}" aria-pressed="${a.plan === k}"><span class="rd"></span><span class="tx"><b>${name}${tag ? `<em>${tag}</em>` : ''}</b><small>${sub}</small></span><span class="pr"><b>${price}</b><small>${per}</small></span></button>`;
    return `<div class="view"><div class="top">${backBtn}<div class="ttl">Hazte Titular</div><button class="aprs" data-toast="Busca tu compra en la tienda y la restaura.">Restaurar</button></div>
      <div class="scroll"><div class="pane p2 apw">
        <div class="apth"><span class="cr">${ic(IC.crown)}</span><h2>${P ? 'Ya eres Titular' : 'Sal de las gradas'}</h2><p>${P ? 'Gracias por apoyar a Analistas. Tu plan se renueva el 14 de enero de 2027.' : 'Analistas sin anuncios y con tu sello en la pantalla de inicio.'}</p></div>
        <div class="sec">${ben.map(([e, l, d]) => `<div class="mrw nrow st"><span class="e">${e}</span><span class="tx"><b>${l}</b><small>${d}</small></span><span class="ok">${ic(IC.check)}</span></div>`).join('')}</div>
        <div class="blk apcm"><h3>Aficionado y Titular</h3><div class="r h"><span></span><b>Aficionado</b><b>Titular</b></div>
          ${[['Partidos, tablas y estadísticas', 1, 1], ['Seguir equipos y avisos', 1, 1], ['Noticias', 1, 1], ['Sin anuncios', 0, 1], ['Ícono de la app a tu gusto', 0, 1]].map(([l, f, t]) => `<div class="r"><span>${l}</span><i class="${f ? 'y' : 'n'}">${f ? '✓' : '—'}</i><i class="${t ? 'y' : 'n'}">${t ? '✓' : '—'}</i></div>`).join('')}</div>
        ${P ? `<button class="cta ghost" data-toast="Abre la administración de tu suscripción en la tienda.">Administrar mi suscripción</button>` : `
        <div class="slabel">Elige tu plan</div>
        ${plan('y', 'Anual', '$149', 'al año', 'Equivale a $12.42 al mes · ahorras $79', 'Mejor precio')}${plan('m', 'Mensual', '$19', 'al mes', 'Cancela cuando quieras')}
        <div class="note"><b>7 días de prueba sin costo</b> si es tu primera vez. Se muestra solo cuando la tienda lo ofrece para tu cuenta.</div>
        <button class="cta" data-toast="Abre la compra de la tienda. Al confirmarla quedas como Titular.">${y ? 'Hacerme Titular · $149 al año' : 'Hacerme Titular · $19 al mes'}</button>
        <p class="aplg2">La suscripción se renueva sola al mismo precio hasta que la canceles, al menos 24 horas antes de que termine el periodo, desde los ajustes de tu cuenta de la tienda. <button data-toast="Abre los términos y condiciones.">Términos</button> · <button data-toast="Abre la política de privacidad.">Privacidad</button></p>
        <button class="apfree" data-back="1">Seguir como aficionado, con anuncios</button>`}
      </div></div></div>`;
  }

  /* ── Búsqueda global: equipos, jugadores, ligas y noticias de todos los deportes ── */
  const TYL = {team:'Equipos', player:'Jugadores y pilotos', league:'Ligas y torneos'};
  function searchBody() {
    const a = A(), q = norm(a.gq.trim()), cat = catalog().filter(it => it.ty !== 'event' && (a.gsp === 'all' || it.sp === a.gsp));
    const r = it => sigRow(it, isFol(it));
    if (!q) { const fol = cat.filter(isFol).slice(0, 4), sug = cat.filter(it => !isFol(it) && it.ty === 'team').slice(0, 5);
      return `${a.rec.length ? `<div class="aps"><b>Recientes</b><button data-ap="rec:x">Borrar</button></div><div class="aprq">${a.rec.map(t => `<button data-ap="rec:${esc(t)}">${ic(IC.clock)}${esc(t)}</button>`).join('')}</div>` : ''}
        ${fol.length ? `<div class="aps"><b>Lo que sigues</b></div><div class="sec">${fol.map(r).join('')}</div>` : ''}
        ${sug.length ? `<div class="aps"><b>Sugeridos</b><span>Los más seguidos</span></div><div class="sec">${sug.map(r).join('')}</div>` : ''}`; }
    const hit = cat.filter(it => norm(it.n + ' ' + it.sub).includes(q)).sort((x, y) => isFol(y) - isFol(x) || norm(x.n).indexOf(q) - norm(y.n).indexOf(q));
    const nn = a.gsp === 'all' ? feed().filter(n => norm(n.ti + ' ' + n.lg + ' ' + (n.tags || []).join(' ')).includes(q)) : feed().filter(n => n.sp === a.gsp && norm(n.ti + ' ' + n.lg + ' ' + (n.tags || []).join(' ')).includes(q));
    if (!hit.length && !nn.length) return `<div class="empty fe"><div class="big">🔍</div><b>Sin resultados</b>No encontramos nada con «${esc(a.gq.trim())}». Prueba con el nombre del equipo, del jugador o de la liga.</div>`;
    return ['team', 'player', 'league'].map(ty => { const l = hit.filter(it => it.ty === ty); return l.length ? `<div class="aps"><b>${TYL[ty]}</b><span>${l.length}</span></div><div class="sec">${l.slice(0, 4).map(r).join('')}${l.length > 4 ? `<div class="apmore">y ${l.length - 4} más: afina la búsqueda o filtra por deporte</div>` : ''}</div>` : ''; }).join('')
      + (nn.length ? `<div class="aps"><b>Noticias</b><span>${nn.length}</span></div><div class="sec apl">${nn.slice(0, 4).map(row).join('')}</div>` : '');
  }
  function search() {
    const a = A();
    const chip = (k, l) => `<button class="sch" data-ap="gsp:${k}" aria-pressed="${a.gsp === k}">${l}</button>`;
    return `<div class="view"><div class="top bbqt">${backBtn}<label class="sq">${ic(IC.lupa)}<input id="apgq" type="search" placeholder="Equipos, jugadores, ligas y noticias" value="${esc(a.gq)}" autocomplete="off"></label></div>
      <div class="schs apf">${chip('all', 'Todo')}${Object.keys(SPN).map(k => chip(k, `${SPN[k][0]} ${SPN[k][1]}`)).join('')}</div>
      <div class="scroll"><div class="list apn" id="apgr" style="padding-top:6px">${searchBody()}</div></div></div>`;
  }

  /* ── Hojas del Perfil ── */
  function sheet(k) {
    const a = A();
    if (k === 'lang') return {title:'Idioma', body:`<div class="spsh">${LANGS.map(([c, f, l]) => `<button class="mi" data-ap="lang:${c}" aria-current="${a.lang === c}"><span class="e">${f}</span><span class="tx"><b>${l}</b></span>${a.lang === c ? `<svg class="ck" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5 9-10"/></svg>` : ''}</button>`).join('')}</div>`};
    if (k === 'about') return {title:'Sobre Analistas', body:`<p class="aptxt">Resultados, estadísticas y noticias de fútbol, básquetbol, NFL, béisbol y motor, hechos en México para quien vive el deporte todos los días.</p>
      <div class="apso">${[['X', 'X'], ['IG', 'Instagram'], ['TT', 'TikTok'], ['YT', 'YouTube']].map(([s, l]) => `<button data-toast="Abre Analistas en ${l}."><b>${s}</b>${l}</button>`).join('')}</div>
      <div class="kvs">${kv('Versión', '2.0')}${kv('Sitio', 'somosanalistas.com')}</div><div class="cap">App no afiliada a ninguna liga ni competencia.</div>`};
    if (k === 'out') return {title:'¿Cerrar sesión?', body:`<p class="aptxt">Tus equipos, tu racha y tus avisos quedan guardados en tu cuenta. Podrás volver a entrar cuando quieras.</p><button class="cta" data-ap="out">Sí, cerrar sesión</button><button class="cta ghost" data-sheet="close" style="margin-top:8px">Cancelar</button>`};
    if (k === 'del') return {title:'Eliminar mi cuenta', body:`<p class="aptxt"><b>Esto no se puede deshacer.</b> Se borran tu cuenta, lo que sigues, tu racha y tus ajustes. Si eres Titular, la suscripción se cancela aparte, desde la tienda.</p>
      <div class="note">Para confirmar, en la app se pide escribir la palabra ELIMINAR.</div><button class="cta apdanger" data-toast="Pide escribir ELIMINAR y borra la cuenta.">Eliminar mi cuenta</button><button class="cta ghost" data-sheet="close" style="margin-top:8px">Conservar mi cuenta</button>`};
    return {title:'', body:''};
  }

  function click(v) {
    const a = A(), i = v.indexOf(':'), k = i < 0 ? v : v.slice(0, i), x = i < 0 ? '' : v.slice(i + 1);
    if (k === 'f') { a.f = x; a.q = null; render(); return; }
    if (k === 'q') { a.q = ''; a.f = a.f === 'saved' ? 'all' : a.f; render(); const q = $('#apq'); if (q) q.focus(); return; }
    if (k === 'qx') { a.q = null; return render(); }
    if (k === 'sv') { const on = !a.sv.has(x); a.sv[on ? 'add' : 'delete'](x); return toast(on ? 'Guardada. La encuentras en el marcador de Noticias.' : 'Se quitó de guardadas.'); }
    if (k === 'rx') { const [id, e] = x.split(':'); a.rx[id] = a.rx[id] === e ? null : e; return render(true); }
    if (k === 'fo') { S.fo[S.fo.has(x) ? 'delete' : 'add'](x); return render(true); }
    if (k === 'per') { a.per = x; return render(true); }
    if (k === 'h24') { a.h24 = x === '1'; return render(true); }
    if (k === 'tema') { if (window.V2) V2.set('tema', x === 'sys' ? '' : x); return render(true); }
    if (k === 'lang') { a.lang = x; S.sheet = null; return x === 'es' ? render(true) : toast('El prototipo está solo en español; en la app cambia todos los textos.'); }
    if (k === 'tg') { a[x] = !a[x]; return render(true); }
    if (k === 'plan') { a.plan = x; return render(true); }
    if (k === 'out') { S.sheet = null; if (window.V2) V2.set('cuenta', 'inv'); return toast('Cerraste sesión. Sigues como visitante.'); }
    if (k === 'gsp') { a.gsp = x; return render(true); }
    if (k === 'rec') { if (x === 'x') a.rec = []; else a.gq = x; render(true); return; }
  }
  const nav = (k, i) => k === 'apn' ? {k, id:i} : k === 'apq' ? (A().gq = '', {k}) : {k};
  const can = (k, i) => !!D && (k !== 'apn' || !!byId(i));
  let started = false;
  function init() {          // el cascarón lo llama en cada dibujo: los oyentes se ponen una sola vez
    if (started) return; started = true;
    document.addEventListener('input', e => { const a = A();
      if (e.target.id === 'apq') { a.q = e.target.value; $('#apb').innerHTML = listBody(); }
      if (e.target.id === 'apgq') { a.gq = e.target.value; $('#apgr').innerHTML = searchBody(); } });
    new MutationObserver(() => { const c = S.nav[S.nav.length - 1], q = $('#apgq'); if (q && c && c.k === 'apq' && !c.fx) { c.fx = 1; q.focus(); } }).observe($('#phone'), {childList:true});
  }
  return {load, ready, news, note, profile, streak, titular, search, sheet, click, nav, can, init, tabIcon:IC.news};
})();
