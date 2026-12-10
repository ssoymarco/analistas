# Versión 2: construcción

Bitácora de cómo se construye la app v2 y cómo se usa la app de pruebas. El plan y las decisiones están en
`docs/REDISENO_V2.md` (sección «Plan de construcción»); aquí va el avance y el instructivo.

**Regla del dueño (4-dic-2026): la app v2 es una copia 1:1 del prototipo** (`docs/prototipos/f1/`, el mismo que se
ve en el enlace de Claude). No se inventa ni se rediseña nada: medidas, colores, textos, orden y comportamiento se
sacan del código del prototipo. Si algo del prototipo no convence, primero se cambia en el prototipo y luego en la app,
para que sigan iguales. Si algo no se puede igualar por una limitación del teléfono, se le dice al dueño.

**Regla de orden y limpieza (dueño, 9-dic-2026):** no se deja código muerto y cada cosa va en su carpeta. El mapa de
carpetas y la regla completa están en `docs/ESTRUCTURA.md`. Ese día se limpió todo lo de la versión 1 que ya no se
usaba; las rutas de archivos que esta bitácora menciona de antes pueden haber cambiado de carpeta (fútbol vive en
`src/screens/fb/`, y `components/v2` y `ui/v2` ya son `components/` y `ui/`).

Rama de trabajo: `claude/kind-bell-sp4xrr`. La app de la tienda (1.5.0) sale de `master` y no se toca desde aquí.

## Avance

| Fase | Qué | Estado |
| --- | --- | --- |
| 0 | Base: colores, Geist, barra inferior y app de pruebas | Beta instalada en el iPhone del dueño (3-dic-2026). En ajuste: la barra de iPhone, para que quede igual a la del prototipo |
| 1 | Cascarón común | Hecho, por confirmar en el iPhone (4-dic-2026): Partidos, día sin partidos, menú y hoja de deportes, Favoritos, Siguiendo, búsqueda y Notificaciones |
| 2 | Fútbol rediseñado | En curso (4-dic-2026): pantalla del partido, perfiles de equipo, liga y jugador, hoja «En este partido» y Siguiendo, hechos y comparados con el prototipo; por confirmar en el iPhone |
| 3 | Pantallas comunes | Hecho, por confirmar en el iPhone (4-dic-2026): Noticias, Perfil, Racha, Hazte Titular, ícono y bienvenida |
| 4 | Deportes nuevos (NBA y NFL para la 2.0) | En curso (4-dic-2026): NBA, NFL y Fórmula 1 (inicio, partido o Gran Premio y perfiles) hechos y comparados con el prototipo, solo en la Beta; servidores aprobados, se encienden con `scripts/encender-deportes.sh` |
| 5 | Avisos | En curso (6-dic-2026): avisos de NBA, NFL y Motor en la app y en el servidor (interruptores por deporte, antelación 5/15/30, campana de partido y de GP, tocar un aviso abre su pantalla), **apagados** hasta que el dueño los encienda (`BK_/NFL_/F1_PUSH_ENABLED`). El dueño aprobó encenderlos el 5-dic-2026: `scripts/avisos-deportes.sh` (y `apagar` para volver atrás). Fútbol: avisos en vivo al límite de la cuenta, en producción. Pendientes de fútbol H1 a H5, H7, H11, H12, H18 y H19 arreglados en la rama el 6-dic-2026 (prueba con grabados: 1,241 de 1,241); publicados en producción por el dueño el 6-dic-2026 (`scripts/subir-futbol.sh`) |
| 6 | Live Activities por deporte | Sin empezar |
| 7 | Pruebas con personas y publicación | Sin empezar |

## Fase 0: qué quedó hecho

**Colores** (`src/theme/colors.ts`). Oscuro «Gris iOS»: fondo negro puro `#000000`, tarjeta `#1c1c1e`, elevado
`#2c2c2e`, bordes blancos al 10 % y 6 %. Claro «Neutro»: fondo `#f7f7f7`, tarjeta blanca, bordes negros al 9 % y 5 %.
Los acentos (azul, verde, rojo de «en vivo») no cambiaron. La pantalla de arranque pasó de azul marino a negro
(`assets/splash-v2.png`).

**Tipografía.** Geist en todo el texto y Barlow Condensed en marcadores. Las fuentes van incrustadas en la app
(`assets/fonts/`, licencia SIL OFL), no se descargan.
- `src/ui/Text.tsx`: los componentes `Text` y `TextInput` de la app. Ponen Geist por defecto. **Toda pantalla nueva
  importa `Text` y `TextInput` de aquí, no de `react-native`.**
- `src/theme/fonts.ts`: `scoreFont(tamaño, peso)` para marcadores y cifras grandes (de 17 px en adelante): Barlow
  Condensed, 12 % más grande y con cifras tabulares. Hoy la usan la tarjeta de partido y el encabezado del partido; el
  resto de las cifras se cambia al rediseñar cada pantalla.

**Barra inferior** (`src/navigation/AppNavigator.tsx`, `GlassTabBar.tsx`, `tabBar.ts`).
- Pestañas: **Partidos · Siguiendo · Noticias · Perfil**. Wallpapers salió de la barra, como se decidió («por ahora
  no hay Wallpapers»): su pantalla sigue en el código, sin entrada desde la app.
- **iPhone: la barra la dibuja la app** (`GlassTabBar.tsx`) y es **la del prototipo, medida por medida**
  (`docs/prototipos/f1/v2.css`, «Paso 3»): cápsula de 60 de alto a 14 de los lados y 16 del borde inferior, con las
  pestañas dentro (ícono de 22, texto de 10 en peso 600, la activa con fondo blanco al 13 %), y aparte, a 8 de
  distancia, el botón redondo de búsqueda de 60. Los colores son las variables del prototipo: relleno
  `rgba(52,52,56,.50)` en oscuro y `rgba(255,255,255,.60)` en claro, filo de luz y sombra iguales.
  - **El vidrio es un desenfoque real** de lo que pasa por detrás (`expo-blur`) con el relleno translúcido encima.
    Es una pieza nativa: pide compilar la Beta, no llega por actualización por aire.
  - **Se recoge con animación**, como en el prototipo («solo la actual»): al bajar en una lista (más de 60 puntos
    desde arriba, ignorando movimientos menores de 6) la cápsula se encoge en 0.32 s hasta quedar el círculo de la
    pestaña actual y las demás se desvanecen; la búsqueda se queda. Al subir vuelve completa. Tocarla recogida solo
    la abre. La regla está en `reportTabBarScroll` (`tabBar.ts`).
  - Historia (3-dic-2026): primero la barra del sistema (`react-native-bottom-tabs`): sobre negro la cápsula casi
    no se veía y el sistema no deja ajustarla. Luego una barra propia con Liquid Glass (`expo-glass-effect`): en
    el teléfono del dueño no desenfocaba el contenido y el cambio era de golpe. El dueño pidió igualarla 1:1 con
    el prototipo, y de ahí salió la actual.
  - Ajuste del 4-dic-2026, con la segunda compilación ya en el iPhone del dueño: la barra salía más gris que en
    el prototipo (medido en su captura: 48 de 255 sobre una tarjeta, contra unos 38 que da el prototipo). La causa
    era el material «ultrafino» del sistema, que aclara lo que tiene detrás. En oscuro ahora se usa el desenfoque
    «dark». El texto de las pestañas se queda en peso 600, que es el del prototipo.
- **Android: barra nativa de Material 3** (`react-native-bottom-tabs`) con píldora verde en la pestaña activa; la
  búsqueda sigue arriba.
- Tocar la pestaña en la que ya estás regresa a su inicio. El menú «Cambiar de deporte» es de la fase 1.
- En iPhone el contenido pasa por detrás de la barra. Lo que va flotando abajo («Volver a hoy», avisos) usa
  `useTabBarSpace()` (90 puntos, como en el prototipo) para no quedar tapado. **La lista principal de cada pantalla
  lleva `{...useTabBarScrollProps()}`**: le da el margen inferior y avisa del desplazamiento para recoger la barra.
  Si la lista ya tiene su propio `onScroll`, ahí mismo se llama a `reportTabBarScroll`.
- **Sin anuncio fijo abajo** (decisión del dueño, 3-dic-2026): tapaba la barra de vidrio. Se apagó con el
  interruptor `FIXED_BOTTOM_AD_ENABLED` de `src/config/features.ts` en Partidos, Noticias y el detalle del partido.
  Los anuncios que van dentro de las listas siguen. Dónde van los anuncios en la 2.0 se define al rediseñar cada
  pantalla.
- Los íconos (`assets/tabs/`) se generan con `node scripts/v2/tab-icons.js` a partir de los trazos del prototipo; ya
  están también los de los deportes nuevos.

**Versión.** `app.json` dice 2.0.0. Las actualizaciones por aire solo llegan a apps instaladas con la misma versión,
así que nada de esta rama puede llegar a la 1.5.0 de la tienda. Además `scripts/ota.sh` ahora se niega a publicar
para una 1.x desde esta rama.

## Fase 1: cascarón común (en curso)

**Cómo se copia el prototipo.** Se sirve el prototipo (`cd docs/prototipos/f1/proto && python3 -m http.server 8766`)
y `node scripts/v2/proto-medidas.js <dark|light> <selector>` imprime las medidas y estilos calculados de cualquier
pieza. Con eso se escribe la pieza en la app y se compara lado a lado con una captura del prototipo. No se copia a
ojo.

**Piezas comunes nuevas** (todo lo de la versión 2 se arma con ellas):
- `src/theme/v2.ts`: `useV2()`, las variables de color del prototipo con sus mismos valores (incluye azul, verde y
  rojo de «en vivo», que en la paleta anterior eran otros) y `lh()` para el alto de renglón (1.45, como el prototipo).
  La paleta anterior (`useThemeColors`) se queda para las pantallas que aún no se rehacen.
- `src/ui/Glass.tsx`: la superficie de vidrio (barra y botones; hojas y menús). En Android es opaca.
- `src/ui/icons.tsx`: los dibujos del prototipo con `react-native-svg` (deportes, campana, calendario…).
- `src/ui/RoundButton.tsx`: el botón redondo de 38 del encabezado.
- `src/config/sports.ts`: los deportes en el orden del menú y cuáles están construidos (`built`).

**Hecho**
- **Encabezado del deporte** (`src/components/SportHeader.tsx`) en Partidos: ícono y nombre del deporte con flecha,
  racha y campana de vidrio.
- **Menú «Cambiar de deporte» desde el título** (`SportMenu.tsx`): panel de vidrio en iPhone, menú de Material 3 en
  Android. Junto a Fútbol dice lo de hoy («41 partidos hoy», «● En vivo», «Sin partidos hoy»). Los deportes que aún
  no se construyen se ven atenuados y no abren (así los marca el prototipo con `.mi.soon`); solo salen en la Beta.
  «Elegir qué deportes aparecen aquí» todavía no hace nada: en el prototipo es solo un aviso y falta diseñarlo.
- Los textos nuevos están en los siete idiomas (`sports.*`).

- **Pantalla Partidos igual al prototipo** (4-dic-2026):
  - **Filtros** (`src/components/Pills.tsx`): van dentro de la lista (se desplazan con ella), solo al ver hoy y
    solo los que tienen partidos («Todos» siempre). La cuenta de «En vivo» conserva su rojo.
  - **Grupo de liga** (`LeagueSection.tsx`): «LaLiga · Jornada 23» (`splitLeagueByRound` parte la liga por jornada o
    fase), «EN VIVO» con punto que late (`src/ui/PulseDot.tsx`), a la derecha «Tabla ›» (copas: «Ver ›»). Más de
    12 partidos → se ven 8 y «Ver más partidos (n)».
  - **Renglón de partido** (`MatchCard.tsx`): colores del prototipo, solo se atenúa el marcador del que perdió, una
    sola tarjeta roja con número si son varias, y el renglón del estadio solo en copas.
  - **Tira de días** (`DateNavigator.tsx`): cada día cercano dice cuántos partidos tiene. La cuenta sale de
    `src/hooks/useDayCounts.ts`: una cuenta de la base de datos por día (sin bajar los partidos), **sin consultar al
    proveedor**, guardada 10 minutos. Los días que el servidor no mantiene al día se quedan sin cuenta.
  - **«↩ Hoy»** (`src/components/GoTodayButton.tsx`): píldora verde de vidrio sobre la barra, al estar a 3 días o
    más de hoy.
- **«▴» y hoja «Cambiar de deporte»**: la primera pestaña dice «Partidos ▴» estando en su inicio y, al tocarla ahí,
  abre la hoja (`src/components/SportSheet.tsx`; estado en `src/navigation/sportSheet.ts`). Con pantallas abiertas
  encima, tocarla regresa al inicio como antes. La hoja y el menú del título comparten renglones (`SportRows`) y lo
  que se dice junto a cada deporte (`setSportStatus`, lo publica el inicio de cada deporte).

**Pendiente de decidir o de copiar** (no se inventa: se resuelve mirando el prototipo o preguntando al dueño)
- **Anuncios**: el dueño decide su lugar al final (4-dic-2026). El anuncio dentro de la lista sigue como estaba.
- La **campana de cada partido** en el renglón no está en el renglón del prototipo; sigue ahí mientras se decide.
- El bloque «Mis equipos», los niveles de ligas y «ver más ligas» son de la app actual; el prototipo tiene una lista
  más simple. Se revisa al hacer Favoritos.
- En Android la primera pestaña aún no muestra «▴» (sí abre la hoja).
- El estado vacío con los botones para saltar al siguiente día con partidos.

