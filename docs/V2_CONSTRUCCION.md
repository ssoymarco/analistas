# Versión 2: construcción

Bitácora de cómo se construye la app v2 y cómo se usa la app de pruebas. El plan y las decisiones están en
`docs/REDISENO_V2.md` (sección «Plan de construcción»); aquí va el avance y el instructivo.

Rama de trabajo: `claude/kind-bell-sp4xrr`. La app de la tienda (1.5.0) sale de `master` y no se toca desde aquí.

## Avance

| Fase | Qué | Estado |
| --- | --- | --- |
| 0 | Base: colores, Geist, barra inferior nativa y app de pruebas | Beta instalada en el iPhone del dueño (3-dic-2026). En ajuste: legibilidad de la barra de vidrio |
| 1 | Cascarón común | Sin empezar |
| 2 | Fútbol rediseñado | Sin empezar |
| 3 | Pantallas comunes | Sin empezar |
| 4 | Deportes nuevos (NBA y NFL para la 2.0) | Sin empezar |
| 5 | Avisos | Sin empezar |
| 6 | Live Activities por deporte | Sin empezar |
| 7 | Pruebas con personas y publicación | Sin empezar |

## Fase 0: qué quedó hecho

**Colores** (`src/theme/colors.ts`). Oscuro «Gris iOS»: fondo negro puro `#000000`, tarjeta `#1c1c1e`, elevado
`#2c2c2e`, bordes blancos al 10 % y 6 %. Claro «Neutro»: fondo `#f7f7f7`, tarjeta blanca, bordes negros al 9 % y 5 %.
Los acentos (azul, verde, rojo de «en vivo») no cambiaron. La pantalla de arranque pasó de azul marino a negro
(`assets/splash-v2.png`).

**Tipografía.** Geist en todo el texto y Barlow Condensed en marcadores. Las fuentes van incrustadas en la app
(`assets/fonts/`, licencia SIL OFL), no se descargan.
- `src/ui/Text.tsx`: los componentes `Text` y `TextInput` de la app. Ponen Geist por defecto. **Toda pantalla nueva
  importa `Text` y `TextInput` de aquí, no de `react-native`.**
- `src/theme/fonts.ts`: `scoreFont(tamaño, peso)` para marcadores y cifras grandes (de 17 px en adelante): Barlow
  Condensed, 12 % más grande y con cifras tabulares. Hoy la usan la tarjeta de partido y el encabezado del partido; el
  resto de las cifras se cambia al rediseñar cada pantalla.

**Barra inferior** (`src/navigation/AppNavigator.tsx`, `src/navigation/tabBar.ts`). Es la barra nativa de cada
sistema (librería `react-native-bottom-tabs`), ya no una dibujada por la app.
- Pestañas: **Partidos · Siguiendo · Noticias · Perfil**. Wallpapers salió de la barra, como se decidió («por ahora
  no hay Wallpapers»): su pantalla sigue en el código, sin entrada desde la app.
- iPhone con iOS 26: vidrio del sistema, se encoge al bajar («Solo la actual») y la **búsqueda va dentro de la
  barra**. iPhone con iOS anterior: barra normal del sistema y la búsqueda sigue arriba, en el encabezado.
- Android: barra Material 3 con píldora verde en la pestaña activa; la búsqueda sigue arriba.
- Tocar la pestaña en la que ya estás regresa a su inicio. El menú «Cambiar de deporte» es de la fase 1.
- Como en iPhone el contenido pasa por detrás de la barra, lo que va fijo o flotando abajo (anuncio, «Volver a hoy»,
  avisos) usa `useTabBarSpace()` para no quedar tapado, y las listas usan
  `contentInsetAdjustmentBehavior="automatic"`.
- Los íconos de Android (`assets/tabs/`) se generan con `node scripts/v2/tab-icons.js` a partir de los trazos del
  prototipo; ya están también los de los deportes nuevos. En iPhone se usan símbolos del sistema.

**Versión.** `app.json` dice 2.0.0. Las actualizaciones por aire solo llegan a apps instaladas con la misma versión,
así que nada de esta rama puede llegar a la 1.5.0 de la tienda. Además `scripts/ota.sh` ahora se niega a publicar
para una 1.x desde esta rama.

