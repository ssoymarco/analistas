# Migración Sportmonks → API-Sports — estado y traspaso

Última actualización: 25 nov 2026. Rama de trabajo: `claude/bold-rubin-hqhclo` (parte de
`claude/pensive-franklin-4gbgin`, que contiene `feature/live-activities` + el backend nuevo).
Inventario de datos disponible: https://claude.ai/artifact/Mhi5LVy6ZiBXRwLSiRorh8

## Decisiones del dueño (no re-litigar)

- Proveedor único de fútbol: **API-Sports** (plan Pro, 7,500 llamadas/día, 300/min, vence 23-dic-2026).
  Sportmonks está cancelado. Básquet, F1, NFL y béisbol están en plan Free (100/día) — solo para desarrollo.
- Ligas: **todas** las de API-Sports, ordenadas por importancia: Liga MX > Premier > LaLiga > MLS > Champions…
  Lógica en `functions/src/shared/football/leagues.ts` (`getLeaguePopularity`, `compareLeagues`), con
  overrides por país (EE. UU. pone MLS primero). Las ~1,200 ligas no curadas van al final por heurística.
- Índice de presión: lo calculamos nosotros (`computePressureShare` en `football/mapping.ts`).
- Árbitro: solo el nombre. Clima y canales de TV: API-Sports no los tiene → ocultos.
- Notificaciones: se conservan TODAS las reglas de la rama del dueño (Modo Estadio, Modo Rival,
  "Silenciar este partido", jugador seguido, roja anulada, VAR honesto, retraso pre-partido, Live Activities).
- Forma de trabajar con el dueño: español, y en la terminal **un paso a la vez** ("no te adelantes").
  La Mac del dueño (`~/Analistas`) aún no se conecta por Remote Control: los despliegues los corre él.
  No desplegar a Firebase ni publicar a tiendas sin su permiso.

## Estado

| Pieza | Estado |
| --- | --- |
| Backend programado (`fbPollLive`, `fbSyncFixtures`, `fbSyncStandings`, `fbDailyLeagues`, `fbAdmin`) | **En producción** desde el 25-nov-2026 |
| Backend bajo demanda (`fbOnDemand`) + reglas + índices | Hecho en la rama, **sin desplegar** |
| App leyendo `fb_*` (Fase 3 completa) | Hecho en la rama, **sin publicar** |
| Migración de favoritos y topics al primer arranque | Hecho en la rama, sin publicar |
| Bug de la pestaña En Vivo (nombres de estadísticas) | Corregido |

### Backend en producción (`functions/src/football/`, proyecto `analistas-8ba26`, us-central1)

| Función | Frecuencia | Qué hace |
| --- | --- | --- |
| `fbPollLive` | cada min (de 1–4 lecturas según liga hasta 4–12 si el saldo del día alcanza; ver «Ritmo en vivo») | `/fixtures?live=all`, detector de cambios, pushes, detalle, Live Activities |
| `fbSyncFixtures` | cada 5 min | todos los partidos de ayer…+14 días, gate del poller, retrasos de kickoff |
| `fbSyncStandings` | cada 10 min | tablas de ligas que terminaron un partido |
| `fbDailyLeagues` | 04:17 UTC | catálogo de ligas, tablas, goleadores, índice de equipos |
| `fbAdmin` | callable (BACKFILL_TOKEN) | sync manual de fechas, catálogo, tablas |

También siguen: `onWallpaperEntryCreated`, `deliverDelayedPush`, `reportFcmToken`, `sendTestPush`.

### Backend bajo demanda (nuevo, por desplegar): `fbOnDemand`

Callable pública (`functions/src/football/on-demand.ts`). La app **lee el documento de Firestore** y solo
llama a la función si falta o ya caducó (`expiresAt`); la función vuelve a comprobar la frescura, consulta
API-Sports y guarda el documento con su TTL. Así cada dato le cuesta a API-Sports una llamada por TTL sin
importar cuántos usuarios lo abran, y la llave nunca sale del servidor.