**Sigue**: estado vacío; calendario; Favoritos; Siguiendo; búsqueda.

## Fase 2: fútbol rediseñado (en curso)

### Pantalla del partido (`src/screens/fb/match/`)

Sustituye a `MatchDetailScreen.tsx` (la ruta sigue llamándose `MatchDetail`). Es `game()` de `fb.js`.

- **`MatchScreen.tsx`, el cascarón:** barra de arriba (regresar; título «Liga · Jornada» que abre la liga; al
  desplazar más de 118 px el título deja su lugar al marcador compacto; campana, 🏟️ Modo Estadio y compartir, y en un
  partido terminado solo compartir), encabezado de previa (hora, VS, cuenta regresiva, seguir a cada equipo con el
  botón redondo) o de en vivo y final (marcador en cifras condensadas, «EN VIVO · 53'» / «Final · 2 dic», seguir con
  la insignia sobre el escudo), goleadores, pestañas pegadas arriba y el contenido de la pestaña.
- **Pestañas:** Previa / En vivo / Resumen, Alineaciones, Estadísticas (no en la previa), Tabla e Historial. **Sale
  «Noticias» y entra «Historial»** (decisión del dueño, 2-dic-2026). Cada una vive en `panes/` y recibe lo mismo
  (`types.ts`: partido, detalle, momento, colores, tabla y `goTab`).
- **«Local · 6.º»:** el lugar sale de la tabla de la liga (`useStandings`); `utils/ordinal.ts` lo escribe según el
  idioma.
- **Colores de equipo** (`utils/matchColors.ts`): los mismos del prototipo, en `config/teamKitColors.ts` (546 equipos,
  generado de `fb.json`). Si los dos se parecen, el visitante usa su alterno. Los equipos que no están en la tabla
  usan rojo y verde. **Pendiente:** que el servidor guarde el color de cada equipo (el proveedor lo da con la
  alineación) para no depender de la tabla.
- **Piezas comunes nuevas** (`src/ui/Blk.tsx`): bloque, título, fila de equipos, selector, dato → valor, nota y
  rótulo. `TeamLogo.tsx`: escudo o logotipo. `RoundButton` acepta tamaño (38, 36, 34) y estado encendido.
- **Lo que cambia respecto a la app anterior** (así está en el prototipo): no hay avisos emergentes al seguir a un
  equipo ni al activar Modo Estadio (el modo activo se ve en una pastilla sobre el encabezado), ni botón «volver
  arriba». **Por decidir con el dueño:** deslizar a los lados para cambiar de pestaña (la app anterior lo tenía; el
  prototipo no lo puede mostrar).

### Las pestañas del partido (4-dic-2026)

Cada pestaña se copió del código del prototipo y se comparó con él, lado a lado, en oscuro y claro. Lo que el
prototipo muestra y la app todavía no puede llenar con datos reales **se oculta** (no se inventa); queda anotado aquí.

**Previa** (`panes/PreviaPane.tsx`, piezas en `previa/`)
- Predicciones en carrusel con las tres preguntas del prototipo (quién gana, anotan los dos, tres goles o más). Salen
  las de tiros de esquina, tarjeta roja y primer gol que tenía la app anterior.
- **Los porcentajes que se ven después de votar son de muestra, no votos reales** (antes eran un sorteo por partido).
  Para que sean reales hay que guardar y contar los votos en el servidor. **Por decidir con el dueño.**
- «Hacia dónde se inclina» (lectura del mercado): la pieza está lista; el servidor ya arma el dato (ver «Hacia dónde
  se inclina en fútbol», 6-dic-2026) y falta subirlo.
- «Cómo llegan»: lugar, G-E-P, últimos 5 y goles por partido. Faltan «En casa / De visitante», «Partidos sin recibir
  gol» y «Partidos sin anotar» (el servidor no los guarda). En copas sin tabla solo salen los últimos 5.
- «Últimos enfrentamientos», «Información» y el botón verde «Seguir solo este partido» (hace lo mismo que la campana
  de arriba: ver «Campana del partido de fútbol», 6-dic-2026).

**En vivo / Resumen** (`panes/ResumenPane.tsx`, piezas en `resumen/`)
- Figura del partido, Índice de presión (la ola minuto a minuto, con los goles marcados y la frase de quién domina),
  Tabla en vivo, Minuto a minuto (Destacados / Todo), Cómo se jugó (posesión, remates, goles esperados) e Información.
- La Figura todavía no abre la hoja «En este partido» del jugador (no existía; ver perfiles).
- Si un partido en vivo no trae lecturas de presión, el bloque no sale.
- Los motivos de tarjeta y las decisiones del VAR se traducen solo para la lista que usa el prototipo; lo demás sale
  como lo manda el proveedor.

**Alineaciones** (`panes/AlineacionesPane.tsx`, piezas en `alin/`)
- Cancha con los dos equipos, calificaciones, cambios, goles y tarjetas; entrenadores; «Compartir alineación»; banca
  por equipo; bajas y dudas.
- «Alineación probable» (antes de que salga la confirmada) **está construida pero dormida**: el servidor no marca una
  alineación como probable ni guarda la última usada por equipo. Hoy se ve «Alineación por confirmar».
- Tocar a un jugador abre su perfil; tocar al entrenador abre la ficha que ya tenía la app.

**Estadísticas** (`panes/EstadisticasPane.tsx`, piezas en `stats/`)
- Posesión y remates, Ataque, Pases, Defensa y disciplina, y «Quién hizo más».
- «Quién hizo más» muestra 5 de las 8 filas del prototipo: faltan pases, intercepciones y regates por jugador (y el
  detalle «2 al arco», «de 16»), que el servidor no guarda.

**Tabla** (`panes/TablaPane.tsx`, piezas en `tabla/`)
- Tabla con zonas de color y leyenda, los dos equipos resaltados y, en vivo, la tabla al momento (cuenta todos los
  partidos de la liga que están en juego) con su nota.
- Se conservó de la app anterior, porque el prototipo no cubre esos casos: el selector Tabla / Grupos / Cuadro en
  copas y «Tabla / Liguilla» en Liga MX. Se quitaron el encabezado con el nombre de la liga y la tarjeta «compartir
  tabla».
- Usa los nombres de equipo de la app (a veces más largos que los cortos del prototipo; se recortan con «…»).

**Historial** (`panes/HistorialPane.tsx`): «Entre ellos · últimos 10», partidos anteriores y los últimos 5 de cada
equipo. Los últimos 5 cuentan cualquier competencia.

**Pendientes del servidor** (nada se despliega sin permiso del dueño): momios, alineación probable, estadísticas por
jugador que faltan, «en casa / de visitante» y porterías en cero por equipo, votos de las predicciones y color de cada
equipo.

**Limpieza pendiente:** `src/screens/MatchDetailScreen.tsx`, casi todo `src/screens/matchDetail/`, `TeamDetailScreen.tsx`,
`LeagueDetailScreen.tsx`, `PlayerDetailScreen.tsx`, `FavoritosScreen.tsx`, `NoticiasScreen.tsx`,
`NewsDetailScreen.tsx`, `PerfilScreen.tsx`, `StreakScreen.tsx`, `HazteTitularScreen.tsx`, `AppIconScreen.tsx`,
`GlobalSearchScreen.tsx`, `NotificationSettingsScreen.tsx` y `src/screens/onboarding/` ya no se usan
(queda en uso la ficha del entrenador); se borran cuando el dueño confirme la pantalla nueva en el iPhone. Hay piezas
repetidas entre pestañas (calificación, etiqueta «EN VIVO», barras de remates, bajas) que conviene unificar.

**Banco de pruebas.** Para comparar con el prototipo sin teléfono, las piezas se montan en el navegador con
`react-native-web` y los mismos datos del prototipo (dos partidos: Real Sociedad 0–4 Real Madrid, en vivo y terminado;
Toluca – Cruz Azul, previa) y se capturan junto a la captura del prototipo. Además de pestaña por pestaña, la
pantalla completa se montó con las cinco pestañas reales en previa, en vivo y final, en oscuro y claro, sin errores.

### Perfiles y Siguiendo (4-dic-2026)

Igual que el partido: copiados del código del prototipo, comparados lado a lado en oscuro y claro, y lo que no tiene
datos se oculta. Las rutas siguen llamándose igual (`TeamDetail`, `LeagueDetail`, `PlayerDetail`, `FavoritosHome`);
las pantallas anteriores quedan en el repositorio sin usarse hasta que el dueño confirme las nuevas.

**Perfil de equipo** (`src/screens/fb/team/`): cabecera con «+ Seguir» y «Modo Rival» (con la hoja del prototipo, que sale
cada vez que se activa), franja de lugar, puntos, G-E-P y últimos 5, y las pestañas Resumen, Partidos, Plantilla,
Estadísticas y Tabla.
- Ocultos por falta de datos: «Sus figuras» y «Altas y bajas» (Resumen), el orden y las columnas de la Plantilla (los
  jugadores van por dorsal), «Lo que genera y lo que le generan» (goles esperados por partido).
- Estadísticas lee las estadísticas de temporada del equipo (`fb_team_stats`); si faltan o tienen más de 12 horas, el
  servidor gasta **una consulta del proveedor por equipo cada 12 horas**, solo al abrir esa pestaña. La pantalla
  anterior no la usaba. **Por confirmar con el dueño.**
- Se quitaron: la pestaña de cuadro de las selecciones en el Mundial, deslizar entre pestañas, la tarjeta de compartir
  tabla y los avisos emergentes.

**Perfil de liga** (`src/screens/fb/league/`): cabecera con la pastilla «Temporada ⌄» y su hoja, seguir, y las pestañas
Clasificación (con «La carrera por el primer lugar»), Cuadro (copas, de octavos a la final), Partidos (jornada con
flechas), Líderes (Goles, Asistencias, Amarillas) y Equipos. Comparado con LaLiga, Liga MX, Libertadores, Champions y
Copa del Rey.
- Ocultos por falta de datos: «Rojas» en Líderes y, en cada fila, partidos jugados y goles de penal; el campeón de cada
  temporada en la hoja de temporadas.
- Se quitaron: la franja de cifras, deslizar entre pestañas, el botón «Volver a hoy» y las pestañas separadas de
  goleadores y asistentes. Se conservan los grupos de las copas y el nombre «Liguilla».

**Perfil de jugador** (`src/screens/fb/player/`): cabecera con foto y dorsal, «+ Seguir», franja de partidos, goles,
asistencias y calificación, y las pestañas Resumen, Estadísticas, Partidos y Trayectoria (la trayectoria real por
temporadas y equipos).
- Ocultos por falta de datos: la gráfica de calificación partido a partido y la lista de Partidos (el servidor no
  guarda el registro por jugador; sale «Sin partidos con detalle»), títulos, traspasos y lesiones.

**Hoja «En este partido»** (`src/screens/fb/player/sheet/`): se abre al tocar la Figura del partido (ahora con su «›») o a
un jugador de la alineación o la banca; «Ver su perfil ›» lleva al perfil. Del detalle solo sale «Duelos ganados»:
faltan remates al arco, pases, intercepciones, regates y faltas recibidas por jugador.

**Siguiendo** (`src/screens/siguiendo/`): una sola lista como en el prototipo (Equipos, Jugadores, Ligas y torneos, «Tus
rivales» con «Quitar» y sugerencias en carrusel), buscador y estado vacío. La lista no se reacomoda mientras se está en
ella. La campana por equipo o jugador se agregó el 6-dic-2026 (ver «Campana por renglón en Siguiendo»). Los filtros por
deporte están hechos y aparecen cuando haya más de un deporte. Se quitaron las tres pestañas con deslizamiento.

**Preguntas para el dueño** (además de las del partido):
1. ¿Se acepta la consulta de estadísticas de equipo (una por equipo cada 12 horas)?
2. ¿Se piden al servidor los datos que faltan? Registro partido a partido de cada jugador, estadísticas por jugador
   del partido, figuras de la temporada y traspasos por equipo, tarjetas rojas y campeón por temporada en las ligas.
3. ¿Vuelve deslizar a los lados para cambiar de pestaña (partido, perfiles)? El prototipo no lo tiene.
4. ¿Se agrega apagar los avisos de un solo equipo o jugador (la campana de Siguiendo)?

## Fases 1 y 3: lo que faltaba del cascarón y las pantallas comunes (4-dic-2026)

Mismo método: copiado del código del prototipo, comparado lado a lado en oscuro y claro, lo que no tiene datos se
oculta. Las rutas conservan su nombre; las pantallas anteriores quedan en el repositorio sin usarse.

- **Día sin partidos** (`src/components/home/EmptyDay.tsx`): «Este día no hay partidos» con «‹ Último día con
  partidos» y «Próximo día con partidos ›». Los días se buscan con dos lecturas de la base de datos
  (`useHomeJumpDays`), nunca al proveedor. El calendario se queda como estaba: el prototipo no lo rediseña. Arreglo de
  paso: un día cuyas ligas principales estaban vacías decía «no hay partidos» aunque hubiera en otras ligas.
- **Favoritos** (`src/screens/mio/`, `src/screens/home/SportHome.tsx`, `src/navigation/currentSport.ts`): el inicio con
  los partidos de tus equipos, ligas y partidos seguidos, y «Más de cada deporte». Se cambia entre Favoritos y Fútbol
  desde el título o desde la primera pestaña, que cambia de nombre e ícono. La app abre en Fútbol, como el prototipo.
