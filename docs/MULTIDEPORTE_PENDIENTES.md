# Multideporte (NBA primero) — decisiones y pendientes

Última actualización: 1 dic 2026 (noche, con la primera jornada de NBA grabada en vivo). Prototipo navegable con datos reales:
https://claude.ai/artifact/VxL3pzyfZnXYTCb9bqQ2Pu. Código en `docs/prototipos/multideporte/`.

## Decisiones del dueño (no re-litigar)

- Proveedor: API-Sports. Básquetbol en plan Pro (7,500 llamadas/día) desde el 1-dic-2026. NFL, F1 y
  béisbol siguen en Free; se pagan cuando toque cada deporte. Orden: NBA → F1 → NFL → béisbol.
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
- **Seguir** está disponible en la previa, en vivo y en partidos terminados. La campana del partido sirve para
  **seguir solo ese partido** (sin seguir al equipo): avisa inicio, final y cierre apretado, y el partido
  aparece en Favoritos hasta que termina.
- **Búsqueda**: dentro de un deporte busca solo en ese deporte; desde Favoritos busca en todos, agrupada por
  Equipos, Jugadores y Ligas, con tope por grupo y filtros por deporte. Lo que sigues sale primero.
- Sondeo del marcador de NBA cada **15 s**; reloj sin segundos (el proveedor solo da el minuto del cuarto).
  Se muestra como en fútbol: cuarto y minuto en curso (`2C · 9′`); en el minuto 12, `últ. min`.
- **Destello en el marcador** (+2, +3, +5 con el color del equipo) al actualizarse, en todos los deportes.

## Lo que el proveedor da y no da (básquetbol, verificado)

- Da: marcador por cuarto, estado en vivo (`Q1`…`Q4`, `timer` = minuto del cuarto), estadísticas por
  equipo y por jugador de cada partido, titulares, tabla, plantilla con posición, historial entre
  equipos, momios de varios mercados.
- En vivo, **medido con NBA** la noche del 1-dic-2026 (marcador consultado cada 5 s, estadísticas cada 60 s;
  la grabación alimenta el momento «en vivo real» del prototipo, ver `prep_live.py`):
  - El proveedor renueva el marcador de **todos los partidos a la vez cada ~35 s** (entre 30 y 40). Consultar
    cada 15 s da un retraso medio de 7 s sobre el proveedor; consultar más seguido no trae datos más frescos.
  - Por eso los puntos llegan agrupados: un solo cambio puede traer +4 o +5, o puntos de los dos equipos.
  - Estados: `Q1`…`Q4`, `OT`, `BT` (descanso entre cuartos), `HT` (medio tiempo). `timer` es el **minuto en
    curso del cuarto (1 a 12)**, sin segundos.
  - El reloj falla a ratos: retrocede un minuto o marca un descanso falso a mitad de cuarto. Reglas que
    aplica el prototipo: un descanso solo vale si el reloj marca 0 o 12; dentro de un cuarto el minuto no retrocede.
  - Las estadísticas por jugador y equipo se renuevan **cada 4 a 6 minutos**, todos los partidos a la vez
    (basta pedirlas cada 2 min). Los titulares vienen marcados desde el inicio.
  - En vivo **no llegan los tiros de campo** (jugadores en 0, equipos en nulo): los anotados se deducen de los
    puntos y los intentados no se muestran. Triples, tiros libres, rebotes, asistencias, robos, tapones y pérdidas sí llegan.
  - **Después del final el proveedor corrige las estadísticas.** La lectura tomada al terminar el partido
    quedó atrasada en los ocho partidos (ej. Warriors: triples 12/48 al final, 13/51 una hora después).
    Hay que seguir pidiendo las estadísticas de un partido terminado: cada 2 min durante 15 min y luego
    cada hora hasta que lleguen los tiros de campo.
  - Los **tiros de campo llegan con uno o dos días de retraso y sin orden**. Revisado el 2-dic a las
    9:40 am (hora de México): de los 8 partidos del 1-dic solo 2 los tenían (los dos últimos en terminar);
    de los 7 del 30-nov, solo 1; los del 28 y 29-nov estaban completos. Mientras falten, se muestran solo
    los anotados (deducidos de los puntos) y no se muestra porcentaje. En la app real: volver a pedir las
    estadísticas de cada partido terminado una vez al día hasta que traigan tiros de campo (tope: 3 días).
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
      llamadas por noche) y estadísticas cada 2 min (`ids=`, dos llamadas). Cabe en el plan Pro (7,500/día).
      Cloud Scheduler dispara cada minuto y la función repite la consulta 4 veces.
- [ ] Guardar cada lectura del marcador (base del **impulso** y de la gráfica minuto a minuto).
- [ ] Guardar los momios varias veces al día (base del **movimiento del mercado**). Medido el 1-dic-2026:
      no cambiaron en 13 horas durante el día, sí se movieron en las últimas horas antes del inicio y quedan
      congelados cuando el partido empieza (no hay momios en vivo). Guardar una lectura por la mañana, otra
      2 horas antes y otra justo antes del inicio.
- [ ] Avisos: inicio, final, **cierre apretado** (diferencia de 5 o menos en el último cuarto),
      jugador seguido. Modo Estadio aplica igual.

### App
- [ ] Pasar el prototipo a pantallas reales: menú de deportes, Favoritos combinado, partido de NBA
      (Resumen/En vivo, Jugadores con cancha, Equipos, Tabla, Historial), perfiles de equipo, jugador y liga.
- [ ] **Impulso** (equivalente al índice de presión): primer bloque de la pestaña En vivo. Ya diseñado en el
      prototipo: parcial de los últimos 5 minutos de juego, racha sin respuesta (7 puntos o más) y una barra
      por minuto. Debajo, la ventaja minuto a minuto con mayor ventaja, cambios de líder y empates.
- [ ] **Destello del marcador** y estadísticas en vivo con la leyenda «de hace X min» (ya en el prototipo).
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

### Después de NBA
- [ ] F1: fin de semana de Gran Premio (prácticas, clasificación, carrera, campeonatos).
- [ ] NFL: navegación por semana; cancha con figuras de la ofensiva; línea de anotaciones.
- [ ] Béisbol: revisar qué entrega el proveedor antes de diseñar.