| `kind` | Documento | Llamadas | TTL |
| --- | --- | --- | --- |
| `match` | `fb_matches/{id}` + `fb_match_details/{id}` (ligas sin poller, partidos viejos, alineaciones) | 1 | reglas en `shared/football/freshness.ts` |
| `matchPreview` | `fb_match_previews/{id}`: H2H, bajas, predicción + comparación, forma, estadio | 2–5 | 12 h → 45 min según cercanía; congelado al empezar |
| `day` | `fb_matches` de una fecha UTC **fuera** de la ventana ayer…+14 (resultados antiguos, partidos lejanos). Marcador en `fb_meta/day_{fecha}` | 1 por fecha | pasado: definitivo; futuro o vacío: 1 vez al día. Rango permitido: −400…+180 días |
| `team` | `fb_teams/{id}`: ficha, estadio, DT, plantilla, competencias, liga principal | 4 | 24 h |
| `teamFixtures` | `fb_team_fixtures/{id}_{temporada}`: temporada completa, todas las competencias | 1 | 6 h |
| `teamStats` | `fb_team_stats/{id}_{liga}_{temporada}` | 1 | 12 h |
| `player` | `fb_players/{id}`: perfil, estadísticas de las 2 últimas temporadas, carrera | 3 | 24 h |
| `coach` / `venue` / `league` | `fb_coaches`, `fb_venues`, `fb_leagues` (temporadas de la liga) | 1 | 7 d / 30 d / 7 d |
| `leagueFixtures` | `fb_league_fixtures/{liga}_{temporada}`: calendario (máx. 1,400 filas) | 1 | 6 h (30 d si la temporada ya terminó) |
| `standings` / `topPlayers` | los mismos `fb_standings` / `fb_topscorers` para ligas o temporadas que el sync no cubre | 1 / 3 | 3 h / 12 h |
| `search` | `fb_search/{consulta}`: equipos y jugadores | 2 | 7 d |
| `legacyPlayers` | `fb_legacy_players/{idSportmonks}`: id nuevo de un jugador seguido (apellido + fecha de nacimiento, usando el archivo `players/*`) | 1–3, una sola vez | permanente |

**Ritmo en vivo** (decisión del dueño del 5-dic-2026: usar la cuenta hasta el límite para los avisos en vivo;
`football/pace.ts`): el poller lee por lo menos como antes (cada 15 s con una liga principal en vivo, 30 s
prioritaria, 60 s menor) y más seguido cuando el saldo del día alcanza: hasta cada **5 s** (principal), **10 s**
(prioritaria) y **15 s** (menor). Cada minuto reparte lo que queda del día (hasta las 00:00 UTC) entre los minutos
de partido que faltan, después de guardar 1.5 llamadas por minuto para todo lo demás (pedidos de la app, sync,
tablas), 1 por minuto de partido para el detalle y 700 de margen. Si un minuto se alarga, deja de leer a los 52 s
para no encimarse con el siguiente. En una simulación de un sábado lleno (partidos cada 15 min de 10:00 a 23:45
UTC) lee entre 4 y 7 veces por minuto; en un día ligero, hasta 10.

**Modo Estadio no cambia de hora**: leer más seguido encuentra el evento antes (en promedio, media pausa de
lectura antes). Las copias retrasadas esperan esa diferencia de más (`estadioExtraSec`: hasta 5 s en ligas
principales, 25 s en prioritarias, 28 s en menores), así que llegan, en promedio, cuando llegaban con el ritmo
anterior. Solo se adelantan los avisos en vivo.

**Guardia de cuota**: antes de cada consulta compara lo que queda del día contra una reserva para el
poller: lo que necesita a su ritmo anterior durante los minutos de partido que faltan, más el detalle y el sync
(`onDemandLine`, con la compuerta del poller leída cada 5 min; sin ella, ~3 llamadas por minuto restante + 200).
El poller nunca baja de esa línea más el margen, así que la app conserva su parte todo el día. Si no alcanza, sirve el documento viejo o responde
`resource-exhausted`; los marcadores en vivo y los avisos nunca se quedan sin llamadas. Además:

- deja 80 llamadas libres por minuto para el poller (el plan permite 300/min);
- peticiones iguales que llegan a la vez comparten una sola consulta al proveedor;
- un id que el proveedor no conoce se recuerda 6 h (`fb_meta/nf_*`) y no se vuelve a pagar;
- la búsqueda y la traducción de jugadores viejos son de baja prioridad (dejan 500 llamadas extra);
- cuando el presupuesto se acaba, la app espera 4 min antes de volver a pedir el detalle de un partido.

**Filas de tabla sin equipo**: API-Sports a veces devuelve una fila sin id ni escudo (visto: León, Liga MX
2026). `standings-repair.ts` identifica al equipo con la tabla anterior o con `/teams?league=&season=`
antes de guardar (1 llamada la primera vez, 0 después).

`fbDailyLeagues` ahora también escribe `fb_meta/teamIndex` (equipos de las ligas curadas, para búsqueda
instantánea) y el catálogo lleva inicio/fin de temporada (`b`, `e`).

### Colecciones y topics

Lectura pública, escritura solo servidor; formas en `functions/src/shared/football/model.ts`:
`fb_matches`, `fb_match_details`, `fb_standings`, `fb_topscorers`, `fb_meta/leagueCatalog`,
`fb_meta/teamIndex`, `fb_meta/teamFamilies` y las de bajo demanda de la tabla anterior
(`fb_legacy_players` es privada).

**Topics FCM** (`FbTopics` en `model.ts`, el cliente usa ese mismo objeto): `fb_team_{id}_{goals|cards|live}_{d0|d2|d5|d10}`,
`fb_team_{id}_{kickoff|lineups|reminders}`, `fb_team_{id}_rival_*`, `fb_player_{id}_{goals|cards|lineups}`,
`fb_mute_{matchId}`. El servidor sigue mandando los avisos inmediatos a los topics viejos
`team_{idSportmonks}_*` (dual-send, sin matchId) para builds viejas; se apaga con `FB_LEGACY_DUAL_SEND=false`.

