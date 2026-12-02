# Rediseño de la versión 2: punto de partida

Escrito el 2-dic-2026 desde la conversación de béisbol, para arrancar una conversación nueva dedicada al rediseño.
Es un punto de partida, no un plan aprobado: cada propuesta se valida con el dueño, un paso a la vez y en español.

## Qué pidió el dueño

1. **Tipografías nuevas**: muy actuales y muy fáciles de leer.
2. **Modo oscuro más oscuro**: el negro actual «no termina de ser negro, parece más azul».
3. **Barra inferior con apariencia Liquid Glass en iOS** (Partidos, Siguiendo, Wallpapers, Perfil) y también algunos
   botones (búsqueda y similares).
4. **Android**: él no tiene Android. Hay que proponerle qué apariencia tendría y decirle si es viable; si no lo es, se
   queda el diseño actual en Android.
5. **Live Activities de iPhone para cada deporte**, aprovechando todo lo que ya se calcula.
6. **Rediseñar fútbol** para que sea coherente con NFL, béisbol, básquetbol y Motor, que hoy se ven mejor que fútbol.

Todo va en la versión 2.0 de la app (la publicada es 1.5.0), que de todos modos necesita compilación nueva.

## Cómo está la app hoy (verificado en el código)

- Expo SDK 54.0.33, React Native 0.81.5, React 19.1, React Navigation 7. La barra inferior es la de
  `@react-navigation/bottom-tabs`, dibujada en JavaScript (`src/navigation/AppNavigator.tsx`, `tabBarStyle`).
- **Tipografía**: la del sistema (SF Pro en iOS, Roboto en Android). No hay fuentes propias ni `expo-font`.
- **Colores** en `src/theme/colors.ts` y `tokens.ts`. El oscuro actual es `bg #0f1117`, `surface #13151f`,
  `card #1a1d2e`, `surfaceElevated #1e2030`: todos tienen más azul que rojo y verde, por eso se ve azulado.
  Acento azul `#3b82f6`, verde `#10b981`, en vivo `#ef4444`.
- **Live Activities**: existen solo para fútbol. Extensión en `targets/live-activity/` (Swift, mínimo iOS 16.2), puente
  en `modules/expo-live-activity/`, plan y especificación en `docs/live-activities-plan.md` y `live-activities-spec.md`.
  En Android hay un aviso fijo. Pendiente desde antes: fases de NBA en el widget e inicio automático (iOS 17.2+).
- **Deportes nuevos**: solo existen como prototipo navegable en `docs/prototipos/f1/` (cascarón común de Favoritos,
  Siguiendo, notificaciones, básquetbol, Motor, NFL y béisbol), publicado en
  https://claude.ai/artifact/5jnMM1mE2fXkbiuDVexmR7. Reglas en `docs/MULTIDEPORTE_GUIA.md`, decisiones en
  `docs/MULTIDEPORTE_PENDIENTES.md`. Fútbol no está en el prototipo: ahí solo dice «es la pantalla que ya tiene la app».

## Propuestas de partida (para probar en el prototipo, no decididas)

### 1. Tipografía
Requisitos: licencia libre para uso comercial, cifras tabulares (los marcadores no deben brincar), buen español
(acentos, ñ, «.ª/.º»), varios pesos y buena lectura a 11-13 px.
- **Geist**: la más actual de las tres; neutra, muy legible en tamaños chicos, con cifras tabulares. Candidata principal.
- **Inter**: la referencia en legibilidad de interfaces; muy segura, menos distintiva.
- **Manrope** o **Plus Jakarta Sans**: más carácter y más redondas; hay que revisar cómo se ven las tablas.
- Opcional: una condensada solo para marcadores y cifras grandes (Sofia Sans Condensed, Barlow Condensed o Archivo),
  que da aire deportivo. Riesgo: dos familias pesan más y hay que cuidar la coherencia.
- Quedarse con la del sistema también es una opción válida en iOS: SF Pro es la que acompaña a Liquid Glass.
- A resolver: peso de la descarga, fuentes incrustadas con `expo-font`, y que respete el tamaño de letra del sistema.

### 2. Negro del modo oscuro
Quitar el tinte azul: grises neutros (mismo valor en rojo, verde y azul, o casi). Dos caminos a comparar con el actual:
- **Negro puro**: fondo `#000000`, superficie `#0E0E10`, tarjeta `#161618`, elevado `#1F1F22`. Es el que mejor luce con
  pantallas OLED y con el vidrio de iOS encima.
- **Carbón neutro**: fondo `#0A0A0B`, superficie `#121214`, tarjeta `#1A1A1D`, elevado `#232326`. Menos contraste
  entre fondo y tarjetas, más suave.
- Revisar con cada uno: bordes, texto secundario y terciario (contraste mínimo 4.5:1), el verde de marca, el rojo de
  «en vivo», los colores de equipo en gráficas y el tema claro, para que no quede desparejo.

### 3. Barra inferior y botones de vidrio en iOS
Liquid Glass es el material de iOS 26. Dos caminos técnicos, **a verificar con la documentación vigente** porque esto
cambia rápido:
- **Barra nativa** (la `UITabBar` del sistema) mediante una librería de pestañas nativas compatible con React
  Navigation: al compilar con Xcode 26 toma el vidrio sola, con su animación y su comportamiento al desplazar.
