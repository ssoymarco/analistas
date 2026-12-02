# Guía multideporte: cómo se agrega un deporte sin empezar de cero

Última actualización: 2 dic 2026. Todo deporte nuevo (NFL, béisbol…) se construye sobre lo que ya se decidió con
NBA y Fórmula 1. Las decisiones del dueño están en `docs/MULTIDEPORTE_PENDIENTES.md`; aquí va el resumen que hay que
respetar y la lista de pasos.

Prototipo común (base de código y de diseño): `docs/prototipos/f1/`, publicado en
https://claude.ai/artifact/5jnMM1mE2fXkbiuDVexmR7. A pesar del nombre de la carpeta, ya es el cascarón de todos los
deportes: Favoritos, Siguiendo, notificaciones, básquetbol (por día, con el detalle del partido, equipos, jugadores y
liga de la NBA) y Motor. **Un deporte nuevo se agrega ahí**, no en un prototipo aparte.

Las pantallas de la NBA no se copiaron: `build.py` toma `docs/prototipos/multideporte/app.js` y lo incrusta como
módulo (`NB`). Para cambiar algo de la NBA se edita ese archivo y se vuelve a armar. Un deporte nuevo puede
escribirse directo en `docs/prototipos/f1/app.js` o como módulo aparte con el mismo patrón.

## Lo que es igual en todos los deportes

| Pieza | Regla |
| --- | --- |
| Cambio de deporte | Dos entradas a la misma lista: el título de arriba (desplegable) y la primera pestaña de abajo. |
| Primera pestaña | Nombre e ícono según el deporte: Fútbol «Partidos» (cancha), Básquetbol «Partidos» (balón), NFL «Partidos» (balón de americano), Motor «Carreras» (casco), Béisbol «Juegos» (pelota), Favoritos (estrella). Después: Siguiendo (corazón), Wallpapers, Perfil. |
| Calendario | El `DateNavigator` de la app: celdas de 100 px, «Ayer / Hoy / Mañana / 3 dic», conteo debajo, fecha completa si no es hoy. Botón flotante «↩ Hoy» a 3 días o más. Motor es la excepción: tira de Grandes Premios. |
| Tarjeta de partido | La `MatchCard` de la app: nombre a cada lado, hora o marcador al centro, hora en 12/24 h según el ajuste. Estadio solo cuando la sede varía. En NBA y NFL el visitante va primero. |
| Día sin partidos | Ícono, «Hoy no hay partidos de …» y dos botones: último y próximo día con partidos. |
| Favoritos | Solo lo del día elegido, sin encabezados ni fila de escudos, en vivo → por jugar → terminados. Cada tarjeta lleva su competencia. Día vacío: una sola leyenda. Abajo, una fila por deporte. |
| Siguiendo | Por deporte primero; dentro, Equipos, Jugadores y Ligas. «✓ Siguiendo» / «＋ Seguir». La lista no se reacomoda mientras estás en ella. Sin avisos emergentes. Sugeridos por popularidad en tu país. |
| Seguir una liga | Solo la muestra primero en su deporte; no manda avisos. Excepción: Fórmula 1. |
| Notificaciones | La campana del encabezado abre los ajustes del deporte (en Favoritos, el índice). Recordatorio con 5/15/30 min. Un solo aviso por evento aunque sigas varias cosas. |
| Modo Estadio | En todos los deportes, mismo nombre y misma hoja: cable o antena 3 min, streaming 5 min, por partido o por Gran Premio. Se abre desde el ícono 🏟️ del partido, desde su campana y desde los ajustes del deporte. Nunca retrasa el recordatorio. |
| Encuestas | «Predicciones» con el formato de la app en fútbol: encabezado con contador, carrusel de tarjetas y botones grandes en fila. Solo porcentajes; cierran al empezar el evento y se resuelven solas. |
| Perfiles | Misma estructura que fútbol: encabezado, seguir, cifras, pestañas Resumen / Resultados / datos. |
| Textos | Español con i18n. Nunca nombrar casas de apuestas. Sin textos explicativos largos en pantalla. |
| Legalidad | Solo datos del proveedor contratado (API-Sports) y dibujos propios. Lo que no se pueda usar, no se hace. |

## Pasos para un deporte nuevo

1. **Inventario del proveedor** con datos reales: qué entrega, qué no y qué trae mal. Se anota en `MULTIDEPORTE_PENDIENTES.md`.
2. **Medir en vivo** cada cuánto actualiza (con `docs/prototipos/f1/medir.py` adaptado) y guardar las respuestas para reproducirlas después.
3. **Prototipo dentro del cascarón común**: pantalla del deporte por día o por semana, detalle del partido, en vivo, tabla, perfiles de equipo y jugador, y cómo entra en Favoritos, Siguiendo y notificaciones.
4. **Revisión del dueño**, un paso a la vez, en español.
5. Solo después: plan de construcción (servidor y app). No se toca la app antes.

## NFL: punto de partida

Decisiones ya tomadas: visitante primero; navegación **por semana** (no por día); cancha con figuras de la ofensiva;
línea de anotaciones; primera pestaña «Partidos» con balón de americano; Modo Estadio.

Lo que entrega API-Sports (`v1.american-football.api-sports.io`), verificado el 2-dic-2026 con la temporada 2024
en plan gratuito:
- Ligas: NFL y NCAA. Partidos por temporada con etapa y semana (pretemporada, temporada regular, postemporada),
  sede, estado y marcador por cuarto y tiempo extra.
- **Anotaciones** de cada partido: cuarto, minuto, equipo, jugador, tipo (TD, FG…), descripción y marcador
  acumulado. No vimos jugada por jugada.
- Estadísticas por equipo (primeros y diez, yardas, pase, carrera, zona roja, castigos, pérdidas, posesión,
  capturas) y por jugador en diez grupos (pase, carrera, recepción, defensa, patadas…).
- Tabla por conferencia y división. Planteles con posición, número, edad, estatura, peso, universidad y foto.
  Estadísticas de temporada por jugador. **Lesiones** al día.
- Momios: vacíos en el partido de prueba (antiguo); hay que verlos con un partido actual.

Lo que hace falta para empezar:
- **Plan de pago de fútbol americano.** El gratuito da 100 llamadas al día y 10 por minuto, solo temporadas
  2022-2024 y solo las fechas de hoy ±1 día: no alcanza para la temporada 2026 ni para medir en vivo.
  Conviene pagarlo ya: la NFL está en temporada (quedan semanas de temporada regular, playoffs en enero y Super
  Bowl en febrero), así que el vivo se puede medir de inmediato.
- Capturas de referencia de otras apps (opcionales): lista de la semana, partido en vivo, partido terminado
  (resumen, estadísticas, anotaciones), tabla y perfil de equipo.

## Béisbol

Decisión: MLB y Liga Mexicana de Béisbol. Primera pestaña «Juegos». El proveedor tiene 77 ligas. Falta el inventario.
