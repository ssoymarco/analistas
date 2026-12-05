# Rediseño de la versión 2: decisiones y avance

Punto de partida: `docs/V2_REDISENO_BRIEF.md`. Reglas comunes: `docs/MULTIDEPORTE_GUIA.md`. Aquí se anota lo que se
decide y lo que se verifica, un paso a la vez. Rama de trabajo: `claude/dazzling-shannon-410m7a` (parte de
`claude/cool-bell-nyd6gk`, que ya contiene `claude/great-lamport-j0n0sz`).

Última actualización: 3-dic-2026.

## Estado

| Paso | Qué | Estado |
| --- | --- | --- |
| 0 | Inventario visual y verificación de Liquid Glass | Hecho |
| 1 | Negro del modo oscuro (y tema claro parejo) | **Decidido: Gris iOS y claro neutro** |
| 2 | Tipografía | **Decidido: Geist con cifras condensadas** |
| 3 | Barra inferior, botones, hojas y menú de deportes: vidrio en iOS, Material 3 en Android | **Decidido** |
| 4 | Fútbol dentro del prototipo, rediseñado | **En el prototipo, por confirmar: inicio, partido, vivo con índice de presión, perfiles (equipo, jugador, liga, cuadros), búsqueda y selector de temporadas anteriores (3-dic-2026; falta en los demás deportes)** |
| 5 | Pantallas comunes: Noticias, Perfil, Racha, Hazte Titular, búsqueda global, bienvenida e ícono de la app | **En el prototipo, completo; por confirmar** |
| 6 | Live Activities por deporte | Pendiente |
| 7 | Notificaciones: tabla de reglas y prueba con partidos grabados (ver «Notificaciones: cómo funcionan hoy y cuándo se prueban») | **Tabla de reglas aprobada con cambios (`docs/NOTIFICACIONES_REGLAS.md`, 3-dic-2026). Prueba de fútbol hecha (16 partidos, 18 teléfonos de mentira): 827 de 1,073 avisos tal cual; lo demás cayó en 13 pendientes anotados, siete de ellos nuevos (H14 a H20).** El dueño aprobó arreglar seis en el servidor: H14 a H17 y H20 quedaron arreglados en la rama y H18 a medias, **sin publicar en producción**. El resto va en el plan de construcción |
| 8 | Plan de construcción | **Aprobado por el dueño (3-dic-2026)**; ver «Plan de construcción». Fase 0 en curso en `claude/kind-bell-sp4xrr` |

## Plan de construcción (aprobado por el dueño, 3-dic-2026)

Rama de la versión 2: `claude/kind-bell-sp4xrr` (nace de `claude/dazzling-shannon-410m7a`). Avance de la fase 0 y
cómo se compila la app de pruebas: `docs/V2_CONSTRUCCION.md`.

**Cómo se construye**
- Misma app y mismo repositorio. Se conserva lo que funciona por dentro (cuenta, favoritos, avisos, compras, datos de
  fútbol) y se construye de nuevo lo que se ve, portando del prototipo los cálculos ya probados.
- **App de pruebas aparte, «Analistas Beta»**: identificador e ícono propios (se instala junto a la de la tienda) y
  canal de actualizaciones propio (`beta`), que no llega a los usuarios de producción.
- Un interruptor remoto por deporte. Se queda Expo 54 para la 2.0.

| Fase | Qué |
| --- | --- |
| 0 | Base: colores «Gris iOS» y claro «Neutro», Geist con cifras condensadas, barra inferior nativa (vidrio en iPhone, Material 3 en Android) y la app de pruebas |
| 1 | Cascarón común: menú «Cambiar de deporte», hojas, encabezado, calendario, tarjeta de partido, «↩ Hoy», Favoritos, Siguiendo, búsqueda |
| 2 | Fútbol rediseñado: inicio, partido, perfiles, temporadas anteriores (va primero: es el único con servidor) |
| 3 | Pantallas comunes: Noticias, Perfil, Racha, Hazte Titular, bienvenida, ícono |
| 4 | Deportes nuevos, servidor y pantallas de cada uno: NBA, NFL, Motor, béisbol; cada uno con su interruptor |
| 5 | Avisos: pendientes de fútbol (H1 a H5, H7, H11, H12, H18, H19), avisos de cada deporte, Modo Estadio y Modo Rival |
| 6 | Live Activities por deporte (primero sus maquetas en el prototipo) |
| 7 | Pruebas con personas (TestFlight y Google Play interna) y publicación |

**Decidido por el dueño (3-dic-2026)**
- **Datos de la Beta: el mismo proyecto de Firebase que producción.** Los datos de deportes se comparten solo para
  leer; lo nuevo de la cuenta se guarda en campos nuevos para no afectar a la 1.5.
- **Qué entra en la 2.0:** fases 0 a 3 más NBA y NFL. Motor y béisbol se encienden con su interruptor al volver su
  temporada (febrero y marzo de 2027).

**Cuidados**
- Nada se publica en producción ni se despliega al servidor sin permiso del dueño. Los arreglos de avisos H14 a H20
  siguen en la rama sin publicar.
- La cuenta de fútbol del proveedor es la de producción (7,500 consultas al día). La Beta lee lo que el servidor ya
  guarda; no se descarga nada del proveedor sin avisar.
- Los planes de los deportes nuevos vencen el 2-ene-2027 y la fase 4 los necesita vigentes.

## Decisiones del dueño

- **Correcciones del 3-dic-2026 (segunda tanda):**
  - Fuera «El partido en una línea» en todos los deportes (fútbol, básquetbol, NFL, béisbol; también la versión en vivo
    «El partido ahora» / «Ahora mismo»). En Motor quedó «La carrera»; por confirmar.
  - **Nunca se nombra al proveedor de datos en pantalla.** Se reescribieron unos 50 textos de todos los deportes
    (notas, pies de gráfica y avisos); la regla quedó en la guía y en su lista de comprobación.
  - **Alineación probable:** sin alineación confirmada se muestra la última de cada equipo, marcada «Sin confirmar»,
    con su fecha. La app ya tenía los textos (`lineup.probable`, `lineup.availableSoon`) pero hoy solo usa el segundo.
    En la app sale de una llamada por equipo (`fixtures?team=…&last=1` y su alineación). En el prototipo se bajó para
    34 equipos (`fb_fetch.py probable`, 36 llamadas) y va en `fb.json` como `XI`; las copas menores siguen sin ella.
  - **Seguir y Modo Rival se excluyen** (como en `FavoritesContext.tsx` de la app): la hoja lo avisa si ya lo sigues.
  - **Remates:** la barra ya no lleva números sueltos; debajo va «4 al arco · 8 desviados · 3 tapados por un defensa».
  - **Minuto a minuto:** los datos secundarios del local quedaban a la izquierda por una regla ajena (`.tx small`).
- **Respuestas a la tabla de notificaciones** (3-dic-2026, cuarta tanda). Además de la tabla: el **destello del gol
  queda más discreto** (sin globo «GOL»; el número salta menos y lleva 8 s la pastilla con el color del equipo, igual en
  la tarjeta y en el marcador grande) y se **quita el resumen «La carrera»** del Gran Premio en Fórmula 1.
- **Destello de gol en fútbol** (3-dic-2026, tercera tanda). El destello del marcador estaba decidido para todos los
  deportes pero el prototipo no lo dibujaba en ninguno (tampoco la app). En fútbol: al subir el marcador de un partido
  en vivo, el número de quien anotó salta; en las tarjetas lleva 8 s una pastilla con el color del equipo y en el partido
  un globo «GOL». Se ve con el momento nuevo «Mié 2 dic · 13:24 · a segundos de un gol». En la app sale de comparar el
  marcador anterior con el nuevo en cada lectura; con movimiento reducido no hay salto, solo el color.
- **Parpadeo de la barra encogida** (3-dic-2026): al redibujar la pantalla (tocar una gráfica o un filtro) la barra nacía
  abierta y se volvía a encoger. Ahora nace encogida, sin transición; la prueba automática lo vigila.
- **Modo oscuro: «Gris iOS»** (2-dic-2026). El dueño dejó la elección a Claude («te dejo a ti elegir el mejor»): fondo
  `#000000`, superficie `#141415`, tarjeta `#1c1c1e`, elevado `#2c2c2e`, texto `#ffffff` / `#d6d6db` / `#98989f`, bordes
  con 10 % y 6 % de blanco.
- **Tema claro: «Neutro»** (2-dic-2026): fondo `#f7f7f7`, superficie `#f2f2f2`, tarjeta `#ffffff`, texto `#111111` /
  `#474747` / `#6b6b6b`, bordes con 9 % y 5 % de negro.
- **Tipografía: Geist** (2-dic-2026), para toda la app, en iPhone y en Android.
- **Cifras condensadas** (2-dic-2026): los marcadores y las cifras grandes (17 px o más, la hora grande del partido y
  el marcador del encabezado compacto) van en Barlow Condensed. Tablas, horas en listas, cuentas regresivas y texto
  corrido se quedan en Geist.
- **Barra inferior en iPhone: de vidrio, que se contrae al bajar («Solo la actual»), con la búsqueda dentro de la
  barra** (3-dic-2026), «que se sienta muy nativo». El 2-dic había elegido fija; el 3-dic lo cambió: «nos vamos a quedar
  con la que se contrae, o sea la que marcas como Solo la actual». Es la opción del sistema (`minimizeBehavior`, iOS 26):
  al bajar queda solo la pestaña actual y vuelve al subir o al tocarla.
- **Barra inferior en Android: Material 3, con la búsqueda arriba**, en el encabezado (2-dic-2026).
- **Menú «Cambiar de deporte» y hojas: vidrio en iPhone y Material 3 en Android** (2-dic-2026), «que se vea bien en
  ambos». Ver paso 3.
- **Fútbol: se quita la pestaña «Noticias» del partido y entra «Historial»** (2-dic-2026).
- **Fútbol, correcciones del dueño (2-dic-2026):** los rótulos del minuto a minuto («Primer tiempo», «Medio tiempo»,
  «Final») con el mismo estilo; **tabla en vivo** en la pestaña En vivo (3 puntos al que va ganando, 1 a cada uno si
  empatan, con un indicador de que se mueve con el partido); leyenda de remates más clara; **la cancha de todos los
  deportes cambia con el tema, como hoy en la app**; medialuna y líneas más visibles; **entrenadores debajo de la
  cancha**, con foto y su ficha al tocarlos.
- **La tercera pestaña de la barra es Noticias; por ahora no hay Wallpapers** (2-dic-2026). El dueño pidió una
  pantalla de noticias profesional, inspirada en la de hoy y mejorada, y dio libertad para agregar o quitar elementos
  en las pantallas comunes.
- **Hazte Titular (3-dic-2026):** se anuncian tres beneficios: **sin anuncios**, **app más rápida** (es cierto: sin
  anuncios que cargar) e **ícono de la app**. «Stats detalladas» y «Contenido exclusivo» se quitan.
- **La app v2 es una copia 1:1 del prototipo (4-dic-2026).** No se inventa ni se rediseña nada al construirla: todo
  se ve y se comporta como en el prototipo. Un cambio de diseño se hace primero en el prototipo.
- **Sin anuncio fijo al pie (3-dic-2026):** en la app v2 se quita el anuncio pegado abajo en Partidos, Noticias y
  el detalle del partido, porque tapa la barra de vidrio. Los anuncios dentro de las listas siguen. Queda como
  interruptor (`FIXED_BOTTOM_AD_ENABLED`), por si se quiere medir el efecto en ingresos antes de publicar la 2.0.
- **La barra inferior de iPhone se iguala 1:1 con la del prototipo (3-dic-2026):** mismas medidas, mismo vidrio con
  desenfoque y la misma animación al recogerse. Detalle en `docs/V2_CONSTRUCCION.md`.
- **Niveles (3-dic-2026):** gratis = «Aficionado»; de pago = «Titular» (mensual o anual). «Suplente» deja de usarse.
- **Noticias (3-dic-2026):** por ahora son **noticias generales**: se quitan los filtros «Todo, Para ti, Fútbol, NFL,
  Motor» (las divisiones por deporte quedan para después). El carrusel de resultados se queda, se llama
  **«Resultados destacados»** y ya no lleva la frase del partido.
- **Íconos de deporte propios en lugar de emoji (3-dic-2026).** El dueño notó que Siguiendo, Noticias y Perfil llevan
  un ícono arriba y Partidos un emoji, y pidió unificar a criterio de Claude. Se dibujaron seis íconos con el mismo
  trazo (Favoritos, Fútbol, Básquetbol, NFL, Motor, Béisbol) y se usan en todo lugar donde se nombra un deporte:
  encabezado, menú «Cambiar de deporte», filas de Favoritos, tarjetas, filtros de Siguiendo y de la búsqueda, avisos
  por deporte, bienvenida y títulos de Fórmula 1. Los emojis quedan para eventos (gol, tarjeta) e ilustraciones de
  pantallas vacías.