## Analistas Beta: la app de pruebas

Es la misma app compilada con `APP_VARIANT=beta` (lo hace solo el perfil `beta` de `eas.json`). Todo lo que cambia
está en `app.config.js`:

| | App de la tienda | Analistas Beta |
| --- | --- | --- |
| Nombre | Analistas | Analistas Beta |
| Identificador | `app.analistas` | `app.analistas.beta` |
| Ícono | el de siempre | negro con banda verde «BETA» (`assets/beta/`) |
| Canal de actualizaciones | `production` | `beta` |
| Enlaces internos | `analistas://` | `analistasbeta://` |
| Anuncios | reales | de prueba (no generan ingresos ni riesgo para la cuenta) |
| Reportes de errores | ambiente `production` | ambiente `beta` |

Se instalan una junto a la otra. Comparten el proyecto de Firebase (decisión del dueño): la Beta lee los mismos datos
de deportes y usa las mismas cuentas de usuario.

### Lo que hay que hacer una sola vez

1. **Registrar la Beta en Firebase** (consola de Firebase → proyecto Analistas → ⚙ Configuración del proyecto →
   «Tus apps» → «Agregar app»):
   - App de **Apple** con ID del paquete `app.analistas.beta` → descargar `GoogleService-Info.plist`.
   - App de **Android** con nombre del paquete `app.analistas.beta` → descargar `google-services.json`.
   - Los dos archivos van en `firebase/beta/` con esos nombres. Sin ellos la Beta no compila (el error lo dice).
2. **Registrar el iPhone del dueño** para instalar fuera de la tienda: `eas device:create` da un enlace que se abre en
   el iPhone.
3. **Primera compilación de iPhone**: `eas build --profile beta --platform ios`. Pide iniciar sesión con la cuenta de
   Apple (crea el identificador nuevo y sus permisos). Al terminar da un enlace o código QR para instalar.
4. **Android**: `eas build --profile beta --platform android` produce un archivo `.apk` que se manda a quien tenga
   Android. El dueño no tiene Android, así que aquí hace falta un tester.

El perfil `beta` fija la compilación de iPhone con **Xcode 26** (imagen `macos-sequoia-15.6-xcode-26.0`, la
predeterminada de Expo 54). Es lo que hace que la barra salga de vidrio; no hay que cambiarla por una imagen con
Xcode 27 sin probar antes.

### Día a día

- **Cambios de pantallas, textos, colores o lógica**: `scripts/ota-beta.sh "<qué cambió>"`. Llega a la Beta al
  abrirla (a veces hay que cerrarla y abrirla dos veces). No pasa por Apple ni Google.
- **Cambios con piezas nativas** (una librería nueva, permisos, íconos, fuentes, el widget): hay que compilar otra
  vez (pasos 3 y 4). Conviene juntarlos para compilar pocas veces.

### Límites conocidos de la Beta

- **Compras (Hazte Titular)**: los productos están dados de alta para la app de la tienda; en la Beta la compra no se
  completa. Para probar lo de Titular hará falta un interruptor de pruebas (se agrega cuando toque esa pantalla).
- **Entrar con Google en Android**: necesita registrar en Firebase la huella (SHA-1) de la firma de la Beta, que se
  conoce después de la primera compilación de Android. En iPhone funciona con el archivo del paso 1.
- **Avisos en iPhone**: para que lleguen a la Beta hay que subir la llave de avisos de Apple (APNs) a la app nueva en
  Firebase (Configuración → Cloud Messaging). Se hace al llegar a la fase 5; antes no se necesita.
- **Avisos compartidos**: la Beta se suscribe a los mismos temas que la app de la tienda. Si el mismo teléfono tiene
  las dos apps y sigue al mismo equipo, el aviso puede llegar dos veces.
- **Live Activities**: el widget de la Beta existe y comparte el grupo `group.app.analistas`; su inicio remoto
  depende de la llave de avisos del punto anterior.

## Qué se comprobó y qué no

