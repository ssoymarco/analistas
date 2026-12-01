// Recorre la pestaña Alineación de un partido y la captura completa (modo claro u oscuro).
//   node lineup-tour.js <prefijo> <oscuro:0|1> <pasos de navegación separados por "|">
// Ej.: node lineup-tour.js fin 1 "tapx:Ayer|tap:29 nov|tapx:Guadalajara"
const { open } = require('./browser');
(async () => {
  const [prefix, dark, nav, extra] = process.argv.slice(2);
  const a = await open({ storage: { analistas_onboarding_done: 'true', 'analistas-dark-mode': dark === '1' ? 'true' : 'false' } });
  await a.wait(4000);
  for (const step of nav.split('|')) {
    const [cmd, arg] = [step.slice(0, step.indexOf(':')), step.slice(step.indexOf(':') + 1)];
    await a.tap(arg, { exact: cmd === 'tapx' }); await a.wait(cmd === 'tap' ? 6000 : 4000);
  }
  await a.tap('Alineación', { exact: true }); await a.wait(8000);
  // The tab lives in the biggest scrollable element.
  const scroller = async (y) => a.page.evaluate((y) => {
    const els = [...document.querySelectorAll('div')].filter(e => e.scrollHeight > e.clientHeight + 50 && getComputedStyle(e).overflowY !== 'visible' && e.getBoundingClientRect().width > 300);
    els.sort((p, q) => q.scrollHeight - p.scrollHeight);
    const top = els.find(e => e.getBoundingClientRect().height > 400);
    if (!top) return -1;
    if (y != null) top.scrollTop = y;
    return top.scrollHeight;
  }, y);
  const total = await scroller();
  for (let y = 0, i = 1; y < total && i <= 8; y += 560, i++) { await scroller(y); await a.wait(700); await a.shot(`${prefix}${i}`); }
  if (extra) {
    for (const step of extra.split('|')) {
      const [cmd, arg] = [step.slice(0, step.indexOf(':')), step.slice(step.indexOf(':') + 1)];
      if (cmd === 'scrollto') { await scroller(Number(arg)); await a.wait(600); }
      else if (cmd === 'shot') await a.shot(arg);
      else { await a.tap(arg, { exact: cmd === 'tapx' }); await a.wait(1500); }
    }
  }
  console.log('total', total, 'errors', a.errors.length); [...new Set(a.errors)].slice(0, 6).forEach(e => console.log(' ', e.slice(0, 300)));
  await a.browser.close();
})().catch(e => { console.error(e); process.exit(1); });
