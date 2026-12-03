# Tabla de reglas de notificaciones, versión para responder

**Ya se respondió (3-dic-2026).** La página publicada muestra el borrador tal como lo contestó el dueño y se deja así.
La tabla vigente es `docs/NOTIFICACIONES_REGLAS.md`, que ya cambió con sus respuestas: si se vuelve a correr
`build.py`, las expresiones de `DYN` ya no encuentran algunos textos y habría que ajustar la plantilla antes de publicar.

Página privada: https://claude.ai/artifact/EAju4foadkkYQ8s8dqpEtQ

- `build.py` lee `docs/NOTIFICACIONES_REGLAS.md` (la única fuente de las filas) y arma `index.html` desde
  `plantilla.html`. Uso: `python3 build.py`.
- `plantilla.html` trae a mano las ocho preguntas (`DEC`), los números que se mueven con − y + (`UM`), las filas que se
  deciden en una pregunta (`LIGA`) y las filas cuyo texto cambia con las respuestas (`DYN`). Si se cambia el texto de
  una de esas filas en la tabla, hay que revisar que su expresión en `DYN` siga encontrándolo (la página debe marcar
  12 textos en amarillo).
- Las respuestas se guardan en la base de la página, en el documento `respuestas/tabla`: `d` (preguntas), `n` (notas),
  `u` (números), `r` (filas: `ok` o `x`), `rn` (qué cambiar en cada fila), `listo`. Si la página no puede guardar,
  quedan en el teléfono y el botón «Copiar respuestas» las deja listas para pegar en el chat.
- La página no lleva datos personales ni nombra proveedores.
