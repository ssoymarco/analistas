# Servidor de Fórmula 1 (Motor)

Estado: **escrito y probado en local, sin desplegar.** Nada de esto corre en producción hasta que se sigan los pasos
de la sección 7 (el dueño ya dio permiso de encenderlo el 4-dic-2026). No escribe en Firestore de producción ni toca
el servidor de fútbol, básquetbol o NFL.

El servidor lee al proveedor de datos de Fórmula 1 (suscripción **propia**, plan Pro: 7,500 consultas al día, 300 por
minuto; **vence el 2-ene-2027**) y deja todo listo en Firestore, en colecciones que empiezan con `f1_`. La app v2
**solo lee Firestore**, como en los otros deportes: nunca habla con el proveedor. Ningún documento nombra al proveedor.

Los trazados de los circuitos (dibujos vectoriales) **no** van en el servidor: siguen en la app, como en el prototipo.

## 1. Dónde está el código

| Archivo | Qué hace |
| --- | --- |
| `functions/src/shared/f1/model.ts` | Forma de cada documento `f1_*`, nombres de colecciones (`F1_COL`), temas de avisos (`F1Topics`), puntos y nombres de sesión, y ayudas para leer los textos compactos. Lo comparten servidor y app. |
| `functions/src/f1/apisports.ts` | Cliente del proveedor: secreto `APISPORTS_F1_KEY`, contador de consultas, saldo del día y freno al tope por minuto (300). |
| `functions/src/f1/apisports-types.ts` | Forma de las respuestas del proveedor (vistas en llamadas reales). |
| `functions/src/f1/tables.ts` | Tablas propias del prototipo: nombres, siglas y país de pilotos; números de auto 2026; fechas de nacimiento corregidas; nombre corto y color de cada escudería; nombre, bandera y ciudad de cada Gran Premio; nombres y colores de cada época (historial); pilotos sin foto; motivos de abandono en español. |
| `functions/src/f1/mapping.ts` | Traducción pura del proveedor a documentos (sin red ni Firestore): fines de semana, sesiones, clasificación unida Q1–Q3, diferencias, campeonato, evolución, estadísticas, historial, «el año pasado» y ganadores en el circuito. |
| `functions/src/f1/store.ts` | Lectura y escritura. Firestore en las funciones; archivos JSON en la prueba local. |
| `functions/src/f1/sync.ts` | Calendario, resultados y reparaciones, documento de temporada, compuerta del sondeo, tabla del proveedor, perfiles e historial. |
| `functions/src/f1/poll-live.ts` | Sondeo en vivo cada minuto. |
| `functions/src/f1/detect.ts` | Detección de avisos M1–M7 (pura). |
| `functions/src/f1/notify.ts` | Envío de avisos (apagado por defecto). |
| `functions/src/f1/functions.ts` | Las funciones programadas y la de administración. **No** se exportan desde `index.ts`. |
| `functions/src/f1/scripts/` | Prueba local (sección 6): con respuestas guardadas o con el proveedor real; escribe JSON. |

No hay `f1OnDemand`: todas las pantallas del prototipo salen de pocos documentos que el servidor ya deja listos.

## 2. Colecciones y campos

Todas son de lectura pública y solo el servidor escribe. Ids en texto (los del proveedor); horas en ISO UTC (`d`) o
segundos unix (`end`, `at`, `ts`); `updatedAt` lo pone Firestore. Firestore no acepta listas dentro de listas, así que
lo compacto se guarda como **texto separado por comas** y se lee con las ayudas de `model.ts` (`parseRaceLine`,
`parseQualiLine`, `parseHistoryLine`).

Un Gran Premio se identifica con el id de su sesión de carrera (`gpId`), que no cambia. La ronda se deduce del
calendario (los fines de semana cancelados no tienen ronda). Un fin de semana = misma competencia y menos de 6 días
desde su primera sesión: así Baréin aparece dos veces en 2026 (cancelado, y luego corrido en Sepang como «Gran Premio
de Baréin en Malasia», con bandera 🇲🇾, como en el prototipo).

### `f1_season/current` — qué temporada abre la app

`{ season, prev }`. La temporada terminada sigue abierta hasta 30 días antes de la primera sesión de la siguiente.

