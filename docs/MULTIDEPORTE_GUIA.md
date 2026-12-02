# Guía multideporte: cómo se agrega un deporte sin empezar de cero

Última actualización: 2 dic 2026. Todo deporte nuevo (béisbol…) se construye sobre lo que ya se decidió con
NBA y Fórmula 1. Las decisiones del dueño están en `docs/MULTIDEPORTE_PENDIENTES.md`; aquí va el resumen que hay que
respetar y la lista de pasos.

Prototipo común (base de código y de diseño): `docs/prototipos/f1/`, publicado en
https://claude.ai/artifact/5jnMM1mE2fXkbiuDVexmR7. A pesar del nombre de la carpeta, ya es el cascarón de todos los
deportes: Favoritos, Siguiendo, notificaciones, básquetbol (por día, con el detalle del partido, equipos, jugadores y
liga de la NBA), Motor y NFL (en curso). **Un deporte nuevo se agrega ahí**, no en un prototipo aparte.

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

## NFL: en curso

Plan de pago activo desde el 2-dic-2026 (vence el 2-ene-2027). El inventario del proveedor, las decisiones de diseño y
los pendientes están en `MULTIDEPORTE_PENDIENTES.md`, sección NFL. Código: `docs/prototipos/f1/nfl.js`, `nfl.css`,
`nfl_fetch.py` y `nfl_prep.py`.

- **Hecho (por revisar con el dueño):** inicio por semana; partido terminado (Resumen con flujo y dominio del partido,
  Alineaciones como organigrama sobre la cancha, Estadísticas, Tabla, Historial) con los 16 partidos de la semana 12;
  previa de los partidos de la semana 13 (Predicciones, lectura de momios, cómo llegan, formación probable con el
  reporte de lesiones); y perfiles de equipo, jugador y liga.
- **Sigue:** medir el vivo (programado para el jueves 3-dic) y con eso el índice de presión por tramos y la pestaña
  En vivo; y cómo entra en Favoritos, Siguiendo y notificaciones.
- Decisiones previas que se respetan: visitante primero, navegación por semana, cancha con figuras, línea de
  anotaciones, primera pestaña «Partidos» con balón de americano.

## Béisbol

Decisión: MLB y Liga Mexicana de Béisbol. Primera pestaña «Juegos». El proveedor tiene 77 ligas. Falta el inventario.
