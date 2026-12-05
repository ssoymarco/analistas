# Guía multideporte: cómo se agrega un deporte sin empezar de cero

Última actualización: 2 dic 2026. Todo deporte nuevo (béisbol…) se construye sobre lo que ya se decidió con
NBA y Fórmula 1. Las decisiones del dueño están en `docs/MULTIDEPORTE_PENDIENTES.md`; aquí va el resumen que hay que
respetar y la lista de pasos.

Prototipo común (base de código y de diseño): `docs/prototipos/f1/`, publicado en
https://claude.ai/artifact/5jnMM1mE2fXkbiuDVexmR7. A pesar del nombre de la carpeta, ya es el cascarón de todos los
deportes: Favoritos, Siguiendo, notificaciones, básquetbol (por día, con el detalle del partido, equipos, jugadores y
liga de la NBA), Motor y NFL (en curso). **Un deporte nuevo se agrega ahí**, no en un prototipo aparte.

Las pantallas de la NBA no se copiaron: `build.py` toma `docs/prototipos/multideporte/app.js` y lo incrusta como
módulo (`NB`). Para cambiar algo de la NBA se edita ese archivo y se vuelve a armar. Un deporte nuevo puede
escribirse directo en `docs/prototipos/f1/app.js` o como módulo aparte con el mismo patrón.

## Lo que es igual en todos los deportes

