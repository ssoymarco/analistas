# Multideporte (NBA primero) — decisiones y pendientes

> Para agregar un deporte nuevo (NFL, béisbol) sin empezar de cero, leer primero `docs/MULTIDEPORTE_GUIA.md`.

Última actualización: 2 dic 2026. Prototipo navegable con datos reales:
https://claude.ai/artifact/VxL3pzyfZnXYTCb9bqQ2Pu. Código en `docs/prototipos/multideporte/`.

## Decisiones del dueño (no re-litigar)

- Proveedor: API-Sports. Básquetbol y F1 en plan Pro (7,500 llamadas/día) desde el 1-dic-2026; fútbol americano
  desde el 2-dic-2026 (vence el 2-ene-2027). Béisbol sigue en Free. Orden: NBA → F1 → NFL → béisbol.
- Básquetbol cubre solo **NBA** (más NBA Cup) y **LNBP**. No se agregan más ligas.
- Cambio de deporte: menú desplegable en el título de Partidos (lista vertical). Primera opción
  **Favoritos** (equipos de todos los deportes). La pestaña inferior "Favoritos" pasa a llamarse **Siguiendo**.
- En NBA y NFL el **visitante va primero**; fútbol conserva local primero.
- Momios: nunca se nombra a una casa de apuestas. Se muestran como lectura del mercado
  (probabilidad, ventaja esperada, puntos esperados, movimiento).
- Dorsal y edad de jugadores de básquetbol **no se muestran**: el proveedor los trae desactualizados.
- Encuestas (Predicciones) en la previa, igual que fútbol, mostrando solo porcentajes, sin número de votos.
- **Modo Estadio** conserva el nombre en todos los deportes.
- Perfiles de equipo, jugador y liga con la misma estructura que fútbol.
- **Orden de Favoritos**: solo tus equipos de todos los deportes (en vivo → por jugar → terminados), luego
  lo que viene de tus equipos y al final una fila por deporte ("Más partidos de hoy"). No se muestran
  ligas seguidas ni las ligas importantes: eso vive en la pantalla de cada deporte.
- Si ninguno de tus equipos juega ese día: "Lo que sigue" y "Lo último" de cada uno.
- **Pantalla inicial**: Favoritos si sigues equipos de dos o más deportes; si sigues un solo deporte,
  ese deporte. Después recuerda la última elegida.
  **Aclarado por el dueño el 5-dic-2026:** solo fútbol → Fútbol; solo F1 → Motor; deportes mezclados → Favoritos.
  En la app: se recuerda solo lo que la persona elige en el menú; lo que la app elige sola no se recuerda, así que
  quien sigue solo fútbol y luego agrega la NBA pasa a abrir en Favoritos.
- **Sin «Sigues a Pérez» en Favoritos** (dueño, 5-dic-2026): la tarjeta de un Gran Premio ya no dice «Sigues a …» ni
  «Sigues la Fórmula 1»; solo «Sigues este Gran Premio» cuando entró por su campana (como «Sigues este partido» en
  los otros deportes). En el prototipo también quedó así (5-dic-2026).
- **Tarjetas sin estadio** (dueño, 5-dic-2026): se quedan como están; solo el Gran Premio muestra su circuito.
- **Buscar sin teclado al abrir** (dueño, 5-dic-2026): al abrir la búsqueda no sube el teclado; primero se ven
  las recientes, lo que sigues y las sugerencias. El teclado sube al tocar la caja. En el prototipo también quedó así
  (5-dic-2026): búsqueda global, de fútbol y de béisbol.
- **Seguir** está disponible en la previa, en vivo y en partidos terminados. La campana del partido sirve para
  **seguir solo ese partido** (sin seguir al equipo): avisa inicio, final y cierre apretado, y el partido
  aparece en Favoritos hasta que termina.
- **Búsqueda**: dentro de un deporte busca solo en ese deporte; desde Favoritos busca en todos, agrupada por
  Equipos, Jugadores y Ligas, con tope por grupo y filtros por deporte. Lo que sigues sale primero.
- Sondeo del marcador de NBA cada **15 s**; reloj sin segundos (el proveedor solo da el minuto del cuarto).
  **Cambiado por el dueño el 5-dic-2026:** usar la cuenta hasta el límite; el sondeo lee hasta cada **5 s** según el
  saldo del día (NBA y NFL; F1 cada 10–15 s). Ver `docs/NBA_SERVIDOR.md`, sección 4.
- **Destello en el marcador** (+2, +3, +5 con el color del equipo) al actualizarse, en todos los deportes. El 3-dic-2026
  se dibujó por primera vez, en fútbol; en los demás deportes falta: entra cuando se arme su vivo en el prototipo.
  El dueño lo pidió **más discreto** (3-dic-2026): sin el globo «GOL», solo el número que salta poco y la pastilla con
  el color del equipo, igual en la tarjeta y en el marcador grande.
- **Sin «El partido en una línea»** (3-dic-2026): se quita la frase automática del Resumen en todos los deportes
  (también su versión en vivo). En Motor también se quitó el resumen automático «La carrera» (decisión del 3-dic-2026).
- **Notificaciones: tabla de reglas aprobada** (3-dic-2026), en `docs/NOTIFICACIONES_REGLAS.md`; es la definición de
  «correcto» y de ahí salen las pruebas. Lo decidido: goleada del rival por 3 goles o más y sin «🤭»; silenciar un
  partido apaga también al jugador seguido; la campana de un partido suelto sí manda avisos; dos goles seguidos, un
  solo aviso; objetivo de tiempo 45 s en ligas principales y 90 s en las demás, y bajar todo lo posible; un solo aviso
  de resultado del rival por partido (el más fuerte); **selección mayor y juveniles son equipos distintos** (seguir a
  México ya no trae México Sub-17; cambia la regla del 25-nov-2026); en Motor el recordatorio y la salida también le
  llegan a quien sigue a un piloto o escudería; los números de básquetbol, NFL y béisbol quedan como se propusieron.
- **Nunca se nombra al proveedor de datos en pantalla** (3-dic-2026): «ni ahí ni nunca». Cuando falta un dato se dice
  «no está disponible» o no se dice nada.
- **Alineación probable** (3-dic-2026): mientras no hay alineación confirmada, fútbol muestra la última que usó cada
  equipo con la etiqueta «Sin confirmar» y la fecha de ese partido; si tampoco la hay, «Alineación por confirmar».
- **Seguir y Modo Rival no conviven** (3-dic-2026), igual que hoy en la app: activar uno apaga el otro.
- **Modo Rival en todos los deportes** (3-dic-2026): equipos de fútbol, básquetbol, NFL y béisbol; en Motor, pilotos y
  escuderías; no para jugadores de deportes de equipo. Una sola pieza común (`rvBtn`, hoja `rv:` y `S.rv` en `app.js`):
  botón en el perfil, hoja que lo explica al activarlo, «Tus rivales» en Siguiendo y su interruptor en los avisos de
  cada deporte. Un deporte nuevo solo agrega su lista de avisos en `RVA`.
- **Ícono de la app:** los 13 que ya tiene la app, «Original» por defecto (3-dic-2026).
- **Íconos de deporte propios, no emoji** (3-dic-2026): donde se nombra un deporte (encabezado, menú, filas, filtros,
  avisos, bienvenida) va su ícono dibujado (`SPI` en `app.js`), igual que los íconos de Siguiendo, Noticias y Perfil.
  Un deporte nuevo trae su ícono con el mismo trazo. Los emojis quedan para eventos e ilustraciones de pantallas vacías.
- **Hazte Titular y Noticias** (3-dic-2026): beneficios = sin anuncios, app más rápida e ícono; niveles «Aficionado» y
  «Titular»; Noticias generales sin filtros por deporte y carrusel «Resultados destacados» sin frase.
- **Rediseño v2** (2-dic-2026; detalle en `docs/REDISENO_V2.md`): modo oscuro «Gris iOS» y claro «Neutro»; letra Geist
  con cifras condensadas; iPhone con barra de vidrio **que se contrae al bajar** («Solo la actual»; el 3-dic-2026 reemplazó a «fija») y la búsqueda en la barra; Android con Material 3 y la
  búsqueda arriba; el menú «Cambiar de deporte» y las hojas, de vidrio en iPhone y Material 3 en Android.
- **Fútbol: sin pestaña «Noticias» en el partido; en su lugar, «Historial»** (2-dic-2026).
- **El campo de cada deporte cambia con el tema claro u oscuro**, como la cancha de fútbol de la app; y **tabla en vivo**
  en los partidos en juego (3 puntos al que va ganando, 1 a cada uno si empatan), con su aviso (2-dic-2026).
- **Barra inferior: Partidos · Siguiendo · Noticias · Perfil** (2-dic-2026). Por ahora no hay Wallpapers; su lugar lo
  ocupa Noticias.
- **Temporadas anteriores en el perfil de liga, en todos los deportes** (pedido del dueño, 3-dic-2026): poder elegir
  otra temporada y ver su tabla, equipos, postemporada y números. Primero en el prototipo. Datos, costo y qué hacer
  con el archivo del proveedor anterior: `docs/REDISENO_V2.md`, «Temporadas anteriores».
  - **Hecho en fútbol (3-dic-2026, por revisar con el dueño):** Liga MX (cada Apertura y Clausura desde 2016), Premier
    y LaLiga (desde 2010/11), Champions (desde 2011/12), Libertadores (desde 2019) y Copa del Rey (desde 2018/19).
  - **Hecho en la NBA (3-dic-2026, por revisar con el dueño):** 18 temporadas (2008/09 a 2025/26) con Clasificación,
    Playoffs, Partidos y Equipos. Sin Líderes: el proveedor no los da por temporada.
  - **Hecho en la NFL (3-dic-2026, por revisar con el dueño):** 16 temporadas (2010 a 2025) con Clasificación,
    Playoffs, Partidos y Equipos. Sin Líderes.
  - **Hecho en Fórmula 1 (3-dic-2026, por revisar con el dueño):** 14 temporadas (2012 a 2025) en «Campeonato», con
    Tabla (pilotos y constructores), Carreras (con la clasificación de cada Gran Premio) y Escuderías. Los equipos
    llevan el nombre y el color de cada época.
  - **Hecho en MLB (3-dic-2026, por revisar con el dueño):** 10 temporadas completas (2015 a 2018 y 2020 a 2025) con
    las mismas pestañas que la temporada en curso: Clasificación, Postemporada, Números y Equipos. Los lugares de los
    clasificados son los oficiales (salen del cuadro). Cleveland aparece como «Indians» hasta 2021.
  - **Hecho en la LMB (3-dic-2026, por revisar con el dueño):** 5 temporadas (2021 a 2025), las del formato de hoy
    (seis clasificados por zona, Primer Playoff, Series de Zona con el mejor perdedor, Series de Campeonato y Serie
    del Rey), con Clasificación, Postemporada, Números y Equipos. Generales de Durango y Mariachis de Guadalajara
    aparecen con su nombre de entonces.
  - **Falta:** LMB de 2019 hacia atrás (el formato cambia casi cada año, ver abajo) y la LNBP cuando tenga perfil
    de liga.
  - **Béisbol, lo que ya se sabe (3-dic-2026; datos bajados con `bbh_fetch.py`, 68 consultas, en `bbh_api.tar.gz`):**
    - El proveedor no etiqueta la fase: pretemporada, temporada regular y parte de los playoffs llegan igual. En
      MLB la regular se separa con el día inaugural de cada año (tabla propia), un cupo de 162 juegos por equipo
      (60 en 2020; 163 con juego de desempate en 2013 y 2018) y las series inaugurales en el extranjero (2012, 2014,
      2019, 2024 y 2025). La ronda de comodines de 2020 llega sin etiqueta. Las dos «Final» son comodines y Serie
      Mundial; el Juego de Estrellas también llega como «Final».
    - **MLB completa y comprobada:** 2015, 2016, 2017, 2018, 2020, 2021, 2022, 2023, 2024 y 2025 (cada equipo con
      sus 162 juegos; 2024 y 2025 coinciden con la tabla del proveedor, que solo existe para esos dos años).
    - **MLB incompleta en el proveedor:** a 2010, 2011, 2012, 2013, 2014 y 2019 les faltan entre 11 y 23 juegos
      (de 2,430), repartidos en casi todos los equipos: la tabla calculada queda uno o dos juegos corta (Houston
      2019 sale 106-54 en vez de 107-55). `bbh_prep.py` las arma y el índice las marca; **hoy la pantalla no las
      ofrece**. **Por decidir con el dueño:** mostrarlas con un aviso o dejarlas fuera.
    - **Corrección a mano en MLB:** al proveedor le faltan el juego 6 de la Serie Mundial 2020 (Dodgers 3, Rays 1) y
      el 7 de la de 2025 (Dodgers 5, Blue Jays 4, en 11 entradas). Se agregaron a mano; sin ellos la serie no cierra.
    - **LMB 2021 a 2025, comprobada:** no trae pretemporada; la temporada regular termina el último día en que
      juega casi toda la liga. El campeón coincide con una lista propia, el cuadro cierra con 6, 4, 2 y 1 series a
      cuatro victorias, los seis clasificados de cada zona son los seis mejores porcentajes de la tabla calculada y
      la tabla de 2023 coincide equipo por equipo con la del proveedor. Los empates entre clasificados los decide
      el cuadro (1.º contra 6.º, 2.º contra 5.º, 3.º contra 4.º); no sirve «quién abrió en casa» (Tabasco, 2.º del
      Sur en 2021, abrió de visitante).
    - **LMB de 2019 hacia atrás (pendiente):** el proveedor no tiene tabla antes de 2019. La primera ronda de
      playoffs de 2021 en adelante llega sin etiqueta, 2018 trae dos torneos en una temporada, 2020 no existe, hay
      equipos que ya no están (Minatitlán, Reynosa, Carmen, Guadalajara) y la zona de cada equipo por año hay que
      deducirla. Es reconstruible, pero con menos con qué comprobar que en los demás deportes.
  - **Por decidir con el dueño:** (1) líderes de las temporadas anteriores de la NBA (hay que sumarlos partido por
    partido: unas 1,300 consultas por temporada) y de la NFL (el proveedor los tiene desde 2022: 32 consultas por
    temporada); (2) las correcciones a mano de partidos que el proveedor no tiene o tiene mal (9 de la NBA 2018/19,
    16 de la NFL, 2 de MLB): en la app harán falta como una lista corta que se mantiene a mano; (3) en Fórmula 1, si las
    temporadas anteriores deben llevar también «Por carrera» y «Evolución» (hay que calcular los puntos de cada
    carrera con las reglas de cada año).
  - **Decidido por el dueño (3-dic-2026): en la Liga MX los líderes van por torneo** («Apertura y Clausura tienen
    goleadores individuales»). El proveedor los da de la temporada entera; se suman con los goles de cada partido
    (hecho en el prototipo para los 20 torneos desde 2016; detalle en `REDISENO_V2.md`).
- **Béisbol se lanza ya, con la Liga Mexicana del Pacífico (LMP) como liga completa** además de MLB y LMB (5-dic-2026):
  está en temporada. Quien descargue hoy elige de una vez sus equipos de México y de EUA en la bienvenida. Detalle en
  «Béisbol: Liga Mexicana del Pacífico como liga completa».
- **Pestaña Alineaciones de fútbol: diseño aprobado** (5-dic-2026, «Apruebo el diseño de Alineaciones»): el del
  prototipo, con los textos grandes, la cancha a todo el ancho y las fotos en círculo. La app v2 lo copia tal cual.
- **El trato de las fotos de Alineaciones va en todos los perfiles y listas de jugadores, y en los demás deportes**
  (5-dic-2026: «lleva ese mismo trato a los perfiles y listas de jugadores; también llévalo a los demás deportes, si
  es posible. Que se vean mejores las canchas y más grandes las alineaciones o listas»). Hecho en el prototipo;
  detalle en «La misma cara del jugador en todos los deportes». **Diseño aprobado por el dueño el 5-dic-2026**
  («Apruebo el diseño»), con béisbol y Siguiendo incluidos: la app v2 lo copia tal cual.
- **En NFL, el jugador sin foto va con silueta, no con iniciales** (5-dic-2026, «deja siluetas en NFL»). No reabrir.
- **En la búsqueda de béisbol el récord del equipo se ve siempre** (5-dic-2026): si la segunda línea no cabe, se
  acorta la división o la ciudad, nunca el récord.
- **Las fotos de los jugadores las entrega el proveedor, tal como llegan** (5-dic-2026): no se recortan ni se guardan
  en nuestro servidor. En Alineaciones van en círculo sobre un fondo suave. Detalle en «Fútbol: pestaña Alineaciones
  rediseñada».

## Lo que el proveedor da y no da (básquetbol, verificado)

- Da: marcador por cuarto, estado en vivo (`Q1`…`Q4`, `timer` = minuto del cuarto), estadísticas por
  equipo y por jugador de cada partido, titulares, tabla, plantilla con posición, historial entre
  equipos, momios de varios mercados.
- En vivo (medido el 1-dic-2026 con tres partidos de otras ligas, consultando cada 20 s; falta confirmarlo con NBA):
  - Estados: `Q1`…`Q4`, `BT` (descanso entre cuartos), `HT` (medio tiempo); `timer` solo trae el minuto del cuarto.
  - El marcador cambia casi en tiempo real; puede corregirse hacia abajo.
  - Las estadísticas por equipo y jugador sí se actualizan durante el partido, pero por bloques cada
    varios minutos y con retraso respecto al marcador. Los titulares vienen marcados desde el inicio.
- No da: jugada por jugada, cambios, lesiones, ubicación de tiros, fotos, estatura, entrenador,
  árbitro, asistencia, canal de TV.
- Cuidado con:
  - `field_goals` trae solo tiros de dos en 2026-27; se valida con `puntos = 2·TC2 + 3·T3 + TL`.
  - Titulares sin marcar en ~20% de los partidos (se usan los cinco con más minutos).
  - Posición ausente en un tercio de los jugadores.
  - Etapas de playoffs mal etiquetadas (la primera ronda viene sin etiqueta): la etapa y el
    número de juego se calculan con fechas y series.
  - La NBA Cup (eliminatorias) es otra liga en el proveedor (id 422).
  - Límite por minuto: ~300 llamadas. Las estadísticas se pueden pedir de 20 partidos por llamada (`ids=`).

## Pendientes

### Requieren versión nueva de la app (van juntos)
- [ ] **Live Activity para NBA**: el widget tiene fijas las fases de fútbol (1T/MT/2T…); agregar
      cuartos, descansos y tiempo extra. Máximo una actualización por minuto.
- [ ] **Live Activity automática para equipos seguidos** (push-to-start, iOS 17.2+; era la Fase 5
      de `docs/live-activities-plan.md`). En Android, el aviso fijo arranca solo.

### Backend
- [ ] Colecciones `bk_*` en Firestore con el mismo patrón que `fb_*` (poller en vivo, sync diario, bajo demanda).
- [ ] Poller de NBA cada **15 s** mientras haya partidos en vivo (una llamada trae toda la jornada; ~1,600
      llamadas por noche) y estadísticas cada 60 s (`ids=`, dos llamadas). Cabe en el plan Pro (7,500/día).
      Cloud Scheduler dispara cada minuto y la función repite la consulta 4 veces.
- [ ] Guardar cada lectura del marcador (base del **impulso** y de la gráfica minuto a minuto).
- [ ] Guardar los momios varias veces al día (base del **movimiento del mercado**).
- [ ] Avisos: inicio, final, **cierre apretado** (diferencia de 5 o menos en el último cuarto),
      jugador seguido. Modo Estadio aplica igual.

### «Su camino en la tabla» en la previa (pedido del dueño, 5-dic-2026; **diseñado en el prototipo**, por confirmar)
Pedido: en la previa de un partido (fútbol, NFL y NBA), la gráfica «Su camino en la tabla» del perfil de equipo con
**los dos equipos**: dos líneas, una del color de cada uno; al tocar una jornada o semana se ve el lugar de los dos.

Cómo quedó en el prototipo (5-dic-2026), para copiarlo 1:1 a la app:
- **Una sola pieza común**: `camino()` y `caminoBody()` en `docs/prototipos/f1/app.js` (estilos junto a los de la
  gráfica del perfil, en `fbp.css`, clases `cams` y `fqev cam`). Cada deporte calcula los lugares y le pasa:
  rondas, lugares de cada equipo por ronda, cuántos equipos hay en la tabla, en qué lugares va una línea con
  etiqueta, y siglas, nombre, logo y color de cada equipo.
