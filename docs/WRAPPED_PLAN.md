# Resumen anual de deportes («Wrapped» de Analistas): investigación y plan

Escrito el 7-dic-2026 a pedido del dueño. Es el documento de arranque para la conversación que lo construya.
Nada de esto está construido ni aprobado todavía: las decisiones abiertas están en «Decisiones que faltan del dueño».

## La idea del dueño

Un resumen del año tipo Spotify Wrapped para conseguir usuarios. La app casi no registra lo que hace cada usuario,
así que el resumen no sale de su actividad: **el usuario dice a qué equipos y jugadores les va** (de cualquier liga y
deporte) y con eso se arma un resumen personalizado con datos reales de 2026. Formato: tarjetas verticales que se
deslizan como reels o TikTok (no historias de Instagram). Muy visual, con animaciones, muy fácil de compartir, con
música libre de derechos si se puede, y con preguntas tipo «¿cuál crees que…?» que dicen correcto o incorrecto y
luego muestran el dato. Los equipos de la bienvenida de la app llegan ya elegidos, y se pueden agregar o quitar.
Reutilizar todo lo posible (datos, diseño, código) para gastar pocas consultas del proveedor.

## Qué hace bien Spotify (investigado el 7-dic-2026)

Wrapped 2026 salió el 2 de diciembre. Lo que funciona, edición tras edición:

1. **Identidad antes que datos.** Lo que más se comparte no es una cifra sino una etiqueta que dice quién eres:
   «Listening Age», «Sound Status» (seis estados con ilustración propia: «soltero», «triángulo amoroso»),
   «Listening Place». La gente comparte lo que la define y la hace ver bien o reír.
2. **Pertenecer y distinguirse a la vez.** Los investigadores lo explican así: compartir sirve para ver en qué
   coincides con tus amigos y en qué eres distinto. Por eso cada tarjeta debe poder compararse con la de otro.
3. **Adivinar antes de ver.** En 2025, «Top Song Quiz» (adivinas tu canción del año entre varias). En 2026, adivinas
   cómo cambió tu «Listening Age». La pausa de adivinar hace que el dato importe más.
4. **Una tarjeta para compartir por cada dato**, no solo al final. En 2026: «Top Artist Trading Cards», tarjetas
   coleccionables de cada artista con sus cifras.
5. **Con amigos.** «Wrapped Party» ya no es en vivo: los amigos tienen 24 horas para entrar; trae un quiz del grupo
   y premios («superlativos»). «Audio Twin» te empareja con alguien de otro país con tu mismo gusto.
6. **Una sola fecha, sin anunciarlo antes**, para que todos compartan la misma semana.
7. **Requisito mínimo**: sin datos suficientes, no hay resumen (nunca se muestran tarjetas vacías).

En deportes: Sofascore hace «Sofascore Season» con etiquetas de tipo de aficionado («Comentarista»,
«Incendiario») sacadas de la actividad en su app; equipos de la NFL (Commanders, Seahawks) hacen el suyo dentro de
su app. **Nadie lo hace a partir de los equipos que eliges y con datos de los partidos**, que es justo lo que
proponemos; además no pide haber usado la app todo el año, así que sirve para usuarios nuevos.