### `f1_season/{año}` — toda la temporada en un documento (~64 KB en 2026)

Con una sola lectura se arman el inicio de Motor, Favoritos, Siguiendo, el campeonato, «Lo que está en juego», los
perfiles de piloto y escudería y las encuestas.

| Campo | Qué es |
| --- | --- |
| `rounds` | Rondas que se corren (sin canceladas). |
| `gps[]` | Cada fin de semana en orden: `id`, `comp`, `r` (ronda o null), `x` (cancelado), `n`/`full`/`fl`/`city` (nombre corto, nombre largo, bandera y ciudad en español), `cid`/`circ` (circuito tal como lo da el proveedor; la app lo traduce, p. ej. «Circuit De Espana» → «Madring»), `sprint`, `s[]` (sesiones: `k` fp1/fp2/fp3/sq/spr/q/race, `id`, `d`, `st` sched/done/canc, `end` estimado como el `dur` del prototipo, `parts` de la clasificación, `laps`), y al avanzar el fin de semana `win`, `pod`, `pole`, `fast`. |
| `drivers{id}` | `n`, `s`, `a`, `cc`, `num` (número de auto de la tabla propia), `img` (null = iniciales), `t` (escudería de su último resultado), `pf` (Trayectoria: nacimiento, lugar, GP, títulos, podios, puntos, mejor resultado, mejor salida, escuderías por año). |
| `teams{id}` | `n` y `c` (nombre corto y color de la temporada), `full`, `logo`, `base`, `first`, `wc`, `best`, `poles`, `fl`, `pres`, `dir`, `tec`, `chassis`, `engine`. |
| `res{gpId}` | Resultados compactos: `race[]` y `spr[]` («piloto,escudería,lugar,fuera,salida,vueltas»; fuera = DNF/DNS/DSQ o vacío), `q[]` («piloto,escudería,lugar»), `fl` (vuelta rápida de la carrera). Con esto la app calcula la tabla en cualquier momento («antes / después de este GP»), la forma, los duelos con el compañero y las encuestas. |
| `table` | Campeonato **calculado con los resultados** (coincide punto por punto con el del proveedor): `d[]` y `t[]` (`id`, `t`, `pts`, `wins`, `pos`), `left` y `leftT` (puntos que quedan para un piloto y para una escudería), `races` (carreras que faltan), `done`, `decided`, `decidedT`. «Lo que está en juego» sale de aquí, igual que `stakes()` del prototipo. |
| `evo` | Puntos por Gran Premio (sprint + carrera): `gps[]` y `d{id}[i]` / `t{id}[i]`. La matriz «Por carrera» y la gráfica de evolución salen directo. |
| `stats` | Estadísticas de la temporada como `season()` del prototipo: por piloto victorias, podios, poles, vueltas rápidas, abandonos, carreras, mejor lugar y sumas para promedios de salida y llegada; por escudería victorias, podios, poles, vueltas rápidas y 1-2. |
| `official` | Orden del campeonato según el proveedor (desempate de empates a puntos y verificación). |

Encuestas («Predicciones»): las tres preguntas del prototipo (quién gana, quién hace la pole, y «¿tu piloto termina en
los puntos?» o «¿quién marca la vuelta rápida?») se arman con `table`, `res` y las horas de las sesiones; las
respuestas correctas salen de `res`. Los porcentajes siguen siendo de ejemplo, como en el prototipo.

### `f1_gp/{gpId}` — un Gran Premio (≤ 28 KB)

Lo mismo que su fila de `gps[]` más:

- `C`: circuito (`laps`, `len` km por vuelta, `dist` km, `rec` récord de vuelta, `first` primer GP, `cap` aforo).
- `prev`: el mismo Gran Premio el año pasado (podio y pole con tiempo). No hay para Baréin en Sepang ni para Madrid.
- `H[]`: ganadores en ese circuito desde 2012, más reciente primero: «año,ganador,2.º,3.º,pole»; `hd{id}` trae nombre
  de los pilotos que ya no corren.
