
/* ══ Rediseño v2 ══════════════════════════════════════════════════════════════════════════════════════════════════
   Barra de control del rediseño de la versión 2 (docs/REDISENO_V2.md). Se arma sola: agrega una barra fija arriba de
   la página y sus notas al inicio de la columna de notas. No toca el estado del cascarón ni de los deportes; solo
   pone atributos en <html> (data-theme, data-negro, data-claro) que leen los estilos de v2.css. */
(function () {
  const KEY = 'analistas-v2', root = document.documentElement, mq = window.matchMedia('(prefers-color-scheme: dark)');
  const NEGROS = [['actual', 'Actual', '#0f1117'], ['puro', 'Negro puro', '#000000'], ['ios', 'Gris iOS', '#1c1c1e'], ['carbon', 'Carbón', '#0b0b0b']];
  const CLAROS = [['actual', 'Actual', '#f8fafc'], ['neutro', 'Neutro', '#f7f7f7']];
  const st = {tema:'', negro:'actual', claro:'actual'};          // tema '' = el del sistema
  try { Object.assign(st, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
  if (!NEGROS.some(n => n[0] === st.negro)) st.negro = 'actual';
  if (!CLAROS.some(n => n[0] === st.claro)) st.claro = 'actual';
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

  function notes() {
    return `<h2>Rediseño v2 · paso 1: el negro del modo oscuro</h2>
    <ul>
      <li><b>Barra nueva, arriba de la página:</b> cambia entre <b>Claro</b> y <b>Oscuro</b> y, en oscuro, entre cuatro negros. Las pantallas son las mismas: entra a un partido, una tabla o un perfil y cambia de negro sin salir de ahí.</li>
      <li><b>Actual:</b> el de la app hoy. Fondo, tarjetas y textos grises llevan más azul que rojo y verde; por eso se ve azulado.</li>
      <li><b>Negro puro:</b> fondo #000000 y grises sin tinte. En el iPhone el fondo se apaga por completo y se funde con el marco; las tarjetas se distinguen apenas.</li>
      <li><b>Gris iOS:</b> el mismo fondo negro, con las tarjetas en los grises del sistema del iPhone (#1C1C1E y #2C2C2E). Las tarjetas se separan más del fondo.</li>
      <li><b>Carbón:</b> casi negro (#0B0B0B), sin apagar la pantalla. Es el más suave: menos contraste entre fondo y tarjetas.</li>
      <li>En los tres nuevos el texto gris también pierde el azul y gana contraste: el más tenue de la app hoy no alcanza el mínimo recomendado para leerse bien (3.4 de 4.5); con cualquiera de los nuevos sí.</li>
      <li><b>Dónde se nota más:</b> el inicio de un deporte, un partido terminado con sus gráficas, la tabla, y el menú de deportes (toca el título).</li>
    </ul>
    <div class="v2cmp" id="v2cn">${NEGROS.map(([v, l]) => sw('negro', v, v, l, st.negro)).join('')}</div>
    <h2>Tema claro</h2>
    <ul>
      <li>El claro actual también tiene grises azulados. Cambia a <b>Claro</b> en la barra y compara <b>Actual</b> con <b>Neutro</b>, para que claro y oscuro queden parejos.</li>
    </ul>
    <div class="v2cmp two" id="v2cc">${sw('claro', 'claro', 'actual', 'Actual', st.claro)}${sw('claro', 'neutro', 'neutro', 'Neutro', st.claro)}</div>`;
  }

  function apply() {
    const d = dark();
    root.dataset.theme = d ? 'dark' : 'light';
    root.dataset.negro = st.negro; root.dataset.claro = st.claro;
    const bar = document.getElementById('v2bar');
    if (bar) {
      bar.querySelectorAll('[data-v2]').forEach(b => { const [k, v] = b.dataset.v2.split(':'); b.setAttribute('aria-pressed', k === 'tema' ? (v === 'dark') === d : st[k] === v); });
      bar.querySelector('.v2g.neg').hidden = !d; bar.querySelector('.v2g.cla').hidden = d;
    }
    document.querySelectorAll('.v2notes [data-v2]').forEach(b => { const [k, v] = b.dataset.v2.split(':'); b.setAttribute('aria-pressed', st[k] === v); });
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
  bar.innerHTML = `<div class="v2in"><span class="v2k">Rediseño v2 <small>· paso 1</small></span><span class="v2sp"></span>
    <div class="v2g"><div class="v2seg" role="group" aria-label="Tema"><button data-v2="tema:light" aria-pressed="false" aria-label="Tema claro">${sun}<span>Claro</span></button><button data-v2="tema:dark" aria-pressed="false" aria-label="Tema oscuro">${moon}<span>Oscuro</span></button></div></div>
    <div class="v2g pal neg"><span class="v2l">Negro</span>${seg('negro', NEGROS, st.negro, 'Negro del modo oscuro')}</div>
    <div class="v2g pal cla"><span class="v2l">Claro</span>${seg('claro', CLAROS, st.claro, 'Paleta del tema claro')}</div></div>`;
  document.body.insertBefore(bar, document.body.firstChild);
  const nt = document.querySelector('.notes');
  if (nt) { const w = document.createElement('div'); w.className = 'v2notes'; w.innerHTML = notes(); nt.insertBefore(w, nt.firstChild); }
  document.addEventListener('click', e => { const b = e.target.closest('[data-v2]'); if (!b) return; const [k, v] = b.dataset.v2.split(':'); set(k, v); });
  mq.addEventListener('change', () => { if (!st.tema) apply(); });
  apply();
  window.V2 = {set, state:st, negros:NEGROS.map(n => n[0]), claros:CLAROS.map(n => n[0])};
})();
