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
| `fbPollLive` | cada min (1–4 lecturas según liga) | `/fixtures?live=all`, detector de cambios, pushes, detalle, Live Activities |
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

**Guardia de cuota**: antes de cada consulta compara lo que queda del día contra una reserva para el
poller (~3 llamadas por minuto restante + 200). Si no alcanza, sirve el documento viejo o responde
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

## Ficha de jugador (rediseño por fases, dic-2026)

Maqueta aprobada por el dueño con datos reales de Cristiano (id 874): https://claude.ai/artifact/LGf6bHmtXe2SxkbTTz8y9z
Pestañas: Resumen · Partidos · Estadísticas · Carrera. Referencia FotMob sin copiarlo; lo que API-Sports no
tiene (xG, mapas de tiros o de calor, valor de mercado, contrato, pie hábil) se omite.

| Fase | Qué | Estado |
| --- | --- | --- |
| 1 | Temporada en todas las competiciones + selector, Estadísticas total/por 90, partidos desde lo guardado, trayectoria | **Publicada** por OTA (iOS 1.4.0/1.3.0/1.2.3, Android 1.3.0/1.2.2; 1-dic-2026) |
| 2 | Lista completa de partidos (`/fixtures?ids`, 20 por llamada → `fb_match_details`), trofeos, traspasos, lesiones (caché mensual) | **Desplegada** (reglas + `fbOnDemand`, 1-dic-2026) y publicada con la fase 1 |
| 3 | Carrera temporada por temporada (1 llamada por temporada, permanente) + tarea nocturna con tope (populares y ligas principales primero) | **Hecha en la rama, sin desplegar** (reglas + `fbOnDemand` + `fbPlayerCareers` + OTA) |
| 4 | Gráfico de rasgos: percentil por 90 frente a los de su posición en su liga (450+ min) | pendiente |

Código: `src/services/football/playerProfile.ts` (puro), `getPlayerSeasonMatches` en `services/football/teams.ts`,
`hooks/usePlayerDetail.ts`, `screens/PlayerDetailScreen.tsx`. Prueba sin emulador ni red, con las respuestas
reales guardadas en `scripts/fb-tests/fixtures/cr7`: `cd functions && npm run build && node ../scripts/fb-tests/player-profile.check.js`.

Reglas (decididas sobre la maqueta):
- **Temporada** = todas las competiciones que el proveedor archiva con ese número. Se etiqueta "2026/27" si alguna
  abarca dos años: el Mundial de junio queda junto a la liga que empieza en agosto, cada una con su nombre.
- **Cuentan los partidos oficiales**: fuera los amistosos de club (giras de pretemporada); los amistosos de selección
  sí cuentan. Las filas sin id de competición ya las descarta el servidor (`mapPlayerStat`): el proveedor repite una
  "King's Cup" sin id con 16 PJ/14 G en varias temporadas de Cristiano.
- **Calificación de la temporada** = promedio de las competiciones ponderado por minutos.
- **Trayectoria** desde `/players/teams` (completa); `/transfers` está incompleto (no tiene el paso a Al-Nassr) y
  solo servirá para el monto en la fase 2.
- **Trofeos** (fase 2): de los 94 registros de Cristiano, 33 no traen temporada y repiten competiciones ya listadas →
  se descartan; quedan 37 títulos y 24 subcampeonatos.
- **Partidos del jugador**: `fb_matches` de sus equipos de esa temporada (ventana desde el julio anterior: el proveedor
  archiva algunas rondas de copa en la temporada siguiente) + `fb_match_details` finales. Sin llamadas al proveedor.
  Si el detalle no trae su bloque de estadísticas (el servidor solo guarda jugadores con calificación), la línea se
  reconstruye con la alineación y los eventos. En producción hoy solo hay detalles desde el 25-nov-2026: la
  lista se llena en la fase 2.