- **Notificaciones** (`src/screens/avisos/`): la campana de Fútbol abre «Notificaciones de fútbol»; la de Favoritos y
  Perfil abren el índice. Agrupan ajustes que el servidor guarda por separado: «Tarjetas» (amarillas y rojas),
  «Desarrollo y final» (medio tiempo, final, cambios, VAR) y «Avisos de tus rivales». Nuevo: renglón «Avisos apagados
  en tu teléfono» cuando falta el permiso.
- **Noticias** (`src/screens/noticias/`): lista con nota principal, anuncio (no sale para Titular), resultados
  destacados (abren el partido sin salir de Noticias), guardadas, búsqueda y la nota abierta con reacciones y «Sigue
  leyendo». «El partido» y «De quién se habla» salen de las líneas `[partido A vs B]` / `[equipo X]` de la nota (6-dic-2026). Ocultos porque el sitio no los manda: tipo de nota y etiquetas. El sitio
  tiene hoy 5 notas.
- **Búsqueda global** (`src/screens/buscar/`) y **bienvenida** (`src/screens/bienvenida/`, 10 pasos): al terminar se
  sigue lo elegido y se abre en Favoritos. Si se omite el paso de avisos, se apagan. No hay «Usar mi correo».
  - **Bienvenida, decisiones del dueño del 8-dic-2026 (hechas en la app; falta llevarlas al prototipo):**
    el escudo de Analistas en lugar de la «A», con los íconos de los deportes girando y encendiéndose uno por uno
    (debajo dice qué trae cada deporte); «¿Qué tan aficionado eres?» son cuatro tarjetas con barras de intensidad y la
    elegida enseña de qué te avisa; «Elige tus colores» tiene pestaña para cada deporte elegido (NBA y LNBP, NFL,
    béisbol, escuderías); «Sigue a tus figuras» va por deporte elegido (`src/screens/bienvenida/obData.tsx`): en fútbol
    Messi, Cristiano y Neymar siempre arriba, luego los de tus equipos y los de tu país; pilotos de la parrilla
    (Verstappen, Hamilton, Leclerc, Norris, Pérez, Alonso primero); estrellas de NFL y NBA de una lista hecha a mano
    (por id, con el equipo que tengan en nuestros datos); béisbol no tiene jugadores para seguir. «De tu equipo» sale
    cuando juega en un equipo elegido un paso antes. Ochoa ya no se sugiere (retirado). «Competencias»: logotipos
    oficiales de las ligas (sobre blanco en modo oscuro; también en Siguiendo), el Mundial al final (conserva su emoji
    por ser marca protegida), las ligas por deporte y sugeridas en México: Liga MX, Champions, Premier y LaLiga.
    «Todo listo»: escudo con rebote, confeti que cae, cifras que cuentan y «Lo que sigues» con los escudos y caras.
    Las pantallas entran con un desvanecido y la barra de avance se llena; con «Reducir movimiento» todo queda quieto.
    Pendiente: la vista previa («Así se ve tu Analistas») solo enseña partidos de fútbol.
  - **Decisiones del dueño del 9-dic-2026 (en la app; por llevar al prototipo):** el nivel Casual avisa de
    «Recordatorio del partido» y «Resultado final» (ya no es igual al Espectador) y cada nivel suma al anterior; el
    recordatorio es un interruptor más en «¿De qué te avisamos?». El deporte se llama **«Fútbol americano»** y «NFL» es
    su liga (menú de deportes, encabezados, Siguiendo, Notificaciones y bienvenida), igual que Motor → Fórmula 1.
    Favoritos sin partidos: «Tus favoritos no compiten este día» en un renglón y un ícono de calendario con estrella en
    vez del emoji. El renglón del estadio de las tarjetas (fútbol y NFL) lleva un ícono propio (`StadiumIcon`) en vez
    del emoji; el emoji 🏟️ de Modo Estadio no se tocó.
    El logotipo de la Fórmula 1 va **solo en la bienvenida** (renglón «Fórmula 1» de «Competencias»,
    `assets/f1-logo.png`); en el resto de la app sigue sin logotipo, como está anotado en
    `MULTIDEPORTE_PENDIENTES.md`. Fotos de la NBA: el proveedor no las da; el dueño entrega las de 20 jugadores
    (no se toman de NBA.com) y los demás siguen con iniciales. Llegaron las 20 (Jokić, id 621, al final): van en
    `assets/nba/<id del jugador>.webp` (300×300) y se listan en `src/services/basketball/photos.ts`
    (`bkPlayerPhoto`). Se ven en la bienvenida, en «Siguiendo» y en los perfiles de NBA (jugador, plantilla y
    líderes). Para agregar una: guardar el archivo con el id y sumar su renglón en `photos.ts`.
  - **Segunda ronda del 9-dic-2026** (decisiones del dueño tras probar la 2.0.0 (11); llevar al prototipo):
    en «Elige tus colores» las selecciones llevan «Selección» bajo el nombre y, con varios deportes, el botón dice
    «Siguiente: Básquetbol» y lleva al siguiente deporte (solo el último continúa; la flecha de volver regresa al
    deporte anterior). «Así se ve tu Analistas» muestra una tarjeta por cada deporte elegido (`obPreview.tsx`:
    el partido en vivo, el próximo o el último de tus equipos; si no elegiste equipo de ese deporte, el de la liga;
    en Motor la sesión en curso, la próxima o la última carrera) y de fútbol dos cuando hay más deportes. En
    «¿Cómo te llamas?» el enlace «Continuar sin cuenta» ya no sube con el teclado. Estadios y ciudades salen en
    español en las tarjetas y en la ficha del partido (`localizeVenueName` / `localizeCityName` de
    `src/utils/cityI18n.ts`: «Estadio Emirates · Londres»; solo cambia los que terminan en «Stadium»; en otros
    idiomas queda el nombre del proveedor). Las tarjetas de básquetbol llevan la arena (el proveedor no da la ciudad).
  - **Sin rachas** (decisión del dueño, 9-dic-2026): se quitó de toda la app el botón del encabezado, la tarjeta del
    Perfil, la pantalla «Tu racha» y sus textos; `UserStatsContext` ya no la calcula y borra del teléfono lo que
    guardaba. También se borraron `src/screens/StreakScreen.tsx` y `src/screens/PerfilScreen.tsx`, pantallas de la
    versión 1 que ya nadie abría.
- **Perfil, Hazte Titular e ícono** (`src/screens/perfil/`; la Racha se quitó el 9-dic-2026): invitado, con cuenta y Titular, con sus hojas
  (idioma, sobre Analistas, cerrar sesión, eliminar cuenta, privacidad y términos). Se conservan restaurar compras,
  eliminar cuenta con confirmación y los textos legales. Oculto: «Deportes que ves» (después de la 2.0). El tema «Sistema» y las redes (Facebook, Instagram, TikTok, YouTube) se agregaron el 6-dic-2026.
  Quien no es Titular ya puede ver los íconos (con candado), como el prototipo.

**Preguntas para el dueño:** ¿abrir en Favoritos o recordar el último deporte? ¿Tema «Sistema»? ¿«Deportes que
ves»? ¿Qué redes van en «Sobre Analistas»? ¿Inicio con correo? ¿Apagar avisos al omitir ese paso de la bienvenida?
¿El sitio puede marcar categoría, equipos y partido en cada nota?

## Fase 4: NBA y NFL (4-dic-2026)

Mismo método que las fases anteriores. Ambos deportes salen **solo en la Beta** (`built: IS_BETA` en
`src/config/sports.ts`) y la app solo lee Firestore (`bk_*` para básquetbol, `nfl_*` para NFL), nunca al proveedor.

**Servidores** (`functions/src/basketball/`, `functions/src/nfl/`): escritos y probados contra los datos guardados del
prototipo y con pocas consultas reales. El dueño aprobó encenderlos el 4-dic-2026: ya se exportan en
`functions/src/index.ts` y sus reglas están en `firestore.rules`. Se encienden con `scripts/encender-deportes.sh`
(claves, despliegue solo de lo nuevo y llenado inicial), que corre el dueño en su Mac. Los avisos siguen apagados.
El servidor de Fórmula 1 (`functions/src/f1/`, `docs/F1_SERVIDOR.md`) también está escrito y aprobado; se enciende con
`scripts/encender-deportes.sh f1`.

**NBA** (`src/screens/bk/`, `src/services/basketball/`):
- Inicio con la tira de días, tarjetas en previa, vivo («EN VIVO», como el prototipo) y final, y día sin partidos.
- Partido con Resumen, Jugadores, Equipos, Tabla, Historial y Previa.
- Perfiles de equipo, liga (tabla y playoffs) y jugador, y la hoja de Modo Rival.
- Ocultos: campana, Modo Estadio y «Seguir solo este partido» (no hay avisos de básquetbol); robos, tapones, rebotes
  por tipo y faltas por jugador (el proveedor no los da); la LNBP, que no tiene diseño.
- Seguir equipos o jugadores se guarda en el teléfono (`analistas_sport_follows`) y, con sesión iniciada, en la cuenta
  (`users/{uid}.sports`, con los rivales de NBA, NFL y F1; 6-dic-2026). Necesita las reglas nuevas de `firestore.rules`.
- Arreglo pendiente en el servidor: guarda 0 en tiros de campo de 2 por jugador cuando no hay dato
  (`functions/src/basketball/mapping.ts`).

**NFL** (`src/screens/nfl/`, `src/services/nfl/`):
- Inicio con la tira de semanas, tarjetas («Final · TE» en tiempo extra, sede solo si es neutral), «Descansan» y la
  fila en Favoritos y en el menú de deportes.
- Ocultos: partidos seguidos uno por uno y el chip de Modo Estadio. El botón del calendario se ve pero no hace nada
  (el calendario de temporada no está diseñado). Se agregó un aviso «Esta semana no hay partidos de NFL» para cuando
  no hay datos.
- El plan de datos de la NFL vence el 2-ene-2027, antes de los comodines (9–11 de enero).
- Partido con Resumen, Alineaciones, Estadísticas, Tabla e Historial (final) y Previa con predicciones, «Hacia dónde
  se inclina», «Cómo llegan», ataque contra defensa y «Bajas y dudas». Ocultos: campana, Modo Estadio y «Seguir solo
  este partido». **El prototipo no tiene diseño en vivo**: se usó la cabecera del final con el cuarto y el reloj, y la
  primera pestaña dice «En vivo» (por confirmar con el dueño). Tocar un jugador abre su perfil.
- Perfiles de equipo (con Modo Rival y plantel completo), liga (temporada actual y anteriores) y jugador. Faltan: abrir
  partidos de temporadas anteriores (el servidor no los guarda), líderes de esos años, el campeón en la hoja de
  temporadas y la barra con lugar de algunas cifras (rating, yardas por acarreo, despeje), que `nfl_leaders` no trae.
  El lugar en la NFL puede variar uno o dos puestos por la forma de desempatar.

**Motor (Fórmula 1)** (`src/screens/f1/`, `src/services/f1/`, trazados propios en `src/config/f1Tracks.ts`), solo en la
Beta:
- Inicio con la tira de Grandes Premios, tarjeta del Gran Premio, sesiones, Predicciones, «Lo que está en juego», tus
  pilotos y escuderías, campeonato, «El año pasado aquí», calendario y fin de temporada. Pestaña «Carreras» con casco,
  fila en el menú de deportes y tarjetas en Favoritos.
- Gran Premio con Previa/Resumen (flujo de la carrera solo si existe `f1_flow`), Sesiones (resultado, parrilla,
  vueltas rápidas, pits, clasificación, prácticas, sprint), Circuito (trazado con zoom) y Campeonato antes/después.
- Campeonato (Tabla, Por carrera, Evolución) con temporadas anteriores desde 2012, y perfiles de piloto y escudería
  con Seguir y Modo Rival (solo en el teléfono). La hoja común de temporadas ahora acepta campeón y nota (`subs`, `cap`).
- Ocultos: campanas de Gran Premio y de sesión, Modo Estadio y seguir un solo Gran Premio (avisos de Motor apagados).
  El prototipo no tiene diseño en vivo: la sesión en vivo usa el puntito y la tabla que se va llenando.
- Preguntas para el dueño: textos que prometen avisos mientras están apagados; texto al compartir un piloto; altura de
  la hoja de temporadas (86 % en el prototipo); renovar el plan de F1 antes del 2-ene-2027.

## Live Activities de todos los deportes (6-dic-2026)

Copiadas del prototipo (`la.js`, `la.css`, `laPill` / `laRow` de `app.js`; decisiones en `MULTIDEPORTE_PENDIENTES.md`,
«Live Activities de cada deporte»). **Necesitan una compilación nueva** (`eas build --profile beta --platform ios`):
cambian el widget nativo; por OTA solo llega la parte de la app y el botón no aparece hasta tener el widget nuevo.

- **Contrato v3** (`src/data/liveActivityContract.ts`, espejo en `functions/src/live-activity-contract.ts` y en el
  Swift): `sport`, textos fijos (`labels`), `sub` y `crest` por equipo, `status` sin reloj, `hot`, `stats`, `lean` y lo
  de F1 (`lap`, `podium`, `mine`). En NBA y NFL `home` es el de la izquierda (el visitante).
- **Widget** (`targets/live-activity/index.swift`): tarjeta y isla compacta, expandida y mínima de fútbol, NBA, NFL y
  F1, con las fuentes del prototipo (Geist y Barlow Condensed, en la carpeta del widget). Se revisó con un compilador
  de Swift en Linux contra piezas de prueba; la primera compilación real es la de EAS.
- **Módulo** (`modules/expo-live-activity`): arranque remoto (push-to-start, iOS 17.2+), tokens de las tarjetas que
  arranca el servidor, escudos por equipo en el grupo de apps.