- **Dónde va:** en la pestaña Previa, justo después de «Cómo llegan».
- **Qué se ve:** título, los dos equipos con su color (visitante a la izquierda en NFL y NBA; local a la izquierda
  en fútbol, como el resto de la pantalla), la gráfica con un punto por ronda y, arriba de la ronda elegida,
  «Jornada 14 · ATH 8.º · RMA 3.º». Abre en la última ronda. Tocar otra ronda redibuja solo la gráfica (la pantalla
  no se mueve). Los colores son los del partido (si se parecen, el segundo equipo usa su alterno).
- **Fútbol** (`FBP.duo` en `fbp.js`): jornada por jornada, con el mismo cálculo del perfil (`evo`). Solo si la liga no
  es copa y la temporada está completa desde la jornada 1. **También sale en la liguilla y en las eliminatorias de
  una liga** (decisión del dueño, 5-dic-2026), con el camino completo de la fase regular de ese torneo. En copas no
  se dibuja. Líneas en el 1.º, la mitad y el último lugar.
- **NFL** (`tablePath` en `nfl.js`): semana por semana (solo semanas completas anteriores al partido), con el **lugar
  en su conferencia** del 1.º al 16.º, en el orden de la pestaña Tabla (los cuatro líderes de división primero).
  Línea en el 7.º (corte de postemporada). Se eligió la conferencia y no la división porque del 1.º al 4.º la
  gráfica casi no se mueve. Los empates de semanas pasadas se deshacen con marca en la división, en la conferencia
  y diferencia de puntos (aproximación: el proveedor solo da la tabla de hoy); la última semana usa el orden de
  la tabla del proveedor, así coincide con «Cómo llegan» y con la Tabla.
- **NBA** (`tablePath` en `docs/prototipos/multideporte/app.js`): por semana (lunes a domingo; la última es la semana en
  curso), con el lugar en su conferencia del 1.º al 15.º. Líneas en el 6.º (playoffs directo) y el 10.º (Play-In).
  Pesa poco: se calcula con los resultados que la pantalla ya tiene.
- **Pie:** en NFL y NBA, una línea que dice qué lugar es («Lugar en su conferencia al cierre de cada semana…»).
  En fútbol no lleva.
- **F1:** no aplica (no son dos equipos).
- En el prototipo, fútbol solo lo muestra en LaLiga y Premier League porque son las ligas con la temporada completa
  cargada; en la app sale de los mismos datos que la gráfica del perfil (`evolution()` en
  `src/screens/team/logic.ts`), sin gastar consultas.

### Cuadro de eliminatorias dentro del partido (pedido del dueño, 5-dic-2026; **diseñado en el prototipo**)
Pedido: en la pestaña Tabla de un partido de eliminatoria (Liguilla, Champions, copas, playoffs de NBA, NBA Cup y
NFL), el cuadro se ve **igual que la pestaña «Liguilla» / «Cuadro» del perfil de la liga**, con la llave del partido
resaltada. Ya está en el prototipo; para copiarlo 1:1:

- **Pieza común `cuadro(o)`** (`docs/prototipos/f1/app.js`; estilos `.fqbr` en `fbp.css`). Mismo marcado que el cuadro
  del perfil de liga (la app ya lo tiene en `src/screens/league/Bracket.tsx`, `CuadroPane`: se reusa). Lo nuevo:
  - **Llave resaltada**: borde de 2 px del color de marca (`.tie.cur`) y, dentro, el renglón del partido abierto en
    negritas (`.legs .on`); ese renglón no se toca (ya estás ahí).
  - **Orden**: la llave del partido va primera en su columna y sus rondas anteriores quedan a su altura (el camino del
    partido arriba). Sin partido abierto (perfil de liga) el orden no cambia.
  - **Al entrar**, el cuadro se desliza solo hasta la columna de esa llave y, si quedó abajo de lo visible (una final
    junto a ocho octavos), la pantalla baja hasta ella. Al repintar se queda donde lo dejó el usuario (`cuadroInit`).
  - **La final ya se anuncia** (pedido del dueño, 5-dic-2026): si la última ronda con partidos tiene dos llaves, la
    columna siguiente dice «Toluca o Cruz Azul» y «Monterrey o Guadalajara» (o el que ya avanzó) en vez de «Por
    definir». Con más de dos llaves sigue «Por definir»: el cruce depende de la tabla o del sorteo. Pendiente: cuando
    el torneo tenga cuadro fijo y el dato del cruce (Mundial), hacer lo mismo en todas las rondas; y poner la fecha
    de la final cuando el partido ya exista en el calendario (hoy el prototipo no la tiene cargada).
  - Equipo «Por definir» dentro de una llave y series con los juegos a dos columnas (`.legs.g2`).
- **Fútbol** (`paneKO` en `fb.js`, `FBP.bracket(k, partido)`): aplica si la ronda del partido es una de `KO` (ahora
  también «Ronda de 128», «Ronda de 64» y «Dieciseisavos de final», además de octavos a final; por eso las copas que
  van en esas rondas ya tienen pestaña «Cuadro» en su perfil). Si la liga también tiene tabla, arriba va un selector
  `Liguilla | Clasificación` (Liga MX), `Cuadro | Clasificación` (MLS, Argentina) o `Cuadro | Grupos` (copas con
  grupos); abre en el cuadro. En una ronda previa de copa sin tabla se ve el cuadro sin resaltar. MLS: los octavos son
  al mejor de tres, así que ahí el número son los partidos ganados y los renglones dicen «Juego 1, 2, 3».
  La Champions de esta temporada está en fase de liga (sus partidos muestran la tabla); el cuadro sale igual en cuanto
  haya octavos.
- **NBA** (`koOf`, `paneCuadro` en `docs/prototipos/multideporte/app.js`):
  - *Playoffs*: columnas Primera ronda / Semifinales de conferencia / Finales de conferencia / Finales. El número son
    los **juegos ganados de la serie**; debajo, cada juego con quién lo ganó («J3 · CLE 126–104»), a dos columnas; se
    abre el juego si tiene detalle. Campeón arriba. Los partidos de playoffs ganan la pestaña **Tabla** (en el
    prototipo son los que se abren desde Historial; los datos salen de la temporada anterior, `BKH.po`).
  - *NBA Cup* (cuartos, semifinales y final, a partido único): el número es el marcador; renglón «Único · 4 dic ·
    18:00». El selector de la pestaña queda `Cuadro | Oeste | Este | Divisiones` y abre en Cuadro.
- **NFL** (`poBracket`, `postList` en `nfl.js`): Ronda de comodines / Ronda divisional / Campeonatos de conferencia /
  Super Bowl, a partido único: el número es el marcador, el de abajo juega en casa y el renglón dice la conferencia y
  la fecha. El selector queda `Cuadro | AFC | NFC | Divisiones`. **La temporada 2026 todavía no tiene partidos de
  postemporada**, así que en el prototipo no hay dónde tocarlo; se probó con los playoffs de la temporada 2025.
- **Perfil de liga de NBA y NFL, pestaña «Playoffs»** (temporadas anteriores; decisión del dueño, 5-dic-2026): usa
  este mismo cuadro en vez de las listas por ronda (`poCuadro` en NBA, `poBracket` en NFL). Se conserva arriba la
  tarjeta del campeón de cada deporte; en NBA sigue abajo el bloque de Play-In y en NFL el pie con los equipos que
  descansaron en la ronda de comodines.

### Zonas de las tablas de fútbol (corrección pedida por el dueño, 5-dic-2026)
El dueño vio mal señalada la tabla de la Premier: el descenso salía como «Champions League» porque «Championship»
se leía como «Champions». Se revisaron todas las ligas con las descripciones reales del proveedor y se corrigió en
la app (`src/screens/match/tabla/zones.ts`). Reglas:
- Cada lugar se pinta con lo que dice el proveedor; el nombre del torneo continental va tal cual (Champions
  League, Europa League, Conference League, Libertadores, Sudamericana, AFC, CAF, Concacaf).
- **Segundas divisiones** (Championship, Segunda, 2. Bundesliga…): verde «Ascenso» para el ascenso directo y azul
  «Liguilla de ascenso» para los lugares que la juegan. En la Championship 2026/27 ascienden directo 1.º y 2.º; del
  3.º al 8.º juegan la liguilla por el tercer lugar (3.º y 4.º entran directo a semifinales).
- **Descenso** en rojo; el **repechaje por no descender** en rojo claro (2. Bundesliga, Eredivisie, Portugal,
  Dinamarca…).
- Ligas que se parten en grupos a mitad de temporada (Escocia, Grecia, Bélgica): sin color de zona.
- Champions/Europa/Conference (fase de liga), MLS y Liga MX: verde «Fase final» y azul «Repechaje».
- Lo que el proveedor no marca no se inventa: el lugar de Conference League de la Premier depende de quién gane las
  copas y el proveedor no lo señala.
- **Ya está en el prototipo** (5-dic-2026): `zoneInfo` y `zoneCtx` en `fb.js` leen cada renglón con las mismas reglas
  que `zones.ts`. El prototipo no tiene segundas divisiones cargadas; esas reglas se probaron con las descripciones
  de la Championship y la 2. Bundesliga.

### Live Activities de cada deporte (pedido del dueño, 5-dic-2026; **diseño aprobado por el dueño el 5-dic-2026**)
Pedido: «Diseña las Live Activities de cada deporte (fútbol, NBA, NFL, béisbol y Motor): pantalla bloqueada y
Dynamic Island compacta y expandida, con el marcador, el reloj o la vuelta, el último evento y algún dato
importante». Están en el prototipo como maqueta (`la.js`, `la.css`): arriba de la página, «Live Activities ·
pantalla de bloqueo e isla». Cinco momentos por deporte (antes, en vivo, una jugada, descanso, final) y tres formas
de isla (compacta, expandida, mínima).

- **Una sola anatomía** para fútbol, NBA, NFL y béisbol, que parte de la Live Activity de fútbol que ya tiene la app
  (contrato v2, `targets/live-activity/index.swift`): liga y estado arriba; los dos escudos con nombre, su lugar o
  récord y el marcador grande; lo último que pasó; y una franja con el dato del deporte. Fondo oscuro con el color
  de los dos equipos en las esquinas. Motor cambia el marcador por la vuelta y el podio.
- **Al anotar**: el número de quien anota se enciende con el color de su equipo y el renglón del último evento se
  tiñe igual. Sin globo «GOL» (decisión del dueño del 3-dic).
- **Dato por deporte** (solo lo que el proveedor entrega en vivo):
  - Fútbol: goleadores y expulsados por lado (roja marcada en el escudo); posesión con barra, tiros a puerta,
    córners y amarillas. Es lo que ya manda el contrato v2.
  - NBA: máximo anotador de cada equipo; último evento = racha o cambio de ventaja (se calcula del marcador, no hay
    jugada a jugada); triples, rebotes y pérdidas. En el descanso, el marcador por cuarto.
  - NFL: pase del mariscal de cada equipo; último evento = la última anotación; yardas, primeros y diez y pérdidas.
    No hay oportunidad ni yarda (el proveedor no las da).
  - Béisbol: pizarra por entradas con C-H-E y la entrada en curso en verde; último evento = las carreras de la
    entrada. No hay bases, outs ni cuenta.
  - Motor: «Vuelta 34/58» con barra de avance, podio (siglas, color del equipo, diferencia), renglón del piloto que
    sigues (posición, lugares ganados, diferencia) y lo último (parada, nuevo líder, bandera roja, vuelta rápida).
    Si no sigues a nadie, la isla muestra al líder. **Depende de la medición de la carrera del 6-dic**: cada cuánto
    cambian posiciones y diferencias decide qué tan vivo puede ir.
- **Sin reloj en NBA y NFL (decisión del dueño, 5-dic-2026):** la Live Activity muestra solo el cuarto («3.er cuarto»),
  sin minuto ni segundos. El reloj de la NFL llega a saltos (lo normal cada 2 minutos, hasta 16 sin cambio) y el de la
  NBA solo trae el minuto; los dos se detienen sin aviso, y la tarjeta se actualiza a lo más una vez por minuto. Un
  reloj ahí sería un dato falso. Fútbol sí lleva minuto: su reloj no se detiene.
- **NFL sin reloj también dentro de la app (decisión del dueño, 5-dic-2026):** la tarjeta del día y el partido en vivo
  dicen solo «3.er cuarto» (`ckTxt` en `nfl.js`). El reloj de cada anotación en la lista de anotaciones se queda: es
  un dato de la jugada, no un reloj que corre.
- **NBA: el minuto se queda por ahora y se mide.** Medido el domingo 6-dic-2026, de 20:20 a 23:40 UTC, con
  `bk_medir.py` (una consulta cada 15 s para los cuatro partidos; guardado en `mediciones/bk_1206.tar.gz`): Suns en
  Rockets completo, Bucks en Jazz hasta el minuto 8 del tercer cuarto, y el primer cuarto de Magic en Cavaliers y de
  Wizards en Knicks. No hay reloj oficial contra el cual comparar (la liga no deja leer el suyo desde aquí).
  - **El minuto llega en orden**: 97 cambios de minuto, ninguno saltó más de uno; los 10 cuartos que se vieron empezar
    arrancaron en 1 y los 7 que se vieron completos llegaron a 12. Una sola vez retrocedió (de 9 a 8 durante 30 s: una
    copia vieja). Nunca faltó el minuto en una lectura en juego. El proveedor refresca cada 30 s.
  - **Es el minuto del cuarto que se está jugando** (1 a 12), no el tiempo que falta. En el descanso se queda en 12 unos
    segundos y luego pasa a 0.
  - **Se queda parado lo que dura el juego parado**: lo normal es que un minuto de reloj dure 2 minutos reales, y llegó a durar 7.8
    (minuto 10 del último cuarto de Suns en Rockets). Sin segundos no se distingue «parado» de «atrasado».
  - **Al final de los cuartos va atrasado**: en 4 de los 7 finales de cuarto el «minuto 12» apareció apenas 30 s antes
    de que el cuarto terminara (en 1, 60 s; en 2, 90 s). El último minuto de un cuarto no puede durar menos de 60 s
    reales y normalmente dura de 1.5 a 3 minutos, así que ahí el minuto iba **al menos medio minuto atrás, y lo más
    probable es que uno o dos**. A media partida solo una vez se vio lo mismo (un minuto que duró 30 s reales
    después de uno de casi 4: venía atrasado y se emparejó).
  - **Conclusión**: sirve para saber por dónde va el cuarto (principio, mitad, final), no para el cierre de un partido
    apretado, que es cuando más se mira. Recomendación al dueño: quitarlo del vivo, igual que en NFL, o dejarlo solo
    como avance aproximado. **Falta la decisión del dueño.**
- **Dynamic Island**: compacta = escudo y marcador a cada lado de la cámara (Motor: tu piloto y la vuelta);
  expandida = escudos y marcador a los lados de la cámara, el estado justo debajo y abajo lo último y la franja;
  mínima = solo el marcador (Motor: «P8»). La isla es siempre negra y nada se dibuja sobre la cámara.
- **Medidas** (límites de iOS): tarjeta ≤ 160 pt (las maquetas miden 139–158) e isla expandida ≤ 160 pt (121–141).
  Nombres: el corto si cabe en los dos equipos, si no las siglas en ambos (en NBA el marcador llega a tres cifras).
- **Antes de empezar**: la hora, la cuenta regresiva, «hacia dónde se inclina» con los colores de los equipos (sin
  nombrar casas de apuestas) y el estadio.
- **Para construirlas** (versión nueva de la app, junto con lo de «Requieren versión nueva»): el contrato pasa a
  llevar `deporte` y un bloque por deporte; los escudos de NBA, NFL y béisbol y los colores de equipo llegan por el
  grupo de apps como en fútbol (respaldo: círculo con las siglas y el color). Máximo una actualización por minuto
  desde el servidor, más las de anotación. En Android, el aviso fijo usa los mismos datos.
- **Automática para lo que sigues (decisión del dueño, 5-dic-2026):** la Live Activity arranca sola en los partidos
  de los equipos y pilotos que el usuario tiene en Siguiendo (push-to-start, iOS 17.2+; en Android, el aviso fijo).
- **Botón en el partido (decisión del dueño, 5-dic-2026): etiqueta «Pantalla de bloqueo» con + / ✓**, en todos los
  deportes (`laPill` y `laRow` en `app.js`; estilos `.lapl` y `.prow` en `f1.css`). Usa el + y la ✓ verde de los
  botones de seguir. Va en la «fila de modos» arriba del marcador: en la previa comparte fila con la fecha y la hora;
  en vivo va junto a la franja de Modo Estadio (acortada a «Modo Estadio · 3 min»). Ya encendido si sigues a alguno
  de los dos equipos (en Gran Premio, a cualquier piloto o escudería); tocarlo lo cambia solo para ese partido y un
  aviso breve dice qué pasó. No sale en partidos terminados. En Android dice «Aviso fijo».
  - Se compararon tres variantes con capturas y el dueño eligió esta. Descartadas: pastilla con interruptor (más
    pesada; en la previa la fila quedaba de orilla a orilla) e ícono en el encabezado junto a la campana (cortaba el
    título de la liga en la mitad de las competencias y un ícono solo no explica qué hace).
  - Está en fútbol, NFL, NBA, béisbol (también en la muestra del vivo) y Gran Premio. En la NBA del prototipo no hay
    un partido en vivo para verlo; usa la misma pieza.
- **Aprobado por el dueño (5-dic-2026):** el diseño de las tarjetas (pantalla de bloqueo e isla) de los cinco
  deportes y un **tope de tres Live Activities a la vez**. Cuando coinciden más de tres partidos seguidos, propuesta
  por confirmar al construir: primero las que el usuario encendió a mano en el partido, luego las automáticas en el
  orden de Siguiendo; al terminar una, entra la siguiente.
- Falta: construirlas en la app (versión nueva) y, para Motor, lo que diga la medición de la carrera del 6-dic.
- **En la app desde el 6-dic-2026** (falta compilar la versión nueva y encender el servidor). Diferencias con la
  maqueta y textos nuevos, por confirmar con el dueño:
  - Fútbol: la pastilla del estado lleva el reloj que corre («57:12»), como la tarjeta de antes, y no «67'»: iOS solo
    puede correr un reloj con segundos sin que el servidor mande una actualización cada minuto.
  - Isla compacta: escudos sin la ficha blanca detrás (como el prototipo). En julio se había puesto para que los
    escudos oscuros no se perdieran en la isla negra.
  - «Hacia dónde se inclina» solo sale en las que arranca el servidor cuando tiene el dato; la app no lo carga.
  - Las automáticas arrancan 15 min antes del inicio (para ver la cuenta regresiva de la maqueta).
  - Textos nuevos: «Ya tienes tres en tu pantalla de bloqueo. Apaga una para sumar esta.» (Android: «Ya tienes tres
    avisos fijos. Apaga uno para sumar este.»); «No se pudo poner en tu pantalla de bloqueo. Revisa que las
    Actividades en vivo estén encendidas en Ajustes.» (Android: «No se pudo fijar el aviso. Revisa que las
    notificaciones de Analistas estén encendidas.»); «🔧 Parada de {piloto} en la vuelta {n}»; «Fin del {cuarto}»;
    «Sale {n}.º».

### Tarjeta de partido de fútbol sin campana (6-dic-2026)
El dueño vio la hora descentrada en las tarjetas de fútbol. La causa era la campana que la app traía de la versión
anterior al final de la fila; el prototipo no la tiene (tampoco NBA ni NFL). Se quitó de la tarjeta: la campana del
partido sigue en su encabezado.

### Respuestas del dueño a las 16 preguntas (6-dic-2026)
- **Redes en «Sobre Analistas»:** Facebook (facebook.com/SomosAnalistas), Instagram (instagram.com/somosanalistas),
  TikTok (tiktok.com/@somosanalistas) y YouTube (youtube.com/analistas). No hay X: su lugar lo toma Facebook, con el
  mismo diseño de cuatro botones del prototipo (falta cambiarlo ahí).
- **Noticias (WordPress):** el sitio marca la categoría de cada nota; equipos y partido no. El dueño quiere una forma
  sencilla de poner dentro de la nota un partido (próximo o terminado) y que sus equipos se puedan tocar, en la app y
  en el sitio. **Aprobado por el dueño el 6-dic-2026** (ver «Partidos dentro de las noticias», abajo).
