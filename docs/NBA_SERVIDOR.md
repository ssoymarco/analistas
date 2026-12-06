# Servidor de básquetbol (NBA y LNBP)

Estado: **escrito y probado en local, sin desplegar.** Nada de esto corre en producción hasta que el dueño dé permiso y
se sigan los pasos de la sección 7. No escribe en Firestore de producción ni toca el servidor de fútbol.

El servidor lee al proveedor de datos de básquetbol (cuenta **separada** de la de fútbol, plan Pro: 7,500 consultas al
día, 300 por minuto) y deja todo listo en Firestore, en colecciones que empiezan con `bk_`. La app v2 **solo lee
Firestore**, igual que en fútbol: nunca habla con el proveedor.

Ligas (decisión del dueño): **NBA** (id 12), **final de la NBA Cup** (id 422; los partidos de grupo y las rondas
anteriores vienen dentro de la NBA y cuentan para el récord) y **LNBP** (id 63, México).

## 1. Dónde está el código

| Archivo | Qué hace |
| --- | --- |
| `functions/src/shared/basketball/model.ts` | Forma de cada documento `bk_*`, nombres de colecciones y de temas de avisos. Lo comparten servidor y app. |
| `src/services/basketball/types.ts` | Tipos para la app (re-exporta el modelo) y ayudas para leer los textos compactos. |
| `functions/src/basketball/apisports.ts` | Cliente del proveedor: secreto `APISPORTS_BASKETBALL_KEY`, contador de consultas y lectura del saldo del día. |
| `functions/src/basketball/apisports-types.ts` | Forma de las respuestas del proveedor (vistas en llamadas reales). |
| `functions/src/basketball/leagues.ts` | Las 3 ligas, cuarto de 12 o 10 minutos, temporada en curso, nombres cortos y siglas de los 30 equipos NBA. |
| `functions/src/basketball/mapping.ts` | Traducción pura del proveedor a documentos (sin red ni Firestore). |
| `functions/src/basketball/store.ts` | Lectura y escritura. Firestore en las funciones; archivos JSON en la prueba local. |
| `functions/src/basketball/sync.ts` | Calendario de la temporada, índice, compuerta del sondeo, reparación y relleno de estadísticas. |
| `functions/src/basketball/poll-live.ts` | Sondeo en vivo, hasta cada 5 s (el ritmo lo pone `functions/src/shared/pace.ts`). |
| `functions/src/basketball/boxes.ts` | Estadísticas de equipo y jugador (hasta 20 partidos por consulta). |
| `functions/src/basketball/standings.ts` | Clasificación y líderes. |
| `functions/src/basketball/odds.ts` | Lectura del mercado (probabilidad, línea y total). |
| `functions/src/basketball/on-demand.ts` | Consulta a pedido (`bkOnDemand`), como `fbOnDemand`. |
| `functions/src/basketball/detect.ts` | Detección de avisos B1–B7 (pura). |
| `functions/src/basketball/notify.ts` | Envío de avisos (apagado por defecto). |
| `functions/src/basketball/functions.ts` | Las funciones programadas y las de llamada. **No** se exportan desde `index.ts`. |
| `functions/src/basketball/scripts/` | Prueba local contra el proveedor real que escribe JSON (sección 6). |

## 2. Colecciones y campos

Todas son de lectura pública y solo el servidor escribe. Ids en texto; horas en segundos unix; `updatedAt` lo pone
Firestore. En la NBA la app muestra **primero al visitante** (decisión del dueño); los documentos siempre dicen
`home`/`away` y no ordenan. No se guarda dorsal ni edad (decisión del dueño). Ningún documento nombra al proveedor
ni a las casas de apuestas.

Firestore no acepta listas dentro de listas, así que lo compacto se guarda como **texto separado por comas**. La app
lo lee con `readIndexGame`, `readScoreSample` y `readPlayerGame` de `src/services/basketball/types.ts`.

### `bk_games/{gameId}` — un partido (filas de la lista y marcador en vivo)