- `s[]`: cada sesión con sus tablas: `R[]` (carrera, sprint y prácticas: `d`, `t`, `p`, `tm` tal cual, `gs` segundos
  detrás del ganador, `gl` vueltas detrás, `gap` en prácticas, `l` vueltas, `g` salida, `pit`, `o` DNF/DNS/DSQ,
  `pts`), `Q[]` (clasificación unida Q1–Q3 o SQ1–SQ3 como `merged()` del prototipo: `q1`, `q2`, `q3`), `grid[]`,
  `fast[]` (vuelta, tiempo, velocidad media), `pits[]` (parada n.º, vuelta, tiempo, total), `fl`, `dist`. Mientras
  corre una sesión: `st: 'live'`, sus filas en vivo, `lap` (vueltas del líder) y `at` (última lectura).

### `f1_flow/{gpId}` — Flujo de la carrera

`{ laps, P{piloto: [lugar al cerrar cada vuelta]}, pits{piloto: [vueltas]}, src: 'live', n }`. Se arma **solo con las
lecturas en vivo** de la carrera (camino «a» de `MULTIDEPORTE_PENDIENTES.md`; no se usa OpenF1): el lugar de cada
piloto cuando su número de vueltas llega a cada vuelta, y una parada cuando su contador de paradas sube. Vueltas no
vistas entre dos vistas toman el lugar anterior; 0 = no corría (abandonó). Solo existe desde que se encienda el
servidor y **depende de que el proveedor actualice la clasificación durante la carrera** (sin medir, sección 9).

### `f1_history/index` y `f1_history/{año}` — temporadas anteriores

- `index.seasons[]`: `y`, campeón (`cd` id, `cdn` nombre, `cdc` color de su escudería ese año) y escudería campeona
  `ct`, más reciente primero.
- `{año}` (≤ 35 KB): `T{id}` (nombre y color de la época: Toro Rosso, AlphaTauri, Racing Point…; `logo` solo si tenía
  el nombre de hoy), `D{id}` (nombre, corto, sigla, si hay foto), `RD[]` y `RT[]` (campeonatos como terminaron, con
  victorias y podios contados), `G[]` cada carrera (`id`, `comp`, `ts`, nombres, circuito, vueltas, `fast`, `pole`,
  `R[]` con `tm` ya en español: tiempo del ganador, «+12.345», «+1 vuelta», o el motivo del abandono «Motor»,
  «Accidente»…). Es `f1h_prep.py` del prototipo pasado al servidor.

### `f1_meta/*` — solo servidor (la app no lo lee)

`quota` (saldo del día), `state` (temporada, últimas lecturas, fines de semana compactos, historial hecho y pendiente),
`gate` (sesiones de 6 h atrás a 48 h adelante, para el sondeo), `fetched_{año}` (cuántas veces y cuándo se leyó cada
sesión), `refs_{año}` (nombres, siglas, fotos y logos como llegan), `official_{año}`, `profiles` (escuderías,
circuitos y trayectorias), `live` (lo que vio el sondeo), `sent` (avisos ya producidos), `lease_*`.

## 3. Tareas y horarios

| Función | Cuándo | Qué hace | Consultas |
| --- | --- | --- | --- |
| `f1PollLive` | Cada minuto | Si no hay sesión en los próximos 31 min, nada. Recordatorios M1. Durante una sesión: estado cada 5 min (cada minuto desde 5 min antes del final estimado) y clasificación 2 veces por minuto en carrera y sprint, 1 en prácticas y clasificación; filas en vivo, flujo, salida (M3) y abandonos (M4/M6/M7). Al terminar: lectura final, tabla del proveedor tras carrera o sprint, avisos M2/M5/M6/M7 | sección 4 |
| `f1Sync` | Cada 30 min | Calendario (1): en cada vuelta durante un fin de semana de GP (de un día antes a un día después), cada 6 h el resto de la temporada. Resultados de cada sesión terminada aún no leída y repasos a las +3 h y +24 h (sanciones, descalificaciones). Documentos de GP que cambiaron, temporada, compuerta. Fuera de temporada: solo el calendario del año siguiente, una vez al día | 1 + resultados |
| `f1Daily` | 07:23 UTC | En temporada: tabla del proveedor (2); los lunes los perfiles (~40); los pilotos nuevos, su trayectoria; el historial de la temporada que acaba de terminar (~50, una vez al año) | 2–50 |
| `f1Admin` | A mano | `sync`, `standings`, `profiles`, `history`, `rebuild` | sección 7 |

