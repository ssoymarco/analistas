# Servidor de béisbol (MLB, LMB y LMP)

Construido el 5-dic-2026 igual que el de básquetbol y NFL. **No está desplegado.** El proveedor es API-Sports
béisbol v1, con su propia cuenta (tope 7,500 consultas al día; no la comparte producción). La app todavía no lee
estos documentos: las pantallas de béisbol vienen después, copiadas del prototipo (`bb.js`, `bbh.js`).

## 1. Dónde está el código

| Archivo | Qué hace |
| --- | --- |
| `functions/src/shared/baseball/model.ts` | Forma de cada documento, temas de los avisos, códigos de entradas (compartido con la app) |
| `functions/src/shared/baseball/teams.ts` | Tablas propias: nombre, apodo, siglas, colores, ciudad, estadio, división o zona (MLB, LMB y LMP) |
| `functions/src/baseball/apisports.ts` | Cliente del proveedor (secreto `APISPORTS_BASEBALL_KEY`) |
| `functions/src/baseball/leagues.ts` | Ligas: MLB (1), LMB (21), LMP (22), pretemporada de MLB (71) |
| `functions/src/baseball/mapping.ts` | Juego del proveedor → `bb_games`; series; índice de la temporada |
| `functions/src/baseball/live.ts` | Reglas en vivo: copias viejas, final en entradas extra, medias entradas |
| `functions/src/baseball/standings.ts` | Tablas calculadas con los juegos |
| `functions/src/baseball/sync.ts` | Calendario, temporadas, compuerta del vivo |
| `functions/src/baseball/poll-live.ts` | Lector en vivo |
| `functions/src/baseball/odds.ts` | Momios del día del juego |
| `functions/src/baseball/detect.ts`, `notify.ts` | Avisos E1–E8 (apagados sin `BB_PUSH_ENABLED=true`) |
| `functions/src/baseball/on-demand.ts` | Cara a cara y temporadas pasadas |
| `functions/src/baseball/winprob.ts` | Probabilidad de ganar por entrada (acción del operador) |
| `functions/src/baseball/functions.ts` | Las funciones y sus horarios |
| `functions/src/la/bb.ts` (+ `laBaseball` en `la/live.ts`) | Live Activity de béisbol |
| `scripts/fb-tests/bb.check.js` | Prueba sin red |
| `scripts/subir-beisbol.sh` | Subirlo (lo corre el dueño) |

## 2. Colecciones (lectura pública, solo el servidor escribe)

- **`bb_games/{id}`**: un juego. Equipos con nuestro nombre (`home` / `away`; la app pone a la visita primero),
  `status` (scheduled, live, finished, postponed, canceled, suspended), `inning` (1–9; 10 = entradas extra, todas
  juntas como en el prototipo), `half` (0 alta, 1 baja, 2 extra), carreras por entrada de cada lado (`null` = no
  bateó, la «×»), extra, hits, errores, `winner`, `kind` (temporada regular, comodines, Serie del Rey; en la LMP
  `q1` Primera ronda, `q2` Semifinal, `q3` Serie Final), `series` (juego n de m, al mejor de, los juegos de la serie),
  `venue`, `tentative` (LMP: el proveedor aún no lo activa), `seasonLabel` («2026-27»), `liveAt`. Cada equipo lleva
  `id` del perfil y `club` cuando el perfil es la segunda liga de un club (Charros en la LMP: 100303, club 303).
- **`bb_game_details/{id}`**: `readings` = **cada lectura aceptada del vivo**, en el mismo formato de fila que usa el
  prototipo (`segundo,entrada,casillas visita,casillas local,H,E,H,E[,extra visita,extra local]`), y `segs` = el
  resumen por media entrada (carreras, hits, errores, cuándo empezó y terminó). Con esto la app dibuja la onda y el
  flujo del juego igual que `bb.js › lvAt`.
- **`bb_season_index/{liga}_{temporada}`**: toda la temporada en un documento (inicio por día, calendario del equipo,
  búsqueda): una fila corta por juego con su pizarra al terminar, las series y los equipos con nuestros nombres
  (`id,siglas,apodo,nombre,grupo,club`).