- **Texto al compartir un piloto:** aprobado tal cual: «{nombre} · {equipo} — Sus cifras de la temporada en Analistas:
  {enlace}».
- **Planes de datos de NFL y F1 (vencen el 2-ene-2027):** los renueva el dueño; no hay que hacer nada.
- **El resto, con la recomendación:** 1 diseño del vivo de NFL aprobado por ahora · 2 tema «Sistema» sí · 3 «Deportes
  que ves» después de la 2.0 · 5 sin entrar con correo · 6 omitir los avisos en la bienvenida los apaga · 8 deslizar
  entre pestañas del partido sí · 9 guardar en la cuenta lo que se sigue de NBA, NFL y F1 sí (cambia las reglas de
  Firestore) · 10 estadísticas de equipo de fútbol, 1 consulta por equipo cada 12 h, sí · 11 LNBP con el diseño de la
  NBA · 12 F1 a quien sigue pilotos: clasificación, sprint y carrera; prácticas solo si las elige · 13 hoja
  «Temporadas» al 86 % · 16 apagar una sesión de un Gran Premio también apaga los avisos de rival de esa sesión.
- **Avisos de fútbol pendientes (H1 a H5, H7, H11, H12, H18 y H19):** con las propuestas de
  `docs/NOTIFICACIONES_REGLAS.md`. En H18, esperar unos minutos antes de mandar el «Final» de una eliminatoria empatada.

### Partidos dentro de las noticias (aprobado por el dueño, 6-dic-2026; en la app desde el 6-dic-2026)
**Recordárselo al dueño cuando esté listo**, con estas instrucciones.

Cómo se usa (en WordPress, al escribir la nota):
- `[partido América vs Chivas]` en su propia línea: en la app aparece, debajo de la firma, la tarjeta del partido
  entre esos dos equipos más cercano a la fecha de la nota (en una previa, el próximo; en una crónica, el que acaba de
  jugarse). Sus dos equipos salen al final en «De quién se habla»: tocarlos abre su perfil y se pueden seguir.
- `[equipo Cruz Azul]`: agrega ese equipo a «De quién se habla» sin poner un partido.
- Se escriben los nombres como se ven en la app («América», «Chivas» o «Guadalajara», «Real Madrid»).
- La categoría de la nota sigue saliendo de la categoría de WordPress.

- Por ahora solo fútbol, y solo equipos que la app conoce por nombre (los de las ligas principales y las selecciones).
  Si un nombre no se reconoce, ese equipo no aparece; la nota se ve normal.

Hecho y pendiente:
- App: hecho (`src/screens/noticias/format.ts` lee las líneas y no las muestra como texto; `refs.ts` busca los equipos
  y el partido con lo que ya usan la búsqueda y el perfil de equipo).
- Sitio web: falta. Mientras no haya un complemento de WordPress, la línea se ve como texto normal en el sitio. El
  complemento (que la convierta en la tarjeta del partido) se prepara después.

### App
- [ ] Pasar el prototipo a pantallas reales: menú de deportes, Favoritos combinado, partido de NBA
      (Resumen/En vivo, Jugadores con cancha, Equipos, Tabla, Historial), perfiles de equipo, jugador y liga.
- [ ] **Impulso** (equivalente al índice de presión): primer bloque de la pestaña En vivo.
- [ ] Marcador de la serie en playoffs, carrera a playoffs, récords de la temporada, temporadas pasadas.
- [ ] Encuestas con votos reales (ocultar porcentajes hasta tener un mínimo de votos).
- [ ] LNBP: misma pantalla; la temporada 2027 arranca en julio.

### F1: lo que entrega el proveedor (verificado con la temporada 2024, plan Free)
- Calendario con cada sesión (prácticas 1-3, clasificación Q1-Q3, sprint y su clasificación, carrera): fecha,
  estado, vueltas (`laps.current` / `total`), vuelta rápida, distancia.
- Resultado de cada sesión (`rankings/races`): posición, tiempo, vueltas, lugar de salida, paradas, diferencia.
- Parrilla de salida con tiempos, vueltas rápidas por piloto (vuelta, tiempo, velocidad media), paradas en
  pits (vuelta y duración).
- Campeonatos de pilotos (puntos, victorias, diferencia) y de constructores.
- Pilotos: foto, número, país, fecha y lugar de nacimiento, grandes premios, campeonatos, podios, puntos de
  carrera, equipos por temporada. Equipos: logo, sede, directivos, chasis, motor, campeonatos, poles.
- Circuitos: imagen pequeña del trazado (266×150 px, con etiquetas), longitud, vueltas, récord, capacidad.
- No vimos: posiciones vuelta a vuelta, neumáticos, sectores, clima (viene vacío). Falta medir qué tan
  seguido se actualiza durante una sesión en vivo.

### F1: verificado con la temporada 2026 (plan Pro desde el 1-dic-2026, vence 2-ene-2027)
Prototipo: https://claude.ai/artifact/5jnMM1mE2fXkbiuDVexmR7 · código en `docs/prototipos/f1/`.
- **El campeonato se puede calcular**: sumando carreras (25-18-15-12-10-8-6-4-2-1) y sprints (8…1) sale idéntico al
  de `rankings/drivers` y `rankings/teams`. Sirve para mostrar la tabla a cualquier fecha y la evolución.
- La clasificación llega como tres sesiones (Q1, Q2, Q3) y la del sprint como tres «Sprint Shootout»; se unen en una.
- No hay número de ronda ni marca de «fin de semana con sprint»: se deducen del calendario. Los cancelados
  (Baréin y Arabia Saudita de abril) siguen listados con estado `Cancelled`.
- El Gran Premio de Baréin se corrió el 4-oct en Sepang (Malasia): el proveedor lo trae bien, con la misma
  competencia (id 2) y otro circuito (id 62).
- Vueltas rápidas solo en carrera y sprint; paradas en pits solo en carrera. No hay momios de F1.
- Huecos y formatos distintos entre carreras: España y Estados Unidos 2026 no traen paradas en pits; en algunas
  carreras el 2.º y el 3.º vienen con su tiempo total en lugar de la diferencia (se calcula restando).
- Números de auto: la tabla propia de 2026 coincide con la cronometría oficial (verificado con OpenF1).
- **Datos malos que se corrigen con tablas propias** (`prep.py`): abreviaturas de novatos (Lindblad «MUL»,
  Colapinto «EMI», Bortoleto «NNO», Hirakawa «BSA»), su país y fecha de nacimiento, números de auto
  desactualizados (Verstappen sigue con el 1), Tsunoda sin equipo, puntos vacíos en lugar de 0, tiempo del
  ganador vacío en algunas carreras de 2025, dos pilotos sin foto.
- Fotos de pilotos 150×150 con fondo transparente (buenas); trazados 266×150 con etiquetas en inglés.
- Límite por minuto: ~300 llamadas (se alcanzó al bajar la temporada de corrido).
- Medición en vivo programada para Abu Dabi (4–6 dic) con `docs/prototipos/f1/medir.py`. **Pendiente anotar aquí el resultado.**

### F1: decisiones de diseño tomadas en el prototipo
Aprobado por el dueño (2-dic-2026): el inicio de F1 completo. Por confirmar: lo marcado con (?).
- El inicio de F1 cambia la tira de días por una **tira de Grandes Premios**. Abre en el de la semana; hasta
  36 h después de la carrera sigue mostrando el resultado y luego pasa al siguiente.
- **«Lo que está en juego»** se deduce de la tabla y de los puntos que quedan. Muestra siempre desde el 1.º:
  primero los lugares ya asegurados («Campeón», «Asegurado») y luego la primera pelea abierta.
- **Tres formas de seguir F1**, independientes:
  1. *Un Gran Premio*: la campana de su tarjeta (inicio, detalle y calendario). Avisa solo de ese fin de
     semana y lo muestra en Favoritos mientras dura. Por omisión: clasificación, sprint y carrera.
  2. *Sesión por sesión*: cada sesión por correr tiene su campana; también desde la hoja de avisos.
     Cada sesión avisa 15 min antes y el resultado al terminar.
  3. *Toda la temporada*: interruptor «Todos los Grandes Premios» en la misma hoja.
  Aparte, seguir **pilotos y equipos** avisa de su resultado en todos los Grandes Premios; se sigue desde
  «＋ Seguir pilotos o equipos» en el inicio, desde el perfil y desde el campeonato.
- Las horas se muestran en la **zona horaria del teléfono**, con el nombre de la ciudad a la vista.
- **Trazados propios** (decisión del dueño, 2-dic-2026): dibujo vectorial con sectores en color, meta, sentido y
  curvas numeradas, con zoom y adaptado a tema claro y oscuro. Fuentes (`docs/prototipos/f1/tracks.py`):
  forma, catálogo abierto `bacinger/f1-circuits`; sectores, meta y sentido, telemetría abierta de OpenF1
  (una vuelta de carrera por circuito); números de curva, datos de la comunidad (los que usa FastF1).
  Las imágenes del proveedor ya no se usan: además de pequeñas, marcan zonas de DRS, que no existe desde 2026.
- **Número de auto**: tabla propia de 22 números (`NUM` en `prep.py`), se revisa una vez al año. Se muestra en
  el perfil, la parrilla y la ficha.
- **Encuestas (Predicciones)**: mismo formato en todos los deportes, que es el que la app ya usa en fútbol
  (`EnVivoTab.tsx`): encabezado «PREDICCIONES · liga · 1/3», carrusel de tarjetas, pregunta centrada y botones
  grandes en fila con el porcentaje al votar; debajo «Desliza para más →». Solo porcentajes, nunca número de votos.
  En Fórmula 1 son tres preguntas por Gran Premio: «¿Quién gana la carrera?», «¿Quién se lleva la pole?» (tres
  pilotos y «Otro») y, si sigues a un piloto, «¿[tu piloto] termina en los puntos?» (si no, «¿Quién marca la
  vuelta rápida?»). Cada una cierra al empezar su sesión y se resuelve sola: la opción correcta queda en verde.
  Aparecen en el inicio de Motor la semana de carrera, en la Previa y, ya resueltas, en el Resumen.
- **Qué aparece en Favoritos** (confirmado por el dueño): el fin de semana de Gran Premio aparece solo si
  la persona dijo que le interesa de alguna de tres formas: sigue la temporada, sigue a un piloto o equipo
  (la tarjeta se centra en él), o siguió ese Gran Premio con su campana (desaparece al terminar).
  Quien no sigue nada de F1 no ve F1 en Favoritos.
- **Flujo de la carrera** (pedido del dueño, 2-dic-2026): gráfica de posición vuelta por vuelta, con pasos por
  pits marcados y pilotos a elegir (por omisión, podio y tus pilotos). Vive en Resumen y en Sesiones › Carrera.
  Es el equivalente del índice de presión: en vivo debe crecer vuelta a vuelta.
  **API-Sports no entrega posiciones por vuelta.** En el prototipo salen de OpenF1 (`flujo.py`). Para la app
  hay dos caminos, por decidir tras medir el vivo: (a) guardar cada lectura de `rankings/races` durante la
  carrera, si API-Sports actualiza posiciones en vivo (solo sirve de aquí en adelante); (b) sumar OpenF1 como
  segunda fuente (el histórico es libre; hay que confirmar condiciones y costo del tiempo real).
- **Textos en español con i18n**: lugares y países del proveedor llegan en inglés («Milton Keynes, United
  Kingdom»); en la app pasan por el sistema de traducciones, como los nombres de selecciones en fútbol. El
  circuito de Madrid llega como «Circuit De Espana»; se muestra «Madring».
- **Pantalla de Favoritos** (corregida con el dueño, 2-dic-2026; aplica a todos los deportes):
  - Se ve como la app: mismo calendario (`DateNavigator`: celdas de 100 px, «Ayer / Hoy / Mañana / 3 dic», conteo
    debajo, fecha completa cuando no es hoy) y misma tarjeta de partido (`MatchCard`: hora en pastilla al centro
    en el formato 12/24 h que eligió el usuario, estadio solo en copas).
  - **Sin encabezados de sección** («Tus equipos», «Hoy más tarde», «Ya terminó») y **sin la fila de escudos**:
    estando en Favoritos sobran; lo que se sigue se administra en la pestaña Siguiendo.
  - Solo lo del día elegido. **No hay «Lo que sigue»** con partidos de otros días: para eso está el calendario.
    Orden: en vivo, por jugar y terminados; dentro de cada grupo, por hora.
  - Cada tarjeta lleva su línea de competencia: «LaLiga · Jornada 23», «NBA · Temporada regular»,
    «F1 · Gran Premio · Ronda 23».
  - Tarjeta de F1 con la misma retícula que un partido: Gran Premio a la izquierda, hora o ganador al centro,
    sesión a la derecha; debajo, solo el circuito (el 3-dic-2026 el dueño quitó el 2.º y 3.º y la fila de tus pilotos y
    equipos: «solo vemos al ganador»; el resto se ve al entrar).
    Lleva una etiqueta de por qué aparece («Sigues a Pérez y 2 más», «Sigues este Gran Premio», «Sigues la
    temporada»). Entran las sesiones con aviso activo; por seguir a un piloto o equipo, clasificación, sprint
    y carrera (las prácticas no).
  - Día sin nada de lo tuyo (decisión del dueño, 2-dic-2026; sustituye a «Lo que sigue / Lo último» de NBA): solo
    el mensaje «Ninguno de tus favoritos compite hoy · Cambia de día en el calendario o explora otro deporte»,
    sin atajos con fechas. Debajo siguen las filas «Más de cada deporte».
  - Botón flotante **«↩ Hoy»**, más pequeño que el «Volver a Hoy» actual, y solo cuando el día elegido está a
    3 días o más de hoy (decisión del dueño, 2-dic-2026; hoy la app lo muestra en cualquier día que no sea hoy).
- **Deporte por día sin partidos** (básquetbol, NFL…): ícono, «Hoy no hay partidos de NBA» y dos botones,
  «Último día con partidos» y «Próximo día con partidos», que saltan a ese día.
- **Cambio de deporte** (decisión del dueño, 2-dic-2026): se conservan las dos entradas y abren la misma lista:
  el título de arriba (desplegable) y la primera pestaña de abajo (al tocarla estando en ella abre una hoja).
- **Primera pestaña según el deporte**: nombre e ícono cambian con lo que se está viendo — Fútbol «Partidos»
  (cancha), Básquetbol «Partidos» (balón), NFL «Partidos» (balón de americano), F1 «Carreras» (casco),
  Béisbol «Juegos» (pelota), Favoritos «Favoritos» (estrella). Para no repetir la estrella, la pestaña
  Siguiendo pasa a un corazón (aprobado). Resto de pestañas: Siguiendo, Wallpapers, Perfil.
- **Pestaña Siguiendo, multideporte** (aprobada por el dueño, 2-dic-2026: por deporte primero y con campana por fila). Sustituye a la pantalla
  «Favoritos» actual (`FavoritosScreen.tsx`), pensada solo para fútbol:
  - Una sola lista de todo lo que sigues, agrupada por deporte. Chips de filtro: Todo, Fútbol, Básquetbol, F1,
    con su conteo. Al elegir un deporte, la lista se separa en Equipos, Jugadores o Pilotos, Ligas y torneos,
    y «Solo un evento» (un Gran Premio o un partido seguido con campana, que se quita solo al terminar).
  - **Qué significa seguir una liga** (regla del dueño, ya vigente en fútbol): solo la muestra primero en su
    deporte; **no manda avisos**. Los avisos son por equipo, jugador o partido, para no saturar cuando hay
    muchos partidos a la vez (sigues la MLS, pero solo te avisa de LAFC). Por eso las ligas no llevan campana.
  - **La F1 es una liga y se puede seguir entera**, igual que la NBA (y después NFL, MLB y las demás ligas de
    básquetbol y béisbol que entrega el proveedor). Es la excepción a la regla: como hay un Gran Premio por
    semana como mucho, seguir «Fórmula 1» sí avisa de cada uno (clasificación, sprint y carrera) y lo muestra
    en Favoritos. En pantalla se llama «Fórmula 1» dentro de «Ligas», no «temporada».
  - **Un solo aviso por sesión, aunque sigas varias cosas de F1** (la liga, un piloto y su equipo): nunca dos o
    tres avisos de lo mismo. El aviso junta todo: «Carrera · GP de Abu Dabi: ganó Antonelli. Pérez 18.º ·
    Ferrari 6.º y 7.º». Quien solo sigue a un piloto recibe el suyo («Pérez terminó 18.º»). Igual que en
    fútbol, donde el aviso de rival se omite si ya te llega por tu equipo.
  - Un solo buscador para todos los deportes (lo que ya sigues sale primero), en lugar de uno por pestaña.
  - Cada fila: escudo o foto, nombre y su liga o país. A la derecha, campana (apagar avisos sin dejar de seguir)
    y palomita (dejar de seguir); las ligas llevan un pin en lugar de campana. Tocar la fila abre el perfil.
  - Es solo para seguir y dejar de seguir: **sin próximos partidos, noticias ni textos explicativos** (decisión
    del dueño, 2-dic-2026). Lo que pasa cada día vive en Favoritos.
  - Sugeridos en carruseles horizontales por tipo, en lugar de una lista larga «Sugeridos 99+».
  - **Sin avisos emergentes al seguir o dejar de seguir**: el botón ya muestra el cambio.
  - **La lista no se reacomoda mientras estás en ella**: lo que dejas de seguir se queda en su fila con «＋ Seguir»
    y lo que sigues desde un carrusel se queda en su tarjeta con «✓ Siguiendo». Se reordena al volver a entrar o
    cambiar de filtro. Así la pantalla no brinca.
  - **En F1 no hay «sugeridos»** porque son pocos: se listan todos en «Liga», «Pilotos», «Escuderías» y
    «Grandes Premios», con lo que ya sigues primero. En F1 se dice «escuderías», no «equipos».
  - Estado de cada fila con palabras, no solo con un ícono: «✓ Siguiendo» (contorno verde, con su campana al lado)
    y «＋ Seguir» (botón relleno), del mismo ancho. La fila que se dejó de seguir queda atenuada.
  - Básquetbol: NBA y LNBP (decisión vigente), aunque el proveedor trae 428 ligas de básquetbol. Los sugeridos de
    básquetbol van por liga: «Equipos de la NBA» y «Equipos de la LNBP» (14 equipos, liga 63 del proveedor).
  - **Sugeridos por popularidad** (decisión del dueño, 2-dic-2026; el detalle quedó a criterio de Claude):
    1. Orden: cuántos usuarios **del mismo país** siguen cada equipo, jugador o liga, por deporte. Se calcula en el
       servidor una vez al día y se guardan los 30 primeros por deporte y país.
    2. Arranque en frío: si un deporte o país aún no tiene suficientes seguidores (menos de ~200 en total), se usa
       el orden curado que ya existe (`getLeaguePopularity`, listas de populares) y, a falta de eso, la tabla.
    3. Cercanía: suben los equipos de las ligas que ya sigues y los compañeros o rivales directos de lo que sigues.
    4. Nunca se sugiere lo que ya sigues. En F1 no aplica: se listan todos en orden de campeonato.
    En el prototipo el orden es un ejemplo para México (América, Guadalajara, Cruz Azul…; Lakers, Warriors…).
  - **Béisbol, cuando llegue: MLB y Liga Mexicana de Béisbol (LMB)** (decisión del dueño, 2-dic-2026). El
    proveedor trae 77 ligas de béisbol.
  - Filas agrupadas en una tarjeta por deporte (como las ligas en Partidos), sin borde por fila; chips que no
    se recortan («Equi…», «Juga…» en la versión actual).
  - Lo que se deja de seguir aquí desaparece de Favoritos al momento.
- **Campeonato completo**: Tabla (con victorias, podios y cambio de lugar), Por carrera (puntos de cada
  fecha) y Evolución (gráfica de puntos acumulados de los cinco primeros), para pilotos y constructores.
- **Perfil de piloto**: Resumen (temporada, carrera por carrera, contra su compañero, siguiente GP),
  Resultados y Trayectoria. **Perfil de equipo**: Resumen (pilotos, reparto de puntos, comparación entre
  ellos), Resultados y Datos.