| Campo | Qué es |
| --- | --- |
| `id`, `sport` (`basketball`), `leagueId`, `league` («NBA», «NBA Cup», «LNBP»), `leagueLogo` | |
| `season` | «2026-2027» (NBA, LNBP) o «2026» (NBA Cup) |
| `phase` | `preseason`, `regular`, `cup`, `playin` o `playoffs` (se deduce; ver sección 5) |
| `homeTeam`, `awayTeam` | `{ id, name, shortName, code, logo }`: «Detroit Pistons», «Pistons», «DET». En LNBP: «Halcones de Xalapa» → «Halcones», «HAL» |
| `homeScore`, `awayScore` | `null` antes de empezar |
| `homeQuarters`, `awayQuarters` | Puntos por cuarto; si hubo tiempo extra, un quinto número con **todos** los tiempos extra juntos (el proveedor los suma) |
| `status` | `scheduled`, `live`, `finished`, `interrupted` |
| `statusShort` | Código del proveedor: NS, Q1–Q4, OT, BT (descanso entre cuartos), HT (medio tiempo), FT, AOT (final con tiempo extra), POST, CANC, SUSP, AWD, ABD |
| `period` | 1–4 cuarto, 5 tiempo extra; en descansos, el periodo que acaba de terminar |
| `clockMinute` | Minutos **jugados** del periodo (el proveedor cuenta hacia arriba). La app muestra lo que falta con `minutesLeft()`. Sin segundos (decisión del dueño) |
| `periodMinutes` | 12 NBA, 10 LNBP (el tiempo extra es de 5) |
| `timestamp`, `date` | Inicio en segundos unix y día UTC «AAAA-MM-DD». La app agrupa por día local con `timestamp` |
| `venue`, `winner` (`home`/`away`/`null`) | |
| `hasBox` | `true` cuando ya están guardadas las estadísticas finales |

### `bk_game_details/{gameId}` — detalle del partido

| Campo | Qué es |
| --- | --- |
| `homeBox`, `awayBox` | Estadísticas del equipo: `fg2m`/`fg2a` (**solo dobles**: el proveedor separa dobles y triples; tiros de campo = dobles + triples, función `fieldGoals()`), `tpm`, `tpa`, `ftm`, `fta`, `reb`, `ast`, `stl`, `blk`, `tov`; `oreb`, `dreb`, `pf` casi siempre `null` |
| `players` | Por jugador: `id`, `name` («D. Robinson»), `fullName` («Duncan Robinson»), `team` (`home`/`away`), `starter`, `sec` (segundos jugados), `pts`, `reb`, `ast`, `fg2m`, `fg2a`, `tpm`, `tpa`, `ftm`, `fta`. Titulares primero, luego por minutos |
| `startersMarked` | `false` cuando el proveedor no marcó titulares (63 de 409 partidos probados) y se tomaron los 5 con más minutos de cada equipo |
| `timeline` | Lecturas del marcador para el **impulso**: «segundos,periodo,minutoJugado,local,visita» (minuto −1 en descansos). Solo existe en partidos que el sondeo vio en vivo; si falta, tomarlo como lista vacía |
| `boxFetchedAt` | Hora (ms) de la última lectura de estadísticas |

Las estadísticas se actualizan **en vivo cada minuto** (probado con partidos de EuroLiga en juego) y al final.

### `bk_standings/{leagueId}_{season}` — clasificación

`groups`: una lista de `{ name, kind, rows }`. En la NBA: Conferencia Este y Oeste (`conference`) y las 6 divisiones
(`division`); en LNBP una sola tabla (`league`, nombre «LNBP»). Solo fase regular. Cada fila tiene `teamId`, `team`,
`position`, `played`, `won`, `lost`, `pct` (0.783), `gamesBehind`, `pointsFor`, `pointsAgainst` y `description` (nota de
clasificación del proveedor, en inglés). El proveedor no da los siguientes; se calculan con los partidos:

- `home` y `away`: [ganados, perdidos];
- `last10`;
- `streak`: «G3» o «P2».

Comprobado: local + visita suman el récord de la tabla.

### `bk_season_index/{leagueId}_{season}` — toda la temporada en un documento