Resultados por sesión: práctica 1 consulta; clasificación 3 (una por tramo); sprint 2 (clasificación y parrilla; el
proveedor no da vueltas rápidas ni paradas del sprint: llegan vacías); carrera 4 (clasificación, parrilla, vueltas
rápidas, paradas).

## 4. Presupuesto de consultas (cuenta de Fórmula 1, tope 7,500 al día)

| Momento | Consultas aproximadas |
| --- | --- |
| Día de carrera (domingo) | calendario 48 + carrera en vivo ~1,050 + lectura final ~6 + tabla 2 + repasos ~10 ≈ **1,120** |
| Sábado | calendario 48 + práctica 3 ~450 + clasificación ~450 + finales ~6 ≈ **950** |
| Viernes | calendario 48 + 2 prácticas ~900 ≈ **950** |
| Semana sin GP (temporada) | calendario 4 + tabla 2 al día; lunes perfiles ~40 |
| Fuera de temporada | **1 al día** (calendario del año siguiente); el sondeo no consulta |
| Llenado inicial (una vez) | ~250 temporada + 2 tabla + ~40 perfiles + ~640 historial ≈ **930** |

Ritmo en vivo (decisión del dueño del 5-dic-2026: usar la cuenta hasta el límite): la clasificación se lee **6 veces
por minuto (cada 10 s) en carrera y sprint** y **4 veces (cada 15 s) en prácticas y clasificación**; el estado de la
sesión, cada minuto. Cada lectura se escribe al momento (antes se escribían todas al final del minuto).

Freno: con menos de 1,000 consultas restantes en el día el sondeo lee una vez por minuto, con menos de 60 deja de leer
en vivo (la lectura final la hace `f1Sync`). El cliente espera cuando quedan menos de 15 en el minuto (tope 300).

Ojo: la cuenta de F1 ya tenía uso de otros el 4-dic-2026 (a las 23:05 UTC quedaban 5,879 de 7,500).

## 5. Lo que el proveedor no da y cómo se resolvió

- **Ronda:** no la da. Se deduce del calendario sin contar los fines de semana cancelados.
- **Sesiones en «carreras»:** cada sesión (y cada tramo de clasificación) es una «race» con su id. Se agrupan por fin
  de semana y los tres tramos se unen en una clasificación (`merged()` del prototipo).
- **Hora de fin:** no la da. Se estima con la duración habitual o con el tiempo del ganador (`dur` del prototipo).
- **Campeonato por GP y antes/después:** solo da la tabla final. Se calcula con los resultados (puntos 2026: 25-18-…-1
  y sprint 8-…-1, sin punto por vuelta rápida). Coincide punto por punto con la del proveedor (prueba de la sección 6).
- **Diferencias:** en carrera el ganador trae su tiempo total y el resto «+31.476» o «+1 lap»: se guardan los segundos
  (`gs`) y las vueltas (`gl`).
- **Números de auto:** el proveedor conserva los del año pasado (Verstappen con el 1). Tabla propia 2026 verificada
  contra la cronometría oficial. Si no hay tabla para una temporada, se usa el del proveedor.
- **Siglas y nombres de novatos** que llegan mal (Lindblad «MUL», Colapinto «EMI», Bortoleto «NNO»), fechas de
  nacimiento, fotos genéricas: tablas propias de `tables.ts`, iguales al prototipo.
- **Historial:** da el nombre de hoy para todos los años (Toro Rosso 2015 llega como «Racing Bulls») y mezcla dos ids
  del mismo equipo en algunos años: tabla de épocas y corrección de ids. En 2021 la tabla de constructores llega sin
  los medios puntos de Bélgica: se toma la suma de sus pilotos.
- **Posiciones vuelta por vuelta:** no las da. El flujo se arma con las lecturas en vivo (sección 2).
- **Vueltas rápidas y paradas del sprint:** vacías. No se piden.

## 6. Pruebas hechas (4 de diciembre de 2026)

`cd functions && npx tsc --noEmit`: limpio.