- **Detalle del Gran Premio**: pestañas Previa/Resumen · Sesiones · Circuito · Campeonato.
  - Previa: sesiones, lo que está en juego, encuesta «¿Quién gana?», cómo llegan (últimas 5 carreras), tus
    pilotos, el año pasado aquí.
  - Resumen: texto de la carrera, pole, vuelta rápida, paso por pits más rápido, mayor remontada, tus pilotos.
  - Sesiones: carrera y sprint con Resultado, Parrilla (escalonada), Vueltas rápidas y Pits (estrategia por
    tandas); clasificación con Q1/Q2/Q3 y cortes de eliminados; prácticas con mejor tiempo y vueltas.
  - Circuito: trazado, datos, más victorias y ganadores anteriores desde 2012 (por circuito, no por nombre del GP).
  - Campeonato: la tabla antes o después de ese Gran Premio, con puntos sumados ahí y lugares ganados o perdidos.

### Legalidad primero (decisión del dueño, 2-dic-2026)
- En la app de F1 solo entran **datos de API-Sports** (el proveedor contratado) y **dibujos propios**. Lo que no
  se pueda usar por condiciones comerciales no se hace.
- Trazados: la forma con licencia MIT sí. Meta, sentido, sectores y números de curva solo si los marcamos
  nosotros; nada tomado de OpenF1 ni de MultiViewer.
- **Flujo de la carrera**: solo si se puede construir con lo que API-Sports entregue en vivo (se decide con la
  medición de Abu Dabi). Si no, no va; el dueño lo acepta. No se usa OpenF1 en la app.
  **Resultado de la medición (6-dic-2026): sí se puede**, guardando las lecturas en vivo; va desde 2027 y sin
  marcas de pits en vivo (ver «F1: medición del vivo», Carrera).
- **El deporte se llama «Motor»** y «Fórmula 1» es la liga dentro de él, igual que Básquetbol → NBA. Evita usar
  la marca como nombre de sección y deja lugar a otras categorías. Sin logotipo de F1, sin su tipografía y sin
  la palabra «oficial»; conviene un aviso de «app no afiliada» y que un abogado revise marcas antes de publicar.

### Modo Estadio en todos los deportes (decisión del dueño, 2-dic-2026)
- Es sello de la app: va también en Fórmula 1 y básquetbol, con el mismo nombre y las mismas dos opciones
  (cable o antena, 3 min; streaming, 5 min).
- En F1 se activa por Gran Premio desde la hoja de su campana; retrasa resultados y momentos de carrera, nunca el
  recordatorio de inicio; se apaga solo al terminar. La tarjeta muestra «🏟️ 5 min» mientras está activo.
- Dentro de un partido de la NBA, el ícono 🏟️ del encabezado abre la misma hoja de 3 y 5 minutos; con el modo
  activo el partido muestra «Modo Estadio · avisos 5 min después».
- En los ajustes de notificaciones de cada deporte hay una fila «Modo Estadio» que lleva a activarlo: en Motor abre
  la hoja del Gran Premio de la semana; en básquetbol y fútbol, una hoja con los próximos partidos de tus equipos
  y las dos opciones para cada uno. El partido con el modo activo muestra «🏟️ 3 min» en Favoritos.

### Notificaciones de F1 y NBA: nada está construido todavía
El prototipo es solo diseño. Para que lleguen avisos reales hace falta, en este orden:
1. Servidor: lector de F1 y de NBA, armado de avisos y envío (se reutiliza lo de fútbol: FCM, Cloud Functions,
   Cloud Tasks para Modo Estadio).
2. App 2.0 con las suscripciones nuevas. Va por tiendas.
3. Despliegue de funciones (lo corre el dueño) y prueba en su teléfono.
- **Cómo se prueba F1 si la temporada acaba el 6-dic**: no habrá sesiones reales hasta 2027. Por eso las
  mediciones de Abu Dabi guardan cada respuesta del proveedor en `docs/prototipos/f1/mediciones/`: sirven para
  reproducir un fin de semana completo contra el servidor y comprobar qué aviso sale y cuándo. NBA sí se puede
  probar cualquier noche.
- Puntualidad: los recordatorios dependen solo del horario (fiables); resultados y momentos dependen de qué tan
  rápido actualice API-Sports, que es justo lo que se mide este fin de semana. No prometer tiempos antes de eso.

### Campana del encabezado: notificaciones por deporte (decisión del dueño, 2-dic-2026)
Hoy la campana de Partidos abre `NotificationSettingsScreen` (ajustes de fútbol). Con varios deportes:
- Dentro de un deporte abre **las notificaciones de ese deporte** («Notificaciones de F1», «…de básquetbol»).
- En Favoritos abre el índice: interruptor general «Recibir notificaciones» y una fila por deporte con su resumen.
- F1: interruptor del deporte, recordatorio y cuánto antes (5/15/30 min), de qué sesiones (prácticas apagadas por
  omisión; clasificación, sprint y carrera encendidas) y qué se avisa (resultado al terminar, momentos de la
  carrera). Esto es lo que aplica a todos los Grandes Premios seguidos; la campana de cada Gran Premio lo cambia
  solo para ese.
- Básquetbol: recordatorio, inicio, cierre apretado, final y jugador seguido. Fútbol: los ajustes que ya existen.

### Temporada terminada (F1)
- Desde 36 h después de la última carrera y hasta la primera del año siguiente, el inicio de F1 abre en un
  resumen: campeón de pilotos y de constructores, podio del campeonato, la temporada en números, líderes, cómo
  les fue a tus pilotos y escuderías, accesos al calendario con ganadores y a la evolución, y «Lo que sigue»
  (temporada siguiente; el proveedor aún no publica el calendario 2027).
- La tira de Grandes Premios se conserva para repasar cada carrera y suma un chip final «🏆 2026».
- Favoritos no muestra F1 fuera de temporada; la fila de F1 dice «Temporada terminada · campeón …».
- El prototipo lo muestra con los datos hasta Qatar; se completa al cargar el resultado de Abu Dabi.

### Condiciones de uso de las fuentes de los trazados y del flujo (revisado el 2-dic-2026)
- **Forma de los circuitos** (`bacinger/f1-circuits`): licencia MIT, se puede usar en la app con su aviso de licencia.
- **Números de curva** (datos de la comunidad, MultiViewer): el proyecto se describe como no comercial y no da
  permiso de reutilización. **No usarlos en la app**: colocarlos nosotros (~400 números) o dejar los trazados sin números.
- **Sectores, meta, sentido y flujo de la carrera** (OpenF1): licencia CC BY-NC-SA 4.0, solo uso no comercial;
  para otros usos piden contactarlos. **No usarlos en la app sin acuerdo.** Meta, sentido y sectores se pueden
  marcar a mano (son datos públicos de cada circuito); el flujo depende de lo que entregue API-Sports en vivo o
  de un acuerdo con OpenF1.
- El prototipo es privado y sí los usa, para decidir el diseño.

### Versión 2.0 de la app (la actual es 1.5.0)
El multideporte es un cambio de navegación completo y necesita compilación nueva para las tiendas (no alcanza
con OTA): menú de deportes, vista Favoritos, pestaña Siguiendo, primera pestaña según el deporte, básquetbol y F1,
y las Live Activities de NBA. Va como 2.0. Orden sugerido: 2.0 con la navegación nueva + NBA (+ F1 si su backend
está listo); NFL y béisbol en 2.1 y 2.2.

### F1: medición del vivo (Abu Dabi, 4 al 6-dic-2026)
Con `docs/prototipos/f1/medir.py` (una consulta cada 10 s a `races?id=` y `rankings/races?race=`, y cada 30 s a vueltas
rápidas, paradas y parrilla). Cada sesión queda en `docs/prototipos/f1/mediciones/abudabi-<sesión>.tar.gz`.

**Práctica 1 (vie 4-dic, 09:30 UTC, id 2619) — medida completa, de 09:21 a 10:46 UTC, 1,530 llamadas, sin errores.**
- **Estados:** `Scheduled` → `Live` → `Completed`. Pasó a `Live` entre las 09:30:16 y las 09:30:26: con la hora
  programada, en segundos. Pasó a `Completed` a las 10:30:36, justo a la hora de reloj de la sesión.
- **Después de `Completed` la clasificación siguió cambiando 7 minutos** (hasta las 10:37:46: vueltas que se
  terminaron de contar). El resultado final hay que leerlo unos 10 minutos después del cambio de estado, no al momento.
- **La clasificación llega durante la sesión.** Las 22 filas aparecieron a los 40 s de empezar (sin tiempos) y el
  primer tiempo, a los 4 minutos. Cada fila trae lugar, **mejor vuelta**, **diferencia con el primero** (`gap`) y
  **vueltas dadas**. `grid` y `pits` llegan vacíos en práctica.
- **Cada cuánto cambia:** 67 cambios en 67 minutos. Lo normal son **40 a 50 segundos** entre un cambio y el
  siguiente (47 de 66 veces); a veces 90 a 100 s (18 veces) y una vez 130 s. Nunca cambió más seguido que cada
  40 s. En cada cambio se mueven unas 11 de las 22 filas. **Consultar cada 10 o 15 s no trae nada nuevo: con una
  lectura cada 20 a 30 s no se pierde ningún cambio** (dato para `f1PollLive`, que hoy lee 4 veces por minuto en
  práctica y 6 en carrera).
- **Lo que no llega en práctica:** `laps.current` y `laps.total` (vacíos toda la sesión), `fastest_lap` de la
  sesión, clima, vueltas rápidas, paradas y parrilla (esos tres servicios no devolvieron nada).
- Los pilotos de prueba (Vesti, Câmara) llegan sin siglas: hay que tener las propias.
- No se puede saber con esto cuánto retraso lleva el dato contra la pista (no hay otra fuente con la que comparar
  dentro de lo permitido); solo cada cuánto cambia.

**Práctica 2 (vie 4-dic, 13:00 UTC): no se midió.** La tarea programada salió a tiempo, pero la conversación que mide
estaba dormida y la recibió 15 horas después. Para las sesiones siguientes se dejó además un medidor de respaldo
que no depende de que la conversación despierte.

**Práctica 3 (sáb 5-dic, 10:30 UTC, id 2621) — medida a medias: de 10:20 a 11:05 UTC (la sesión acabó 11:30).**
- **Por qué se cortó:** la máquina de la conversación **se duerme unos 3 minutos después de que la conversación
  queda inactiva** y con ella se detiene el medidor de respaldo (no era independiente, como se creía). Para la
  Clasificación y la carrera, la conversación se queda despierta mientras dura la sesión.
- **Estados:** pasó a `Live` entre las 10:31:30 y las 10:31:45 (minuto y medio después de la hora; en la Práctica 1
  fue en segundos).
- **La clasificación tardó más en llegar:** las 22 filas aparecieron a los 16 minutos (10:46) y el primer tiempo a los
  19 (10:49). En la Práctica 1 fueron 40 s y 4 minutos. No se sabe si la sesión empezó tarde o si el proveedor se
  atrasó: no hay con qué compararlo.
- **Cada cuánto cambia: igual que en la Práctica 1.** 19 cambios en 19 minutos: 13 veces a los 45 s, 5 a los 90 s y una
  a los 105 s. Nunca más seguido que cada 45 s. En cada cambio se mueven de 9 a 22 filas. Se confirma que **leer cada
  20 a 30 s basta**.
- Igual que en la Práctica 1: sin vuelta actual, sin vuelta rápida de la sesión, sin clima, `grid` y `pits` vacíos.

**Clasificación (sáb 5-dic, 14:00 UTC; Q1 2719, Q2 2720, Q3 2721) — medida completa, de 13:50 a 15:25 UTC, una
lectura cada 20 s, 3,384 llamadas, un solo error del proveedor (14:00:28).**
- **Cada tramo es una «carrera» aparte con su estado y su tabla.** Horas reales contra las programadas:

  | Tramo | Programado | `Live` | Primeras filas | Primer tiempo | `Completed` | Último cambio |
  |---|---|---|---|---|---|---|
  | Q1 | 14:00 | 14:01:28 | 14:01:08 | 14:05:49 | 14:19:48 | 14:20:09 |
  | Q2 | 14:22 | 14:25:49 | 14:28:09 | 14:31:09 | 14:47:09 | 14:50:29 |
  | Q3 | 14:42 | 14:54:51 | 14:57:30 | 15:00:37 | 15:07:56 | 15:11:57 |

  **La hora programada de Q2 y Q3 no sirve** (Q3 empezó 13 minutos después): el tramo empieza cuando su estado pasa a
  `Live`. Entre un tramo y otro pasan de 6 a 8 minutos en los que ninguno está en vivo.
- **Después de `Completed` la tabla sigue cambiando de 1 a 4 minutos** (vueltas que se estaban terminando). El resultado
  del tramo hay que leerlo unos 5 minutos después.
- **Los eliminados no vienen marcados.** Q1 trae a los 22 en su orden final: los eliminados son del 17 al 22. Q2 trae
  solo a los 16 que pasaron (las filas aparecen conforme salen a pista: 11, luego 15, luego 16) y los eliminados son
  del 11 al 16; Q3 trae a los 10. Hay que deducirlos por el lugar cuando el tramo termina.
- **Cambia menos seguido que en práctica.** Q1: 11 cambios en 15 minutos; Q2: 11 en 20; Q3: 7 en 11. Lo más seguido
  fue cada 40 s, pero hubo huecos de 2 a 4 minutos, incluso al final de Q1 (de 14:13:28 a 14:17:08 sin un solo cambio,
  justo cuando todos marcan tiempo). **En clasificación la tabla del proveedor va varios minutos atrás de la pista**:
  no sirve para «quién está en zona de eliminación ahora»; sí para el resultado de cada tramo.
- Cada fila trae lugar, mejor vuelta, diferencia con el primero y vueltas. Sin vuelta actual, sin clima, `grid` vacío.
- **La parrilla de salida no se publicó en la medición**: `rankings/startinggrid?race=2622` seguía vacío a las 15:25 UTC,
  17 minutos después de terminar Q3. Se revisa de nuevo antes de la carrera; mientras, la parrilla se arma con el
  resultado de Q3, Q2 y Q1 (sin sanciones).
- Pole: Hadjar 1:23.956; luego Antonelli, Russell, Verstappen y Piastri.

**Carrera (dom 6-dic, 13:00 UTC, id 2622)**, medida completa de 12:51 a 15:24 UTC, una lectura cada 10 s
(2,754 llamadas, 0 errores; guardada en `mediciones/abudabi-race.tar.gz`):
- **Estado** (`races?id=2622`): `Scheduled` → `Live` a las **13:04:23** → `Completed` a las **14:32:33**, en la misma
  lectura en que el líder llegó a la vuelta 58. `laps.current` vacío toda la carrera (solo el total, 58);
  `fastest_lap` y clima vacíos. **La vuelta actual no viene en el estado: se toma de las vueltas del líder en la tabla.**
- **La tabla sí va en vivo** (`rankings/races?race=2622`): antes de la salida trae la parrilla (22 filas, sin
  diferencias); a las 13:04:13 ya traía el orden real con diferencias (vuelta 0) y a las 13:06:23 la vuelta 1.
  Cada fila trae **lugar, vueltas y diferencia con el líder** («+1.672», «+1 LAP», «+2 LAPS»). `time`, `grid` y `pits`
  vacíos durante la carrera y 52 minutos después.
- **Cada cuánto cambia**: 86 cambios en 88 minutos de carrera. Dos ritmos: cada 40-50 s (58 veces) o cada 90-100 s
  (28 veces); mediana 50 s. Es decir, **una o dos lecturas nuevas por vuelta** (la vuelta dura unos 90 s). En cada
  cambio se mueven casi todas las diferencias (mediana 18 de 22 filas) y unas 2 filas de lugar.
- **Se vieron las 58 vueltas del líder y 1,151 de 1,154 vueltas-piloto (99.7 %)**: solo faltó la vuelta 36 de tres
  pilotos. Guardando cada lectura se tiene el lugar de cada piloto en cada vuelta.
- **Los abandonos no vienen marcados.** El piloto baja al fondo de la tabla en la lectura siguiente y se queda con su
  última vuelta y su última diferencia (Lindblad en la vuelta 0, Bottas en la 23, Bortoleto en la 36). Se deduce:
  bajó al fondo y sus vueltas ya no avanzan mientras las del líder sí.
- **Siglas**: algunos pilotos llegan con siglas raras o sin ellas (Lindblad «MUL», Bortoleto «NNO», Câmara sin
  siglas). Hacen falta siglas propias por piloto.
- **Lo que no llegó en vivo ni 52 minutos después**: paradas en pits (`pitstops?race=2622` vacío), vuelta rápida
  (`rankings/fastestlaps` vacío), tiempo de carrera de cada piloto, neumáticos, banderas, auto de seguridad y clima.
- **Cuánto tarda el resultado final**: el tiempo de carrera de cada piloto, el lugar de salida (`grid`) y las vueltas
  rápidas (21 filas) aparecieron entre 52 y 57 minutos después del final (entre 15:24 y 15:29 UTC). **Los campeonatos**
  (`rankings/drivers` y `rankings/teams`) **y las paradas en pits** (`pitstops`, 36 filas) **tardaron entre 2 h 13 min y
  4 h 13 min** (no estaban a las 16:45 UTC; a las 18:45 sí). Para el servidor: el resultado se puede mostrar al
  terminar (orden y diferencias ya están), y una hora después se completa con tiempos y vueltas rápidas; la tabla del
  campeonato **se calcula con los resultados** (coincide punto por punto con la del proveedor) en vez de esperarla.
- **El campo `pits` de la tabla de la carrera no es confiable**: seguía en 0 para todos cuando `pitstops` ya traía las
  36 paradas (y en Hungría se quedó en 0 para siempre). Las paradas de cada piloto se cuentan desde `pitstops`.
- La parrilla (`rankings/startinggrid`) ya estaba publicada a las 12:51 del día de la carrera (el sábado no).
- Resultado: 1 Verstappen, 2 Piastri +1.672, 3 Antonelli +2.315, 4 Norris +8.790, 5 Russell +9.533, 6 Hamilton
  +15.802. Antonelli es campeón.

**Qué se puede hacer en vivo con esto (carrera):** orden, vuelta (X de 58) y diferencias, refrescados una o dos veces
por vuelta; quién abandonó (deducido); el flujo de la carrera creciendo vuelta a vuelta. **Qué no:** paradas en pits,
neumáticos, vuelta rápida, banderas y clima en vivo. En prácticas y clasificación: tabla de tiempos con uno a varios
minutos de retraso (ver arriba).

**Flujo de la carrera: sí va, solo con API-Sports** (resultado de la medición; cumple la decisión del dueño, sin
OpenF1). El servidor guarda cada lectura de `rankings/races` mientras la carrera está `Live` (una lectura cada 30 s
alcanza: unas 180 llamadas por carrera) y con eso arma el lugar de cada piloto por vuelta. Límites:
- Solo existe para las carreras que el servidor haya visto en vivo: **desde la primera carrera de 2027**. Las
  carreras pasadas no tienen flujo en la app (el proveedor no entrega posiciones por vuelta después).
- **Sin marcas de pits en vivo** (el proveedor no las da durante la carrera). Las publica de 2 a 4 horas después:
  entonces se agregan al flujo de la carrera ya terminada (así está Abu Dabi en el prototipo).
- Si a un piloto le falta una vuelta (pasó 3 veces en 1,154), se une el punto anterior con el siguiente.
- En el prototipo el flujo de las carreras pasadas sigue saliendo de OpenF1 (`flujo.py`, solo para el diseño); el de
  Abu Dabi se arma con la medición propia (`flujo_propio.py mediciones/abudabi-race.tar.gz 2622`), que es como se
  verá en la app: el lugar de cada piloto es el de la primera lectura en que ya completó esa vuelta. En la medición
  los pasos por pits se notan como caídas de varios lugares, pero no se marcan.

### F1: pendientes
- [x] Medir el vivo en Abu Dabi (prácticas, clasificación y carrera medidas, ver arriba).
- [ ] Diseñar la vista en vivo de F1 (y los avisos durante la carrera) con lo que la medición dice que sí llega.
- [x] Cargar el resultado de Abu Dabi en el prototipo (cierra la tabla final de «temporada terminada»): hecho y
      publicado el 6-dic-2026 a las 19:00 UTC, con el flujo de Abu Dabi armado con la medición propia. Tabla final:
      Antonelli 442, Verstappen 341, Russell 292, Norris 286, Hamilton 283; Mercedes 734, Ferrari 545, McLaren 486,
      Red Bull 485.