`games`: cada partido como «id,timestamp,localId,visitaId,puntosLocal,puntosVisita,statusShort,fase» (−1 sin puntos).
`teams`: nombre, sigla y logo de cada equipo. La NBA 2026-27 completa (1,288 partidos) pesa 68 KB. Sirve para:

- el conteo de partidos por día en la tira de fechas y «↩ Hoy»;
- el siguiente día con partidos;
- el calendario de un equipo;
- las series de playoffs (ronda, juego y «gana la serie 2–0»);
- el cuadro de playoffs de temporadas pasadas.

Todo con una sola lectura.

### `bk_player_seasons/{playerId}_{leagueId}_{season}` — registro de un jugador

`name`, `fullName`, `teamId` (el del último partido), `seasonKey` («12_2026-2027»), y `games`: un mapa
`{ gameId: [timestamp, rivalId, esLocal, titular, segundos, pts, reb, ast, fg2m, fg2a, tpm, tpa, ftm, fta, ganó, fase] }`.
Los promedios de la temporada usan solo `regular`. Se llena al guardar cada final; para lo jugado antes de encender el
servidor está la acción `boxes` de `bkAdmin` (sección 7).

### `bk_team_seasons/{teamId}_{leagueId}_{season}`

`games`: `{ gameId: { ts, opp, home, pf, pa, box } }` con las estadísticas del equipo en cada partido.

### `bk_leaders/{leagueId}_{season}` — líderes

`pts`, `reb`, `ast` y `tpm` (triples): 25 por categoría con `playerId`, `name`, `teamId`, `games` y `value` (promedio
con un decimal). Mínimo de partidos: la mitad de los del jugador con más. Solo fase regular. Prueba real al 4 de
diciembre: Dončić 36.3 puntos, Towns 13.3 rebotes, Giddey 9.2 asistencias.

### `bk_odds/{gameId}` — lectura del mercado (sin nombrar casas)

`latest`, `first` y `history` (hasta 12). Cada lectura tiene:

- `at`: hora;
- `homeWinPct`: probabilidad del local, mediana de las casas sin el margen;
- `spread`: línea principal del local; negativa = favorito;
- `total`: total principal de puntos;
- `books`: cuántas casas se promediaron.

Corresponde a `odds {ph, spread, total, books, first, move}` del prototipo. `move` = `latest.homeWinPct − first.homeWinPct`.
Prueba con un partido real: 65.3 %, −5, 227.5, 9 casas.

### A pedido (los escribe `bkOnDemand`)

- **`bk_teams/{teamId}`:**
  - `team`, `leagueId`, `season`, `conference`, `division`;
  - `roster`: `{ id, name, position (G/F/C o null), country }`;
  - `fetchedAt`.
- **`bk_h2h/{idMenor}_{idMayor}`:** `games` como «id,timestamp,localId,visitaId,pl,pv,temporada». Son los últimos 20
  terminados entre los dos, solo de NBA, NBA Cup o LNBP.

### `bk_meta/*` — solo servidor (la app no lo lee)

| Documento | Qué guarda |
| --- | --- |
| `quota` | Saldo del día |
| `seasons` | Temporada en curso de cada liga |
| `liveGate` | Partidos de hace 6 h a 24 h adelante |
| `liveSnapshot` | Lo último que vio el sondeo, con marcas de avisos ya enviados |
| `standingsDirty` | Tablas pendientes de actualizar |
| `fp_{liga}_{temporada}` | Huellas para no reescribir lo que no cambió |
| `boxMisses` | Reintentos de estadísticas que no llegaron |
| `lease_poll` | Evita que dos sondeos se encimen |

## 3. Tareas y horarios