- **App**: botón «Pantalla de bloqueo» + / ✓ («Aviso fijo» en Android) en la fila de modos de fútbol, NBA, NFL y el
  Gran Premio (`src/ui/LockPill.tsx`, `src/services/lockScreen/`); encendido si sigues a alguno; tope de tres;
  `laDevices/{uid}_{dispositivo}` para las automáticas; aviso fijo de Android en los cuatro deportes; enlace
  `analistas://la/{clave}`. NFL sin reloj también en la app («3.er cuarto»).
- **Servidor** (`functions/src/la/`, `docs/LIVE_ACTIVITIES_SERVIDOR.md`): apagado hasta correr
  `scripts/live-activities.sh` (con la versión nueva ya instalada).
- Sin béisbol: no está construido en la app. Motor depende de la medición de la carrera del 6-dic.

## Analistas Beta: la app de pruebas

Es la misma app compilada con `APP_VARIANT=beta` (lo hace solo el perfil `beta` de `eas.json`). Todo lo que cambia
está en `app.config.js`:

| | App de la tienda | Analistas Beta |
| --- | --- | --- |
| Nombre | Analistas | Analistas Beta |
| Identificador | `app.analistas` | `app.analistas.beta` |
| Ícono | el de siempre | negro con banda verde «BETA» (`assets/beta/`) |
| Canal de actualizaciones | `production` | `beta` |
| Enlaces internos | `analistas://` | `analistasbeta://` |
| Anuncios | reales | de prueba (no generan ingresos ni riesgo para la cuenta) |
| Reportes de errores | ambiente `production` | ambiente `beta` |

Se instalan una junto a la otra. Comparten el proyecto de Firebase (decisión del dueño): la Beta lee los mismos datos
de deportes y usa las mismas cuentas de usuario.

### Lo que hay que hacer una sola vez

1. **Registrar la Beta en Firebase** (consola de Firebase → proyecto Analistas → ⚙ Configuración del proyecto →
   «Tus apps» → «Agregar app»):
   - App de **Apple** con ID del paquete `app.analistas.beta` → descargar `GoogleService-Info.plist`.
   - App de **Android** con nombre del paquete `app.analistas.beta` → descargar `google-services.json`.
   - Los dos archivos van en `firebase/beta/` con esos nombres. Sin ellos la Beta no compila (el error lo dice).
2. **Registrar el iPhone del dueño** para instalar fuera de la tienda: `eas device:create` da un enlace que se abre en
   el iPhone.
3. **Primera compilación de iPhone**: `eas build --profile beta --platform ios`. Pide iniciar sesión con la cuenta de
   Apple (crea el identificador nuevo y sus permisos). Al terminar da un enlace o código QR para instalar.
4. **Android**: `eas build --profile beta --platform android` produce un archivo `.apk` que se manda a quien tenga
   Android. El dueño no tiene Android, así que aquí hace falta un tester.

El perfil `beta` fija la compilación de iPhone con **Xcode 26** (imagen `macos-sequoia-15.6-xcode-26.0`, la
predeterminada de Expo 54). Es lo que hace que la barra salga de vidrio; no hay que cambiarla por una imagen con
Xcode 27 sin probar antes.

### Día a día

- **Cambios de pantallas, textos, colores o lógica**: `scripts/ota-beta.sh "<qué cambió>"`. Llega a la Beta al
  abrirla (a veces hay que cerrarla y abrirla dos veces). No pasa por Apple ni Google.
- **Cambios con piezas nativas** (una librería nueva, permisos, íconos, fuentes, el widget): hay que compilar otra
  vez (pasos 3 y 4). Conviene juntarlos para compilar pocas veces.

### TestFlight: la Beta para otras personas (primera compilación, 2.0.0 (10), subida el 7-dic-2026; falta invitar probadores)

La Beta de siempre (perfil `beta`) se firma para teléfonos registrados uno por uno. Para repartirla por TestFlight
se compila igual pero firmada para la tienda:

- **Perfil `testflight`** de `eas.json`: lo mismo que `beta` (`APP_VARIANT=beta`, Xcode 26, canal `beta`) con
  `distribution: store`. Al ser el mismo canal, `scripts/ota-beta.sh` actualiza por igual la Beta instalada por
  enlace y la de TestFlight.
- **Envío `testflight`**: la manda a App Store Connect como una app aparte, «Analistas Beta» (`app.analistas.beta`),
  que nunca se publica en la tienda. Su número en App Store Connect es 6843904377 (el de la app de la tienda es
  6767097258). El perfil lleva fijos ese número y el identificador: sin ellos, `eas submit` suelto leía la
  configuración sin `APP_VARIANT` y mandó la primera compilación a la app de la tienda (Apple la rechazó sola).
- **Comando:** `scripts/testflight.sh` (compila y envía; no toca la app de la tienda). La compilación aparece en
  App Store Connect → TestFlight unos 10 a 15 minutos después de terminar.
- Instalar la de TestFlight en un iPhone que ya tiene la Beta por enlace la **reemplaza** (mismo identificador) y
  conserva sesión y favoritos.
- **Quién la puede instalar:** probadores internos (personas agregadas a la cuenta de App Store Connect, hasta 100,
  sin revisión) o externos (por correo o enlace público, hasta 10,000; la primera compilación pasa una revisión
  corta de Apple). Decisión del dueño, pendiente.

### Límites conocidos de la Beta

- **Compras (Hazte Titular)**: los productos están dados de alta para la app de la tienda; en la Beta la compra no se
  completa. Para probar lo de Titular hará falta un interruptor de pruebas (se agrega cuando toque esa pantalla).
- **Entrar con Google en Android**: necesita registrar en Firebase la huella (SHA-1) de la firma de la Beta, que se
  conoce después de la primera compilación de Android. En iPhone funciona con el archivo del paso 1.
- **Avisos en iPhone**: para que lleguen a la Beta hay que subir la llave de avisos de Apple (APNs) a la app nueva en
  Firebase (Configuración → Cloud Messaging). Se hace al llegar a la fase 5; antes no se necesita.
- **Avisos compartidos**: la Beta se suscribe a los mismos temas que la app de la tienda. Si el mismo teléfono tiene
  las dos apps y sigue al mismo equipo, el aviso puede llegar dos veces.
- **Live Activities**: el widget de la Beta existe y comparte el grupo `group.app.analistas`; su inicio remoto
  depende de la llave de avisos del punto anterior.

## Qué se comprobó y qué no

Comprobado en la máquina de desarrollo (sin teléfono):
- Tipos de TypeScript sin errores nuevos (quedan los 147 que ya había en `functions/`, cinco idiomas y `PreviewTab`).
- La configuración se resuelve bien en las dos variantes (tienda y Beta).
- El proyecto nativo de Android se genera con tema Material 3, las familias Geist y Barlow Condensed con sus pesos, el
  identificador de la Beta y su nombre.
- **El Android de la Beta compila completo** (APK de 64 bits, 3-dic-2026) con la barra nativa, las fuentes y el
  JavaScript dentro. Se hizo con archivos de Firebase provisionales, así que ese APK no se reparte.
- El paquete de JavaScript de iPhone arma sin errores.
- El proyecto nativo de iPhone se genera con las nueve fuentes, el identificador de la Beta, el widget
  (`app.analistas.beta.widget`) y la versión 2.0.0 para las actualizaciones.

**Solo se puede comprobar en un iPhone real** (no hay simulador de iPhone en la máquina de desarrollo). Lista para la
primera instalación:

1. La app abre, y se ve negra de verdad (no azulada) en oscuro y gris muy claro en claro.
2. Todo el texto sale en Geist, incluidas las etiquetas de la barra; los marcadores salen condensados.
3. La barra es una cápsula de vidrio visible que desenfoca lo que pasa por detrás; se recoge **con animación** al
   bajar en una lista y regresa al subir o al tocarla.
4. La búsqueda aparece dentro de la barra, separada a la derecha, y abre el buscador.
5. Tocar «Partidos» estando dentro de un partido regresa a la lista.
6. Nada queda tapado por la barra: el final de las listas, «Volver a hoy», los avisos flotantes.
7. Cambiar de tema en Perfil cambia también la barra.
8. Entrar con Apple y con Google.
9. La Beta y la app de la tienda conviven sin pisarse (sesión, favoritos, ícono).

**Android** compila, pero no se ha visto en pantalla: hace falta un teléfono o un tester. **La compilación nativa
de iPhone** (la que hace Expo en sus servidores con Xcode) tampoco se puede hacer en la máquina de desarrollo; la
primera será la de verdad.

## Primera instalación en iPhone (3-dic-2026)

La primera compilación de iPhone (perfil `beta`, Xcode 26) salió bien al primer intento y el dueño la instaló junto
a la app de la tienda. Confirmado con sus capturas (iPhone 17 Pro, iOS 26):
- Abre y convive con la app de la tienda. Fondo negro puro, Geist en el texto y marcadores condensados.
- La barra es la nativa de vidrio, con la búsqueda separada a la derecha, y **se encoge al bajar** («Solo la actual»).
- Los anuncios son de prueba y el anuncio fijo queda encima de la barra, no debajo.

Observación del dueño: la barra «se ve rara»; debe verse como en el prototipo (y como la de FotMob o Instagram):
cápsula de vidrio visible. Con la barra del sistema la cápsula casi no se distinguía sobre negro y un degradado al
pie no lo resolvió. Segundo intento: barra dibujada por la app con Liquid Glass; el dueño la vio y tampoco lo
convenció (sin desenfoque visible, y se encogía de golpe). Tercer intento, el actual: la barra del prototipo 1:1
con desenfoque real y animación (ver «Barra inferior»), y sin el anuncio fijo de abajo.

**Esta vez hay que compilar** (segunda compilación de iPhone): se agregaron dos piezas nativas, `expo-blur` (el
desenfoque) y `react-native-svg` (dibujos vectoriales; todavía no se usa, entra de una vez para no compilar de nuevo
cuando lleguen las pantallas rediseñadas). El dueño la instaló el 4-dic-2026: la barra ya desenfoca y tiene la forma
del prototipo; pidió verla más oscura (ajuste de arriba, por actualización por aire).

Sigue por confirmar en el iPhone: que se pueda llegar al final de cada lista sin que la barra tape el último renglón.

## Pendientes al 6-dic-2026

Lo que sigue, en orden. Cada paso del dueño es un comando en la Terminal de su Mac.

### Los hace el dueño en su computadora

1. **Diagnóstico de avisos** (solo lee, y manda un aviso de prueba a la Beta). Al terminar copia el reporte al
   portapapeles: se pega en la conversación.
   ```bash
   cd ~/analistas-v2 && git pull && scripts/diagnostico-avisos.sh
   ```
2. **Llave de avisos de Apple (APNs) para «Analistas Beta»**, si el diagnóstico confirma que falta: Firebase →
   Configuración del proyecto → Cloud Messaging → app de Apple `app.analistas.beta` → subir la llave `.p8` (la misma
   de la app de la tienda sirve si las dos son de la misma cuenta de Apple: la llave es de la cuenta, no de la app). Sin ella no llega nada a la Beta: ni
   notificaciones, ni actualizaciones de la tarjeta de la pantalla bloqueada, ni su arranque solo.
3. **Modo Estadio de NBA, NFL y béisbol y estadísticas de la NBA Cup en el servidor** (despliegue; necesita su
   permiso):
   ```bash
   cd ~/analistas-v2 && scripts/subir-estadio.sh
   ```
4. **Actualización por aire de la Beta** con todo lo que está en la rama y aún no llega al teléfono: listas y caras de
   jugadores, Modo Estadio de los demás deportes, Siguiendo y búsqueda con todos los deportes, temporadas pasadas de
   béisbol, arreglos de la pantalla de bloqueo y el marcador centrado:
   ```bash
   cd ~/analistas-v2 && scripts/ota-beta.sh "Listas, Modo Estadio, Siguiendo y arreglos" ios
   ```
   Se aplica al abrir la app por segunda vez.
5. **Compilación nueva de iPhone** cuando toque: lleva el arreglo de la isla expandida y el del marcador de tres
   cifras cortado en la tarjeta de la pantalla de bloqueo (no llegan por aire).

### Avisos y pantalla de bloqueo (después del diagnóstico)

- **Hecho el 6-dic-2026 (1:40 am):** el diagnóstico confirmó «Invalid APNs credential» en cada envío; el dueño subió
  la llave de APNs (`4RW796U47Y`) a la app Beta en Firebase y el aviso de prueba ya fue aceptado por Apple.
- Las tarjetas que ya no existen en el teléfono («Invalid Live Activity Token») ahora cierran su registro; antes se
  reintentaban cada minuto por horas. Sale con `scripts/subir-futbol.sh`.
- **388 avisos rechazados por ritmo** (`message-rate-exceeded`, 5-dic de 12:33 a 1:16 pm): con el sábado lleno salían
  demasiados envíos juntos y Firebase rechazó parte; ese código no estaba en la lista de reintentos, así que se
  perdieron. Corregido el 6-dic: se reintenta (1, 3 y 8 s, escalonado) y los partidos más grandes salen primero.
  No se sabe de qué partidos eran. **Requiere `scripts/subir-futbol.sh`.**
- El diagnóstico ya no se llena con los rechazos de la pantalla de bloqueo: la sección 4a muestra a qué hora detectó
  y avisó el servidor cada jugada.

- Probar en el iPhone, ya con avisos: la tarjeta de un equipo que sigues aparece sola 15 min antes; se actualiza con
  el teléfono bloqueado; encenderla a mano en los últimos 15 min funciona; los escudos de fútbol son los correctos.
  Los tres arreglos de la app están en la rama **sin probar en teléfono**.
