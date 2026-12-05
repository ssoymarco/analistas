/* Prueba automática del rediseño v2: recorre todas las pantallas del prototipo y las revisa con cada tema y paleta.

   Uso (con el prototipo servido: cd proto && python3 -m http.server 8766):
     node v2_pruebas.js [--url http://127.0.0.1:8766/index.html] [--out carpeta] [--shots] [--todas] [--max 2500]

   Qué hace
   - Parte de cada deporte en cada «momento» y toca, pantalla por pantalla, un elemento de cada tipo (partido, pestaña,
     hoja, perfil, día o semana vecinos…) hasta no encontrar pantallas nuevas.
   - En cada pantalla y con cada combinación (oscuro × negros, claro × claros) mide:
       · contraste del texto contra su fondo real (mínimo 4.5:1; 3:1 en texto grande), comparado con la paleta actual;
       · restos de azul: fondos, textos y bordes grises que conservan tinte azul en las paletas neutras;
       · desbordes: elementos que se salen del ancho del teléfono.
   - Con cada tipografía y cada opción de cifras mide qué textos se cortan, qué filas pasan a necesitar desplazamiento y qué se
     sale del teléfono, comparado con la letra del sistema.
   - Con cada variante de la barra inferior (iPhone de vidrio, con la búsqueda en la barra, que se encoge; Android; la actual)
     comprueba que esté en todas las pantallas, que el final del contenido se pueda ver, que nada la pise y que se cumplan las
     reglas: la primera pestaña abre el cambio de deporte en el inicio y regresa al inicio desde un partido.
   - Registra cualquier error de JavaScript.
   - Con --shots guarda una tira por pantalla clave con todas las combinaciones lado a lado.
   Escribe <out>/informe.json y un resumen en la consola. Termina con código 1 si hay errores de JavaScript,
   desbordes o regresiones de contraste. */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : (process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true); };
const URL = arg('url', 'http://127.0.0.1:8766/index.html'), OUT = arg('out', path.join(require('os').tmpdir(), 'analistas-v2-pruebas')), SHOTS = !!arg('shots', false), MAX = +arg('max', 2500);

const ROOTS = [
  ['hoy', 'fb'], ['dom', 'fb'], ['sab', 'fb'], ['fbv', 'fb'], ['fbf', 'fb'],          // fbv y fbf: durante y al terminar un partido medido en vivo
  ['hoy', 'news'], ['dom', 'news'], ['hoy', 'perfil'], ['hoy', 'perfil:inv'], ['hoy', 'perfil:pro'], ['hoy', 'ob'], ['hoy', 'ob:7'],
  ['hoy', 'fbt:541'], ['hoy', 'fbt:536'], ['hoy', 'fbp:278'], ['hoy', 'fbp:730'], ['hoy', 'fbl:140'], ['hoy', 'fbl:262'], ['hoy', 'fbl:13'], ['hoy', 'fbl:2'], ['hoy', 'fbl:143'], ['hoy', 'fbq'],
  ['hoy', 'fbl:262@26220251'], ['hoy', 'fbl:39@3920240'], ['hoy', 'fbl:2@220230'], ['hoy', 'fbl:143@14320240'],          // temporadas anteriores (liga@clave): torneo de Liga MX, liga, copa con grupos y copa sin tabla
           // perfiles de fútbol: equipo completo y básico, jugador y portero, ligas y copas, búsqueda          // la bienvenida desde el inicio y desde la pantalla de avisos (el recorrido tiene tope de pasos)          // pantallas comunes; tras los dos puntos, quién entra (invitado o Titular)
  ['hoy', 'nfll:2015'], ['hoy', 'nfll:2022'],          // temporadas anteriores de la NFL: una de 17 semanas y 6 clasificados por conferencia, otra de 18 y 7
  ['hoy', 'f1c:2015'], ['hoy', 'f1c:2021'],          // temporadas anteriores de Fórmula 1: una con equipos que ya no existen y otra con carreras canceladas y medios puntos
  ['hoy', 'bbl:2015'], ['hoy', 'bbl:2020'], ['hoy', 'bbl:lmb-2021'], ['hoy', 'bbl:lmb-2025'],          // temporadas anteriores de béisbol. MLB: una con juego de comodines y un equipo con otro nombre, otra de 60 juegos y 8 clasificados por liga. LMB: una con equipos que ya no están y la más reciente
  ['hoy', 'nbal:2015'], ['hoy', 'nbal:2024'],          // temporadas anteriores de la NBA: una con tabla calculada y sin Play-In, otra con Play-In y NBA Cup
  ['hoy', 'nfl'], ['hoy', 'bk'], ['hoy', 'f1'], ['hoy', 'mio'], ['hoy', 'bb'], ['hoy', 'sig'],
  ['sab', 'f1'], ['sab', 'mio'], ['dom', 'f1'], ['dom', 'mio'], ['fin', 'f1'], ['fin', 'mio'], ['bb', 'bb'], ['bb', 'mio'],
];
/* Acciones que llevan a otra pantalla o a otro estado visible. El resto (votar, seguir, avisos, zoom) no se recorre. */
const NAV = ['go', 'nb', 'open', 'set', 'sheet', 'tab', 'ssp', 'champ', 'pick', 'menu', 'tabsw', 'filter', 'flow', 'sort'];
const DATEY = ['nf', 'bb', 'fb', 'fday', 'gp'];          // cambian de semana, de día o de Gran Premio: solo los vecinos del elegido y los saltos

