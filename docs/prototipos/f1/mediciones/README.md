# Mediciones en vivo de API-Sports F1

Cada archivo `.tar.gz` es una sesión medida con `../medir.py`: `cambios.log` (cada cambio con su hora UTC) y una
copia de cada respuesta del proveedor en el momento en que cambió.

Sirven para dos cosas: saber cada cuánto actualiza el proveedor, y **reproducir la sesión** contra el servidor para
probar las notificaciones cuando no hay carreras (la temporada 2026 termina el 6 de diciembre).
