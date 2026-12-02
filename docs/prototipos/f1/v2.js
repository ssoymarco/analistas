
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
  const BAJAR = [['fija', 'Fija'], ['encoge', 'Se encoge']];
  const PASOS = [['barra', 'Barra'], ['letra', 'Letra'], ['color', 'Color']];
  /* Lo decidido es lo predeterminado: Gris iOS y claro neutro (paso 1). La letra abre en la recomendada (Geist, cifras normales)
     y la barra en la propuesta nueva; ahí nada está decidido. */
  const st = {tema:'', negro:'ios', claro:'neutro', letra:'geist', cifras:'igual', plat:'ios', barra:'nueva', buscar:'arriba', bajar:'fija', paso:'barra'};          // tema '' = el del sistema
  try { Object.assign(st, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
  const LISTAS = {negro:NEGROS, claro:CLAROS, letra:LETRAS, cifras:CIFRAS, plat:PLATS, barra:BARRAS, buscar:BUSCAR, bajar:BAJAR, paso:PASOS};
  const DEF = {negro:'ios', claro:'neutro', letra:'geist', cifras:'igual', plat:'ios', barra:'nueva', buscar:'arriba', bajar:'fija', paso:'barra'};
  for (const k in LISTAS) if (!LISTAS[k].some(n => n[0] === st[k])) st[k] = DEF[k];
  if (!st.v3) { st.paso = 'barra'; st.v3 = 1; }          // quien ya había abierto el paso 2 entra directo al paso nuevo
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
    return `<h2>Rediseño v2 · paso 3: la barra inferior y los botones</h2>
    <ul>
      <li><b>La barra de arriba tiene ahora tres pestañas</b> (Barra, Letra, Color). En <b>Barra</b> eliges el teléfono (iPhone o Android) y comparas la barra nueva con la actual sobre las mismas pantallas.</li>
      <li><b>iPhone · Vidrio:</b> la barra flota sobre el contenido como una cápsula de vidrio (Liquid Glass) y lo que hay debajo se ve pasar al desplazar. También son de vidrio los botones redondos (campana, búsqueda, atrás, compartir) y «↩ Hoy». Desplaza una lista larga para verlo.</li>
      <li><b>Lo que ves aquí es una aproximación.</b> En el iPhone ese material lo dibuja el sistema: refleja, se deforma al tocarlo y se anima solo. Eso no se puede imitar en una página; lo que sí se decide aquí es la forma, el lugar y el comportamiento.</li>
      <li><b>Búsqueda arriba o en la barra:</b> la búsqueda puede quedarse en el encabezado o pasar a la barra como un botón redondo aparte, que es como lo hace iOS 26. En la barra queda siempre a la mano, también dentro de un partido; a cambio, la barra tiene menos ancho para las cuatro pestañas.</li>
      <li><b>Fija / Se encoge:</b> al bajar por una lista, la barra de iOS 26 puede encogerse y dejar solo la pestaña en la que estás; vuelve al subir o al tocarla. Deja más pantalla para el contenido y la barra nunca desaparece.</li>
      <li><b>Se respeta lo ya decidido:</b> la primera pestaña cambia de nombre e ícono con el deporte y, tocándola estando en el inicio, abre el cambio de deporte; la barra está en todas las pantallas; «↩ Hoy» flota encima.</li>
      <li><b>Android · Material 3:</b> no hay vidrio en Android y no conviene imitarlo. La propuesta es la barra de navegación propia de Android: de lado a lado, con una píldora de color detrás de la pestaña activa. Los botones se quedan como están. Si eliges la letra «Sistema», en Android se ve Roboto.</li>
      <li><b>Qué exige en iPhone:</b> iOS 26 o posterior y una compilación nueva (la 2.0 ya la necesita). En iPhones con iOS anterior se ve la barra clásica del sistema, sin vidrio.</li>
      <li><b>No tengo Android ni iPhone para probarlo de verdad:</b> la vista de Android está dibujada según la guía de Material 3, y dos puntos de la barra nativa de iPhone se confirman en una compilación de prueba antes de comprometerse (ver el documento).</li>
    </ul>
    <h2>Paso 2 · tipografía (propuesta: Geist, cifras normales)</h2>
    <ul>
      <li>En la pestaña <b>Letra</b> de la barra cambias la letra de todo el teléfono y, aparte, las cifras de los marcadores. Abre en <b>Geist con cifras normales</b>, que es lo que recomiendo; no está decidido.</li>
      <li><b>Sistema:</b> la de hoy (San Francisco en iPhone, Roboto en Android). <b>Geist:</b> la más actual; sobria, cifras muy claras, afín a la del iPhone. <b>Inter:</b> la más probada; neutra y muy vista. <b>Figtree:</b> la más angosta: corta la mitad de nombres largos, con un texto chico de menos cuerpo. <b>Manrope:</b> la de más carácter; su peso máximo es 800.</li>
      <li><b>Cifras:</b> «Condensadas» y «Finas» cambian solo los marcadores y las cifras grandes. Es opcional: serían dos familias en lugar de una.</li>
      <li>Las cuatro son de licencia libre, traen el español completo y cifras de ancho fijo. <b>San Francisco no la puedo dibujar en mis pruebas</b>: «Sistema» solo se ve como de verdad en tu iPhone.</li>
      <li><b>Descartadas al probarlas:</b> Plus Jakarta Sans (junta las palabras en negritas), Schibsted Grotesk (separa de más el punto decimal), Onest (cifras muy abiertas) y Hanken Grotesk (casi igual a Figtree).</li>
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
    tabs.classList.toggle('v2min', chico && vidrio() && st.bajar === 'encoge');
  }
  if (ph) {
    new MutationObserver(acomoda).observe(ph, {childList:true});
    ph.addEventListener('scroll', e => {          // al bajar se encoge; al subir o llegar arriba vuelve
      if (!e.target.classList || !e.target.classList.contains('scroll') || !(vidrio() && st.bajar === 'encoge')) return;
      const t = e.target.scrollTop, d = t - lastTop; if (Math.abs(d) < 6) return; lastTop = t;
      const now = d > 0 && t > 60; if (now === chico) return; chico = now;
      const tabs = ph.querySelector('.tabs'); if (tabs) tabs.classList.toggle('v2min', chico);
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
  bar.innerHTML = `<div class="v2in"><span class="v2k">Rediseño v2 <small>· paso 3</small></span>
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
    barras:[['ios', 'nueva', 'arriba', 'fija'], ['ios', 'nueva', 'barra', 'fija'], ['ios', 'nueva', 'barra', 'encoge'], ['android', 'nueva', 'arriba', 'fija'], ['ios', 'actual', 'arriba', 'fija']]};
})();