/* ── Código que corre dentro de la página ── */
const inPage = () => {
  const vis = el => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  const norm = (a, v) => ['set', 'tab', 'ssp', 'champ', 'pick', 'menu', 'filter', 'sort', 'apx'].includes(a) || (a === 'fbx' && v.startsWith('f:')) ? v.replace(/\d{3,}/g, '#') : v.split(/[:=]/)[0];
  const FBX = /^(f|more|tm):|^ej:.*:2$/, APX = /^(f:|q$|qx$|gsp:|plan:|ico:Mexico$|ob:(next|skip|sys|perm:1|via:google|tsp:|more|fin))/;          // de las pantallas comunes: filtros de Noticias, su búsqueda, filtros de la búsqueda global y planes          // de fútbol, además de los días: los filtros del día y «Ver más partidos»
  window.__t = {
    sig() {
      const c = S.nav[S.nav.length - 1], ph = document.getElementById('phone'), txt = e => e.textContent.trim().replace(/\d+/g, '#').slice(0, 16);
      /* La identidad de una pantalla es lo que se ve: qué pantalla es, qué pestañas ofrece y qué tiene elegido (pestañas y
         selectores de vista; no fechas ni botones de seguir). Otro partido con las mismas pestañas no es otra pantalla. */
      const sel = [...ph.querySelectorAll('[aria-selected="true"], [aria-pressed="true"]')].filter(e => vis(e) && !e.closest('.sheet')
        && (e.hasAttribute('aria-selected') || ['set', 'tab', 'ssp', 'champ', 'pick', 'filter', 'sort'].some(a => a in e.dataset) || ('ap' in e.dataset && APX.test(e.dataset.ap)) || e.closest('.tseg,.gtabs,.seg2'))).map(txt).join('|');
      const h3 = [...ph.querySelectorAll('.blk h3, .subh')].slice(0, 7).map(e => e.textContent.trim().replace(/\d+/g, '#').slice(0, 14)).join('|');
      const sh = ph.querySelector('.sheet'), shk = S.sheet ? String(S.sheet).split(':')[0] : sh ? 'hoja' : '';
      const cu = window.V2 && V2.state.cuenta !== 'cta' ? ' ' + V2.state.cuenta : '';
      const home = S.tab === 'sig' ? 'sig:' + S.ssp : S.tab !== 'main' ? S.tab + (S.tab === 'perfil' ? cu : S.ap && S.ap.q != null ? ' buscar' : '') : S.sport, when = S.tab !== 'main' ? '' : String({nfl:S.nwk, bk:S.fday, mio:S.fday, bb:S.bbd, f1:S.gp, fb:(S.fbd || '') + (S.fbf && S.fbf !== 'all' ? ' ' + S.fbf : '') + (S.fbx && S.fbx.size ? ' +' : '')}[S.sport] || '');          // solo la fecha del deporte que se ve
      const tabs = [...ph.querySelectorAll('.gtabs > *')].map(e => e.textContent.trim().slice(0, 5)).join(',');          // una previa y un partido terminado ofrecen pestañas distintas
      const base = c ? c.k + ((c.k === 'fbl' || c.k === 'nfll' || c.k === 'champ' || c.k === 'bbl') && c.ss ? ' ' + (c.k === 'bbl' ? c.lg + ' ' : '') + c.ss : '') + (c.k === 'nba' && NB.cur() && NB.cur().season ? ' ' + NB.cur().season : '') + (c.k === 'notif' ? ' ' + c.sp : c.k === 'apt' ? cu : c.k === 'apo' ? ' ' + (c.i + 1) + (S.ob && S.ob.sys ? ' permiso' : '') + (S.ob && c.i === 3 ? ' ' + (S.ob.tsp || '') + (S.ob.more ? '+' : '') : '') : '') + (tabs ? ' [' + tabs + ']' : '') : 'inicio ' + home;          // los avisos tienen una pantalla por deporte
      const kind = base + (sel ? ' {' + sel + '}' : '') + (shk ? ' · hoja ' + shk : '') + (S.menu ? ' · menú' : '');
      const sig = shk ? ['hoja', shk, base].join(' / ') : S.menu ? ['menú', home].join(' / ')
        : (c ? [base, sel, c.k === 'nba' ? h3 : ''] : [S.moment, home, when, sel, h3]).join(' / ');          // la NBA guarda su estado en su módulo: se distingue por sus bloques
      return {sig, kind, from:c ? kind : kind + ' @' + S.moment + ' ' + when, leaf:!!(shk || S.menu)};
    },
    actions() {
      const ph = document.getElementById('phone'), out = [], seen = new Set();
      const add = (attr, key, label) => { const id = attr + '~' + key; if (!seen.has(id)) { seen.add(id); out.push({attr, key, label}); } };
      for (const a of ['go', 'nb', 'open', 'set', 'sheet', 'tab', 'ssp', 'champ', 'pick', 'menu', 'tabsw', 'filter', 'flow', 'sort'])
        ph.querySelectorAll(`[data-${a}]`).forEach(el => { if (vis(el) && !el.disabled && el.dataset[a] !== 'close') add(a, norm(a, el.dataset[a]), (el.getAttribute('aria-label') || el.textContent).trim().slice(0, 30)); });
      ph.querySelectorAll('[data-fb]').forEach(el => { if (vis(el) && !el.disabled && FBX.test(el.dataset.fb)) add('fbx', norm('fbx', el.dataset.fb), el.textContent.trim().slice(0, 30)); });
      ph.querySelectorAll('[data-ap]').forEach(el => { if (vis(el) && !el.disabled && APX.test(el.dataset.ap)) add('apx', el.dataset.ap, (el.getAttribute('aria-label') || el.textContent).trim().slice(0, 30)); });
      if (!S.nav.length && !S.sheet) for (const a of ['nf', 'bb', 'fb', 'fday', 'gp']) {
        const els = [...ph.querySelectorAll(`[data-${a}]`)].filter(el => vis(el) && (a === 'gp' || a === 'fday' || /^(wk|day):/.test(el.dataset[a])));
        const i = els.findIndex(el => el.getAttribute('aria-pressed') === 'true');
        if (i > 0) add(a, '@prev', 'anterior'); if (i >= 0 && i < els.length - 1) add(a, '@next', 'siguiente');
        els.forEach((el, n) => { if (el.closest('.jmp')) add(a, '@jmp' + [...el.parentNode.children].indexOf(el), 'salto'); });
      }
      return out;
    },
    act({attr, key}) {
      const ph = document.getElementById('phone'); let el;
      if (key[0] === '@') {
        const els = [...ph.querySelectorAll(`[data-${attr}]`)].filter(e => vis(e) && (attr === 'gp' || attr === 'fday' || /^(wk|day):/.test(e.dataset[attr])));
        const i = els.findIndex(e => e.getAttribute('aria-pressed') === 'true');
        el = key === '@prev' ? els[i - 1] : key === '@next' ? els[i + 1] : els.find(e => e.closest('.jmp') && '@jmp' + [...e.parentNode.children].indexOf(e) === key);
      } else if (attr === 'apx') el = [...ph.querySelectorAll('[data-ap]')].find(e => vis(e) && !e.disabled && e.dataset.ap === key);
      else if (attr === 'fbx') el = [...ph.querySelectorAll('[data-fb]')].find(e => vis(e) && !e.disabled && FBX.test(e.dataset.fb) && norm('fbx', e.dataset.fb) === key);
      else el = [...ph.querySelectorAll(`[data-${attr}]`)].find(e => vis(e) && !e.disabled && e.dataset[attr] !== 'close' && norm(attr, e.dataset[attr]) === key);
      if (!el) return false; el.click(); return true;
    },
    reset(moment, sport) {
      document.querySelector(`#moment [data-moment="${moment}"]`).click();
      S.sheet = null; S.menu = false; S.nav = []; S.fday = ''; S.nwk = null; S.bbd = null; S.fbd = null; S.fbf = 'all'; S.fbx = new Set(); S.sq = ''; S.ssp = 'all'; S.snap = null; S.toast = '';
      const [sp, q0] = sport.split(':'), quien = sp === 'ob' ? 'inv' : sp === 'perfil' ? q0 : ''; if (window.V2 && V2.state.cuenta !== (quien || 'cta')) V2.set('cuenta', quien || 'cta');
      if (S.ap) Object.assign(S.ap, {f:'all', q:null, gq:'', gsp:'all', plan:'y'});
      if (!window.__fo0) window.__fo0 = {fo:[...S.fo], ft:[...S.ft], fd:[...S.fd], all:S.all};          // la bienvenida sigue de verdad lo elegido: se restaura
      S.fo = new Set(__fo0.fo); S.ft = new Set(__fo0.ft); S.fd = new Set(__fo0.fd); S.all = __fo0.all; S.ob = null; S.fqe = null; S.rv = new Set();
      if (['sig', 'news', 'perfil'].includes(sp)) S.tab = sp; else if (sp === 'ob') { S.tab = 'main'; S.sport = 'fb'; S.nav = [AP.nav('apo', 'fb,bk,f1')]; ['fb2278', 'fb541', 'bk145'].forEach(k => S.ob.teams.add(k)); S.nav[0].i = +q0 || 0; S.ob.name = 'Diego'; } else if (sp === 'bbl') { const [l2, y2] = q0.includes('-') ? q0.split('-') : ['mlb', q0]; S.tab = 'main'; S.sport = 'bb'; S.nav = [{k:'bbl', lg:l2, tab:'tabla', ss:y2}]; } else if (sp === 'f1c') { S.tab = 'main'; S.sport = 'f1'; S.nav = [{k:'champ', tab:'tabla', ss:q0}]; } else if (sp === 'nfll') { S.tab = 'main'; S.sport = 'nfl'; S.nav = [{k:'nfll', id:1, tab:'tabla', ss:q0}]; } else if (sp === 'nbal') { S.tab = 'main'; S.sport = 'bk'; NB.open('league', q0); S.nav = [{k:'nba'}]; } else if (/^fb[tplq]$/.test(sp)) { S.tab = 'main'; S.sport = 'fb'; S.nav = [FB.nav(sp, q0)]; } else { S.tab = 'main'; S.sport = sp; }
      render();
    },
    /* Revisión de una pantalla con la paleta que esté puesta. */
    audit(coolMin = 5) {          // coolMin: cuánto más azul que rojo debe tener un gris para contarlo como «azulado»
      const ph = document.getElementById('phone'), pr = ph.getBoundingClientRect();
      const parse = s => { let m = s.match(/^rgba?\(([^)]+)\)/); if (m) { const p = m[1].split(/[\s,\/]+/).filter(Boolean).map(parseFloat); return [p[0], p[1], p[2], p[3] == null ? 1 : p[3]]; }
        m = s.match(/^color\(srgb ([\d.e-]+) ([\d.e-]+) ([\d.e-]+)(?: \/ ([\d.e-]+))?\)/); if (m) return [m[1] * 255, m[2] * 255, m[3] * 255, m[4] == null ? 1 : +m[4]]; return null; };
      const over = (f, b) => [0, 1, 2].map(i => f[i] * f[3] + b[i] * (1 - f[3])).concat(1);
      const lin = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
      const L = c => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
      const hex = c => '#' + [0, 1, 2].map(i => Math.round(c[i]).toString(16).padStart(2, '0')).join('');
      const bgc = new WeakMap(), opc = new WeakMap();
      const bgOf = el => {          // fondo real: se componen las capas con transparencia hasta llegar a una opaca
        if (bgc.has(el)) return bgc.get(el);
        let r;
        if (!el || el === document.documentElement) r = {c:parse(getComputedStyle(document.body).backgroundColor) || [255, 255, 255, 1], g:false};
        else { const cs = getComputedStyle(el), c = parse(cs.backgroundColor) || [0, 0, 0, 0], img = cs.backgroundImage !== 'none';
          if (c[3] >= 1 && !img) r = {c, g:false}; else { const p = bgOf(el.parentElement); r = {c:c[3] > 0 ? over(c, p.c) : p.c, g:p.g || img}; } }
        bgc.set(el, r); return r;
      };
      const opOf = el => { if (!el || el === document.documentElement) return 1; if (opc.has(el)) return opc.get(el); const o = parseFloat(getComputedStyle(el).opacity) * opOf(el.parentElement); opc.set(el, o); return o; };
      const cls = el => (el.tagName.toLowerCase() + (el.className && el.className.baseVal == null && el.className ? '.' + String(el.className).trim().split(/\s+/).slice(0, 2).join('.') : '')), where = el => { const p = el.parentElement; return (p && p !== ph ? cls(p) + ' > ' : '') + cls(el); };
      const low = {}, tint = {}, grad = {n:0};
      const cool = c => { const mx = Math.max(c[0], c[1], c[2]), mn = Math.min(c[0], c[1], c[2]); return mx - mn <= 46 && mx < 236 && c[2] - c[0] >= coolMin && c[2] >= c[1] + 1; };          // gris con tinte azul
      const note = (kind, c, el) => { if (!cool(c)) return; const k = kind + ' ' + hex(c); (tint[k] = tint[k] || {n:0, en:where(el)}).n++; };
      const tw = document.createTreeWalker(ph, NodeFilter.SHOW_TEXT); let n, texts = 0; const done = new Set();
      while ((n = tw.nextNode())) {
        if (!n.nodeValue.trim()) continue; const el = n.parentElement; if (!el || done.has(el) || !vis(el)) continue; done.add(el);
        if (el.closest('svg')) continue;          // textos dentro de gráficas: se revisan a la vista
        const cs = getComputedStyle(el), fc = parse(cs.color); if (!fc) continue; const b = bgOf(el), op = opOf(el);
        if (op < 0.05) continue; texts++;
        if (b.g) { grad.n++; continue; }
        const fg = over([fc[0], fc[1], fc[2], fc[3] * op], b.c), l1 = L(fg), l2 = L(b.c), cr = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
        const fs = parseFloat(cs.fontSize), big = fs >= 24 || (fs >= 18.66 && +cs.fontWeight >= 700), min = big ? 3 : 4.5;
        note('texto', fg, el);
        if (cr < min) { const k = where(el) + ' ' + hex(fg) + ' sobre ' + hex(b.c); (low[k] = low[k] || {n:0, cr:+cr.toFixed(2), min, fs, tx:n.nodeValue.trim().slice(0, 28)}).n++; }
      }
      const overflow = [];
      ph.querySelectorAll('*').forEach(el => {
        if (!vis(el)) return; const cs = getComputedStyle(el), c = parse(cs.backgroundColor);
        if (c && c[3] > 0 && !el.closest('svg')) note('fondo', c[3] >= 1 ? c : over(c, bgOf(el.parentElement).c), el);
        if (parseFloat(cs.borderTopWidth) > 0 || parseFloat(cs.borderBottomWidth) > 0) { const bc = parse(parseFloat(cs.borderTopWidth) > 0 ? cs.borderTopColor : cs.borderBottomColor); if (bc && bc[3] > 0) note('borde', over(bc, bgOf(el).c), el); }
        const r = el.getBoundingClientRect();
        if (r.width > 0 && (r.right > pr.right + 1.5 || r.left < pr.left - 1.5)) {          // fuera del teléfono y sin un contenedor que desplace o recorte
          let p = el.parentElement, clip = false; while (p && p !== ph) { const o = getComputedStyle(p).overflowX; if (o !== 'visible') { clip = true; break; } p = p.parentElement; }
          if (!clip && cs.position !== 'fixed') overflow.push(where(el));
        }
      });
      return {texts, low, tint, grad:grad.n, overflow:[...new Set(overflow)].slice(0, 8), docw:document.documentElement.scrollWidth - window.innerWidth};
    },
    /* Revisión de medidas con la letra que esté puesta: textos que no caben (cortados con puntos suspensivos o recortados), filas que
       pasan a necesitar desplazamiento, textos recortados a lo alto, elementos fuera del teléfono y alto total del contenido. */
    medida() {
      const ph = document.getElementById('phone'), pr = ph.getBoundingClientRect();
      const cls = el => el.tagName.toLowerCase() + (typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : ''), where = el => { const p = el.parentElement; return (p && p !== ph ? cls(p) + ' > ' : '') + cls(el); };
      const corta = {}, fila = {}, alto = {}, fuera = [];
      ph.querySelectorAll('*').forEach(el => {
        if (!vis(el) || el.closest('svg')) return; const cs = getComputedStyle(el), ox = cs.overflowX, oy = cs.overflowY;
        const own = [...el.childNodes].some(n => n.nodeType === 3 && n.nodeValue.trim()), tx = () => ' «' + el.textContent.trim().replace(/\s+/g, ' ').slice(0, 24) + '»';
        if (own && (ox === 'hidden' || ox === 'clip') && el.scrollWidth > el.clientWidth + 1) { const k = where(el) + tx(); corta[k] = (corta[k] || 0) + 1; }
        if ((ox === 'auto' || ox === 'scroll') && el.scrollWidth > el.clientWidth + 1) { const k = cls(el); fila[k] = (fila[k] || 0) + 1; }
        if (own && (oy === 'hidden' || oy === 'clip') && cs.display !== 'inline' && el.scrollHeight > el.clientHeight + 2) { const k = where(el) + tx(); alto[k] = (alto[k] || 0) + 1; }
        const r = el.getBoundingClientRect();
        if (r.width > 0 && (r.right > pr.right + 1.5 || r.left < pr.left - 1.5)) { let p = el.parentElement, clip = false; while (p && p !== ph) { if (getComputedStyle(p).overflowX !== 'visible') { clip = true; break; } p = p.parentElement; }
          if (!clip && cs.position !== 'fixed') fuera.push(where(el)); }
      });
      const sc = ph.querySelector('.scroll');
      return {corta, fila, alto, fuera:[...new Set(fuera)].slice(0, 8), h:sc ? sc.scrollHeight : 0};
    },
    /* Revisión de la barra inferior con la variante que esté puesta: que exista, que sus etiquetas quepan, que el final del contenido
       se pueda ver completo por encima de ella (cuando flota) y que «↩ Hoy» y los avisos no la pisen. */
    barra() {
      const ph = document.getElementById('phone'), tabs = ph.querySelector('.tabs'), out = {falta:0, tapado:0, choque:0, cortada:0, fuera:0, det:[]};
      if (ph.querySelector('.view.nobar')) { if (tabs) { out.choque = 1; out.det.push('la bienvenida no lleva barra'); } return out; }          // la bienvenida va sin barra, a propósito
      if (!tabs || !vis(tabs)) { out.falta = 1; out.det.push('sin barra'); return out; }
      const tr = tabs.getBoundingClientRect(), pr = ph.getBoundingClientRect(), flota = getComputedStyle(tabs).position === 'absolute', hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
      if (tr.left < pr.left - 1 || tr.right > pr.right + 1 || tr.bottom > pr.bottom + 1) { out.fuera = 1; out.det.push('barra fuera del teléfono'); }
      const btn = ph.querySelector('.v2srch'), br = btn && btn.getBoundingClientRect();
      if (br && (hit(br, tr) || br.right > pr.right + 1)) { out.choque++; out.det.push('la búsqueda pisa la barra'); }
      if (!tabs.classList.contains('v2min')) tabs.querySelectorAll('.tab').forEach(t => { if (t.scrollWidth > t.clientWidth + 1) { out.cortada++; out.det.push('etiqueta cortada: ' + t.textContent.trim().slice(0, 14)); } });
      for (const sel of ['.gotoday', '.toast']) { const el = ph.querySelector(sel); if (el && vis(el)) { const r = el.getBoundingClientRect(); if (hit(r, tr) || (br && hit(r, br))) { out.choque++; out.det.push(sel + ' pisa la barra'); } } }
      const sc = ph.querySelector('.scroll'), sheet = ph.querySelector('.sheet');
      if (sc && !sheet) { const top0 = sc.scrollTop; sc.scrollTop = sc.scrollHeight; const kids = [...sc.children].filter(vis), last = kids[kids.length - 1];
        if (last) { const lb = last.getBoundingClientRect().bottom, lim = flota ? tr.top : Math.min(tr.top, sc.getBoundingClientRect().bottom); if (lb > lim + 1.5) { out.tapado = 1; out.det.push('el final queda bajo la barra por ' + Math.round(lb - lim) + ' px'); } }
        sc.scrollTop = top0; }
      return out;
    },
  };
};