- [x] Fuente del flujo de la carrera para la app: lecturas propias de API-Sports durante la carrera (ver arriba).
- [x] Comprobar si el proveedor publica las paradas en pits y la vuelta rápida después de la carrera: sí (vuelta
      rápida, cerca de 1 hora; paradas, de 2 a 4 horas).
- [ ] Trazados para la app: marcar a mano meta, sentido, sectores y números de curva sobre la forma con licencia
      MIT (ver condiciones de uso arriba); faltan las curvas de Madrid y Sepang.
- [ ] Backend `f1_*`: calendario, resultados por sesión, tabla calculada, topics por Gran Premio
      (`f1_gp_{id}_{sesión}`), por temporada y por piloto/equipo.
- [ ] Avisos de F1 sin duplicados: un aviso por sesión y por dispositivo. Con topics sueltos (liga, piloto,
      equipo) llegarían hasta tres; hay que resolverlo en el envío (un solo mensaje por sesión con el resultado
      completo y que el dispositivo arme el texto con lo que sigue, o envío por dispositivo como en Modo Estadio).

### NFL: lo que entrega el proveedor (verificado el 2-dic-2026 con la temporada 2026, plan Pro)
Prototipo: https://claude.ai/artifact/5jnMM1mE2fXkbiuDVexmR7 (abre en NFL) · código en `docs/prototipos/f1/nfl*`.
- **Calendario** (`games?league=1&season=2026`, una llamada): 328 partidos con etapa y semana (Salón de la Fama y tres
  semanas de pretemporada, 18 semanas, postemporada), sede, estado y marcador por cuarto y tiempo extra. Estados
  vistos: `NS`, `FT`, `AOT` (terminó en tiempo extra). Las semanas con descanso traen 13-15 partidos.
- **Anotaciones** (`games/events`): cuarto, reloj (el tiempo que **quedaba** en el cuarto), equipo, jugador, tipo
  (`TD`, `FG`, `Safety`), texto en inglés («Chuba Hubbard 3 Yd Rush (Ryan Fitzgerald Kick)») y marcador acumulado.
  Con eso se arma el marcador minuto a minuto. El texto se traduce por patrones (acarreo, pase, gol de campo,
  regresos, punto extra, conversión de 2).
- **Estadísticas de equipo**: primeros y diez (total, por pase, por carrera, por castigo), 3.ª y 4.ª oportunidad,
  jugadas, yardas (totales, por jugada, por pase, por carrera), series ofensivas, pases completos, intercepciones,
  capturas, zona roja, castigos, pérdidas, posesión, safeties.
- **Estadísticas de jugador** en diez grupos: pase, carrera, recepción (con veces buscado), balones sueltos,
  intercepciones, defensa (tacleadas, capturas, para pérdida, pases defendidos, golpes al mariscal, balones forzados),
  regresos de patada y de despeje, patadas (goles de campo e intentos) y despejes.
- **Tabla**: récord, casa, visita, conferencia, división, racha, puntos a favor y en contra, y el lugar **dentro de la
  división**. La siembra de la conferencia (campeones 1-4, comodines 5-7) la calculamos nosotros.
- **Planteles**: 74-96 jugadores por equipo con grupo (ofensiva, defensiva, equipos especiales, lesionados, equipo de
  práctica), posición, número, edad, estatura, peso, universidad, años de experiencia y foto.
