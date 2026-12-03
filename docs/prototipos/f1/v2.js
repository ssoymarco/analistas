
/* ══ Rediseño v2 ══════════════════════════════════════════════════════════════════════════════════════════════════
   Barra de control del rediseño de la versión 2 (docs/REDISENO_V2.md). Se arma sola: agrega una barra fija arriba de
   la página y sus notas al inicio de la columna de notas. No toca el estado del cascarón ni de los deportes: pone
   atributos en <html> (data-theme, data-negro, data-claro, data-letra, data-cifras, data-plat, data-barra, data-buscar,
   data-bajar) que leen los estilos de v2.css y, después de cada dibujo del teléfono, acomoda dos detalles de la barra
   inferior de iPhone (el botón de búsqueda dentro de la barra y el encogerse al bajar). */
(function () {
  const KEY = 'analistas-v2b', root = document.documentElement, mq = window.matchMedia('(prefers-color-scheme: dark)');
  const NEGROS = [['actual', 'Anterior'], ['puro', 'Negro puro'], ['ios', 'Gris iOS'], ['carbon', 'Carbón']];
  const CLAROS = [['actual', 'Anterior'], ['neutro', 'Neutro']];
  const LETRAS = [['sistema', 'Sistema', 'La de hoy: San Francisco en iPhone, Roboto en Android'], ['geist', 'Geist', 'La más actual: sobria y precisa'],
    ['inter', 'Inter', 'La referencia en legibilidad de pantallas'], ['figtree', 'Figtree', 'Geométrica y amable; la más angosta'], ['manrope', 'Manrope', 'Con más carácter; cifras muy propias']];
  const CIFRAS = [['igual', 'Cifras normales', 'Como el texto'], ['barlow', 'Condensadas', 'Barlow Condensed'], ['sofia', 'Finas', 'Sofia Sans Condensed']];
  const PLATS = [['ios', 'iPhone'], ['android', 'Android']];
  const BARRAS = [['nueva', 'Vidrio'], ['actual', 'Actual']];          // «nueva» es vidrio en iPhone y Material 3 en Android
  const lupa = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="6.500"/><path d="M16 16l4.500 4.500"/></svg>';
  const BUSCAR = [['arriba', lupa + 'arriba'], ['barra', lupa + 'en la barra']];
  const BAJAR = [['encoge', 'Solo la actual'], ['fija', 'Fija'], ['chica', 'Más pequeña']];          // elegida por el dueño (3-dic-2026): al bajar se contrae y deja solo la pestaña actual
  const PASOS = [['barra', 'Barra'], ['letra', 'Letra'], ['color', 'Color'], ['cuenta', 'Cuenta']];
  const CUENTAS = [['new', 'Primera vez'], ['inv', 'Invitado'], ['cta', 'Con cuenta'], ['pro', 'Titular']];          // «Primera vez» abre la bienvenida          // cómo se ven Perfil, Noticias y Hazte Titular según quién entra
  /* Lo decidido es lo predeterminado: Gris iOS y claro neutro (paso 1); Geist con cifras condensadas (paso 2); barra de vidrio con la
     búsqueda dentro y que se contrae al bajar en iPhone, y Material 3 con la búsqueda arriba en Android (paso 3). */
  const st = {tema:'', negro:'ios', claro:'neutro', letra:'geist', cifras:'barlow', plat:'ios', barra:'nueva', buscar:'barra', bajar:'encoge', paso:'barra'};          // tema '' = el del sistema
  try { Object.assign(st, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
  const LISTAS = {negro:NEGROS, claro:CLAROS, letra:LETRAS, cifras:CIFRAS, plat:PLATS, barra:BARRAS, buscar:BUSCAR, bajar:BAJAR, paso:PASOS, cuenta:CUENTAS};
  const DEF = {negro:'ios', claro:'neutro', letra:'geist', cifras:'barlow', plat:'ios', barra:'nueva', buscar:'barra', bajar:'encoge', paso:'barra'};
  for (const k in LISTAS) if (!LISTAS[k].some(n => n[0] === st[k])) st[k] = DEF[k];
  if ((st.v || 0) < 6) { Object.assign(st, DEF); st.v = 6; delete st.v3; }
  if (!st.cuenta) st.cuenta = 'cta';          // lo que se guardó antes de estas decisiones se sustituye por lo decidido
  const dark = () => st.tema ? st.tema === 'dark' : mq.matches;
  const sun = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M5.300 18.700l1.400-1.400M17.300 6.700l1.400-1.400"/></svg>';
  const moon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.500A8 8 0 0 1 9.500 4a8 8 0 1 0 10.500 10.500z"/></svg>';
  const seg = (k, opts, label) => `<div class="v2seg" role="group" aria-label="${label}">${opts.map(([v, l]) => `<button data-v2="${k}:${v}" aria-pressed="${v === st[k]}">${l}</button>`).join('')}</div>`;
  const grp = (paso, k, label, aria, extra = '') => `<div class="v2g pal" data-paso="${paso}" data-k="${k}" ${extra}><span class="v2l">${label}</span>${seg(k, LISTAS[k], aria)}</div>`;

  /* Muestra en miniatura de una paleta: las mismas piezas (encabezado, sección, tarjeta, pastilla, menú) con sus colores. */
  const HEX = {actual:['#0F1117', '#1A1D2E'], puro:['#000000', '#161616'], ios:['#000000', '#1C1C1E'], carbon:['#0B0B0B', '#1A1A1A'], claro:['#F8FAFC', '#FFFFFF'], neutro:['#F7F7F7', '#FFFFFF']};
  const sw = (k, p, v, name) => `<button class="v2sw" data-p="${p}" data-v2="${k}:${v}" aria-pressed="${v === st[k]}">
      <div class="h"><span>NFL</span><small>Semana 13</small></div>
      <div class="b"><div class="s"><div class="sh">Jueves 3 de diciembre</div>
        <div class="r"><span>Chiefs</span><em>19:15</em><span>Rams</span></div>
        <div class="r"><span>Lions</span><b class="lv">21 – 17</b><span>Bears</span></div></div>
        <div class="m"><span>Menú y hojas</span><b>Tabla ›</b></div></div>
      <div class="x"><b>${name}</b>Fondo ${HEX[p][0]} · tarjeta ${HEX[p][1]}</div></button>`;
  /* Muestra de una tipografía: las mismas líneas de la app (tarjeta de partido, marcador, texto corrido y letra chica). */
  const tp = ([v, name, desc]) => `<button class="v2tp" data-f="${v}" data-v2="letra:${v}" aria-pressed="${v === st.letra}">
      <div class="tn"><b>${name}</b><span>${desc}</span></div>
      <div class="s"><div class="r"><span>Commanders</span><em>12:00</em><span>Titans</span></div>
        <div class="r"><span>Guadalajara</span><b class="n">2 – 1</b><span>América</span></div></div>
      <div class="g"><b class="n">104</b><i>–</i><b class="n lo">98</b></div>
      <p><em>Rams</em> nunca estuvo abajo en el marcador y ganó por 13.</p>
      <small>Visitante · 6-5 · 3.ª oportunidad · ¿Quién ganará? · Año · 1,284 yardas</small></button>`;
  const cf = ([v, name, desc]) => `<button class="v2tp cf" data-c="${v}" data-v2="cifras:${v}" aria-pressed="${v === st.cifras}">
      <div class="tn"><b>${name}</b><span>${desc}</span></div>
      <div class="g"><b class="n">104</b><i>–</i><b class="n lo">98</b></div>
      <div class="s"><div class="r"><span>Guadalajara</span><b class="n">2 – 1</b><span>América</span></div></div>
      <div class="k"><span><b class="n">58%</b>Cavaliers</span><span><b class="n">373</b>yardas</span><span><b class="n">1:23.4</b>vuelta</span></div></button>`;

  function notes() {
    return `<h2>Lo nuevo del 3 de diciembre</h2>
    <ul>
      <li><b>Destello de gol:</b> elige el momento «Mié 2 dic · 13:24 · a segundos de un gol» y espera unos 25 segundos en Fútbol o dentro de Real Sociedad–Real Madrid: el número de quien anota salta y lleva unos segundos el color de su equipo. Quedó más discreto: sin el globo «GOL».</li>
      <li><b>Fórmula 1:</b> se quitó el resumen automático «La carrera» del Gran Premio, como en los demás deportes.</li>
      <li><b>Barra de iPhone:</b> ya no parpadea al tocar una gráfica o un filtro con la barra encogida.</li>
      <li><b>Sin «El partido en una línea»:</b> se quitó la frase automática del Resumen en fútbol, básquetbol, NFL y béisbol (también su versión en vivo).</li>
      <li><b>Alineación probable:</b> antes de que se confirme, la pestaña Alineaciones muestra la última que usó cada equipo, marcada «Sin confirmar». Prueba con Flamengo–Chapecoense (miércoles 2).</li>
      <li><b>Nunca se nombra de dónde vienen los datos:</b> se revisaron todos los textos de pantalla de todos los deportes.</li>
      <li><b>Seguir y Modo Rival no conviven</b> (igual que hoy en la app): al activar uno se apaga el otro.</li>
      <li><b>Remates:</b> cada cifra lleva su nombre debajo de la barra (al arco, desviados, tapados). <b>Minuto a minuto:</b> corregida la alineación de los datos del local.</li>
      <li><b>Modo Rival en todos los deportes:</b> abre el perfil de un equipo (fútbol, básquetbol, NFL, béisbol) o de un piloto o escudería y toca «😈 Modo Rival». Sube la hoja que lo explica; al activarlo aparece en <b>Siguiendo › Tus rivales</b> y en los avisos de ese deporte.</li>
      <li><b>Ícono de la app:</b> Perfil › Ícono de la app. Los 13 que ya tiene la app, «Original» por defecto. Cambia la <b>Cuenta</b> a «Titular» (barra de arriba) para elegir; con el plan gratis se ven con candado.</li>
      <li><b>Favoritos:</b> la tarjeta de Fórmula 1 ya solo muestra al ganador.</li>
      <li><b>Barra de iPhone:</b> se contrae al bajar («Solo la actual»).</li>
    </ul>
    <h2>Fútbol: perfiles de equipo, jugador y liga, cuadros y búsqueda</h2>
    <ul>
      <li><b>Equipo</b> (toca el escudo en un partido, o búscalo con la lupa de Fútbol): Resumen, Partidos de toda la temporada, Plantilla con foto, Estadísticas y Tabla. Prueba con <b>Real Madrid</b> o <b>Guadalajara</b>.</li>
      <li><b>Gráficas del equipo:</b> su camino en la tabla jornada a jornada, ganados-empatados-perdidos (con «En casa / De visitante»), cuándo hace y recibe los goles, lo que genera contra lo que le generan partido a partido (toca una barra y abre el partido), y cómo se para.</li>
      <li><b>Jugador</b> (desde la plantilla o la búsqueda; prueba con <b>Mbappé</b>): calificación partido a partido que se puede tocar, su temporada por competencia, estadísticas con «Totales / Cada 90 minutos», todos sus partidos y su trayectoria (temporadas anteriores, carrera, títulos y lesiones).</li>
      <li><b>Liga</b> (toca el nombre de la liga arriba de un partido): Clasificación con «la carrera por el primer lugar», Partidos por jornada, Líderes (goles, asistencias, tarjetas) y Equipos.</li>
      <li><b>Cuadros:</b> la <b>Copa Libertadores</b> completa, de octavos al campeón, y la <b>Liguilla</b> de la Liga MX con el global de cada serie. La Champions va en fase de liga (tabla de 36).</li>
      <li><b>Búsqueda de fútbol</b> (la lupa en Fútbol): equipos, jugadores y ligas, con lo que sigues primero.</li>
      <li><b>Qué tiene perfil completo:</b> 15 equipos (seis de LaLiga, siete de la Liga MX, Arsenal y Manchester City) con sus 488 jugadores. Los demás equipos muestran sus partidos y su tabla.</li>
    </ul>
    <h2>Fútbol: correcciones pedidas</h2>
    <ul>
      <li><b>Minuto a minuto:</b> «Primer tiempo», «Medio tiempo» y «Final del partido» ya se ven igual.</li>
      <li><b>Tabla en vivo</b> (momento «Mié 2 dic · 13:12», Real Sociedad–Real Madrid, pestaña En vivo): cómo quedan los dos equipos con el marcador de ahora, con «+3» o «+1» y la flecha si cambian de lugar. La pestaña Tabla enseña la tabla completa igual, con su aviso.</li>
      <li><b>Remates:</b> se fue la figura rara (era un choque de estilos) y la leyenda ahora dice «Al arco», «Desviados» y «Tapados por un defensa».</li>
      <li><b>Cancha:</b> cambia con el tema como en la app (césped verde en claro, franjas gris oscuro en oscuro), con medidas reales, medialuna y líneas más marcadas. El campo de NFL sigue la misma regla.</li>
      <li><b>Entrenadores:</b> van debajo de la cancha, con foto cuando el proveedor la tiene. Tócalos para ver edad, país y trayectoria (cargada para los de LaLiga).</li>
    </ul>
    <h2>Fútbol en vivo: el índice de presión con datos reales</h2>
    <ul>
      <li><b>Se midió un partido completo, minuto a minuto:</b> Real Sociedad 0–4 Real Madrid, el 2 de diciembre. Con esas lecturas el prototipo vuelve a jugar el partido tal como lo fue dando el proveedor.</li>
      <li><b>Para verlo en juego:</b> arriba de la página elige el momento <b>«Mié 2 dic · 13:12 · fútbol en vivo»</b> y abre Real Sociedad–Real Madrid. Va en el minuto 53; el reloj sigue corriendo y la pantalla se actualiza sola.</li>
      <li><b>El índice de presión</b> es el primer bloque de «En vivo»: la onda sube cuando aprieta el local y baja cuando aprieta el visitante, con los goles en su minuto y la línea roja de «ahora».</li>
      <li><b>Estadísticas en vivo:</b> la pestaña Estadísticas y «Cómo va el juego» enseñan las cifras de ese minuto.</li>
      <li><b>Al terminar:</b> momento <b>«Mié 2 dic · 13:53»</b>. El mismo partido, con la onda completa en el Resumen. A esa hora hay otros partidos medidos en juego (Manchester City–Leeds, minuto 22).</li>
      <li>Un partido que no se midió sigue enseñando la barra de dominio y lo dice.</li>
    </ul>
    <h2>Paso 5 · la bienvenida, para todos los deportes</h2>
    <ul>
      <li><b>Para verla:</b> en la barra de arriba, pestaña <b>Cuenta</b>, elige <b>Primera vez</b>. Son 10 pantallas y se puede regresar con la flecha.</li>
      <li><b>Lo nuevo es la pantalla 2, «¿Qué deportes sigues?»</b>: de ahí salen los equipos, las figuras y las ligas que se ofrecen después, y la app enseña solo esos deportes.</li>
      <li><b>Lo que eliges se aplica de verdad:</b> al terminar sigues a esos equipos y ligas, y abres en Favoritos (o en tu único deporte, si elegiste uno).</li>
      <li><b>La vista previa</b> (pantalla 7) usa los partidos reales de lo que elegiste, con las mismas tarjetas de la app.</li>
      <li><b>Avisos</b> (pantalla 8): vienen puestos según tu nivel de afición, y antes de pedir el permiso del teléfono se explica qué llega. Se quitó «Fichajes», que no existía.</li>
      <li>El «personalizando» con porcentaje simulado se quitó: la pantalla final enseña lo que quedó armado.</li>
    </ul>
    <h2>Paso 5 · Noticias, Perfil, Racha, Hazte Titular y búsqueda</h2>
    <ul>
      <li><b>La barra de abajo</b> queda en Partidos · Siguiendo · <b>Noticias</b> · Perfil. Noticias toma el lugar de Wallpapers.</li>
      <li><b>Noticias:</b> generales por ahora, sin filtros por deporte; nota destacada, «Resultados destacados» (automático, solo el marcador) y lo último. El marcador de arriba enseña las guardadas y la lupa busca notas.</li>
      <li><b>Abre una nota:</b> trae la tarjeta del partido (tócala), a quién seguir, reacciones y «Sigue leyendo». La última de la lista, «Santitos, barbas y ropa de la suerte», es tu nota real más reciente, con sus imágenes.</li>
      <li><b>Las demás notas son de ejemplo</b>, escritas con resultados reales que ya están en el prototipo, porque el sitio tiene hoy pocas notas. No traen foto: usan la portada dibujada con colores y escudos, que es lo que se verá cuando una nota llegue sin imagen.</li>
      <li><b>Perfil:</b> en la pestaña <b>Cuenta</b> de la barra de arriba elige quién entra (Invitado, Con cuenta, Titular) para ver los tres perfiles. «Apariencia» ya tiene Sistema, Claro y Oscuro, y funciona aquí mismo.</li>
      <li><b>Racha:</b> toca la racha (en Perfil o el «12 🔥» de cualquier encabezado). Ahora enseña tu mejor racha, las recuperaciones que te quedan y las últimas cinco semanas.</li>
      <li><b>Hazte Titular:</b> desde Perfil. Anuncia tres beneficios: sin anuncios, app más rápida y el ícono de la app. Trae el texto de renovación que pide Apple.</li>
      <li><b>Búsqueda global:</b> desde Favoritos o Perfil, con el botón de búsqueda. Busca equipos, jugadores, ligas y también noticias.</li>
      <li><b>Falta de este paso:</b> la elección del ícono de la app.</li>
    </ul>
    <h2>Paso 4 · fútbol, primer avance</h2>
    <ul>
      <li><b>Fútbol ya está dentro del prototipo</b>, con el mismo cascarón que los demás deportes y con partidos reales del proveedor (28 de noviembre a 6 de diciembre de 2026). El prototipo abre en Fútbol.</li>
      <li><b>Inicio:</b> días con su conteo, filtros (Todos, En vivo, Finalizados, Próximos), ligas que sigues primero y «Tabla ›» en cada liga. En fútbol va primero el <b>local</b>.</li>
      <li><b>Un partido terminado:</b> ve a «Ayer» o al sábado 28 y abre Real Madrid–Alavés. Resumen con la figura (con la calificación del proveedor), minuto a minuto y «Cómo se jugó» con gráficas; Alineaciones en una sola cancha con la calificación de cada jugador (toca a cualquiera); Estadísticas por grupos; Tabla e Historial.</li>
      <li><b>Una previa:</b> hoy, Real Sociedad–Real Madrid. Predicciones, hacia dónde se inclina (momios sin nombres de casas), cómo llegan, bajas y dudas, y la alineación.</li>
      <li><b>Partidos en juego:</b> elige el momento «Dom 29 nov» (arriba de la página). Marcador, minuto y minuto a minuto; <b>falta la onda del índice de presión</b>, que necesita lecturas en vivo: ya se midió un partido real y entra en el siguiente avance.</li>
      <li><b>Decidido:</b> se quita la pestaña «Noticias» del partido y entra «Historial». <b>Lo demás que cambia</b> frente a la app de hoy: las predicciones ya no muestran porcentajes inventados; las gráficas usan el color de cada equipo.</li>
      <li><b>Falta:</b> el vivo con su índice de presión, perfiles de equipo, jugador y liga, el cuadro de las copas y la búsqueda de fútbol.</li>
    </ul>
    <h2>Paso 3 · decidido: barra, botones y menús</h2>
    <ul>
      <li><b>iPhone:</b> barra de vidrio que <b>se contrae al bajar</b> («Solo la actual»), con la búsqueda dentro de la barra. <b>Android:</b> Material 3 con la búsqueda arriba. Ya es lo que abre.</li>
      <li><b>Nuevo · el menú «Cambiar de deporte»</b> (toca la primera pestaña de la barra, o el título de arriba): en iPhone es una hoja de vidrio que flota separada de los bordes; en Android, una hoja de Material 3 con el deporte actual resaltado. Cambia de teléfono en la pestaña <b>Barra</b> para ver los dos.</li>
      <li><b>Todas las hojas que suben desde abajo</b> (Modo Estadio, jugador, seguir) usan el mismo material: en la app son la misma pieza, y en iOS 26 la hoja del sistema ya es de vidrio.</li>
      <li>Las otras dos formas de la barra al bajar («Fija», «Más pequeña») siguen en la pestaña <b>Barra</b> solo para comparar.</li>
      <li><b>Lo que ves aquí es una aproximación.</b> En el iPhone el vidrio lo dibuja el sistema: refleja, se deforma al tocarlo y se anima solo.</li>
      <li><b>Qué exige en iPhone:</b> iOS 26 o posterior y una compilación nueva (la 2.0 ya la necesita). Con iOS anterior se ven la barra y las hojas clásicas del sistema, sin vidrio.</li>
    </ul>
    <h2>Paso 2 · decidido: Geist con cifras condensadas</h2>
    <ul>
      <li>La letra de toda la app pasa a <b>Geist</b> y los marcadores y las cifras grandes van en <b>condensada</b> (Barlow Condensed). Tablas, horas y texto corrido se quedan en Geist. En la pestaña <b>Letra</b> se puede seguir comparando con las demás.</li>
    </ul>
    <div class="v2tps">${LETRAS.map(tp).join('')}</div>
    <div class="v2tps three" id="v2cf">${CIFRAS.map(cf).join('')}</div>
    <h2>Paso 1 · decidido: Gris iOS y claro neutro</h2>
    <ul>
      <li>El modo oscuro queda en <b>Gris iOS</b> (fondo negro puro, tarjetas en los grises del iPhone) y el claro en <b>Neutro</b>. Ya son lo predeterminado. Las muestras siguen sirviendo para comparar con lo anterior.</li>
    </ul>
    <div class="v2cmp" id="v2cn">${NEGROS.map(([v, l]) => sw('negro', v, v, l)).join('')}</div>
    <div class="v2cmp two" id="v2cc">${sw('claro', 'claro', 'actual', 'Anterior')}${sw('claro', 'neutro', 'neutro', 'Neutro')}</div>`;
  }

  /* ── Barra inferior de iPhone: lo que no se puede hacer solo con estilos ── */
  const ph = document.getElementById('phone'), busca = {};          // busca: qué hace la búsqueda del encabezado en cada deporte, para repetirlo en la barra
  let chico = false, lastTop = 0;
  const vidrio = () => st.plat === 'ios' && st.barra === 'nueva';
  function acomoda() {          // después de cada dibujo del teléfono
    if (!ph) return; const tabs = ph.querySelector('.tabs'); if (!tabs) return;
    const quiere = vidrio() && st.buscar === 'barra', clave = typeof S === 'object' ? (S.tab !== 'main' ? S.tab : S.sport) : '';
    const arriba = ph.querySelector('.hdr .rbtn[aria-label^="Buscar"]');
    if (arriba) { busca[clave] = {...arriba.dataset}; arriba.classList.toggle('v2hide', quiere); }
    let b = ph.querySelector('.v2srch');
    if (quiere && !b) { b = document.createElement('button'); b.className = 'v2srch'; b.setAttribute('aria-label', 'Buscar'); b.innerHTML = lupa;
      Object.assign(b.dataset, busca[clave] || (clave === 'perfil' || clave === 'mio' ? {go:'apq'} : {toast:'Aquí se abre la búsqueda del deporte que estás viendo.'})); tabs.after(b); }
    else if (!quiere && b) b.remove();
    const sc = ph.querySelector('.scroll'); if (!sc || sc.scrollTop < 30) chico = false; lastTop = sc ? sc.scrollTop : 0;
    const modo = vidrio() ? st.bajar : 'fija';
    const els = [tabs, ph.querySelector('.v2srch')].filter(Boolean);
    if (chico) els.forEach(el => el.classList.add('v2nt'));          // la barra recién dibujada nace ya encogida: sin esto se veía abrirse y cerrarse en cada toque
    tabs.classList.toggle('v2min', chico && modo === 'encoge');
    for (const el of els) el.classList.toggle('v2ch', chico && modo === 'chica');
    if (chico) { void tabs.offsetWidth; requestAnimationFrame(() => els.forEach(el => el.classList.remove('v2nt'))); }
  }
  if (ph) {
    new MutationObserver(acomoda).observe(ph, {childList:true});
    ph.addEventListener('scroll', e => {          // al bajar se achica o se recoge; al subir o llegar arriba vuelve
      if (!e.target.classList || !e.target.classList.contains('scroll') || !vidrio() || st.bajar === 'fija') return;
      const t = e.target.scrollTop, d = t - lastTop; if (Math.abs(d) < 6) return; lastTop = t;
      const now = d > 0 && t > 60; if (now === chico) return; chico = now;
      const tabs = ph.querySelector('.tabs'); if (!tabs) return;
      if (st.bajar === 'encoge') tabs.classList.toggle('v2min', chico);
      else for (const el of [tabs, ph.querySelector('.v2srch')]) if (el) el.classList.toggle('v2ch', chico);
    }, true);
    document.addEventListener('click', e => {          // tocar la barra encogida solo la abre, como en iOS
      const tabs = e.target.closest && e.target.closest('.tabs.v2min'); if (!tabs) return;
      e.stopPropagation(); e.preventDefault(); chico = false; tabs.classList.remove('v2min');
    }, true);
  }

  function apply() {
    const d = dark();
    root.dataset.theme = d ? 'dark' : 'light';
    for (const k of ['negro', 'claro', 'letra', 'cifras', 'plat', 'barra', 'buscar', 'bajar']) root.dataset[k] = st[k];
    document.querySelectorAll('#v2bar [data-v2], .v2notes [data-v2]').forEach(b => { const [k, v] = b.dataset.v2.split(':'); b.setAttribute('aria-pressed', k === 'tema' ? (v === 'dark') === d : st[k] === v); });
    document.querySelectorAll('#v2bar .v2g.pal').forEach(g => { const k = g.dataset.k;
      g.hidden = g.dataset.paso !== st.paso || (k === 'negro' && !d) || (k === 'claro' && d) || ((k === 'buscar' || k === 'bajar') && !vidrio()); });
    const nb = document.querySelector('#v2bar [data-v2="barra:nueva"]'); if (nb) nb.textContent = st.plat === 'ios' ? 'Vidrio' : 'Material 3';
    document.querySelectorAll('.v2tp.cf').forEach(b => { b.dataset.f = st.letra; });          // las muestras de cifras usan la letra elegida
    acomoda();
  }
  function set(k, v) {
    if (!(k in st)) return;
    st[k] = v;
    if (k === 'negro') st.tema = 'dark';          // elegir un negro o un claro desde las muestras lleva a ese tema
    if (k === 'claro') st.tema = 'light';
    if (k === 'letra' || k === 'cifras') st.paso = 'letra';
    if (k === 'negro' || k === 'claro') st.paso = 'color';
    if (k === 'cuenta') st.paso = 'cuenta';
    try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {}
    apply();
    if (k === 'cuenta' && v === 'new' && window.AP && typeof S === 'object' && S.gp != null) AP.click('obgo');
    else if ((k === 'cuenta' || k === 'tema') && typeof render === 'function' && typeof S === 'object' && S.gp != null) { if (k === 'cuenta' && S.nav.length && S.nav[S.nav.length - 1].k === 'apo') S.nav = []; render(true); }          // Perfil, Noticias y Hazte Titular cambian con la cuenta
  }

  const bar = document.createElement('div'); bar.id = 'v2bar'; bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', 'Rediseño v2: opciones para comparar');
  bar.innerHTML = `<div class="v2in"><span class="v2k">Rediseño v2 <small>· paso 5</small></span>
    <div class="v2g tem"><div class="v2seg" role="group" aria-label="Tema"><button data-v2="tema:light" aria-pressed="false" aria-label="Tema claro">${sun}<span>Claro</span></button><button data-v2="tema:dark" aria-pressed="false" aria-label="Tema oscuro">${moon}<span>Oscuro</span></button></div></div>
    <div class="v2g pas"><span class="v2l">Comparar</span>${seg('paso', PASOS, 'Qué comparar')}</div><span class="v2br"></span>
    ${grp('barra', 'plat', 'Teléfono', 'Teléfono')}${grp('barra', 'barra', 'Barra', 'Barra inferior')}${grp('barra', 'buscar', 'Buscar', 'Dónde va la búsqueda')}${grp('barra', 'bajar', 'Al bajar', 'Qué hace la barra al bajar')}
    ${grp('letra', 'letra', 'Letra', 'Tipografía')}${grp('letra', 'cifras', 'Cifras', 'Cifras de los marcadores')}
    ${grp('color', 'negro', 'Negro', 'Negro del modo oscuro')}${grp('color', 'claro', 'Claro', 'Paleta del tema claro')}${grp('cuenta', 'cuenta', 'Quién entra', 'Estado de la cuenta')}</div>`;
  document.body.insertBefore(bar, document.body.firstChild);
  const alto = () => root.style.setProperty('--v2h', bar.offsetHeight + 'px');          // el teléfono se ajusta al alto que deja la barra
  if (window.ResizeObserver) new ResizeObserver(alto).observe(bar);
  const nt = document.querySelector('.notes');
  if (nt) { const w = document.createElement('div'); w.className = 'v2notes'; w.innerHTML = notes(); nt.insertBefore(w, nt.firstChild); }
  document.addEventListener('click', e => { const b = e.target.closest('[data-v2]'); if (!b) return; const [k, v] = b.dataset.v2.split(':'); set(k, v); });
  mq.addEventListener('change', () => { if (!st.tema) apply(); });
  apply(); alto();
  const ids = l => l.map(n => n[0]);
  window.V2 = {set, state:st, negros:ids(NEGROS), claros:ids(CLAROS), letras:ids(LETRAS), cifras:ids(CIFRAS), decidido:{negro:'ios', claro:'neutro'},
    barras:[['ios', 'nueva', 'barra', 'fija'], ['ios', 'nueva', 'barra', 'chica'], ['ios', 'nueva', 'barra', 'encoge'], ['ios', 'nueva', 'arriba', 'fija'], ['android', 'nueva', 'arriba', 'fija'], ['ios', 'actual', 'arriba', 'fija']]};
})();