**Quién recibe qué** (`route` en `notify.ts`; regla del dueño desde el 25-nov-2026): seguir a un equipo
es enterarse de **todo el partido** — cada evento llega a quien sigue a cualquiera de los dos equipos — y
cada interruptor de "Notificaciones de este partido" tiene su propio topic: goles (`goals`), rojas
(`cards`), amarillas (`yellow`), cambios (`subs`), medio tiempo/final (`live`), inicio (`kickoff`),
alineaciones (`lineups`), recordatorio (`reminders`). Antes las tarjetas y los cambios solo avisaban al
equipo del jugador, y amarillas/cambios viajaban dentro de `cards`/`live` (llegaban aunque su interruptor
estuviera apagado). El aviso de Modo Rival por roja se omite para quien ya recibe la roja normal por
seguir al otro equipo.

**Modo Estadio — copias retrasadas** (`dispatchFootballChanges` + `deliverDelayedPush`; parche de servidor
del 26-nov-2026, sin cambios en la app):
- Cada copia retrasada se encola **esperando** a Cloud Tasks y con dos reintentos (`enqueueDelayed`); antes
  salía sin esperar y un fallo era un aviso perdido. Si aun así falla queda un error en los logs:
  `Modo Estadio: delayed push lost`.
- **Builds anteriores con Modo Estadio prendido**: solo están suscritas a `team_{idSportmonks}_*_d2/_d5/_d10`,
  y el dual-send cubría nada más los topics inmediatos → no recibían goles, rojas, medio tiempo ni final.
  Ahora cada copia retrasada tiene su gemela para esos topics (tarea aparte, id `fbl_…`, `data.legacy = '1'`,
  etiqueta `legacy-goal-estadio`). Se apaga junto con `FB_LEGACY_DUAL_SEND=false`.
- **Gol anulado / roja revocada**: la corrección ya no va solo a `_d0`. Sigue a cada bucket que **ya había
  recibido** el evento (`delayedBucketsFor`: tiempo entre el anuncio y la anulación ≥ retraso del bucket,
  con 15 s de margen) y llega con ese mismo retraso. Los buckets que aún no lo recibían siguen igual: el
  guard de VAR descarta su copia y no hay nada que corregir. El detector guarda en el snapshot cuándo
  anunció el último gol (`gt`) y cada roja (`rt`), y cuándo dejó de verla (`rx`).

**Modo Estadio por partido (v2)** — sustituye al interruptor global. Diseño aprobado por el dueño sobre
maqueta (26-nov-2026): https://claude.ai/artifact/KY8qJMc9ppr9poZfBcV1qL
- **Qué ve el usuario**: el 🏟️ de un partido abre una hoja con dos opciones — *Cable o antena · 3 minutos*,
  *Streaming · 5 minutos* — y "Activar en este partido". Solo ese partido se retrasa; se apaga solo al
  terminar. En iPhone, al mantener presionado un aviso del partido: "Activar Modo Estadio"; en un aviso ya
  retrasado: "Me spoileó · sumar 3 minutos" (tope 10) y "Apagar Modo Estadio". El servidor confirma con
  otra notificación. Ya no hay interruptor en Perfil ni en Ajustes; el onboarding solo lo presenta.
- **Cómo funciona** (`functions/src/football/estadio.ts`, contrato en `shared/football/estadio.ts`): la app
  hace UNA llamada a la callable `fbEstadio` (`src/services/estadio.ts`). El servidor suscribe el token a
  `fb_mute_{partido}` (todos los envíos normales ya lo excluyen) y a `fb_hold_{partido}` (lo excluyen los
  avisos de jugador seguido, que ignoran el mute a propósito), y guarda la sesión en `fb_estadio`
  (solo servidor). En cada tanda de cambios, `dispatchEstadioSessions` entrega a las sesiones del partido
  **por token**, con su retraso, por la misma cola `deliverDelayedPush` (guard de VAR incluido).
- **Reglas**: se retrasa lo detectado después de activar (lo anterior ya llegó por topics → ni repite ni
  pierde); también rival y jugadores seguidos; inicio/alineaciones/recordatorio nunca se retrasan;
  "Silenciar este partido" manda sobre el modo (la sesión se cierra y el dispositivo queda mudo); al
  apagar, lo que ya estaba en cola llega igual; al final del partido la sesión caduca (retraso + 2 min)
  y `sweepEstadioSessions` (1×/min, en el poller) saca al dispositivo de los dos topics. Tope: 4 h tras
  el inicio. Con `ESTADIO_DELAY_ENABLED=false` las sesiones reciben al momento.
- **Lo que quiere cada dispositivo** lo manda la app al activar: sus interruptores (con los ajustes de
  "Notificaciones de este partido"), sus rivales en ese partido y sus jugadores seguidos.