- **Reporte de lesiones** (`injuries?team=`), con las designaciones de la liga: «Questionable / Out for Week 13»,
  lista de lesionados (`I.L.`), `PUP` y `NFI` con semana de regreso esperada, suspendidos y, tras cada partido, sus
  inactivos con motivo («Inactive for Week 12», «Coach's Decision»). **Solo conserva el reporte más reciente**: en
  cuanto sale el de la semana siguiente se pierden los inactivos del partido anterior. Hay que guardarlo cada semana.
- **Momios** del partido por jugar: más de 80 mercados, incluidos los de jugador. Se usan el ganador, el hándicap y el
  total (la línea donde los dos lados pagan casi igual), las yardas por pase de cada mariscal y el anotador.
- **Totales de temporada por jugador** (`players/statistics?team=24&season=2025`, una llamada por equipo y temporada):
  coinciden con la suma de los partidos y agregan lo que no viene por partido (jugada más larga, yardas después de
  atrapar, primeros y diez, capturas recibidas, goles de campo por distancia, promedio neto de despeje). Sirven también
  para temporadas anteriores (trayectoria). No traen partidos jugados.
- **Historial entre dos equipos** (`games?h2h=17-31`): desde 2010, con la pretemporada mezclada y sin etapa en las
  temporadas viejas (se quitan agosto y los primeros días de septiembre).
- **No da**: jugada por jugada, series una por una, quién fue titular, estadísticas por cuarto, cuándo se falló un gol
  de campo (solo cuántos), clima, canal de TV, árbitros ni entrenadores.
- **Cuidado con**:
  - Los planteles **casi no traen línea ofensiva** (entre 0 y 6 tackles, guardias y centros por equipo).
  - Solo **la mitad de los jugadores tiene foto** (735 de 1,416 en la semana 12); el resto llega con una imagen de
    relleno idéntica, que se detecta y se cambia por iniciales. Algunas fotos son viejas (otro uniforme).
  - Posiciones gruesas: los alas defensivas de pie vienen como `LB`.
  - El `rating` del pasador no es el rating de pasador (parece otro índice): se calcula con la fórmula pública.
  - Los apellidos compuestos pierden el guion en las estadísticas («SmithNjigba»).
  - La postemporada llega sin equipos (id 0) y con menos partidos de los que habrá, y aún no lista el Super Bowl; la
    semana 18 trae fecha provisional (todos los partidos el mismo día).
  - Algunas anotaciones no traen jugador («Team Safety»).
  - **No hay logotipo de la liga**: la imagen que entrega es su relleno «image not available». Se usa un balón propio.
- Límite del plan Pro: 300 llamadas por minuto (confirmado: lo devuelve como error `rateLimit`). La temporada completa
  con detalle son ~560 llamadas.
- Plan gratuito (lo que se usó al empezar): 100 llamadas al día y 10 por minuto; deja pedir partidos por id y por
  fecha de hoy ±1 día, su detalle, bajas y fichas de jugador, pero no la temporada actual, la tabla ni los planteles.
- **El vivo ya se midió** (Chiefs en Rams, 3-dic-2026): estados, cada cuánto cambia cada cosa y lo que llega tarde
  están en «NFL: medición del vivo», más abajo.

### NFL: decisiones de diseño en el prototipo (pasos 1 y 2; por confirmar con el dueño)
- **Inicio por semana**: el mismo `DateNavigator`, con una celda por semana (pretemporada, 18 semanas, postemporada).
  Abre en la semana en curso y pasa a la siguiente 30 h después del último partido. Dentro, una tarjeta por día;
  al final, «Descansan». La sede solo se muestra cuando no es la habitual del local (Londres, Río, Melbourne).
- **Partido terminado**: pestañas Resumen · Alineaciones · Estadísticas · Tabla.
- **Resumen**: el partido en una línea (remontada, tiempo extra, nunca estuvo abajo…), figura del partido, **flujo
  del partido** (ventaja minuto a minuto con cada anotación; al tocar, el marcador en ese momento), quién mandó en el
  marcador (tiempo al frente de cada uno), mayor ventaja y cambios de líder, dominio del partido, anotaciones por
  cuarto y figuras (pase, carrera, recepción, defensa).
- **El «índice de presión» se reserva para la onda en el tiempo** (decisión del dueño, 2-dic-2026: lo que había no se
  parecía al de fútbol). El de la NFL se arma con lecturas en vivo: por cada tramo de reloj, lo que cada equipo avanzó
  y presionó (yardas, primeros y diez, llegadas a zona roja, capturas y pérdidas forzadas), con las anotaciones
  marcadas, y debajo la barra de dominio, igual que en fútbol. Solo existe para partidos seguidos en vivo
  (confirmado con la medición del 3-dic: sale bien; ver «NFL: paso 5, en vivo»). Para partidos anteriores no hay
  forma: el proveedor solo da totales.
- **Dominio del partido** (antes «índice de presión»; propio, 100 % entre los dos equipos; **no usa el marcador**): avance (yardas por jugada, 25),
  primeros y diez (15), 3.ª y 4.ª oportunidad (15), llegadas a zona roja (15), cuidado del balón (10), presión al
  mariscal (capturas ×2 + golpes + tacleadas para pérdida, 10) y posesión (10). Con 4 puntos o menos de diferencia se
  dice «partido parejo». En vivo se recalcula con cada lectura y va debajo de la onda.
- **Figura del partido**: la elegimos con sus números (yardas, anotaciones, intercepciones, capturas), con ventaja
  para el equipo que ganó.
- **Alineaciones como organigrama** (pedido del dueño: usar el método que entiende un fan de la NFL). En la NFL no hay
  «alineación» como en fútbol: se lee el organigrama (depth chart) de cada equipo —Titular, 2.º, 3.º por posición—,
  el reporte de lesiones de la semana y los inactivos, que salen 90 minutos antes; lo que de verdad dice quién juega
  son las jugadas en el campo. El proveedor no da ni el organigrama ni las jugadas en el campo, así que **el orden de
  cada posición sale del uso real de los últimos cinco partidos** (pases lanzados; acarreos y veces buscado; veces
  buscado; tacleadas, capturas y pases defendidos), solo con el plantel actual y sin quien está fuera.
  - Cancha propia con la ofensiva de uno contra la defensiva del otro (botón para cambiar quién ataca): 1 mariscal,
    1 corredor, 3 receptores, 1 ala cerrada y la línea ofensiva sin nombres; 4 de línea, apoyadores, 2 esquineros y
    2 profundos.
  - Debajo, por equipo y por posición, cada jugador con su etiqueta (Titular, 2.º, 3.º). En un partido terminado
    muestra lo que hizo; en la previa, su temporada y su promedio por partido.
  - Previa = **formación probable**: sin lesionados ni descartados; los cuestionables siguen en su lugar con un «?».
  - Reporte de lesiones con las palabras de la liga: Cuestionable, Dudoso, Descartado, Suspendido, lista de
    lesionados, PUP. En un partido terminado: «No jugaron» (inactivos con motivo), mientras el proveedor los conserve.
  - Tocar a un jugador abre su ficha: edad, estatura y peso en métrico, experiencia, universidad, lo que hizo en el
    partido y su temporada.
- **Previa** (pestañas Previa · Alineaciones · Tabla · Historial): Predicciones (¿quién gana?, ¿más de N puntos?,
  ¿qué mariscal lanza más yardas?), hacia dónde se inclina (probabilidad, ventaja esperada, puntos esperados contra
  el promedio de la liga, marcador que sugiere, yardas por pase esperadas de cada mariscal y candidatos a anotar con
  su probabilidad; nunca se nombra una casa), cómo llegan (récord, lugar, últimos 5, visita/casa, descanso con aviso
  de semana corta, diferencia de balones, 3.ª oportunidad, zona roja), ataque contra defensa (lo que produce una
  ofensiva y lo que permite la defensiva rival, con su lugar entre los 32), bajas y dudas, últimos enfrentamientos.
  La campana sigue solo ese partido; 🏟️ abre el Modo Estadio del partido.
- **Historial**: enfrentamientos anteriores con su marcador global y los últimos cinco de cada equipo.
- **Perfiles** (misma estructura que fútbol y NBA: encabezado, seguir, cifras y pestañas):
  - **Equipo** — Resumen · Partidos · Plantilla · Tabla. Resumen: último y próximo partido, forma, su división con la
    línea de postemporada («Hoy sería campeón de división», «A 1 juego del último comodín»), líderes del equipo,
    ofensiva y defensiva por partido con su lugar entre los 32 (barra llena = 1.º), puntos por cuarto e información
    (estadio, récords en casa, visita, división y conferencia, semana de descanso). Partidos: calendario completo.
    Plantilla: organigrama (el mismo de Alineaciones, con el reporte de lesiones del próximo partido) o plantel
    completo por grupo con edad, experiencia y número.
  - **Jugador** — Resumen · Estadísticas · Partidos · Trayectoria. Lo que se muestra cambia con la posición (mariscal,
    corredor, receptor o ala cerrada, defensivo, pateador, despejador). Resumen: aviso de lesión si está en el
    reporte, temporada con su lugar en la NFL, su lugar en el equipo (Titular / 2.º y qué parte de las yardas aporta),
    últimos 5 partidos, dónde rinde más (casa, visita, victorias, derrotas, últimos 3), mejores marcas y datos
    personales. Estadísticas: todo por faceta; el pateador, con goles de campo por distancia intento por intento.
    Trayectoria: la temporada en curso y las tres anteriores, con el equipo de cada una.
  - **Liga** — Clasificación · Partidos · Líderes · Equipos. Clasificación con «Si la temporada terminara hoy» (quién
    descansa, cruces de comodines y los tres siguientes con su distancia). Líderes en ocho categorías. Seguir la liga
    solo la fija arriba, como las demás ligas.
  - Se llega desde el partido (escudos y título), la tabla, la ficha del jugador («Ver perfil») y la franja de la liga
    en el inicio. Seguir desde un perfil no muestra aviso emergente.
- **Botón «↩ Hoy» en todos los deportes** (pedido del dueño, 2-dic-2026): en NFL vuelve a la semana en curso y en Motor
  al Gran Premio de la semana; aparece en cuanto sales de ellos. Queda como regla en `MULTIDEPORTE_GUIA.md`, junto con
  la **lista de comprobación** que todo deporte debe cumplir.
- **Barra inferior siempre visible y título que abre la liga** (pedido del dueño, 2-dic-2026; todos los deportes): la
  barra de pestañas se queda en partidos, Grandes Premios, perfiles y notificaciones, y la primera pestaña regresa al
  inicio del deporte. El título del detalle abre la liga: en Motor, «🏎️ Fórmula 1 · Ronda 23 de 23» lleva al campeonato.
- **Lo común, ya con NFL**: sus partidos entran en Favoritos (los de tus equipos y los que sigues con la campana, con
  «NFL · Semana 13» y el chip de Modo Estadio); en Siguiendo tiene su chip, los 32 equipos, jugadores, la liga (con
  pin) y los partidos sueltos; y tiene sus notificaciones: recordatorio, inactivos confirmados, inicio, anotaciones,
  cierre apretado (8 puntos o menos en el último cuarto), final y jugador seguido, más la fila de Modo Estadio.
- **Estadísticas**: de dónde vinieron las yardas (pase y carrera), oportunidades intento por intento (3.ª, 4.ª y zona
  roja), posesión, **cómo terminaron sus series** (lo deducimos: touchdowns, goles de campo, fallados, despejes,
  pérdidas, 4.ª fallada y fin de tiempo; cuadra con el total de series del proveedor) y comparativas de ataque y de
  defensa y disciplina.
- **Tabla**: AFC, NFC y divisiones, con los siete que hoy irían a postemporada.
- **Vocabulario**: primeros y diez, 3.ª oportunidad, zona roja, capturas, tacleadas, despejes, gol de campo, punto
  extra, balón perdido, mariscal de campo, corredor, receptor, ala cerrada, apoyador, esquinero, profundo.

### NFL: pendientes
- [ ] Revisión de los pasos 1 y 2 con el dueño.
- [x] Previa del partido, organigrama, reporte de lesiones e historial entre equipos (en el prototipo).
- [x] Medir el vivo (Chiefs en Rams, jueves 3-dic) y, con esas lecturas, armar el índice de presión verdadero y la
      pestaña En vivo (en el prototipo; por revisar con el dueño). Resultado en «NFL: medición del vivo».
- [ ] **Por decidir con el dueño:** el aviso «Inactivos confirmados». El proveedor no entregó los inactivos ni antes,
      ni durante, ni después del partido medido; tal como está, ese aviso no tiene de dónde salir.
- [ ] Medir un domingo con varios partidos a la vez (una sola consulta por fecha) y un partido con tiempo extra: no
      tocó ver los estados `OT` y `AOT` en vivo.
- [x] Perfiles de equipo, jugador y liga (en el prototipo; por revisar con el dueño).
- [x] Favoritos, Siguiendo, notificaciones y Modo Estadio para NFL (en el prototipo).
- [ ] Postemporada (cuadro real cuando el proveedor ponga los equipos y el Super Bowl) y vista de fuera de temporada.
- [ ] Búsqueda dentro de NFL y calendario de la temporada (hoy son un aviso, igual que en los demás deportes).
- [ ] Backend `af_*`: calendario, lector en vivo con las reglas de «NFL: medición del vivo», guardar cada lectura de
      estadísticas y las bajas de cada semana.

### NFL: medición del vivo (Chiefs en Rams, 3-dic-2026)
Un partido seguido de principio a fin: el marcador cada 15 s, las anotaciones y las estadísticas de equipo cada 30 s y
las de jugadores cada 60 s (unas 1,800 llamadas en total, ningún error del proveedor). Datos en
`docs/prototipos/f1/mediciones/nfl_21692.tar.gz`; `nfl_vivo.py informe` repite el análisis.
- **Estados vistos**: `NS`, `Q1`, `Q2`, `HT`, `Q3`, `Q4` y `FT`. No hay estado entre cuartos. No tocó tiempo extra
  (`OT`, `AOT`) ni partido suspendido.
- **El reloj** (`timer`) es el tiempo que queda en el cuarto («8:36»); en el medio tiempo y al final viene vacío. Nunca
  retrocedió. La primera lectura en juego llegó 5 minutos después de la hora del calendario.
- **Cada cuánto cambia**: avanza a saltos, no jugada por jugada. Hubo 45 cambios de reloj o marcador en 2 h 48 min: lo
  normal son 2 minutos entre uno y otro, pero 9 veces pasaron más de 5 minutos y 4 veces más de 8 (el peor, 16 minutos
  en pleno segundo cuarto). Al cierre del primer tiempo actualizó casi cada minuto.
- **El marcador casi siempre llega con la anotación**: en 4 de 6 anotaciones el reloj de esa lectura era el de la
  jugada; otra cayó dentro del hueco de 16 minutos y se supo cuando el reloj ya iba 1:46 más adelante, y la última
  llegó junto con el medio tiempo. La anotación aparece en la lista a la vez o hasta 15 s después.
- **El touchdown llega en dos partes**: primero sube el total 6 puntos y el punto extra o la conversión llega de 3 a 4
  minutos después. La casilla del cuarto puede esperar a esa segunda parte (el total decía 15 y las casillas sumaban 9),
  y la jugada puede no estar en la lista hasta entonces (4 min 15 s en el touchdown con conversión de 2 puntos). Al
  revés también pasó: la jugada llegó ya con su punto extra (7) cuando el total decía 6.
- **Estadísticas de equipo**: completas y en vivo (jugadas, yardas, primeros y diez, series, posesión, 3.ª y 4.ª
  oportunidad, zona roja, castigos, pérdidas, capturas). Cambian con el mismo ritmo que el reloj y suelen llegar unos
  segundos después de él. El número de series sube cuando el equipo toma el balón: con eso se sabe quién lo tiene.
- **Estadísticas de jugadores**: mismo ritmo; a veces van una actualización atrás de las de equipo.
- **Medio tiempo**: `HT` llegó junto con la última anotación de la mitad; el tercer cuarto no se anunció hasta su
  primera anotación, 23 minutos después.
- **Final**: `FT` llegó con el reloj en vacío; un segundo después cambiaron por última vez las estadísticas de equipo y
  a los 30 s las de jugadores. En los 10 minutos siguientes no hubo correcciones.
- **Reporte de lesiones**: el de los Chiefs estaba desde antes; el de los Rams venía vacío 1 h 45 min antes del inicio
  y se llenó 50 minutos antes. **Los inactivos del partido no llegaron nunca** (ni 90 minutos antes, ni durante, ni
  después); el reporte no cambió en todo el partido.
- **Momios**: 8 casas antes del inicio; no se siguieron durante el juego.
- **No se pudo medir** el retraso real contra la transmisión: no hay otra fuente permitida con qué comparar.
- **Sigue sin dar** en vivo: jugada por jugada, oportunidad y yardas por avanzar, yarda del balón ni quién tiene la
  posesión (se deduce del número de series).

Reglas para el servidor (`af_*`), salidas de la medición:
- Consultar cada 30 s basta; con varios partidos a la vez, una sola consulta por fecha trae marcador y reloj de todos,
  y el detalle se pide solo del partido que cambió.
- **Guardar cada lectura** de estadísticas de equipo con su reloj: de ahí salen la onda de presión y las yardas por
  cuarto, que el proveedor no da después.
- El marcador es el mayor entre el total y el de la última anotación de la lista; las casillas por cuarto se completan
  con lo que falte en el cuarto en curso.
- Si el total subió y la jugada aún no está en la lista, se anota «Touchdown» o «Gol de campo» sin detalle y se
  completa cuando llegue. El aviso de anotación sale con el total, no espera a la lista.
- Decir en pantalla hace cuánto llegó el último dato.

### NFL: paso 5, en vivo (4-dic-2026; por confirmar con el dueño)
Código: bloque «Partido en vivo» de `nfl.js`, `nfl_vivo.py` (pasa la medición a `proto/nfl.json`, clave `L`) y `nfl.css`.
- **Muestra con el partido real**: momentos «Jue 3 dic · NFL en vivo», «NFL, a segundos de una anotación» y «NFL, al
  terminar». Chiefs en Rams se vuelve a jugar lectura por lectura, con sus pausas, mientras corre el reloj del prototipo.
- **En el inicio y en Favoritos**: tarjeta con el marcador, «3C · 4:52» y el destello de anotación (la misma pieza
  que el gol de fútbol).
- **En el partido**: encabezado «EN VIVO · 3C · 4:52», marcador por cuarto con el cuarto en curso marcado, y la
  primera pestaña pasa a llamarse **En vivo**, con los bloques en este orden:
  1. **«Índice de presión»**: la onda, igual que la de fútbol (visita arriba, local abajo, línea de «ahora», marcas de
     touchdown y gol de campo, cuartos y medio tiempo). Por cada minuto de reloj: yardas ÷ 10, primer y diez = 1.5,
     llegada a zona roja = 3, captura = 2 y balón recuperado = 4; lo que cambió entre dos lecturas se reparte entre los
     minutos de reloj que pasaron, y la diferencia entre los dos equipos se suaviza con los minutos vecinos. Debajo, la
     barra «Dominio del partido», la frase de quién aprieta en los últimos minutos y «Frente por frente».
  2. **«Serie en curso»**: quién tiene el balón y qué lleva (jugadas, yardas, primeros y diez, tiempo, «en zona
     roja») y hace cuánto llegó el último dato. Si acaba de anotar, dice «Última serie · terminó en touchdown».
  3. Anotaciones por cuarto y flujo del partido hasta el minuto en curso.
  4. Figuras «hasta ahora».
  5. **«Tabla en vivo»**: la división de cada equipo con el marcador de ahora y la frase de quién sube o baja.
- **Estadísticas** en vivo, más **«Yardas por cuarto»** (solo existe para partidos medidos). **Alineaciones** con lo
  que lleva cada jugador. **Tabla** con punto rojo en los equipos que están jugando y el aviso de tabla en vivo.
- Empatados en pleno juego, la tabla y las marcas no se mueven; solo cuenta el empate si así termina.
- **Al terminar**, el partido queda como cualquier terminado y conserva su onda en el Resumen. Los partidos que no se
  siguieron en vivo muestran «Dominio del partido» y la nota «Sin la onda minuto a minuto».
- **Se dice en pantalla** que las cifras llegan cada pocos minutos y no jugada por jugada.
- **Queda por ver con el dueño**: el nombre y el peso de cada cosa en la onda; qué hacer con el aviso de inactivos.

### Después de NBA
- [ ] F1: fin de semana de Gran Premio (prácticas, clasificación, carrera, campeonatos).
- [x] NFL: navegación por semana; cancha con figuras de la ofensiva; línea de anotaciones (en el prototipo; ver «NFL»).
- [x] Béisbol: inventario del proveedor hecho y vivo medido (ver «Béisbol» abajo). Sin alineaciones (decisión del dueño).

### Béisbol: lo que entrega el proveedor (verificado el 2-dic-2026, plan Pro)
Código: `docs/prototipos/f1/bb_fetch.py` (descarga), `bb_medir.py` (medidor del vivo) y `bb_api.tar.gz` (respuestas
guardadas). Revisados 62 mil juegos: MLB 2010-2027 y LMB 2008-2026.
- **Plan**: Pro activo hasta el 2-ene-2027. Son **7,500 llamadas al día** (no por hora) y 300 por minuto. El inventario
  completo con historial costó ~200 llamadas.
- **El proveedor de béisbol solo tiene siete consultas**: `leagues`, `teams`, `teams/statistics`, `standings`, `games`,
  `games/h2h` y `odds`. Todo lo demás responde «This endpoint do not exist»: jugadores, planteles, alineaciones,
  estadísticas por juego, jugadas, lesiones, estadios.
- **Ligas**: MLB = 1, LMB = 21, pretemporada de MLB = 71 (liga aparte desde 2025; antes venía mezclada con la temporada).
  La Liga Mexicana del Pacífico (22) está en curso: sirvió para medir el vivo y desde el 5-dic-2026 es liga completa
  en la app (ver «Béisbol: Liga Mexicana del Pacífico como liga completa»). En total, 77 ligas.
- **Juego** (`games?league=&season=`, una llamada trae la temporada: 2,471 de MLB, 1,003 de LMB; `games?date=` trae
  todas las ligas del día): fecha y hora, estado, equipos con logo, **carreras por entrada (1 a 9)**, **hits**,
  **errores** y total de cada equipo. Nada más. El juego de la captura de la competencia (Diamondbacks 5, Rockies 3,
  23-sep) coincide entrada por entrada, hits y errores.
- **Estados vistos**: `NS`, `FT`, `POST` (pospuesto), `CANC`, `ABD` (suspendido). En vivo, según la documentación,
  `IN1`…`IN9`: **falta medirlo** (ver abajo).
- **Tabla** (`standings`): ganados, perdidos, porcentaje, carreras a favor y en contra, últimos 5 y grupo (liga y
  división). **MLB 2026 llega hoy con todo en ceros** (la reiniciaron al cargar 2027) y **LMB no tiene tabla desde 2024**.
  Se calcula con los juegos: sale idéntica a la de la competencia (Rays 98-64, Yankees 93-68, Red Sox 87-75…).
- **Estadísticas de equipo** (`teams/statistics`): juegos, ganados y perdidos y carreras a favor y en contra, en casa,
  de visita y total; con `date=` da el corte a esa fecha. Mezcla temporada regular y postemporada. Nada de bateo ni pitcheo.
- **Historial entre dos equipos** (`games/h2h`): desde 2010, incluye los juegos por jugar de 2027.
- **Momios**: ganador, línea de carreras (±1.5), total de carreras, primeras 5 entradas, 1.ª entrada, entradas extra y
  total por equipo, de 5 a 9 casas. **Solo aparecen el día del juego y se borran a la semana**; no todos los juegos
  traen. La lista de mercados incluye los de jugador (ponches del abridor, hits, jonrones), pero ninguna liga en curso
  los trae: hay que verlo con MLB en la pretemporada (19-feb-2027).
- **Calendario 2027 de MLB ya cargado**: pretemporada del 19-feb al 18-mar (408 juegos) y temporada desde el 25-mar
  (2,108 juegos, hasta el 2-sep; falta septiembre). LMB 2027 aún no está.
- **No da** (y la competencia sí lo muestra, con otro proveedor): alineación y orden al bat, abridores, relevistas,
  pitcher ganador, perdedor y salvamento, cualquier estadística de jugador, fotos, jonrones, dobles, triples, carreras
  impulsadas, bases por bolas, ponches, dejados en base, jugada por jugada, outs, corredores en base, conteo, estadio,
  asistencia, ampáyers, clima y canal de TV.
- **Cuidado con**:
  - **Las entradas extra vienen sumadas en una sola casilla** (`extra`): se sabe cuántas carreras, no en qué entrada ni
    cuántas entradas se jugaron (211 juegos de MLB 2026).
  - **Postemporada mal etiquetada**: en MLB la ronda de comodines y la Serie Mundial llegan las dos como «Final», las
    series divisionales como «Quarter-finals» y las de campeonato como «Semi-finals»; el Juego de Estrellas también es
    «Final» (equipos «American League» y «National League»). En LMB las dos primeras rondas son «Quarter-finals». No hay
    serie ni número de juego: se deducen de fechas y cruces.
  - **Juegos fantasma**: terminados (`FT`) sin marcador. Uno en MLB (Marlins en Braves, 14-abr, en realidad no se jugó)
    y cuatro en la postemporada de LMB (Puebla–Diablos y Oaxaca–Tabasco, 20 y 21-ago): la serie Puebla–Diablos queda 2-2
    y falta el resultado que la definió.
  - **Hits y errores vacíos** en 38 juegos de MLB 2026 (casi todos de la semana inaugural) y 38 de LMB (primera ronda de
    postemporada). De 2013 a 2025 están completos; 2010-2012 traen muchos huecos.
  - **Hora 00:00** en 21 juegos de MLB (casi toda la postemporada) y 120 de LMB: hora redonda o provisional.
  - Fechas en UTC: un juego de noche cae en el día siguiente. Se pide con `timezone=` o se convierte.
  - Juegos de 7 entradas en LMB (97, dobles carteleras) y juegos recortados por lluvia: las entradas no jugadas llegan vacías.
    El local que no batea en la 9.ª baja también llega vacío (se dibuja «X»).
  - **Nombres de LMB**: llegan por ciudad («Mexico», «Jalisco», «Laguna», «Dos Laredos»); Diablos Rojos es «Mexico» en la
    lista de equipos y «Diablos Rojos» en los juegos (mismo id 287), y su logo es un JPG sin transparencia. Hace falta
    tabla propia de nombres (Diablos Rojos del México, Charros de Jalisco…), zona (Norte/Sur), estadio y colores.
  - **Logos de LMB**: cinco de veinte no sirven. León y Oaxaca traen la imagen de relleno «image not available», Durango
    no existe (error 404), Querétaro llega vacío y «Mexico» (Diablos Rojos) trae el de la selección nacional. Se dibujan
    sus siglas con su color. Saltillo y Yucatán llegan con fondo. Los de MLB están completos.
  - **Equipos con otro id en temporadas anteriores**: Oakland Athletics (26 → 963), Generales de Durango (284 → 933) y
    Bravos de León (286 → 844). Se unen para el historial.
  - En MLB, «Athletics» sin ciudad y «St.Louis Cardinals» sin espacio. Sin estadio ni división en el equipo: tabla propia.
  - `games?team=` sin liga mezcla temporada, pretemporada y amistosos.

### Béisbol: qué se puede hacer de verdad (propuesta, por confirmar con el dueño)
- **No hay nada de jugadores.** Con la regla de «solo API-Sports y dibujos propios» **no se puede** mostrar orden al bat,
  abridores ni relevistas, ni perfiles de jugador. **Decisión del dueño (2-dic-2026): se dejan fuera y se dice en
  pantalla** («Sin alineaciones. Nuestro proveedor de datos no entrega…»). No hay pestaña Alineaciones ni perfil de
  jugador en béisbol. Queda por revisar en la pretemporada si los momios de jugador de MLB traen al abridor probable.
  La fuente pública de MLB no permite uso comercial (mismo caso que OpenF1); un segundo proveedor sería otra decisión.
- **Lo que sí sale de los juegos (cálculo propio, datos del proveedor)**: tabla a cualquier fecha con juegos de
  diferencia, comodines y número mágico; series (ganada, perdida, barrida), que es como se lee el béisbol; cuadro de
  postemporada con el marcador de cada serie; pizarra por entradas; flujo del juego por media entrada; remontadas,
  entradas grandes, blanqueadas, juegos de una carrera, dejados en el terreno y entradas extra; en qué entradas anota y
  recibe cada equipo; récord cuando anota primero y cuando llega ganando o perdiendo a la 7.ª (lectura indirecta del
  bullpen); hits y errores por juego con su lugar en la liga; carreras por hit; evolución de la temporada (juegos sobre
  .500), por mes, casa y visita, contra cada rival y rachas.
- **Probabilidad de ganar entrada por entrada**: con 37,508 juegos de MLB 2013-2026 del propio proveedor se calcula
  cuánto gana un equipo según la entrada y la ventaja (local arriba por 1 tras la 7.ª: 79 %; tras la 8.ª: 87 %). Sirve
  para cualquier juego terminado. Es una onda en el tiempo, pero mide el marcador, no la presión: se llamaría «Flujo del
  juego» o «Probabilidad de ganar».
- **Índice de presión (la onda)**: solo es posible en vivo, guardando cada lectura: en cada media entrada, hits,
  carreras, errores del rival y cuánto duró. **Medido el 2-dic-2026 (ver «medición del vivo» abajo): sí se puede, por
  media entrada.** En el prototipo se llama «Ofensiva por entrada» hasta que el dueño decida el nombre. Para juegos
  pasados no hay forma: el proveedor no da hits por entrada.
- **Medir el vivo**: `bb_medir.py` consulta todos los juegos del día cada 15 s con una sola llamada (~240 por hora).
  MLB y LMB vuelven en 2027 (pretemporada 19-feb, temporada 25-mar; LMB en abril). Antes se puede medir con la Liga
  Mexicana del Pacífico (mismo proveedor y mismo formato): hay juegos casi todas las noches desde las 20:05 de la
  Ciudad de México, y con las ligas de Dominicana, Venezuela y Puerto Rico desde las 17:00.
- **Fuera de temporada** (hoy): MLB terminó el 28-oct (Brewers campeones, 4-1 sobre Rays) y LMB el 15-sep (Toros de
  Tijuana, 4-2 sobre Tabasco). La vista abre en el resumen de la temporada y «Lo que sigue» con las fechas de 2027.

### Béisbol: decisiones de diseño en el prototipo (primer avance, 2-dic-2026; por confirmar con el dueño)
Código: `docs/prototipos/f1/bb.js`, `bb.css`, `bb_prep.py`. En el prototipo se entra por el título → Béisbol.
- **Inicio por día**, con el mismo `DateNavigator`; una sección por liga y etapa («MLB · Serie Mundial», «LMB · Temporada
  regular») que abre la liga. El calendario se centra en el día elegido, porque fuera de temporada los días con juegos
  quedan a meses de hoy; el ícono de calendario ofrece las fechas clave. «↩ Hoy» a 3 días o más.
- **La tarjeta dice cómo va la serie** («Juego 2 de 3 · Serie 1–1», «Juego 5 · Brewers gana la serie 4–1»): el béisbol
  se lee por series. Las series las deducimos (juegos seguidos contra el mismo rival en la misma casa).
- **Fuera de temporada** (entre el último juego y el día inaugural): el día de hoy muestra, por liga, campeón, la serie
  final juego por juego, cuatro cifras de la temporada, accesos a postemporada, tabla y números, y «lo que sigue»
  (pretemporada y día inaugural con cuenta de días; en LMB, «calendario sin publicar»). Arriba, los saltos al último y
  al próximo día con juegos.
- **Juego terminado**: pestañas Resumen · Estadísticas · Tabla · Historial (sin Alineaciones).
  - Encabezado con la **pizarra por entradas** (C, H, E; «X» cuando el local no bateó; «EE» para las entradas extra,
    que el proveedor junta) y la línea de la serie.
  - Resumen: el juego en una línea (dejado en el terreno, entradas extra, blanqueada, remontada, paliza, racimo, nunca
    estuvo abajo), **flujo del juego** (probabilidad de ganar media entrada por media entrada, con las carreras
    marcadas; al tocar, el marcador en ese momento), la entrada que lo movió, quién mandó en el marcador, carreras por
    entrada (visitante arriba, local abajo), carreras-hits-errores con carreras por hit, la serie completa y la información.
  - Estadísticas: en qué tramo anotaron (1.ª-3.ª, 4.ª-6.ª, 7.ª-9.ª, extra), cada equipo contra su promedio de la
    temporada, y qué tan común fue el marcador (cuántas veces se repitió en la temporada).
  - Historial: serie de la temporada, marca desde 2010, juegos de la temporada y anteriores, y los últimos 5 de cada uno.
- **Tabla calculada**: MLB por liga (tres campeones de división y tres comodines, con juegos de diferencia respecto al
  último comodín) o por divisiones; LMB por zona con los seis clasificados.
- **Liga**: Clasificación · Postemporada · Números · Equipos. El cuadro de postemporada va serie por serie con cada
  juego; «Números» resume la temporada (carreras y hits por juego, gana el local, juegos de una carrera, gana quien
  anota primero, extras, blanqueadas, dejados en el terreno, en qué entrada cae la carrera) y los mejores equipos en
  ocho rubros. Sin líderes individuales.
- **Tablas propias** (`bb_prep.py`, se revisan cada año): abreviatura, apodo, colores, división, ciudad y estadio de MLB;
  nombre completo, apodo, zona, ciudad y colores (aproximados) de LMB. Solo MLB muestra estadio.
- **Probabilidad de ganar**: tabla por entrada y ventaja con 39,607 juegos de MLB (2010-2026) y 14,909 de LMB
  (2009-2026); en juegos de 7 entradas, la 7.ª pesa como la 9.ª.
- Números con punto decimal y coma de miles, como se usa en México.
- **Confirmado por el dueño (2-dic-2026):** la línea de la serie en cada tarjeta y el nombre «Flujo del juego».

### Béisbol: paso 3, previa y perfil de equipo (2-dic-2026; por confirmar con el dueño)
- **Todo se calcula a la hora del prototipo**: lo que aún no se juega no cuenta ni muestra su resultado (tabla, series,
  rachas, cuadro). Un juego se da por terminado tres horas después de empezar. Los juegos futuros de postemporada solo
  aparecen cuando su serie ya se conoce, y solo el siguiente por jugar.
- **Momento nuevo en el prototipo**: «Sáb 15 ago · béisbol en temporada» (MLB en temporada regular y LMB en el Primer
  Playoff). Es la única adición a los controles compartidos; los demás deportes siguen funcionando en esa fecha.
- **Previa** (pestañas Previa · Tabla · Historial): Predicciones (¿quién gana?, ¿más de N carreras?, ¿habrá carrera en
  la primera entrada?), hacia dónde se inclina, la serie juego por juego, cómo llegan (récord, lugar, últimos 5 y 10,
  racha, visita/casa, juegos de una carrera con su lugar en la liga, descanso), ataque contra pitcheo, en qué entradas
  hace daño cada uno (mapa de calor), últimos enfrentamientos, información y «Seguir solo este juego». Campana y 🏟️ en
  el encabezado. Para un juego de la temporada siguiente, «Cómo terminaron 2026».
- **«Hacia dónde se inclina» sin momios** (aprobado por el dueño, 2-dic-2026: se deja el cálculo propio mientras no
  haya momios): hoy no existe ningún momio de MLB ni de LMB (solo salen el día del juego).
  Mientras no haya, se muestra un **cálculo propio** y se dice: probabilidad con el récord de cada equipo y la ventaja
  de local, y carreras esperadas con lo que anota uno y permite el otro. Cuando haya momios, el bloque es su lectura:
  probabilidad, carreras esperadas contra el promedio de la liga, marcador que sugiere, gana por 2 o más, al frente tras
  5 entradas, carrera en la 1.ª entrada y entradas extra. `bb_prep.py` ya los lee (probado con la LMP).
  - Cuidado: en la línea de carreras el proveedor escribe la línea siempre desde el local («Home -1.5» contra
    «Away -1.5» significa local −1.5 contra visitante +1.5).
- **Perfil de equipo** — Resumen · Juegos · Números · Tabla. Sin Plantilla y **sin nota que lo explique** (decisión del
  dueño, 2-dic-2026: es innecesaria). La nota «Sin alineaciones» se queda solo en el juego.
  - Resumen: último y próximo juego, su postemporada serie por serie, forma (últimos 10), **la temporada juego a juego**
    (juegos sobre o bajo .500), su lugar en la tabla con la línea de clasificación, carreras por entrada a favor y en
    contra, ataque y pitcheo con su lugar en la liga, y «cuando el juego se aprieta» (una carrera, extras, ganando o
    perdiendo después de la 7.ª, remontadas, ventajas perdidas, dejados en el terreno) e información.
  - Juegos: por mes, agrupados por serie con su resultado («ganó la serie 2–1»).
  - Números: récord que sugieren sus carreras (pitagórico), rachas, series ganadas, perdidas, divididas y barridas, mes
    a mes, dónde y contra quién (casa, visita, división, liga, interligas, cuando anota primero), cuántas carreras
    anota y contra sus rivales de división.
- **Liga en temporada**: Postemporada muestra «así quedarían los cruces si terminara hoy» y, si ya empezó, las series en
  curso. **No hay perfil de jugador en béisbol** (motivo: el proveedor no entrega jugadores).

### Béisbol: pendientes
- [x] Inventario del proveedor con datos reales.
- [x] Decisión del dueño sobre alineaciones y jugadores: fuera, y se dice en pantalla.
- [x] Medir el vivo con la LMP (2-dic-2026, cinco juegos completos; resultado en «medición del vivo» abajo).
- [ ] **Decisión del dueño: nombre de la onda en vivo.** Hoy dice «Ofensiva por entrada». Existe por media entrada
      (hits, errores del rival y carreras), no por turno al bat. Recomendación: llamarla «Índice de presión», como en
      los demás deportes, con la nota de que se mueve cada media entrada.
- [x] Primer avance del prototipo: inicio por día, fuera de temporada, juego terminado, tabla, historial y liga.
- [x] Paso 3: perfil de equipo y previa completa (Predicciones, hacia dónde se inclina, Modo Estadio del juego).
- [x] Paso 4: Favoritos, Siguiendo, notificaciones y Modo Estadio desde los ajustes (ver abajo).
- [x] Búsqueda dentro de béisbol (ver abajo).
- [x] Paso 5: En vivo, con la muestra de la medición (ver abajo).
- [x] LMP como liga completa en el prototipo (5-dic-2026; ver su sección abajo).
- [x] LMP: temporadas anteriores en el selector de temporada, de 2019-20 a 2025-26 (5-dic-2026). Las de 2013-14 a
      2018-19 no se pueden armar: al proveedor le faltan juegos.
- [ ] LMP: cuadro real de playoffs cuando el proveedor publique los juegos de enero (hoy se ven los cruces proyectados).
- [ ] Servidor `bb_*` (lista abajo). Sin él no hay onda: el proveedor no guarda hits por entrada.
- [ ] Ver la lectura de momios con un juego real de MLB o LMB en cuanto el proveedor los publique (temporada 2027).
- [ ] Revisar en la pretemporada (19-feb-2027) si los momios de MLB traen mercados de jugador.

### Béisbol: paso 4, lo común (2-dic-2026; por confirmar con el dueño)
- **Favoritos**: entran los juegos de los equipos que sigues y los que sigues con la campana, con «MLB · Temporada
  regular» o «LMB · Primer Playoff», la línea de la serie y el chip de Modo Estadio; abajo, la fila de Béisbol («17 juegos
  hoy», «Fuera de temporada · campeón Brewers»). En el prototipo, de ejemplo, se siguen Dodgers, Diablos Rojos y la LMB.
- **Siguiendo**: chip de Béisbol con Equipos, Ligas (MLB y LMB, con pin y sin campana) y «Solo un evento»; sugeridos en
  dos carruseles, «Equipos de la MLB» y «Equipos de la LMB». **No hay jugadores.** Un juego seguido con la campana se
  guarda junto a lo demás que sigues y se quita solo al terminar.
- **Notificaciones de béisbol**: recordatorio (5, 15 o 30 min), inicio del juego, **cada carrera (apagado de inicio:
  pueden ser muchas)**, cambio de ventaja (un equipo toma la delantera o empata), cierre apretado (empate o una carrera de
  diferencia desde la 8.ª), entradas extra y final (con la pizarra y cómo queda la serie), más la fila de Modo Estadio.
  Sin avisos de jugadores. Todo sale del marcador por entrada, que es lo que da el proveedor.
- **Correcciones pedidas por el dueño (2-dic-2026)**:
  - Al votar en Predicciones, el carrusel se queda en su tarjeta (antes regresaba a la primera). Aplica a NFL, Motor y
    béisbol: el arreglo está en el cascarón (`app.js`).
  - Pestañas de equipo y liga de béisbol con ancho según su texto, para que no se vean cargadas a la izquierda.
  - **NFL**: las celdas del selector de semanas se encimaban con nombres largos («Salón de la Fama», «Pretemporada 1»);
    ahora cada celda crece con su texto (`nfl.css`, una línea).
  - Cuenta regresiva corta en la previa cuando faltan más de dos días («en 114 días»): la larga se encimaba con los nombres.
- **Búsqueda dentro de béisbol** (regla ya decidida: dentro de un deporte se busca solo en ese deporte): la lupa abre
  un buscador de equipos y ligas por nombre, apodo, ciudad, siglas, estadio, liga o zona («tijuana», «nyy», «zona sur»).
  Sin texto muestra lo que sigues, populares y ligas; con texto, lo que sigues sale primero. Desde cada fila se sigue o
  se abre el perfil. Sin jugadores. Es la primera búsqueda que funciona en el prototipo; en los demás deportes sigue
  siendo un aviso.
- **Lista de comprobación de béisbol**: cumplida, con el vivo incluido (la onda como primer bloque y el destello del
  marcador). Falta solo que el dueño decida el nombre de la onda. No aplican alineaciones ni perfil de jugador: el
  proveedor no entrega jugadores.

### Béisbol: medición del vivo (LMP, 2-dic-2026)
Cinco juegos de la Liga Mexicana del Pacífico seguidos de principio a fin cada 15 s (2,656 llamadas, ningún error del
proveedor). Datos en `docs/prototipos/f1/mediciones/bb_lmp_1202.tar.gz`. MLB y LMB usan la misma consulta y el mismo formato.
- **Estados**: `NS`, `IN1`…`IN9` y `FT`. No hay estado para la parte alta o baja, ni para entradas extra, ni para lluvia
  (no tocó ningún juego suspendido).
- **Parte alta y baja sí se distinguen**, por las casillas: al empezar la entrada N llega el estado `INn` y se llena con
  0 la casilla N del visitante; la casilla N del local se llena cuando empieza la baja. Si el local tiene menos casillas
  que el visitante, es la parte alta.
- **Carreras, hits y errores suben durante la entrada**, no al cerrarla. Con eso se arma la onda por media entrada.
- **Cada cuánto cambia**: un juego cambia cada 2 a 6 minutos (mediana 4; mínimo 30 s). No es jugada por jugada. Una
  media entrada dura 9 minutos de mediana (de 3 a 29). Consultar cada 30 s basta: una sola llamada trae todos los
  juegos del día (unas 2,900 llamadas al día, de 7,500).
- **Hits que llegan tarde**: 34 de 86 hits llegaron cuando ya bateaba el otro equipo, casi siempre en los primeros
  5 minutos tras el cambio. Regla: un hit del equipo que no batea se anota en su turno anterior. Con las carreras no hay
  duda: la casilla dice la entrada.
- **Copias viejas**: 33 veces el proveedor sirvió entre 30 s y 3 min una respuesta atrasada (hits, casillas o estado
  retroceden y luego vuelven; una vez `FT` regresó a `IN9`, y en otra liga a `NS`). Suele pasar en varios juegos a la vez.
  El servidor debe ignorar todo retroceso que no dure más de 5 minutos (una corrección real del anotador sí se queda).
- **Final**: `FT` llega unos 8 a 10 minutos después de empezar la última media entrada. Si el local gana sin batear en la
  9.ª, su casilla queda vacía. Un hit llegó 5 minutos después del `FT`.
- **Entradas extra: `FT` no es de fiar.** En Charros en Cañeros el proveedor puso `FT` al acabar la 9.ª con el marcador
  6-6 y siguió moviendo la casilla `extra`: 7-6 a los 3 min y 7-9 a los 16 min (los Cañeros lo dejaron en el terreno).
  No hay estado de entrada extra ni aviso del final. Reglas para el servidor: `FT` con empate es juego en curso; con
  casilla extra, el juego se da por terminado cuando el local va arriba o tras 20 minutos sin cambios. El aviso de
  «Final» no puede salir con el primer `FT` si hubo empate tras la 9.ª.
- **Momios**: no se mueven con el juego en curso (una sola actualización tardía, a los 30 min del inicio, con valores de
  antes del juego). En la LMP aparecieron unos 25 min antes del primer lanzamiento; un juego nunca tuvo.
- **No se pudo medir** el retraso real contra el estadio: no hay otra fuente permitida con qué comparar.
- **Sigue sin dar** en vivo: outs, corredores en base, cuenta, quién lanza y quién batea.

### Béisbol: paso 5, en vivo (3-dic-2026; por confirmar con el dueño)
Código: bloque «En vivo» de `bb.js`, `bb_live_prep.py` (arma `proto/bb_live.json` con la medición) y `bb.css`.
- **Muestra con juegos reales**: en el prototipo, momento «Mié 2 dic, 21:10 · béisbol en vivo (muestra)», con los cinco
  juegos de la LMP reproducidos lectura por lectura y botones para adelantar el reloj. La LMP no está en la app: solo
  sirve de muestra y se dice en pantalla. **(Cambió el 5-dic-2026: la LMP es liga completa y esos cinco juegos son
  juegos reales de su calendario; el momento se llama «béisbol en vivo (LMP)».)**
- **En el inicio**: tarjeta con el marcador, «Alta 5.ª» o «Baja 5.ª», las carreras de la media entrada en curso y el
  destello cuando cae una carrera.
- **En el juego** (pestaña En vivo): franja «Ahora» (media entrada, quién batea y cuánto lleva), pizarra con la casilla
  en curso marcada, y los bloques en este orden:
  1. **«Ofensiva por entrada»** (la onda, primer bloque): por cada media entrada, hit = 1, error del rival = 1 y
     carrera = 2; visitante arriba y local abajo, con «La entrada más pesada» y «Quién ha apretado más». Nombre
     provisional (decisión pendiente del dueño).
  2. **«Probabilidad de ganar · ahora»**: la misma tabla histórica del flujo del juego, aplicada al marcador en curso.
  3. Carreras, hits y errores comparados.
  4. **«Minuto a minuto»**: se arma solo con la diferencia entre lecturas (primer lanzamiento, hits, errores, carreras,
     cierre de cada media entrada y final). Lo que el proveedor anota después del final se marca así.
- **Entradas extra**: se muestran como «Entradas extra» en curso aunque el proveedor diga `FT`; todas van en una casilla.
- **Se dice en pantalla** lo que no hay: outs, corredores, cuenta, lanzador y bateador, y que el marcador se mueve cada
  pocos minutos.
- Al terminar, el juego queda como cualquier juego terminado, con la onda y el minuto a minuto guardados.

### Béisbol: Liga Mexicana del Pacífico como liga completa (pedido del dueño, 5-dic-2026; **diseño aprobado por el dueño el 5-dic-2026**)
Pedido: «Quiero lanzar béisbol en la app ya, con la Liga Mexicana del Pacífico como liga completa (está en temporada),
además de MLB y LMB». Código: `bb_prep.py` (tabla `LMP`), `bb.js` (vueltas, puntos y playoffs), `bb_live_prep.py`,
`ap.js` (bienvenida) y `la.js` (Live Activity). Datos bajados el 5-dic-2026 (unas 35 llamadas de la cuenta de béisbol).

**Cómo se juega la LMP 2026-27 (verificado con la liga):**
- 10 equipos, 68 juegos, **dos vueltas**: la primera del 13-oct al 22-nov y la segunda del 24-nov al 30-dic.
- Cada vuelta **reparte puntos por lugar**: 10, 9, 8, 7, 6, 5.5, 5, 4.5, 4 y 3.5. En la segunda vuelta el récord
  empieza de cero y los puntos se suman.
- **Clasifican los ocho con más puntos** (1 vs 8, 2 vs 7, 3 vs 6, 4 vs 5). Primera ronda, semifinal y Serie Final, todas
  a ganar 4 de 7; el mejor sembrado abre en casa. El campeón va a la Serie del Caribe.
- **Desempates** (regla comprobada con las tablas oficiales de 2019-20 a 2025-26): entre **dos** equipos con el mismo
  porcentaje, quién ganó más juegos entre ellos; entre **tres o más**, carreras anotadas entre permitidas. En la tabla
  general: puntos, luego porcentaje y la misma regla.
- La tabla de la primera vuelta calculada por el prototipo **coincide con la oficial** (Naranjeros 21-14, 10 pts …
  Mayos 9-26, 3.5 pts).

**Lo que da y no da el proveedor para la LMP:**
- Juegos, marcador por entrada, hits y errores, igual que MLB y LMB. **No da las vueltas ni los puntos**: se calculan
  con los juegos y la fecha de corte de la segunda vuelta (`LMP_V2` en `bb_prep.py`; hay que ponerla cada temporada).
- Los playoffs llegan como `Quarter-finals`, `Semi-finals` y `Final` (así vienen de 2013 a 2025).
- **Marca «cancelado» lo que falta más de unos 12 días** y lo pasa a «por jugar» al acercarse la fecha (el 2-dic eran
  75 juegos; el 5-dic, 70). Regla: un cancelado con fecha futura se trata como programado.
- **El número 303 es Charros de Jalisco en la LMB y también en la LMP.** En el prototipo son dos perfiles (303 y
  100303) de un mismo club. El 1013 («Tucson», 2025-26) es la franquicia de Navojoa.
- Borra los momios una semana después del juego: hay que guardarlos el día del juego.
- Historial: 13 temporadas (2013-14 a 2025-26), 4,386 juegos. Con ellos la LMP tiene su propia tabla de probabilidad
  de ganar para el flujo del juego.

**Decisiones de diseño (aprobadas por el dueño, 5-dic-2026: «Apruebo el diseño de la LMP»):**
- **Tercera liga del módulo de béisbol**, no un deporte aparte. La tarjeta de Béisbol dice «MLB, LMB y LMP».
- **Inicio**: primero las ligas que sigues; luego MLB, LMB y LMP. Hoy la LMP sale primera sola porque las otras
  descansan; ellas quedan abajo en una fila compacta «Fuera de temporada» (campeón y cuándo vuelven). El encabezado de
  la sección dice la vuelta: «LMP · Segunda vuelta».
- **Tabla**: tres vistas, `Puntos · 1.ª vuelta · 2.ª vuelta`. Abre en **Puntos**, que es lo que decide quién pasa: récord
  total, puntos de cada vuelta y suma, con la línea de corte en el octavo lugar. Los puntos de una vuelta en curso van
  en cursiva («si terminara hoy»). Cada tabla de vuelta muestra los puntos que da cada lugar.
- **Pestaña «Playoffs»** (en MLB y LMB se sigue llamando «Postemporada»): antes de enero, los cruces como quedarían hoy
  con los puntos de cada uno; después, las series reales. Rondas: «Primera ronda», «Semifinal» y «Serie Final».
- **La temporada se escribe «2026-27»** (invierno), en liga, equipos e historial.
- **Perfil de equipo**: tira con Récord, Tabla general y Puntos; los Números se parten en primera y segunda vuelta.
  Estadios con su nombre oficial, sin patrocinador.
- **Charros de Jalisco, un solo club**: se sigue una vez y vale para sus dos ligas (Favoritos, campana, Modo Estadio y
  Modo Rival). El perfil tiene un selector «LMP · LMB» y en la búsqueda sale una sola vez («LMP y LMB»).
- **Juegos en vivo de la LMP = juegos de verdad**: la medición del 2-dic ya no es una «muestra» aparte. Tienen campana,
  Modo Estadio, botón «Pantalla de bloqueo», Tabla e Historial, y entran en Favoritos.
- **Búsqueda**: equipos de las tres ligas por nombre, apodo, ciudad, siglas o estadio («culiacán», «hmo», «charros»).
- **Bienvenida**: en béisbol, cada equipo lleva su liga debajo del nombre (hay Algodoneros en la LMB y en la LMP) y los
  sugeridos mezclan México y EUA. En el ejemplo del prototipo se sigue a Dodgers, Diablos Rojos y Tomateros.
- **Notificaciones**: las mismas de béisbol (E1 a E8); no hay avisos propios de la LMP.
- **Live Activity**: la muestra de béisbol es ahora un juego real de la LMP (Yaquis en Tomateros, juego 2 de 3). Los
  nombres caben en la tarjeta y en la isla; cuando un nombre pasa de 10 letras (Algodoneros), los dos van con siglas.
- **Antes de que empiece la temporada** (agosto): la tabla no sale en ceros; dice cuándo arranca y cómo se juega.

**Temporadas anteriores de la LMP (pedido del dueño, 5-dic-2026; hecho en el prototipo):**
- Se ofrecen **siete: de 2019-20 a 2025-26** (las de diez equipos), en la pastilla de la temporada del perfil de la
  liga. Cada una abre lo mismo que la temporada en curso: Clasificación (`Puntos · 1.ª vuelta · 2.ª vuelta`), Playoffs
  (campeón y las siete series con cada juego), Números y Equipos, con los nombres de entonces (Sultanes de Monterrey
  hasta 2024-25; «Tucson» en 2025-26, que abre el perfil de los Mayos).
- **Comprobado contra las tablas oficiales:** el récord de cada equipo en cada vuelta, los puntos y el orden de la
  tabla general coinciden en las siete temporadas, y el orden cuadra con los cruces de la primera ronda (1-8, 2-7, 3-6
  y 4-5). El lugar que se guarda en cada vuelta es el oficial; la regla de desempates lo reproduce en 13 de las 14
  tablas (falla un triple empate de la primera vuelta 2019-20).
- **La primera vuelta no siempre dura 35 juegos**: el corte es por fecha y cambia cada año (21-nov-2019, 26-nov-2020,
  11-nov-2021, 20-nov-2022, 23-nov-2023, 21-nov-2024, 23-nov-2025, 22-nov-2026). Está en `LMP_CORTE` (`bbh_prep.py`).
- **Juegos que no se jugaron**: se dice cuántos en cada temporada (51 en 2020-21, por la pandemia). En 2020-21 hay un
  juego que la liga dio por ganado a Águilas (9-0, descalificación de Yaquis, 22-nov-2020): el proveedor lo tiene como
  pospuesto y se agregó a mano.
- **De 2013-14 a 2018-19 no se ofrecen**: al proveedor le faltan unos 46 de los 272 juegos de cada temporada y sin
  ellos no salen las tablas. Además el formato era otro (ocho equipos, seis clasificados y el mejor perdedor). Los
  campeones de esos años sí cuadran con los playoffs que trae el proveedor.
- Código: `bbh_prep.py` (función `lmp`), `bbh.js` y `proto/bbh_lmp_<año>.json`.

**Lo que falta:** el cuadro real de playoffs de 2026-27, en enero.

**Para quien construye la app (corregido en el servidor el 5-dic-2026, commit «LMP como el prototipo»; era: corregir en el servidor de béisbol, `docs/BEISBOL_SERVIDOR.md` sección 5 y
`functions/src/baseball/standings.ts`):**
- **Puntos por lugar**: son 10, 9, 8, 7, 6, 5.5, 5, 4.5, 4 y 3.5 (el servidor tiene 10, 9.5, 9 … 5.5). Con los reales,
  la primera vuelta da exactamente la tabla oficial.
- **Corte de la vuelta**: es por **fecha** (la segunda vuelta empezó el 24-nov-2026), no por número de juego. Guasave y
  Mazatlán jugaron 32 juegos en la primera vuelta (una serie cancelada), así que partir en 1–34 y 35–68 les pasa tres
  juegos de la segunda vuelta a la primera.
- **Desempate dentro de una vuelta**: entre dos equipos, juegos entre ellos; entre tres o más, carreras anotadas
  entre permitidas (comprobado con siete temporadas; ver arriba).
- **Los puntos de una vuelta en curso se muestran** en cursiva («si terminara hoy»); no hay que esperar a que acabe.
- Rondas en pantalla: «Primera ronda», «Semifinal» y «Serie Final»; la pestaña se llama «Playoffs»; la temporada,
  «2026-27».

### Béisbol: pendientes de servidor (`bb_*`)
Código escrito el 5-dic-2026, **sin desplegar** (docs/BEISBOL_SERVIDOR.md).
- [x] Calendario, equipos y tabla calculada una vez al día (la tabla del proveedor llega en ceros; la de LMB no existe).
- [x] Lector en vivo: una llamada cada 30 s mientras haya juegos (`games?date=` trae todos); **guardar cada lectura**.
- [x] Filtro de copias viejas: ignorar retrocesos de estado, casillas, hits, errores o carreras que duren menos de 5 min.
- [x] Armar por media entrada hits, errores, carreras y duración (hit del equipo que no batea → su turno anterior).
- [x] Final en entradas extra: no confiar en `FT` (ver la medición); avisos de «Entradas extra» y «Final» con esa regla.
- [x] Momios: leerlos el día del juego hasta el primer lanzamiento; después no cambian.
- [ ] Repetir la medición con MLB en la pretemporada (19-feb-2027): confirmar que se comporta igual y ver juegos
      suspendidos o pospuestos.
- [ ] **LMP (liga 22), para lanzar**: calendario y equipos; tabla por vuelta y de puntos calculadas (fecha de corte de
      la segunda vuelta por temporada); cancelado con fecha futura = programado; Charros (303) como un solo club en dos
      ligas; guardar los momios el día del juego; nombres de ronda de playoffs.

- **Decisiones del dueño sobre el servidor de béisbol (6-dic-2026, «usa tus recomendaciones»):**
  - LMP (corregido el 5-dic-2026 con los números del prototipo, verificados con la tabla oficial; reemplazan lo que
    había aquí: juegos 1–34 / 35–68 y 10, 9.5 … 5.5): dos vueltas **por fecha** (la segunda empezó el 24-nov-2026; fecha
    por temporada en `LMP_HALF2`), puntos por lugar **10, 9, 8, 7, 6, 5.5, 5, 4.5, 4, 3.5**, también los de la vuelta en
    curso; desempate por porcentaje, juegos entre ellos y carreras anotadas entre permitidas; los 8 con más puntos a
    playoffs (1-8, 2-7, 3-6, 4-5; Primera ronda, Semifinal, Serie Final, al mejor de 7). Ya está así en el servidor.
  - LMB: 6 por zona a playoffs.
  - Recordatorio (E1) con el visitante primero, como los demás avisos: «⏰ Yankees vs Dodgers empieza en 15 min».
  - «Cambio de ventaja» (E4): cuando el que iba abajo empata o se pone arriba; la primera carrera desde 0-0 no lo manda.
  - Entradas extra con el visitante arriba tras un «FT» del proveedor: el final espera 20 minutos sin cambios.

### Fútbol: lo que entrega el proveedor (verificado el 2-dic-2026 con la temporada 2026, plan Pro)

API-Sports, `v3.football`. **Es la misma cuenta que usa la app en producción: 7,500 llamadas al día, compartidas.**
Guiones: `docs/prototipos/f1/fb_fetch.py` (días, detalle, tablas, previas), `fb_medir.py` (vivo) y `fb_prep.py`
(arma `proto/fb.json`); respuestas guardadas en `fb_api.tar.gz`.

| Pedido | Qué trae | Notas |
| --- | --- | --- |
| `fixtures?date=&timezone=` | Todos los partidos del día: estado, minuto, marcador, descanso, penales, estadio, árbitro, ronda | Una llamada por día. 243 partidos de 15 competencias en nueve días |
| `fixtures?ids=a-b-…` | Hasta 20 partidos con **eventos, alineaciones, estadísticas de equipo y de cada jugador** | Lo más rendidor: una llamada sirve para medir 20 partidos en vivo |
| `standings` | Tabla con forma, local y visitante, y la zona de cada lugar | Ligas; las copas no tienen |
| `predictions?fixture=` | Forma, comparación, últimos cinco y enfrentamientos | Su «consejo» de apuesta no se usa |
| `odds?fixture=` | Momios de varias casas y mercados | Se muestra solo el consenso (mediana), **sin nombres de casas** |
| `injuries?fixture=` | Bajas y dudas con motivo | Solo ligas grandes |
| `fixtures/headtohead` | Historial entre dos equipos | |

- **Sí da:** goles con asistente, tarjetas con motivo, cambios, VAR, penal fallado, tanda de penales (marcada aparte);
  formación y lugar de cada titular en la cancha; calificación de cada jugador (1 a 10) y sus cifras; goles esperados en
  las ligas grandes (74 de 91 partidos); alineación confirmada cerca de una hora antes.
- **No da o da a medias:** una curva de presión o dominio (hay que medir en vivo, una lectura por minuto, y calcularla);
  mapa de remates; formación en copas menores (16 alineaciones sin ella: se muestran en lista); marcador de la tanda en
  partidos menores (solo quién avanzó); detalle en las primeras rondas de la Copa de Francia y la FA Cup (se listan sin
  detalle).
- **Medición en vivo (2-dic-2026):** diez partidos, una lectura por minuto durante dos horas, entre ellos Real
  Sociedad–Real Madrid completo (`mediciones/fb_*.jsonl`). Sirve para el índice de presión y la pestaña En vivo.

### Fútbol: decisiones de diseño en el prototipo (paso 1, 2-dic-2026; por confirmar con el dueño)

Detalle en `docs/REDISENO_V2.md`, «Paso 4 · Fútbol», y lo que hace hoy la app en `docs/FUTBOL_INVENTARIO.md`.

- Mismo cascarón y mismas piezas que los otros deportes. **Local primero** en la tarjeta y en el partido.
- Pestañas del partido iguales a las de los demás: Previa · Alineaciones · Tabla · Historial; después, Resumen (o En vivo)
  · Alineaciones · Estadísticas · Tabla · Historial. **«Noticias» se quita** (decisión del dueño, 2-dic-2026).
- Predicciones sin porcentajes inventados; «Hacia dónde se inclina» con el consenso de los momios, sin casas.
- Figura del partido y calificaciones del proveedor a la vista (la app las recibe y no las usa).
- Gráficas con el color de cada equipo: posesión, remates (al arco, fuera, bloqueados), goles esperados contra goles y
  estadísticas por grupos; «Quién hizo más» por jugador.
- Una sola cancha con los dos equipos; si no hay formación, lista. En previa sin alineación confirmada: la última de
  cada equipo, dicho así, con sus bajas.
- Lo que no se sabe se dice: sin curva de presión si el partido no se midió, «Final · penales» si no hay marcador de la
  tanda, «Sin detalle del partido» si el proveedor no lo dio.
- Colores de equipo: se toman de una lista revisada a mano para los equipos conocidos y, para el resto, del escudo.

### Fútbol: perfiles, lo que entrega el proveedor (verificado el 2-dic-2026)

| Pedido | Qué trae | Para qué se usa |
| --- | --- | --- |
| `teams?id=` | Año de fundación, estadio, ciudad, capacidad, superficie | Información del equipo |
| `teams/statistics?league=&season=&team=` | Forma, jugados-ganados-empatados-perdidos en casa y fuera, **goles a favor y en contra por tramo de 15 minutos**, porterías en cero, partidos sin anotar, penales, rachas, mayores victorias, **formaciones usadas**, tarjetas por tramo | Estadísticas del equipo |
| `players/squads?team=` | Plantilla con dorsal, edad, posición y foto | Plantilla |
| `players?team=&season=` (de 20 en 20) | De cada jugador y por competencia: partidos, titularidades, minutos, goles, asistencias, remates, pases, precisión, entradas, duelos, regates, faltas, tarjetas, penales, atajadas; además nacimiento, país, estatura y peso | Perfil del jugador |
| `fixtures?team=&season=` y `fixtures?league=&season=` | El calendario completo, con ronda y resultado | Partidos del equipo, jornadas de la liga, cuadros y el camino en la tabla |
| `fixtures?ids=` (20 por llamada) | Estadísticas y cifras de cada jugador en cada partido | Calificación partido a partido, goles esperados por partido |
| `transfers?team=` y `transfers?player=` | Traspasos con fecha, tipo y equipos | Altas y bajas, carrera |
| `trophies?player=`, `sidelined?player=`, `players?id=&season=` | Títulos, lesiones y temporadas anteriores | Trayectoria |
| `players/topscorers`, `topassists`, `topyellowcards`, `topredcards` | Los 20 primeros de cada liga | Líderes |
| `coachs?id=` | Edad, país y trayectoria del entrenador | Ficha del entrenador |

- **No da o conviene no usar:** la calificación promedio de la temporada (viene más baja que la de los partidos: se
  calcula con el partido a partido); el cuadro como tal (se arma con las rondas del calendario); la tabla jornada a
  jornada (se calcula con los resultados); mapa de remates o de calor.
- **Champions 2026/27:** fase de liga de 36 equipos; el proveedor da la tabla única. **Copa del Rey:** sin cuadro fijo.

### Fútbol: pestaña Alineaciones rediseñada (pedido del dueño, 5-dic-2026; **diseño aprobado por el dueño el 5-dic-2026**)

Pedido: tomar lo mejor de la app publicada. Estructura, de arriba abajo:

1. **Tarjeta de la cancha.** Encabezado del local (escudo, nombre, formación y, terminado el partido, «Promedio» con
   la calificación promedio del equipo, contando a los que entraron), la cancha con los dos equipos y abajo el
   encabezado del visitante, igual.
2. **Cada jugador en su lugar:** foto, número, apellido y la «C» del capitán. Sobre la foto, una cosa por esquina:
   calificación arriba a la derecha (colores de la leyenda de siempre: 8+ Destacado, 7 Bien, 6 Regular, 5 Flojo);
   flecha roja con el minuto en que salió, arriba a la izquierda; balón por gol y tachón por asistencia abajo a la
   izquierda (con número si son más de uno); tarjeta amarilla o roja abajo a la derecha. La **estrella** va dentro de
   la calificación del mejor calificado del partido (la Figura). Tocar a un jugador abre su hoja «En este partido».
3. **Leyenda** de los íconos bajo la cancha y, terminado el partido, la de los colores de la calificación.
4. Botón **«Compartir alineación»**.
5. **Entrenadores**, tocables, con su ficha.
6. **Banca**, por equipo: solo los que entraron, en orden de minuto, con «▲ 58' por Maldini», sus íconos (gol,
   asistencia, tarjeta) y su calificación. En vivo, debajo, «En la banca» con los que siguen sentados.