| Función | Cuándo | Qué hace | Consultas |
| --- | --- | --- | --- |
| `bkPollLive` | Cada minuto | Si hay partidos en juego o por empezar (20 min antes), lee **hasta 12 veces, cada 5 s**, según el saldo del día (ver sección 4); si no, no consulta | ver sección 4 |
| `bkSync` | Cada 10 min | Ver detalle abajo | 1 por liga en temporada |
| `bkSyncStandings` | Cada 10 min | Solo las tablas donde acaba de terminar un partido | 1 por tabla |
| `bkSyncOdds` | 12:07, 17:07, 21:07 y 23:07 UTC | Lectura de mercado de los partidos NBA que no han empezado (antes de los partidos de la noche) | 1 |
| `bkDaily` | 09:23 UTC | Fechas de temporada de las 3 ligas y líderes | 3 |
| `bkOnDemand` | Cuando la app lo pide | Ver detalle abajo | 0–3 |
| `bkAdmin` | A mano, con `BACKFILL_TOKEN` | `seasons`, `sync`, `standings`, `odds`, `boxes` (relleno de estadísticas), `leaders` | |

En cada vuelta, **`bkPollLive`**:

- escribe la fila si cambió;
- agrega una lectura al impulso;
- cada 30 s, trae las estadísticas de los partidos en juego (2 consultas);
- al final:
  - trae las estadísticas finales;
  - guarda el registro de cada jugador y equipo;
  - actualiza el índice;
  - marca la tabla para actualizar.

**`bkSync`** hace lo siguiente:

- trae la **temporada completa** de cada liga en temporada (1 consulta);
- reescribe solo lo que cambió;
- actualiza el índice de temporada y la compuerta del sondeo;
- repara finales de los últimos 3 días sin estadísticas (hasta 6 intentos);
- deja los partidos en juego al sondeo.

**`bkOnDemand`** atiende cuatro pedidos:

- equipo y plantel: 1 consulta, se guarda 7 días;
- H2H: 1 consulta, se guarda 12 h;
- estadísticas faltantes de un partido: 2 consultas;
- temporada pasada (índice y tabla): 3 consultas, una sola vez.

Se niega si quedan menos de 1,500 consultas en el día.

Una liga fuera de temporada (más de 3 días fuera de sus fechas) no se consulta; `bkDaily` sigue revisando sus fechas.

## 4. Presupuesto diario de consultas (cuenta de básquetbol, tope 7,500)

Decisión del dueño (5-dic-2026): **usar la cuenta hasta el límite** para que el marcador llegue lo antes posible.
El sondeo ya no lee un número fijo de veces: cada minuto reparte lo que queda del día entre los minutos de partido que
faltan **hasta las 00:00 UTC** (a esa hora el proveedor reinicia la cuenta) y lee hasta **12 veces por minuto (cada
5 s)**. Guarda 600 consultas para lo demás (calendario, tablas, mercado, pedidos de la app). La cuenta de los minutos
de partido toma cada partido desde 20 min antes hasta 2.5 h después de su hora (`BK_PACE` en `poll-live.ts`,
cálculo en `functions/src/shared/pace.ts`).

| Concepto | Noche NBA llena | Noche NBA con LNBP (oct–nov) |
| --- | --- | --- |
| Sondeo (hasta 12 por minuto × ~6 h de partidos) | ~4,300 | ~4,800 (dos consultas por lectura: baja a ~6–8 por minuto) |
| Estadísticas en vivo (2 cada 30 s con partidos en juego) | ~1,300 | ~1,300 |
| Estadísticas finales | ~20 | ~30 |
| Calendario cada 10 min | 288 | 432 |
| Tablas | ≤40 | ≤50 |
| Mercado | 4 | 4 |
| Fechas de temporada | 3 | 3 |
| A pedido (equipos, H2H) | ~30 | ~40 |
| **Total** | **≈ 6,000** | **≈ 6,700** |

Un domingo con partidos desde la tarde (más horas de partido) lee unas 10–11 veces por minuto: el reparto lo ajusta
solo. Medición del 5-dic-2026 (76ers–Hawks, NBA Cup, leído cada 3–4 s): el proveedor cambió el marcador **cada ~30
s** (88, 28, 32 y 32 s). Leer cada 5 s no hace que el proveedor actualice más seguido, pero el cambio llega a la app
a los ~2.5 s de publicarse en lugar de ~7.5 s.

Un día sin partidos gasta unas 300 (el calendario). Además del reparto, el sondeo se frena solo si el saldo baja:

| Saldo del día | Lecturas por minuto | Estadísticas en vivo |
| --- | --- | --- |
| Menos de 800 | 2 | Sí |
| Menos de 300 | 1 | No |
| Menos de 100 | 1 cada 2 minutos | No |
| Menos de 20 | Nada | No |

El relleno inicial de la temporada (`boxes`) cuesta unas 40 consultas, una sola vez.

Escrituras en Firestore en una noche NBA de 8 partidos: unas 25,000 (solo se escribe lo que cambió: leer más seguido no
escribe más). Son centavos al día.

## 5. Lo que el proveedor no da y cómo se resolvió

| Falta | Qué se hizo |
| --- | --- |
| Nombre corto y siglas de equipo | Tabla fija de los 30 equipos NBA; en LNBP se toma el apodo («Halcones de Xalapa» → «Halcones») |
| Colores de equipo | No vienen; la app usa los del prototipo (`teams[k].c`) |
| Fase del partido (pretemporada, regular, play-in, playoffs) | Se deduce. Pretemporada: el bloque antes del primer hueco de 2+ días al inicio. Postemporada: lo que pasa del partido 82 de cada equipo, o del número que marque la tabla final (LNBP 28 en 2026-27; NBA 72 en 2020-21). Play-in: dentro de 6 días tras la fase regular y un solo partido entre la pareja. Probado: NBA 66 de pretemporada y 1,222 regulares; LNBP 196 regulares y 39 de playoffs |
| Ronda y juego de la serie de playoffs | La app los calcula con `bk_season_index` (parejas y orden). No hay nombres de ronda del proveedor |
| Local/visita, últimos 10, racha, juegos detrás | Calculados (sección 2) |
| Nombre de jugador en orden normal | El proveedor manda «Robinson Duncan»; se arma «D. Robinson» / «Duncan Robinson». Falla con apellidos de dos palabras sin guion. Sin acentos (Doncic, Jokic) |
| Robos, bloqueos y faltas por jugador; rebotes ofensivos y defensivos | No existen. El triple-doble del aviso B5 solo puede contar puntos, rebotes y asistencias |
| Jugada por jugada, cambios, lesiones, ubicación de tiros, fotos, estatura, entrenador, árbitros, asistencia, TV | No existen |
| Estadísticas de la NBA Cup (liga 422) | **Sí las da** (comprobado el 5-dic-2026 con los cuartos de final, minutos después del final). Se guardan desde el 6-dic-2026 (`hasStats`); no se suman a los promedios de temporada porque el proveedor las pone en otra liga |
| Algunos partidos LNBP sin estadísticas | 2 de 20 probados. Se reintentan 6 veces y se dejan |
| Impulso de partidos pasados | Solo existe para partidos que el sondeo vio en vivo (el proveedor no da el minuto a minuto después) |
| Historial de jugador por temporadas pasadas (`H` del prototipo) | **Pendiente.** Se puede rellenar con `boxes` por temporada (~124 consultas por temporada NBA) si el dueño lo aprueba |
| Momios de partidos lejanos | El proveedor los publica ~1 día antes (un partido a 2 días no tenía). Cada partido tendrá 2–5 lecturas. **Por confirmar** con los partidos del 6 de diciembre |
| Tiempo extra | Llega sumado en un solo número: no se distingue 1.º de 2.º tiempo extra |

## 6. Pruebas hechas (4 de diciembre de 2026)

- `cd functions && npx tsc --noEmit`: sin errores. En la app (`npx tsc --noEmit` en la raíz) siguen los mismos 38
  errores de antes (i18n y PreviewTab), ninguno de básquetbol.