| Pieza | Regla |
| --- | --- |
| Cambio de deporte | Dos entradas a la misma lista: el título de arriba (desplegable) y la primera pestaña de abajo. |
| Primera pestaña | Nombre e ícono según el deporte: Fútbol «Partidos» (cancha), Básquetbol «Partidos» (balón), NFL «Partidos» (balón de americano), Motor «Carreras» (casco), Béisbol «Juegos» (pelota), Favoritos (estrella). Después: Siguiendo (corazón), Wallpapers, Perfil. |
| Barra inferior | **Siempre visible, en todas las pantallas** (partido, Gran Premio, perfiles, notificaciones). Dentro de una de ellas, la primera pestaña regresa al inicio del deporte; en el inicio, abre el cambio de deporte. |
| Título del detalle | El título de arriba de un partido o evento («NFL · Semana 13», «NBA · Temporada regular», «🏎️ Fórmula 1 · Ronda 23 de 23») **abre la liga o torneo** en todos los deportes. |
| Calendario | El `DateNavigator` de la app: celdas de 100 px, «Ayer / Hoy / Mañana / 3 dic», conteo debajo, fecha completa si no es hoy. La unidad cambia con el deporte: día (fútbol, básquetbol), semana (NFL) o Gran Premio (Motor). |
| Botón «↩ Hoy» | **En todos los deportes**, flotante sobre las pestañas, mismo texto y mismo lugar. Por día aparece a 3 días o más de hoy; por semana o por Gran Premio, en cuanto sales de la semana o del Gran Premio en curso. |
| Tarjeta de partido | La `MatchCard` de la app: nombre a cada lado, hora o marcador al centro, hora en 12/24 h según el ajuste. Estadio solo cuando la sede varía. En NBA y NFL el visitante va primero. |
| Día sin partidos | Ícono, «Hoy no hay partidos de …» y dos botones: último y próximo día con partidos. |
| Favoritos | Solo lo del día elegido, sin encabezados ni fila de escudos, en vivo → por jugar → terminados. Cada tarjeta lleva su competencia. Día vacío: una sola leyenda. Abajo, una fila por deporte. |
| Siguiendo | Por deporte primero; dentro, Equipos, Jugadores y Ligas. «✓ Siguiendo» / «＋ Seguir». La lista no se reacomoda mientras estás en ella. Sin avisos emergentes. Sugeridos por popularidad en tu país. |
| Seguir una liga | Solo la muestra primero en su deporte; no manda avisos. Excepción: Fórmula 1. |
| Notificaciones | La campana del encabezado abre los ajustes del deporte (en Favoritos, el índice). Recordatorio con 5/15/30 min. Un solo aviso por evento aunque sigas varias cosas. |
| Modo Estadio | En todos los deportes, mismo nombre y misma hoja: cable o antena 3 min, streaming 5 min, por partido o por Gran Premio. Se abre desde el ícono 🏟️ del partido, desde su campana y desde los ajustes del deporte. Nunca retrasa el recordatorio. |
| Encuestas | «Predicciones» con el formato de la app en fútbol: encabezado con contador, carrusel de tarjetas y botones grandes en fila. Solo porcentajes; cierran al empezar el evento y se resuelven solas. |
| Previa | Después de «Cómo llegan» va «Su camino en la tabla» con los dos equipos (pieza común `camino()`): jornada por jornada en fútbol (solo ligas con jornadas), semana por semana en NFL y NBA con el lugar en su conferencia. No aplica en Motor. |
| Cuadro de eliminatorias | Una sola pieza (`cuadro()`) para todos los deportes: columnas por ronda, los dos equipos con su número (global en fútbol, juegos ganados en una serie, marcador si es a partido único), debajo cada partido, «Por definir» en las rondas que faltan y el campeón arriba. Va en el perfil de liga y en la **pestaña Tabla de todo partido de eliminatoria**, con la llave del partido resaltada, arriba de su columna y el cuadro deslizado hasta su ronda. Si la liga también tiene tabla, un selector deja cambiar entre el cuadro y la tabla. |
| Live Activity | Una sola anatomía para todos (`la.js` en el prototipo): liga y estado arriba, los dos escudos con el marcador grande, lo último que pasó y una franja con el dato propio del deporte; fondo oscuro con el color de los dos equipos. Isla compacta con escudo y marcador a cada lado de la cámara; expandida con el estado bajo la cámara; mínima con el marcador. Tarjeta e isla expandida ≤ 160 pt de alto. Motor cambia el marcador por la vuelta, el podio y el piloto seguido. Al anotar se enciende el número, sin globos. Arranca sola para lo que el usuario sigue; en el partido, la etiqueta «Pantalla de bloqueo» con + / ✓ (arriba del marcador, junto a la fecha o a la franja de Modo Estadio) la enciende o apaga solo para ese partido. |
| Cara del jugador | **Una sola en todos los deportes** (`jfPic` y la clase `.jf` del prototipo): círculo **sin aro** sobre un fondo suave (`#e6efe8`; en oscuro el círculo sigue claro), con la foto mezclada con ese fondo para que dé igual si llega con cuadro blanco o recortada. **Sin foto: silueta propia**, nunca el relleno del proveedor. Donde no hay ninguna foto (NBA): iniciales sobre el mismo círculo. En Fórmula 1 el fondo suave es el color de la escudería. Las fotos las entrega el proveedor, sin recortar ni guardarlas. En listas mide 44 px; en el encabezado del perfil, 96 px. |
| Cancha o campo | A todo el ancho de la tarjeta, sin esquinas redondas ni marco; cada jugador con su cara de 44 px, su nombre de 11.5 px y su cifra en una pastilla arriba a la derecha; cambia con el tema. |
| Listas de jugadores y de equipos | Cara o escudo de 44 px, nombre de 15 px y segunda línea de 12 px, en todos los deportes (también las filas de Siguiendo y de las búsquedas). En béisbol, que no tiene jugadores, aplica a sus listas de equipos. |
| Perfiles | Misma estructura que fútbol: encabezado, seguir, cifras, pestañas Resumen / Resultados / datos. |
| Textos | Español con i18n. Nunca nombrar casas de apuestas. **Nunca nombrar ni aludir al proveedor de datos en pantalla** («el proveedor no entrega…», «datos del proveedor»): si algo falta, se dice «no está disponible» o no se dice nada. Sin frase automática que resuma el partido («El partido en una línea»). Sin textos explicativos largos en pantalla. |
| Legalidad | Solo datos del proveedor contratado (API-Sports) y dibujos propios. Lo que no se pueda usar, no se hace. |

## Lista de comprobación: lo que todo deporte debe tener

Todos los deportes deben verse muy parecidos (pedido del dueño, 2-dic-2026). Antes de dar por terminado un deporte se
revisa esta lista completa; lo que el deporte no pueda tener se anota con su motivo, no se omite en silencio.