- **Perfil de equipo, correcciones del dueño (3-dic-2026):** en «Sus figuras» cada número lleva su unidad (goles,
  asistencias, de calificación, minutos); «Su camino en la tabla» ya no lleva la frase de abajo, marca unas siete
  jornadas en el eje, pone un punto por jornada y **se puede tocar cualquier jornada** para leer el lugar de ese día.
- **Modo Rival se explica cada vez que se activa (3-dic-2026).** Antes solo había un botón sin explicación. Ahora, al
  tocarlo, sube una hoja que dice qué es (el equipo que no soportas; no lo sigues, solo te avisamos cuando le va mal),
  los tres avisos (pierde, le expulsan a un jugador, falla un penal) y el botón «Activar Modo Rival». Quitarlo es
  directo. **Alcance, por confirmar con el dueño:** hoy la app solo lo tiene para equipos de fútbol. Recomendación:
  llevarlo a los equipos de todos los deportes y, en Motor, a escuderías y pilotos; no a jugadores de deportes de equipo.
- **Favoritos, tarjeta de Fórmula 1: solo el ganador (3-dic-2026).** Se quitan el 2.º y 3.º lugar y la fila de cómo
  les fue a tus pilotos y escuderías («se ve muy abultado; si quieren saber el resultado, que se metan»). Queda el Gran
  Premio, el ganador (o la pole) y el circuito.
- **Modo Rival en todos los deportes (3-dic-2026).** Equipos de fútbol, básquetbol, NFL y béisbol; en Motor, pilotos y
  escuderías. No aplica a jugadores de deportes de equipo. Mismo botón, misma hoja de explicación al activarlo, una
  sección «Tus rivales» en Siguiendo para quitarlos y un interruptor «Avisos de tus rivales» en los ajustes de cada
  deporte. Avisos por deporte: fútbol, los cuatro que la app ya manda (pierde, goleada por 3 o más, roja, penal fallado);
  básquetbol y NFL, pierde, paliza (20 o 17 puntos) y eliminado; béisbol, pierde, blanqueada y eliminado; piloto,
  abandona, fuera de los puntos y eliminado en Q1; escudería, abandono de un auto y no suma puntos.
- **Ícono de la app: los 13 que la app ya tiene, «Original» por defecto (3-dic-2026).**
- Los colores de acento (azul, verde, rojo de «en vivo», ámbar, verde de marca) siguen como están; no se han tocado.

## Cómo está armado el rediseño en el prototipo