7. **«Sin actividad»**, al final y solo con el partido terminado: los suplentes que no jugaron (foto, apellido,
   número y posición), en dos columnas.

Decisiones tomadas al construirlo:
- **Calificaciones solo al terminar** (como ya estaba): en vivo la cancha lleva goles, asistencias, tarjetas y
  cambios, sin calificación ni promedio.
- **Asistencias: salen de los eventos de gol**, no de la estadística del jugador (los eventos traen 242 asistencias
  en la muestra; la estadística, 186). Así también son correctas en vivo.
- **Fotos.** De 3,766 jugadores de la muestra: 3,195 llegan con cuadro blanco, 161 con el fondo original, 9 recortadas
  y 401 son el relleno del proveedor (una silueta gris; se reconoce porque el archivo es siempre el mismo). Se
  resuelve como propuso el dueño: círculo sin aro sobre un fondo suave del tono de la cancha. La foto se mezcla con
  ese fondo (multiplicar), así el cuadro blanco toma el tono y no se ve disco blanco, y las tres clases de foto se
  ven igual. En modo oscuro el fondo baja un poco de brillo. Sin foto (o con el relleno del proveedor): silueta
  propia. **Para la app:** el servidor debe marcar las fotos que son el relleno (por la huella del archivo) para
  mandar `imageUrl` vacío; la mezcla se hace en el cliente o se deja lista en el servidor de imágenes.