**Inicio del deporte**
- [ ] Título desplegable y primera pestaña con su nombre e ícono; texto de estado en el menú de deportes («Semana 13», «● En vivo»).
- [ ] Encabezado igual: racha, campana (abre las notificaciones de ese deporte) y búsqueda.
- [ ] Calendario con su conteo, en la unidad del deporte (día, semana, Gran Premio), y la línea de fecha debajo.
- [ ] **Botón flotante «↩ Hoy»** para volver a hoy, a la semana o al Gran Premio en curso.
- [ ] Acceso a la liga (tabla) desde el inicio.
- [ ] La tarjeta de partido común: visitante primero en deportes de Estados Unidos, sede solo si no es la habitual, y «🏟️ 3 min» cuando tiene Modo Estadio.
- [ ] Qué se ve cuando no hay partidos (mensaje y saltos al último y al próximo) y fuera de temporada.

**Partido**
- [ ] **La barra inferior sigue visible** en el partido, los perfiles, las notificaciones y cualquier otra pantalla del deporte.
- [ ] Encabezado: **título que abre la liga o torneo**, campana (seguir solo ese partido), 🏟️ Modo Estadio, compartir, seguir a cada equipo desde su escudo y encabezado compacto al desplazar.
- [ ] Previa: Predicciones, hacia dónde se inclina (momios sin casas), cómo llegan, alineación o formación probable con sus bajas, últimos enfrentamientos, información y «Seguir solo este partido».
- [ ] En vivo: el índice de presión (la onda en el tiempo) como primer bloque y el destello en el marcador (pieza común en `ap.css`: `scfx` el número que salta y `scfp` la pastilla con el color del equipo, en la tarjeta y en el marcador grande con `scfg`; discreto y sin globo «GOL», decisión del 3-dic-2026; `scfb` es un globo que queda disponible solo si otro deporte necesita decir «+2», «+3»…; hecho en fútbol con `gol()` de `fb.js`).
- [ ] Terminado: el partido en una línea, figura, la gráfica del partido, eventos o anotaciones, estadísticas con gráficas y alineaciones con «Compartir».
- [ ] Tabla e Historial dentro del partido. **En un partido de eliminatoria, la pestaña Tabla abre en el cuadro** (pieza común `cuadro()`), con su llave resaltada.
- [ ] Lo que el proveedor no da se dice o se oculta; nunca se muestran ceros ni datos inventados.
- [ ] **El campo o la cancha cambia con el tema** (claro y oscuro), como la cancha de fútbol de la app (decisión del dueño,
      2-dic-2026).
- [ ] **La cara del jugador es la común** (círculo sin aro, fondo suave, silueta si no hay foto) en la cancha, las
      listas, las hojas y los perfiles; la cancha va a todo el ancho (pedido del dueño, 5-dic-2026).
- [ ] En vivo, si la liga tiene tabla: **tabla en vivo** con el marcador de ahora (decisión del dueño, 2-dic-2026).

**Perfiles**
- [ ] Equipo, jugador y liga con la misma estructura: encabezado, seguir (sin aviso emergente), cifras y pestañas.
- [ ] **Selector de temporada en el perfil de liga** (pedido del dueño, 3-dic-2026): la temporada del encabezado es una
      pastilla con flecha que abre la hoja «Temporadas» (la actual primero, marcada «En curso»; cada anterior con su
      campeón). Al elegir una, todo el perfil (tabla, fase final, partidos, líderes, equipos) pasa a ser de esa
      temporada y aparece «↩ Actual» al lado. Pieza común `SEAS` en `fbh.js` (clases `sea`): cada deporte da su lista
      y sus datos (se da de alta en `SEAS.mods`; la hoja es `seas:<deporte>-<liga>`). Si la liga solo tiene una temporada
      no hay pastilla, solo el texto. Hecho en fútbol, NBA, NFL, Fórmula 1 (ahí va en «Campeonato»), MLB, LMB (2021 a 2025) y LMP (2019-20 a 2025-26); falta la LNBP, que aún no tiene perfil de liga.

**Lo común**
- [ ] Favoritos: sus partidos entran en la lista del día con su línea de competencia, y el deporte tiene su fila en «Más de cada deporte».
- [ ] Siguiendo: chip del deporte, equipos, jugadores, liga (con pin, sin campana) y «solo un evento»; sugeridos por popularidad.
- [ ] Notificaciones: ajustes propios del deporte, su fila en el índice, recordatorio de 5, 15 o 30 minutos y la fila de Modo Estadio.
- [ ] Modo Estadio por partido (3 o 5 minutos) desde el partido, su campana y los ajustes.
- [ ] La etiqueta «Pantalla de bloqueo» (+ / ✓) en la fila de modos de su partido, antes y en vivo, con `laRow` (`app.js`): encendida si sigue a alguno, no sale al terminar.
- [ ] Su Live Activity en `la.js` con la anatomía común (pantalla de bloqueo e isla compacta, expandida y mínima; antes, en vivo, jugada, descanso y final), dentro de 160 pt de alto y solo con datos que el proveedor da en vivo.

