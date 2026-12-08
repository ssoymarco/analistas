/* Imagen vertical (1080 × 1920) de cada tarjeta para compartir. Se dibuja en el propio teléfono, sin servidor.
   Cada tarjeta entrega una descripción corta (título, cifra grande, filas, escudos) y aquí se pinta con un
   mismo diseño: colores del equipo, la marca arriba y la invitación a bajar la app abajo. */
window.Cartel = (function () {
  const W = 1080, H = 1920, M = 84;
  const CIFRA = '"Barlow Condensed", "Arial Narrow", sans-serif', TEXTO = 'Geist, system-ui, -apple-system, sans-serif';
  const cache = {};
  function img(src) {
    if (!src) return Promise.resolve(null);
    return cache[src] || (cache[src] = new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; }));
  }
  function ajusta(x, txt, fuente, tam, ancho, min) {
    do { x.font = fuente.replace('%', tam); if (x.measureText(txt).width <= ancho) break; tam -= 4; } while (tam > (min || 30));
    return tam;
  }
  function renglones(x, txt, ancho) {
    const out = []; let l = '';
    txt.split(' ').forEach((p) => { const t = l ? l + ' ' + p : p; if (x.measureText(t).width > ancho && l) { out.push(l); l = p; } else l = t; });
    if (l) out.push(l); return out;
  }
  function caja(x, a, b, w, h, r) { x.beginPath(); x.roundRect ? x.roundRect(a, b, w, h, r) : x.rect(a, b, w, h); }
  function contenido(x, i, a, b, lado, redondo) {
    if (!i) return;
    const r = Math.min(lado / i.width, lado / i.height), w = i.width * r, h = i.height * r;
    if (redondo) { x.save(); x.beginPath(); x.arc(a + lado / 2, b + lado / 2, lado / 2, 0, 7); x.clip(); const k = Math.max(lado / i.width, lado / i.height); x.drawImage(i, a + (lado - i.width * k) / 2, b, i.width * k, i.height * k); x.restore(); return; }
    x.drawImage(i, a + (lado - w) / 2, b + (lado - h) / 2, w, h);
  }

  async function dibuja(d, canvas) {
    const c = canvas || document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d');
    try { await Promise.all([document.fonts.load('800 120px "Barlow Condensed"'), document.fonts.load('700 40px Geist'), document.fonts.load('500 40px Geist'), document.fonts.load('800 40px Geist')]); } catch (e) { /* usa la letra del sistema */ }
    const [marca, ...imgs] = await Promise.all([img(window.RECAP.brand), ...(d.logos || []).map(img), ...(d.rows || []).map((r) => img(r.img))]);
    const nl = (d.logos || []).length, logos = imgs.slice(0, nl), rimgs = imgs.slice(nl);
    // fondo
    x.fillStyle = '#05070d'; x.fillRect(0, 0, W, H);
    const g1 = x.createRadialGradient(120, 260, 0, 120, 260, 1150); g1.addColorStop(0, d.c[0]); g1.addColorStop(1, 'rgba(0,0,0,0)');
    x.globalAlpha = 0.82; x.fillStyle = g1; x.fillRect(0, 0, W, H);
    const g2 = x.createRadialGradient(1000, 1650, 0, 1000, 1650, 1050); g2.addColorStop(0, d.c[1]); g2.addColorStop(1, 'rgba(0,0,0,0)');
    x.globalAlpha = 0.62; x.fillStyle = g2; x.fillRect(0, 0, W, H); x.globalAlpha = 1;
    const sombra = x.createLinearGradient(0, 0, 0, H); sombra.addColorStop(0, 'rgba(5,7,13,.45)'); sombra.addColorStop(0.25, 'rgba(5,7,13,0)'); sombra.addColorStop(0.7, 'rgba(5,7,13,.1)'); sombra.addColorStop(1, 'rgba(5,7,13,.82)');
    x.fillStyle = sombra; x.fillRect(0, 0, W, H);
    x.fillStyle = 'rgba(255,255,255,.05)'; for (let a = 0; a < W; a += 26) for (let b = (a / 26 % 2) * 13; b < 760; b += 26) { x.globalAlpha = Math.max(0, 1 - b / 760); x.beginPath(); x.arc(a, b, 2.4, 0, 7); x.fill(); } x.globalAlpha = 1;
    // marca
    if (marca) contenido(x, marca, M, 78, 104);
    x.textBaseline = 'alphabetic'; x.fillStyle = '#f6f4ee'; x.font = '800 30px ' + TEXTO; x.letterSpacing = '5px';
    x.fillText('ANALISTAS', M + 124, 126); x.fillStyle = '#ffd93b'; x.fillText('SPORTS RECAP 2026', M + 124, 166); x.letterSpacing = '0px';
    if (d.name) { x.textAlign = 'right'; x.fillStyle = 'rgba(246,244,238,.7)'; x.font = '600 32px ' + TEXTO; x.fillText('de ' + d.name, W - M, 146); x.textAlign = 'left'; }
    let y = 330;
    // un solo escudo o foto: grande, a la derecha del título
    const unico = logos.length === 1 && logos[0], hueco = unico ? 300 : 0;
    if (unico) {
      const g = x.createRadialGradient(W - M - 135, 385, 0, W - M - 135, 385, 200); g.addColorStop(0, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.fillRect(W - M - 340, 180, 410, 410); contenido(x, logos[0], W - M - 270, 250, 270, d.redondo);
    }
    // encabezado
    if (d.kick) { x.fillStyle = '#ffd93b'; x.font = '800 36px ' + TEXTO; x.letterSpacing = '6px'; x.fillText(d.kick.toUpperCase(), M, y); x.letterSpacing = '0px'; y += 34; }
    if (d.title) {
      let tam = d.big ? 124 : 150; x.font = `800 ${tam}px ${CIFRA}`;
      let ls = renglones(x, d.title.toUpperCase(), W - 2 * M - hueco);
      while ((ls.length > 3 || ls.some((l) => x.measureText(l).width > W - 2 * M - hueco)) && tam > 64) { tam -= 8; x.font = `800 ${tam}px ${CIFRA}`; ls = renglones(x, d.title.toUpperCase(), W - 2 * M - hueco); }
      x.fillStyle = '#f6f4ee'; ls.forEach((l) => { y += tam * 0.93; x.fillText(l, M, y); }); y += 30;
    }
    if (unico) y = Math.max(y, 560);
    // varios escudos en fila
    if (logos.length > 1) {
      const lado = Math.min(170, (W - 2 * M - (logos.length - 1) * 26) / logos.length); y += 16;
      logos.forEach((i, k) => contenido(x, i, M + k * (lado + 26), y, lado));
      y += lado + 44;
    }
    const filas = d.rows || [], pie = d.foot ? 1548 : 1630;
    // cifra grande
    if (d.big) {
      const tam = ajusta(x, d.big.v, `800 %px ${CIFRA}`, Math.min(d.big.tam || 400, filas.length > 4 ? 300 : 420), W - 2 * M, 160);
      x.fillStyle = d.big.color || '#f6f4ee'; x.font = `800 ${tam}px ${CIFRA}`; y += tam * 0.8; x.fillText(d.big.v, M - 8, y);
      if (d.big.k) { x.fillStyle = 'rgba(246,244,238,.82)'; x.font = '600 42px ' + TEXTO; renglones(x, d.big.k, W - 2 * M).slice(0, 2).forEach((l) => { y += 56; x.fillText(l, M, y); }); }
      y += 46;
    }
    // filas: reparten el espacio que queda
    const alto = Math.min(filas.length <= 3 ? 190 : filas.length <= 5 ? 150 : 128, Math.max(74, (pie - y) / Math.max(1, filas.length)));
    filas.forEach((r, k) => {
      const b = y + k * alto; if (b + alto > pie + 6) return;
      x.fillStyle = 'rgba(255,255,255,.2)'; x.fillRect(M, b, W - 2 * M, 2);
      let a = M; if (rimgs[k]) { const li = alto * .56; contenido(x, rimgs[k], M, b + (alto - li) / 2, li); a += li + 24; }
      x.textAlign = 'right'; x.fillStyle = r.color || '#f6f4ee'; x.font = `800 ${Math.min(92, Math.round(alto * .54))}px ${CIFRA}`;
      const rw = r.r ? x.measureText(r.r).width : 0; if (r.r) x.fillText(r.r, W - M, b + alto * .68);
      x.textAlign = 'left'; x.fillStyle = '#f6f4ee';
      const tam = ajusta(x, r.l, `600 %px ${TEXTO}`, Math.min(56, Math.round(alto * (r.s ? .34 : .38))), W - M - a - rw - 30, 24); x.font = `600 ${tam}px ${TEXTO}`;
      x.fillText(r.l, a, b + (r.s ? alto * .47 : alto * .64));
      if (r.s) { x.fillStyle = 'rgba(246,244,238,.62)'; x.font = `500 ${Math.min(34, Math.round(alto * .23))}px ${TEXTO}`; x.fillText(r.s, a, b + alto * .79); }
    });
    if (filas.length) { const fin = y + Math.min(filas.length, Math.floor((pie + 6 - y) / alto)) * alto; x.fillStyle = 'rgba(255,255,255,.2)'; x.fillRect(M, fin, W - 2 * M, 2); }
    if (d.foot) { x.fillStyle = 'rgba(246,244,238,.5)'; x.font = '500 26px ' + TEXTO; renglones(x, d.foot, W - 2 * M).slice(0, 2).forEach((l, k) => x.fillText(l, M, 1606 + k * 34)); }
    // invitación
    x.fillStyle = '#ffd93b'; caja(x, M, 1680, W - 2 * M, 156, 40); x.fill();
    x.fillStyle = '#111'; x.font = '800 46px ' + TEXTO; x.fillText('Haz el tuyo en la app Analistas', M + 44, 1748);
    x.font = '600 34px ' + TEXTO; x.fillStyle = 'rgba(17,17,17,.78)'; x.fillText('Bájala gratis: get.analistasapp.com', M + 44, 1802);
    return c;
  }
  return { dibuja, img };
})();