**Sin consultas (con lo guardado):** `F1_MODE=offline` corre todo: calendario, los 168 resultados de 2026, tabla,
perfiles, 14 temporadas de historial, reconstrucción, y una carrera simulada en vivo. Calendario y resultados reales
del 4-dic-2026 donde se tenían (Qatar, último sprint, prácticas de Abu Dabi); el resto rehecho con `data.json` del
prototipo; el historial con las respuestas del prototipo (`f1h_api.tar.gz`). Resultado contra lo que muestra el
prototipo:

- **Campeonato:** los 25 pilotos y 11 escuderías con los mismos puntos y victorias que la tabla del proveedor. Faltan
  1 carrera, 25 puntos para un piloto, 43 para una escudería; título de pilotos decidido.
- **Calendario:** 25 fines de semana, 23 rondas, nombres, banderas, ciudades, rondas, cancelados y sesiones iguales.
- **Tablas de sesión:** 110 comparadas. Carrera, sprint, prácticas, parrilla, vueltas rápidas y paradas iguales. 13
  clasificaciones difieren **solo en la prueba**: el prototipo guarda el orden raro que trae el proveedor en el tramo
  Q2 (pilotos eliminados en Q1 listados entre los de Q2) y la prueba rehace los tramos desde la tabla ya unida; con
  las respuestas reales (Qatar, último sprint) salen iguales, y el algoritmo es el mismo `merged()`.
- **Pilotos y escuderías:** nombres, siglas, números, fotos, colores y nombres largos iguales.
- **«El año pasado» y ganadores en el circuito:** iguales en todos los GP salvo tres celdas que el servidor corrige:
  GP de Estados Unidos 2023 (Hamilton fue descalificado: el podio real es Verstappen, Norris, Sainz), el orden dentro
  de un año con dos carreras en el mismo circuito (Austria/Estiria 2020–2021, Gran Bretaña/70.º Aniversario 2020:
  ahora la más reciente primero) y la pole de Las Vegas 2024 (sin parrilla en el proveedor: se toma quien salió
  primero, como ya hacía el historial).
- **Historial 2012–2025:** índice, campeonatos, 291 carreras con sus filas, nombres, colores de época, poles y vueltas
  rápidas iguales. Solo difiere la foto de Vandoorne (id 30), que corrió la práctica 1 de Abu Dabi después de que se
  hizo el prototipo (sección 9).
- **Una segunda pasada** de `f1Sync` justo después: 1 consulta, nada que leer ni escribir.
- **Fuera de temporada** (20-dic-2026): `f1Sync` hace 1 consulta (calendario 2027) y nada más en el día; el sondeo, 0.
- **Carrera simulada en vivo** (Qatar, posiciones de `flow.json`): 127 minutos de sondeo, 216 consultas;
  recordatorios a 30/15/5 min, salida, abandonos con su vuelta, final con la lectura completa, tabla del proveedor y
  avisos M1–M7; el flujo coincide en 1,244 de 1,276 casillas (las demás son vueltas de pilotos doblados que la
  simulación marca como fuera).

**Con el proveedor real: 91 consultas en total** (20 para ver las respuestas y 71 de la prueba `live`), 71 en el
minuto más cargado (tope 300): calendario 2026 (187 sesiones: 168 terminadas, 14 canceladas, 5 programadas), circuitos, los dos
últimos fines de semana (Qatar completo y las prácticas 1 y 2 de Abu Dabi, ya corridas), tabla, 3 trayectorias y el
historial de 2025. Qatar sale igual al prototipo (Antonelli gana, Russell a 31.476 s, Bottas a 3 vueltas, 3
abandonos, 41 paradas, vuelta rápida de Antonelli 1:25.407); el historial de 2025 sale **idéntico** al del
prototipo (24 carreras, campeonatos). Compuerta lista para la práctica 3, la clasificación y la carrera de Abu Dabi.

**En vivo: no se pudo medir.** No hubo sesión mientras se trabajó (práctica 2 terminó a las 14:00 UTC; la práctica 3
es el sábado 5 a las 10:30 UTC, la clasificación a las 14:00 y la carrera el domingo 6 a las 13:00).

Para repetir:

```bash
cd functions && npx tsc --outDir /tmp/f1build
```

```bash
F1_MODE=offline F1_OUT=/tmp/f1off F1_RAW=<respuestas guardadas> F1_PROTO=../docs/prototipos/f1/proto F1_HIST=<f1h_api.tar.gz desempacado> NODE_PATH=$PWD/node_modules node /tmp/f1build/f1/scripts/dry-run.js
```

