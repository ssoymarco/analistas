# Servidor de la NFL (fútbol americano)

Estado: **escrito y probado en local, sin desplegar.** Nada de esto corre en producción hasta que el dueño dé permiso y
se sigan los pasos de la sección 7. No escribe en Firestore de producción ni toca el servidor de fútbol ni el de
básquetbol.

El servidor lee al proveedor de datos de fútbol americano (suscripción **propia**, plan Pro desde el 2-dic-2026:
7,500 consultas al día, 300 por minuto; **vence el 2-ene-2027**) y deja todo listo en Firestore, en colecciones que
empiezan con `nfl_`. La app v2 **solo lee Firestore**, igual que en fútbol y básquetbol: nunca habla con el proveedor.

Liga: **NFL** (id 1): Salón de la Fama, pretemporada, 18 semanas y postemporada. Los partidos que el proveedor lista
sin equipos (la postemporada antes de definirse, id 0) y los del Pro Bowl (equipos AFC/NFC) no se guardan, como en el
prototipo.

> Nombre de las colecciones: `MULTIDEPORTE_PENDIENTES.md` hablaba de `af_*`; el encargo pidió `nfl_*` y así quedó.

## 1. Dónde está el código

| Archivo | Qué hace |
| --- | --- |
| `functions/src/shared/nfl/model.ts` | Forma de cada documento `nfl_*`, nombres de colecciones, temas de avisos y ayudas para leer los textos compactos. Lo comparten servidor y app. |
| `src/services/nfl/types.ts` | Tipos para la app (re-exporta el modelo) y lecturas listas para pantalla (`readIndexGame`, `readScoreSample`, `readPlayerGame`…). |
| `functions/src/nfl/apisports.ts` | Cliente del proveedor: secreto `APISPORTS_NFL_KEY`, contador de consultas y lectura del saldo del día. |
| `functions/src/nfl/apisports-types.ts` | Forma de las respuestas del proveedor (vistas en llamadas reales). |
| `functions/src/nfl/teams.ts` | Los 32 equipos: sigla, apodo, conferencia y división (la tabla del prototipo). |
| `functions/src/nfl/mapping.ts` | Traducción pura del proveedor a documentos (sin red ni Firestore). |
| `functions/src/nfl/store.ts` | Lectura y escritura. Firestore en las funciones; archivos JSON en la prueba local. |
| `functions/src/nfl/sync.ts` | Calendario, índice, compuerta del sondeo, reparación, tabla, lesiones, planteles, totales de temporada y relleno. |
| `functions/src/nfl/details.ts` | Anotaciones, estadísticas de equipo y de jugador de un partido (una consulta cada una). |
| `functions/src/nfl/aggregates.ts` | Cifras de temporada sin consultar: totales y lugares de equipo, totales y lugares de jugador, líderes y organigrama. |
| `functions/src/nfl/poll-live.ts` | Sondeo en vivo, hasta cada 5 s (el ritmo lo pone `functions/src/shared/pace.ts`). |
| `functions/src/nfl/odds.ts` | Lectura del mercado de los partidos de los próximos 7 días. |
| `functions/src/nfl/on-demand.ts` | Consulta a pedido (`nflOnDemand`), como `fbOnDemand` y `bkOnDemand`. |
| `functions/src/nfl/detect.ts` | Detección de avisos N1–N9 (pura). |
| `functions/src/nfl/notify.ts` | Envío de avisos (apagado por defecto). |
| `functions/src/nfl/functions.ts` | Las funciones programadas y las de llamada. **No** se exportan desde `index.ts`. |
| `functions/src/nfl/scripts/` | Prueba local (sección 6): con las respuestas guardadas del prototipo o con el proveedor real; escribe JSON. |

## 2. Colecciones y campos

Todas son de lectura pública y solo el servidor escribe. Ids en texto; horas en segundos unix; `updatedAt` lo pone
Firestore. En la NFL la app muestra **primero al visitante** (decisión del dueño); los documentos siempre dicen
`home`/`away` y no ordenan. Ningún documento nombra al proveedor ni a las casas de apuestas.

