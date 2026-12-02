# Mediciones en vivo de API-Sports (F1 y NFL)

Cada archivo `.tar.gz` es una sesión medida con `../medir.py`: `cambios.log` (cada cambio con su hora UTC) y una
copia de cada respuesta del proveedor en el momento en que cambió.

Sirven para dos cosas: saber cada cuánto actualiza el proveedor, y **reproducir la sesión** contra el servidor para
probar las notificaciones cuando no hay carreras (la temporada 2026 termina el 6 de diciembre).

## NFL

`../nfl_medir.py <minutos> <carpeta> <id del partido>` guarda `cambios.log`, cada respuesta que cambió y
`lecturas.jsonl` (una línea por consulta con estado, reloj, marcador y estadísticas de equipo). Con las lecturas se
arman el índice de presión por tramos y las estadísticas por cuarto. Primera medición: Chiefs en Rams (id 21692),
jueves 3-dic-2026; se guarda como `nfl_21692.tar.gz`.

## Béisbol

`../bb_medir.py <minutos> <carpeta> [liga ...]` consulta todos los juegos del día cada 15 s con una sola llamada y
guarda `cambios.log` y `lecturas.jsonl` (la respuesta completa de cada juego cada vez que cambia). Sirve para saber
si el proveedor distingue la parte alta de la baja, si los hits llegan durante la entrada y con cuánto retraso.
MLB y LMB no juegan hasta 2027: se mide con la Liga Mexicana del Pacífico (liga 22). Pendiente la primera medición.