- **Live Activities**: sin cambios, no se retrasan (decisión del dueño: quien usa una no usa la otra).
- **Builds anteriores**: siguen con el modo global y los topics `_d2/_d5/_d10`, que el servidor sigue
  atendiendo. La build nueva vive siempre en `_d0`; `prefs.estadioMode/estadioDelay` se conservan en la
  nube tal cual (un dispositivo viejo de la misma cuenta los lee) pero ya no hacen nada aquí.
- **Desplegar**: `firebase deploy --only functions:fbEstadio,functions:fbPollLive,functions:fbSyncFixtures,functions:deliverDelayedPush`
  (sin reglas ni índices nuevos) y después la app por OTA. Android: la hoja llega por OTA; los botones en
  los avisos necesitan build (los avisos del sistema no aceptan botones).

**Nombres en los textos del servidor** (`football/names.ts`): selecciones en español (`loc`), menores como
"México Sub-17" y los clubes curados con el nombre de la app ("América", no "Club America") gracias a
`shared/football/clubNames.ts` (misma tabla que `popular.ts` + `base.ts`; una prueba vigila que no se
separen). Lo usan los avisos y la línea de la Live Activity.

**Live Activity — última jugada**: el poller escribe en `fb_matches/{id}.lastEvent` la última jugada clave
en una línea (`lastEventLine` en `mapping.ts`: gol con goleador, roja, penal fallado, gol anulado por VAR;
añade "· 🟥 Equipo" si alguien juega con uno menos). Viaja como `lastEventText`, campo que el widget pinta
bajo el marcador desde su primera versión y que nadie llenaba — no requiere build nueva. La app la copia en
sus actualizaciones locales (`buildActivityState`) para no borrarla al abrirse. Los avisos (vibración) de la
Live Activity solo salen en cambios reales de fase o marcador; una jugada nueva actualiza en silencio.

**Live Activity — rediseño (contrato v2, build 1.5.0+)**. Aprobado por el dueño sobre maqueta (26-nov-2026):
ronda junto a la liga, tarjeta roja colgada del escudo, jugadas por lado (goleadores con minuto, expulsados),
franja de estadísticas (posesión, tiros a puerta, córners, amarillas) y fondo con los colores de los equipos.
- **Contrato**: campos opcionales nuevos en `ContentState` (`homeRed/awayRed`, `homeEvents/awayEvents`,
  `possHome`, `sotHome/sotAway`, `cornersHome/cornersAway`, `yellowHome/yellowAway`), espejados en
  `src/data/liveActivityContract.ts`, `functions/src/live-activity-contract.ts`,
  `targets/live-activity/index.swift` y `modules/expo-live-activity/ios/LiveActivityModule.swift`. Los
  atributos fijos no cambian (la ronda viaja dentro de `leagueName`).
- **Quién lo recibe**: el módulo nativo nuevo expone `getContractVersion()` = 2; el JS (que llega por OTA a
  binarios viejos y nuevos) lo guarda en el registro (`liveActivities/{id}.contractVersion`, permitido en las
  reglas) y el servidor solo arma el estado completo para esos dispositivos. Los widgets anteriores siguen
  con marcador + fase + última jugada, sin pushes extra.
- **De dónde sale**: el poller escribe en `fb_matches` `homeEvents/awayEvents` (`sideEventLines`), amarillas
  por lado y `liveStats` (`compactLiveStats`, solo partidos con enriquecimiento; se conservan entre pasadas
  en el snapshot, campo `ls`).
- **Cupo de Apple**: los pushes que solo cambian estadísticas o amarillas van con `apns-priority: 5`
  (`isContextOnlyChange`); marcador, fase, última jugada, rojas y jugadas por lado siguen en 10. La build
  nueva declara `NSSupportsLiveActivitiesFrequentUpdates`.
- **Sin compilar aquí**: el widget se comprueba en el Mac con
  `xcrun --sdk iphoneos swiftc -typecheck -parse-as-library -target arm64-apple-ios16.2 targets/live-activity/index.swift`
  antes de gastar una compilación en EAS.

**Estadísticas de avisos**: cada aviso lleva `fcmOptions.analyticsLabel` con su tipo (`goal`, `halftime`,
`legacy-goal`, `goal-estadio`…) → Firebase console → Messaging → Reports filtra envíos y aperturas por tipo
(hasta 100 etiquetas distintas al día; los datos tardan hasta 24 h). La app registra además `push_open`
(`push_type`, `match_id`) en Analytics al tocar un aviso (`utils/navigationRef.ts`).

> **Cambió el 3-dic-2026** (para la versión 2; la app en producción sigue como se describe aquí): el dueño decidió que
> la selección mayor y sus juveniles son equipos distintos. Ver `docs/NOTIFICACIONES_REGLAS.md`, regla C11 y fila H12.
>
> **Quitado en la rama el 6-dic-2026 (falta publicarlo):** `dispatchFootballChanges` ya no suma los topics de la mayor
> (`routeWithFamily` se borró), `fbSyncFixtures` ya no busca selecciones ni publica `fb_meta/teamFamilies` (el último
> documento se queda como está, para la app de la tienda) y `useTeamsWithFamily` de la app nueva devuelve los equipos
> seguidos tal cual. `team-family.ts` queda sin uso. Lo que sigue describe cómo era.