Firestore no acepta listas dentro de listas, así que lo compacto se guarda como **texto separado por comas**. La app
lo lee con las ayudas de `src/services/nfl/types.ts`.

### `nfl_games/{gameId}` — un partido (filas de la semana y marcador en vivo)

| Campo | Qué es |
| --- | --- |
| `season` | `"2026"` |
| `stage` | `pre` (incluye Salón de la Fama), `reg`, `post` |
| `round`, `roundLabel` | Semana: `reg_13` / «Semana 13», `pre_2` / «Pretemporada 2», `pre_hof` / «Salón de la Fama», `post_wc` / «Comodines», `post_div` / «Ronda divisional», `post_conf` / «Campeonatos de conferencia», `post_sb` / «Super Bowl» |
| `homeTeam`, `awayTeam` | `{ id, name, shortName («Chiefs»), code («KC»), conference, division («Oeste»), logo }` |
| `homeScore`, `awayScore` | `null` antes de empezar |
| `homeQuarters`, `awayQuarters` | Puntos por cuarto y, si hubo, tiempo extra como 5.º valor |
| `status` | `scheduled`, `live`, `finished`, `interrupted` (aplazado, cancelado) |
| `statusShort` | Código del proveedor: `NS`, `Q1`–`Q4`, `HT`, `OT`, `FT`, `AOT`, `PST`, `CANC` |
| `quarter`, `clock` | Cuarto (5 = tiempo extra) y **lo que queda** del cuarto, «11:04»; `null` fuera de juego o en descanso |
| `timestamp`, `date` | Patada inicial (la app agrupa por día local con `timestamp`); `date` es el día UTC |
| `venue`, `city`, `neutralVenue` | Sede; `neutralVenue` = no es el estadio habitual del local (Londres, Río, Melbourne…): la app la muestra |
| `winner` | `home`, `away`, `tie` (hay empates en temporada regular) o `null` |
| `hasDetail` | Ya se guardó el detalle final (anotaciones y estadísticas) |

### `nfl_game_details/{gameId}` — detalle del partido

| Campo | Qué es |
| --- | --- |
| `plays` | Anotaciones en orden: `{ quarter, clock (lo que quedaba), teamId, playerId, playerName, type (TD/FG/Safety), text (en inglés, la app lo traduce como el prototipo), home, away }` |
| `homeStats`, `awayStats` | Estadísticas de equipo en números: primeros y diez (total, pase, carrera, castigo), 3.ª y 4.ª oportunidad (hechas / intentos), jugadas, yardas, yardas por jugada, series, pase (yardas, completos, intentos, por pase, intercepciones lanzadas, capturas recibidas y yardas), carrera (yardas, acarreos, por acarreo), zona roja (anotaciones / llegadas), castigos y yardas, pérdidas (total, balones sueltos), posesión en segundos, y de la defensiva: intercepciones, balones recuperados, capturas, safeties, anotaciones defensivas, puntos permitidos |
| `players` | Un renglón por jugador y grupo: `{ id, name, teamId, group, s }`. Grupos y claves de `s` en `model.ts` (pase, carrera, recepción, intercepciones, defensa, regresos de patada y de despeje, patadas, despejes, balones sueltos). En pase va también `prt`, el rating de pasador con la fórmula pública |
| `timeline` | Marcador en vivo: `"seg,cuarto,segQueQuedan,local,visita"` (`readScoreSample`) |
| `statsTimeline` | Estadísticas de equipo en vivo cada 2 min: yardas, primeros y diez, jugadas, llegadas a zona roja, capturas y pérdidas de cada equipo (`readStatsSample`). Base del índice de presión por tramo |
| `playsFetchedAt`, `statsFetchedAt`, `playersFetchedAt` | Última lectura de cada parte |

### `nfl_season_index/{season}` — toda la temporada en un documento