(async () => {
  fs.mkdirSync(OUT, {recursive:true});
  const browser = await chromium.launch(), page = await browser.newPage({viewport:{width:1100, height:940}, deviceScaleFactor:1, colorScheme:'dark'});
  const errs = []; let where = 'carga';
  page.on('pageerror', e => errs.push({where, e:String(e)})); page.on('console', m => { if (m.type() === 'error') errs.push({where, e:m.text()}); });
  await page.goto(URL); await page.waitForSelector('#phone .tabs', {timeout:20000});
  await page.waitForFunction(() => typeof FB === 'undefined' || !FB.ready() || (!!FB.x.F.TM && FB.x.ico !== 0), null, {timeout:30000}).catch(() => {});          // los perfiles de fútbol llegan en un segundo archivo
  await page.waitForFunction(() => typeof V2 === 'object' && typeof NB === 'object');
  await page.evaluate(() => typeof FBH === 'object' && FB.ready() ? Promise.all(['262', '39', '2', '143'].map(FBH.need)) : null);
  await page.evaluate(() => typeof BKH === 'object' ? Promise.all(['2015', '2024'].map(BKH.need)) : null);
  await page.evaluate(() => typeof BBH === 'object' ? Promise.all([['mlb', '2015'], ['mlb', '2020'], ['lmb', '2021'], ['lmb', '2025'], ['lmp', '2025'], ['lmp', '2020']].map(x => BBH.need(x[0], x[1]))) : null);
  await page.evaluate(() => typeof F1H === 'object' ? Promise.all(['2015', '2021'].map(F1H.need)) : null);
  await page.evaluate(() => typeof NFH === 'object' ? Promise.all(['2015', '2022'].map(NFH.need)) : null);          // las temporadas anteriores se piden al elegirlas: aquí se traen antes de empezar
  await page.evaluate(inPage); await page.waitForTimeout(600);          // el módulo de la NBA carga su temporada aparte
  await page.addStyleTag({content:'*,*::before,*::after{transition:none !important;animation:none !important}'});          // se mide el estado final, no a media animación
  await page.evaluate(() => Promise.all([...document.fonts].map(f => f.load().catch(() => null))));          // todas las fuentes cargadas antes de medir
  /* Colores: la paleta anterior (referencia) y la decidida, en oscuro y en claro; con --todas, las que se compararon en el paso 1.
     Letras: cada tipografía con cada opción de cifras; la referencia es la del sistema con cifras normales. */
  const COMBOS = await page.evaluate(todas => todas ? [...V2.negros.map(p => ['negro', p]), ...V2.claros.map(p => ['claro', p])] : [['negro', 'actual'], ['negro', V2.decidido.negro], ['claro', 'actual'], ['claro', V2.decidido.claro]], !!arg('todas', false));
  const LETRAS = await page.evaluate(() => V2.letras.flatMap(l => V2.cifras.map(c => [l, c]))), DEF = await page.evaluate(() => [V2.state.letra, V2.state.cifras]), BASE = LETRAS[0].join('+');
  const BARRAS = await page.evaluate(() => V2.barras), BDEF = await page.evaluate(() => [V2.state.plat, V2.state.barra, V2.state.buscar, V2.state.bajar]);
  const ponBarra = c => page.evaluate(([plat, barra, buscar, bajar]) => { V2.set('plat', plat); V2.set('barra', barra); V2.set('buscar', buscar); V2.set('bajar', bajar); }, c);
  /* Comportamiento de la barra: las reglas ya decididas se cumplen con cada variante. */
  const reglas = [];
  const irA = async y => { await page.evaluate(y => { document.querySelector('#phone .scroll').scrollTop = y; }, y); await page.waitForTimeout(90); };          // desplaza la lista y espera a que la página reaccione
  for (const c of BARRAS) { const nombre = c.join(' '), mal = m => reglas.push(nombre + ': ' + m);
    await ponBarra(c); await page.evaluate(() => __t.reset('hoy', 'nfl')); await page.waitForTimeout(60);
    await page.click('#phone .tabs [data-tabsw]'); if (await page.evaluate(() => S.sheet) !== 'sports') mal('tocar la primera pestaña en el inicio no abrió el cambio de deporte');
    await page.evaluate(() => { S.sheet = null; render(); document.querySelector('#phone [data-go^="nflg"]').click(); }); await page.waitForTimeout(60);
    if (!(await page.evaluate(() => !!document.querySelector('#phone .tabs') && S.nav.length === 1))) mal('dentro de un partido no está la barra');
    await page.click('#phone .tabs [data-tabsw]'); if (await page.evaluate(() => S.nav.length || S.sheet)) mal('dentro de un partido, la primera pestaña no regresó al inicio');
    if (c[2] === 'barra') { await page.evaluate(() => __t.reset('bb', 'bb')); await page.waitForTimeout(60);
      if (await page.evaluate(() => { const h = document.querySelector('#phone .hdr .rbtn[aria-label^="Buscar"]'); return !document.querySelector('#phone .v2srch') || (h && h.getClientRects().length > 0); })) mal('la búsqueda no pasó del encabezado a la barra');
      else { await page.click('#phone .v2srch'); if (await page.evaluate(() => (S.nav[S.nav.length - 1] || {}).k) !== 'bbq') mal('la búsqueda de la barra no abrió el buscador de béisbol'); } }
    if (c[3] === 'chica') { await page.evaluate(() => __t.reset('hoy', 'nfl')); await page.waitForTimeout(60);
      const box = await page.locator('#phone .scroll').first().boundingBox(); await page.mouse.move(box.x + 150, box.y + 200);
      await irA(120); await irA(260);
      const chica = await page.evaluate(() => { const t = document.querySelector('#phone .tabs'), b = document.querySelector('#phone .v2srch'); return [t.classList.contains('v2ch'), t.offsetHeight, t.querySelectorAll('.tab').length, [...t.querySelectorAll('.tab')].every(x => x.getClientRects().length && x.offsetWidth > 30), b ? b.offsetWidth : 0]; });
      if (!chica[0] || chica[1] >= 60) mal('al bajar no se hizo más pequeña'); if (chica[2] !== 4 || !chica[3]) mal('más pequeña, pero no conserva sus cuatro pestañas');
      await page.locator('#phone .tabs [data-tabsw]').click(); if (await page.evaluate(() => S.sheet) !== 'sports') mal('con la barra más pequeña, la primera pestaña no abrió el cambio de deporte');
      await page.evaluate(() => { S.sheet = null; render(true); }); await page.waitForTimeout(60); await page.mouse.move(box.x + 160, box.y + 230); await page.waitForTimeout(40);          // el teléfono se redibujó: el puntero vuelve a entrar
      await irA(340); await irA(240);
      if (await page.evaluate(() => document.querySelector('#phone .tabs').classList.contains('v2ch'))) mal('al subir no volvió a su tamaño'); }
    if (c[3] === 'encoge') { await page.evaluate(() => __t.reset('hoy', 'nfl')); await page.waitForTimeout(60);
      const box = await page.locator('#phone .scroll').first().boundingBox(); await page.mouse.move(box.x + 150, box.y + 200);
      await irA(120); await irA(260);
      if (!(await page.evaluate(() => document.querySelector('#phone .tabs').classList.contains('v2min')))) mal('al bajar no se encogió');
      const anchos = await page.evaluate(() => new Promise(ok => { render(true); const w = []; let n = 0; const f = () => { w.push(document.querySelector('#phone .tabs').getBoundingClientRect().width); if (++n < 14) requestAnimationFrame(f); else ok(w); }; requestAnimationFrame(f); }));
      if (Math.max(...anchos) > 80) mal('al redibujar la pantalla, la barra encogida se abre y se vuelve a cerrar (parpadeo)');
      await page.mouse.move(box.x + 150, box.y + 200); await page.waitForTimeout(40);
      await page.locator('#phone .tabs').click({position:{x:20, y:20}}); await page.waitForTimeout(80);
      if (await page.evaluate(() => document.querySelector('#phone .tabs').classList.contains('v2min') || S.sheet)) mal('tocar la barra encogida no la abrió (o abrió otra cosa)');
      await irA(340); await irA(240);
      if (await page.evaluate(() => document.querySelector('#phone .tabs').classList.contains('v2min'))) mal('al subir no volvió a abrirse'); }
  }
  await ponBarra(BDEF);
  const visited = new Map(), queue = [];
  const goto = async (root, steps) => { await page.evaluate(([m, s]) => __t.reset(m, s), root); for (const st of steps) { const ok = await page.evaluate(a => __t.act(a), st); if (!ok) return false; } return true; };
  const kinds = new Set(), tried = new Set();
  const visit = async (root, steps) => {
    const {sig, kind, from, leaf} = await page.evaluate(() => __t.sig()); if (visited.has(sig) || visited.size >= MAX) return;
    where = sig; const rec = {sig, kind, root, steps:steps.map(s => s.attr + ':' + s.key), res:{}, med:{}}; visited.set(sig, rec);
    for (const [l, c] of LETRAS) { await page.evaluate(([l, c]) => { V2.set('letra', l); V2.set('cifras', c); }, [l, c]); rec.med[l + '+' + c] = await page.evaluate(() => __t.medida()); }
    await page.evaluate(([l, c]) => { V2.set('letra', l); V2.set('cifras', c); }, DEF);
    rec.bar = {}; for (const c of BARRAS) { await ponBarra(c); rec.bar[c.join(' ')] = await page.evaluate(() => __t.barra()); }
    await ponBarra(BDEF);
    for (const [k, p] of COMBOS) { await page.evaluate(([k, p]) => V2.set(k, p), [k, p]); rec.res[k + ':' + p] = await page.evaluate(m => __t.audit(m), p === 'ios' ? 9 : 5); }          // los grises de iOS llevan una pizca de azul a propósito
    if (SHOTS && !kinds.has(kind)) {          // una captura por tipo de pantalla, con todas las combinaciones
      const n = String(visited.size).padStart(3, '0'), dir = path.join(OUT, 'pantallas'); fs.mkdirSync(dir, {recursive:true});
      await page.waitForLoadState('networkidle').catch(() => {});
      for (const [k, p] of COMBOS) { await page.evaluate(([k, p]) => V2.set(k, p), [k, p]); await page.locator('#phone').screenshot({path:path.join(dir, `${n}-${k}-${p}.png`)}); }
      rec.shot = n;
    }
    kinds.add(kind);
    if (leaf) return;          // con una hoja o el menú abiertos se revisa la pantalla, pero no se sigue navegando desde ahí
    const acts = await page.evaluate(() => __t.actions());
    const dated = steps.filter(s => DATEY.includes(s.attr)).length;
    for (const a of acts) {          // cada tipo de acción se prueba una vez por tipo de pantalla: tocar otro partido igual no enseña nada nuevo
      const id = from + ' | ' + a.attr + '~' + a.key; if (tried.has(id) || (DATEY.includes(a.attr) && dated >= 1) || steps.length >= 7) continue;
      tried.add(id); queue.push({root, steps:[...steps, a]}); }
    if (visited.size % 50 === 0) console.error(`… ${visited.size} pantallas, ${queue.length} por probar`);
  };
  for (const root of ROOTS) { await goto(root, []); await visit(root, []); }
  while (queue.length && visited.size < MAX) { const {root, steps} = queue.shift(); if (!(await goto(root, steps))) continue; await visit(root, steps); }

  /* ── Informe ── */
  const recs = [...visited.values()], sum = {}, regress = {}, tints = {}, overflow = [], base = {negro:'negro:actual', claro:'claro:actual'};
  for (const r of recs) for (const [combo, a] of Object.entries(r.res)) {
    const s = sum[combo] = sum[combo] || {pantallas:0, textos:0, bajos:0, tiposBajos:new Set(), sobreDegradado:0}; s.pantallas++; s.textos += a.texts; s.sobreDegradado += a.grad;
    const b = r.res[base[combo.split(':')[0]]];
    for (const [k, v] of Object.entries(a.low)) { s.bajos += v.n; s.tiposBajos.add(k.split(' #')[0]);
      const sel = k.split(' #')[0], was = Object.keys(b.low).some(x => x.split(' #')[0] === sel);
      if (!was && b !== a) { const g = regress[combo] = regress[combo] || {}; (g[k] = g[k] || {n:0, cr:v.cr, min:v.min, tx:v.tx, en:r.sig}).n += v.n; } }
    if (!/actual$/.test(combo)) for (const [k, v] of Object.entries(a.tint)) { const g = tints[combo] = tints[combo] || {}; (g[k] = g[k] || {n:0, en:v.en, pantalla:r.sig}).n += v.n; }
    if (a.overflow.length || a.docw > 0) overflow.push({combo, sig:r.sig, els:a.overflow, docw:a.docw});
  }
  for (const s of Object.values(sum)) s.tiposBajos = s.tiposBajos.size;
  /* Letras: contra la del sistema con cifras normales, qué se corta de más (o de menos), qué filas pasan a desplazarse y cuánto crece el contenido. */
  const letras = {}, nuevos = {}; let fueraN = 0;
  for (const r of recs) { const b0 = r.med[BASE];
    for (const [combo, m] of Object.entries(r.med)) {
      const t = letras[combo] = letras[combo] || {cortados:0, 'cortados nuevos':0, 'dejan de cortarse':0, 'filas que se desplazan (nuevas)':0, 'recortes a lo alto (nuevos)':0, 'fuera del teléfono':0, h:0, h0:0};
      const n = o => Object.values(o).reduce((a, x) => a + x, 0), mas = (o, o0) => Object.keys(o).filter(k => !(k.split(' «')[0] in Object.fromEntries(Object.keys(o0).map(x => [x.split(' «')[0], 1]))));
      t.cortados += n(m.corta); t['dejan de cortarse'] += mas(b0.corta, m.corta).length; t.h += m.h; t.h0 += b0.h; t['fuera del teléfono'] += m.fuera.length; fueraN += m.fuera.length;
      for (const [campo, etiqueta] of [['corta', 'cortados nuevos'], ['fila', 'filas que se desplazan (nuevas)'], ['alto', 'recortes a lo alto (nuevos)']]) for (const k of mas(m[campo], b0[campo])) { t[etiqueta]++;
        const g = nuevos[combo] = nuevos[combo] || {}, id = etiqueta.split(' ')[0] + ' · ' + k; (g[id] = g[id] || {n:0, en:r.kind}).n++; }
      if (m.fuera.length) { const g = nuevos[combo] = nuevos[combo] || {}; for (const k of m.fuera) (g['fuera · ' + k] = g['fuera · ' + k] || {n:0, en:r.kind}).n++; }
    } }
  for (const t of Object.values(letras)) { t['alto del contenido'] = (t.h0 ? ((t.h / t.h0 - 1) * 100).toFixed(1) : '0') + ' %'; delete t.h; delete t.h0; }
  const nreg = Object.values(regress).reduce((n, g) => n + Object.keys(g).length, 0);
  /* Barra inferior: con cada variante, en cuántas pantallas falta, tapa el final, choca con «↩ Hoy» o un aviso, o corta una etiqueta. */
  const barras = {}, barrasDet = {}; let barraMal = 0;
  for (const r of recs) for (const [combo, a] of Object.entries(r.bar || {})) {
    const t = barras[combo] = barras[combo] || {pantallas:0, 'sin barra':0, 'final tapado':0, choques:0, 'etiquetas cortadas':0, 'fuera del teléfono':0};
    t.pantallas++; t['sin barra'] += a.falta; t['final tapado'] += a.tapado; t.choques += a.choque; t['etiquetas cortadas'] += a.cortada; t['fuera del teléfono'] += a.fuera;
    barraMal += a.falta + a.tapado + a.choque + a.cortada + a.fuera;
    for (const d of a.det) { const g = barrasDet[combo] = barrasDet[combo] || {}; (g[d] = g[d] || {n:0, en:r.kind}).n++; }
  }
  fs.writeFileSync(path.join(OUT, 'informe.json'), JSON.stringify({pantallas:recs.length, errores:errs, resumen:sum, regresiones:regress, tintes:tints, desbordes:overflow, letras, letrasDetalle:nuevos, barras, barrasDetalle:barrasDet, reglas, tipos:[...kinds], lista:recs.map(r => ({tipo:r.kind, sig:r.sig, raiz:r.root.join(' '), pasos:r.steps, captura:r.shot}))}, null, 1));
  console.log(`Pantallas recorridas: ${recs.length} de ${kinds.size} tipos${visited.size >= MAX ? ' (tope alcanzado)' : ''} · errores de JavaScript: ${errs.length} · desbordes: ${overflow.length} · regresiones de contraste: ${nreg}`);
  console.table(sum);
  for (const [c, g] of Object.entries(regress)) { console.log('Regresiones de contraste en ' + c); console.table(Object.entries(g).sort((a, b) => b[1].n - a[1].n).slice(0, 25).map(([k, v]) => ({que:k.slice(0, 80), veces:v.n, cr:v.cr, min:v.min, texto:v.tx}))); }
  for (const [c, g] of Object.entries(tints)) { console.log('Grises con tinte azul que quedan en ' + c); console.table(Object.entries(g).sort((a, b) => b[1].n - a[1].n).slice(0, 25).map(([k, v]) => ({color:k, veces:v.n, en:v.en.slice(0, 60)}))); }
  if (errs.length) console.log('Errores:', errs.slice(0, 10)); if (overflow.length) console.log('Desbordes:', JSON.stringify(overflow.slice(0, 10), null, 1));
  console.log('Letras (referencia: ' + BASE + ')'); console.table(letras);
  for (const [c, g] of Object.entries(nuevos)) if (/\+igual$/.test(c)) { console.log('Lo que cambia con ' + c); console.table(Object.entries(g).sort((a, b) => b[1].n - a[1].n).slice(0, 14).map(([k, v]) => ({que:k.slice(0, 92), pantallas:v.n, en:v.en.slice(0, 34)}))); }
  console.log('Barra inferior (teléfono, barra, búsqueda, al bajar)'); console.table(barras);
  for (const [c, g] of Object.entries(barrasDet)) { console.log('Detalle de ' + c); console.table(Object.entries(g).sort((a, b) => b[1].n - a[1].n).slice(0, 12).map(([k, v]) => ({que:k.slice(0, 70), pantallas:v.n, en:v.en.slice(0, 40)}))); }
  console.log('Reglas de la barra: ' + (reglas.length ? reglas.length + ' sin cumplir' : 'todas se cumplen con las ' + BARRAS.length + ' variantes')); if (reglas.length) console.log(reglas.join('\n'));
  await browser.close();
  process.exit(errs.length || overflow.length || nreg || fueraN || barraMal || reglas.length ? 1 : 0);
})();