- Prueba local `functions/src/basketball/scripts/dry-run.ts`: usa el proveedor real y escribe JSON en una carpeta,
  nunca en Firestore. Corridas hechas:
  - **Temporada:** calendario NBA, NBA Cup y LNBP. Dio 1,530 filas, índices y estadísticas de 22 finales recientes.
  - **Tablas:** NBA (conferencias y divisiones) y LNBP.
  - **Mercado:** 0 partidos próximos con momios (la NBA no juega hasta el 6) y lectura de un partido real guardado.
  - **A pedido:**
    - Pistons con plantel de 20;
    - segunda consulta del mismo equipo atendida sin llamar al proveedor;
    - H2H Rockets–Suns;
    - LNBP 2025-26;
    - un pedido inválido rechazado.
  - **Relleno:** 391 partidos NBA en 40 consultas, después los líderes.
  - **LNBP:** fases con la segunda pasada.
  - **En vivo:**
    - una vuelta del sondeo (4 lecturas, 15 s entre ellas) sobre partidos de **EuroLiga en juego** (la NBA no jugaba
      a esa hora);
    - más una consulta de estadísticas en vivo.
    - Funcionó, y de ahí salió una corrección: en los descansos el proveedor llena con 0 los cuartos que faltan; se
      recortan.
  - **Avisos:** inicio, cierre apretado (solo una vez), final, rival pierde, paliza (en lugar de «pierde») y gran noche
    (41 puntos; triple-doble 12-10-11). Todo con lecturas inventadas.
- Consultas al proveedor usadas en total (exploración + pruebas): **97**. Saldo al terminar: 7,410 de 7,500.

Para repetir la prueba:

```bash
cd functions && npx tsc --outDir /tmp/bkbuild
```

```bash
NODE_PATH=$PWD/node_modules BK_OUT=/tmp/bk APISPORTS_BASKETBALL_KEY=<clave> NODE_USE_ENV_PROXY=1 node /tmp/bkbuild/basketball/scripts/dry-run.js
```

Los pasos se eligen con `BK_STEPS`; el encabezado del script explica cada uno y cuántas consultas gasta.

## 7. Cómo encenderlo (requiere permiso del dueño)

**Aprobado por el dueño el 4-dic-2026.** Los pasos 2 y 3 ya están en el código. Los pasos 1, 5 y 6 los hace
`scripts/encender-deportes.sh`, que el dueño corre en su Mac con su sesión de Firebase (NBA y NFL juntos).

1. **Secreto** (la clave de la cuenta de básquetbol, distinta de la de fútbol):

   ```bash
   firebase functions:secrets:set APISPORTS_BASKETBALL_KEY
   ```

2. **Exportar las funciones:** agregar esta línea al final de `functions/src/index.ts`:

   ```ts
   export { bkPollLive, bkSync, bkSyncStandings, bkSyncOdds, bkDaily, bkOnDemand, bkAdmin } from './basketball/functions';
   ```

3. **Reglas de Firestore:** en `firestore.rules`, junto al bloque de fútbol, agregar:

   ```
   // ── Basketball (since Dec 2026) ── written only by functions/src/basketball.
   match /bk_games/{id}          { allow read: if true; allow write: if false; }
   match /bk_game_details/{id}   { allow read: if true; allow write: if false; }
   match /bk_standings/{id}      { allow read: if true; allow write: if false; }
   match /bk_season_index/{id}   { allow read: if true; allow write: if false; }
   match /bk_player_seasons/{id} { allow read: if true; allow write: if false; }
   match /bk_team_seasons/{id}   { allow read: if true; allow write: if false; }
   match /bk_leaders/{id}        { allow read: if true; allow write: if false; }
   match /bk_odds/{id}           { allow read: if true; allow write: if false; }
   match /bk_teams/{id}          { allow read: if true; allow write: if false; }
   match /bk_h2h/{id}            { allow read: if true; allow write: if false; }
   // bk_meta stays server-only (no rule = denied).
   ```

4. **Índices de Firestore:**
   - El servidor no necesita índices compuestos: solo filtra `bk_player_seasons` por `seasonKey`, que es automático.
   - Si la app pide partidos de una liga por fecha (`where leagueId == … orderBy timestamp`), agregar en
     `firestore.indexes.json`:

     ```json
     { "collectionGroup": "bk_games", "queryScope": "COLLECTION",
       "fields": [ { "fieldPath": "leagueId", "order": "ASCENDING" }, { "fieldPath": "timestamp", "order": "ASCENDING" } ] }
     ```

   - Los partidos del día por rango de `timestamp` no necesitan índice. El calendario de un equipo sale de
     `bk_season_index`.