- **`bb_standings/{liga}_{temporada}`**: tablas calculadas. MLB: seis divisiones y, por liga, los seis sembrados (tres
  campeones de división y tres comodines, «JD» contra el último comodín). LMB: zonas Norte y Sur (seis de cada una
  a la postemporada). LMP: `Puntos` (récord total, puntos de cada vuelta y suma, corte en el 8.º), `Primera vuelta` y
  `Segunda vuelta` (cada una con `from`, `to`, `started`, `over` y los puntos que da cada lugar), `half2From`,
  `pointsByPlace` y `playoffs` (ver 5). Cada fila: G, P, %, JD, carreras a favor y en contra, en casa, de visita, racha
  y últimos 10.
- **`bb_odds/{id}`**: lectura del mercado sin nombrar casas (`read_odds` del prototipo): % del local, total de carreras
  y su reparto, línea de ±1.5, primeras 5 entradas, carrera en la 1.ª, entradas extra. Primera, última e historial.
- **`bb_h2h/{idMenor}_{idMayor}`** (a pedido): ganados de cada uno, desde qué año y los últimos 10.
- **`bb_winprob/{mlb|lmb|lmp}`** (operador): probabilidad de que gane el local según entrada, mitad y ventaja.
- **`bb_meta/*`** (solo servidor): compuerta del vivo, memoria del vivo, temporadas, cuota, huellas.

## 3. Funciones y horarios

| Función | Cuándo | Qué hace | Consultas |
| --- | --- | --- | --- |
| `bbPollLive` | cada minuto | Solo si hay juegos en la ventana: 2 lecturas por minuto (cada 30 s), `games?date=` trae todas las ligas de ese día en una consulta | 2 por minuto con juego (4 cerca de la medianoche UTC, cuando la ventana toca dos fechas) |
| `bbSync` | cada 15 min | Calendario completo de cada liga en temporada (1 consulta por liga), series, índice, tablas, compuerta | 96 al día por liga activa |
| `bbSyncOdds` | cada 30 min | Momios de las ligas con juego por empezar en las próximas 16 h | hasta 48 al día por liga (MLB y LMP) |
| `bbDaily` | 10:17 UTC | Ventanas de temporada | 4 |
| `bbOnDemand` | a pedido | Cara a cara (12 h de caché). Temporada que el calendario no lleva (`{ kind: 'season' }`, una vez): la de una liga fuera de temporada (la que la app muestra hoy, con todos sus juegos) o una pasada (solo índice y tabla). Un juego que no está guardado (`{ kind: 'game', gameId }`, una vez): de la temporada que se muestra carga la temporada; de una pasada, solo su pizarra, sin estadio ni fase | 1–2 |
| `bbAdmin` | operador | `seasons`, `sync`, `standings`, `odds`, `winprob` | según la acción |

## 4. Presupuesto (cuenta de béisbol, 7,500 al día)

- **Hoy (solo LMP, ~5 juegos por noche, ~5 h de ventana):** vivo ~600–700 + calendario 96 + momios ~30 + temporadas 4
  ≈ **800 al día**.
- **Verano (MLB + LMB + pretemporada, juegos de 16:00 a 06:00 UTC):** vivo hasta ~1,900 + calendario 288 + momios
  ~48 ≈ **2,300 al día**.
- Guardas: se reservan 400 consultas para lo demás; con menos de 300 restantes, una lectura por minuto; con menos de
  20, nada. A pedido se detiene con menos de 1,500.

## 5. La LMP como liga completa (verificado con la liga; prototipo, commit 3d4e4ee)

- Temporada **2026-27** (así se escribe: `seasonLabel`; el proveedor la llama 2026). 10 equipos, 68 juegos por equipo.
- **Dos vueltas por fecha**: la primera del 13-oct al 22-nov, la segunda desde el 24-nov (`LMP_HALF2` en
  `standings.ts`; **hay que poner la fecha de cada temporada nueva**, el proveedor no da vueltas). Guasave y Mazatlán
  jugaron 32 juegos en la primera vuelta (una serie cancelada): por eso el corte es por fecha y no por número de juego.
- Cada vuelta da **puntos por lugar: 10, 9, 8, 7, 6, 5.5, 5, 4.5, 4 y 3.5**. La vuelta en curso también los da (la app
  los muestra en cursiva, «si terminara hoy»). En la segunda vuelta el récord empieza de cero y los puntos se suman.
- Desempates dentro de una vuelta: porcentaje, juegos entre ellos, carreras anotadas entre permitidas. Tabla de puntos:
  puntos y luego lo mismo con toda la temporada regular.
- **Playoffs**: pasan los ocho con más puntos, 1-8, 2-7, 3-6 y 4-5; «Primera ronda», «Semifinal» y «Serie Final», todas
  al mejor de 7; el mejor sembrado abre en casa (equipo A). Antes de enero, `bb_standings.playoffs` trae los cruces
  como quedarían hoy (`projected: true`); cuando el proveedor publica las series («Quarter-finals», «Semi-finals»,
  «Final»), las series reales con victorias y ganador.