**Selecciones menores = selección mayor** (regla del dueño, 25-nov-2026): quien sigue a México recibe
también los avisos de México Sub-17, Sub-20… y ve esos partidos en "Mis equipos". El proveedor no
relaciona esos equipos, así que la relación sale del **nombre** (`shared/football/youth.ts`:
"Mexico U17" → "Mexico", con una tabla corta para los países que cambian de nombre, p. ej.
"Korea Republic U17" → "South Korea") y se confirma con `/teams?name=` (una llamada por país, guardada
en `fb_meta/nationalIds`, privada). Solo se busca en competiciones de selecciones (país de la liga =
"World"), así los filiales de clubes no gastan llamadas. `football/team-family.ts`:
- `fbSyncFixtures` enlaza los equipos juveniles que ve en su ventana (máx. 10 búsquedas por corrida) y
  publica `fb_meta/teamFamilies` (`seniorOf`: id juvenil → id de la mayor), que la app lee cada 12 h
  (`services/football/teamFamilies.ts`, `hooks/useTeamsWithFamily.ts`).
- `dispatchFootballChanges` suma los topics de la mayor a los del equipo juvenil (`routeWithFamily`):
  dos juveniles + sus dos mayores + silencio = los 5 topics que admite una condición de FCM. Los avisos
  de Modo Rival no se amplían.
- Textos: "México Sub-17" en los avisos (`loc` en `notify.ts`) y en la app (`translateNationalTeam`:
  "Sub-" en español y portugués, "U" en el resto); el código corto es el del país (MEX).
No incluye selecciones femeniles ("Mexico W" es otro equipo para el proveedor).

**IDs viejos → nuevos**: `shared/football/legacy.ts` + `legacyTeamMap.json` (2,413 de 2,478 equipos),
`SM_TO_AF_LEAGUE` en `leagues.ts`, `legacyPlayerMap.json` (55 jugadores populares) y el `kind`
`legacyPlayers` para el resto.

**Archivo histórico de Sportmonks**: sigue en Firestore (`matches` 296k, `teams`, `players` 18.7k, etc.).
No borrar (la migración de jugadores seguidos lee `players/*`). Re-descarga con API-Sports pendiente.

## La app (Fase 3, hecha)

Capa de datos nueva en `src/services/football/` (los servicios de Sportmonks se borraron):

| Archivo | Qué hace |
| --- | --- |
| `base.ts`, `mappers.ts` | Documentos `fb_*` → tipos de `src/data/types.ts`. Puros (corren en Node). |
| `matches.ts` | Partidos del día **local** (por `timestamp`), en vivo, detalle + previa en tiempo real. |
| `leagueData.ts` | Tablas, grupos, goleadores, calendario, llaves, temporadas. |
| `rounds.ts` | Interpreta las rondas ("Apertura - Quarter-finals") y arma el bracket (Liguilla, copas). |
| `teams.ts` | Equipo, calendario, estadísticas, jugador, DT. |
| `catalog.ts` | Catálogo de ligas y temporada actual (reemplaza a `seasonResolver`). |
| `search.ts`, `popular.ts` | Búsqueda (índice local + remota, ordenada por relevancia), tablas de populares con IDs nuevos y resolución de seguidos que no están en ningún catálogo. |
| `onDemand.ts` | Cliente de `fbOnDemand` (leer doc → llamar solo si falta o caducó). |
| `legacyMigration.ts` | Migración de favoritos al primer arranque. |

Convenciones:

- **`seasonId` = id de liga × 10000 + año** (`fbSeasonKey`; Liga MX 2026 → 2622026). Así los parámetros
  de navegación y los hooks siguen recibiendo un solo número.
- `Match.startingAtUtc` conserva el formato `"YYYY-MM-DD HH:MM:SS"` (UTC); `Match.statusShort` trae el
  código de API-Sports y `Match.roundLabel` la ronda.
- Aplazado / cancelado / abandonado se muestran con la etiqueta de `utils/deadState.ts` (vía `stateId`).
- Selecciones: el código FIFA (colores y banderas) sale del nombre (`shortNameFor` en `base.ts`); las
  menores llevan el de su país.
- Nombres de clubes: API-Sports escribe "Club America", "Guadalajara Chivas", "U.N.A.M. - Pumas". Para los
  clubes de `popular.ts` y toda la Liga MX la app muestra su nombre de siempre (`displayTeam` en `base.ts`).
- Ficha de equipo: un club siempre se muestra en **su liga** aunque se abra desde un partido de copa; la
  temporada que manda quien navega solo aplica si es esa misma liga (temporada anterior) o una selección.
  El calendario junta todas las etiquetas de temporada que el equipo está jugando (un club mexicano juega
  Liga MX "2026" y Concachampions "2027" en la misma primavera).