| Campo | Qué es |
| --- | --- |
| `rounds` | Semanas en orden: `"reg_13|reg|Semana 13"` (`readRound`) — la `R` del prototipo |
| `games` | Cada partido: `"id,ts,semana,localId,visitaId,ptsLocal|-1,ptsVisita|-1,estado,sedeNeutral,cuartosLocal,cuartosVisita"` (`readIndexGame`) — la `G` del prototipo; sirve para la tira de semanas, «↩ Hoy», «Descansan», calendario de cada equipo, forma y puntos por cuarto |
| `teams` | Los 32 con estadio y ciudad habituales |
| `days` | Días UTC con partidos |
| `avgPoints` | Promedio de puntos por partido de temporada regular (la `AVG` del prototipo: «puntos esperados contra el promedio») |
| `pendingPostseason` | Partidos de postemporada que el proveedor ya lista sin equipos |

### `nfl_standings/{season}` — tabla

`rows`: un renglón por equipo con conferencia, división, lugar en la división, ganados, perdidos, empates, porcentaje,
puntos a favor y en contra, récord en casa, de visita, de conferencia y de división, racha (`G7`, `P2`, `E1`) y
`seed` (siembra «si la temporada terminara hoy»). `seeds`: los equipos de AFC y NFC en orden de siembra. La siembra se
calcula como el prototipo: primero los campeones de división, luego los demás, por porcentaje y diferencia de puntos.

### Cifras de temporada (se arman con lo guardado, sin consultar)

| Colección | Qué guarda |
| --- | --- |
| `nfl_team_seasons/{teamId}_{season}` | `games`: el renglón del equipo en cada partido (`readTeamGame`): puntos, yardas propias y permitidas (total, pase, carrera), pérdidas, robos, capturas hechas y recibidas, 3.ª oportunidad y zona roja |
| `nfl_team_stats/{season}` | Los 32 con sus totales de temporada regular y su lugar entre los 32 en cada cifra (la `TS` del prototipo, con las mismas claves). Empates comparten lugar |
| `nfl_player_seasons/{playerId}_{season}` | `games` (bitácora partido a partido, `readPlayerGame`), `totals` (temporada regular, la `ss` del prototipo), `ranks` (lugar en la NFL de cada total), `position`, `name`, y `providerByTeam` / `fgdByTeam` (totales del proveedor: jugada más larga, yardas después de atrapar, primeros y diez, goles de campo por distancia…; la `sx`). Las tres temporadas anteriores guardan solo `providerByTeam`: es la **Trayectoria** |
| `nfl_leaders/{season}` | Ocho categorías del perfil de liga (yardas por pase, pases de anotación, yardas por tierra, yardas por recepción, anotaciones, tacleadas, capturas, intercepciones), 25 por categoría |
| `nfl_teams/{teamId}` | `roster` (plantel con posición, grupo, número, edad, experiencia y foto) y `depth`: **organigrama calculado** con el método del prototipo (uso real en los últimos cinco partidos, solo el plantel actual) |
| `nfl_players/{playerId}` | Ficha: nombre, posición, grupo, número, edad, estatura en cm, peso en kg, universidad, experiencia, equipo y foto |

### `nfl_injuries/{teamId}` — reporte de lesiones

`report`: el último reporte (designaciones de la liga en inglés: Questionable, I.L., PUP, NFI, Sidelined…; la app las
traduce como el prototipo). `byRound`: el último reporte visto **en cada semana**, porque el proveedor solo conserva el
más reciente y así no se pierden los inactivos del partido anterior.

### `nfl_odds/{gameId}` — lectura del mercado (sin nombrar casas)

`ph` (probabilidad de que gane el local), `spread` (hándicap del local en la línea pareja: +2.5 = el visitante es
favorito por 2.5), `total`, `qb` (yardas por pase esperadas de cada mariscal, `"Patrick Mahomes|236.5"`), `tdHome` /
`tdAway` (tres candidatos a anotar con su probabilidad), `history` (lecturas anteriores: el movimiento). Es la `O` del
prototipo.