- **«Alineación probable».** Antes del partido, si no hay confirmada: la última alineación que usó cada equipo,
  con el título «Alineación probable · Sin confirmar», la pastilla «Probable» en dos esquinas de la cancha y, en el
  encabezado de cada equipo, la fecha de esa alineación («Última: sáb 28 nov»). Sin calificaciones ni íconos. La
  confirmada sale ~1 h antes y dice «Alineaciones confirmadas».
- **Compartir.** El botón abre una hoja con la vista previa de la imagen y dos botones: **«Guardar en Fotos»** y
  **«Compartir»**. La imagen es la tarjeta de la cancha (liga y fecha, los dos encabezados, la cancha) con la barra
  «ANALISTAS · analistasapp.com». **Sin publicidad** (misma decisión del 12-jul-2026 para la app publicada).
- Sin formación (copas menores) no hay cancha: van en lista por línea, con las mismas fotos e íconos.
- **Todo más grande (pedido del dueño, 5-dic-2026: «todo se ve muy pequeño»).** En la cancha: foto de 44 px, apellido
  y número a 11.5 px, calificación a 11.5 px, minuto de cambio a 10.5 px e íconos de 17 px. La cancha ocupa todo el
  ancho de la tarjeta y mide 100:204. Con 4 o 5 jugadores en una línea se reparten a todo el ancho. También crecieron
  el encabezado de cada equipo, la leyenda, los entrenadores, la banca y «Sin actividad». Si un apellido no cabe, se
  corta con puntos suspensivos (pasa con los muy largos en líneas de 4 o 5).
- **Las fotos se quedan en círculo y las sigue entregando el proveedor (decisión del dueño, 5-dic-2026).** Se probó
  quitar el círculo recortando el fondo blanco (se ve bien y el recorte funciona en las 3,195 fotos con cuadro blanco),
  pero obliga a guardar y entregar las fotos desde nuestro servidor. El dueño prefirió dejarlo como está. No reabrir.
- **El círculo central es un círculo** (corrección pedida por el dueño, 5-dic-2026: se veía ovalado). También la media
  luna de cada área y las esquinas. En la app v2 hay que cuidar lo mismo: si la cancha se estira, los radios se ajustan.
- El proveedor manda el apóstrofo de algunos nombres como `&apos;` (O'Shea, M'Bala): el prototipo ya lo corrige;
  el servidor debe hacerlo al guardar.

Lo que se encontró en la app publicada (para no perderlo): la cancha con foto y los íconos de gol, cambio y tarjeta
ya existían; **no** tenía calificaciones, promedio, leyenda ni «Sin actividad», y el cambio no llevaba minuto.

**Para quien construye la app v2 (diseño ya aprobado, se puede construir):** `panes/AlineacionesPane.tsx` y `alin/*` son copia del diseño anterior; hay que
llevarlos al nuevo (`paneAlin`, `pitch`, `xiCard` y la hoja `sh-` en `fb.js`; estilos en `fb.css` desde «.fbxi»).
El servidor ya manda calificación, capitán, tarjetas, minuto de cambio, por quién, goles, asistencias y foto.

Datos: `fb_fotos.py` arma `proto/fbx.json` y hojas de unas 160 fotos (`proto/img/fbx<hoja>.webp`); las fotos salen
del servidor de imágenes del proveedor, que no gasta consultas.

### La misma cara del jugador en todos los deportes (5-dic-2026, pedido del dueño; **diseño aprobado el 5-dic-2026**)

El trato de las fotos aprobado en Alineaciones se llevó a todo lo que muestra jugadores. En el prototipo es una sola
pieza: `jfPic` y `JSIL` en `app.js`, clase `.jf` en `f1.css`.

**La regla (igual en todos los deportes):**
- Círculo **sin aro** sobre un fondo suave `#e6efe8`; la foto se mezcla con ese fondo (multiplicar), así el cuadro
  blanco con que llegan casi todas toma el tono y no se ve un disco blanco. En oscuro el círculo sigue claro
  (`#d6dad7`, con el brillo un poco abajo).
- **Sin foto: silueta propia** (`JSIL`), nunca el relleno del proveedor ni iniciales.
- **Donde el proveedor no da ninguna foto (NBA): iniciales** sobre el mismo círculo. Una lista entera de siluetas no
  ayuda a distinguir a nadie; por eso es la única excepción.
- **Fórmula 1:** las fotos llegan recortadas (fondo transparente) y el fondo suave es el color de la escudería. Se
  quitó el aro. Sin foto, la silueta en el tono de la escudería.
- Tamaños: **44 px en listas**, 40 px en filas apretadas (resultados de F1, «quién hizo más»), 52 px en la figura del
  partido y en la hoja del jugador, 64 px en la hoja de NFL, **96 px en el encabezado del perfil**.

**Dónde quedó, por deporte:**
- **Fútbol:** figura del partido y hoja «En este partido» (antes iniciales en un círculo de color; la hoja lleva el
  dorsal en una pastilla sobre la foto), «Quién hizo más» (ahora lista con foto, nombre, escudo y la categoría debajo),
  «Sus figuras» del equipo, plantilla, líderes de liga, perfil del jugador (96 px, sin el aro del color del equipo),
  búsqueda y Siguiendo. Todas salen de las mismas hojas que Alineaciones: `fb_fotos.py` ahora incluye a los jugadores
  con perfil (3,969 jugadores, 24 hojas) y las hojas por equipo `img/fbs<equipo>.webp` se retiraron. En Siguiendo, los
  jugadores de ejemplo llevan su id (foto y perfil); el que no lo tiene sale con silueta.
- **NFL:** caras en todas las listas (organigrama, plantel, líderes, candidatos a anotar, inactivos, hoja y perfil,
  que pasó de cuadro a círculo). Solo la mitad de los jugadores tiene foto (lo que da el proveedor): el resto va con
  silueta, antes iniciales. En el campo, cada jugador mide 44 px (antes 38), ya sin el disco del color del equipo: el
  uniforme de la foto dice de quién es; el campo es más alto (533 × 920) para que las cuatro líneas de la defensiva no
  se encimen, lleva las dos bandas laterales y el letrero «Línea ofensiva» subió entre la línea de golpeo y los linieros.
- **NBA:** el proveedor no da fotos. Iniciales sobre el círculo común en plantilla, líderes, búsqueda y perfil (que
  pasó de cuadro a círculo). En la cancha se quedan los puntos con el color de cada equipo: ahí el color sí hace falta,
  porque los dos quintetos comparten el dibujo.
- **Fórmula 1:** pilotos sin aro en todo; **la parrilla de salida lleva la foto de cada piloto**; resultados,
  campeonato y «tus pilotos» con cara y textos más grandes.
- **Béisbol:** no tiene jugadores ni campo dibujado (el proveedor no los entrega). Por pedido del dueño (5-dic-2026,
  «que las listas de béisbol estén parejas con las de los otros deportes») sus listas de equipos van al mismo tamaño
  que las de jugadores: el escudo ocupa 44 px (antes 26), nombre de 15 px y segunda línea de 12 px en «Los mejores
  equipos en…» y «Su mejor y su peor rival».
- **Siguiendo y las búsquedas (todos los deportes):** la fila común creció igual: ícono de 44 px (antes 38), nombre
  de 15 px y segunda línea de 12 px. Los jugadores y pilotos van en círculo; equipos y ligas, en su cuadro redondeado.
  En la búsqueda de béisbol el récord va aparte al final de la segunda línea y no se corta nunca (decisión del
  dueño): la fila acepta un dato fijo (`fix` en `sigRow`, clase `.fx`) y lo que se acorta con «…» es lo de antes.

**Canchas:** las de NFL y NBA van a todo el ancho de la tarjeta, sin esquinas redondas ni marco, como la de fútbol;
nombre de 11.5 px y segunda línea de 10 px. Cambian con el tema.

**Listas más grandes:** nombre de 15 px y segunda línea de 12 px en plantillas, líderes, resultados y organigramas de
los cuatro deportes (antes 13.5 y 10.5–11). Se corrigió de paso la fila de plantilla de NBA y NFL, que se salía de la
tarjeta y cortaba la última columna (chocaba con otra clase del mismo nombre).

**Para quien construye la app v2 (diseño ya aprobado, se puede construir):** una sola pieza `CaraJugador` (foto, tamaño y, opcional, color de escudería o
iniciales) y usarla en todas partes; el servidor marca las fotos que son el relleno del proveedor para pintar la
silueta. Lo que cambió en el prototipo: `fb.js` (`pPic`, `mvp`, `leaders`, hoja `pl-`), `fbp.js` (`foto`), `nfl.js`
(`ph`, `face`, `field`), `../multideporte/app.js` (clase `av jf in`), `app.js` (`dv`, parrilla) y los estilos al
final de `f1.css`.

**Decidido por el dueño (5-dic-2026):** en NFL la mitad de los jugadores no tiene foto y sale con silueta; se queda
así, sin iniciales.

### Fútbol: pendientes

- En la app: decidir de cuántos equipos y ligas se guardan los perfiles en el servidor (cada equipo cuesta unas 9
  llamadas y conviene refrescarlo una vez al día).
- Siguiendo y notificaciones de fútbol revisados contra la lista de comprobación (hoy usan lo que traía el cascarón).
- Live Activity de fútbol (paso 5 del rediseño).
- Lista de comprobación de la guía: **cumplida** (inicio, partido, vivo, perfiles, búsqueda, Favoritos). Falta revisar
  Siguiendo y notificaciones de fútbol con jugadores y ligas nuevas, y la Live Activity.