Fuentes: [TechCrunch 2026](https://techcrunch.com/2026/12/02/spotify-wrapped-2026-introduces-audio-twins-artist-trading-cards-and-a-time-machine/),
[9to5Mac 2026](https://9to5mac.com/2026/12/02/spotify-wrapped-2026/),
[Android Authority 2026](https://www.androidauthority.com/spotify-wrapped-2026-release-features-availability-3742062/),
[Spotify, Wrapped 2025](https://newsroom.spotify.com/2025-12-03/2025-wrapped-user-experience/),
[TechCrunch 2025](https://techcrunch.com/2025/12/03/spotifys-2025-wrapped-becomes-a-multiplayer-experience),
[Fortune / Clemson](https://fortune.com/2025/12/03/why-spotify-wrapped-marketing-genius-individuality-uniqueness-belonging-psychology/),
[Binghamton](https://www.binghamton.edu/news/story/5948/why-spotify-wrapped-goes-viral-every-year),
[Sofascore Season 2025](https://www.sofascore.com/en-us/news/sofascore-season-2025-is-here).

## Propuesta principal: hacerlo como página web que también se abre desde la app

**Motivo decisivo:** la app de la tienda es la 1.5.0; la versión 2 solo existe como Beta en TestFlight. Si el
resumen viviera solo dentro de la versión 2, en diciembre no lo vería casi nadie.

- **Una sola pieza web** (por ejemplo `analistasapp.com/2026`), vertical y hecha para el celular; en computadora se
  ve centrada como un teléfono.
- **Sirve para conseguir usuarios:** quien ve la tarjeta de un amigo en redes abre el enlace y hace el suyo en un
  minuto, sin instalar nada. Al final y en cada tarjeta compartida: «Sigue a tus equipos en 2027: baja Analistas».
- **Desde la app** (la 1.5.0 por actualización por aire, y la Beta): un botón en Perfil y un aviso abren esa misma
  página con el navegador interno (`expo-web-browser`, ya instalado) y **con los equipos y jugadores que el usuario
  ya sigue puestos en el enlace**, para que llegue con su selección hecha. No necesita compilación nueva.
- **Sin Apple ni Google de por medio:** se corrige y mejora al momento, y funciona en Android aunque la Beta de
  Android no exista.
- **El prototipo es el producto:** es HTML, CSS y JavaScript, lo mismo con lo que se hacen los prototipos. Las
  animaciones se hacen con el navegador (CSS, SVG y lienzo); no hace falta instalar herramientas ni complementos.

Lo que se pierde frente a hacerlo nativo: compartir un **video** con música es difícil desde una página en iPhone.
La primera versión comparte **imágenes** verticales (9:16) de cada tarjeta, que es también lo que más se comparte
de Spotify. El video queda como mejora posterior.

## Datos: se calculan una vez, no por usuario

- Un programa arma **un archivo pequeño por equipo y por jugador** con su 2026 ya calculado («paquetes»). La página
  solo junta los paquetes de lo que el usuario eligió. **Un millón de visitas no gasta ni una consulta** del
  proveedor ni lecturas de la base de datos.
- De dónde sale cada deporte (lo que el servidor ya guarda):

| Deporte | Fuente ya guardada | Consultas nuevas al proveedor |
| --- | --- | --- |
| NBA | `bk_season_index`, `bk_team_seasons`, `bk_player_seasons`, `bk_standings`, `bk_leaders` | Ninguna o muy pocas |
| NFL | `nfl_season_index`, `nfl_team_seasons`, `nfl_team_stats`, `nfl_player_seasons`, `nfl_standings` | Ninguna o muy pocas |
| Béisbol (MLB, LMB, LMP) | `bb_season_index`, `bb_standings` (solo equipos: no hay estadísticas de jugador) | Ninguna |
| Fórmula 1 | `f1_season/2026` completo (resultados, puntos por GP, victorias, podios, poles) | Ninguna |
| Fútbol | `fb_team_fixtures/{id}_{temporada}` y `fb_players/{id}` se llenan a pedido | Sí: una vez por equipo y por jugador del catálogo |

- **Fútbol es lo único que cuesta.** El año 2026 toca dos temporadas (en México, Clausura y Apertura 2026; en
  Europa, el cierre de la 2025-26 y el arranque de la 2026-27) y el Mundial 2026. Cálculo: unas 2 o 3 consultas por
  equipo. Con un catálogo de 250 a 300 equipos (ligas principales y selecciones del Mundial) son menos de 1,000
  consultas, una sola vez, de madrugada y con tope, lejos de las 7,500 diarias. Los jugadores (un catálogo corto,
  ver decisiones) suman 100 a 200 más. Los goles con minuto (para «goles al 90+») ya vienen en los partidos
  guardados o se piden solo para los equipos más elegidos.
- **Año calendario 2026** (1-ene a la fecha de corte). Cada tarjeta dice de qué periodo habla cuando el deporte no
  coincide con el año (NBA y NFL cruzan dos temporadas).
- Si un equipo o jugador no tiene datos suficientes, su tarjeta no sale. Nunca ceros ni datos inventados.
- Nunca se nombra al proveedor en pantalla.

## Estructura: de la selección a la tarjeta final

**Paso 0, la selección (30 segundos).** «¿A quién le vas?» por deporte, con buscador y sugeridos por país (se
reutilizan `POPULAR_TEAMS`, `countryPresets` y los catálogos de Siguiendo). Si viene de la app, llega llena con lo
que sigue y puede agregar o quitar. Mínimo un equipo. Pide solo un nombre o apodo para firmar las tarjetas; no pide
cuenta.

**Las tarjetas (12 a 16, deslizando hacia arriba, cada una con su animación al entrar y su botón Compartir):**

1. **Portada.** «Tu 2026», con los escudos de sus equipos entrando en cascada.
2. **Pregunta 1.** «¿Cuál de tus equipos ganó más este año?» Elige, se le dice si acertó y aparece la clasificación
   de sus equipos por porcentaje de victorias.
3. **Tu año en números.** Partidos, victorias y goles o puntos de todos sus equipos sumados. «Si los viste todos,
   fueron 412 horas frente a la pantalla: 17 días de tu vida.»
4. **Una tarjeta coleccionable por equipo** (máximo las 5 o 6 principales, las demás en un mosaico): balance del
   año, mejor victoria, peor derrota, mejor racha, goleador o líder, lugar final y título si lo hubo. Con los
   colores del equipo (`teamKitColors`, `bkTeamColors`, `nflTeamColors`).
5. **Tu mejor día del año.** El día en que más de sus equipos ganaron («14 de marzo: ganaron Chivas, Lakers y
   49ers»). Y **tu peor día.**
6. **Índice de sufrimiento.** Partidos decididos por un gol o una posesión, remontadas, goles recibidos al 90+,
   eliminaciones. Un medidor que sube de 0 a 100. Es la tarjeta con más potencial de compartirse.
7. **Pregunta 2.** «¿Quién fue el goleador de tu equipo?» o «¿En qué mes ganaron más?»
8. **Tu año mes por mes.** Una gráfica que se dibuja sola con el mejor y el peor mes.
9. **Tus jugadores.** Tarjeta coleccionable por jugador: goles, asistencias, puntos por partido, yardas, victorias,
   podios, según el deporte, y su lugar en la liga.
10. **Tu bestia negra y tu cliente.** El rival que más daño hizo a sus equipos y al que más le ganaron.
11. **Pregunta 3.** «¿Cuántos de tus equipos llegaron a la fase final?» o una del Mundial si eligió selección.
12. **Qué tipo de aficionado eres.** El equivalente a «Sound Status»: 8 a 10 personajes con ilustración propia,
    decididos por sus datos. Ideas: «El Sufridor», «El Campeón», «El Fiel» (su equipo perdió casi todo y ahí
    sigue), «El Montado» (todos sus equipos son los que ganan), «El Todólogo» (cuatro deportes o más), «El de la
    Mala Suerte», «El Internacional», «El Clásico».
13. **Tu año contra el de los demás.** «A tus equipos les fue mejor que al 83 % de los equipos de sus ligas.» Sale
    de comparar contra todas las tablas, no de datos de usuarios.
14. **Tarjeta final para compartir.** Escudos, personaje, cuatro cifras clave, nombre del usuario y «Haz el tuyo:
    analistasapp.com/2026».

**Compartir.** Cada tarjeta genera una imagen vertical con la marca y el enlace. En el celular abre la hoja de
compartir del teléfono (Instagram, WhatsApp, TikTok, X); en computadora la descarga. La imagen se dibuja en la
propia página, sin servidor.

**Reto a un amigo (segunda etapa).** Un enlace «compara tu año con el mío» que pone las dos selecciones frente a
frente, sin cuentas: los equipos viajan en el enlace. Es la versión sencilla de «Wrapped Party».

**Música.** Dos o tres pistas instrumentales con licencia que permita uso comercial sin atribución (por ejemplo la
biblioteca de Pixabay o la de YouTube Audio Library; se guarda el comprobante de la licencia de cada pista).
Empieza al primer toque, porque los navegadores no dejan sonar antes, con botón de silencio a la vista. Las
imágenes compartidas no llevan audio; en redes cada quien pone su música.

## Diseño

- Vertical, a pantalla completa, texto enorme, un solo dato por tarjeta, colores del equipo como fondo, y la
  tipografía (Geist) y el verde de la app para que se reconozca la marca.
- Movimiento en cada entrada: cifras que cuentan hacia arriba, escudos que caen, gráficas que se trazan, tarjetas
  que giran al revelarse, vibración al acertar en el celular.
- Se trabaja como siempre: primero el prototipo navegable con datos reales de cuatro o cinco equipos, el dueño lo
  revisa en su teléfono, y luego se completa.
- Cuidados legales (regla «Legalidad primero»): escudos y fotos se usan como ya los usa la app; las ilustraciones
  de los personajes son propias; no se usa el nombre «Wrapped» como nombre del producto (es marca de Spotify).

## Qué se reutiliza

- Catálogos, populares por país y buscador: `src/screens/siguiendo/popular.ts`, `sportCatalog.tsx`,
  `useSigCatalog.ts`, `src/services/onboardingGrid.ts`, `src/config/countryPresets.ts`, `fb_search`.
- Lo que el usuario ya sigue: `FavoritesContext.tsx` (fútbol) y `followedSportKeys` («deporte:tipo:id»).
- Colores: `src/config/teamKitColors.ts`, `bkTeamColors.ts`, `nflTeamColors.ts`; F1 en `f1_season.teams.c`.
- Lógica de resultados y estados: `shared/` y los modelos de cada deporte.
- Página de descarga que manda a cada tienda: `get.analistasapp.com` (`workers/analistas-download`).
- Entrada en la app: `src/screens/perfil/PerfilScreen.tsx` (junto a la racha) con `expo-web-browser`.
- Estilos y piezas del prototipo común como referencia visual (sin tocar `docs/prototipos/`).

## Etapas

| Etapa | Qué | Tamaño |
| --- | --- | --- |
| 1 | Prototipo navegable con 4 o 5 equipos y 2 jugadores reales: selección, 8 tarjetas clave, una pregunta, compartir imagen | 2 a 3 sesiones |
| 2 | Programa que arma los paquetes de todos los deportes; descarga de fútbol de madrugada con tope | 2 a 3 sesiones |
| 3 | Todas las tarjetas, personajes, música, pulido de animación, pruebas en iPhone y Android | 3 a 4 sesiones |
| 4 | Publicación (necesita permiso del dueño), botón en la app por actualización por aire, medición de visitas y de compartidos | 1 a 2 sesiones |
| 5 | Después: reto a un amigo, video para compartir | Aparte |

Para que salga en diciembre, la etapa 1 debe empezar ya. Fecha sugerida de salida: entre el 17 y el 20 de
diciembre, cuando ya terminaron las finales del Apertura; con fecha de corte de datos el día anterior.

## Decisiones del dueño (8-dic-2026): no se vuelven a discutir

1. **Dónde vive:** dentro de la app, en la versión 2. No habrá página web pública. Quien tenga la versión 1 actualiza;
   quien lo quiera, baja la app. (Esto cambia la «Propuesta principal» de arriba: ya no es una página que también se
   abre desde la app, sino algo que solo existe dentro de la app.)
2. **Nombre:** «Sports Recap 2026».
3. **Enlace para compartir:** `get.analistasapp.com` (manda a la tienda de apps según el teléfono). El dominio está en
   GoDaddy; no se usa el sitio web.
4. **Descarga de fútbol:** aprobada, y puede ser más grande que la propuesta, repartida en 3 o 4 días. No corre prisa:
   la Liga MX termina el domingo siguiente. Cada tanda se le propone antes con su número de consultas.
5. **Jugadores:** catálogo cerrado de 50 a 100 figuras, sin bajar miles: los más famosos de México, nominados al Balón
   de Oro, históricos (Cristiano, Messi, Neymar), goleadores de las mejores ligas y los mejores porteros.
6. **Tono:** se vale el humor picante, «mientras sea sano».
7. **Música:** la pone Claude con licencia; si el dueño encuentra una mejor, avisa. En el prototipo es una pista propia,
   generada con el sintetizador del navegador (no usa grabaciones de nadie, no necesita licencia).
8. **Fecha de salida:** entre el 17 y el 20 de diciembre, con corte de datos el día anterior.

### Lo que sigue abierto

- Si se anuncia antes en redes o se suelta de golpe.
- La versión 2 de la app hoy solo existe como beta (TestFlight, sin beta de Android): para que el público lo vea
  tiene que estar en las tiendas antes de la fecha de salida.
- Cómo se mete en la app: recomendado, la misma pieza del prototipo (una página HTML) mostrada dentro de la app, para
  no rehacer las animaciones en pantallas nativas.
- La suscripción de datos de fútbol vence el 23-dic-2026: la descarga debe ocurrir antes o renovarse.
- Los escudos y fotos del prototipo son los mismos que usa la app. Falta decidir si las imágenes para compartir
  (que salen de la app hacia redes) los llevan o usan dibujos propios, por la regla de legalidad primero.

## Etapa 1: hecha (8-dic-2026)

Prototipo navegable en `recap/` (ver `recap/README.md`). Un solo archivo HTML, sin servidor.

- **Datos reales, cero consultas al proveedor.** Todo salió de lo que el servidor ya guarda (lectura pública) y, para
  enero a junio de NBA y NFL, de los archivos guardados del prototipo común (solo lectura).
- **Muestra:** 11 equipos (América, México, Lakers, Warriors, Celtics, Cowboys, Chiefs, 49ers, Steelers, Dodgers,
  Yankees) y 4 figuras (Checo Pérez, Luka Dončić, Messi, Kimi Antonelli).
- **Tarjetas:** selección, portada, pregunta 1, año en números, un cromo por equipo, mejor y peor día, mes por mes,
  índice de sufrimiento, pregunta 2, un cromo por figura, bestia negra y cliente, tipo de aficionado y tarjeta final.
  Cada una tiene su imagen vertical para compartir (1080 × 1920, dibujada en el teléfono).
- **Faltó en esta etapa:** la tarjeta de «top X %» (necesita datos de toda la liga), los goleadores de México (su
  detalle de partidos no está guardado: 1 consulta de fútbol lo resuelve) y los equipos sin año completo guardado
  (Chivas, Real Madrid, Barcelona).
- **Fútbol, ojo:** las estadísticas «de temporada» de un jugador mezclan torneos que no son del año calendario. En la
  etapa 2 los goles de cada jugador se sacan de los eventos de los partidos, que ya vienen con el jugador.

## Reglas que siguen valiendo

- Español, un paso a la vez; el dueño no es desarrollador y corre los comandos en su Mac (`~/analistas-v2`).
- No tocar `docs/prototipos/`. No desplegar ni publicar nada sin permiso. No pedir llaves ni contraseñas en el chat.
- La cuenta de fútbol se comparte con producción: 7,500 consultas al día.
- Nunca nombrar al proveedor de datos ni casas de apuestas en pantalla. Nunca ceros ni datos inventados.