- Tablas de torneos partidos (Apertura/Clausura): se muestra la mitad que se está jugando.
- **Enlaces al sitio**: todos salen de `src/config/site.ts` (dominio, correo de contacto, tiendas, página
  de descarga y página de cada liga). Una liga con página en el sitio comparte `/league/{slug}`; el resto, `/ligas`. Ojo: al 26-nov-2026
  `www.analistasapp.com` respondía error 522 de Cloudflare y `analistasapp.com` (sin www) sí cargaba, por
  eso `SITE_HOST` va sin www; cambiarlo ahí cuando www sirva el sitio.
- Motivos de baja ("Knee Injury", "Red Card"…): `utils/absenceReasons.ts` los traduce con las claves
  `absences.*` de los 7 idiomas; un motivo desconocido cae en su familia ("Lesión") o se muestra tal cual.
- Fechas de listas (H2H): `formatShortDate` → "25 jul 2026" con los meses del idioma de la app.
- Días fuera de la ventana sincronizada (antes de ayer, después de +14) se piden al abrirlos (`kind: day`).
- `src/config/leagues.ts` es solo una vista del catálogo compartido (`shared/football/leagues.ts`).
- **Lista del día en dos niveles**: ligas curadas (popularidad ≥ 5) en tiempo real al abrir; el resto se
  descarga cuando el usuario llega al final, elige un filtro o el día casi no tiene ligas curadas. Si el
  índice compuesto no existe, cae a leer el día completo (nunca depende de un deploy de índices).

**Migración al primer arranque** (`DataMigrationGate` → `legacyMigration.ts` → `FavoritesContext`):

1. Antes de montar los providers traduce equipos, rivales, ligas y jugadores conocidos. Las listas con
   ids nuevos viven en **claves propias** (`analistas_fb_team_favorites`, `…_league_…`, `…_player_…`,
   `…_match_…`, `analistas_fb_rival_teams`); las claves viejas (`analistas_team_favorites`, etc.) se leen
   una vez y **no se tocan** — si hubiera que regresar a una build anterior, encuentra sus ids intactos.
   Listas + marca `analistas_fb_migration_v1` se escriben en una sola operación: una migración interrumpida
   o fallida simplemente se repite, sin traducir dos veces (438 ids valen en los dos proveedores). Si el
   teléfono no puede guardar (almacenamiento lleno), la sesión usa las listas traducidas en memoria.
   Partidos favoritos/silenciados se descartan (ids de partido no traducibles).
2. En segundo plano: se da de baja de **todos** los topics viejos (una vez) y pide al servidor los
   jugadores que no pudo traducir (si el servidor no responde, quedan en cola para el siguiente arranque;
   la cola se borra al cerrar sesión).
3. En la nube los favoritos migrados viven en **`users/{uid}.favoritesFb`**; `favorites` queda intacto
   para dispositivos con build vieja (los dos espacios de ids nunca se mezclan). Las reglas ya lo permiten.

Lo que API-Sports no tiene quedó oculto: clima, TV, ficha extendida del árbitro, estadísticas de DT,
alineaciones probables, datos curiosos.

## Partidos sin cobertura en vivo del proveedor ("FEED STALL")

Incidente: en los cuartos de final de la Liga MX (Apertura 2026) API-Sports dejó a Pachuca–Chivas y
León–Cruz Azul (26-nov) y a Chivas–Pachuca (29-nov) en **NS** durante todo el partido: sin marcador,
eventos ni alineaciones, y `live=all` vacío. Nuestro backend reflejó fielmente "No iniciado", así que no
salió ningún aviso y el dueño se enteró por un usuario. Los partidos del 25 y 28-nov sí se siguieron.
Pachuca–Chivas se corrigió solo unas 17 h después.

Regla compartida (`shared/football/feedStall.ts`): partido en **NS 10+ minutos después de su hora**.
API-Sports no tiene estado "retrasado": un retraso llega como hora nueva (el sync la toma en ≤5 min) y un
aplazamiento como PST. Por eso NS a esa altura significa que el proveedor no está siguiendo el partido.

- **Servidor** (`football/feed-stall.ts`, desde `fbPollLive` 1×/min, sin llamadas a la API). Revisa los
  `fb_matches` con inicio en los últimos 150 min y popularidad ≥ 20 (Liga MX = 100). Al detectar uno nuevo
  escribe `logger.error("FEED STALL: Liga MX · Guadalajara Chivas vs CF Pachuca (partido 1651509) …")`,
  una sola vez por partido. Si el proveedor se recupera, escribe `logger.warn("FEED STALL recuperado: …")`.
  Lo abierto vive en `fb_meta/feedStalls`.
- **App** (`hooks/useFeedStalled.ts`). La tarjeta muestra "Sin datos" en ámbar bajo la hora, y el detalle
  muestra la pastilla "SIN DATOS EN VIVO" con una explicación (claves `matchStatus.noLiveData*`, 7
  idiomas). Un solo `setTimeout` despierta la tarjeta al cruzar el umbral, sin tick por segundo.