**Datos y revisión**
- [ ] Inventario del proveedor anotado, medición en vivo hecha y respuestas guardadas.
- [ ] Textos en español, sin nombres de casas de apuestas, solo datos del proveedor y dibujos propios (incluido el ícono de la liga si el proveedor no lo da).
- [ ] Prueba automática de todas las pantallas y revisión en tema claro y oscuro.
- [ ] Su ícono propio en `SPI` (`app.js`), con el mismo trazo que los demás; el deporte no se nombra con emoji.
- [ ] Ningún texto de pantalla menciona al proveedor de datos (buscar «proveedor» en su módulo: solo puede quedar en comentarios).
- [ ] Seguir y Modo Rival se excluyen: al activar uno se apaga el otro (`rvSync` en `app.js`).
- [ ] **Modo Rival** en el perfil de sus equipos (en deportes individuales, de sus competidores): botón `rvBtn`, su lista de avisos en `RVA` y el interruptor en sus notificaciones (decisión del dueño, 3-dic-2026).

## Pasos para un deporte nuevo

1. **Inventario del proveedor** con datos reales: qué entrega, qué no y qué trae mal. Se anota en `MULTIDEPORTE_PENDIENTES.md`.
2. **Medir en vivo** cada cuánto actualiza (con `docs/prototipos/f1/medir.py` adaptado) y guardar las respuestas para reproducirlas después.
3. **Prototipo dentro del cascarón común**: pantalla del deporte por día o por semana, detalle del partido, en vivo, tabla, perfiles de equipo y jugador, y cómo entra en Favoritos, Siguiendo y notificaciones.
4. **Revisión del dueño**, un paso a la vez, en español.
5. Solo después: plan de construcción (servidor y app). No se toca la app antes.

## NFL: en curso

Plan de pago activo desde el 2-dic-2026 (vence el 2-ene-2027). El inventario del proveedor, las decisiones de diseño y
los pendientes están en `MULTIDEPORTE_PENDIENTES.md`, sección NFL. Código: `docs/prototipos/f1/nfl.js`, `nfl.css`,
`nfl_fetch.py`, `nfl_prep.py`, `nfl_medir.py` y `nfl_vivo.py`.

- **Lista de comprobación:** cumplida salvo la búsqueda y la vista de fuera de temporada (ver pendientes).
- **Hecho (por revisar con el dueño):** inicio por semana; partido terminado (Resumen con flujo y dominio del partido,
  Alineaciones como organigrama sobre la cancha, Estadísticas, Tabla, Historial) con los 16 partidos de la semana 12;
  previa de los partidos de la semana 13 (Predicciones, lectura de momios, cómo llegan, formación probable con el
  reporte de lesiones); perfiles de equipo, jugador y liga; y su entrada en Favoritos, Siguiendo, notificaciones y
  Modo Estadio; y el **partido en vivo** con un partido real medido (Chiefs en Rams, 3-dic-2026): pestaña En vivo
  con el índice de presión como onda, serie en curso, tabla en vivo y destello de anotación.
- **Sigue:** postemporada y fuera de temporada; búsqueda; decidir el aviso de inactivos (el proveedor no los entregó).
- Decisiones previas que se respetan: visitante primero, navegación por semana, cancha con figuras, línea de
  anotaciones, primera pestaña «Partidos» con balón de americano.

## Béisbol

Decisión: MLB, Liga Mexicana de Béisbol y, desde el 5-dic-2026, Liga Mexicana del Pacífico (liga completa: béisbol
se lanza con ella en temporada). Primera pestaña «Juegos» con ícono de pelota. Plan de pago activo desde el
2-dic-2026 (vence el 2-ene-2027). Inventario, propuesta y pendientes en `MULTIDEPORTE_PENDIENTES.md`, sección Béisbol.
Código: `docs/prototipos/f1/bb_fetch.py`, `bb_medir.py`, `bb_live_prep.py` y `bb_api.tar.gz`; el módulo está en `bb.js`,
`bb.css` y `bb_prep.py`.

