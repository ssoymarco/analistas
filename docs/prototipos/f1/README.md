# Prototipo común multideporte (antes «de Fórmula 1»)

Prototipo navegable con datos reales de API-Sports. Publicado en https://claude.ai/artifact/5jnMM1mE2fXkbiuDVexmR7.
Reglas comunes y pasos para sumar un deporte: `docs/MULTIDEPORTE_GUIA.md`. Decisiones y pendientes:
`docs/MULTIDEPORTE_PENDIENTES.md`.

No es código de la app. Es el cascarón de todos los deportes: cambio de deporte, Favoritos, Siguiendo,
notificaciones, Modo Estadio, básquetbol (por día y con el detalle de la NBA), Motor (Fórmula 1 completa) y NFL
(la semana, la previa, el partido terminado y los perfiles de equipo, jugador y liga) y béisbol (día por día, fuera de temporada, previa, juego en vivo con una muestra real, juego terminado y perfiles de equipo y liga). Falta: el vivo de Fórmula 1 y de NFL.

Comparte los estilos del prototipo de NBA (`../multideporte/template.html` y `extra.css`) y **su código**: `build.py`
incrusta `../multideporte/app.js` como módulo para las pantallas de partido, equipo, jugador y liga de la NBA.

| Archivo | Qué es |
| --- | --- |
| `proto/` | Lo que se publica: `index.html`, `data.json` (F1 2026 hasta Qatar), `tracks.json`, `flow.json`, `fav.json`, `nba.json`, `nbafull.json` (temporada de la NBA con estadísticas), `nfl.json` (NFL 2026), `bb.json` (MLB y LMB 2026), `bb_live.json` (muestra del vivo de béisbol: cinco juegos de la LMP medidos el 2-dic-2026) e `img/`. |
| `app.js`, `f1.css` | El cascarón (cambio de deporte, Favoritos, Siguiendo, notificaciones) y lo propio de F1. También la pieza común `camino()`: «Su camino en la tabla» con los dos equipos de un partido, que usan las previas de fútbol (`FBP.duo`), NFL y NBA (`tablePath`). Y la pieza común `cuadro()`: el cuadro de eliminatorias (columnas por ronda), que usan el perfil de liga de fútbol (`FBP.bracket`) y la pestaña Tabla de un partido de eliminatoria en fútbol (`paneKO`), NBA (`paneCuadro`: playoffs y NBA Cup) y NFL (`poBracket`). |
| `la.js`, `la.css` | Maquetas de las **Live Activities** de cada deporte (fútbol, NBA, NFL, béisbol y Motor): la tarjeta de la pantalla de bloqueo y la Dynamic Island (compacta, expandida y mínima) en cinco momentos. Se arma sola como `v2.js`: agrega sus controles al encabezado de la página y dibuja una pantalla de bloqueo encima del teléfono; no toca el estado del cascarón. Todas sus clases empiezan con `la` para no chocar con las de los deportes. |
| `nfl.js`, `nfl.css` | NFL como módulo dentro del cascarón: semana por semana y detalle del partido. |
| `nfl_fetch.py` | Descarga la NFL del proveedor a `api_nfl/`: calendario, tabla, planteles, reporte de lesiones, el detalle de los partidos jugados (`nfl_fetch.py all`) y los momios e historial de la semana próxima. |
| `nfl_medir.py` | Consulta un partido de NFL en vivo (marcador cada 15 s, estadísticas cada 30-60 s) y guarda cada lectura, para medir al proveedor y armar el índice de presión por tramos. |
| `nfl_vivo.py` | Convierte la medición en vivo de un partido de NFL (`mediciones/nfl_<id>.tar.gz`) en el partido reproducible del prototipo: lo agrega a `proto/nfl.json` (clave `L`: lecturas, anotaciones como fueron llegando y fotos de las estadísticas de jugadores). Con `informe` imprime cada cuánto actualizó el proveedor. `nfl_prep.py` lo llama al final. |
| `nfl_prep.py` | Arma `proto/nfl.json`, los escudos (`img/af*.webp`) y una hoja de fotos por equipo (`img/afs*.webp`). Calcula promedios y lugar de cada equipo, el organigrama por uso y la lectura de los momios. Incluye la tabla propia de equipos (abreviatura, colores, conferencia, división). |
| `nfl_api.tar.gz` | Las respuestas del proveedor usadas para la NFL (2-dic-2026), para rearmar los datos sin volver a pedirlas. `nfl_prep.py` la descomprime sola. |
| `bb.js`, `bb.css` | Béisbol (MLB y LMB) como módulo dentro del cascarón: día por día, fuera de temporada, previa, juego en vivo, juego terminado, equipo y liga. Todo se calcula a la hora del prototipo. |
| `bb_prep.py` | Arma `proto/bb.json` y los logos (`img/bb*.webp`): juegos, series, cuadro de postemporada, probabilidad de ganar por entrada e historial. Incluye las tablas propias de equipos. |
| `bb_fetch.py` | Descarga béisbol (MLB, LMB y, como liga en curso, la LMP) a `api_bb/`: calendario 2026 y 2027, equipos, tablas, estadísticas de equipo, historial y momios. Con `hist`, todas las temporadas desde 2010 (MLB) y 2008 (LMB). |
| `bk_medir.py` | Mide el reloj de la NBA: consulta todos los partidos de un día cada 15 s (una llamada), guarda cada cambio de estado, minuto y marcador y resume cada cuánto cambia el minuto en juego. |
| `bb_medir.py` | Consulta todos los juegos de béisbol del día cada 15 s (una llamada) y guarda cada cambio, para medir el vivo. |
| `bb_live_prep.py` | Convierte una medición (`mediciones/bb_lmp_1202.tar.gz`) en `proto/bb_live.json`: quita las copias viejas del proveedor y reconoce las entradas extra. |
| `bb_api.tar.gz` | Las respuestas del proveedor usadas para béisbol (2-dic-2026), sin las temporadas anteriores (se bajan con `bb_fetch.py hist`, 36 llamadas). |
| `fb.js`, `fb.css` | Fútbol rediseñado (versión 2) como módulo dentro del cascarón: día por día con filtros, previa, partido terminado (resumen, cancha con alineaciones, estadísticas con gráficas, tabla, historial), hoja del jugador y liga provisional. Local primero. Todo se calcula a la hora del prototipo. |
| `fbp.js`, `fbp.css` | Perfiles de fútbol: equipo, jugador, liga (con el cuadro de las copas y la Liguilla) y la búsqueda de fútbol, con sus gráficas. Usa `proto/fbp.json`, que se carga después de abrir. |
| `fb_prep.py` | Arma `proto/fb.json`, `proto/fbp.json` y `proto/fbi.json` (todos los escudos y logotipos de fútbol en un solo archivo; el artefacto admite 512 archivos y con uno por escudo se llenaba. Sueltos en `img/` solo quedan los 22 que usa la parte común en Siguiendo y Noticias): partidos, eventos (la tanda de penales aparte), alineaciones, estadísticas, jugadores, tablas, previas (consenso de momios sin casas, bajas) e historial. Incluye nombres en español, nombres cortos y colores de equipo revisados. |
| `fb_fetch.py` | Descarga fútbol a `api_fb/`: los partidos de nueve días, el detalle de los terminados (de 20 en 20), tablas, previas e historial; `fb_fetch.py probable` baja la última alineación de los equipos que no tienen ninguna (para la «alineación probable»). **Usa la cuenta de la app en producción (7,500 llamadas al día): unas 70 llamadas; no repetir sin necesidad.** `fb_fetch.py hoy <fecha>` vuelve a pedir un día y lo ya empezado; `fb_fetch.py dt` baja la ficha de los entrenadores de LaLiga y `fb_fetch.py perfiles [jugadores]` lo de los perfiles (unas 220 llamadas la primera vez). |
| `fb_medir.py` | Mide partidos de fútbol en vivo: una llamada por minuto para hasta 20 partidos (`fb_medir.py <minutos> <id>…`); guarda cada lectura en `mediciones/fb_<id>.jsonl`. `fb_prep.py` las convierte en el índice de presión y en el partido «vuelto a jugar» de los momentos «Mié 2 dic · 13:12» y «13:53». |
| `fb_api.tar.gz` | Las respuestas del proveedor usadas para fútbol (2-dic-2026), sin los escudos originales (`fb_prep.py` los vuelve a bajar si faltan). |
| `fbh.js`, `fbh.css` | **Selector de temporada.** `SEAS` es la pieza común a todos los deportes (la pastilla del encabezado del perfil de liga, la hoja «Temporadas» y «↩ Actual»; clases `sea`). `FBH` son las temporadas anteriores de fútbol: lee el índice `proto/fbh.json` al abrir y pide `proto/fbh_<liga>.json` hasta que alguien elige una temporada. Cada temporada anterior tiene una clave numérica (liga × 100000 + año × 10 + torneo; en la Liga MX el torneo es 1 Apertura o 2 Clausura) que se da de alta como una liga más, así `fbp.js` la dibuja con el mismo código. En la pantalla, `c.lg` es la liga y `c.ss` la temporada elegida; para abrirla directo: `FB.nav('fbl', '262@26220251')`. |
| `fbh_fetch.py` | Descarga a `api_fbh/` las temporadas anteriores de las seis competencias con perfil (lista de temporadas, partidos, tabla y líderes: 6 llamadas por temporada). **Usa la cuenta de la app en producción: 426 llamadas la primera vez (3-dic-2026); lo ya bajado no se vuelve a pedir.** `fbh_fetch.py cuenta` dice cuántas faltan sin hacer ninguna. `fbh_fetch.py goles` baja los goles, asistencias, tarjetas y minutos de cada partido de la Liga MX (20 partidos por llamada, 170 llamadas una sola vez) para sacar los líderes de cada torneo. |
| `fbh_prep.py` | Arma `proto/fbh.json` y `proto/fbh_<liga>.json` (82 temporadas y torneos, 20,954 partidos). Calcula el campeón, parte la Liga MX en Apertura y Clausura, calcula la tabla cuando el proveedor no la tiene o la tiene mal, y corrige errores del proveedor en datos viejos (ver `docs/REDISENO_V2.md`, «Temporadas anteriores»). Toma nombres, siglas y colores de `fb_prep.py`. Correrlo después de `fb_prep.py` (lee `proto/fb.json` para saber qué equipos ya existen). |
| `bkh.js` | **Temporadas anteriores de la NBA** (`BKH`): la hoja «Temporadas» y el perfil de liga de una temporada anterior (Clasificación, Playoffs, Partidos, Equipos). Usa la pieza común `SEAS` de `fbh.js` y las piezas del módulo de NBA. `build.py` lo engancha al módulo de NBA sin tocar `../multideporte/app.js`. |
| `bkh_fetch.py` | Descarga a `api_bkh/` los partidos y la tabla de cada temporada anterior de la NBA y las eliminatorias de la NBA Cup (39 llamadas de la cuenta de básquetbol, una sola vez). `bkh_fetch.py cuenta` dice cuántas faltan. |
| `bkh_prep.py` | Arma `proto/bkh.json` y `proto/bkh_nba_<año>.json` (18 temporadas, 23,124 partidos): delimita la fase regular, deduce las rondas de playoffs y el Play-In, calcula la tabla donde el proveedor no la tiene y agrega a mano los 9 partidos que faltan de 2018/19. |
| `bkh_api.tar.gz` | Las respuestas del proveedor que usa `bkh_prep.py` (se descomprime solo si falta `api_bkh/`). |
| `nfh.js` | **Temporadas anteriores de la NFL** (`NFH`): la hoja «Temporadas» y el perfil de liga de una temporada anterior (Clasificación, Playoffs, Partidos, Equipos). Usa `SEAS` y las piezas de `nfl.js` (`NF.x`). |
| `nfh_fetch.py` | Descarga a `api_nfh/` los partidos y la tabla de cada temporada anterior de la NFL (33 llamadas de la cuenta de NFL, una sola vez). `cuenta` dice cuántas faltan; `lideres` bajaría además las estadísticas de temporada por jugador (desde 2022, 32 llamadas por temporada; no se ha usado). |
| `nfh_prep.py` | Arma `proto/nfh.json` y `proto/nfh_<año>.json` (16 temporadas, 4,363 partidos): deduce semanas y rondas, calcula la tabla (con empates), corrige campeones de división y agrega o corrige a mano 16 partidos. Comprueba que ganados, perdidos y puntos de los 32 equipos coincidan con la tabla del proveedor. |
| `nfh_api.tar.gz` | Las respuestas del proveedor que usa `nfh_prep.py`. |
| `f1h.js` | **Temporadas anteriores de Fórmula 1** (`F1H`): la hoja «Temporadas» y el campeonato de una temporada anterior (Tabla, Carreras con la clasificación de cada Gran Premio, Escuderías). Usa `SEAS`; la hoja de un Gran Premio es `seas:f1-r<id>`. |
| `f1h_fetch.py` | Descarga a `api_f1h/` los campeonatos, el calendario y, de cada carrera, la clasificación y la parrilla de las temporadas anteriores (621 llamadas de la cuenta de Fórmula 1, una sola vez). `cuenta` dice cuántas faltan. |
| `f1h_prep.py` | Arma `proto/f1h.json` y `proto/f1h_<año>.json` (14 temporadas, 291 carreras): nombre y color del equipo por época, Grandes Premios en español, motivos de abandono traducidos y medios puntos de 2021. Comprueba las victorias de cada piloto contra la tabla del proveedor. |
| `f1h_api.tar.gz` | Las respuestas del proveedor que usa `f1h_prep.py`. |
| `bbh.js` | **Temporadas anteriores de béisbol** (`BBH`): la hoja «Temporadas» y el perfil de liga de una temporada anterior de MLB o LMB (Clasificación, Postemporada, Números, Equipos). Usa `SEAS` y las piezas de `bb.js` (`BB.x`). De MLB solo ofrece las temporadas completas; de LMB, 2021 a 2025. |
| `bbh_fetch.py`, `bbh_api.tar.gz` | Descarga a `api_bbh/` los juegos y la tabla de cada temporada anterior de MLB (2010 a 2025) y LMB (2008 a 2025): 68 llamadas de la cuenta de béisbol, una sola vez. Lo que se encontró está en `MULTIDEPORTE_PENDIENTES.md`. |
| `bbh_prep.py` | Arma `proto/bbh.json`, `proto/bbh_mlb_<año>.json` (16 temporadas de MLB, 4 KB cada una) y `proto/bbh_lmb_<año>.json` (5 de LMB): separa la temporada regular de la pretemporada, calcula la tabla y los números, arma las series de postemporada y saca del cuadro el lugar oficial de cada clasificado. Marca las 6 temporadas a las que les faltan juegos. |
| `fbh_api.tar.gz` | Las respuestas del proveedor de las temporadas anteriores de fútbol (3-dic-2026), sin los escudos (`fbh_prep.py` los vuelve a bajar si faltan). |
| `ap.js`, `ap.css` | Pantallas comunes rediseñadas (versión 2): Noticias (lista y nota), Perfil, Racha, Hazte Titular y búsqueda global. La barra inferior queda en Partidos · Siguiendo · Noticias · Perfil. |
| `ap_prep.py`, `ap_wp.json` | Arma `proto/ap.json` y las imágenes `img/ap_*.webp` (incluida `img/ap_ico.webp`, la hoja con los 13 íconos de la app que toma de `assets/`): la nota real más reciente del sitio del dueño (respuesta guardada en `ap_wp.json`; `ap_prep.py bajar` la vuelve a pedir) y notas de ejemplo escritas solo con resultados que ya están en el prototipo. |
| `v2.css`, `v2.js` | Rediseño de la versión 2 (`docs/REDISENO_V2.md`): la barra fija de arriba de la página para comparar opciones (barra inferior en iPhone y Android, tipografía, cifras y color) sobre las mismas pantallas. Abre con lo ya decidido (oscuro «Gris iOS», claro «Neutro»); con «Anterior» y «Sistema» se ve como antes. No toca el cascarón ni los deportes. Incluye el menú «Cambiar de deporte» y las hojas en vidrio (iPhone) y Material 3 (Android). |
| `proto/fonts/` | Tipografías candidatas del rediseño (woff2, licencia SIL OFL 1.1; ver `LICENCIAS.md` ahí). Se publican junto con `index.html`. |
| `v2_pruebas.js` | Prueba automática: recorre todas las pantallas y revisa contraste, restos de azul, desbordes y errores con cada tema y paleta, y qué textos se cortan con cada tipografía (`node v2_pruebas.js`, con el prototipo servido en el puerto 8766). |
| `build.py` | Une estilos compartidos + `f1.css` + `nfl.css` + `bb.css` + `fb.css` + `fbp.css` + `fbh.css` + `ap.css` + `v2.css` + `app.js` + `nfl.js` + `bb.js` + `fb.js` + `fbp.js` + `fbh.js` + `ap.js` + el módulo de NBA + `v2.js` en `proto/index.html`. |
| `fetch.py` | Descarga la temporada del proveedor a una carpeta `api/` (no está en el repositorio). Respeta ~300 llamadas por minuto. |
| `prep.py` | Arma `proto/data.json` e `img/` desde `api/`. Incluye las tablas propias (abreviaturas, países, colores, nombres en español). |
| `hist.py` | Descarga podio y pole de cada carrera 2012-2024 (ganadores anteriores por circuito). |
| `tracks.py` | Dibuja los trazados propios (`proto/tracks.json`): forma del catálogo abierto `bacinger/f1-circuits`, sectores/meta/sentido de OpenF1 y curvas de datos de la comunidad. |
| `telemetria.py` | Baja de OpenF1 una vuelta de carrera por circuito con sus tiempos de sector. |
| `flujo.py` | Posición vuelta por vuelta de cada carrera (`proto/flow.json`), desde OpenF1. |
| `favoritos.py` | Partidos reales de fútbol y NBA para la pantalla de Favoritos (`proto/fav.json`). |
| `medir.py` | Consulta una sesión cada 10 s y registra cada cambio, para medir qué tan seguido actualiza el proveedor en vivo. |

## Dos ramas trabajan sobre este prototipo

`claude/great-lamport-j0n0sz` (NFL) y `claude/cool-bell-nyd6gk` (béisbol y arreglos compartidos) publican en el mismo
artefacto. Regla del dueño (2-dic-2026) para la rama de NFL: **antes de cada publicación al artefacto y de cada push,
traer y fusionar `claude/cool-bell-nyd6gk` y volver a armar con `build.py`**; después, pruebas, y antes de publicar,
comparar con la versión viva del artefacto para no pisar el trabajo de la otra conversación.

Desde el 2-dic-2026 hay una tercera: `claude/dazzling-shannon-410m7a` (rediseño de la versión 2: `v2.css`, `v2.js`,
`v2_pruebas.js` y dos sumas en `build.py`). **Quien publique desde otra rama debe traerla y fusionarla antes**; si no, el
artefacto pierde la barra «Rediseño v2» hasta la siguiente publicación del rediseño.

Para verlo: `cd docs/prototipos/f1/proto && python3 -m http.server 8766` y abrir http://127.0.0.1:8766.