### A pedido (los escribe `nflOnDemand`)

| Pedido | Documento | Consultas | Vigencia |
| --- | --- | --- | --- |
| `{ kind: 'team', teamId }` | `nfl_teams/{id}` y `nfl_injuries/{id}` | 2 | 24 h |
| `{ kind: 'h2h', teamA, teamB }` | `nfl_h2h/{menor}_{mayor}`: enfrentamientos desde 2010 sin pretemporada, `"fecha,visitaId,localId,ptsVisita,ptsLocal"` | 1 | 24 h |
| `{ kind: 'game', gameId }` | Detalle de un partido terminado que no lo tenga | 3 | una vez |
| `{ kind: 'player', playerId }` | Ficha de un jugador que no esté en los planteles | 1 | una vez |
| `{ kind: 'season', season }` | Índice y tabla de una temporada **anterior** | 2 | una vez |

A pedido se detiene si quedan menos de 1,500 consultas del día, para que el sondeo en vivo siempre tenga margen.

### `nfl_meta/*` — solo servidor (la app no lo lee)

| Documento | Qué guarda |
| --- | --- |
| `quota` | Saldo del día |
| `season` | Temporada en curso y su primer y último día de partidos |
| `liveGate` | Partidos de hace 6 h a 24 h adelante |
| `liveSnapshot` | Lo último que vio el sondeo, con marcas de avisos ya enviados |
| `standingsDirty`, `aggDirty` | Tablas y cifras de temporada pendientes de rehacer |
| `fp_{temporada}` | Huellas para no reescribir lo que no cambió |
| `detailMisses` | Reintentos de detalles que no llegaron |
| `rosterFp` | Huella del último plantel guardado de cada equipo |
| `lease_poll` | Evita que dos sondeos se encimen |

## 3. Tareas y horarios

| Función | Cuándo | Qué hace | Consultas |
| --- | --- | --- | --- |
| `nflPollLive` | Cada minuto | Si hay partidos en juego o por empezar (20 min antes), lee el marcador **hasta 12 veces por minuto, cada 5 s**, según el saldo del día (una consulta por día UTC para todos los partidos de ese día; ver sección 4); anotaciones cuando cambia el marcador (reintentos cada 15 s); estadísticas de equipo cada minuto y de jugadores cada 2 min (cada 2 y 4 min si el saldo no alcanza); detalle final; recordatorios; reporte de lesiones de 120 a 60 min antes (inactivos). Si no hay nada, no consulta | ver sección 4 |
| `nflSync` | Cada 10 min | Calendario de toda la temporada (1 consulta), índice, compuerta del sondeo, reparación de finales sin detalle (3 días), tabla si terminó un partido, cifras de temporada si hay finales nuevos. Fuera de temporada, una vez al día | 1–2 |
| `nflSyncOdds` | 13:07 y 21:07 UTC | Mercado de los partidos de los próximos 7 días | 1 por partido |
| `nflDaily` | 10:17 UTC | Lesiones de los 32 equipos y tabla; **los martes** también planteles y totales del proveedor; cifras de temporada | 33 (martes 97) |
| `nflOnDemand` | Al abrir una pantalla | Sección 2, «A pedido» | 0–3 |
| `nflAdmin` | A mano | `sync`, `standings`, `details`, `rosters`, `injuries`, `totals`, `history`, `odds`, `aggregates` | sección 7 |

## 4. Presupuesto diario de consultas (cuenta de la NFL, tope 7,500)

El día del proveedor termina a las 00:00 UTC, así que un domingo se reparte en dos días. Cálculo con la semana 14
de 2026 (7 partidos a las 18:00 UTC, 4 a las 21:05/21:25 y el de la noche a las 01:20 UTC del lunes):