- **El proveedor no cuadra consigo mismo**: en 2025/26 de Cristiano, `/players` dice 33 PJ/26 G y sus partidos
  suman 37/31 (Supercopa y Champions de Asia Two incompletas en `/players`); en 2026/27, 23/13 contra 26/14 (la
  Supercopa saudí de agosto y un partido de King's Cup, que solo están en las alineaciones). Regla
  (`reconcileSeason`): cada competición se queda con el **mayor** de los dos conteos (partidos, titularidades,
  minutos, goles, asistencias, tarjetas) y se agrega la que solo conocen los partidos; tiros, pases, duelos… siguen
  del bloque de temporada. La pestaña Carrera usa las mismas cifras para la temporada cargada.

**Fase 2 — backend** (`on-demand.ts`, dos `kind` nuevos, colecciones de lectura pública):

| `kind` | Documento | Llamadas | TTL |
| --- | --- | --- | --- |
| `teamDetails` | `fb_team_details/{equipo}_{temporada}`: marcador de que **todos** los partidos terminados del equipo en esa temporada tienen su `fb_match_details` final (alineaciones, eventos, línea de cada jugador) y su fila en `fb_matches` | 1 (calendario, el mismo `fb_team_fixtures`) + 1 por cada 20 partidos que falten; tope 60 por vez (`pending` > 0 → la app vuelve a pedir, máx. 3 rondas) | 6 h en temporada; 30 d si terminó; 1 min con pendientes |
| `playerExtras` | `fb_player_extras/{jugador}`: palmarés (sin las filas sin temporada), traspasos y lesiones | 3 | 30 d |

`teamDetails` es por equipo, no por jugador: abrir a otro jugador de Al-Nassr cuesta 0. Un detalle final nunca se
vuelve a pedir; los que ya dejó el poller o los finales tardíos se reconocen con una lectura. Reusa
`storeFinalDetailIds` de `late-finals.ts`. Escribir filas viejas en `fb_matches` no afecta la lista del día: los
días fuera de la ventana se siguen pidiendo por su marcador (`fb_meta/day_*`). Primera apertura de Cristiano en el
emulador: 8 llamadas (3 extras + 2 calendarios + 3 de detalles); la segunda, 0.

**App**: muestra primero lo guardado y relee cuando el backend termina ("Buscando más partidos…"). Los amistosos
de club se quitan también de la lista de partidos. Palmarés agrupado por competición (no por club: el proveedor no
dice con qué equipo se ganó cada título). El monto del traspaso se pega a la etapa del club cuando existe.

**Ojo con `stickyHeaderIndices` en iOS**: el contenedor del encabezado fijo toma el estilo del hijo y le deja
`flex:1`, así que un `flexDirection: 'row'` puesto en el hijo se pierde (las pestañas salieron apiladas en la
primera OTA; en el arnés web no se ve). La fila va en un `View` interior.

**Desplegar la fase 2** (lo corre el dueño, en este orden): `firebase deploy --only firestore:rules` (sin las
reglas la app no puede leer `fb_team_details`/`fb_player_extras` y llamaría a la función en cada apertura) →
`firebase deploy --only functions:fbOnDemand` → OTA. Las fases 1 y 2 van juntas en la misma OTA.

**Fase 3 — carrera completa** (`ensurePlayerCareer` en `on-demand.ts`, `player-careers.ts`):

| Pieza | Qué hace | Llamadas |
| --- | --- | --- |
| `kind: playerCareer` → `fb_player_career/{jugador}` | Temporadas **cerradas** (anteriores a las dos de `fb_players`), una llamada `/players?id&season` cada una, guardadas para siempre. Hasta 10 por vez (`pending` > 0 → la app vuelve a pedir, máx. 3 rondas). Caduca el 1 de enero, cuando se cierra otra temporada | 1 por temporada (+1 si no hay perfil guardado: `/players/seasons`) |
| `fbPlayerCareers` (diaria 06:37 UTC) | Llena por adelantado: los 55 populares (`legacyPlayerMap.json`) → los abiertos en los últimos 14 días → goleadores (10) y asistidores (5) de las ligas con popularidad ≥ 60. Tope **400 llamadas por noche**, prioridad baja (deja el margen de 500 de la búsqueda), se detiene a los 7 min | ≤ 400 |

La app pide la carrera **solo al abrir la pestaña Carrera**; mientras carga, "Cargando temporadas…". Con la carrera
completa, cada etapa de la trayectoria muestra sus partidos y goles. Cristiano: 23 temporadas cerradas = 3 rondas,
~2 s en el emulador; la segunda apertura, 0 llamadas.

**Temporadas viejas del proveedor** (`mapCareerSeason`, distinto de `mapPlayerStat`, que descarta las filas sin id):
- Casi todo lo anterior a ~2015 viene **sin id de competición** (toda la Premier de Cristiano 2003-2008): se conserva
  con id `x-<nombre>`.
- La misma competición llega **dos veces con otro nombre** ("UEFA European Championship" y "Euro" en 2004, una con
  minutos y otra con asistencias; "FIFA Intercontinental Cup" = Mundial de Clubes hasta 2023): se juntan por equipo y
  nombre canónico (`canonicalCompetition`). Si alguna trae id, esa manda y la otra solo llena campos vacíos cuando
  cuenta los mismos partidos (así la "King's Cup" falsa de 16 PJ/14 G no se cuela); si ninguna trae id, se toma el
  mayor de cada campo.
- **Supercopa con más de 4 partidos** = números de otra competición mal etiquetados (Cristiano 2022: "Super Cup"
  31 PJ/35 G, copia de su Pro League 2023/24) → fuera.
- La International Champions Cup (gira de pretemporada) cuenta como amistoso de club.
- Etiqueta: las competiciones sin id no están en el catálogo; la temporada toma la forma de las temporadas conocidas
  del mismo equipo (Manchester United 2003 → "2003/04"); las selecciones van siempre por año ("2006").
- Cifras de Cristiano con estas reglas: Real Madrid 427 PJ/446 G (oficial 438/450: al proveedor le faltan copas de
  2009/10), selección 225/140, Al-Nassr 2023/24 51/50 (igual al oficial).

**Desplegar la fase 3**: `firebase deploy --only firestore:rules` (regla de `fb_player_career`) →
`firebase deploy --only functions:fbOnDemand,functions:fbPlayerCareers` (la segunda es nueva: Cloud Scheduler la crea)
→ OTA a las 5 versiones.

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

## Alineación: banca, acentos y alineación probable (1-dic-2026)

Maqueta aprobada por el dueño: https://claude.ai/artifact/6fMDkt1r75DSMLtztMeDLW

**Servidor** (`football/mapping.ts` → `mapLineup` / `mapRatings`, `football/probable-lineup.ts`):
- **Banca**: el suplente que entra guarda `subInMinute` (+ `subInAddedTime`), `replacedId` y
  `replacedName` ("B. González" si dos comparten apellido); el titular que sale, `replacedByName`.
  Antes solo se marcaba la salida. Un cambio que llega sin id del jugador (pasa: Zavala en 1651509)
  se empata por nombre, solo si hay un único candidato.
- **Acentos**: la alineación del proveedor viene sin acentos y a veces con otro apellido ("D. Campo"
  por Campillo). El apellido se toma del bloque de estadísticas del mismo partido, que trae a los 21
  convocados (`displaySurname`).
- **Pases**: `passes.accuracy` de API-Sports por partido es la CANTIDAD de pases buenos, no un %.
  `FbPlayerRating` guarda `passes`, `passesAccurate` y `passAccuracy` ya en porcentaje.
- **Alineación probable** (API-Sports no tiene): el XI confirmado del último partido de cada equipo,
  en `fb_match_previews/{id}.probable` (`FbProbableLineup`, con `source`: rival, fecha, marcador).
  Se arma en `matchPreview` antes del inicio; reutiliza `fb_match_details` del partido anterior
  (0 llamadas) y, si falta, pide los dos de una vez con `/fixtures?ids=` (1 llamada, guardados como
  final tardío). Reglas del dueño: solo si ese partido fue hace ≤21 días; se marca `unavailable` a
  quien esté en las bajas del proveedor o se haya ido expulsado en ese partido (regla nuestra:
  API-Sports no reporta bajas de Liga MX).
- **Prueba**: `cd functions && npm run build && node ../scripts/fb-tests/lineup.check.js` (datos reales
  en `scripts/fb-tests/fixtures/`).
- **Curar partidos guardados antes del cambio**: `fbAdmin` con `{ action: 'details', ids: [...] }`.

**App** (`screens/matchDetail/AlineacionTab.tsx`; desplegado el servidor el 1-dic-2026, la app va por OTA):
- Cancha negra (oscuro) / verde (claro), encabezado por equipo con formación y calificación promedio,
  fotos de 46 px, nombre "22 Cárdenas" que reduce la letra en vez de cortarse, calificación con color
  (escala tipo Sofascore) en vivo/terminado, ★ al mejor del partido (terminado), ⚽/👟 repetidos por
  gol/asistencia, tarjetas, capitán y "↓77'", con leyenda bajo la cancha.
- Probable: `MatchDetail.probableLineups` (`detailFromFb`, solo antes del inicio y sin alineación real),
  aviso "Alineación probable", origen por equipo ("vs Atlas, 28 nov (2-2)"), sin banca ni compartir.
- Banca completa: "Entraron" por minuto con "↑ 45' por B. González" y calificación; después "No jugaron"
  (terminado) / "En la banca" (en vivo) / "Suplentes" (antes).
- Tocar un jugador abre su tarjeta del partido (estadísticas de `playerRatings`, 0 llamadas) con
  "Seguir jugador" (`toggleFollowPlayer`, los mismos topics de siempre) y "Ver perfil".
- DT: nacionalidad con bandera y edad desde `fb_coaches` (`nationalityDisplay`), trayectoria con cada etapa
  por separado (antes se juntaban las del mismo club). Sin comparativa de % de victorias.
- Textos: claves `lineup.*` en los 7 idiomas; `lineup.availableSoon` ya no promete probables del proveedor.
- Revisión visual: `scripts/fb-tests/web/lineup-tour.js` recorre la pestaña completa en el arnés web.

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

**Interfaz sin teléfono**: `scripts/fb-tests/web/README.md` — empaqueta la app para web con los módulos
nativos sustituidos y la abre en Chromium contra los emuladores (así se encontraron, entre otros, la fila
de León sin id y los nombres de clubes del proveedor). No toca la configuración real de la app.

En la nube de Claude: `NODE_USE_ENV_PROXY=1` y cualquier valor en `APISPORTS_KEY` (el proxy pone la
llave). Ojo: si el emulador no encuentra `firestore.rules` permite todo — verificar en su log.