```bash
F1_OUT=/tmp/f1live APISPORTS_F1_KEY=<clave> NODE_USE_ENV_PROXY=1 NODE_PATH=$PWD/node_modules node /tmp/f1build/f1/scripts/dry-run.js
```

## 7. Cómo encenderlo

**Aprobado por el dueño el 4-dic-2026.** Lo hace el dueño en su Mac, con su sesión de Firebase.

1. **Secreto** (la clave de la cuenta que tiene la suscripción de Fórmula 1):

   ```bash
   firebase functions:secrets:set APISPORTS_F1_KEY
   ```

2. **Exportar las funciones:** agregar esta línea al final de `functions/src/index.ts`:

   ```ts
   export { f1PollLive, f1Sync, f1Daily, f1Admin } from './f1/functions';
   ```

3. **Reglas de Firestore:** en `firestore.rules`, junto a los bloques de los otros deportes, agregar:

   ```
   // ── Fórmula 1 (since Dec 2026) ── written only by functions/src/f1.
   match /f1_season/{id}  { allow read: if true; allow write: if false; }
   match /f1_gp/{id}      { allow read: if true; allow write: if false; }
   match /f1_flow/{id}    { allow read: if true; allow write: if false; }
   match /f1_history/{id} { allow read: if true; allow write: if false; }
   // f1_meta stays server-only (no rule = denied).
   ```

4. **Índices de Firestore:** no hacen falta (el servidor solo filtra `f1_gp` por `season`, automático).

5. **Desplegar** solo lo de Fórmula 1:

   ```bash
   firebase deploy --only functions:f1PollLive,functions:f1Sync,functions:f1Daily,functions:f1Admin,firestore:rules
   ```

6. **Llenar Firestore** sin esperar los horarios: llamar a `f1Admin` con `adminToken` en este orden (unas 930
   consultas en total, una sola vez; el historial tarda varios minutos):
   1. `{ action: 'sync' }` (~250: calendario y todas las sesiones de 2026)
   2. `{ action: 'standings' }` (2)
   3. `{ action: 'profiles' }` (~40)
   4. `{ action: 'history' }` (~640: 2012–2025; al final pone «el año pasado» y los ganadores en cada circuito). Si
      responde con años en `left`, repetir.
   5. `{ action: 'rebuild' }` (0)

   El orden importa: el historial toma de la temporada actual los nombres cortos y las fotos de quienes siguen
   corriendo.

7. **Avisos:** quedan apagados. Cuando la app ya se suscriba a los temas `f1_*`, poner `F1_PUSH_ENABLED=true` en
   `functions/.env` y volver a desplegar `f1PollLive`.

Si se enciende antes del domingo 6-dic a las 13:00 UTC, la carrera de Abu Dabi sirve de primera medición en vivo
(sección 9, punto 1) y deja el primer flujo de la carrera.

## 8. Avisos y Modo Estadio

Temas propios de Motor, que no chocan con los de fútbol, básquetbol ni NFL:

| Tema | Para qué |
| --- | --- |
| `f1_all_{fp\|q\|spr\|race}` | Sigue el campeonato, por grupo de sesiones encendido en los ajustes (por defecto clasificación, sprint y carrera) |
| `f1_ses_{sessionId}` | Campana de un Gran Premio: cada sesión elegida |
| `f1_drv_{id}` / `f1_team_{id}` | Sigue a un piloto / escudería |
| `f1_fan` | Sigue al menos a un piloto o escudería |
| `f1_on_{rem\|res\|live\|rival}` | Interruptores: recordatorio, resultado al terminar, momentos de la carrera, avisos de tus rivales |
| `f1_lead_{5\|15\|30}` | Minutos de anticipación del recordatorio (el teléfono lo tiene solo con «Recordatorio» encendido) |
| `f1_off_{sessionId}` | Sesión apagada en la campana de un Gran Premio mientras sigues el campeonato o a un piloto o escudería: no llega nada de esa sesión |
| `f1_rival_d{id}` / `f1_rival_t{id}` | Modo Rival |

Hechos (detección probada; envío apagado):

