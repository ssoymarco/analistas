# Estructura del código y regla de limpieza

Pedido del dueño (9-dic-2026): la app no puede cargar código viejo. Lo que ya no se ve en la app no vive en el
código, y cada cosa tiene su carpeta, para que cualquier persona o IA entienda el proyecto sin encontrar desorden.

Este documento manda sobre dónde va cada archivo. Si una carpeta nueva hace falta, se agrega aquí en el mismo cambio.

## Regla de limpieza (obligatoria)

1. **Lo que se reemplaza, se borra en el mismo cambio.** Si una pantalla, pieza, texto o imagen nueva sustituye a otra,
   la vieja se elimina ahí mismo. No se deja «por si acaso»: el historial de Git la guarda.
2. **Lo que se quita de la app, se quita del código completo:** la pantalla, su ruta en la navegación, sus piezas, sus
   funciones de servicio, sus textos en los 7 idiomas, sus imágenes y lo que guardaba en el teléfono.
3. **Nada de código apagado.** No se dejan pantallas sin ruta, funciones que nadie llama, importaciones sin uso,
   bloques comentados ni interruptores para funciones que no existen.
4. **No se construye encima de lo muerto.** Antes de agregar algo, se busca si ya existe una pieza que lo haga; si la
   que hay está vieja, se arregla o se reemplaza, no se duplica.
5. **Sin carpetas ni nombres de transición** («v2», «nuevo», «old», «legacy», «tmp»). El nombre dice qué es la cosa.
6. **Antes de dar por terminado un cambio** se revisa: que compile (`npx tsc --noEmit`), que no haya nada sin uso
   (`npx tsc --noEmit --noUnusedLocals`) y que ningún archivo de `src/` haya quedado sin que alguien lo importe.
7. **Los documentos también:** si un documento describe algo que ya no existe, se corrige o se borra esa parte.

Excepciones que hoy existen (y por qué):
- `src/services/football/teamFamilies.ts`: la app ya no lo usa, pero lo usan las pruebas de `scripts/fb-tests/`.
  Pendiente: decidir si se borra junto con su prueba.
- Las piezas de anuncios (`AdMobBanner`, `MediumRectangleBannerAd`, `adMobService`): siguen porque los anuncios se
  deciden al final (decisión del dueño). Las que ya nadie usaba se borraron; están en el historial de Git.
- Variables locales sin uso que marca `--noUnusedLocals` en 5 archivos (`tc`, `tt`, `appStateRef`, `viewedMatchIds`,
  `readNewsIds`): quitarlas pide tocar la lógica de esos archivos; se limpian al trabajar en ellos.

## Mapa de carpetas

```
App.tsx, index.ts      Arranque de la app
assets/                Íconos, fuentes, logos y fotos que van dentro de la app
src/
  navigation/          Las rutas y la barra inferior (AppNavigator.tsx es el índice de pantallas)
  screens/             Una carpeta por zona de la app (ver abajo)
  components/          Piezas compartidas por varias pantallas (tarjeta de partido, encabezado, calendario, hojas)
  ui/                  Piezas básicas de diseño (texto, íconos, botón redondo, vidrio, escudo, cara de jugador)
  theme/               Colores y tipografía
  services/            Lectura de datos, avisos, cuentas, compras. Una carpeta por deporte
  hooks/               Lecturas de datos de fútbol listas para usar en pantallas
  contexts/            Estado global: cuenta, favoritos, avisos, tema, suscripción, bienvenida
  config/              Listas fijas: deportes, ligas, colores de equipos, interruptores de funciones
  utils/               Funciones sueltas sin pantalla (fechas, nombres, colores)
  i18n/                Textos en 7 idiomas (es, en, fr, de, it, pt, tr)
  data/, types/        Tipos de datos
functions/             Servidor (Firebase). No se despliega sin permiso del dueño
targets/, modules/     Widgets y Live Activities de iPhone (código nativo)
scripts/               Comandos del dueño (publicar, compilar) y pruebas
docs/                  Documentos; docs/prototipos/ es el prototipo (lo trabaja otra conversación)
```

### `src/screens/`: una carpeta por zona