- **Tiempo de entrega** (pedido del dueño, 5-dic-2026: otra app avisó el gol un minuto antes). Corregido el 6-dic lo
  que dependía de nosotros: lo que pasa en el partido (gol, roja, silbatazo) sale en cuanto se detecta, antes de las
  consultas de detalle al proveedor y de las escrituras, que en la primera vuelta de cada minuto tardaban segundos.
  Recordatorios y alineaciones salen al final, como antes. **Requiere `scripts/subir-futbol.sh`.** Falta medirlo con
  un partido (diagnóstico contra capturas de la otra app) y guardar la hora del evento y la del envío (H9 de
  `NOTIFICACIONES_REGLAS.md`) para medirlo siempre. Si aun así llegamos después, lo que queda es del proveedor.
- El servidor ya anota el código con que falla cada envío a un teléfono (`deliver-delayed-push.ts`); sale en el
  siguiente despliegue.
- **Tres partidos «en vivo» desde el 2-dic** (1640092, 1640093, 1582164). Causa: el proveedor los listó unos minutos
  como en juego (dos eran de octubre y hoy los da por no presentación; el otro, del 21-nov, terminado 2–2); el sondeo
  escribió el renglón y lo soltó en el acto por viejo, y la sincronización solo mira de ayer a +14 días. Corregido
  el 6-dic: el sondeo ignora un «en vivo» con inicio de hace más de un día, y cada 5 min se corrige cualquier
  renglón «en vivo» con más de 12 h (una consulta al proveedor solo si hay alguno). Se cierran solos al desplegar.
  **Requiere `scripts/subir-futbol.sh`.**
- El arranque remoto de la tarjeta (push-to-start por FCM) nunca se ha visto funcionar en un iPhone real.
- Tarjeta de F1: se mide con la carrera del 6-dic.

### Marcador corrido a la izquierda (corregido el 6-dic-2026, sin ver en teléfono)

Captura del dueño: Tomateros–Charros en vivo, la columna izquierda de 61 y la derecha de 173 en vez de 117 y 117.
Causa: la pantalla estaba abierta cuando el juego pasó de «por empezar» a «en vivo»; React reaprovechaba las cajas del
encabezado y la columna derecha se quedaba con el ancho del «VS» de antes (112), que el motor de medidas conserva como
base: (234 − 112) / 2 = 61. Pasaba igual en NBA y NFL. Arreglo: `key` distinta en los dos encabezados (`pre`,
`live`) de béisbol, NBA, NFL y fútbol, para que se armen de cero. Cerrar y abrir el juego también lo corregía.

### Celtics–Pistons en vivo (capturas del dueño, 5-dic-2026, 9:09 a 9:11 pm)

El servidor dio el final a las 9:10:52 pm; el último punto fue a las 9:07:50. Lo que se vio y su causa:

- **Favoritos: «EN VIVO» sin marcador.** La tarjeta de NBA no tenía marcador en vivo (el prototipo solo trae «EN
  VIVO» porque no tiene partidos de NBA en vivo); NFL, béisbol y fútbol sí. Corregido: marcador y cuarto en rojo
  («4C · 5 min»), como las demás. **Para pasar al prototipo.**
- **«4C · 0 min».** El proveedor da el minuto en curso (1 a 12): en el último minuto la resta da cero. Ahora dice
  «4C · <1 min» (tarjeta y encabezado, misma función `bkLiveLabel`).
- **Gráfica con «Final» durante el 4.º cuarto.** El último punto decía «Final» con el partido en juego. Ahora dice
  «4C» hasta que termina.
- **Encabezado sin «Cuartos de final» ni récords a las 9:09** (sí a las 9:11): salen de la tabla y del calendario,
  que se leen aparte y aún no llegaban (señal débil). Se agregó un segundo intento a los 4 s si la lectura falla.
- **«Sin estadísticas» al terminar.** Dos causas. (1) Servidor: los partidos de la NBA Cup (liga 422 del proveedor)
  estaban excluidos de las estadísticas; el proveedor sí las da (comprobado con los cuartos del 4 y 5 de dic).
  Corregido en `functions/src/basketball/boxes.ts`; sale con `scripts/subir-estadio.sh` y `bkSync` repone los
  últimos 3 días. Sus cifras no se suman a los promedios de temporada (son otra liga en el proveedor): por decidir
  si deben contar. (2) App: recién terminado aún no hay cifras; ahora dice «Estadísticas en camino. Las de cada
  jugador y de cada equipo llegan unos minutos después del final.» durante las 8 h siguientes al inicio (texto
  nuevo, en los 7 idiomas).
- **Pantalla de bloqueo: «… – 103».** Con tres cifras de cada lado el marcador mide ~120 pt y el sistema le daba un
  tercio de la fila (~114): recortaba el número izquierdo. Corregido en el widget (`ScoreCenter` con ancho propio);
  **necesita compilación nueva**.

### Cinco observaciones del dueño (6-dic-2026, corregidas sin ver en teléfono)

1. **Cartel «image not available» en NFL.** El proveedor lo manda cuando no tiene foto (150×150; las reales miden
   250×194). `CaraJugador` lo reconoce por el tamaño y pinta la silueta común. Solo aplica a direcciones de NFL.
2. **Leyenda de «Hacia dónde se inclina».** En fútbol, NBA, NFL y béisbol (el bloque ya existe en los cuatro) ahora dice
   «Probabilidad estimada con datos del mercado. Es información, no una recomendación.», en los 7 idiomas. Los dos textos de béisbol que
   decían «el mercado publica los momios el día del juego» ahora dicen «los datos del mercado se publican el día del
   juego» (decisión del dueño, 6-dic-2026).
3. **Guardar la imagen de alineaciones.** La vista previa medía 0 de alto y la captura fallaba en silencio: la tarjeta
   ahora tiene alto de reserva y, si la captura falla, se avisa. Falta verlo en el teléfono.
4. **Perfiles de jugador de fútbol vacíos.** El servidor rechazaba toda petición de la app («Daily data budget
   reached»): la reserva para el sondeo en vivo (5 consultas por minuto de partido) era mayor que lo que le queda a la
   cuenta en un día lleno. Se bajó a 4.2 (lo medido: 4.4 por minuto con todo incluido). **Requiere
   `scripts/subir-futbol.sh`.** El límite de fondo son las 7,500 consultas al día. Además la pantalla ya no muestra
   ceros cuando la ficha no llega: dice que no se pudo cargar.
5. **Iniciales en NBA.** El proveedor no da fotos de jugadores de NBA (iniciales por diseño). En NFL hay foto donde el
   proveedor la tiene.

### Deslizar el dedo a los lados (pedido del dueño, 6-dic-2026; sin ver en teléfono)

«En todas las pantallas posibles… hazlo profesional.» Una sola pieza, `src/ui/SwipeView.tsx`. Cambia con un quinto
del ancho de la pantalla o con un deslizón rápido. Lo que se desliza por dentro (carruseles, cancha, cuadros) conserva
su gesto. El prototipo no lo tiene (es una página web).

La primera versión sacaba el contenido de la pantalla apagándolo; al dueño no le gustó (dejaba un hueco negro). Ahora
el contenido solo cede un poco bajo el dedo y lo nuevo aparece en su sitio con una entrada breve. La otra opción, si
tampoco gusta: páginas pegadas una a la otra (se ve la vecina mientras arrastras), que pide armar dos páginas a la vez
en cada pantalla.

- **Día de al lado:** Favoritos, Fútbol, NBA y Béisbol. **Semana:** NFL. **Gran Premio:** Motor.
- **Pestaña de al lado:** partido (los cinco deportes) y perfiles de equipo, liga y jugador de todos los deportes.
- **Sin gesto, a propósito:** Siguiendo y Noticias (sus fichas son filtros, no páginas vecinas) y Perfil.
- Por ver en teléfono: que no estorbe al desplazamiento vertical ni al gesto de «volver» desde el borde izquierdo.

### Campana por renglón en Siguiendo (hecha el 6-dic-2026, sin ver en teléfono)

Como `sigRow` del prototipo: lo que sigues lleva su campana (verde = avisa; gris tachada = apagada) y abajo sale «Avisos
de X apagados. Sigue apareciendo en Favoritos.». Las ligas llevan el pin (no avisan), salvo la Fórmula 1.

- Se guarda en el teléfono (`src/services/followMute.ts`) con la clave del renglón. Lo apagado se queda sin temas de
  avisos: fútbol en `fcmTopics.ts`, los demás en `sportTopicsCore.ts` (probado con 12 casos). No cambia el servidor.
- Dejar de seguir borra la marca: si se vuelve a seguir, avisa.
- No toca la tarjeta de la pantalla de bloqueo ni Favoritos. Con Modo Estadio encendido en un partido de un equipo
  apagado, los avisos retrasados de ese partido sí llegan (los pidió para ese partido). En la búsqueda general no hay
  campana.

### Lugar y mini tabla del equipo de béisbol desde el servidor (hecho el 6-dic-2026, sin ver en teléfono)

En `BbTeamScreen`, el lugar de la franja y la mini tabla «En la tabla» salen de `bb_standings` (la misma tabla de la
pestaña Tabla y del perfil de liga): LMP, la tabla de puntos; LMB, la zona del equipo; MLB, su liga para el lugar y
su división para la mini tabla. Mientras llega, o si el servidor aún no tiene esa temporada (hoy solo existe la LMP
2026-27), se calcula con los juegos como antes.

### Abrir los juegos de eliminatoria de temporadas pasadas de béisbol (hecho el 6-dic-2026, falta subir el servidor)

Las fichas de cada serie en «Temporadas anteriores» (`BbPastLeague`) abren el juego completo, como promete el prototipo.

- **Servidor** (`bbOnDemand`, `{ kind: 'game', gameId }`): la primera vez que alguien abre un juego terminado de una
  temporada pasada, baja su pizarra (1 consulta de la cuenta de béisbol, una sola vez) y la guarda en `bb_games`. No
  guarda nada de la temporada: en esos años el proveedor mezcla la pretemporada con la temporada regular (2016: 316
  juegos de marzo cuentan como regulares) y la tabla saldría mal. Se sube con `scripts/subir-beisbol.sh`.
- **App**: la pantalla del juego pide el juego si no está guardado (`useBbGame`) y arma la temporada con lo que la app
  ya trae comprobado (`pastSeason` en `bb/match/model.ts`, con `services/baseball/history.ts`): equipos con el nombre,
  las siglas y el escudo de entonces (Cleveland Indians, Mariachis de Guadalajara), récord oficial, y la serie con sus
  marcadores. Sin estadio (pudo ser otro) y sin la pestaña Tabla (está en el perfil de la liga con el formato de ese
  año); «Qué tan común fue el marcador» no sale porque no hay juegos regulares.
- Los dos juegos que el proveedor no tiene (Serie Mundial 2020 juego 6 y 2025 juego 7, agregados a mano) no se abren.
- Comprobado con cinco juegos reales (MLB 2016 y 2020, LMB 2021 y 2023, LMP 2019-20). Sin ver en teléfono. Antes de
  subir el servidor, la ficha abre la pantalla y dice que no se encontró el juego.

### MLB y LMB no cargaban fuera de temporada (arreglado el 6-dic-2026, falta subir el servidor)

El dueño buscó MLB: la liga decía «Aún no hay datos de esta temporada» y los equipos «No encontramos este equipo». El
calendario del servidor solo lleva las ligas en temporada, y el servidor de béisbol se subió cuando la MLB y la LMB ya
habían terminado: su 2026 (la que la app muestra hasta marzo) nunca se cargó.

- **Servidor**: `bbOnDemand { kind: 'season' }` carga la temporada de una liga fuera de temporada (antes la confundía
  con «en curso» si el proveedor seguía en ese año, como la LMB) y, si es la que la app muestra hoy, también escribe
  todos sus juegos (`bb_meta/rows_{liga}_{año}` lo marca). Abrir un juego de esa temporada que no esté guardado la carga.
- **App**: si falta el índice o la tabla de la temporada que se muestra, se le pide al servidor una vez por sesión
  (`askBbSeason` en `services/baseball/read.ts`) y se vuelve a leer.
- La MLB 2026 se cargó a mano el mismo día (índice y tabla, sin juegos) con la función pública; la LMB y los juegos de
  la MLB esperan a que se suba el servidor.

### «Hacia dónde se inclina» en fútbol (hecho el 6-dic-2026, falta subir el servidor)

El dueño lo pidió en todos los deportes. Ya salía en NFL, NBA y béisbol (cuando el mercado publica; en béisbol, mientras
tanto, el cálculo propio). En fútbol la pieza estaba hecha y oculta porque el servidor no bajaba el mercado. Motor no lo
tendrá: el proveedor no da ese dato.

- **Servidor**: la previa del partido (`fb_match_previews`, `ensureMatchPreview`) lleva `odds`: el consenso (mediana
  entre casas, sin nombrar ninguna) de ganador, goles más/menos, anotan los dos, marcador exacto (los 5 más probables)
  y ganador al descanso. Una consulta más por previa armada, solo antes del inicio y a 14 días o menos; al empezar el
  partido se queda la última. Hoy se arman 11–15 previas al día, así que son 11–15 consultas diarias de la cuenta de
  fútbol. Se sube con `scripts/subir-futbol.sh`.
- **App**: `mappers.ts` pasa `preview.odds` al detalle; `Market.tsx` y `marketReading.ts` no cambian.
- Comprobado con una muestra real (Serie A, 9 casas): 42 % local, 31 % empate, 28 % visitante, 2.5 goles esperados,
  marcador 1–1. Las previas ya guardadas lo traen cuando se renuevan.