Decisión del dueño (5-dic-2026): **usar la cuenta hasta el límite**. El marcador ya no se lee un número fijo de veces:
cada minuto el sondeo reparte lo que queda del día entre los minutos de partido que faltan hasta las 00:00 UTC y lee
hasta **12 veces por minuto (cada 5 s)**. Guarda 1,000 consultas para lo demás (calendario, lesiones, mercado, pedidos
de la app y los guiones del prototipo, que usan la misma cuenta). Cuenta las estadísticas y anotaciones de los partidos
en juego antes de repartir: si con estadísticas cada 1 y 2 min no alcanzan 4 lecturas del marcador por minuto, las
estadísticas vuelven a cada 2 y 4 min. Cada partido cuenta desde 20 min antes hasta 3.5 h después de su hora
(`NFL_PACE` en `poll-live.ts`).

| Concepto | Domingo (UTC) | Lunes (UTC) |
| --- | --- | --- |
| Marcador (5–12 por minuto × ~380 / ~245 min con partidos) | ~2,300 | ~2,900 |
| Estadísticas de equipo (cada 2 min con 7–11 partidos; cada minuto con pocos) | ~1,300 | ~380 |
| Estadísticas de jugadores (cada 4 min con muchos partidos; cada 2 con pocos) | ~650 | ~190 |
| Anotaciones (cuando cambia el marcador, reintentos cada 15 s) | ~150 | ~40 |
| Detalle final (3 por partido) | ~21 | ~15 |
| Inactivos antes del partido (2 equipos cada 10 min, de 120 a 60 min antes) | ~132 | ~12 |
| Calendario cada 10 min, tabla, lesiones diarias, mercado | ~300 | ~300 |
| A pedido (equipos, historial, fichas) | ~50 | ~50 |
| **Total** | **≈ 4,900** | **≈ 3,900** |

El reparto se ajusta solo cada minuto: si los guiones del prototipo gastan, el marcador lee menos veces; si quedan
pocos partidos en juego, lee más. Un día sin partidos: unas 250 (martes, 320). Además del reparto, el sondeo se frena
solo si el saldo baja:

| Saldo del día | Lecturas del marcador por minuto | Estadísticas en vivo | Inactivos |
| --- | --- | --- | --- |
| Menos de 1,500 | Según el reparto | Sí | No |
| Menos de 1,200 | Según el reparto | Solo de equipo | No |
| Menos de 800 | 2 | Solo de equipo | No |
| Menos de 600 | 2 | No | No |
| Menos de 300 | 1 | No | No |
| Menos de 100 | 1 cada 2 minutos | No | No |
| Menos de 20 | Nada | No | No |

Cada cuánto actualiza el proveedor la NFL **falta medirlo** (pendiente 1); en básquetbol lo hace cada ~30 s.

Relleno inicial (una sola vez, sección 7): unas 800 consultas.

**Cuidado:** la cuenta se comparte con los guiones del prototipo (`nfl_fetch.py`, `nfl_medir.py`). Hoy, 4-dic a las
19:30 UTC, ya iban unas 1,780 consultas del día antes de esta prueba (63).

Escrituras en Firestore en un domingo: unas 40,000 (solo lo que cambió: leer más seguido no escribe más; y cada reconstrucción de
cifras de temporada reescribe hasta ~3,500 documentos). Son centavos al día.

## 5. Lo que el proveedor no da y cómo se resolvió

