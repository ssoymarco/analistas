# Mediciones en vivo de API-Sports (F1, NFL, béisbol y NBA)

Cada archivo `.tar.gz` es una sesión medida con `../medir.py`: `cambios.log` (cada cambio con su hora UTC) y una
copia de cada respuesta del proveedor en el momento en que cambió.

Sirven para dos cosas: saber cada cuánto actualiza el proveedor, y **reproducir la sesión** contra el servidor para
probar las notificaciones cuando no hay carreras (la temporada 2026 termina el 6 de diciembre).

## Fórmula 1

`../medir.py <minutos> <carpeta> <id de la sesión> [id…]` consulta cada 10 s el estado y la clasificación, y cada 30 s
vueltas rápidas, paradas y parrilla. Guarda `cambios.log` y cada respuesta que cambió.

`abudabi-fp1.tar.gz`: Práctica 1 del Gran Premio de Abu Dabi (id 2619), viernes 4-dic-2026, de 09:21 a 10:46 UTC.
`abudabi-fp3.tar.gz`: Práctica 3 del Gran Premio de Abu Dabi (id 2621), sábado 5-dic-2026, de 10:20 a 11:05 UTC (a medias: la máquina que medía se durmió; la sesión acabó a las 11:30).
`abudabi-quali.tar.gz`: Clasificación del Gran Premio de Abu Dabi (Q1 2719, Q2 2720, Q3 2721 y la carrera 2622 para la parrilla), sábado 5-dic-2026, de 13:50 a 15:25 UTC, una lectura cada 20 s.
`abudabi-race.tar.gz`: Carrera del Gran Premio de Abu Dabi (id 2622), domingo 6-dic-2026, de 12:51 a 15:24 UTC, una lectura cada 10 s (completa: 91 lecturas distintas de la tabla, las 58 vueltas). Con ella `../flujo_propio.py` arma el flujo de la carrera sin otra fuente.
El resultado está en `docs/MULTIDEPORTE_PENDIENTES.md`, «F1: medición del vivo».

## NFL

`../nfl_medir.py <minutos> <carpeta> <id del partido>` guarda `cambios.log`, cada respuesta que cambió y
`lecturas.jsonl` (una línea por consulta con estado, reloj, marcador y estadísticas de equipo). Con las lecturas se
arman el índice de presión por tramos y las estadísticas por cuarto. Primera medición: Chiefs en Rams (id 21692),
jueves 3-dic-2026, completa (de 1 h 45 min antes del inicio a 10 minutos después del final); está en
`nfl_21692.tar.gz`. `../nfl_vivo.py` la convierte en el partido en vivo del prototipo y `../nfl_vivo.py informe`
imprime cada cuánto cambió cada cosa. El resultado está en `docs/MULTIDEPORTE_PENDIENTES.md`, «NFL: medición del vivo».

## Béisbol

`../bb_medir.py <minutos> <carpeta> [liga ...]` consulta todos los juegos del día cada 15 s con una sola llamada y
guarda `cambios.log` y `lecturas.jsonl` (la respuesta completa de cada juego cada vez que cambia). Sirve para saber
si el proveedor distingue la parte alta de la baja, si los hits llegan durante la entrada y con cuánto retraso.
MLB y LMB no juegan hasta 2027: se midió con la Liga Mexicana del Pacífico (liga 22).

`bb_lmp_1202.tar.gz`: primera medición, 2-dic-2026 (del 3-dic 01:56 al 06:56 UTC). Cinco juegos de la LMP completos
(186405 a 186409; el 186408 se fue a entradas extra) y el cierre de varios juegos de Venezuela, Dominicana y Puerto
Rico. Trae también los momios de cada juego (`DD_HHMMSS_odds_ID.json`, uno por cada vez que cambiaron). El resultado
está en `docs/MULTIDEPORTE_PENDIENTES.md`, «Béisbol: medición del vivo». `../bb_live_prep.py` la convierte en las lecturas
en vivo del prototipo (`proto/bb_live.json`), ya sin las copias viejas que a veces sirve el proveedor. Desde el 5-dic-2026
la LMP es liga completa en el prototipo y esos cinco juegos se reproducen como juegos reales de su calendario.

## NBA

`../bk_medir.py <minutos> <carpeta> <fecha UTC>` consulta todos los partidos del día cada 15 s con una sola llamada y
guarda en `cambios.jsonl` cada cambio de estado, minuto o marcador con su hora; `../bk_medir.py resumen <carpeta>`
escribe `resumen.txt`. Sirve para saber qué tan al día llega el minuto del cuarto (el proveedor no da segundos).

`bk_1206.tar.gz`: domingo 6-dic-2026, de 20:20 a 23:40 UTC. Suns en Rockets completo (535628), Bucks en Jazz hasta el
tercer cuarto (535629) y el primer cuarto de Magic en Cavaliers (535630) y de Wizards en Knicks (535631). El resultado
está en `docs/MULTIDEPORTE_PENDIENTES.md`, sección Live Activities, «NBA: el minuto se queda por ahora y se mide».