### Selector de jornadas del perfil de liga (cambio pedido por el dueño, 6-dic-2026; falta llevarlo al prototipo)

En la pestaña Partidos de la liga de fútbol (`league/panes/PartidosPane.tsx`), distinto del prototipo a propósito:

- Flechas: botón redondo con el trazo de «volver», centrado (antes un «‹ ›» de texto pegado a la izquierda).
- Encabezado de cada día con la fecha completa: «Viernes, 4 de diciembre» (antes «VIE 4 DIC»), en el idioma de la app.
- Rango de la jornada: «Del 4 al 7 de diciembre · en curso» (antes «vie 4 dic a lun 7 dic»); entre dos meses, «Del 28
  de noviembre al 1 de diciembre»; un solo día, la fecha completa. Textos `lx.rangeSameMonth` y `lx.rangeFull` en los
  siete idiomas. Sin ver en teléfono.

### Encabezado del partido de fútbol sin «Local · 12.º» (cambio pedido por el dueño, 6-dic-2026; falta llevarlo al prototipo)

Debajo del nombre de cada equipo ya no sale la línea «Local · 12.º» / «Visitante · 6.º» (`match/MatchScreen.tsx`).
Distinto del prototipo a propósito. El lugar en la tabla se sigue calculando: lo usa la tarjeta de la pantalla de bloqueo.

### Franja de estadísticas de la tarjeta de fútbol en partidos pequeños (6-dic-2026)

La franja «Posesión · A puerta · Córners · Amarillas» de la Live Activity sale cuando el partido trae estadísticas en
vivo. Hasta hoy el servidor solo las pedía para los partidos prioritarios (popularidad ≥ 20), así que en ligas pequeñas
nunca salía.

- `fbPollLive` ahora pide también las de los partidos pequeños **que alguien tiene en una Live Activity**: una consulta
  para hasta 20 partidos cada 4 minutos (`watchedDue` en `football/pace.ts`). Si el proveedor no da estadísticas de esa
  liga (pasa en muchas: Liga 1 de Indonesia, por ejemplo), vuelve a preguntar cada 15 minutos. Se apaga con la misma
  guarda de cuota que el resto (menos de 300 consultas en el día).
- Si la liga no tiene estadísticas, la tarjeta sale sin franja: no hay de dónde sacarlas.
- Servidor subido el 6-dic-2026 (`scripts/subir-futbol.sh`). Comprobado con `scripts/fb-tests/la.check.js`; sin ver en
  teléfono.

### Esqueletos de carga de la versión 2 (6-dic-2026)

El dueño notó que al cambiar de día salía un esqueleto de la versión 1 (azulado, `#252840`, con las formas de las
pantallas viejas). El prototipo no tiene esqueletos (sus datos ya están en la página), así que no hay de dónde
copiarlos: cada uno calca las medidas de la pieza real que reemplaza y usa los grises neutros de la versión 2.
`src/components/Skeleton.tsx` se rehízo entero:

- `SkeletonPartidos`: tarjetas de liga con sus partidos (medidas de `LeagueSection` y `MatchCard`). Inicio de fútbol
  y, nuevo, de NBA, NFL y béisbol, que antes se quedaban en blanco mientras cargaban.
- `SkeletonPane`: bloques de una pestaña de detalle (medidas de `Blk`). Partido, equipo y jugador de fútbol, y los
  perfiles de NBA, NFL, béisbol y F1, que antes mostraban una rueda de carga o dos cuadros lisos.
- `SkeletonMatch`: un partido del que aún no se sabe nada (NBA, NFL, béisbol). `SkeletonTable`: las tablas de NBA y NFL.
- `SkeletonNoticias`: portada y lista; Noticias antes se quedaba en blanco.
- Los nombres de la versión 1 (`SkeletonMatchDetail`, etc.) siguen existiendo solo para que compilen las pantallas
  viejas, que ya no se montan (`src/screens/*Screen.tsx` y `src/screens/matchDetail/`, salvo `CoachDetailModal`).
- Se quedan como texto, a propósito: «Cargando la temporada…» de las temporadas pasadas (dice qué está cargando).
- Vistos dibujados en navegador (claro y oscuro); sin ver en teléfono.

### Avisos de NFL más cortos (decisión del dueño, 6-dic-2026)

- Anotación (N4): arriba «🏈 ¡Touchdown de Bills!» y abajo solo «Bills 7-7 Patriots · 1.º cuarto» (antes llevaba también
  el anotador y la jugada). Igual para gol de campo y safety.
- Patada inicial (N3): arriba «🏈 ¡Patada inicial!» y abajo «49ers en Giants · Semana 13» (antes el cruce iba arriba y
  abajo decía «NFL · Semana 13»).
- `functions/src/nfl/detect.ts`; tabla de `docs/NOTIFICACIONES_REGLAS.md` al día. **Necesita subir el servidor**
  (`scripts/avisos-deportes.sh`; subido el 6-dic-2026).
- Los avisos de inicio de NBA y béisbol se igualaron el mismo día: «🏀 ¡Empieza!» con «Lakers vs Celtics · NBA» abajo y
  «⚾ ¡Play ball!» con «Yankees en Dodgers · MLB» abajo (la liga se queda porque hay varias). Subidos el 6-dic-2026
  (`scripts/avisos-deportes.sh` y `scripts/subir-beisbol.sh`).

### Marcador viejo al volver a la app (6-dic-2026, sin ver en teléfono)

Capturas del dueño (49ers–Giants, 1:40 pm): tocó el aviso «Touchdown de 49ers · 20-16», el partido abrió en 13-10 y
segundos después se puso al día solo.

- Causa: iOS congela la app en segundo plano y corta su conexión; al volver, Firestore tarda en notar que su conexión
  murió y las pantallas pintan lo último que tenían. Pasa en todos los deportes.
- Arreglo: `src/services/firestoreResume.ts` (arranca en `App.tsx`). Al volver tras 10 s o más en segundo plano apaga y
  enciende la red de Firestore: se abre una conexión nueva y todo lo que se escucha llega otra vez. Comprobado contra
  la base real que las lecturas en vivo siguen registradas después; el tiempo real hay que verlo en teléfono.
- En esa misma captura la tarjeta de la pantalla de bloqueo traía el dato al día (16 y «2C 14-6»), pero el 20 salía
  como «…»: es el recorte que corrige la compilación del 6-dic (el marcador ya no se reparte en tercios). Falta que el
  dueño confirme si esa captura fue antes de instalarla; si fue después, hay que corregirlo de otra forma.

### Tarjeta sin escudos y tarjeta doble (capturas del dueño, 6-dic-2026; sin ver en teléfono)

Bills–Patriots: la tarjeta salía con las siglas en un círculo en lugar de los escudos; al quitarla y ponerla desde la
app salieron los escudos, pero quedaron dos tarjetas iguales.

- **Sin escudos.** La tarjeta no puede bajar nada de la red: la app le deja los escudos guardados. Solo lo hacía al
  arrancarla desde el teléfono, o para los equipos que sigues. La que arranca el servidor (encendida a mano antes de
  empezar, o de un equipo que sigues contra uno que no) salía con siglas. Ahora `ensureLockCrests`
  (`services/lockScreen/index.ts`) los guarda por partido: al encender el botón, con el partido abierto, cuando aparece
  una tarjeta que arrancó el servidor y al abrir la app con tarjetas puestas (lee los escudos del partido en Firestore).
  La tarjeta los pinta en su siguiente actualización.
- **Doble.** Al encender el botón corrían dos arranques a la vez (el del botón y el de «debería estar puesta y no lo
  está»); cada uno bajaba los escudos y luego pedía la tarjeta, y el segundo aún no veía la del primero. `startLock`
  ahora deja pasar uno solo por partido y no pide otra durante 5 s después de ponerla.
- **Hora cortada antes de empezar** («3:25 p....» con reloj de 12 horas): corregido en el widget
  (`targets/live-activity/index.swift`); **va en la siguiente compilación de iPhone**, no llega por aire.

### Campana del partido de fútbol (reporte del dueño, 6-dic-2026; sin ver en teléfono)

El dueño tocó la campana de dos partidos donde no sigue a ningún equipo (Marsella–Niza) y no le llegó el final. La
campana abría la hoja «Notificaciones de este partido» de la versión anterior (interruptores azules, se veía encimada
y «Listo» no la cerraba); abrirla y cerrarla sin mover un interruptor no seguía nada, así que el servidor nunca se
enteraba. En el prototipo (`gf` de `fb.js`) la campana no abre nada: sigue el partido con un toque.

- **Ahora** (`src/screens/fb/match/useMatchBell.ts`), igual que básquetbol, NFL y béisbol:
  - No sigues a ninguno de los dos equipos: un toque **sigue solo ese partido** y sale el aviso del prototipo («Sigues
    solo este partido: inicio, goles y final. Aparecerá en Favoritos hasta que termine.»); otro toque lo deja de seguir.
  - Sigues a uno de los dos: la campana está encendida; un toque **silencia** ese partido y otro lo reactiva (regla C5).
    El prototipo de fútbol todavía no hace esto (el de NBA y NFL sí): **falta llevarlo al prototipo.**
  - El botón verde de la Previa hace lo mismo que la campana.
- **Cómo llega al servidor:** el partido se guarda en los partidos seguidos uno por uno (los que Favoritos ya
  mostraba) y la app abre en el servidor la sesión sin retraso de H3 (`services/matchSession.ts`). El servidor ya la
  tenía publicada: **no hay que subir nada al servidor**, solo publicar la app. Si el aviso al servidor falla (sin
  señal), se reintenta al volver a abrir el partido.
- **La hoja vieja ya no se abre** desde la pantalla del partido. Elegir tipo por tipo qué avisa un solo partido deja de
  estar a la vista (no existe en el prototipo); los ajustes que alguien ya hubiera guardado se siguen respetando y la
  campana los quita al dejar de seguir. Si el dueño lo quiere de vuelta, se dibuja primero en el prototipo.
- El partido de fútbol seguido así ya sale en «Solo un evento» de Siguiendo (7-dic-2026, ver «Partidos seguidos con
  campana en Siguiendo»).
- La prueba de reglas (`scripts/fb-tests/reglas.check.js`, teléfono K) ahora sigue el partido por este camino: 1,241
  avisos esperados, 1,241 recibidos.

### Hora de inicio cortada en la tarjeta (captura del dueño, 6-dic-2026; sin compilar ni ver en teléfono)

En los juegos por empezar la tarjeta decía «5:00 p....» con «HOY» encimado y recortaba el nombre del equipo
(«Tomate…»). El prototipo escribe la hora en 24 horas («19:00»); la tarjeta pedía ese formato sin fijar la región y el
sistema lo reescribe a 12 horas en los teléfonos que lo usan, así que salía «5:00 p. m.» en letra de 30, que no cabe.

- **Ahora** (`targets/live-activity/index.swift`, `kickoffParts`): con reloj de 24 horas, «17:00» como el prototipo; con
  reloj de 12 horas, **«5:00» grande y «p.m.» chico a su lado**. En la isla compacta va solo «5:00». Sustituye al
  arreglo anterior (darle ancho propio), que dejaba la hora entera pero sin sitio para los nombres.
- La variante de 12 horas no existe en el prototipo: **falta llevarla.**
- **Necesita compilación** del iPhone (el widget no viaja por actualización OTA). No se pudo compilar aquí.
- En la misma captura Charros y Mayos salían con siglas y Tomateros y Águilas con escudo: es el caso de «Tarjeta sin
  escudos» de arriba (equipos que no sigues en una tarjeta que arrancó el servidor); se corrige con la actualización
  que guarda los escudos del partido. Si después de publicarla sigue pasando, hay que guardarlos antes del partido.

### Nombre partido a media palabra en el encabezado (captura del dueño, 6-dic-2026; sin ver en teléfono)

«Timberwolves» salía «Timberwolve / s» bajo su escudo. Un nombre de una sola palabra que no cabe ahora va en una línea
y se achica lo necesario (`src/utils/fitName.ts`); los de varias palabras siguen en dos líneas. Aplica a los
encabezados de fútbol, NBA, NFL y béisbol.

### Balón de los goleadores, centrado (decisión del dueño, 6-dic-2026)

Bajo el marcador de fútbol, el balón que separa a los goleadores de cada equipo iba pegado al primer renglón. El dueño
lo pidió **centrado a lo alto** de la lista (`fbgsBall` en `MatchScreen.tsx`); los nombres siguen alineados arriba.
**Falta llevarlo al prototipo** (`.fbgs i` de `fb.css`).

El mismo día pidió distinguir el minuto del gol: el nombre queda como estaba y **los minutos van en gris más tenue**
(`t3`). Tampoco está en el prototipo: falta llevarlo.

### Índice de presión: balones encimados y cortados (captura del dueño, 6-dic-2026; visto en vista previa)

Dos o tres goles seguidos salían uno sobre otro, el de los últimos minutos quedaba cortado por el borde del bloque y el
emoji salía recortado arriba. Ahora cada marca va en su minuto pero con su propio ancho, sin encimarse ni salirse
(`spreadMarks` en `resumen/PressureBlock.tsx`), y el renglón del balón es más alto que su letra.

### Recordatorio más corto en NBA, NFL y béisbol (decisión del dueño, 6-dic-2026)