| Falta | Solución |
| --- | --- |
| Organigrama (depth chart) | Se calcula con el uso real de los últimos cinco partidos (método del prototipo) → `nfl_teams.depth` |
| Siembra de postemporada | Se calcula (campeones de división 1–4, comodines 5–7) → `nfl_standings.seed`. Sin los desempates completos de la NFL |
| Rating de pasador (el suyo es otro índice) | Fórmula pública → `players[].s.prt` y `passerRating()` |
| Totales de equipo y lugar entre los 32 | Se suman los partidos guardados → `nfl_team_stats` |
| Partidos jugados del jugador | Se cuentan sus partidos → `totals.gp` |
| Inactivos de partidos anteriores | Se guarda el último reporte de cada semana → `nfl_injuries.byRound` |
| Sede neutral | Se compara con el estadio habitual del local → `neutralVenue` |
| Apellidos sin guion en estadísticas («SmithNjigba») | El nombre del plantel reemplaza al de las estadísticas en `nfl_player_seasons` |
| Logotipo de la liga | No se guarda: la app usa su balón propio |
| Jugada por jugada, series, titulares, estadísticas por cuarto, clima, TV, árbitros, entrenadores | No hay. Las estadísticas por tramo saldrán de `statsTimeline` (solo partidos seguidos en vivo) |

## 6. Pruebas hechas (4 de diciembre de 2026)

- `cd functions && npx tsc --noEmit`: limpio.
- **Sin consultar** (`NFL_MODE=offline`): todo el servidor contra las respuestas que guardó el prototipo
  (`nfl_api.tar.gz`: calendario, tabla, 179 detalles, planteles, lesiones, totales 2023–2026, momios, historiales), con
  el reloj en el 2-dic-2026. Luego se comparó lo que quedó en los JSON con los datos del prototipo
  (`proto/nfl.json`). **Todo coincide**:
  - semanas (22) y los 321 partidos: semana, equipos, estado, sede neutral y puntos por cuarto;
  - promedio de puntos (46.2), estadio y ciudad de los 32;
  - tabla de los 32;
  - totales de equipo y su lugar entre los 32 (salvo empates, donde el prototipo da un orden arbitrario y aquí
    comparten lugar);
  - organigrama de los 32 equipos;
  - totales de temporada de 1,723 jugadores, cifras extra de 774 y 2,787 renglones de trayectoria;
  - momios de los 14 partidos.
  También se repitió el final de Panthers en Buccaneers por el sondeo: salieron el final, la paliza al rival, la última
  anotación, el aviso del jugador y los «gran partido».
- **Con el proveedor real** (`NFL_MODE=live`): **63 consultas**. Calendario 2026 (321 partidos, 7 de postemporada aún
  sin equipos), tabla, los 16 partidos de la semana 12 con anotaciones y estadísticas, el jueves de la semana 14
  reparado, planteles, lesiones y totales de dos equipos, cifras de temporada, momios de 3 partidos, un historial y
  la consulta a pedido. Saldo al terminar: 5,657 de 7,500. **No había partidos en vivo** (viernes): el sondeo no
  consultó. Los JSON quedaron en la carpeta temporal de la sesión.

Para repetirla:

```bash
cd functions && npx tsc --outDir /tmp/nflbuild
```

```bash
NODE_PATH=$PWD/node_modules NFL_OUT=/tmp/nfl APISPORTS_NFL_KEY=… NODE_USE_ENV_PROXY=1 node /tmp/nflbuild/nfl/scripts/dry-run.js
```

Sin consultar: agregar `NFL_MODE=offline NFL_RAW=<carpeta api_nfl> NFL_PROTO=<proto/nfl.json>`.

## 7. Cómo encenderlo (requiere permiso del dueño)

**Aprobado por el dueño el 4-dic-2026.** Los pasos 2 y 3 ya están en el código. Los pasos 1, 5 y 6 los hace
`scripts/encender-deportes.sh`, que el dueño corre en su Mac con su sesión de Firebase (NBA y NFL juntos).

1. **Secreto** (la clave de la cuenta que tiene la suscripción de fútbol americano):

   ```bash
   firebase functions:secrets:set APISPORTS_NFL_KEY
   ```

2. **Exportar las funciones:** agregar esta línea al final de `functions/src/index.ts`:

   ```ts
   export { nflPollLive, nflSync, nflSyncOdds, nflDaily, nflOnDemand, nflAdmin } from './nfl/functions';
   ```