Todo vive en el prototipo común (`docs/prototipos/f1/`, artefacto https://claude.ai/artifact/5jnMM1mE2fXkbiuDVexmR7),
en archivos propios para no chocar con las conversaciones de NFL y béisbol:

| Archivo | Qué es |
| --- | --- |
| `docs/prototipos/f1/v2.css` | Paletas y, después, tipografías y barra. Va al final de todos los estilos y solo actúa con los atributos que pone `v2.js` en `<html>` (`data-negro`, `data-claro`). Con «Actual» el prototipo se ve idéntico a antes. |
| `docs/prototipos/f1/v2.js` | La barra de control fija arriba de la página (tema Claro/Oscuro y opciones a comparar) y las notas del paso, que se insertan solas al inicio de la columna de notas. Recuerda lo elegido en el navegador. No toca el estado del cascarón ni de los deportes. |
| `docs/prototipos/f1/v2_pruebas.js` | Prueba automática: recorre todas las pantallas y las revisa con cada tema y paleta (ver abajo). |
| `docs/prototipos/f1/build.py` | Único archivo compartido que se tocó: dos sumas (`v2.css` al final de los estilos, `v2.js` al final del código) y su descripción. |

Antes de publicar o subir: traer `claude/cool-bell-nyd6gk` y `claude/great-lamport-j0n0sz`, fusionar, rearmar con
`build.py`, correr `v2_pruebas.js` y leer la versión viva del artefacto (comparar `index.html` y los `.json`).

**Cuidado con las otras conversaciones:** si NFL o béisbol publican desde su rama sin haber fusionado esta, el artefacto
pierde la barra «Rediseño v2» (su `build.py` no la incluye). No se pierde trabajo: vuelve al publicar desde aquí. Lo
correcto es que también fusionen `claude/dazzling-shannon-410m7a` antes de publicar (anotado en el README del prototipo).

Publicado: paso 1, versión `1796213060-2842` del artefacto (2-dic-2026), sobre la `1796206869-e67b` que era idéntica al repo.
Paso 2, versión `1796230611-d6d1` (2-dic-2026): `index.html` y las ocho fuentes de `proto/fonts/`. Comprobado en el visor
real del artefacto que las fuentes cargan y que no hay errores.
Paso 3, versión `1796232510-4f4c` (2-dic-2026): `index.html` y `fonts/roboto.woff2`.
Decisiones de letra y barra, y barra «más pequeña» al bajar: versión `1796234068-c752` (2-dic-2026).
Fútbol, paso 1: versión `1796236404-e87c` (2-dic-2026): `index.html`, `fb.json` y 245 escudos (`img/fb*.webp`, `img/fbl*.webp`).
Menú de deportes y hojas (vidrio y Material 3) y barra fija por defecto: versión `1796238000-20cc` (2-dic-2026): `index.html`.
Probado antes de publicar: 296 pantallas, 0 errores, y el contraste del menú y la hoja en los dos teléfonos y los dos temas (184 textos, ninguno bajo 4.5).
Paso 5 (Noticias, Perfil, Racha, Hazte Titular, búsqueda global): versión `1796239910-024e` (2-dic-2026): `index.html`, `ap.json` y las tres imágenes de la nota real (`img/ap_r1*.webp`).
Paso 5, bienvenida de 10 pantallas: versión `1796241175-b771` (2-dic-2026): `index.html`.
Fútbol en vivo (índice de presión con lecturas reales): versión `1796242016-114c` (2-dic-2026): `index.html` y `fb.json`.
Correcciones de fútbol (tabla en vivo, cancha por tema, entrenadores): versión `1796253707-16a3` (2-dic-2026): `index.html`, `fb.json` e `img/fbco.webp`.
Fútbol, perfiles de equipo, jugador y liga, cuadros y búsqueda: versión `1796258432-fada` (3-dic-2026): `index.html`, `fb.json`, `fbp.json`, `fbi.json` (todos los escudos en un archivo) y 15 hojas de fotos de plantilla (`img/fbs*.webp`); se quitaron 235 escudos sueltos y el artefacto quedó en 280 archivos.
Respuestas del dueño (Hazte Titular con «App más rápida», Noticias generales con «Resultados destacados», íconos de deporte propios en lugar de emoji): versión `1796259638-6a01` (3-dic-2026): `index.html`. Probado antes: 420 pantallas de 290 tipos, 0 errores, 0 desbordes, 0 regresiones de contraste.
Perfil de equipo (figuras con unidad, camino en la tabla con jornadas que se tocan, hoja de Modo Rival) y barra de iPhone que se contrae como elegida: versión `1796260436-8792` (3-dic-2026): `index.html`. Probado antes: 420 pantallas de 290 tipos, 0 errores, y la hoja de Modo Rival con toques reales en los dos teléfonos y los dos temas.
Modo Rival en todos los deportes, ícono de la app y tarjeta de F1 solo con el ganador: versión `1796261615-6536` (3-dic-2026): `index.html`, `ap.json` e `img/ap_ico.webp`. Probado antes: 425 pantallas de 295 tipos, 0 errores, y el Modo Rival con toques reales en los seis casos (fútbol, NFL, béisbol, básquetbol, piloto y escudería). Desde esta versión el artefacto está compartido como público (lo cambió el dueño): cada publicación la ve cualquiera con el enlace.

Correcciones del dueño (sin frase automática, sin nombrar al proveedor, alineación probable, Seguir o Rival, remates y minuto a minuto): versión `1796262750-590b` (3-dic-2026): `index.html` y `fb.json`. Probado antes: 425 pantallas de 295 tipos, sin errores; la exclusión de Seguir y Rival, con toques reales en un equipo y un piloto.

Destello más discreto, Fórmula 1 sin «La carrera» y béisbol en vivo (fusionado de `claude/cool-bell-nyd6gk`, con sus
textos reescritos para no nombrar al proveedor): versión `1796273190-ce69` (3-dic-2026): `index.html`, `bb_live.json` y
diez escudos `img/bb*.webp`. Probado antes: 425 pantallas de 295 tipos, sin errores, desbordes ni regresiones de
contraste, y las reglas de la barra con las 6 variantes; el destello, esperando el gol en claro y oscuro; el béisbol en
vivo, abierto en claro y oscuro.

Barra encogida sin parpadeo y destello de gol en fútbol: versión `1796263869-877b` (3-dic-2026): `index.html`. Probado antes: 425 pantallas de 295 tipos, sin errores; el parpadeo, midiendo el ancho de la barra cuadro a cuadro, y el destello, esperando el gol en el momento nuevo, en claro y oscuro.

### Prueba automática

`node docs/prototipos/f1/v2_pruebas.js [--shots]` con el prototipo servido en el puerto 8766. Parte de cada deporte en
cada «momento» y toca un elemento de cada tipo (partido, pestaña, hoja, perfil, día o semana vecinos) hasta no encontrar
pantallas nuevas. En cada pantalla, con cada combinación (oscuro × 4 negros, claro × 2) mide:

- contraste de cada texto contra su fondo real (mínimo 4.5:1; 3:1 en texto grande), comparado con la paleta actual;
- restos de azul: fondos, textos y bordes grises que conservan tinte azul en las paletas neutras;
- desbordes fuera del ancho del teléfono y errores de JavaScript.

Termina con error si hay fallos de JavaScript, desbordes o textos que pasaban con la paleta actual y dejan de pasar.

Resultado del paso 1 (2-dic-2026): 248 pantallas de 182 tipos (todos los deportes, partidos en previa y terminados, cada
pestaña y selector, perfiles, ligas, Favoritos, Siguiendo, notificaciones, hojas y menús), en las seis combinaciones.
**Sin errores de JavaScript, sin desbordes y sin ningún texto que pierda contraste.** De 40,551 textos medidos, quedan
bajo el mínimo:

| | Oscuro actual | Negro puro | Gris iOS | Carbón | Claro actual | Claro neutro |
| --- | --- | --- | --- | --- | --- | --- |
| Textos bajo el mínimo | 10,296 (25 %) | 1,324 (3 %) | 1,193 (3 %) | 1,324 (3 %) | 21,108 (52 %) | 4,064 (10 %) |

Lo que queda bajo el mínimo en las paletas nuevas es texto atenuado a propósito (Grandes Premios ya corridos, días
repetidos) y algunas etiquetas de color muy pequeñas; se revisan en el paso de tipografía.

## Paso 0 · Inventario visual

Lo que hay hoy en la app (`src/theme/colors.ts`, `tokens.ts`, `src/navigation/AppNavigator.tsx`) y en qué difiere el
prototipo (`docs/prototipos/multideporte/template.html`):

| Pieza | App, oscuro | Prototipo, oscuro | App, claro | Prototipo, claro |
| --- | --- | --- | --- | --- |
| Fondo | `#0f1117` | igual | `#f8fafc` | igual |
| Superficie (encabezados, pastillas) | `#13151f` | igual | `#f1f5f9` | igual |
| Tarjeta | `#1a1d2e` | igual | `#ffffff` | igual |
| Elevado (menús, hojas) | `#1e2030` | igual | `#ffffff` | igual |
| Texto secundario | `#d1d5db` | igual | `#6b7280` | `#4b5563` |
| Texto terciario | `#6b7280` | `#7b8494` | `#9ca3af` | `#8a93a3` |
| Acento azul | `#3b82f6` | `#60a5fa` | `#3b82f6` | `#2563eb` |
| En vivo | `#ef4444` | `#f87171` | `#ef4444` | `#dc2626` |
| Verde | `#10b981` | `#34d399` | `#10b981` | `#059669` |
| Verde de marca | `#00E096` (fijo en 38 lugares, no está en el tema) | `#00E096` | igual | igual |

- **Por qué se ve azul:** los cuatro grises oscuros tienen más azul que rojo y verde (`#1a1d2e` = rojo 26, verde 29,
  azul 46) y los textos grises son de la misma familia fría. El tema claro tiene el mismo tinte (`#f8fafc`, `#f1f5f9`).
- **Tipografía:** la del sistema. Tamaños más usados 13, 11, 12, 14 y 10 px; pesos 700, 800 y 600 (hay 84 usos de 900).
  Solo dos lugares piden cifras tabulares: los marcadores pueden «brincar» de ancho.
- **Barra inferior:** `@react-navigation/bottom-tabs` dibujada en JavaScript, fondo opaco del tema, 80 px en iOS, raya
  azul de 16×3 px bajo el ícono activo, íconos hechos con `View`.
- **Radios:** 8, 12, 14, 16, 20, 22 (`tokens.ts`).
- **Contraste hoy:** el texto terciario de la app sobre tarjeta da 3.4:1 en oscuro (el mínimo recomendado es 4.5:1) y
  alrededor de 3:1 en claro. Las paletas nuevas lo corrigen.

## Paso 1 · Negro del modo oscuro (decidido: Gris iOS y claro neutro)

Se compararon cuatro negros sobre las mismas pantallas. Ya son lo predeterminado en el prototipo; las muestras de las
notas siguen permitiendo comparar con lo anterior:

| Opción | Fondo | Superficie | Tarjeta | Elevado | Texto 2 | Texto 3 | Para qué |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Actual | `#0f1117` | `#13151f` | `#1a1d2e` | `#1e2030` | `#d1d5db` | `#7b8494` | Referencia: la app hoy |
| **Negro puro** | `#000000` | `#0e0e0e` | `#161616` | `#202020` | `#d4d4d4` | `#8c8c8c` | Grises sin tinte; el fondo se apaga en OLED |
| **Gris iOS** | `#000000` | `#141415` | `#1c1c1e` | `#2c2c2e` | `#d6d6db` | `#98989f` | Fondo negro y tarjetas en los grises del sistema del iPhone; más separación |
| **Carbón** | `#0b0b0b` | `#121212` | `#1a1a1a` | `#242424` | `#d4d4d4` | `#8e8e8e` | Casi negro, sin apagar la pantalla; el más suave |

- En las tres nuevas los bordes suben un poco (10 % de blanco en lugar de 8 %) para que las líneas no se pierdan sobre
  negro, y el texto terciario queda en 4.7:1 o más sobre cualquier superficie.
- Los colores de acento (azul, verde, rojo de «en vivo», ámbar, verde de marca) no se tocaron en este paso: sobre negro
  todos ganan contraste. Si se quedan como colores de marca es pregunta abierta.
- Tres grises fijos de gráficas (`#475569`, `#64748b`, `#94a3b8`) pasan a gris neutro en las paletas nuevas. Los tintes
  que quedan son colores de equipo y de acento, a propósito.
- **Tema claro:** se propone un «Neutro» (`#f7f7f7` fondo, `#f2f2f2` superficie, texto `#111111` / `#474747` /
  `#6b6b6b`) para que claro y oscuro queden parejos. Se compara en la misma barra al cambiar a Claro.
- Por qué **Gris iOS**: el fondo negro puro es lo que pidió el dueño y es el que mejor acompaña al
  vidrio de iOS; sus tarjetas se distinguen mejor que en «Negro puro», que es lo que más importa en una app de listas y
  tarjetas, y son los grises que el propio sistema usa en hojas y menús, así que lo nativo y lo nuestro no desentonan.

## Paso 2 · Tipografía (decidido: Geist con cifras condensadas)

Se recomendó Geist con cifras normales; el dueño eligió **Geist con cifras condensadas** (2-dic-2026). Ya es lo
predeterminado en el prototipo; la pestaña «Letra» de la barra sigue permitiendo comparar.

En el prototipo, la barra «Rediseño v2» cambia la letra de todo el teléfono y, aparte, las cifras de los marcadores.
Abre en la recomendada (Geist, cifras normales).

| Opción | Qué es | Pesos | Textos cortados (de 248 pantallas) |
| --- | --- | --- | --- |
| Sistema | La de hoy: San Francisco en iPhone, Roboto en Android | todos | 193 (medido con Inter; ver nota) |
| **Geist** | La más actual; sobria, cifras muy claras, afín a la del iPhone | 100–900 | 190 |
| Inter | La más probada en pantallas; neutra y muy vista | 100–900 | 189 |
| Figtree | Geométrica y amable; la más angosta | 300–900 | 97 |
| Manrope | La de más carácter; cifras muy propias | 200–800 (sin 900) | 178 |

- **Cifras** (opcional, segunda familia): «Condensadas» (Barlow Condensed) o «Finas» (Sofia Sans Condensed), solo en
  marcadores y cifras de 17 px o más. Tablas, horas, cuentas regresivas y texto corrido no cambian.
- Todas son SIL OFL 1.1 (uso comercial libre), cubren el español completo y traen cifras tabulares. Están incrustadas en
  `docs/prototipos/f1/proto/fonts/` (240 KB en total; licencias en `LICENCIAS.md` de esa carpeta).
- **Descartadas al verlas sobre las pantallas:** Plus Jakarta Sans (junta las palabras en negritas), Schibsted Grotesk
  (el punto decimal queda muy separado con cifras tabulares), Onest (cifras muy abiertas), Hanken Grotesk (casi igual a
  Figtree) y, como condensada, Archivo (se distingue poco del texto).
- **Prueba automática** (2-dic-2026): 248 pantallas con las 15 combinaciones de letra y cifras, más la paleta decidida
  en claro y oscuro. Sin errores, sin nada fuera del teléfono, y **ninguna letra corta un texto que antes cabía** ni
  obliga a desplazar una fila que antes cabía. El alto total del contenido cambia menos de 0.5 %.
- **Nota sobre «Sistema»:** San Francisco es de Apple y no se puede dibujar en el entorno de pruebas; ahí «Sistema» es
  Inter. Cómo se ve de verdad solo se aprecia en el iPhone del dueño.
- Se había recomendado **Geist con cifras normales** (una sola familia); el dueño eligió Geist con condensadas. Geist es la más actual, se lee igual de bien que
  Inter en letra chica, cabe lo mismo y es la que menos desentona junto a la barra y los menús del sistema. Las cifras
  condensadas dan aire deportivo, pero son una segunda familia que cuidar; se pueden sumar después solo al marcador.
- **Para la app** (se detalla en el plan de construcción): archivos estáticos por peso con el complemento de `expo-font`
  (Expo 54 no admite fuentes variables); la app usa pesos 400 a 900. Pedir cifras tabulares en marcadores y tablas (hoy
  solo dos lugares lo hacen). Respetar el tamaño de letra del sistema.

## Paso 3 · Barra inferior, botones, hojas y menú de deportes (decidido)

Decidido por el dueño (2-dic-2026, y el 3-dic cambió «fija» por «Solo la actual», la que se contrae al bajar): **iPhone
con barra de vidrio y la búsqueda dentro de la barra; Android con
Material 3 y la búsqueda arriba.** Sobre qué hace la barra de iPhone al bajar, comparó las tres opciones en el
prototipo y **eligió «Fija»**; las otras dos siguen ahí solo para comparar:

| Al bajar | Qué hace | Cómo se construye |
| --- | --- | --- |
| **Más pequeña** (lo que el dueño vio en Instagram) | La barra se achica un 16 % y sigue completa, con sus cuatro pestañas y la búsqueda; vuelve a su tamaño al subir. | **No existe en la barra del sistema.** Hay que dibujar una barra propia con el material de vidrio (`expo-glass-effect`) y animarla nosotros. |
| **Solo la actual** | Se recoge hasta dejar la pestaña actual y la búsqueda; se abre al subir o al tocarla. | Es la barra del sistema de iOS 26 (`minimizeBehavior`). |
| **Fija** | No cambia. | La barra del sistema. |

El dueño pidió también «que se sienta muy nativo». Las dos cosas tiran en sentidos distintos: la barra del sistema es
la más nativa (Apple la dibuja y la anima, y cambia sola cuando cambie iOS), pero no se achica como la de Instagram;
la barra propia sí, a cambio de mantenerla nosotros (animación al cambiar de pestaña, accesibilidad, el botón de
búsqueda aparte). Con «Fija» se usa la barra del sistema tal cual, que es lo más nativo y lo más simple de construir.

### Menú «Cambiar de deporte» y hojas (2-dic-2026)

El dueño pidió que el menú para cambiar de deporte (se abre desde la primera pestaña de la barra y desde el título)
sea también de vidrio en iPhone y Material 3 en Android.

| | iPhone | Android |
| --- | --- | --- |
| Hoja (desde la barra) | Hoja de vidrio que flota separada 8 px de los bordes, esquinas de 32, asa de 36×5; el contenido de atrás se ve desenfocado. | Hoja de Material 3: contenedor de superficie, esquinas superiores de 28, asa de 32×4, velo del 32 %. |
| Menú (desde el título) | Panel de vidrio con esquinas de 26. | Menú con forma grande (16), sombra de nivel 2. |
| Deporte actual | Ícono con fondo verde y palomita. | Fila completa con relleno tonal (el mismo de la píldora de la barra) y palomita. |
| Íconos | Recuadros translúcidos. | Círculos de 40. |

- **Vale para todas las hojas** que suben desde abajo (Modo Estadio, jugador, seguir): en la app son la misma pieza y
  conviene que compartan material. Si se quisiera solo en el menú de deportes, es un cambio de una línea.
- **Cómo se logra en iPhone:** una pantalla presentada como hoja nativa (`presentation: 'formSheet'` del stack nativo,
  con `sheetAllowedDetents` y `sheetGrabberVisible`) y el fondo del contenido en transparente
  (`contentStyle: {backgroundColor: 'transparent'}`): en iOS 26 el sistema dibuja el vidrio. La app ya tiene las
  librerías (`@react-navigation/native-stack` 7 y `react-native-screens` 4.16). Fuente: guía de Expo del 25-nov-2025,
  https://expo.dev/blog/how-to-create-apple-maps-style-liquid-glass-sheets (el ejemplo usa Expo Router; la guía no
  dice versión mínima). Alternativa si diera problemas: `@lodev09/react-native-true-sheet`, que trae vidrio por
  defecto en iOS 26 (https://sheet.lodev09.com/guides/liquid-glass). El menú del título, que no es una hoja, se
  dibuja con `GlassView` de `expo-glass-effect`. **Por confirmar en la compilación de prueba, en un iPhone real.**
- **En iPhones con iOS anterior a 26** la hoja nativa se ve opaca, con el estilo clásico. **En Android** la hoja se
  dibuja con los estilos de Material 3 de la tabla (no hay vidrio).
- La raya de gestos de Android ahora se dibuja encima de todo, también de las hojas.

Lo que se comparó antes de decidir:

En el prototipo, la barra «Rediseño v2» tiene ahora tres pestañas (Barra, Letra, Color). En «Barra» se elige el teléfono
y se compara la barra nueva con la actual sobre las mismas pantallas.

| Opción | Qué se ve | En la app |
| --- | --- | --- |
| iPhone · **Vidrio** | La barra flota como una cápsula de vidrio; el contenido pasa por debajo. Botones redondos (campana, búsqueda, atrás, compartir, Modo Estadio) y «↩ Hoy» también de vidrio. Raya de inicio del iPhone. | Barra nativa (`react-native-bottom-tabs`) y `expo-glass-effect` para los botones. Solo iOS 26 o posterior. |
| iPhone · búsqueda **arriba** / **en la barra** | La búsqueda en el encabezado, o como botón redondo aparte dentro de la barra (la pestaña de búsqueda de iOS 26). | En la barra sería una quinta pestaña con función de búsqueda. |
| iPhone · **fija** / **se encoge** | Al bajar, la barra queda solo con la pestaña actual; vuelve al subir o al tocarla. | Una opción de la barra nativa (`minimizeBehavior`), solo iOS 26. |
| Android · **Material 3** | Barra de lado a lado con píldora verde tras la pestaña activa, etiquetas más grandes y raya de gestos. Botones como están. «Sistema» se ve en Roboto. | La misma librería, tema `material3`. Sin vidrio. |
| Actual | La barra de hoy, opaca, en su renglón. | — |

- **Es una aproximación**: en la página el vidrio es un desenfoque. En el iPhone lo dibuja el sistema (refleja, se
  deforma al tocar, se anima solo); aquí se decide forma, lugar y comportamiento.
- **Se respetan las reglas ya decididas**: primera pestaña con nombre e ícono del deporte; tocándola en el inicio abre el
  cambio de deporte y dentro de un partido regresa al inicio; barra en todas las pantallas; «↩ Hoy» flota encima.
- **Prueba automática** (2-dic-2026): 248 pantallas con cinco variantes (vidrio; vidrio con búsqueda en la barra; lo
  mismo encogiéndose; Android; actual). La barra está en todas, el final del contenido siempre se puede ver por encima
  de ella, «↩ Hoy» y los avisos no la pisan y ninguna etiqueta se corta. Las reglas se comprobaron con las cinco:
  cambio de deporte, regreso al inicio, búsqueda de béisbol desde la barra, encogerse al bajar y abrirse al tocar o subir.
- Se había recomendado, y el dueño decidió distinto en la búsqueda (la quiere en la barra en iPhone; ver arriba):
  - **iPhone: Vidrio, con la búsqueda arriba y la barra fija.** La búsqueda en la barra obliga a una quinta pestaña
    que en iPhones con iOS anterior y en Android se vería como una pestaña más (o habría que tratar distinto cada
    sistema), y deja menos ancho a las cuatro pestañas. Que se encoja gana poco, porque el contenido ya se ve a través
    del vidrio, y le agrega un toque al cambio de deporte, que vive en la primera pestaña.
  - **Android: Material 3.** Es lo que un usuario de Android espera y sale de la misma librería. No Material 3
    Expressive por ahora: en esa librería depende de una versión preliminar de los componentes de Google.
- **Consecuencia de la búsqueda en la barra:** en iPhone la búsqueda es una quinta pestaña con función de búsqueda (en iOS
  26 se dibuja como botón redondo aparte); en iPhones con iOS anterior se vería como una pestaña más, así que ahí y en
  Android la búsqueda se queda en el encabezado. Son dos acomodos según el sistema.
- **Por confirmar en una compilación de prueba, en un iPhone real** (no se puede desde aquí): que la primera pestaña
  cambie de título e ícono en caliente; que su toque estando activa se pueda interceptar (la documentación pide
  marcarla con `preventsDefault` en iOS 26); que la barra nativa conviva con Firebase (`useFrameworks: static`); y la
  letra propia en las etiquetas. Íconos: el sistema trae cancha, balones y pelota; el casco de Motor iría como imagen
  propia. Si algo falla, el plan B es la barra actual con material de vidrio.
- **En iPhones con iOS anterior a 26** se ve la barra clásica del sistema y los botones caen al estilo actual.

## Paso 4 · Fútbol (en curso; paso 1 hecho el 2-dic-2026, por confirmar con el dueño)

Fútbol ya vive dentro del prototipo común, con el mismo cascarón que NFL, béisbol, básquetbol y Motor, y con **datos
reales del proveedor** (28-nov a 6-dic-2026: 243 partidos de 15 competencias, 91 con detalle completo, 13 previas con
momios y bajas, 9 tablas). El prototipo abre en Fútbol. Lo que la app hace hoy y no se puede perder está en
`docs/FUTBOL_INVENTARIO.md`; el inventario del proveedor y los pendientes, en `MULTIDEPORTE_PENDIENTES.md`, sección Fútbol.

**Qué se construyó**

- **Inicio**: título desplegable, racha, campana y búsqueda como los demás deportes; días con su conteo; filtros «Todos /
  En vivo / Finalizados / Próximos» (solo hoy, como en la app); secciones por liga y jornada con «Tabla ›», primero las
  ligas que sigues; «Ver más partidos» en ligas largas; día sin partidos con saltos al último y al próximo; «↩ Hoy».
- **Tarjeta de partido**: la común. **Local primero** (convención del fútbol; en los deportes de Estados Unidos va primero
  el visitante). Perdedor atenuado, rojas junto al nombre, «Final · 4-3 pen», «Descanso», minuto en rojo.
- **Partido**, mismas piezas y orden que los otros deportes:
  - *Previa*: Predicciones (votos sin porcentajes inventados), **Hacia dónde se inclina** (lectura de los momios, sin
    nombres de casas), Cómo llegan, Bajas y dudas, Últimos enfrentamientos, Información y «Seguir solo este partido».
  - *Resumen* (terminado): el partido en una línea, **Figura del partido** (con la calificación del proveedor, que la app
    recibe hoy y no usa), índice de presión, minuto a minuto («Destacados / Todo», con la tanda de penales aparte),
    **Cómo se jugó** con gráficas (posesión, de cada remate cuántos al arco, fuera y bloqueados, goles esperados contra
    goles) e Información.
  - *Cara del jugador* (5-dic-2026): la de Alineaciones (círculo sin aro, fondo suave, silueta si no hay foto) va
    también en la figura del partido, la hoja del jugador, «quién hizo más», plantillas, líderes, perfiles y
    Siguiendo, y en los demás deportes. Ver «La misma cara del jugador en todos los deportes» en
    `MULTIDEPORTE_PENDIENTES.md`.
  - *Alineaciones* (rediseñada el 5-dic-2026, ver `MULTIDEPORTE_PENDIENTES.md`): por equipo, escudo, nombre, formación
    y calificación promedio; una sola cancha con los dos equipos y en cada jugador su foto, número, apellido,
    calificación e íconos (gol, asistencia, tarjeta, minuto en que salió, estrella de la Figura); leyenda; «Compartir
    alineación» (guardar en Fotos o compartir, sin publicidad); entrenadores; banca por equipo y «Sin actividad». En previa: la confirmada o, si aún no sale, la última que usó cada
    uno, con sus bajas. Si el proveedor no da la formación (copas menores), van en lista.
  - *Estadísticas*: por grupos (Ataque, Pases, Defensa y disciplina) con barras desde el centro y **Quién hizo más**
    (el jugador líder de cada rubro).
  - *Tabla* e *Historial* dentro del partido, como en los demás deportes.
- **Hoja del jugador** (tocando a cualquiera): lo que hizo en ese partido. **Liga**: clasificación y partidos (provisional).
- **Favoritos**: los partidos de tus equipos entran en la lista del día y Fútbol tiene su fila («41 partidos hoy»).
- **Colores de equipo**: cada partido usa el color del local y el del visitante en todas sus gráficas (hoy la app usa un
  azul y un naranja fijos en unas pantallas y los del equipo en otras).

**Cambios frente a la app de hoy que el dueño debe confirmar**

1. **Se quita la pestaña «Noticias»** del partido (hoy es un aviso de «próximamente») y entra **Historial**.
   **Confirmado por el dueño el 2-dic-2026.**
2. Predicciones sin porcentajes ni «N votos» mientras no haya servidor que los cuente (hoy son inventados).
3. Las pestañas pasan a ser las mismas de los otros deportes: Previa · Alineaciones · Tabla · Historial antes del
   partido; Resumen (o En vivo) · Alineaciones · Estadísticas · Tabla · Historial después.
4. El índice de presión de un partido que no se siguió en vivo se muestra como **una barra de dominio** con una nota
   honesta; la onda minuto a minuto solo existe con lecturas en vivo (ver abajo).

**Fútbol en vivo e índice de presión (paso 2, 2-dic-2026)**

- **La medición:** una lectura por minuto durante dos horas de diez partidos (`mediciones/fb_*.jsonl`). Real
  Sociedad 0–4 Real Madrid quedó completo (del saque inicial al final); dos partidos de la Copa de Alemania desde el
  descanso; y tres de la Premier en sus primeros 22 minutos. Costo: una llamada por minuto para todos.
- **El prototipo vuelve a jugar el partido** con esas lecturas: estado, minuto, marcador y estadísticas son los que
  dio el proveedor a esa hora. Dos momentos nuevos en la página: **«Mié 2 dic · 13:12 · fútbol en vivo»** (minuto 53,
  0–1) y **«Mié 2 dic · 13:53 · al terminar»**. En vivo, la pantalla se vuelve a dibujar sola cada 15 segundos.
- **Índice de presión:** de cada lectura se toma lo que cada equipo sumó en ese minuto (remates al arco ×3, dentro del
  área ×2, remates ×1, tiros de esquina ×1.2, goles esperados ×6, pases ×0.04: los mismos pesos del «dominio»), se
  promedia con los cinco minutos anteriores dando más peso a lo reciente, y se resta local menos visitante. Se dibuja
  como una onda alrededor de la línea central (local arriba, visitante abajo) con los goles y las rojas en su minuto,
  la marca del medio tiempo y, en vivo, la línea roja de «ahora». Usa los colores de cada equipo (la app usa rojo y
  verde). Para que un minuto muy cargado no aplaste el resto, la altura es la raíz del valor.
- **En vivo** es la primera pestaña mientras se juega y abre con el índice de presión, como pide la lista de
  comprobación. Después: el partido ahora, minuto a minuto, «Cómo va el juego» y la información.
- **Estadísticas en vivo:** las de ese minuto, con la etiqueta «En vivo». Las cifras por jugador y las
  calificaciones aparecen al terminar (el proveedor las da completas solo al final).
- **Si el partido se empezó a medir tarde**, la onda arranca donde hay lecturas y lo dice («Sin lecturas del primer
  tiempo»). **Si no se midió**, se queda la barra de dominio con su nota.
- **Alineación confirmada:** ahora solo se muestra desde 75 minutos antes del partido; antes, la última alineación de
  cada equipo.
- **Lo que pide a la app:** el servidor ya guarda una lectura por minuto de los partidos seguidos en vivo; el cálculo
  es el de arriba. Para que todo partido importante tenga onda, hay que medir todos los de las ligas principales (un
  solo pedido trae hasta 20 partidos, así que el costo es de 1 a 3 llamadas por minuto en horas de partido).

**Correcciones pedidas por el dueño (2-dic-2026)**

- **Minuto a minuto:** los rótulos de cada tiempo usan la misma pastilla que «Medio tiempo» y «Final del partido».
- **Tabla en vivo:** bloque nuevo en la pestaña En vivo, debajo del índice de presión: los dos equipos y sus vecinos
  con el marcador de ahora, «+3», «+1» o «+0» junto a los puntos, flecha si cambian de lugar y una frase («Real Madrid
  suma 3 y sube al 2.º»). La pestaña Tabla enseña la tabla completa con el mismo cálculo y un aviso de que cambia con
  cada gol. Desempata por puntos, diferencia de goles y goles a favor. En el prototipo la tabla suma todo lo jugado
  después de descargarla; en la app basta sumar los partidos en juego a la tabla del proveedor.
- **Remates:** la figura rara era un choque de estilos con el botón de campana (misma clase). La leyenda pasa a «Al
  arco», «Desviados» y «Tapados por un defensa»; los tramos en cero no se dibujan.
- **Cancha:** colores de la app (`AlineacionTab.tsx`): césped `#2D5F3E` / `#3A7A4F` en claro y franjas `#1a1a1a` /
  `#2d2d2d` en oscuro, líneas blancas. Se dibujó a escala (área grande, área chica, punto penal, **medialuna**,
  círculo central y esquinas) y las líneas pasaron de casi invisibles a marcadas. **Regla para todos los deportes:** el
  campo cambia con el tema; el de NFL ya la sigue (verde en claro, gris oscuro en oscuro) y la duela de básquetbol ya
  cambiaba.
- **Entrenadores:** debajo de la cancha, con foto del proveedor (si solo trae su imagen de relleno, van las siglas
  «DT»). Al tocarlos se abre su ficha: edad, país, desde cuándo dirige al equipo y trayectoria. El proveedor la da en
  `coachs?id=`; en el prototipo se cargó la de los 16 de LaLiga (una llamada cada uno) y las 137 fotos van en una sola
  imagen (`img/fbco.webp`).

**Perfiles de equipo, jugador y liga, cuadros y búsqueda (paso 3, 2-dic-2026)**

Pedido del dueño: «aprovecha todos los datos que nos da el proveedor… si hay datos que puedes presentarlos mejor en una
gráfica o en algo interactivo, mejor aún». Módulo propio: `fbp.js`, `fbp.css` y datos en `proto/fbp.json` (se carga
después de abrir). Qué da el proveedor para esto: `MULTIDEPORTE_PENDIENTES.md`, «Fútbol: perfiles».

- **Equipo** (Resumen · Partidos · Plantilla · Estadísticas · Tabla): lugar, puntos y últimos 5 arriba; seguir y Modo
  Rival. Gráficas: **su camino en la tabla** jornada a jornada (calculado con los resultados); ganados, empatados y
  perdidos con selector «Todo / En casa / De visitante»; **cuándo hace y recibe los goles** por tramos de 15 minutos;
  **goles esperados a favor y en contra, partido a partido** (cada barra abre su partido); en casa contra de visitante;
  formaciones usadas; rachas, penales y tarjetas por tramo. Figuras del equipo, entrenador, **altas y bajas de 2026**,
  estadio y capacidad. Partidos de toda la temporada con filtro por competencia. Plantilla con foto, ordenable por
  posición, minutos, goles o calificación.
- **Jugador** (Resumen · Estadísticas · Partidos · Trayectoria): **calificación partido a partido** (barras que se
  tocan), su temporada por competencia, su papel (titularidades, minutos, goles y asistencias cada 90'), datos
  personales; estadísticas con selector de competencia y **«Totales / Cada 90 minutos»**, con anillos de porcentaje
  (remates al arco, regates, pases, duelos); todos sus partidos; trayectoria con **temporadas anteriores, carrera,
  títulos y lesiones**. Porteros con sus propias cifras.
- **Liga** (Clasificación · Partidos · Líderes · Equipos): tabla con **la carrera por el primer lugar** (se elige el
  equipo a resaltar), partidos por jornada con flechas, líderes de goles, asistencias y tarjetas con barra, y la
  cuadrícula de equipos.
- **Cuadros:** Copa Libertadores completa (octavos a campeón, ida y vuelta, global y penales) y Liguilla de la Liga MX;
  cada equipo y cada partido se pueden tocar. Champions en fase de liga (tabla de 36); Copa del Rey por rondas, porque
  se sortea ronda por ronda.
- **Búsqueda de fútbol** (la lupa del encabezado): equipos, jugadores y ligas, con lo que sigues primero, populares y
  destacados si no se ha escrito nada, y botón de seguir en cada fila.
- **Perfil completo en el prototipo:** 15 equipos (Real Madrid, Barcelona, Atlético, Real Sociedad, Alavés, Athletic;
  Guadalajara, América, Cruz Azul, Toluca, Monterrey, Tigres, Pumas; Arsenal y Manchester City) y sus 488 jugadores;
  trayectoria completa de diez jugadores. Los demás equipos muestran un perfil básico (partidos, camino en la tabla y
  tabla) y lo dicen.
- **Decisión de datos:** la calificación de temporada de un jugador se calcula con sus calificaciones partido a
  partido. La que el proveedor da ya promediada por temporada sale más baja que la de los partidos y no se usa.
- **Costo en llamadas:** unas 220 en total. Por equipo, unas 9 (ficha, estadísticas, plantilla, jugadores, calendario,
  traspasos y el detalle de sus partidos de 20 en 20); por liga, 1 para todo el calendario y 4 para líderes; por
  jugador con trayectoria, 6.

- **Escudos en un solo archivo:** al publicar, el artefacto rechazó la versión porque admite 512 archivos y con un
  archivo por escudo se pasaba (498 que ya había más 63 nuevos). Ahora los 277 escudos y 27 logotipos de fútbol viajan
  juntos en `proto/fbi.json` y `fb.js` los convierte en imágenes al abrir. Sueltos en `img/` quedan solo los 22 que usa
  la parte común (Siguiendo y Noticias). El artefacto bajó de 498 a 281 archivos. Regla para lo que venga: fotos y
  escudos nuevos van en hojas o paquetes, no un archivo por imagen.
- **Corrección de paso:** la tabla en vivo dejó de sumar los partidos en juego cuando la hora de descarga de la tabla
  pasó a guardarse por liga; ya lee la de su liga y se volvió a comprobar con el Real Sociedad–Real Madrid en vivo.

**Probado antes de publicar (3-dic-2026):** 449 pantallas de 296 tipos en claro y oscuro, 0 errores de JavaScript,
0 desbordes, 0 regresiones de contraste y las reglas de la barra se cumplen con las 6 variantes. Aparte se revisó que
ninguna pantalla (inicio, partido, liga, equipo, búsqueda, Siguiendo, Noticias, bienvenida) tenga imágenes rotas.

**Lo que falta de fútbol (siguientes pasos)**

- Revisar Siguiendo y Notificaciones de fútbol contra la lista de comprobación de la guía (hoy usan lo que ya traía el
  cascarón).
- Live Activity de fútbol (paso 5).

**Cuidado con la cuenta del proveedor:** fútbol usa la misma cuenta que la app en producción (7,500 llamadas al día).
Armar los datos del prototipo gastó unas 70 llamadas y la medición en vivo, una por minuto durante dos horas (un solo pedido trae hasta
20 partidos). No se repite sin necesidad: las respuestas quedan guardadas en `fb_api.tar.gz`.

**Con las correcciones del dueño (2-dic-2026):** 407 pantallas de 254 tipos, 0 errores, 0 desbordes y 0 regresiones de
contraste, en claro y oscuro. Dos de los fallos corregidos (la figura en la barra de remates y el «+3» de la tabla) eran
choques de nombres de estilo con el cascarón: las clases propias de fútbol llevan ahora siempre el prefijo `fb`.

**Con el vivo (2-dic-2026):** 407 pantallas de 254 tipos, 0 errores, 0 desbordes y 0 regresiones de contraste, en claro
y oscuro, incluidos los dos momentos nuevos (durante y al terminar el partido medido).

**Prueba automática (2-dic-2026, con fútbol):** 296 pantallas de 208 tipos (29 tipos son de fútbol: inicio, filtros,
previa, partido en juego y terminado con todas sus pestañas, hoja del jugador, liga, notificaciones y Siguiendo), en
claro y oscuro: 0 errores, 0 desbordes, 0 regresiones de contraste; ningún texto nuevo cortado con Geist y cifras
condensadas; la barra bien en las seis variantes y todas sus reglas cumplidas. La prueba (`v2_pruebas.js`) ya recorre
los días, los filtros y «Ver más partidos» de fútbol.

Errores que encontró la revisión visual y se corrigieron antes de publicar: la tanda de penales se contaba como goles
del partido (Europa–Rayo salía 8–7; ahora 4–4 y la tanda aparte); en un partido en juego se veían las calificaciones del
partido completo; escudos sin tamaño en «Entrenadores»; nombres encimados en la cancha (ahora apellido corto y cancha
más alta); alineaciones sin formación (ahora en lista); penales sin marcador («Final · penales»).

## Paso 5 · Pantallas comunes (2-dic-2026; en el prototipo, por confirmar con el dueño)

Lo que hace hoy cada pantalla, con lo que está roto o es falso, está en `docs/APP_COMUN_INVENTARIO.md`. Todo va en un
módulo propio (`ap.js`, `ap.css`, `ap_prep.py`) dentro del cascarón común. En la barra «Rediseño v2» hay una pestaña
nueva, **Cuenta**, para ver las pantallas como invitado, con cuenta o como Titular.

### Noticias (tercera pestaña, en lugar de Wallpapers)

- **Las notas salen del sitio del dueño** (`somosanalistas.com`, el mismo WordPress que usa la app). El prototipo
  trae la nota real más reciente (16-jun-2026), con su imagen y su cuerpo. Como el sitio tiene hoy solo 5 notas, el
  resto son **notas de ejemplo escritas con los resultados reales que ya están en el prototipo** (12 notas de fútbol,
  NFL y motor), para poder juzgar la pantalla llena. No traen foto: usan la portada dibujada.
- **Lista:** noticias generales, sin filtros por deporte (decisión del 3-dic-2026; antes había «Todo», «Para ti» y uno
  por deporte); nota destacada grande; **«Resultados destacados»**, un carrusel automático con los partidos más
  llamativos de las últimas horas (solo liga, equipos y marcador; abre el partido); «Lo último» en filas con miniatura a la
  derecha; marcador para ver las **guardadas**; búsqueda de notas; espacio de anuncio (desaparece siendo Titular).
- **Nota:** portada, liga y tipo (Previa, Crónica), título, resumen, firma con **fecha y hora reales** y minutos de
  lectura; **«El partido»** con la tarjeta común que abre el partido; cuerpo con subtítulos, citas, imágenes y video;
  etiquetas; **«De quién se habla»** con botón de seguir a cada equipo; reacciones; **«Sigue leyendo»** con tres notas
  relacionadas; guardar y compartir con enlace.
- **Portada dibujada:** cuando una nota llega sin foto, se dibuja con los colores y los escudos de los equipos (hoy
  sale un balón sobre un color).
- **Se arregla o se quita:** las tres pestañas que mostraban lo mismo; «Fuente verificada» (texto fijo); el conteo de
  reacciones inventado (queda solo tu reacción hasta que haya servidor); «hace 24 semanas» (pasa a fecha después de
  una semana); compartir sin enlace; las 11 notas falsas de respaldo (si no hay conexión, se muestra lo último
  guardado o un aviso).
- **Lo que pide a la app:** guardar la última lista en el teléfono; leer categorías y etiquetas de WordPress para el
  deporte, la liga y los equipos de cada nota; y, para ligar una nota con su partido, un campo en WordPress con el
  identificador del partido (o tomarlo de las etiquetas).

### Perfil

- Tarjeta de usuario; invitado con «Guarda tu progreso» y los tres accesos (Apple, Google, correo); nivel
  **Aficionado o Titular** (ya no dice «Suplente» a quien paga).
- Racha con los días de la semana; «Tu actividad» (7 o 30 días) con partidos vistos, notas leídas y siguiendo.
- **Preferencias:** Notificaciones, **Modo Estadio** (nuevo aquí), **Deportes que ves** (nuevo), Apariencia con
  **Sistema / Claro / Oscuro** (hoy no hay «Sistema»), Formato de hora, Idioma, Ícono de la app.
- Analistas (invitar, calificar, contacto, sobre la app con redes que sí abren), Legal y datos, cerrar sesión y
  eliminar cuenta.
- Se quitan «Canjea un código» (era falso) y «Momios» (apagado).

### Racha

Número grande con el logro actual; **mejor racha y recuperaciones que quedan** (se guardaban y no se veían);
siguiente logro con barra; **las últimas cinco semanas** con los días en que entraste; los nueve logros; el aviso para
no perderla; y «Cómo funciona» en tres líneas. El aviso hoy no programa nada: hay que construirlo.

### Hazte Titular

Beneficios: **sin anuncios**, **app más rápida** y **el ícono de la app** (más «apoyas a Analistas»). Comparación
Aficionado y Titular; planes Anual ($149, «Mejor precio») y Mensual ($19); prueba de 7 días si la tienda la ofrece;
botón con el precio; **texto de renovación automática** y enlaces legales; restaurar compra; «Seguir como
aficionado». Para quien ya es Titular: su estado y «Administrar mi suscripción».

**Confirmado por el dueño (3-dic-2026):** «App más rápida» se queda; «Stats detalladas» y «Contenido exclusivo» se
quitan. Nombres: gratis = «Aficionado», de pago = «Titular» (mensual o anual). Los precios de respaldo son $149 y $19;
los reales vienen de la tienda.

### Búsqueda global

Se abre desde Favoritos y desde Perfil (en iPhone, con el botón de búsqueda de la barra). Filtros por deporte;
sin texto: recientes, lo que sigues y sugeridos (se quitan las «tendencias» inventadas); con texto: Equipos,
Jugadores y pilotos, Ligas y **Noticias** (hoy las promete y no las busca), con lo que sigues primero y botón de
seguir en cada fila. Respeta la regla ya decidida: dentro de un deporte se busca solo en ese deporte.

### Bienvenida (10 pantallas, para todos los deportes)

Pedido del dueño (2-dic-2026): «la bienvenida de 10 pantallas, adaptada a los deportes que ya tenemos». Se ve
eligiendo **Cuenta → Primera vez** en la barra «Rediseño v2». Va sin barra inferior.

| # | Pantalla | Qué cambia frente a hoy |
| --- | --- | --- |
| 1 | Hola: «LOS MEJORES piden todo a su medida», «Personalicemos tu app en 40 segundos» | Los cinco deportes alrededor del logotipo. Se agrega «Ya tengo cuenta». |
| 2 | **¿Qué deportes sigues?** | **Nueva.** Uno o varios; de aquí sale todo lo demás y la app enseña solo esos deportes. |
| 3 | ¿Qué tan aficionado eres? (Espectador, Casual, Fan, Analista) | Mismos niveles, textos sin «fútbol». Dice qué avisos trae cada nivel. |
| 4 | Elige tus colores (equipos) | Una pestaña por deporte elegido, con buscador y «Mostrar más». En motor son escuderías. |
| 5 | Sigue a tus figuras (jugadores y pilotos) | «De tu equipo» primero. Avisa en qué deportes aún no hay jugadores. |
| 6 | Competencias (ligas) | Las de los deportes elegidos, con «Sugerida» ya marcadas. |
| 7 | Así se ve tu Analistas (vista previa) | Los partidos reales de lo elegido, con las tarjetas de la app (Próximo, En vivo, Último). |
| 8 | ¿De qué te avisamos? | Avisos comunes a todos los deportes, puestos según el nivel; «Anotaciones» nombra las de tus deportes. Modo Estadio. El permiso del teléfono se pide después de explicar. |
| 9 | ¿Cómo te llamas? y cuenta | La camiseta con tu nombre; Apple (solo iPhone), Google, correo o «Continuar sin cuenta». |
| 10 | Todo listo | Resumen de lo que quedó y lo primero que verás. |

- **Siguen siendo 10:** entra la pantalla de deportes y se quita «Personalizando», que era un porcentaje simulado de
  tres segundos; la pantalla final enseña lo que quedó armado.
- **Lo elegido se aplica:** al terminar se sigue a esos equipos, figuras y ligas, y se abre en Favoritos, o en el
  deporte elegido si fue uno solo (regla ya decidida para la pantalla inicial). Si se quita un deporte, se quita lo
  elegido de ese deporte.
- **Se arregla o se quita:** «Hub del fútbol» pasa a «Analistas»; los avisos «Fichajes» (no existía) y el que no se
  guardaba; el error de Google que mostraba «debug»; el «Pronto» fijo de la pantalla final (ahora es el partido real).
- **Se puede omitir:** nivel, equipos, figuras, ligas y avisos. Deportes pide al menos uno.
- **Lo que pide a la app:** guardar los deportes elegidos (la app ya tiene previsto «Elegir qué deportes aparecen
  aquí»); avisos de «Noticias de tus equipos» y «Cierre apretado» en todos los deportes; y el catálogo de equipos,
  jugadores y ligas de los cinco deportes para las pantallas 4 a 6.

### Ícono de la app (3-dic-2026)

Desde Perfil › Ícono de la app. Arriba, cómo se ve en la pantalla de inicio; abajo, los 13 diseños que la app ya tiene
(`assets/appIcons/` y `assets/icon.png`, los mismos de `AppIconScreen.tsx`), en una sola hoja de imagen
(`img/ap_ico.webp`, la arma `ap_prep.py`). «Original» viene elegido. Con el plan gratis se ven todos, con candado, y
tocarlos lleva a Hazte Titular; siendo Titular, tocar uno lo cambia y avisa. Con esto el paso 5 queda completo.

**Prueba automática (2-dic-2026, con las pantallas comunes):** 348 pantallas de 235 tipos, en claro y oscuro: 0 errores,
0 desbordes, 0 regresiones de contraste, ningún texto nuevo cortado con Geist y cifras condensadas, y la barra bien en
las seis variantes. De esas, 28 tipos son de este paso: Noticias con cada filtro y con la búsqueda, la nota, Perfil
como invitado, con cuenta y como Titular, sus hojas, Racha, Hazte Titular con cada plan y la búsqueda global con cada
filtro. La prueba (`v2_pruebas.js`) ya recorre las tres cuentas.

**Con la bienvenida (2-dic-2026):** 367 pantallas de 254 tipos, 0 errores, 0 desbordes y 0 regresiones de contraste, en
claro y oscuro. La prueba recorre las diez pantallas, el permiso de avisos, «Mostrar más», cada deporte en la pantalla
de equipos y el final (y comprueba que la bienvenida va sin barra inferior).

## Liquid Glass con Expo 54 y React Navigation (verificado el 2-dic-2026)

Fuentes al final de la sección. Lo que no se pudo confirmar en documentación está marcado.

**Qué exige**
- Liquid Glass aparece solo en **iOS 26 o posterior** y solo si la app se **compila con Xcode 26** (SDK de iOS 26).
- La app ya cumple lo segundo sin saberlo: EAS, sin imagen fijada, compila Expo 54 con Xcode 26.0, y desde el
  28-abr-2026 Apple exige Xcode 26 para subir a la tienda. `app.json` no tiene la llave de exclusión
  (`UIDesignRequiresCompatibility`).
- Hace falta **compilación nueva** (no alcanza una actualización OTA): se agregan librerías nativas. La 2.0 ya la necesita.
- En iOS anterior a 26 no hay vidrio: la barra nativa se ve como la barra clásica del sistema y los botones caen a una
  vista normal, a la que hay que darle fondo propio. Hoy el mínimo de la app es iOS 16.2 por las Live Activities.

**Barra inferior: tres caminos**
1. **Barra nativa con `react-native-bottom-tabs` (Callstack) + `@bottom-tabs/react-navigation` 1.5.1.** Es la única
   librería de pestañas nativas alineada hoy con Expo 54 / React Native 0.81. Se integra con React Navigation 7 (no hay
   que migrar la navegación), toma el vidrio sola en iOS 26 y trae minimizar al desplazar, vista accesoria sobre la
   barra, pestaña de búsqueda e insignias. Su evento `tabPress` se dispara también al tocar la pestaña ya activa y se
   puede cancelar: cubre la regla «tocar la primera pestaña estando en ella abre el cambio de deporte». Los íconos pueden
   ser símbolos del sistema, PNG o SVG. Necesita su complemento de configuración y compilación nueva.
   **Sin confirmar en documentación** (se prueba en una compilación de desarrollo antes de comprometerse): cambiar título
   e ícono de la primera pestaña en caliente, y convivencia con Firebase (`useFrameworks: static`).
2. **Pestañas nativas de React Navigation.** La versión documentada pide `react-native-screens` 4.30 (React Native 0.84
   o posterior; en la práctica Expo 58). React Navigation 8, donde son lo normal, sigue en alfa y pide Expo 56. **No
   sirve con Expo 54.**
3. **Barra propia con `expo-glass-effect`.** Se conserva la barra dibujada en JavaScript y se le pone el material de
   vidrio (`GlassView`). Mantiene todo el comportamiento actual, pero no es la barra del sistema: sin su animación ni su
   comportamiento al desplazar. Es el plan B si el camino 1 falla en la prueba.

En los tres casos la barra **sigue visible** al entrar a un partido o a un perfil: es como ya está armada la navegación
(una pila dentro de cada pestaña).

**Botones de vidrio (búsqueda, campana, atrás, «↩ Hoy»)**
- `expo-glass-effect` existe desde Expo 54 y funciona ahí (versión 0.1.10): `GlassView`, `GlassContainer` (funde
  botones cercanos) e `isLiquidGlassAvailable()`. Solo iOS; en iOS anterior a 26 y en Android se vuelve una vista normal.
- Cuidados: no animar la opacidad del vidrio ni de sus contenedores; en Expo 54 `isInteractive` solo se puede fijar al
  montar; respetar «Reducir transparencia».

**Subir de Expo 54**
- Expo 54 salió de su ventana de mantenimiento en octubre de 2026 (la versión vigente es Expo 58, con React Native 0.88,
  hecha para el SDK de iOS 27). EAS todavía compila Expo 54.
- No hace falta subir para la 2.0, pero conviene planearlo como proyecto aparte: si Apple exige Xcode 27, solo Expo 57
  y 58 cumplen su requisito de ciclo de vida por escenas. Subir obliga a la arquitectura nueva de React Native, sube el
  mínimo a iOS 16.4 (las Live Activities están en 16.2) y hay que revalidar Firebase.

**Android**
- No hay Liquid Glass en Android y no conviene imitarlo: en Expo 54 el desenfoque en Android es experimental.
- Sí es viable una barra nativa de **Material 3** con la misma librería del camino 1; su complemento deja elegir
  Material 3, Material You (colores del sistema) o Material 3 Expressive (barra más baja, 64 dp).
- **Avisos en vivo de Android 16** («Live Updates»): existen, pero piden Android 16 QPR y hoy no hay librería estable
  para Expo (la de Software Mansion está en alfa; Notifee quedó archivado en abril de 2026). El aviso fijo actual sigue
  siendo el camino en Android.

**Tipografías (para el paso 2)**
- En Expo 54 las fuentes se incrustan al compilar con el complemento de `expo-font`, en archivos estáticos (las fuentes
  variables solo desde Expo 58). `fontVariant: ['tabular-nums']` funciona si la fuente trae cifras tabulares.
- Todas las candidatas son de licencia libre (SIL OFL 1.1), cubren el español completo y traen cifras tabulares: Geist,
  Inter, Manrope, Plus Jakarta Sans, Figtree, Onest, Instrument Sans, Schibsted Grotesk; condensadas para cifras: Sofia
  Sans Condensed, Barlow Condensed, Archivo. Hanken Grotesk, Host Grotesk y Funnel Sans traen cifras tabulares de fábrica.

**Fuentes consultadas**
- React Navigation, pestañas nativas: https://reactnavigation.org/docs/native-bottom-tab-navigator/ y
  https://reactnavigation.org/docs/8.x/upgrading-from-7.x/
- `react-native-screens`, versiones soportadas: https://github.com/software-mansion/react-native-screens#supported-react-native-version
- Callstack: https://oss.callstack.com/react-native-bottom-tabs/docs/guides/usage-with-react-navigation y
  https://oss.callstack.com/react-native-bottom-tabs/docs/guides/android-native-styling
- Expo: https://docs.expo.dev/versions/latest/sdk/glass-effect/ ,
  https://github.com/expo/expo/blob/sdk-54/docs/pages/versions/v54.0.0/sdk/glass-effect.mdx ,
  https://docs.expo.dev/build-reference/infrastructure/ , https://expo.dev/changelog/sdk-54 ,
  https://expo.dev/changelog/sdk-58 , https://docs.expo.dev/develop/user-interface/fonts/
- Apple: https://developer.apple.com/support/upcoming-requirements/ y
  https://developer.apple.com/documentation/BundleResources/Information-Property-List/UIDesignRequiresCompatibility
- Android: https://developer.android.com/develop/ui/views/notifications/live-update y
  https://github.com/material-components/material-components-android/blob/master/docs/components/BottomNavigation.md

## Notificaciones: cómo funcionan hoy y cuándo se prueban (3-dic-2026)

El dueño preguntó cuándo se ve la lógica de las notificaciones: «quiero que no falle, que lleguen en tiempo y forma a
quien sigue el deporte, equipo o jugador, el Modo Rival al correcto». El prototipo solo enseña el diseño (qué se puede
encender y apagar). La lógica vive en el servidor y se construye al llevar cada deporte a la app.

**Cómo funciona hoy (revisado en el código, `functions/src/football/`):**
- Solo existe para fútbol. Básquetbol, NFL, béisbol y Motor no tienen servidor de avisos todavía.
- El servidor le pregunta al proveedor cada 15, 30 o 60 segundos según la liga (`poll-live.ts`), compara con lo que
  tenía guardado y de la diferencia saca los eventos: gol, gol anulado, inicio, medio tiempo, final, tarjetas, cambios y
  los cuatro de Modo Rival (`live-detect.ts`).
- A quién le llega: cada teléfono se apunta a «temas» por equipo y tipo de aviso (`fb_team_<id>_goals`, `…_rival_loss`,
  `fb_player_<id>_goals`, etcétera; `functions/src/shared/football/model.ts`). El servidor manda un solo mensaje por
  evento a los seguidores de los dos equipos, menos quien silenció ese partido. Seguir una liga no manda avisos.
- Modo Estadio retrasa el aviso 2, 5 o 10 minutos y, antes de mandarlo, revisa que el gol o la roja no se haya anulado.
- Retraso esperado entre la jugada y el aviso: de 15 a 75 segundos (estimado: lo que tarda el proveedor, más la consulta,
  más la entrega).
- Ya hay cuidado contra duplicados: un candado para que dos consultas no se encimen y marcas de «ya enviado».

**Huecos que se vieron (para cerrar en este paso):**
- Si el envío falla, el aviso se pierde: solo queda una advertencia en el registro, sin reintento (`notify.ts`).
- Nada mide cuántos avisos llegan ni cuánto tardan.
- Las pruebas existen (`scripts/fb-tests/`) pero nadie las corre de forma automática.
- Medio tiempo y final comparten tema, igual que inicio y retraso del inicio: con la app cerrada no se puede apagar uno
  solo de cada par.
- Por confirmar: los ajustes por partido parecen aplicarse solo con la app abierta; dos goles muy seguidos podrían
  mandar un solo aviso.

**Correcciones a este inventario, al revisar el código línea por línea para la tabla de reglas:**
- El recordatorio siempre sale unos 15 minutos antes (`detectReminders`); la opción de 5, 15 o 30 de la pantalla no
  llega al servidor.
- Los ajustes por partido se aplican solo con la app en primer plano (`fcmInit.ts`); confirmado.
- Dos goles del mismo equipo entre dos lecturas dan un solo aviso (`detectChanges` compara marcadores); confirmado.
- La goleada del Modo Rival es por 4 goles o más (`margin >= 4`); el prototipo decía 3.
- El aviso de jugador seguido no mira el silencio del partido (límite de cinco temas por condición de FCM).
- Seguir un partido suelto no manda avisos: solo hay temas por equipo y por jugador.
- Modo Estadio por partido (3 o 5 min, «me spoileó» +3 hasta 10) entrega por dispositivo y no retrasa inicio,
  alineaciones ni recordatorio (`estadio.ts`). Los temas con retraso de 2, 5 y 10 min son del modo general anterior.
- Los textos de los avisos están solo en español (`buildCopy`).

**Propuesta: un paso propio antes de la beta (paso 7 de la tabla de estado).**
1. **Tabla de reglas**, deporte por deporte: qué evento, qué texto, a quién le llega (sigue al equipo, al jugador, es su
   rival, silenció el partido, tiene Modo Estadio) y con qué retraso máximo. La aprueba el dueño; es la definición de
   «correcto».
2. **Prueba con partidos grabados.** Ya hay 10 partidos de fútbol grabados minuto a minuto
   (`docs/prototipos/f1/mediciones/`). Se pasan por el detector con usuarios de mentira (uno sigue al local, otro lo
   tiene de rival, otro silenció el partido…) y se comprueba que a cada quien le llega exactamente lo que marca la
   tabla, una sola vez. Se graba igual un puñado de partidos de cada deporte nuevo.
3. **Medición real en la beta:** cada aviso guarda la hora del evento y la hora del envío; con eso se ve el retraso de
   verdad y si algo dejó de llegar. Más reintento cuando el envío falla.
4. Que las pruebas corran solas en cada cambio del servidor.

## Preguntas abiertas para el dueño

- Notificaciones (tabla aprobada el 3-dic-2026; el dueño respondió en la página interactiva
  https://claude.ai/artifact/EAju4foadkkYQ8s8dqpEtQ y sus respuestas están en la sección 5 de
  `docs/NOTIFICACIONES_REGLAS.md`). Quedan dos confirmaciones chicas: si «Tu jugador es titular» debe llegar también a
  quien sigue al equipo (ahí el aviso del equipo no nombra al jugador), y el tiempo de la roja anulada (3 minutos),
  que no revisó.
- Temporadas anteriores (pedido del dueño, 3-dic-2026): ver «Temporadas anteriores» abajo. El dueño confirmó
  «reemplazar, no mezclar» (3-dic-2026).
- Noticias: ¿se va a publicar seguido en el sitio, o conviene que las notas automáticas tengan más peso?
- ¿El verde de marca y el azul de acento se quedan como están?
- Dos o tres apps cuyo aspecto le guste, para afinar tipografía y barra.
- Fútbol: ¿algo de lo que hace hoy la app que no esté en `docs/FUTBOL_INVENTARIO.md`, o alguna pantalla que le parezca
  la más floja, para darle prioridad?

## Temporadas anteriores (pedido del dueño, 3-dic-2026)

El dueño pide que la versión 2 conserve lo que la app ya hace: en una liga, elegir otra temporada y ver su tabla,
equipos, liguilla y todo lo de esa temporada. La app actual ya lo tiene (`SeasonSelector`, `useAvailableSeasons`,
datos pedidos al momento con `fbOnDemand`); al prototipo le falta.

- **En el prototipo**: selector de temporada en el perfil de liga, igual en todos los deportes. Fútbol ya lo tiene
  (ver «Hecho en el prototipo: fútbol» abajo) y quedó en la lista de comprobación de `MULTIDEPORTE_GUIA.md`.
- **Qué hay** (consultado el 3-dic-2026, 3 llamadas): Premier League 2010–2026, Liga MX 2016–2026, Champions League
  2011–2026. En todas: tabla, resultados, goles, alineaciones, goleadores y plantillas. Estadísticas por partido y
  por jugador: Premier desde 2014, Champions desde 2015, Liga MX todas.
- **Costo**: una temporada de una liga son unas 6 consultas (tabla, calendario con resultados, goleadores,
  asistencias, tarjetas, equipos). Una temporada terminada no cambia: se baja una vez y se guarda para siempre.
  30 ligas × 12 temporadas ≈ 2,200 consultas, repartidas de noche, primero las ligas principales. El detalle de cada
  partido viejo no se baja por adelantado: se pide la primera vez que alguien lo abre y queda guardado.
- **Archivo del proveedor anterior** (296 mil partidos, equipos, 18.7 mil jugadores en la base): la recomendación es
  **reemplazar, no mezclar**. Los números de equipos, jugadores y ligas son distintos en cada proveedor, y el archivo
  quedó congelado al cancelar la suscripción. No se borra todavía: lo usa la migración de jugadores seguidos de
  versiones viejas; queda guardado sin mostrarse hasta verificar la descarga nueva liga por liga. **Confirmado por el
  dueño el 3-dic-2026.** Sin comprobar: si ese archivo tiene temporadas más antiguas que el proveedor nuevo en alguna liga.
- Los cinco deportes están hoy en plan de 7,500 consultas al día (comprobado el 3-dic-2026), así que la descarga
  histórica de los demás deportes se puede hacer igual.

### Hecho en el prototipo: fútbol (3-dic-2026, por revisar con el dueño)

- **Cómo se usa**: en el perfil de liga, la temporada del encabezado es una pastilla con flecha («Apertura 2026 ⌄»,
  «Temporada 2026/27 ⌄»). Abre la hoja «Temporadas»: la actual primero con «En curso» y cada anterior con su campeón.
  Al elegir una, todo el perfil pasa a esa temporada (Clasificación, Liguilla o Cuadro, Grupos, Partidos, Líderes y
  Equipos) y junto a la pastilla aparece «↩ Actual». En las ligas, la tabla lleva arriba el campeón y abajo «La
  carrera por el primer lugar» de ese año. Las ligas que no tienen temporadas bajadas muestran solo el texto.
- **Qué trae** (82 temporadas y torneos, 20,954 partidos): Liga MX, 20 torneos (Apertura 2016 a Clausura 2026);
  Premier League y LaLiga, 16 temporadas (2010/11 a 2025/26); Champions League, 15 (2011/12 a 2025/26); Copa
  Libertadores, 7 (2019 a 2025); Copa del Rey, 8 (2018/19 a 2025/26).
- **La Liga MX se parte en torneos**: el proveedor guarda Apertura y Clausura en una sola «temporada»; aquí cada uno
  es una entrada de la lista, con su tabla, su Liguilla (y Play-In o Reclasificación) y su campeón.
- **Costo real**: 426 consultas, una sola vez (`fbh_fetch.py`). Ese día la cuenta de fútbol quedó en unas 2,000 de
  7,500. El detalle de cada partido viejo no se bajó: en el prototipo, al tocar uno sale un aviso; en la app se pedirá
  la primera vez que alguien lo abra.
- **Peso**: el índice pesa 3 KB y viaja al abrir; lo de cada liga (200 a 550 KB) se pide hasta que alguien elige una
  temporada. En la app será una temporada por petición, como hoy.
- **Errores del proveedor en datos viejos** (todos corregidos en `fbh_prep.py`; la app necesitará las mismas reglas):
  1. **Líderes con filas imposibles**: jugadores con más partidos de los que jugó su equipo (ej.: 72 partidos y 40
     goles en la Liga MX 2024/25; 66 partidos en la Premier 2024/25), a veces con un equipo en el que no jugaban ese
     año. Se descarta toda fila cuyo jugador tenga más partidos que su equipo en esa competencia y temporada.
  2. **Marcador duplicado en partidos con penales**: en 17 partidos la prórroga quedó anotada dos veces (la vuelta de
     la final del Apertura 2019 aparecía 4-2 en vez de 2-1). Regla: si hubo penales, la prórroga anotada es igual a
     los 90 minutos y el total es el doble, vale el marcador de los 90.
  3. **Tanda de penales marcada como partido normal** (final de la Champions 2011/12): si trae marcador de penales
     distinto de 0-0, se trata como partido con penales.
  4. **Una final al revés** (Copa del Rey 2019/20: la ganó la Real Sociedad 1-0 y el proveedor tiene 0-1): corrección
     a mano por número de partido. Hará falta una lista corta de correcciones manuales.
  5. **Tabla incompleta** (Clausura 2018 de la Liga MX: solo 7 jornadas): si la tabla no cuadra con los resultados
     en más de un tercio de sus filas, se usa la calculada con los resultados. También se calcula cuando no existe
     (Apertura 2025). La calculada no trae colores de zona y lo dice al pie.
  6. **Nombres de rondas que cambian de un año a otro** («8th Finals» y «Round of 16»; «Reclasificación», «Play-offs»
     y «Play-In»; el repechaje de la Champions llamado «Round of 32» un año): se unifican en `fbh_prep.py`.
- **Campeón**: en las ligas, el líder de la tabla final; en copas y Liga MX, el ganador de la final (global, luego
  penales). Revisados uno por uno los 74 de 2010 a mediados de 2025; los 7 de la temporada 2025/26 salen de la misma
  regla. El Clausura 2020 (cancelado) dice «Sin campeón».
- **Líderes de la Liga MX por torneo** (decisión del dueño, 3-dic-2026: «Apertura y Clausura tienen goleadores
  individuales»): el proveedor los da de la temporada entera, así que se suman aquí con los goles, asistencias y
  tarjetas de cada partido (`fbh_fetch.py goles`: 20 partidos por consulta, 170 consultas para los 20 torneos, una
  sola vez; `lideres_torneo` en `fbh_prep.py`). Los goles de cada partido cuadran con su marcador en los 20 torneos.
  No cuentan los penales de las tandas ni se le anotan al jugador sus autogoles. La cuenta incluye la Liguilla (y
  Play-In o Reclasificación), como en la temporada en curso, y la pantalla lo dice; el título oficial de goleo solo
  cuenta la fase regular. En el Clausura 2018 el proveedor no trae alineaciones ni tarjetas: ese torneo solo muestra
  goles y asistencias, sin el número de partidos. La app necesitará la misma suma (un trabajo del servidor al cerrar
  cada torneo) y también durante cada Clausura en curso, porque ahí el proveedor ya trae sumados los goles del
  Apertura.
- **Límites conocidos**: los equipos que ya no juegan ninguna liga actual no tienen perfil (aviso al tocarlos). Los
  equipos de rondas previas de las copas van con siglas en lugar de escudo.
- **Pruebas**: `v2_pruebas.js` abre cuatro temporadas anteriores (torneo de Liga MX, liga, copa con grupos y copa sin
  tabla) y recorre sus pestañas y la hoja.
- **Sigue**: el mismo selector en los demás deportes (NBA y LNBP, NFL, MLB y LMB, Fórmula 1) con la pieza común.

### Hecho en el prototipo: NBA (3-dic-2026, por revisar con el dueño)

- **Cómo se usa**: igual que en fútbol. En el perfil de la NBA la pastilla «Temporada 2026/27 ⌄» abre la hoja
  «Temporadas» (18 anteriores, de 2025/26 a 2008/09, cada una con su campeón). Al elegir una, el perfil pasa a esa
  temporada con cuatro pestañas: **Clasificación** (Oeste y Este, con casa, visita y puntos por partido),
  **Playoffs** (campeón arriba y cada ronda con sus series y el marcador de cada juego; Play-In desde 2020/21),
  **Partidos** (por mes, del más reciente al más antiguo) y **Equipos**. «↩ Actual» regresa a la temporada en curso.
- **Sin Líderes en temporadas anteriores**: el proveedor no da líderes por temporada, solo las estadísticas de
  jugadores partido por partido (unas 1,300 consultas por temporada). No se bajaron; decidir si vale la pena.
- **Costo real**: 39 consultas de la cuenta de básquetbol (aparte de la de fútbol), una sola vez: partidos y tabla de
  cada temporada (`bkh_fetch.py`) y las eliminatorias de la NBA Cup de tres años.
- **Peso**: índice de 1 KB al abrir; cada temporada (unos 50 KB, 1,300 partidos) se pide hasta que alguien la elige.
- **Lo que hubo que deducir o corregir** (`bkh_prep.py`; la app necesitará las mismas reglas):
  1. **Los partidos llegan sin fase**: pretemporada, fase regular, Play-In y primera ronda vienen sin etiqueta. La
     fase regular se delimita con el día inaugural y el último día de cada temporada (tabla propia; comprobado que
     cada equipo suma sus 82, 66 o 72 partidos). En 2019/20 se descartan los ensayos de la burbuja.
  2. **Rondas de playoffs mal etiquetadas** (la primera ronda llega sin etiqueta o como «Quarter-finals»; el Play-In
     como «Semi-finals» y «Final»): la ronda se saca del camino de cada equipo, no de la etiqueta. Un cruce de un
     solo partido después de la fase regular es Play-In.
  3. **No hay tabla antes de 2019/20**: se calcula con los resultados. En los empates el orden puede no coincidir
     con el oficial (los criterios de la NBA usan campeones de división) y la pantalla lo dice. Desde 2019/20 se usa
     la del proveedor, y sus ganados y perdidos coinciden con los calculados en los 30 equipos de cada temporada.
  4. **La NBA Cup va en otra liga del proveedor** (404 en 2023, 422 después): sus cuartos y semifinales cuentan para
     la tabla, así que se agregan; la final no cuenta.
  5. **Faltan partidos en 2018/19**: el proveedor no tiene los juegos 4 a 6 de la final del Este ni las Finales
     (Toronto 4–2 a Golden State). Se agregaron **a mano** los 9 marcadores (lista `MANUAL`); sin ellos esa temporada
     no tendría campeón. Es la única corrección a mano de la NBA.
- **Límites conocidos**: al tocar un partido anterior sale un aviso (el detalle no se bajó; en la app se pide al
  abrirlo). Los equipos llevan su nombre de hoy (los Nets de 2010 salen como Brooklyn). Al tocar un equipo se abre
  su perfil de hoy. La LNBP todavía no tiene perfil de liga en el prototipo: su selector se hace junto con esa
  pantalla (el proveedor tiene sus temporadas desde 2011/12).
- **Pruebas**: `v2_pruebas.js` abre dos temporadas anteriores de la NBA (2015/16, con tabla calculada y sin Play-In, y
  2024/25, con Play-In y NBA Cup) y recorre sus pestañas, conferencias y meses.

### Hecho en el prototipo: NFL (3-dic-2026, por revisar con el dueño)

- **Cómo se usa**: igual que en fútbol y NBA. En el perfil de la NFL la pastilla «Temporada 2026 ⌄» abre la hoja
  «Temporadas» (16 anteriores, de 2025 a 2010, cada una con su campeón). Al elegir una: **Clasificación** (AFC, NFC
  o Divisiones, con los clasificados marcados), **Playoffs** (campeón y Super Bowl arriba, y cada ronda con sus
  partidos y quién descansó), **Partidos** (por semana, de la más reciente a la primera) y **Equipos**.
- **Sin Líderes en temporadas anteriores**: el proveedor tiene estadísticas de temporada por jugador solo desde 2022
  (32 consultas por temporada). No se bajaron; decidir si se agregan para 2022 a 2025.
- **Costo real**: 33 consultas de la cuenta de NFL (aparte de la de fútbol), una sola vez (`nfh_fetch.py`), más 5 de
  comprobación.
- **Peso**: índice de menos de 1 KB al abrir; cada temporada pesa unos 10 KB.
- **Lo que hubo que deducir o corregir** (`nfh_prep.py`; la app necesitará las mismas reglas). Después de
  corregir, **los ganados, perdidos y puntos de los 32 equipos coinciden con la tabla del proveedor en las 16
  temporadas**:
  1. **Sin semana ni fase hasta 2020**: se deducen por fecha (la temporada empieza la semana del Día del Trabajo de
     EE. UU.; cada semana va de jueves a miércoles; 17 semanas hasta 2020 y 18 desde 2021). Desde 2021 se usa la
     semana del proveedor.
  2. **Partidos de tiempo extra sin estado**: llegan con marcador y estado vacío; cuentan como terminados.
  3. **La tabla del proveedor nunca trae empates** (San Francisco 2012 sale 11-4-0 en vez de 11-4-1) y su «lugar 1»
     de la división no respeta desempates (dos casos: AFC Sur 2016 y NFC Oeste 2010). La tabla se calcula con los
     resultados y el campeón de división es el que descansó o fue local en la ronda de comodines.
  4. **Partidos que el proveedor no tiene (10, agregados a mano)**: Vikings en Eagles (2010), cinco de lunes por la
     noche de 2018, Texans en Chiefs (2020) y tres de playoffs de 2021 (Patriots en Bills, Steelers en Chiefs y
     Bengals en Titans; el proveedor reutilizó sus números para partidos de 2022).
  5. **Marcadores mal (6, corregidos a mano)**: uno de 2014 con solo la primera mitad, dos de 2016 con un marcador
     parcial y tres de 2017 cuyo total no coincide con la suma de sus propios cuartos.
  6. **Un partido cancelado guardado con marcador** (Bills en Bengals, 2022): se descarta.
- **Lugares de los clasificados**: salen de los cruces de playoffs (en comodines el 3 recibe al 6 y el 4 al 5, y el 2
  al 7 desde 2020; en la divisional el 1 recibe al peor sembrado que quede; siempre es local el mejor sembrado), así
  que coinciden con los oficiales. Un solo caso que los cruces no deciden (AFC 2017) y ahí el orden por diferencia de
  puntos también da el oficial.
- **Límites conocidos**: entre los equipos eliminados, el orden de los empatados puede no ser el oficial (la
  pantalla lo dice). Al tocar un partido sale un aviso (el detalle no se bajó). Los equipos llevan su nombre y sede
  de hoy (los Raiders de 2015 salen como Las Vegas).
- **Pruebas**: `v2_pruebas.js` abre dos temporadas (2015, de 17 semanas y 6 clasificados por conferencia, y 2022, de
  18 y 7) y recorre sus pestañas, vistas de la tabla y semanas.

### Hecho en el prototipo: MLB (3-dic-2026, por revisar con el dueño)

- **Cómo se usa**: en el perfil de Grandes Ligas la temporada es la pastilla «Temporada 2026 ⌄», que abre la hoja
  «Temporadas» (10 anteriores, cada una con su campeón). Al elegir una, el perfil tiene **las mismas pestañas que la
  temporada en curso**: **Clasificación** (Liga Americana, Liga Nacional o Divisiones), **Postemporada** (campeón y
  cada serie juego por juego), **Números** (la temporada regular en números y los mejores equipos) y **Equipos**.
  «↩ Actual» regresa a 2026.
- **Qué temporadas**: 2015, 2016, 2017, 2018, 2020, 2021, 2022, 2023, 2024 y 2025. A 2010-2014 y 2019 les faltan entre
  11 y 23 juegos en el proveedor (la tabla quedaría uno o dos juegos corta): los datos están armados pero la pantalla
  no las ofrece hasta que el dueño decida.
- **Costo real**: 68 consultas de la cuenta de béisbol (aparte de la de fútbol), una sola vez, para MLB y LMB juntas
  (`bbh_fetch.py`): 2 por temporada.
- **Peso**: índice de menos de 1 KB al abrir; cada temporada pesa 4 KB (no lleva los 2,430 juegos: la tabla y los
  números se calculan al armar).
- **Comprobación**: cada equipo suma sus 162 juegos (60 en 2020; 163 con juego de desempate); 2024 y 2025 coinciden
  con la tabla del proveedor; cada serie de postemporada cierra con las victorias que pide su formato; el campeón
  coincide con una lista propia; los seis, cinco u ocho clasificados por liga quedan en su lugar oficial.
- **Lo que hubo que poner o corregir** (`bbh_prep.py`; la app necesitará lo mismo):
  1. **Separar la temporada regular**: el proveedor no la distingue de la pretemporada. Tabla propia con el día
     inaugural de cada año, las series inaugurales en el extranjero y un cupo de juegos por equipo.
  2. **Postemporada**: las etiquetas del proveedor se traducen a Comodines, Serie Divisional, Serie de Campeonato
     y Serie Mundial; los comodines de 2020 llegan sin etiqueta y el desempate de 2013 llega como semifinal.
  3. **Dos juegos agregados a mano**: el 6 de la Serie Mundial 2020 y el 7 de la de 2025 no están en el proveedor.
  4. **Lugar de los clasificados**: no se desempata con reglas (cambian cada pocos años); sale de quién recibió a
     quién en el cuadro. Así 2020 (ocho por liga) y los empates quedan como en la lista oficial.
  5. **Nombre de entonces**: Cleveland es «Indians» hasta 2021 (con sus siglas en vez del escudo de hoy) y los
     Athletics son «Oakland Athletics» hasta 2024.
- **Los juegos no se abren**: al tocar un juego de una serie sale el aviso de que en la app se abre el juego
  completo (igual que en NBA y NFL).

### Hecho en el prototipo: LMB (3-dic-2026, por revisar con el dueño)

- **Qué hay**: en el perfil de la Liga Mexicana de Béisbol, la misma pastilla y la misma hoja, con 5 temporadas
  (2021 a 2025). Mismas pestañas: **Clasificación** (Zona Norte o Zona Sur), **Postemporada** (Serie del Rey,
  Series de Campeonato, Series de Zona y Primer Playoff, juego por juego), **Números** y **Equipos**.
- **Por qué solo desde 2021**: es el formato de hoy y se pudo comprobar (campeón, cuadro completo, los seis
  clasificados por zona y la tabla de 2023 contra la del proveedor). De 2019 hacia atrás el formato cambia casi cada
  año (puntos por vuelta en 2019, dos torneos en 2018, juego de comodín, 16 equipos) y 2020 no se jugó.
- **Costo**: ninguno extra; salió de las mismas 68 consultas de béisbol.
- **Lo que hubo que poner** (`bbh_prep.py`): Durango y León cambiaron de número en el proveedor; los Generales de
  Durango (hasta 2023) y los Mariachis de Guadalajara (2021 a 2023) llevan su nombre de entonces y sus siglas en vez
  de escudo; al tocarlos se abre el equipo de hoy que ocupa su lugar (Caliente de Durango y Charros de Jalisco).

### Hecho en el prototipo: Fórmula 1 (3-dic-2026, por revisar con el dueño)

- **Cómo se usa**: en «Campeonato» (Fórmula 1 → «Ver campeonato completo») la temporada es la misma pastilla
  «Temporada 2026 ⌄», que abre la hoja «Temporadas» (14 anteriores, de 2025 a 2012, cada una con su campeón de
  pilotos). Al elegir una: **Tabla** (pilotos o constructores, con victorias y podios), **Carreras** (cada Gran
  Premio con su ganador; al tocarlo se abre la clasificación completa, quién largó primero y la vuelta rápida) y
  **Escuderías** (cada equipo con los pilotos que corrieron con él). «↩ Actual» regresa a 2026.
- **Pestañas distintas a las de la temporada en curso**: en 2026 son Tabla, Por carrera y Evolución; en las
  anteriores, Tabla, Carreras y Escuderías. «Por carrera» y «Evolución» necesitan los puntos de cada carrera, que
  el proveedor no da (cambiaron las reglas de puntos, los sprints y los medios puntos); se pueden calcular después.
- **Costo real**: 621 consultas de la cuenta de Fórmula 1 (aparte de la de fútbol), una sola vez (`f1h_fetch.py`):
  3 por temporada más 2 por carrera.
- **Peso**: índice de 1 KB al abrir; cada temporada pesa de 12 a 17 KB.
- **Comprobación**: las victorias de cada piloto, contadas carrera por carrera, coinciden con las de la tabla del
  proveedor en las 14 temporadas (291 carreras).
- **Lo que hubo que poner o corregir** (`f1h_prep.py`; la app necesitará las mismas tablas):
  1. **Nombre del equipo por época**: el proveedor da el de hoy para cada número (Toro Rosso de 2015 sale como
     «Racing Bulls», Renault de 2018 como «Alpine», Alfa Romeo como «Kick Sauber», Racing Point como «Aston
     Martin»). Tabla propia con nombre y color por época. El logo solo se usa cuando el equipo se llamaba como hoy;
     si no, van sus iniciales en su color.
  2. **Dos números para el mismo equipo** en 2015 (Manor) y 2024 (Sauber): se unen.
  3. **Gran Premio de Europa**: el proveedor usa el número del de Azerbaiyán para Valencia 2012 y Bakú 2016.
  4. **Medios puntos de 2021** (Bélgica): los de pilotos llegan como texto y la tabla de constructores llega sin
     ellos (613 en vez de 613.5); se toma la suma de sus pilotos.
  5. **Motivos de abandono** en inglés y con muchas variantes: diccionario al español.
  6. **Carreras canceladas o pospuestas** (2020 a 2023): se descartan. Tres resultados de 2020 llegan sin piloto
     (suplentes en Sakhir y Abu Dabi) y no se muestran.
- **Límites conocidos**: «Largó primero» sale de la parrilla de salida (con sanciones), no de la clasificación, así
  que no siempre es quien hizo la pole. Los sprints no se muestran. Las fechas van en la zona del teléfono, como en
  el resto de la app (Australia 2015 sale el 14 de marzo en México). Solo abren perfil los pilotos y escuderías que
  siguen en la parrilla de 2026; los demás muestran un aviso.
- **Pruebas**: `v2_pruebas.js` abre dos temporadas (2015, con equipos que ya no existen, y 2021, con carreras
  canceladas y medios puntos) y recorre sus pestañas y las hojas de cada Gran Premio.
