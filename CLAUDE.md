# Analistas

## Orden y limpieza del código (regla del dueño, 9-dic-2026)

Antes de escribir código, lee `docs/ESTRUCTURA.md`. Es obligatoria para cualquier persona o IA.

- **No se deja código muerto.** Lo que se reemplaza o se quita de la app se borra en el mismo cambio, completo: pantalla,
  ruta, piezas, servicios, textos en los 7 idiomas, imágenes y lo guardado en el teléfono. Git guarda el historial.
- **No se construye encima de lo viejo ni se duplica.** Primero se busca si ya existe una pieza que lo haga.
- **Cada cosa en su carpeta**, según el mapa de `docs/ESTRUCTURA.md`. Sin carpetas ni nombres de transición («v2»,
  «nuevo», «old»).
- Antes de terminar un cambio: `npx tsc --noEmit` y `npx tsc --noEmit --noUnusedLocals` sin nada nuevo, y ningún
  archivo de `src/` sin que alguien lo importe.

## Multideporte

Antes de diseñar o construir cualquier deporte (o de tocar el prototipo en `docs/prototipos/f1/`), lee
`docs/MULTIDEPORTE_GUIA.md` y `docs/MULTIDEPORTE_PENDIENTES.md`.

- Todos los deportes deben verse muy parecidos. La guía tiene las reglas comunes y una **lista de comprobación** que
  cada deporte debe cumplir completa (incluye el botón «↩ Hoy», Favoritos, Siguiendo, notificaciones, Modo Estadio y Modo Rival).
  Si algo falta en un deporte y existe en otro, se agrega.
- Un deporte nuevo va dentro del prototipo común, no en uno aparte. Se le habla al dueño en español, un paso a la vez.
- Las decisiones del dueño anotadas en `MULTIDEPORTE_PENDIENTES.md` no se vuelven a discutir.

## App v2

Antes de tocar la app v2 (rama `claude/kind-bell-sp4xrr`), lee `docs/V2_CONSTRUCCION.md` y el «Plan de construcción»
de `docs/REDISENO_V2.md`.

- **La app v2 es una copia 1:1 del prototipo.** No se inventa ni se rediseña nada: medidas, colores, textos, orden y
  comportamiento salen del código del prototipo. Un cambio de diseño se hace primero en el prototipo.