El título «⏰ Lakers vs Thunder empieza en 15 min» se cortaba en la pantalla de bloqueo. Ahora, como el de fútbol: arriba
**«⏰ Está por empezar»** y abajo **«Lakers vs Thunder · NBA · en 15 min»** (NFL: «Chiefs en Rams · Semana 13 · en 15
min»; béisbol: «Yankees vs Dodgers · MLB · en 15 min»). Los minutos se quedaron abajo porque la persona elige 5, 15 o
30. Motor no cambió. **Falta publicarlo** (`scripts/avisos-deportes.sh` y `scripts/subir-beisbol.sh`) y llevar los
textos al prototipo.

### Tarjeta de fútbol sin los datos del prototipo (capturas del dueño, 6-dic-2026; falta publicar y ver en teléfono)

El dueño comparó la tarjeta real de River–Independiente con la del prototipo (`D.fb` de `la.js`): faltaba la franja
(posesión, a puerta, córners, amarillas), los goleadores salían en un solo renglón cortado y al final no decía la Figura.

- **Franja: era un error del servidor.** Las estadísticas en vivo se guardaban en la memoria del partido y la lectura
  siguiente la reconstruía sin ellas (`snapEntryFor` no las copiaba), así que el renglón del partido nunca las tenía
  mientras se jugaba; solo quedaban al terminar, cuando la tarjeta ya se había cerrado. Comprobado el 7-dic con los
  partidos en vivo: ninguno las tenía, ni los de MLS. Ya se conservan. (El arreglo anterior, pedirlas también para los
  partidos pequeños, era necesario pero no bastaba por esto mismo.)
- **Goleadores** (`sideEventLines`), como el prototipo: solo el apellido; en vivo, repartidos en dos renglones («⚽
  Paulinho 12'» / «⚽ Angulo 64'»); con un expulsado, los goles arriba y la roja abajo; al final, un solo renglón.
- **Figura al final** (`figureLine`): «⭐ Figura: Á. Correa · 9.4» en lugar del último gol, cuando el proveedor ya mandó
  las calificaciones junto con el final. Si no las mandó a tiempo, se queda el último gol (la tarjeta se cierra con el
  final y ya no se puede cambiar).
- Todo es del servidor: **se publica con `scripts/subir-futbol.sh`**, sin compilación. Pruebas en
  `scripts/fb-tests/la.check.js`.

### Marcador global, penales, prórroga y partidos que no se juegan (petición del dueño, 6-dic-2026; sin publicar ni ver en teléfono)

El dueño pidió el **marcador global** en los partidos que lo ameritan («en la ida no, pero en la vuelta sí… quizá
como un paréntesis debajo del marcador») y preguntó si estamos preparados para penales, prórrogas y partidos
suspendidos o aplazados. El prototipo no tiene nada de esto: **falta llevarlo al prototipo**.

- **Global.** El proveedor no lo da. El servidor busca la ida (mismos dos equipos, misma ronda de la misma
  competencia, hasta tres semanas antes y terminada en sus 90 minutos) cuando el partido de vuelta aparece en vivo, y
  la anota en el partido (`firstLeg`, `functions/src/football/first-leg.ts`). Se ve como «(Global 2-1)»:
  - en el encabezado del partido, debajo del estado; **antes de empezar** también (debajo de la cuenta regresiva), con
    el resultado de la ida que ya traía la Previa;
  - en la tarjeta de la lista (Partidos y Favoritos), en vivo y al final;
  - en el aviso del final: «Guadalajara 1-0 (global 2-2, pen. 4-3) Monterrey · Liga MX».
  Con la ida conocida, el «Final» de una eliminatoria espera (H18) cuando lo empatado es el **global**, no el
  partido: un 1-0 tras un 0-1 sigue a la prórroga; un 1-1 tras un 2-0 se acabó y sale de inmediato.
  En la tarjeta de la pantalla de bloqueo (pedido del dueño el mismo día; **sin compilar ni ver en teléfono**): con
  global, el marcador baja de 40 a 30 y debajo va «GLOBAL 2–1», en el sitio y con la letra de «HOY» antes de empezar
  (la fila sigue midiendo 42 y la tarjeta no crece). Antes de empezar va junto al estadio: «Estadio Akron · Global
  0–0». Campos nuevos del estado: `aggHome` / `aggAway` (servidor, app, módulo nativo y widget). Para que la tarjeta
  lo tenga antes del inicio, el servidor busca la ida también en los partidos que empiezan en la próxima media hora.
  En la llave del torneo ya estaba.
- **Penales.** Ya estaban: aviso «🥅 ¡Tanda de penales!», sección de la tanda en el minuto a minuto, «Final · penales
  4–2» en el encabezado, «(pen. 4-3)» en el aviso del final y en la tarjeta de bloqueo. Se agregó la cuenta de la
  tanda **en curso** («Penales 3–2») en el encabezado y en la lista (antes la lista decía «PEN» a secas), y el que
  gana la tanda va en negritas en la lista.
- **Prórroga.** Ya estaba el aviso «⏱️ ¡Prórroga!» y «Final · tras prórroga» en el encabezado. Se agregó
  «Final · prórroga» en la lista y «(prórroga)» en el aviso del final.
- **Suspendido / aplazado / cancelado.** Ya estaban los avisos (aplazado, retrasado, suspendido) y las etiquetas.
  Se corrigió: la lista mostraba «0 – 0» con «Aplazado» (ahora solo la etiqueta, sin marcador); el encabezado de un
  partido suspendido decía «EN VIVO · Interrumpido» en rojo (ahora «Suspendido» o «Interrumpido» en ámbar, sin
  «EN VIVO»); la tarjeta de bloqueo de un partido aplazado avisaba «Final del partido 0 - 0» (ahora «Partido
  aplazado» y se va en un minuto).
- Sin hacer, por decisión propia: no hay aviso de «Partido cancelado» (un cancelado falso del proveedor sería peor que
  no avisar) ni de «Se reanuda el partido».
- Vista previa de la tarjeta de la lista hecha en el navegador; lo demás, con las pruebas del servidor
  (`scripts/fb-tests/la.check.js`). Pide `scripts/subir-futbol.sh` y una actualización de la app.

### La tarjeta de bloqueo no avisaba del inicio (reporte del dueño, 6-dic-2026; sin publicar ni ver en teléfono)

Clippers–Timberwolves: el dueño tenía solo la tarjeta de la pantalla de bloqueo (sin campana y sin seguir a ninguno
de los dos) y a las 6:12 p. m., con el partido ya empezado, no había recibido nada.

- Qué pasó: el proveedor marcó el partido «en vivo» a las 6:13:14 (primera lectura guardada en
  `bk_game_details/535632`), minuto y medio después del salto real. Y el aviso «🏀 ¡Empieza!» solo sale para quien
  sigue a un equipo o tiene la campana del partido; la tarjeta, sola, cambiaba a «en vivo» sin sonar (en básquetbol,
  béisbol y F1 solo sonaba en el final; en fútbol, en goles y cambios de tiempo, pero no en el inicio).
- Arreglo: la tarjeta avisa cuando pasa de la previa a en vivo, en los cinco deportes y con el mismo título que su
  aviso normal: «⚽ ¡Empieza el partido!», «🏀 ¡Empieza!», «🏈 ¡Patada inicial!», «⚾ ¡Play ball!», «🚦 ¡Luces
  fuera!» (solo carrera y sprint). `functions/src/la/common.ts › wasPre`. Quien además sigue al equipo recibe los dos
  (el aviso y el de la tarjeta), como ya pasaba con el final.
- El retraso del proveedor (1 a 2 minutos en NBA) no se puede quitar desde aquí.
- De paso: «Por empezar» salía cortado («Por empez…») en el encabezado de básquetbol; ahora se encoge para caber.
- Pide `scripts/avisos-deportes.sh`, `scripts/subir-futbol.sh` y `scripts/subir-beisbol.sh`. **Falta llevarlo al
  prototipo.**

### Aviso doble con la app abierta en NBA, NFL, béisbol y Motor (captura del dueño, 6-dic-2026; sin ver en teléfono)

«🏁 Final · Bills 24-26 Patriots» salió dos veces. Con la app cerrada, iOS junta dos avisos iguales en uno (llevan
el mismo identificador). Con la app **abierta** el aviso lo pinta la app, y su filtro de repetidos solo servía para
fútbol: buscaba `matchId` y los demás deportes mandan `gameId`. Ahora, para lo que no trae `matchId`, el mismo
título y texto dos veces en 30 segundos cuenta como el mismo aviso (`src/services/fcmInit.ts`).
No se pudo ver en los registros del servidor por qué ese final salió dos veces (desde aquí no hay acceso): queda
pendiente si se repite con la app cerrada.

### El «Final» llegó 10 minutos tarde en Guadalajara 1-1 Monterrey (captura del dueño, 6-dic-2026; publicado el 7-dic-2026)

Semifinal de vuelta, global 1-1. El aviso de Analistas llegó unos 10 minutos después que el de otra app.

- **8 de esos minutos eran nuestros.** La regla H18 hace esperar el «Final» de una eliminatoria empatada por si viene
  prórroga (el proveedor dice «terminado» a los 90 y hasta 6 minutos después «prórroga»). Pero aquí no podía haberla:
  en cuartos y semifinales de la Liguilla avanza el mejor ubicado de la tabla. Arreglo en `live-detect.ts`:
  - `drawStands`: cuartos y semifinales de Liga MX, Expansión y Femenil nunca esperan;
  - un partido de **ida** tampoco espera (`first-leg.ts › hasReturnLeg`: los mismos equipos se vuelven a ver en la
    misma ronda). Antes, una ida empatada también salía 8 minutos tarde.
  Siguen esperando 8 minutos las eliminatorias que sí pueden seguir (partido único empatado, o vuelta con el global
  empatado fuera de la Liguilla). El dueño eligió (7-dic-2026) avisar al momento «Fin de los 90 minutos» y después
  el final verdadero: ver la sección siguiente.
- **El resto (1 a 3 minutos) es del proveedor**, que confirma el final después del silbatazo; es lo que se vio en la
  tarjeta de la pantalla de bloqueo, que no espera. Desde aquí no se puede quitar.
- Visto al revisar: en iPhone la tarjeta se cerraba con el «terminado» de los 90; si el partido seguía a prórroga,
  esa tarjeta ya no se actualizaba (una tarjeta cerrada no se puede reabrir). Arreglado en la sección siguiente.
- Pruebas: `la.check.js` y `reglas.check.js` (el guion «América 1-1 Monterrey, vuelta de cuartos» ahora espera el
  final al momento). Pide `scripts/subir-futbol.sh`.

### «Fin de los 90 minutos» y la tarjeta en la prórroga (dueño, 7-dic-2026: «Opción A, y arregla la tarjeta en prórroga»; publicado el 7-dic-2026, sin ver en un partido real)

Una eliminatoria empatada al acabar los 90 puede seguir a prórroga o penales; el proveedor la marca «terminado» y
minutos después «prórroga». Mientras tanto el «Final» espera hasta 8 minutos (H18). Ahora, durante esa espera:

- **Aviso nuevo (fila F27 de `NOTIFICACIONES_REGLAS.md`):** «⏱️ Fin de los 90 minutos · América 1-1 Monterrey · Liga MX»
  (en la vuelta, con el global: «1-0 (global 2-2)»). Sale al momento y una sola vez; después llega «¡Prórroga!» o,
  pasada la espera, «Final del partido». Mismo interruptor que el final («Desarrollo y final») y mismo retraso de
  Modo Estadio. Tipo `regulationEnd` en `live-detect.ts` (seguro `f.r90`), texto y ruta en `notify.ts`.
  Como todos los avisos de fútbol del servidor, también llega a la app en producción.
- **La fila del partido** lleva `finalHoldAt` (desde cuándo espera; `null` al terminar la espera). `isFinalHeld`
  (`shared/football/model.ts`) lo da por vencido a los 12 minutos, por si nunca se borrara.
- **La app** trata ese rato como partido en juego: `matchFromFb` lo entrega «en vivo» con `stateLabel` `R90` y la
  lista y el encabezado dicen «Fin de los 90'» (texto nuevo `matchStatus.regulationEnd`, 7 idiomas) en vez de «Final».
- **La tarjeta de la pantalla de bloqueo** ya no se cierra a los 90: viaja como la fase de prórroga sin reloj, con el
  texto «Fin de los 90'» (el widget ya pinta `status` si viene; **no hace falta compilación nueva**), vibra «Fin de
  los 90 minutos», luego «Tiempo extra» si la hay, y solo se cierra con el final de verdad. Servidor
  `football/live-activities.ts`; espejo en `useLiveActivity.ts`; Android, `liveScoreNotification.ts`.
- Donde no hay espera (victoria, partido de ida, cuartos y semifinales de la Liguilla) nada cambia.
- Pruebas: `la.check.js` y `reglas.check.js` (guiones nuevos 900008 y 900009; fila F27).
- El dueño ya corrió `scripts/subir-futbol.sh` y publicó la actualización de la app (7-dic-2026).
- **Para llevar al prototipo:** el estado «Fin de los 90'» en la lista y en el encabezado del partido.

### Partidos seguidos con campana en Siguiendo (7-dic-2026; sin publicar ni ver en teléfono)

«Solo un evento» (aprobado el 2-dic-2026: «un Gran Premio o un partido seguido con campana, que se quita solo al
terminar») solo listaba los partidos de NFL y béisbol y los Grandes Premios. Faltaban dos deportes:

- **Fútbol:** el partido que sigues solo con su campana (ninguno de los dos equipos) sale como «Guadalajara vs
  Monterrey · sáb 12 dic · se quita solo al terminar», con ⚽, y abre el partido. Sale de los partidos seguidos uno
  por uno (`favoriteIds`), solo los que no han terminado; se relee al volver a la pestaña
  (`sportCatalog.tsx › useFbEventItems`). «Siguiendo» lo deja de seguir igual que la campana del partido (y avisa al
  servidor, `matchSession.ts`); la campana del renglón lo silencia como desde su pantalla (`toggleMatchMute`).