3. **Reglas de Firestore:** en `firestore.rules`, junto al bloque de fútbol, agregar:

   ```
   // ── NFL (since Dec 2026) ── written only by functions/src/nfl.
   match /nfl_games/{id}          { allow read: if true; allow write: if false; }
   match /nfl_game_details/{id}   { allow read: if true; allow write: if false; }
   match /nfl_season_index/{id}   { allow read: if true; allow write: if false; }
   match /nfl_standings/{id}      { allow read: if true; allow write: if false; }
   match /nfl_team_seasons/{id}   { allow read: if true; allow write: if false; }
   match /nfl_team_stats/{id}     { allow read: if true; allow write: if false; }
   match /nfl_player_seasons/{id} { allow read: if true; allow write: if false; }
   match /nfl_players/{id}        { allow read: if true; allow write: if false; }
   match /nfl_leaders/{id}        { allow read: if true; allow write: if false; }
   match /nfl_teams/{id}          { allow read: if true; allow write: if false; }
   match /nfl_injuries/{id}       { allow read: if true; allow write: if false; }
   match /nfl_odds/{id}           { allow read: if true; allow write: if false; }
   match /nfl_h2h/{id}            { allow read: if true; allow write: if false; }
   // nfl_meta stays server-only (no rule = denied).
   ```

4. **Índices de Firestore:** no hacen falta. El servidor solo filtra `nfl_player_seasons` por `season` (automático).
   La semana se lee del índice de temporada y los partidos del día por rango de `timestamp`.

5. **Desplegar** solo lo de la NFL:

   ```bash
   firebase deploy --only functions:nflPollLive,functions:nflSync,functions:nflSyncOdds,functions:nflDaily,functions:nflOnDemand,functions:nflAdmin,firestore:rules
   ```

6. **Llenar Firestore** sin esperar los horarios: llamar a `nflAdmin` con `adminToken` en este orden. Son unas 800
   consultas en total, una sola vez.
   1. `{ action: 'sync' }` (1 + la reparación de los últimos 3 días)
   2. `{ action: 'standings' }` (1)
   3. `{ action: 'rosters' }` (32)
   4. `{ action: 'injuries' }` (32)
   5. `{ action: 'totals' }` (32)
   6. `{ action: 'history' }` (96: trayectoria de las tres temporadas anteriores)
   7. `{ action: 'details' }` dos veces (300 partidos por llamada; ~570 consultas para la temporada regular a inicios
      de diciembre). Al final rehace las cifras de temporada.
   8. `{ action: 'odds' }` (~16)

7. **Avisos:** quedan apagados. Cuando la app ya se suscriba a los temas `nfl_*`, poner `NFL_PUSH_ENABLED=true` en
   `functions/.env` y volver a desplegar `nflPollLive`.

## 8. Avisos y Modo Estadio

Temas propios de la NFL, que no chocan con los `fb_` de fútbol ni los `bk_` de básquetbol:

| Tema | Para qué |
| --- | --- |
| `nfl_team_{id}_reminder` | N1 recordatorio |
| `nfl_team_{id}_inactives` | N2 inactivos confirmados |
| `nfl_team_{id}_start` | N3 patada inicial |
| `nfl_team_{id}_scoring` | N4 anotaciones |
| `nfl_team_{id}_close` | N5 cierre apretado |
| `nfl_team_{id}_final` | N6 final |
| `nfl_player_{id}` | N7 tu jugador anota y N8 gran partido |
| `nfl_rival_{id}` | N9 Modo Rival |
| `nfl_game_{id}` | Campana en un partido (recordatorio, patada inicial, anotaciones, cierre y final) |
| `nfl_lead_{5\|15\|30}` | «¿Cuánto antes?» del recordatorio: el teléfono tiene solo el que eligió, y solo con «Recordatorio» encendido |
| `nfl_mute_{gameId}` | «Silenciar este partido»: apaga todo lo del partido, también lo del jugador |

Hechos (detección probada; envío apagado). Textos como en `NOTIFICACIONES_REGLAS.md`, con el visitante primero
(«Chiefs en Rams», «Chiefs 14-7 Rams»):