- **M1** recordatorio 30, 15 o 5 min antes, según el ajuste: a quien sigue el campeonato (ese grupo), ese GP, o un
  piloto o escudería que corre (de clasificación, sprint y carrera). Desde la fase 5 la condición pide `f1_lead_{n}`
  sin `f1_on_rem` (la app tiene el de antelación solo con el recordatorio encendido), para que quepa `!f1_off_{id}`.
- **M2** resultado al terminar cada sesión: los tres primeros y, en la copia para quien sigue pilotos o escuderías,
  cómo le fue a su piloto («Pérez, 6.º») o a los autos de su escudería.
- **M3** «¡Luces fuera!» cuando el líder completa la primera vuelta.
- **M4** abandona tu piloto (o uno de tu escudería), con la vuelta, en carrera y sprint.
- **M5** bandera a cuadros con el ganador, solo a quien tiene apagado «Resultado al terminar».
- **M6** rival: abandona, termina fuera de los puntos o cae en la Q1 (un solo aviso por piloto: si ya abandonó, no
  llega también «fuera de los puntos»).
- **M7** escudería rival: pierde un auto, o se va sin puntos del GP (sprint + carrera).

Cómo se evita el doble aviso: los temas no saben qué pilotos sigue cada teléfono, así que hay una copia general (solo
para quien no sigue pilotos ni escuderías) y una por piloto y por escudería; todas comparten la marca de colapso, así
que un teléfono que recibe dos muestra una. Cada condición usa como máximo cinco temas (límite de FCM).

Sesión apagada en la campana del GP (fase 5): todas las condiciones de una sesión (M1–M7) terminan en
`!f1_off_{sessionId}`. La app se suscribe a ese tema por cada sesión que apagaste en la campana (o todas, si apagaste
el Gran Premio), solo mientras sigues el campeonato o a un piloto o escudería y hasta que termina el fin de semana. Las
más largas (M1 de un piloto, M2/M3/M5 generales) quedan justo en cinco temas.

Los datos del aviso llevan `gp`, `session` y `k` (el tipo de sesión): al tocarlo la app abre el Gran Premio en esa
sesión (F1Gp con `tab`).

Usan el mismo enviador que fútbol (`sendFcm`).

## 9. Pendientes

1. **Medir el vivo** (Abu Dabi, 5–6 dic; `docs/prototipos/f1/medir.py`, una consulta cada 20–30 s unos minutos). De
   eso depende: los valores de estado mientras corre una sesión (el servidor trata como «en vivo» cualquier estado
   desconocido después de la hora de inicio), si `rankings/races` se llena durante la sesión con lugar, vueltas y
   paradas (sin eso no hay filas en vivo, ni M3/M4 a tiempo, ni **flujo de la carrera**: el dueño ya aceptó que sin
   eso no va), y cada cuánto cambia (para fijar 2 lecturas por minuto). Cómo marca un abandono en vivo: hoy se
   detecta cuando el tiempo pasa a DNF/DNS/DSQ.
2. **Renovar el plan antes del 2-ene-2027.** La temporada 2027 empieza en marzo. Sin plan, el servidor solo falla
   la consulta diaria del calendario 2027 (queda en el registro) y Firestore conserva 2026 e historial.
3. **Revisión anual de tablas** (`tables.ts`) antes del primer GP: números de auto, siglas de novatos, colores y
   nombres de escuderías, pilotos sin foto (Vandoorne, id 30, corrió la práctica 1 de Abu Dabi: falta ver si tiene
   foto real), y los Grandes Premios nuevos.
4. **Modo Estadio:** retrasos de los avisos (cola de envíos retrasados como `deliverDelayedPush` de fútbol).
5. Los avisos para quien sigue pilotos (sin seguir el campeonato) llegan de clasificación, sprint y carrera; las
   prácticas solo a quien las eligió en el campeonato o en el GP. Si el dueño quiere otra cosa, es un tema más.
6. Al pasar a la temporada siguiente, el historial de la que terminó se arma solo (`f1Daily`, ~50 consultas). La
   temporada vieja queda también en `f1_season/{año}`.
7. Tras la fase 5 hay que volver a desplegar `f1PollLive` (exclusión de sesiones y `k` en los datos).