- **Vidrio en componentes propios** con `expo-glass-effect` (disponible desde Expo SDK 54): sirve para una barra propia
  y para botones sueltos (búsqueda, campana, «↩ Hoy», atrás).
- Hay que confirmar tres cosas antes de elegir: que la primera pestaña pueda **cambiar de nombre e ícono según el
  deporte** y **abrir el cambio de deporte al tocarla estando en ella** (regla ya decidida); que la barra **siga visible
  en todas las pantallas**; y qué se ve en iOS anterior a 26 (caída a la barra actual o a un desenfoque simple).
- Requiere compilar con Xcode 26 en EAS.

### 4. Android
Recomendación: **no imitar el vidrio**. El desenfoque en Android es costoso y se ve distinto en cada marca. Lo natural es
Material 3: barra de navegación con indicador en píldora sobre la pestaña activa, superficie tonal sólida, contenido de
borde a borde y, si se quiere, color dinámico del sistema. Es viable con la misma librería de pestañas nativas. Como el
dueño no tiene Android, el prototipo debe tener un interruptor iOS / Android para que lo vea, y las pruebas reales se
hacen con un emulador y con testers que sí tengan Android.

### 5. Live Activities por deporte
Lo que el proveedor permite mostrar en vivo (ver los inventarios en `MULTIDEPORTE_PENDIENTES.md`):

| Deporte | Pantalla bloqueada e isla dinámica | Lo que no hay |
| --- | --- | --- |
| Fútbol | marcador, minuto corriendo, último evento, índice de presión resumido | — |
| Básquetbol | marcador, cuarto y minuto, impulso (quién viene anotando) | reloj con segundos |
| NFL | marcador, cuarto y reloj, última anotación | oportunidad y yardas por avanzar |
| Béisbol | marcador, entrada, pizarra C-H-E, probabilidad de ganar | outs, corredores en base, lanzador y bateador |
| Motor | sesión, vuelta, los tres primeros y tus pilotos | depende de la medición en vivo |

Límites a respetar: la extensión no puede descargar imágenes (los escudos van por App Group), las actualizaciones llegan
por push y conviene no pasar de una por minuto, y el inicio automático necesita iOS 17.2 o posterior. NFL, béisbol y
Motor dependen de sus mediciones en vivo (ver pendientes). En Android: el aviso fijo que ya existe y, a evaluar, las
actualizaciones en vivo de Android 16.

### 6. Fútbol
Llevar fútbol al prototipo común como un módulo más (`fb.js`, igual que `nfl.js` y `bb.js`), con datos reales de
API-Sports (`v3.football.api-sports.io`, ya conectado), y rediseñar: inicio por día, partido (previa, en vivo y
terminado), y perfiles de equipo, jugador y liga. Piezas de los deportes nuevos que fútbol debería adoptar: «el partido
en una línea», la gráfica del partido, estadísticas con gráficas en lugar de números sueltos, la lectura de momios sin
casas, el encabezado compacto al desplazar y los perfiles con cifras y su lugar en la liga. **No se pierde nada de lo
que fútbol ya hace**: antes de rediseñar, inventariar las pantallas actuales en `src/screens/` (índice de presión,
alineaciones, Modo Rival, wallpapers, noticias, encuestas).

## Cómo trabajar

- Igual que en los deportes nuevos: **prototipo primero, en el artefacto común**; un paso a la vez; pruebas automáticas
  de todas las pantallas en tema claro y oscuro antes de enseñar nada; no se toca la app hasta que el dueño apruebe.
- Para elegir tipografía, negro y barra, poner **interruptores en la página del prototipo** (como el de «Momento») y que
  el dueño compare con las mismas pantallas.
- Otras conversaciones trabajan sobre el mismo prototipo y el mismo artefacto (NFL en `claude/great-lamport-j0n0sz`,
  béisbol en `claude/cool-bell-nyd6gk`). Antes de publicar o subir: traer esas ramas, fusionarlas, rearmar con
  `build.py` y leer la versión viva del artefacto. Tocar lo menos posible `app.js`, `build.py` y los estilos compartidos;
  lo nuevo, en archivos propios.
- Las decisiones se anotan en un documento nuevo, `docs/REDISENO_V2.md`.

## Orden sugerido

1. Inventario de lo visual: tokens actuales de la app, y en qué difiere el prototipo.
2. Negro del modo oscuro: dos o tres paletas conmutables.
3. Tipografía: tres candidatas conmutables.
4. Barra inferior y botones: vidrio en iOS y propuesta para Android, con interruptor.
5. Fútbol dentro del prototipo, rediseñado.
6. Live Activities: maquetas por deporte (pantalla bloqueada e isla dinámica).
7. Plan de construcción: tokens, fuentes, barra nativa, compilación con Xcode 26 y qué entra en la 2.0.

Los pasos 2 a 4 son decisiones cortas y conviene cerrarlas primero: de ellas depende cómo se construyen las pantallas
de los deportes nuevos en la app (ver `docs/V2_BETA_BRIEF.md`).

## Qué puede aportar el dueño

- Dos o tres apps cuyo aspecto le guste (nombres o capturas), para afinar el rumbo.
- Si el verde y el azul actuales se quedan como colores de marca.
- Qué pantallas de fútbol considera más flojas hoy.
- Si acepta dos familias tipográficas (texto y cifras) o prefiere una sola.