- **Prueba**: `cd functions && npm run build && node ../scripts/fb-tests/feed-stall.check.js`.

**Finales tardíos** (`football/late-finals.ts`). Cuando el proveedor corrige el partido horas después,
pasa directo de NS a FT. Solo lo ve `fbSyncFixtures`, cuyo endpoint por fecha trae el marcador pero no
eventos, alineaciones ni estadísticas. Antes, el detalle se quedaba congelado en la última consulta previa
al inicio (0 goles en León–Cruz Azul, Chivas–Pachuca y Cruz Azul–León). Ahora el sync detecta el salto
de un estado no final a uno final (popularidad ≥ 20). Si el detalle no está ya en FT, porque el poller
no vio el partido, lo vuelve a pedir con `/fixtures?ids=` (20 por llamada) y guarda:
- el detalle;
- la fila con goleadores, rojas y última jugada;
- la liga marcada para actualizar su tabla.

No manda avisos. Prueba: `node ../scripts/fb-tests/late-finals.check.js`. Para curar partidos
corregidos antes de este cambio: `fbAdmin` con `{ action: 'details', ids: [...] }` (máx. 40).

**Para que la alerta te llegue al momento** (una sola vez, en Google Cloud console del proyecto
`analistas-8ba26`):
1. Logging → Logs Explorer, consulta: `severity=ERROR AND "FEED STALL:"`.
2. "Actions" → "Create log alert". Nombre: *Proveedor sin datos en vivo*. Tiempo mínimo entre
   notificaciones: 5 min.
3. Canal de notificación: correo y/o la app móvil de Google Cloud (push al teléfono).

Qué hacer cuando llega: reportarlo a API-Sports con el id del partido. No hay respaldo automático: el
marcador y los avisos llegan solos cuando el proveedor actualice.

## Lo que falta

1. **Desplegar** (lo corre el dueño, un paso a la vez), en este orden:
   1. `firebase deploy --only firestore:rules,firestore:indexes` — sin las reglas la app nueva no puede
      leer las colecciones bajo demanda ni guardar `favoritesFb`.
   2. `firebase deploy --only functions` — crea `fbOnDemand` y actualiza las programadas.
   3. Probar la app en un dispositivo (build de desarrollo / preview) contra producción.
   4. Publicar: OTA a las builds 1.4.0 (no cambió ningún módulo nativo) o build nueva; subir
      `minVersion` en `_meta/appVersion` para forzar la actualización de versiones anteriores.
2. **Probar en dispositivo**. La interfaz ya se recorrió en la nube con el arnés web
   (`scripts/fb-tests/web`, ver abajo): onboarding completo, Partidos, detalle de partido (Resumen/En Vivo,
   Previa, Alineación, Estadísticas, Clasificación), Liga (tabla, calendario, goleadores), Equipo (resumen,
   partidos, plantilla), Jugador, Favoritos, búsqueda y la migración con favoritos del proveedor anterior.
   Falta lo que solo existe en un teléfono: notificaciones push y topics reales, Live Activities, anuncios,
   compras, inicio de sesión con Apple/Google, compartir imágenes, y el aspecto final en iOS/Android.
3. Pendientes menores: mostrar en la ficha de equipo las estadísticas de temporada (`getTeamStats`, ya
   disponible); App Check para `fbOnDemand`; apagar el dual-send cuando la build nueva esté adoptada.

Después: Fase 4 re-descarga histórica · Fase 5 sitio web con los mismos datos · Fase 6 otros deportes.

## Publicar por OTA (EAS Update)

Una actualización solo llega a las apps instaladas cuya versión coincide con `expo.version` de `app.json`
al publicar (política `appVersion`). En las tiendas conviven varias versiones (iOS 1.4.0 / 1.3.0 / 1.2.3,
Android 1.3.0 / 1.2.2…), así que cada cambio se publica una vez por plataforma y versión:

```bash
scripts/ota.sh ios 1.4.0 "mensaje"       # fija la versión, publica en la rama production y restaura app.json
DRY_RUN=1 scripts/ota.sh android 1.2.2 "mensaje"   # solo muestra lo que haría
```

Todas esas versiones comparten Expo SDK 54 / RN 0.81; los módulos nativos añadidos después de la 1.2.2
(notifee, media-library, compras, icono dinámico) se cargan con `require` protegido. No agregar imports
estáticos de módulos nativos nuevos sin una build nueva.

## Particularidades de API-Sports

- Los partidos terminados **desaparecen** de `live=all`; el poller los re-consulta por `ids`.
- Autogol: el evento viene con el equipo **beneficiado**; la app espera el que lo metió (se invierte en `mapEvents`).
- Cambios: `player` = sale, `assist` = entra (la app usa player = entra).
- `fixture.periods` suele venir vacío en vivo → el reloj se ancla con `elapsed`.
- No hay estado "retrasado": un retraso es un kickoff nuevo con `NS`; aplazado = `PST`.
- `search` solo acepta letras, números y espacios (sin acentos), mínimo 3; jugadores se buscan por apellido.
- `/predictions` ya incluye el H2H y la comparación de equipos.
- Rondas: `"Regular Season - 17"`, `"Apertura - Quarter-finals"`, `"Group Stage - 2"`, `"Round of 16"`.
  El "Play-offs" de las copas UEFA es la previa (antes de la fase de liga) y no entra al bracket.
