
/* ══ Rediseño v2 ══════════════════════════════════════════════════════════════════════════════════════════════════
   Barra de control del rediseño de la versión 2 (docs/REDISENO_V2.md). Se arma sola: agrega una barra fija arriba de
   la página y sus notas al inicio de la columna de notas. No toca el estado del cascarón ni de los deportes; solo
   pone atributos en <html> (data-theme, data-negro, data-claro, data-letra, data-cifras) que leen los estilos de v2.css. */
(function () {
  const KEY = 'analistas-v2b', root = document.documentElement, mq = window.matchMedia('(prefers-color-scheme: dark)');
  const NEGROS = [['actual', 'Anterior'], ['puro', 'Negro puro'], ['ios', 'Gris iOS'], ['carbon', 'Carbón']];
  const CLAROS = [['actual', 'Anterior'], ['neutro', 'Neutro']];
  const LETRAS = [['sistema', 'Sistema', 'La de hoy: San Francisco en iPhone, Roboto en Android'], ['geist', 'Geist', 'La más actual: sobria y precisa'],
    ['inter', 'Inter', 'La referencia en legibilidad de pantallas'], ['figtree', 'Figtree', 'Geométrica y amable; la más angosta'], ['manrope', 'Manrope', 'Con más carácter; cifras muy propias']];
  const CIFRAS = [['igual', 'Cifras normales', 'Como el texto'], ['barlow', 'Condensadas', 'Barlow Condensed'], ['sofia', 'Finas', 'Sofia Sans Condensed']];
  /* Lo ya decidido es lo predeterminado: Gris iOS y claro neutro (paso 1). La letra abre en la recomendada; nada está decidido ahí. */
  const st = {tema:'', negro:'ios', claro:'neutro', letra:'geist', cifras:'igual'};          // tema '' = el del sistema
  try { Object.assign(st, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
  const ok = (list, v, d) => list.some(n => n[0] === v) ? v : d;
  st.negro = ok(NEGROS, st.negro, 'ios'); st.claro = ok(CLAROS, st.claro, 'neutro'); st.letra = ok(LETRAS, st.letra, 'geist'); st.cifras = ok(CIFRAS, st.cifras, 'igual');
  const dark = () => st.tema ? st.tema === 'dark' : mq.matches;
  const sun = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M5.300 18.700l1.400-1.400M17.300 6.700l1.400-1.400"/></svg>';
  const moon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.500A8 8 0 0 1 9.500 4a8 8 0 1 0 10.500 10.500z"/></svg>';
  const seg = (k, opts, cur, label) => `<div class="v2seg" role="group" aria-label="${label}">${opts.map(([v, l]) => `<button data-v2="${k}:${v}" aria-pressed="${v === cur}">${l}</button>`).join('')}</div>`;

  /* Muestra en miniatura de una paleta: las mismas piezas (encabezado, sección, tarjeta, pastilla, menú) con sus colores. */
  const HEX = {actual:['#0F1117', '#1A1D2E'], puro:['#000000', '#161616'], ios:['#000000', '#1C1C1E'], carbon:['#0B0B0B', '#1A1A1A'], claro:['#F8FAFC', '#FFFFFF'], neutro:['#F7F7F7', '#FFFFFF']};
  const sw = (k, p, v, name, cur) => `<button class="v2sw" data-p="${p}" data-v2="${k}:${v}" aria-pressed="${v === cur}">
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
    return `<h2>Rediseño v2 · paso 2: la tipografía</h2>
    <ul>
      <li><b>La barra de arriba ahora cambia la letra</b> de todo el teléfono. Entra a un partido, una tabla o un perfil y cambia de letra ahí mismo. Abre en <b>Geist</b>, que es la que recomiendo; nada está decidido.</li>
      <li><b>Sistema:</b> la de hoy. En tu iPhone es San Francisco; en Android, Roboto. Sirve de referencia.</li>
      <li><b>Geist:</b> la más actual de las cuatro. Sobria, con cifras muy claras; se parece en espíritu a la del iPhone, así que convive bien con la barra y los menús del sistema.</li>
      <li><b>Inter:</b> la más probada para leer en pantalla. Segura y neutra; es la que usa media industria, así que distingue menos.</li>
      <li><b>Figtree:</b> geométrica y amable. Es la más angosta: se cortan la mitad de nombres largos que con las demás, a cambio de un texto chico con menos cuerpo.</li>
      <li><b>Manrope:</b> la de más personalidad, con cifras muy propias. Su peso máximo es 800 (la app usa 900 en algunos títulos).</li>
      <li><b>Cifras:</b> «Condensadas» y «Finas» cambian <b>solo los marcadores y las cifras grandes</b> por una letra angosta de aire deportivo; tablas, horas y texto no cambian. Es opcional: serían dos familias en lugar de una.</li>
      <li><b>En mis pruebas no puedo dibujar San Francisco</b> (es de Apple), así que «Sistema» solo se ve como de verdad en tu iPhone: compárala ahí.</li>
      <li><b>Dónde mirar:</b> tarjetas con nombres largos, el marcador de un partido, una tabla, las estadísticas y la letra más chica (fechas, «Visitante · 6-5»).</li>
      <li>Las cuatro son de licencia libre para uso comercial, traen el español completo (acentos, ñ, ¿ ¡, 1.ª) y cifras de ancho fijo, para que los marcadores no brinquen.</li>
      <li><b>Descartadas al probarlas</b> sobre estas pantallas: Plus Jakarta Sans (junta las palabras en negritas), Schibsted Grotesk (separa de más el punto decimal), Onest (cifras muy abiertas) y Hanken Grotesk (casi igual a Figtree).</li>
    </ul>
    <div class="v2tps">${LETRAS.map(tp).join('')}</div>
    <div class="v2tps three" id="v2cf">${CIFRAS.map(cf).join('')}</div>
    <h2>Paso 1 · decidido: Gris iOS y claro neutro</h2>
    <ul>
      <li>El modo oscuro queda en <b>Gris iOS</b> (fondo negro puro, tarjetas en los grises del iPhone) y el claro en <b>Neutro</b>. Ya son lo predeterminado. Las muestras siguen sirviendo para comparar con lo anterior.</li>
    </ul>
    <div class="v2cmp" id="v2cn">${NEGROS.map(([v, l]) => sw('negro', v, v, l, st.negro)).join('')}</div>
    <div class="v2cmp two" id="v2cc">${sw('claro', 'claro', 'actual', 'Anterior', st.claro)}${sw('claro', 'neutro', 'neutro', 'Neutro', st.claro)}</div>`;
  }

  function apply() {
    const d = dark();
    root.dataset.theme = d ? 'dark' : 'light';
    root.dataset.negro = st.negro; root.dataset.claro = st.claro; root.dataset.letra = st.letra; root.dataset.cifras = st.cifras;
    document.querySelectorAll('#v2bar [data-v2], .v2notes [data-v2]').forEach(b => { const [k, v] = b.dataset.v2.split(':'); b.setAttribute('aria-pressed', k === 'tema' ? (v === 'dark') === d : st[k] === v); });
    document.querySelectorAll('.v2tp.cf').forEach(b => { b.dataset.f = st.letra; });          // las muestras de cifras usan la letra elegida
  }
  function set(k, v) {
    if (!(k in st)) return;
    st[k] = v;
    if (k === 'negro') st.tema = 'dark';          // elegir un negro o un claro desde las muestras lleva a ese tema
    if (k === 'claro') st.tema = 'light';
    try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {}
    apply();
  }

  const bar = document.createElement('div'); bar.id = 'v2bar'; bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', 'Rediseño v2: opciones para comparar');
  bar.innerHTML = `<div class="v2in"><span class="v2k">Rediseño v2 <small>· paso 2</small></span><span class="v2sp"></span>
    <div class="v2g tem"><div class="v2seg" role="group" aria-label="Tema"><button data-v2="tema:light" aria-pressed="false" aria-label="Tema claro">${sun}<span>Claro</span></button><button data-v2="tema:dark" aria-pressed="false" aria-label="Tema oscuro">${moon}<span>Oscuro</span></button></div></div>
    <div class="v2g pal let"><span class="v2l">Letra</span>${seg('letra', LETRAS, st.letra, 'Tipografía')}</div>
    <div class="v2g pal cif"><span class="v2l">Cifras</span>${seg('cifras', CIFRAS, st.cifras, 'Cifras de los marcadores')}</div></div>`;
  document.body.insertBefore(bar, document.body.firstChild);
  const nt = document.querySelector('.notes');
  if (nt) { const w = document.createElement('div'); w.className = 'v2notes'; w.innerHTML = notes(); nt.insertBefore(w, nt.firstChild); }
  document.addEventListener('click', e => { const b = e.target.closest('[data-v2]'); if (!b) return; const [k, v] = b.dataset.v2.split(':'); set(k, v); });
  mq.addEventListener('change', () => { if (!st.tema) apply(); });
  apply();
  const ids = l => l.map(n => n[0]);
  window.V2 = {set, state:st, negros:ids(NEGROS), claros:ids(CLAROS), letras:ids(LETRAS), cifras:ids(CIFRAS), decidido:{negro:'ios', claro:'neutro'}};
})();
