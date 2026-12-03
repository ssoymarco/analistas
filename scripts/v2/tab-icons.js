// Dibuja los íconos de la barra inferior para Android (PNG de 24 dp en cuatro densidades).
// En iPhone la barra usa símbolos del sistema; estos archivos son para Android y
// para los íconos que el sistema del iPhone no trae.
//
//   node scripts/v2/tab-icons.js
//
// Los trazos son los del prototipo (docs/prototipos/f1/app.js, TAB1 y bottomTabs).
const path = require('path');
const { chromium } = require('playwright');

const ICONS = {
  partidos: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 12h16"/><circle cx="12" cy="12" r="2.5"/>',
  favoritos: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  siguiendo: '<path d="M12 20.5s-7.5-4.6-7.5-10.3A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.6c0 5.7-7.5 10.3-7.5 10.3z"/>',
  noticias: '<path d="M5 4h11a2 2 0 0 1 2 2v13a1 1 0 0 0 2 0V9"/><path d="M5 4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h14"/><path d="M7 8h7M7 12h7M7 16h4"/>',
  perfil: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/>',
  buscar: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  basquetbol: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3v18M5.6 5.6c3.2 3.4 3.2 9.4 0 12.8M18.4 5.6c-3.2 3.4-3.2 9.4 0 12.8"/>',
  nfl: '<path d="M4 20c-1-7 5-16 16-16 1 7-5 16-16 16z"/><path d="m9 15 6-6M10.5 11.5l2 2M12.5 9.5l2 2"/>',
  motor: '<path d="M3 14a9 9 0 0 1 18 0v2a3 3 0 0 1-3 3H9l-6-3z"/><path d="M11 13h10M11 13l-2 6"/>',
  beisbol: '<circle cx="12" cy="12" r="9"/><path d="M6 5.5c2.5 3.5 2.5 9.5 0 13M18 5.5c-2.5 3.5-2.5 9.5 0 13"/>',
};

(async () => {
  const out = path.join(__dirname, '..', '..', 'assets', 'tabs');
  const browser = await chromium.launch();
  for (const [name, body] of Object.entries(ICONS)) {
    for (const scale of [1, 2, 3, 4]) {
      const page = await browser.newPage({ viewport: { width: 24, height: 24 }, deviceScaleFactor: scale });
      await page.setContent(
        `<html><body style="margin:0;background:transparent"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg></body></html>`,
      );
      const suffix = scale === 1 ? '' : `@${scale}x`;
      await page.screenshot({ path: path.join(out, `${name}${suffix}.png`), omitBackground: true });
      await page.close();
    }
  }
  await browser.close();
})();