- Tablas: una liga puede traer varias (conferencias, grupos, una general repetida); se muestran las que
  no repiten equipos. En el Mundial, "Group Stage" es el ranking de terceros.
- Muchos partidos del Mundial vienen sin id de estadio y con el nombre escrito de varias formas
  (`config/worldCupVenues.ts` empata por nombre).

## Cómo probar sin tocar producción

Todo corre contra el **emulador de Firestore** con datos reales de API-Sports; FCM y Cloud Tasks se
simulan en memoria. Los scripts se niegan a correr si falta `FIRESTORE_EMULATOR_HOST`.

```bash
# 1) Emulador (desde la raíz del repo, para que cargue firestore.rules)
firebase emulators:start --only firestore --project demo-analistas

# 2) Backend contra el emulador
cd functions && npm run build
export FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 GCLOUD_PROJECT=demo-analistas APISPORTS_KEY=<llave>
node lib/scripts/fb-emulator.js seed      # catálogo + partidos de ayer/hoy/mañana
node lib/scripts/fb-emulator.js poll      # un ciclo en vivo (los pushes se capturan, no se envían)
node lib/scripts/fb-emulator.js verify    # comprobaciones de fbOnDemand, caché y guardia de cuota

# 3) Capa de datos de la app (Node + emulador + el código real de la función)
cd ../scripts/fb-tests && npm install && npm test
```

Sin emulador (FCM, Cloud Tasks y Firestore simulados en memoria), Modo Estadio:
- servidor (copias retrasadas, sesiones por partido, callable): `cd functions && npm run build && node ../scripts/fb-tests/estadio-push.check.js`
- app (qué pide al servidor, qué recuerda, botones de los avisos): `cd scripts/fb-tests && npm install && node estadio-app.check.js`

Sin emulador, **la tabla de reglas de notificaciones completa** (`docs/NOTIFICACIONES_REGLAS.md`): partidos grabados y
de guion pasan por el detector, el envío y Modo Estadio reales, y teléfonos de mentira (con el código real de la app)
reciben los avisos; se compara con la tabla escrita en `scripts/fb-tests/reglas/oraculo.js`.
`cd functions && npm run build && cd ../scripts/fb-tests && npm install && node reglas.check.js` (`-v` lista cada
aviso de cada teléfono). Necesita el paquete `firebase` de la app: sale del `npm ci` de la raíz o, sin instalar toda
la app, de `npm install --no-save firebase` en `scripts/fb-tests`. Los partidos están en `reglas/partidos.js`
(grabados: `docs/prototipos/f1/mediciones/fb_*.jsonl` + `reglas/grabados.json`, que se rehace con
`reglas/preparar_grabados.py` si hay grabaciones nuevas). Las diferencias ya anotadas viven en `CONOCIDOS`.

**Arreglos del 3-dic-2026 que salieron de esa prueba (en la rama `claude/dazzling-shannon-410m7a`, sin publicar):**
- `live-detect.ts`: el snapshot guarda `ge` (goles con evento por lado). Un `goal` solo lleva goleador si hay un
  evento de gol NUEVO; si el marcador llegó antes que el evento, sale sin nombre y, cuando llega el dato, se emite
  `playerGoal` (tipo nuevo de `FbChange`: solo dispara el aviso del jugador seguido). Igual para el primero de dos
  goles en una misma lectura.
- `live-detect.ts`: un cambio doble o triple es un solo `substitution` con `subs[]` («🔄 Cambios · …»); dos amarillas
  del mismo equipo a la vez, un solo aviso con los dos nombres.
- `live-detect.ts`: si un partido ya «terminado» pasa a ET, BT o P, se sueltan los candados `f.end` y `f.rival` (y
  `ft`/`se`): salen «Prórroga», el final verdadero y el resultado del rival.
- `notify.ts`: `dedupFor` incluye el lado (`_h` / `_a`); antes dos avisos iguales en el mismo minuto, uno por equipo,
  compartían collapse-id y tarea.
- `estadio.ts` y `deliver-delayed-push.ts`: la revisión antes de entregar cubre también `rivalRedCard` y `playerGoal`.

**Interfaz sin teléfono**: `scripts/fb-tests/web/README.md` — empaqueta la app para web con los módulos
nativos sustituidos y la abre en Chromium contra los emuladores (así se encontraron, entre otros, la fila
de León sin id y los nombres de clubes del proveedor). No toca la configuración real de la app.

En la nube de Claude: `NODE_USE_ENV_PROXY=1` y cualquier valor en `APISPORTS_KEY` (el proxy pone la
llave). Ojo: si el emulador no encuentra `firestore.rules` permite todo — verificar en su log.