- **Básquetbol:** el partido con campana sale como los de NFL («Lakers en Celtics», 🏀).
- **Para llevar al prototipo:** en `catalog()` solo NFL y béisbol agregan sus partidos; faltan fútbol y básquetbol.
- Pide una actualización de la app (OTA); nada del servidor.

### Velocidad: lo último visto se guarda en el teléfono (dueño, 9-dic-2026: «empieza con el 1 y el 2»; sin publicar ni ver en teléfono)

El dueño pidió una app mucho más rápida y aprobó los dos primeros pasos y la regla del vivo.

- **Una sola memoria** (`src/services/docCache.ts`): lo último leído de cada documento y de cada lista de partidos se
  guarda en el teléfono y entra a memoria al abrir la app (`useCacheReady` en `App.tsx`, con tope de medio segundo).
  Antes solo la lista de fútbol se guardaba; ahora también básquetbol, NFL, béisbol y Motor (listas, calendarios,
  partido, equipo, liga, jugador y tablas). Se pinta lo guardado y se refresca detrás. La lista de fútbol dejó su
  guardado aparte y usa el mismo (el viejo se borra del teléfono).
- **Perfiles**: `cachedLoad` entrega lo guardado (hasta un día) al instante y refresca detrás; `src/hooks/useLoad.ts`
  (antes había una copia en básquetbol y otra en NFL) vuelve a pedir sola cuando llega lo nuevo.
- **Abrir un partido al instante**: cada partido de una lista queda en memoria, así que su pantalla abre con equipos,
  marcador y hora sin esqueleto (`cachedBkGame`, `cachedNflGame`, `cachedBbGame`); lo demás llena después. En fútbol
  la pantalla ya recibía el partido de la tarjeta; ahora además pinta el detalle guardado.
- **Regla del vivo**: un marcador en vivo guardado hace más de dos minutos no se muestra. El partido se ve como antes
  de empezar (equipos y hora) hasta que llega lo nuevo; en Motor, la sesión sin vueltas ni posiciones.
- Límites: lo que lleva dos semanas sin verse se borra; tope de unos 3 MB; lo que «no existe» no se guarda.
- Faltan los pasos 3 a 6 (precargar, arranque más ligero, listas largas, menos escuchas): no aprobados todavía.
- Probado: tipos, prueba de la memoria con disco simulado y paquete de iOS. No se ha visto en un teléfono.

### Velocidad: la tabla en vivo solo escucha su liga (dueño, 9-dic-2026: «haz el punto 1»; sin publicar ni ver en teléfono)

Revisión de las escuchas en vivo (sin cambios): ninguna se queda abierta al cerrar su pantalla; lo que sobra son
pantallas que siguen montadas por debajo (el inicio bajo un partido, Noticias y Siguiendo ya visitadas). Pausarlas es
la parte arriesgada y el dueño decidió no tocarla por ahora.

- Lo único que se cambió: la tabla en vivo y el calendario de la liga de fútbol (`useLivescores`) escuchaban todos
  los partidos en vivo del mundo para quedarse con los de una liga. Ahora `subscribeLeagueLivescores` escucha solo
  los partidos de esa liga alrededor de la hora actual (6 h atrás, 12 h adelante), con el índice que ya usa el
  calendario. No hace falta configurar nada en el servidor.
- Para probar: con un partido de liga en vivo, la pestaña Tabla del partido, la tabla en Resumen, la tabla del equipo
  y el calendario de la liga deben seguir moviéndose solos.

### Noticias: una imagen con enlace dentro de la nota se puede tocar (dueño, 9-dic-2026; sin publicar ni ver en teléfono)

Captura del dueño: en una nota de 2022 se veían banners (Prime Video, Codere) que no respondían al toque. No eran
anuncios de la app: eran imágenes con enlace pegadas en el cuerpo de la nota en WordPress, y la app las dibujaba sin
su enlace. El dueño limpiará las notas viejas en WordPress y pidió dejar listo que los banners se puedan tocar.

- `htmlToBlocks` (`services/wordpressApi.ts`) guarda a dónde lleva una imagen envuelta en un enlace (`link` del
  bloque `img`); el enlace hacia la propia foto («enlazar al archivo») no cuenta.
- `BodyImage` (`screens/noticias/NewsScreen.tsx`) abre ese destino al tocarla.
- Pendiente de llevar al prototipo.

### El minuto de fútbol iba adelantado (captura del dueño, 9-dic-2026: Palmeiras 2-1 Toluca, 89' en la app y 85' reales; desplegado por el dueño el 9-dic-2026)

El reloj del partido se ancla al inicio de cada tiempo. El servidor tomaba ese inicio de las horas que da el
proveedor (`periods`), pero son nominales: `first` es la hora programada y `second` es esa hora más 60 minutos
(comprobado con el partido real). Si el segundo tiempo empieza 4 minutos tarde, el reloj va 4 minutos adelantado.

- `liveClockFor` (`functions/src/football/mapping.ts`) ancla ahora con el minuto que da el proveedor (`elapsed`) y
  solo usa esas horas cuando coinciden con él. Afecta al minuto de la tarjeta, de la pantalla del partido y de la
  pantalla de bloqueo.
- Cambio de servidor, ya desplegado (`fbPollLive`, `fbSyncFixtures`, `fbOnDemand`).

### Nombre oficial de las rondas de la Copa Intercontinental (dueño, 9-dic-2026; sin publicar ni ver en teléfono)

El proveedor llama «Round of 16», «Quarter-finals» y «Semi-finals» a lo que la FIFA llama primera ronda, segunda
ronda y Copa Challenger. `roundDisplayName` (`utils/roundLabel.ts`) recibe ahora la liga y, para las de
`LEAGUE_STAGE_KEY`, usa el nombre del organizador (`league.stages.firstRound`, `secondRound`, `challengerCup`, en los
7 idiomas). «Semi-finals» es el nombre que se espera del proveedor para la Copa Challenger: confirmar cuando se juegue.

### Avisos de fútbol lentos frente a SofaScore (medición del dueño, 9-dic-2026: Arsenal 2-4 Real Madrid)

El dueño cronometró el partido contra SofaScore y se cruzó con la bitácora del servidor
(`scripts/diagnostico-avisos.sh 1635610`). Lo que salió:

- **El proveedor** va entre 10 y 30 s detrás de SofaScore. El servidor ya leía cada 6 a 10 s (6 a 11 lecturas
  por minuto), así que leer más seguido casi no acerca nada en los partidos grandes.
- **La tarjeta de la pantalla de bloqueo** llega 2 a 6 s después de que el servidor detecta la jugada (va directa
  al teléfono, por su token).
- **El aviso** sale del servidor en el mismo segundo, pero llega entre 30 y 100 s después. Va por las listas de
  difusión de Firebase (temas con condición), que reparten por tandas. La bitácora no tiene ni un envío rechazado.
- **El «Final»** salió 4 minutos después de que la fila ya lo tenía (21:57 → 22:01 UTC): el partido salió de la
  lista «en vivo» del proveedor mientras por id seguía «en juego», y esa situación solo se revisaba cada 5 minutos.
- El gol sin goleador y con un minuto de más (20' en vez de 19') es porque el marcador llega antes que su jugada
  (18 y 80 s antes en este partido) y el aviso no espera.
- El reloj iba unos 30 s adelantado: el proveedor dice «minuto 1» en cuanto arranca el partido y el ancla resta el
  minuto entero.

Plan aprobado por el dueño (9-dic-2026), en este orden:

1. Medir (hecho, lo de arriba).
2. Avisos directos al teléfono (por token), con la lista de quién sigue a cada equipo guardada en el servidor en
   paquetes; los temas siguen para las versiones que no se hayan actualizado. Primero solo el teléfono del dueño.
3. Completar el aviso de gol (goleador y minuto) cuando llegue la jugada, sin sonar otra vez.
4. Corregir el reloj y limpiar los avisos dobles de la Beta (sin confirmar su causa: Google no dejó leer los temas
   del teléfono con la cuenta del dueño).
5. Subir el plan del proveedor y leer más seguido en todos los partidos (sirve sobre todo a las ligas pequeñas).

Hecho y desplegado por el dueño (9-dic-2026): **el «Final» que se quedaba 5 minutos**. `goneRecheckDue`
(`functions/src/football/pace.ts`): un partido que sale de la lista «en vivo» se vuelve a pedir cada 15 s durante
4 minutos (y mantiene el ritmo de lectura aunque sea el último en juego), luego una vez por minuto hasta los 15
minutos y después cada 5, como antes. Prueba: `scripts/fb-tests/gone-recheck.check.js`. Sin ver aún en un partido real.

#### Paso 2: avisos directos al teléfono (servidor publicado el 10-dic-2026 con el carril cerrado; falta la app y verlo en teléfono)

Estado de la puesta en marcha: (1) servidor publicado por el dueño con `scripts/avisos-directos.sh subir`, y `pushSync`
responde; (2) actualización mandada a la Beta de iPhone el 10-dic-2026; (3) el iPhone del dueño está en el carril desde el 10-dic-2026 («EN EL CARRIL», 128 avisos declarados)
(`scripts/avisos-directos.sh yo CORREO`); (4) falta compararlo contra SofaScore en un partido en vivo.

Sirve para todos los deportes, porque todos mandan por la misma puerta (`sendFcm`, `functions/src/football/notify.ts`)
y describen a quién le toca cada aviso con temas y condiciones de FCM. Eso no cambia: lo que cambia es quién reparte.

- **App** (`src/services/pushDirect.ts`, `fcmTopics.ts`): cada vez que cambia su lista de temas, y una vez al abrir,
  el teléfono se la declara al servidor (`pushSync`). El servidor responde si ese teléfono va en el «carril directo».
  En el carril, «suscribirse» a un tema es solo apuntarlo en el registro local y declararlo; al entrar se dejan los
  temas reales de FCM (para no recibir dos veces) y al salir se recuperan. Los temas del proveedor anterior
  (`team_…`) se siguen dejando de verdad.
- **Servidor** (`functions/src/push-direct.ts`): guarda la lista de cada teléfono (`push_devices`) y, por cada
  equipo, jugador o partido, los teléfonos que lo tienen, en paquetes (`push_groups/{grupo}/p/{00…ff}`). Cada aviso
  lee los paquetes de los grupos que nombra su condición (un gol: los dos equipos y el silencio del partido), evalúa
  la condición teléfono por teléfono y manda por token, con el mismo texto e identificador que la copia por tema.
  La copia por tema sigue saliendo para quien no esté en el carril (versiones sin actualizar).
- **Modo Estadio**: el servidor saca a un teléfono de un partido suscribiendo su token al tema de silencio;
  `subscribeTokens` / `unsubscribeTokens` lo hacen en FCM y en la lista declarada a la vez.
- **Teléfonos que ya no existen**: cuando FCM dice que un token ya no está registrado, se borra con todos sus temas.
- **Quién entra**: `push_meta/config.directAll` (todos) o `direct: true` en el teléfono. Lo maneja el dueño con
  `scripts/avisos-directos.sh` (`subir`, `yo CORREO` o `yo CLAVE`, `estado`, `todos`, `apagar`). Recién subido, el carril está
  cerrado y nada cambia para nadie.
- Pruebas: `scripts/fb-tests/push-direct.check.js` (servidor) y `push-direct-app.check.js` (app). Las pruebas de
  reglas de avisos (1,439 avisos de 19 partidos grabados) y de Modo Estadio siguen pasando.
- Pendiente antes de tener miles de teléfonos por equipo: exentar de índices el campo `d` de los paquetes
  (`firestore.indexes.json`), y que el servidor limpie los temas del proveedor anterior de cada teléfono (paso 4).

### Decisiones que faltan del dueño

- Reloj de la tarjeta de fútbol: con segundos o solo «67'».
- Ficha blanca detrás de los escudos en la tarjeta.
- Los textos nuevos anotados en `MULTIDEPORTE_PENDIENTES.md`.
- Anuncios: se deciden al final.

### Por construir

- Modo Estadio de Motor (renglón en la lista, opciones en la campana del Gran Premio y ficha en su tarjeta). No es
  solo un renglón: falta la parte del servidor. Los avisos de Motor salen con condiciones de temas que ya usan los
  cinco temas que permite FCM, así que no cabe un tema de silencio más. La idea: el servidor suscribe el teléfono a
  `f1_off_{sesión}` de las sesiones del Gran Premio y entrega tarde por token, evaluando la condición de cada aviso
  contra los temas guardados de ese teléfono; los recordatorios no se retrasan. La temporada 2026 terminó el 6 de
  diciembre: se construye antes del primer Gran Premio de 2027 (marzo).
- Beta para otras personas: TestFlight está preparado (ver «TestFlight: la Beta para otras personas»); falta la
  primera compilación, invitar probadores y la guía de qué probar. Android sigue pendiente.
- Complemento de WordPress.

## Cuidados

- No correr `scripts/ota.sh` (producción) desde esta rama. Para la Beta se usa solo `scripts/ota-beta.sh`.
- La cuenta de fútbol del proveedor es la de producción (7,500 consultas al día). La Beta lee lo que el servidor ya
  guarda; nada de esta fase descarga datos del proveedor.
- No se despliega nada al servidor (`functions/`, reglas de Firestore) sin permiso del dueño.
- Las carpetas `ios/` y `android/` se generan al compilar y no se guardan en el repositorio.