Comprobado en la máquina de desarrollo (sin teléfono):
- Tipos de TypeScript sin errores nuevos (quedan los 147 que ya había en `functions/`, cinco idiomas y `PreviewTab`).
- La configuración se resuelve bien en las dos variantes (tienda y Beta).
- El proyecto nativo de Android se genera con tema Material 3, las familias Geist y Barlow Condensed con sus pesos, el
  identificador de la Beta y su nombre.
- **El Android de la Beta compila completo** (APK de 64 bits, 3-dic-2026) con la barra nativa, las fuentes y el
  JavaScript dentro. Se hizo con archivos de Firebase provisionales, así que ese APK no se reparte.
- El paquete de JavaScript de iPhone arma sin errores.
- El proyecto nativo de iPhone se genera con las nueve fuentes, el identificador de la Beta, el widget
  (`app.analistas.beta.widget`) y la versión 2.0.0 para las actualizaciones.

**Solo se puede comprobar en un iPhone real** (no hay simulador de iPhone en la máquina de desarrollo). Lista para la
primera instalación:

1. La app abre, y se ve negra de verdad (no azulada) en oscuro y gris muy claro en claro.
2. Todo el texto sale en Geist, incluidas las etiquetas de la barra; los marcadores salen condensados.
3. La barra es de vidrio en iOS 26, se encoge al bajar en Partidos y regresa al subir. (Duda técnica: que la tira
   horizontal de fechas no estorbe ese gesto.)
4. La búsqueda aparece dentro de la barra, separada a la derecha, y abre el buscador.
5. Tocar «Partidos» estando dentro de un partido regresa a la lista.
6. Nada queda tapado por la barra: el final de las listas, el anuncio de abajo, «Volver a hoy», los avisos flotantes.
7. Cambiar de tema en Perfil cambia también la barra.
8. Entrar con Apple y con Google.
9. La Beta y la app de la tienda conviven sin pisarse (sesión, favoritos, ícono).

Si la barra nativa diera un problema sin arreglo, el plan B ya previsto es volver a la barra dibujada por la app con
material de vidrio (`expo-glass-effect`, ya instalado).

**Android** compila, pero no se ha visto en pantalla: hace falta un teléfono o un tester. **La compilación nativa
de iPhone** (la que hace Expo en sus servidores con Xcode) tampoco se puede hacer en la máquina de desarrollo; la
primera será la de verdad.

## Primera instalación en iPhone (3-dic-2026)

La primera compilación de iPhone (perfil `beta`, Xcode 26) salió bien al primer intento y el dueño la instaló junto
a la app de la tienda. Confirmado con sus capturas (iPhone 17 Pro, iOS 26):
- Abre y convive con la app de la tienda. Fondo negro puro, Geist en el texto y marcadores condensados.
- La barra es la nativa de vidrio, con la búsqueda separada a la derecha, y **se encoge al bajar** («Solo la actual»).
- Los anuncios son de prueba y el anuncio fijo queda encima de la barra, no debajo.

Observación del dueño: la barra «se ve rara». Causa: el vidrio casi no difumina y el contenido de la lista se encima
con los íconos (el sistema pone un degradado al pie en apps nativas, pero no reconoce las listas de React Native).
Arreglo: `src/navigation/TabBarFade.tsx` dibuja ese degradado al pie de cada pestaña, del alto exacto de la barra.
Pendiente de que el dueño lo vea (primera actualización por aire de la Beta).

Sigue por confirmar en el iPhone: que se pueda llegar al final de cada lista sin que la barra tape el último renglón.

## Cuidados

- No correr `scripts/ota.sh` (producción) desde esta rama. Para la Beta se usa solo `scripts/ota-beta.sh`.
- La cuenta de fútbol del proveedor es la de producción (7,500 consultas al día). La Beta lee lo que el servidor ya
  guarda; nada de esta fase descarga datos del proveedor.
- No se despliega nada al servidor (`functions/`, reglas de Firestore) sin permiso del dueño.
- Las carpetas `ios/` y `android/` se generan al compilar y no se guardan en el repositorio.