5. **Desplegar** solo lo de básquetbol:

   ```bash
   firebase deploy --only functions:bkPollLive,functions:bkSync,functions:bkSyncStandings,functions:bkSyncOdds,functions:bkDaily,functions:bkOnDemand,functions:bkAdmin,firestore:rules
   ```

6. **Llenar Firestore** sin esperar los horarios: llamar a `bkAdmin` con `adminToken` en este orden. Son unas 50
   consultas en total.
   1. `{ action: 'sync' }`
   2. `{ action: 'standings' }`
   3. `{ action: 'boxes' }`, el relleno de la temporada.
   4. `{ action: 'sync', leagues: ['63'] }`, solo si se quiere LNBP fuera de temporada.

7. **Avisos:** quedan apagados. Cuando la app ya se suscriba a los temas `bk_*`, poner `BK_PUSH_ENABLED=true` en
   `functions/.env` y volver a desplegar `bkPollLive`.

## 8. Avisos y Modo Estadio

Temas propios de básquetbol, que no chocan con los `fb_` de fútbol:

| Tema | Para qué |
| --- | --- |
| `bk_team_{id}_reminder` | Recordatorio de un equipo seguido |
| `bk_team_{id}_start` | Inicio de un partido de un equipo seguido |
| `bk_team_{id}_close` | Cierre apretado de un equipo seguido |
| `bk_team_{id}_final` | Final de un equipo seguido |
| `bk_game_{id}` | Campana en un partido (recordatorio, inicio, cierre apretado y final) |
| `bk_lead_{5\|15\|30}` | «¿Cuánto antes?» del recordatorio: el teléfono tiene solo el que eligió, y solo con «Recordatorio» encendido |
| `bk_player_{id}_night` | Gran noche de un jugador seguido |
| `bk_rival_{id}` | Modo Rival |
| `bk_mute_{gameId}` | «Silenciar este partido» |

Hechos (detección probada; envío apagado):

- B1 recordatorio 30, 15 o 5 min antes, según «¿Cuánto antes?» del teléfono (fase 5). El servidor manda los tres,
  cada uno a `(bk_team_{local}_reminder || bk_team_{visita}_reminder || bk_game_{id}) && bk_lead_{n} && !bk_mute_{id}`
  (cinco temas), así que cada teléfono recibe solo el suyo. Ventana de 3 min para cada uno (13–16 min para el de 15),
  y la foto del sondeo guarda cuáles ya salieron (`rem`: 15 → 1, 30 → 2, 5 → 4; el viejo `rem: 1` cuenta como el de
  15). Sin consultas al proveedor: sale de la puerta (`liveGate`).
- B2 empieza.
- B3 cierre apretado: una vez; en el último cuarto con ≤5 minutos y ≤5 puntos, o si se va a tiempo extra.
- B4 final.
- B5 gran noche: 30+ puntos o triple-doble.
- B6 rival pierde.
- B7 paliza de 20+, en lugar de B6.

Textos como en `NOTIFICACIONES_REGLAS.md`, con el visitante primero en la NBA. Usan el mismo enviador que fútbol.
Los datos del aviso llevan `sport: 'basketball'` y `gameId`: al tocarlo la app abre el partido (BkMatch).

«Seguir solo este partido» (la campana) promete «inicio, final y cierre apretado»: los tres llegan a `bk_game_{id}`
(revisado en la fase 5; también el recordatorio). Quien sigue al equipo y además tiene la campana recibe uno solo
(una condición por aviso).

**Pendiente:**

- **Modo Estadio**: retrasos de 3 y 5 minutos. Necesita la cola de envíos retrasados como `deliverDelayedPush` de
  fútbol, con temas por retraso.
- **B8**: rival eliminado en playoffs. Necesita contar la serie con el índice.
- Que quien sigue a los dos equipos no reciba también el aviso de rival del mismo partido.
- Tras la fase 5 hay que volver a desplegar `bkPollLive` (recordatorios por antelación).