- N1 recordatorio 30, 15 o 5 min antes, según «¿Cuánto antes?» del teléfono (fase 5). El servidor manda los tres,
  cada uno a `(nfl_team_{local}_reminder || nfl_team_{visita}_reminder || nfl_game_{id}) && nfl_lead_{n} &&
  !nfl_mute_{id}` (cinco temas). Ventana de 3 min para cada uno; la foto del sondeo guarda cuáles salieron (`rem`:
  15 → 1, 30 → 2, 5 → 4).
- N2 inactivos: cuando el reporte del equipo trae inactivos para el partido (se lee de 120 a 60 min antes), con hasta
  tres nombres.
- N3 patada inicial.
- N4 anotación (touchdown, gol de campo o safety, con el punto extra o la conversión en el mismo aviso), con la
  jugada traducida como en el prototipo. Desde la fase 5 llega también a quien sigue solo ese partido con la campana
  («inicio, anotaciones y final»): `(equipo A || equipo B || nfl_game_{id}) && !mute`, una sola condición, así que
  quien sigue al equipo y tiene la campana recibe una vez.
- N5 cierre apretado: una vez, la primera vez que en el último cuarto la diferencia es de 8 o menos, o tiempo extra.
- N6 final.
- N7 tu jugador anota (touchdown o gol de campo).
- N8 gran partido, al terminar: 300+ yardas o 3+ pases de anotación; 100+ yardas por tierra o por recepción; 2+
  anotaciones; 2+ capturas; 2+ intercepciones; 4+ goles de campo. **Números propuestos: confirmar con el dueño.**
- N9 rival: un solo aviso, el más fuerte: eliminado en postemporada, paliza (17+) o perdió. Con empate no hay aviso.

Usan el mismo enviador que fútbol (`sendFcm`). Los datos llevan `sport: 'nfl'` y `gameId`: al tocar el aviso la app
abre el partido (NflMatch).

## 9. Pendientes

1. **Medir el vivo** (Chiefs en Rams estaba programado). De eso dependen: los códigos de estado en juego, cada cuánto
   cambian marcador y estadísticas (para fijar 15 s / 2 min / 4 min), el índice de presión por tramo y las
   estadísticas por cuarto (`statsTimeline`), y cuándo salen de verdad los inactivos (N2).
2. **Renovar el plan antes del 2-ene-2027**: vence antes de la postemporada (comodines, 9–11 de enero).
3. **Modo Estadio**: retrasos de los avisos. Necesita la cola de envíos retrasados como `deliverDelayedPush` de fútbol.
4. N7 no debe duplicarse si sigues al equipo con anotaciones encendidas: necesita los ajustes del teléfono, no solo
   temas (igual que en fútbol). Y quien sigue a los dos equipos no debe recibir también el aviso de rival.
5. Fotos de relleno: la mitad de los jugadores tiene la misma imagen «no disponible». El prototipo la detecta por su
   huella y pone iniciales; el servidor guarda la dirección tal cual. Falta decidir si se detecta en el servidor (una
   descarga por foto nueva) o en la app.
6. Siembra con los desempates oficiales de la NFL (hoy: porcentaje y diferencia de puntos, como el prototipo).
7. Postemporada: el proveedor aún no lista el Super Bowl y deja equipos en 0; la semana 18 trae fecha provisional. El
   calendario cada 30 min lo corrige solo cuando el proveedor actualice.
8. Línea ofensiva: los planteles casi no la traen (0–6 por equipo); la cancha la dibuja sin nombres.
9. Temporadas anteriores (perfil de liga): `nflOnDemand { kind: 'season' }` arma índice y tabla. Líderes de temporadas
   anteriores: por decidir con el dueño (32 consultas por temporada, desde 2022).
10. Tras la fase 5 hay que volver a desplegar `nflPollLive` (recordatorios por antelación y anotaciones al partido
    seguido).