- **Hecho:** inventario del proveedor (2-dic-2026); inicio por día, fuera de temporada, juego terminado (pizarra, flujo
  del juego, estadísticas, tabla, historial), previa completa, perfil de equipo y liga con cuadro de postemporada.
- **Lista de comprobación:** cumplida, con el vivo (3-dic-2026). No aplican el perfil de jugador ni las alineaciones
  (el proveedor no entrega jugadores). Ya entra en Favoritos, Siguiendo, notificaciones y Modo Estadio.
- **En vivo:** la onda existe por media entrada (hits, errores del rival y carreras), no por turno al bat; en el
  prototipo se llama «Ofensiva por entrada» y el nombre final lo decide el dueño. El proveedor da la entrada y las
  casillas (de ahí sale parte alta o baja), cambia cada 2 a 6 minutos, a veces sirve copias viejas que hay que filtrar y
  en entradas extra marca «terminado» con el juego en curso.
- **LMP (5-dic-2026):** tercera liga del mismo módulo. Dos vueltas con puntos por lugar (tabla «Puntos · 1.ª vuelta ·
  2.ª vuelta»), pestaña «Playoffs», temporada «2026-27», Charros como un solo club en dos ligas y sus juegos en vivo
  como juegos de verdad. Temporadas anteriores de 2019-20 a 2025-26. Diseño aprobado por el dueño. Detalle en los pendientes.
- **Decisión del dueño:** sin alineaciones ni jugadores (el proveedor no los da); se dice en pantalla.
- **Lo esencial:** el proveedor solo da el juego (carreras por entrada, hits y errores), la tabla, el historial y los
  momios. **No da nada de jugadores** (ni alineación, ni abridores, ni estadísticas), ni jugada por jugada, ni estadio.
  La tabla de 2026 llega en ceros y la de LMB no existe: se calculan con los juegos.
- **Sigue:** que el dueño decida el nombre de la onda; después, el servidor `bb_*` (lista en los pendientes) y repetir
  la medición con MLB en la pretemporada (19-feb-2027).

## Fútbol (rediseño de la versión 2)

Fútbol ya existe en la app; aquí se rediseña para que se vea como los demás. Va dentro del prototipo común: `fb.js`,
`fb.css`, `fb_prep.py`, `fb_fetch.py`, `fb_medir.py` y `fb_api.tar.gz`. Lo que hace hoy la app está en
`docs/FUTBOL_INVENTARIO.md`; decisiones y avance, en `docs/REDISENO_V2.md` (paso 4) y en `MULTIDEPORTE_PENDIENTES.md`.

- **Hecho (2-dic-2026):** inventario de la app y del proveedor; inicio por día con filtros; partido terminado (resumen,
  alineaciones en cancha, estadísticas con gráficas, tabla, historial); previa completa; hoja del jugador; liga
  provisional; entra en Favoritos. Medición en vivo hecha.
- **Regla propia:** en fútbol va primero el **local**.
- **Cuidado:** usa la cuenta del proveedor de la app en producción (7,500 llamadas al día). No repetir descargas.
- **Lista de comprobación:** cumplida en inicio, partido, vivo, perfiles (equipo, jugador, liga con cuadros) y búsqueda
  (2-dic-2026).
- **Sigue:** Live Activity; revisar Siguiendo y notificaciones con lo nuevo.

## Versión 2: rediseño y pruebas

**Tope del artefacto:** una versión admite 512 archivos. Las imágenes nuevas de cualquier deporte van en hojas (una
imagen con muchas fotos) o en un paquete (`proto/fbi.json` lleva todos los escudos de fútbol), nunca un archivo por
imagen. Al 3-dic-2026 el prototipo ocupa 281.

Dos documentos de arranque para conversaciones nuevas (2-dic-2026): `docs/V2_REDISENO_BRIEF.md` (tipografía, negro del
modo oscuro, barra inferior de vidrio en iOS y su equivalente en Android, Live Activities por deporte y rediseño de
fútbol) y `docs/V2_BETA_BRIEF.md` (llevar los deportes nuevos a la app para probarlos con personas).