| Carpeta | Qué es en la app |
| --- | --- |
| `bienvenida/` | La bienvenida (onboarding) |
| `home/` | El interruptor que muestra el inicio del deporte elegido |
| `mio/` | Pestaña **Favoritos** (primera pestaña con «Favoritos» elegido) |
| `siguiendo/` | Pestaña **Siguiendo** |
| `noticias/` | Pestaña **Noticias** |
| `perfil/` | Pestaña **Perfil**, Hazte Titular e ícono de la app |
| `buscar/` | Búsqueda |
| `avisos/` | Ajustes de notificaciones |
| `fb/` | **Fútbol**: `home/` (Partidos), `match/` (partido), `team/`, `player/`, `league/` |
| `bk/` | **Básquetbol**: `home/`, `match/`, `profiles/` |
| `nfl/` | **Fútbol americano**: `home/`, `match/`, `profiles/` |
| `bb/` | **Béisbol**: `home/`, `match/`, `profiles/` |
| `f1/` | **Motor**: `home/`, `gp/` (Gran Premio), `profiles/` |

Los códigos `fb`, `bk`, `nfl`, `bb`, `f1` y `mio` son los mismos del prototipo y de los datos del servidor.

### Dónde va cada cosa nueva

- Algo que solo usa **una** pantalla va en la carpeta de esa pantalla.
- Algo que usan **dos o más zonas** va en `src/components/` (si es una pieza con datos de la app) o en `src/ui/` (si es
  diseño puro, sin datos).
- La lectura de datos de un deporte va en `src/services/<deporte>/`, nunca dentro de una pantalla.
- Lo que se guarda en el teléfono para pintar al instante pasa por `src/services/docCache.ts` (documentos con
  `readDoc` / `watchDoc` / `peekDoc`, listas con `putCache` / `peekCache`, lecturas compuestas con `cachedLoad` y
  `src/hooks/useLoad.ts`). No se crea otra memoria ni otro guardado aparte. Un marcador en vivo guardado hace más
  de dos minutos no se muestra (`isLiveFresh`).
- Un aviso nuevo, de cualquier deporte, se manda por `sendFcm` (`functions/src/football/notify.ts`) con su tema o
  condición de FCM, y la app se «suscribe» con `safeSubscribe` / `safeUnsubscribe` (`src/services/fcmTopics.ts`).
  Así llega también por el carril directo (`functions/src/push-direct.ts`, `src/services/pushDirect.ts`). No se
  llama a FCM por otro lado.
- Un texto nuevo va en los 7 idiomas, en el grupo de su pantalla.
- Una pantalla nueva se registra en `src/navigation/AppNavigator.tsx`; si no tiene ruta, no existe.

Pendiente de orden: algunas piezas que nacieron en fútbol y hoy también usan otros deportes siguen dentro de
`src/screens/fb/` (por ejemplo `fb/team/parts`, `fb/league/SeasonPill`, `fb/match/resumen/calc`). Al tocarlas se pasan a
`src/components/`.

## Limpieza del 9-dic-2026 (qué se quitó)

- 43 archivos de la versión 1 que ya no tenían ruta: las pantallas viejas (partido, equipo, jugador, liga, noticias,
  favoritos, búsqueda, notificaciones, perfil, Hazte Titular, ícono, fondos de pantalla), la bienvenida anterior, las
  pestañas viejas del partido y piezas que solo ellas usaban.
- Los skeletons de las pantallas viejas (quedan los que usa la app de hoy).
- La racha completa.
- Los datos de muestra (`mockData`): si el sitio de noticias no responde, la lista sale vacía en vez de mostrar
  noticias inventadas.
- Unas 90 funciones y 100 importaciones que nadie usaba dentro de archivos vivos.
- Unos 470 textos sin uso en cada idioma.
- 12 imágenes sin uso (13 MB), entre ellas las de la bienvenida anterior.
- Las carpetas de transición `components/v2` y `ui/v2` se unieron a `components/` y `ui/`; fútbol pasó a
  `screens/fb/`.

Cómo se midió: se siguió todo lo que la app alcanza desde `index.ts` (iPhone y Android); lo que no se alcanza está
muerto. Luego, dentro de los archivos vivos, se quitó lo exportado que nadie importa y lo que marcó
`--noUnusedLocals`, repitiendo hasta que no salió nada más.

No se tocó en esta limpieza: el servidor (`functions/`), el código nativo, las dependencias de `package.json` (quitar
una pide compilar otra vez) ni `docs/prototipos/`.