- Un «cancelado» con fecha futura es un juego que el proveedor todavía no activa: se guarda como programado
  (`status: 'scheduled'`, `statusShort: 'NS'`, `tentative: true`) y entra a la compuerta del vivo cuando lo activa.
- **Charros de Jalisco es un solo club en dos ligas**: perfil 303 en la LMB y 100303 en la LMP (`club: '303'`). Los
  avisos (temas `bb_team_303_*`, `bb_rival_303`), las Live Activities (`bb:303`, escudo `bb-303`) y lo que sigue la app
  usan el club: se sigue una vez y vale para las dos ligas. El 1013 («Tucson», 2025-26) es la franquicia de Navojoa (304).
- Comprobado con los datos guardados del prototipo: la primera vuelta da exactamente la tabla oficial (Naranjeros
  21-14, 10 pts … Mayos 9-26, 3.5 pts).

## 6. Reglas en vivo (medición del 2-dic-2026, lecturas cada 30 s)

- **Copias viejas:** el proveedor a veces sirve un minuto una copia vieja. Una lectura que retrocede (entrada,
  casillas, hits, errores o carreras) se guarda aparte y solo se acepta si dura más de 5 minutos.
- **Final en entradas extra:** «FT» llega en cuanto acaba la 9.ª aunque vayan empatados. Un «FT» empatado sigue en
  vivo (entradas extra); con extra y el local arriba es final (lo dejó en el terreno); con extra y la visita arriba,
  o con el local sin batear la 9.ª y abajo, se confirma cuando la lectura no cambia en 20 minutos.
- **Medias entradas:** la alta y la baja se distinguen por las casillas (la del local se llena al empezar la baja).
  Un hit del equipo que no batea llegó tarde: va a su turno anterior. Un error es del que está a la defensiva.

## 7. Avisos (E1–E8, apagados sin `BB_PUSH_ENABLED=true`)

Temas: `bb_team_{id}_{reminder|start|runs|flip|close|extra|final}`, `bb_rival_{id}`, `bb_game_{id}` (campana del
juego: todo menos cada carrera), `bb_mute_{id}`, `bb_lead_{5|15|30}`. Una carrera que cambia la ventaja no le llega
a quien tiene encendidos los dos (solo el de cambio de ventaja). El recordatorio usa el orden del texto aprobado
(«Dodgers vs Yankees»); los demás, la visita primero. Pendiente igual que en NBA y NFL: los retrasos de Modo Estadio y
no mandar el aviso de rival a quien sigue a los dos equipos. La app todavía no se suscribe a estos temas.

## 8. Live Activity

`la/bb.ts`: clave `bb-{id}`, escudo `bb-{idEquipo}`, la visita a la izquierda. Antes: cuenta regresiva, hacia dónde se
inclina y el estadio. En vivo: «▲ 7.ª» / «▼ 7.ª» / «Entradas extra», pizarra (`inn`), hits, errores, quién batea y
«Carrera de Yankees en la 7.ª · 2 hits en la entrada». Al final: «Final» (« · EE») y cómo queda la serie. Una
carrera se envía en el momento. Automáticas para `bb:{idEquipo}` de Siguiendo. Mismos interruptores que los demás
deportes (`LA_SPORTS_ENABLED`, `LA_AUTOSTART_ENABLED`).

## 9. Pruebas (sin red)

`cd functions && npm run build && node ../scripts/fb-tests/bb.check.js`: reglas en vivo, la medición del 2-dic
completa por el lector (12 juegos, 159 lecturas, 55 copias viejas ignoradas; carreras e hits por media entrada
cuadran con el marcador), avisos E1–E8, series y tablas con las temporadas 2026 de MLB, LMB y LMP, momios, cara a
cara y Live Activity.

## 10. Cómo encenderlo (requiere permiso del dueño)

1. `firebase functions:secrets:set APISPORTS_BASEBALL_KEY --project analistas-8ba26`
2. `scripts/subir-beisbol.sh`
3. Para no esperar 15 min: `bbAdmin` con `action: 'sync'`. Opcional: `action: 'winprob'` (≈17 consultas por liga).
4. Avisos y Live Activities: cuando la app se suscriba a los temas `bb_*`, `BB_PUSH_ENABLED=true` en `functions/.env`.
