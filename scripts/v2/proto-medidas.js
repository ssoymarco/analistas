// Lee del prototipo las medidas y estilos exactos de una pieza, para copiarla 1:1 en la app.
//
// Antes: servir el prototipo:  cd docs/prototipos/f1/proto && python3 -m http.server 8766
// Uso:    node scripts/v2/proto-medidas.js <dark|light> <selector> [profundidad] [JS previo] [captura.png]
// Ej.:    node scripts/v2/proto-medidas.js dark .hdr 6
//         node scripts/v2/proto-medidas.js dark '.phone .menu' 4 "document.querySelector('.hdr-b').click()"
//
// Imprime el árbol de la pieza: etiqueta.clase [x,y ancho×alto dentro del teléfono] "texto" {estilos calculados}.
// Los estilos heredados sin cambio se omiten. Necesita Playwright (viene en el ambiente de la nube).
const { chromium } = require('playwright');
(async () => {
  const [theme, sel, depth = '6', pre = '', shot = ''] = process.argv.slice(2);
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1200, height: 1100 }, deviceScaleFactor: 2 });
  await p.goto('http://127.0.0.1:8766/'); await p.waitForTimeout(2000);
  if (theme === 'dark') { await p.click('text=Oscuro'); await p.waitForTimeout(300); }
  if (pre) { await p.evaluate(pre); await p.waitForTimeout(700); }
  if (shot) { const ph = await p.$('.phone'); await ph.screenshot({ path: shot }); }
  const out = await p.evaluate(({ sel, depth }) => {
    const ph = document.querySelector('.phone').getBoundingClientRect();
    const root = document.querySelector(sel); if (!root) return 'NO HAY ' + sel;
    const lines = [];
    const keys = ['display','position','flexDirection','alignItems','justifyContent','gap','flex','padding','margin','fontSize','fontWeight','lineHeight','letterSpacing','color','backgroundColor','backgroundImage','border','borderBottom','borderTop','borderRadius','boxShadow','opacity','textTransform','fontFamily','backdropFilter','overflow','top','left','right','bottom','zIndex','fontVariantNumeric'];
    const skip = { display:['block','inline'], position:['static'], flexDirection:['row'], alignItems:['normal'], justifyContent:['normal'], gap:['normal'], flex:['0 1 auto'], padding:['0px'], margin:['0px'], letterSpacing:['normal'], backgroundColor:['rgba(0, 0, 0, 0)'], backgroundImage:['none'], borderRadius:['0px'], boxShadow:['none'], opacity:['1'], textTransform:['none'], backdropFilter:['none'], overflow:['visible'], top:['auto'], left:['auto'], right:['auto'], bottom:['auto'], zIndex:['auto'], fontVariantNumeric:['normal'] };
    function walk(el, d, parentCS) {
      const cs = getComputedStyle(el); if (cs.display === 'none') return;
      const r = el.getBoundingClientRect();
      const st = [];
      for (const k of keys) {
        let v = cs[k]; if (v == null) continue;
        if (skip[k] && skip[k].includes(v)) continue;
        if (/^border/.test(k) && k !== 'borderRadius' && /^0px/.test(v)) continue;
        if (['fontSize','fontWeight','lineHeight','color','fontFamily'].includes(k) && parentCS && parentCS[k] === v) continue;
        if (k === 'fontFamily') v = v.split(',')[0];
        st.push(k + ':' + v);
      }
      const own = [...el.childNodes].filter(n => n.nodeType === 3 && n.textContent.trim()).map(n => n.textContent.trim()).join(' | ');
      const cls = typeof el.className === 'string' ? el.className : (el.className.baseVal || '');
      lines.push('  '.repeat(d) + el.tagName.toLowerCase() + (cls ? '.' + cls.trim().replace(/\s+/g, '.') : '') + ` [${Math.round(r.x - ph.x)},${Math.round(r.y - ph.y)} ${Math.round(r.width*10)/10}x${Math.round(r.height*10)/10}]` + (own ? ' "' + own.slice(0, 60) + '"' : '') + ' {' + st.join('; ') + '}' + (el.tagName === 'svg' ? ' vb=' + el.getAttribute('viewBox') + ' sw=' + cs.strokeWidth + ' stroke=' + cs.stroke + ' fill=' + cs.fill : ''));
      if (d >= depth || el.tagName === 'svg') return;
      for (const c of el.children) walk(c, d + 1, cs);
    }
    walk(root, 0, null);
    return lines.join('\n');
  }, { sel, depth: +depth });
  console.log(out);
  await b.close();
})();
