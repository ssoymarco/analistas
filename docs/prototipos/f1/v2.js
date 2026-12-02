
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
  const BAJAR = [['fija', 'Fija'], ['chica', 'Más pequeña'], ['encoge', 'Solo la actual']];
  const PASOS = [['barra', 'Barra'], ['letra', 'Letra'], ['color', 'Color']];
  /* Lo decidido es lo predeterminado: Gris iOS y claro neutro (paso 1); Geist con cifras condensadas (paso 2); barra de vidrio con la
     búsqueda dentro en iPhone y Material 3 con la búsqueda arriba en Android (paso 3). Falta decidir qué hace la barra al bajar: abre en
     «más pequeña», que es lo que pidió ver el dueño. */
  const st = {tema:'', negro:'ios', claro:'neutro', letra:'geist', cifras:'barlow', plat:'ios', barra:'nueva', buscar:'barra', bajar:'chica', paso:'barra'};          // tema '' = el del sistema
  try { Object.assign(st, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
  const LISTAS = {negro:NEGROS, claro:CLAROS, letra:LETRAS, cifras:CIFRAS, plat:PLATS, barra:BARRAS, buscar:BUSCAR, bajar:BAJAR, paso:PASOS};
  const DEF = {negro:'ios', claro:'neutro', letra:'geist', cifras:'barlow', plat:'ios', barra:'nueva', buscar:'barra', bajar:'chica', paso:'barra'};
  for (const k in LISTAS) if (!LISTAS[k].some(n => n[0] === st[k])) st[k] = DEF[k];
  if ((st.v || 0) < 4) { Object.assign(st, DEF); st.v = 4; delete st.v3; }          // lo que se guardó antes de estas decisiones se sustituye por lo decidido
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
    return `<h2>Rediseño v2 · paso 4: fútbol, primer avance</h2>
    <ul>
      <li><b>Fútbol ya está dentro del prototipo</b>, con el mismo cascarón que los demás deportes y con partidos reales del proveedor (28 de noviembre a 6 de diciembre de 2026). El prototipo abre en Fútbol.</li>
      <li><b>Inicio:</b> días con su conteo, filtros (Todos, En vivo, Finalizados, Próximos), ligas que sigues primero y «Tabla ›» en cada liga. En fútbol va primero el <b>local</b>.</li>
      <li><b>Un partido terminado:</b> ve a «Ayer» o al sábado 28 y abre Real Madrid–Alavés. Resumen con el partido en una línea, la figura (con la calificación del proveedor), minuto a minuto y «Cómo se jugó» con gráficas; Alineaciones en una sola cancha con la calificación de cada jugador (toca a cualquiera); Estadísticas por grupos; Tabla e Historial.</li>
      <li><b>Una previa:</b> hoy, Real Sociedad–Real Madrid. Predicciones, hacia dónde se inclina (momios sin nombres de casas), cómo llegan, bajas y dudas, y la alineación.</li>
      <li><b>Partidos en juego:</b> elige el momento «Dom 29 nov» (arriba de la página). Marcador, minuto y minuto a minuto; <b>falta la onda del índice de presión</b>, que necesita lecturas en vivo: ya se midió un partido real y entra en el siguiente avance.</li>
      <li><b>Lo que cambia frente a la app de hoy</b> y hay que confirmar: se quita la pestaña «Noticias» del partido (hoy es un «próximamente») y entra «Historial»; las predicciones ya no muestran porcentajes inventados; las gráficas usan el color de cada equipo.</li>
      <li><b>Falta:</b> el vivo con su índice de presión, perfiles de equipo, jugador y liga, el cuadro de las copas y la búsqueda de fútbol.</li>
    </ul>
    <h2>Paso 3 · la barra inferior (falta un detalle)</h2>
    <ul>
      <li><b>Decidido:</b> en iPhone, barra de vidrio con la búsqueda dentro de la barra; en Android, Material 3 con la búsqueda arriba. Ya es lo que abre.</li>
      <li><b>Falta decidir qué hace la barra al bajar</b> por una lista. En la pestaña <b>Barra</b> hay tres opciones; baja y sube por una lista larga para sentirlas:</li>
      <li><b>Más pequeña:</b> lo que viste en Instagram. La barra se achica un poco y sigue completa, con sus cuatro pestañas y la búsqueda; vuelve a su tamaño al subir.</li>
      <li><b>Solo la actual:</b> lo que hace la barra del sistema en iOS 26. Se recoge hasta dejar solo la pestaña en la que estás y la búsqueda; se abre al subir o al tocarla.</li>
      <li><b>Fija:</b> no cambia.</li>
      <li><b>Lo que hay que saber para elegir:</b> «Solo la actual» y «Fija» son la barra del sistema, la más nativa: Apple la dibuja y la anima. «Más pequeña» no existe en la barra del sistema; Instagram dibuja la suya. Se puede hacer igual, con el mismo material de vidrio, pero sería una barra nuestra que hay que mantener.</li>
      <li><b>Lo que ves aquí es una aproximación.</b> En el iPhone el vidrio lo dibuja el sistema: refleja, se deforma al tocarlo y se anima solo.</li>
      <li><b>Se respeta lo ya decidido:</b> la primera pestaña cambia de nombre e ícono con el deporte y, tocándola en el inicio, abre el cambio de deporte; la barra está en todas las pantallas; «↩ Hoy» flota encima.</li>
      <li><b>Qué exige en iPhone:</b> iOS 26 o posterior y una compilación nueva (la 2.0 ya la necesita). Con iOS anterior se ve la barra clásica del sistema, sin vidrio.</li>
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
    const quiere = vidrio() && st.buscar === 'barra', clave = typeof S === 'object' ? (S.tab === 'sig' ? 'sig' : S.sport) : '';
    const arriba = ph.querySelector('.hdr .rbtn[aria-label^="Buscar"]');
    if (arriba) { busca[clave] = {...arriba.dataset}; arriba.classList.toggle('v2hide', quiere); }
    let b = ph.querySelector('.v2srch');
    if (quiere && !b) { b = document.createElement('button'); b.className = 'v2srch'; b.setAttribute('aria-label', 'Buscar'); b.innerHTML = lupa;
      Object.assign(b.dataset, busca[clave] || {toast:'Aquí se abre la búsqueda del deporte que estás viendo.'}); tabs.after(b); }
    else if (!quiere && b) b.remove();
    const sc = ph.querySelector('.scroll'); if (!sc || sc.scrollTop < 30) chico = false; lastTop = sc ? sc.scrollTop : 0;
    const modo = vidrio() ? st.bajar : 'fija';
    tabs.classList.toggle('v2min', chico && modo === 'encoge');
    for (const el of [tabs, ph.querySelector('.v2srch')]) if (el) el.classList.toggle('v2ch', chico && modo === 'chica');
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
    try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {}
    apply();
  }

  const bar = document.createElement('div'); bar.id = 'v2bar'; bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', 'Rediseño v2: opciones para comparar');
  bar.innerHTML = `<div class="v2in"><span class="v2k">Rediseño v2 <small>· paso 4</small></span>
    <div class="v2g tem"><div class="v2seg" role="group" aria-label="Tema"><button data-v2="tema:light" aria-pressed="false" aria-label="Tema claro">${sun}<span>Claro</span></button><button data-v2="tema:dark" aria-pressed="false" aria-label="Tema oscuro">${moon}<span>Oscuro</span></button></div></div>
    <div class="v2g pas"><span class="v2l">Comparar</span>${seg('paso', PASOS, 'Qué comparar')}</div><span class="v2br"></span>
    ${grp('barra', 'plat', 'Teléfono', 'Teléfono')}${grp('barra', 'barra', 'Barra', 'Barra inferior')}${grp('barra', 'buscar', 'Buscar', 'Dónde va la búsqueda')}${grp('barra', 'bajar', 'Al bajar', 'Qué hace la barra al bajar')}
    ${grp('letra', 'letra', 'Letra', 'Tipografía')}${grp('letra', 'cifras', 'Cifras', 'Cifras de los marcadores')}
    ${grp('color', 'negro', 'Negro', 'Negro del modo oscuro')}${grp('color', 'claro', 'Claro', 'Paleta del tema claro')}</div>`;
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
    barras:[['ios', 'nueva', 'barra', 'chica'], ['ios', 'nueva', 'barra', 'fija'], ['ios', 'nueva', 'barra', 'encoge'], ['ios', 'nueva', 'arriba', 'fija'], ['android', 'nueva', 'arriba', 'fija'], ['ios', 'actual', 'arriba', 'fija']]};
})();
