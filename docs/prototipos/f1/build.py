"""Une los estilos compartidos con NBA (../multideporte), f1.css, nfl.css, bb.css, fb.css, ap.css, v2.css, app.js, nfl.js, bb.js, fb.js, ap.js (pantallas comunes), el módulo de NBA, bkh.js, nfh.js, f1h.js y bbh.js (temporadas anteriores de la NBA, la NFL, Fórmula 1 y béisbol) y v2.js (rediseño v2) en proto/index.html."""
import os
S = os.path.dirname(os.path.abspath(__file__)); B = S + '/../multideporte/'
t = open(B + 'template.html').read()
head = t[:t.index('<script>')]
head = head.replace('</style>', open(B + 'extra.css').read() + open(S + '/f1.css').read() + open(S + '/nfl.css').read() + open(S + '/bb.css').read() + open(S + '/fb.css').read() + open(S + '/fbp.css').read() + open(S + '/fbh.css').read() + open(S + '/ap.css').read() + open(S + '/v2.css').read() + open(S + '/la.css').read() + '</style>', 1)
for a, b in [("--logo-fx:none;", "--logo-fx:none; --hbox:rgba(0,0,0,.05); --hborder:rgba(0,0,0,.2); --ct-a:#c8935a; --ct-b:#d09d66; --ct-line:rgba(255,255,255,.95); --ct-edge:rgba(0,0,0,.1);"),
             ("--court:#12141f;", "--court:#12141f; --hbox:rgba(255,255,255,.1); --hborder:rgba(255,255,255,.4); --ct-a:#1a1a1a; --ct-b:#242424; --ct-line:rgba(255,255,255,.82); --ct-edge:rgba(255,255,255,.07);")]:
    assert a in head; head = head.replace(a, b)
head = head.replace('<title>Analistas multideporte</title>', '<title>Analistas · Fórmula 1</title>')
i0 = head.index('<header class="intro">'); i1 = head.index('</header>') + len('</header>')
head = head[:i0] + '''<header class="intro">
    <h1>Analistas · Multideporte</h1>
    <p class="lede">Cascarón común de todos los deportes: Favoritos, Siguiendo, básquetbol, Motor, NFL, béisbol y, lo nuevo, <b>fútbol rediseñado</b>: el inicio por día y el partido (previa, en juego y terminado) con datos reales. Abre en Fútbol; el título de arriba cambia de deporte. Para ver fútbol en vivo con su índice de presión, elige el momento «Mié 2 dic · 13:12 · fútbol en vivo» y abre Real Sociedad–Real Madrid. <b>Béisbol</b> en plena temporada: momento «Sáb 15 ago»; para ver un juego de béisbol <b>en vivo</b>, «Mié 2 dic, 21:10». <b>NFL en vivo</b> con su índice de presión: momento «Jue 3 dic · NFL en vivo» y abre Chiefs en Rams.</p>
    <div class="seg-label">Momento</div>
    <div class="seg" id="moment" role="group" aria-label="Momento" style="flex-wrap:wrap">
      <button data-moment="hoy" aria-pressed="true">Hoy · mié 2 dic</button>
      <button data-moment="fbv" aria-pressed="false">Mié 2 dic · 13:12 · fútbol en vivo</button>
      <button data-moment="fbg" aria-pressed="false">Mié 2 dic · 13:24 · a segundos de un gol</button>
      <button data-moment="fbf" aria-pressed="false">Mié 2 dic · 13:53 · al terminar</button>
      <button data-moment="sab" aria-pressed="false">Sáb 28 nov · entre sesiones</button>
      <button data-moment="dom" aria-pressed="false">Dom 29 nov · tras la carrera</button>
      <button data-moment="fin" aria-pressed="false">Lun 14 dic · temporada terminada</button>
      <button data-moment="bb" aria-pressed="false">Sáb 15 ago · béisbol en temporada</button>
      <button data-moment="bbv" aria-pressed="false">Mié 2 dic, 21:10 · béisbol en vivo (LMP)</button>
      <button data-moment="nflv" aria-pressed="false">Jue 3 dic · NFL en vivo</button>
      <button data-moment="nfla" aria-pressed="false">Jue 3 dic · NFL, a segundos de una anotación</button>
      <button data-moment="nflf" aria-pressed="false">Jue 3 dic · NFL, al terminar</button>
    </div>
    <div class="seg-label" style="margin-top:14px">Béisbol en vivo: adelantar el reloj · <span id="bbclk"></span></div>
    <div class="seg" role="group" aria-label="Adelantar el reloj del béisbol en vivo" style="flex-wrap:wrap">
      <button data-bb="clk:300">+5 min</button>
      <button data-bb="clk:1200">+20 min</button>
      <button data-bb="clk:3600">+1 hora</button>
      <button data-bb="clk:-1200">−20 min</button>
    </div>
    <div class="seg-label" style="margin-top:14px">Zona horaria del teléfono</div>
    <div class="seg" id="tz" role="group" aria-label="Zona horaria" style="flex-wrap:wrap">
      <button data-tz="America/Mexico_City" aria-pressed="true">Ciudad de México</button>
      <button data-tz="America/Tijuana" aria-pressed="false">Tijuana</button>
      <button data-tz="America/Sao_Paulo" aria-pressed="false">São Paulo</button>
    </div>
    <div class="seg-label" style="margin-top:14px">Qué sigo de Fórmula 1 (para probar Favoritos)</div>
    <div class="seg" id="f1f" role="group" aria-label="Qué sigo de Fórmula 1" style="flex-wrap:wrap">
      <button data-f1f="drv" aria-pressed="true">La Fórmula 1, Pérez, Colapinto y Ferrari</button>
      <button data-f1f="all" aria-pressed="false">Solo la liga</button>
      <button data-f1f="one" aria-pressed="false">Solo a Pérez</button>
      <button data-f1f="gp" aria-pressed="false">Solo el GP de la semana</button>
      <button data-f1f="none" aria-pressed="false">Nada</button>
    </div>
  </header>''' + head[i1:]
n0 = head.index('<section class="notes">'); n1 = head.index('</section>') + len('</section>')
notes = '''<section class="notes">
    <h2>Lo nuevo: la Liga Mexicana del Pacífico como liga completa (béisbol listo para lanzar)</h2>
    <ul>
      <li><b>Cómo verla:</b> abre Béisbol. Hoy (mié 2 dic) el inicio trae los cinco juegos de la LMP, que es la liga en temporada; abajo, en «Fuera de temporada», la MLB y la LMB con su campeón y cuándo vuelven.</li>
      <li><b>Tabla con vueltas y puntos:</b> toca «Tabla ›». «Puntos» es la que decide: los puntos de la 1.ª vuelta, los que cada equipo tendría hoy en la 2.ª y la suma; pasan a playoffs los ocho primeros. «1.ª vuelta» y «2.ª vuelta» son la tabla de cada mitad con los puntos que da cada lugar (10 al primero, 3.5 al décimo). La primera vuelta coincide con la oficial, incluidos los desempates.</li>
      <li><b>Playoffs:</b> la pestaña «Playoffs» enseña los cruces si la temporada terminara hoy (1.º contra 8.º, 2.º contra 7.º…), al mejor de 7. Cuando empiecen en enero, ahí va el cuadro.</li>
      <li><b>Equipos:</b> los diez tienen perfil completo (resumen, juegos, números y tabla), con su lugar y sus puntos arriba. <b>Charros de Jalisco</b> juega en la LMP y en la LMB: es un solo club para seguir, y su perfil cambia de liga con un toque.</li>
      <li><b>En vivo como juego de verdad:</b> elige arriba «Mié 2 dic, 21:10 · béisbol en vivo (LMP)». Los juegos de esa noche ya no son una muestra aparte: llevan campana, Modo Estadio, la etiqueta «Pantalla de bloqueo», Tabla e Historial, y aparecen en Favoritos si sigues a uno de los equipos (de ejemplo, se sigue a Tomateros).</li>
      <li><b>Búsqueda, Siguiendo y bienvenida:</b> los equipos y la liga aparecen en la búsqueda de Béisbol y en Siguiendo. En la bienvenida, la tarjeta de Béisbol dice «MLB, LMB y LMP» y cada equipo lleva su liga bajo el nombre (hay dos Algodoneros: el de Guasave y el de Unión Laguna).</li>
      <li><b>Live Activity:</b> la de béisbol ahora es un juego real de la LMP (Yaquis en Tomateros). Probada con los nombres más largos de la liga: caben, y si uno pasa de 10 letras (Algodoneros) los dos van con siglas.</li>
      <li><b>Fórmula 1, temporada cerrada:</b> ya está el resultado real de Abu Dabi. En el momento «Lun 14 dic · temporada terminada» la tabla final es la verdadera (Antonelli campeón con 442 puntos). El <b>Flujo de la carrera</b> de Abu Dabi está armado solo con lo que el proveedor entregó en vivo, que es como se verá en la app desde 2027.</li>
      <li><b>La misma cara del jugador en todos lados:</b> el trato de las fotos de Alineaciones (círculo sin aro sobre un fondo suave; sin foto, silueta) llegó a los perfiles y listas de fútbol (figura del partido, «quién hizo más», plantilla, líderes, Siguiendo) y a NFL y Fórmula 1; en NBA, donde el proveedor no da fotos, van las iniciales sobre el mismo círculo. Las canchas de NFL y NBA van a todo el ancho, con jugadores y letreros más grandes; la parrilla de F1 lleva la foto de cada piloto, y las listas de jugadores crecieron en todos los deportes. En béisbol (sin jugadores) las listas de equipos y la búsqueda van al mismo tamaño, igual que las filas de Siguiendo.</li>
      <li><b>Alineaciones de fútbol, rediseñadas:</b> por equipo, escudo, nombre, formación y calificación promedio; en la cancha cada jugador con su foto, número, apellido y calificación, y sobre la foto balón por gol, tachón por asistencia, tarjeta, flecha con el minuto en que salió y estrella para la figura. Debajo la leyenda, los entrenadores, la banca (quién entró, cuándo y por quién) y «Sin actividad». Antes del partido, «Alineación probable» marcada como tal. Botón «Compartir alineación» (guardar en Fotos o compartir; la imagen va sin publicidad). Las fotos van en círculo sin aro sobre un fondo suave; sin foto, una silueta.</li>
      <li><b>Temporadas anteriores de la LMP:</b> de 2019-20 a 2025-26, en la pastilla de la temporada del perfil de la liga. Cada una abre su tabla de puntos, sus dos vueltas, sus playoffs, sus números y sus equipos. Las tablas coinciden con las oficiales. De 2013-14 a 2018-19 no se ofrecen: al proveedor le faltan juegos.</li>
      <li><b>Lo que falta:</b> el cuadro real de playoffs de esta temporada, que se arma cuando el proveedor publique los juegos de enero.</li>
    </ul>
    <h2>Live Activities de cada deporte (pantalla de bloqueo y Dynamic Island)</h2>
    <ul>
      <li><b>Cómo verlas:</b> arriba, en «Live Activities · pantalla de bloqueo e isla», elige un deporte. Sobre el teléfono aparece la pantalla de bloqueo con su tarjeta y la isla; ahí mismo se cambia de deporte, de momento (Antes, En vivo, Jugada, Descanso, Final) y de forma de la isla (compacta, expandida, mínima). Tocar la isla la expande y la contrae. La ✕ regresa a la app.</li>
      <li><b>Una sola anatomía:</b> liga y estado arriba (minuto, cuarto y reloj, entrada o vuelta), los dos escudos con el marcador grande, lo último que pasó y una franja con el dato del deporte. El color sale de los dos equipos. Al anotar, el número de quien anota se enciende con su color unos segundos, sin globos.</li>
      <li><b>Fútbol:</b> goleadores y expulsados por lado; franja con posesión, tiros a puerta, córners y amarillas. La tarjeta roja se marca en el escudo.</li>
      <li><b>NBA:</b> el máximo anotador de cada equipo, la racha o el cambio de ventaja, y triples, rebotes y pérdidas.</li>
      <li><b>NFL:</b> los números de cada mariscal, la última anotación, y yardas, primeros y diez y pérdidas de balón.</li>
      <li><b>Béisbol:</b> la pizarra por entradas con carreras, hits y errores; la entrada en curso va en verde.</li>
      <li><b>Motor:</b> la vuelta con su avance, el podio con el color de cada equipo, el renglón del piloto que sigues (posición, lugares ganados y diferencia) y lo último de la carrera. En la isla compacta: tu piloto a la izquierda y la vuelta a la derecha.</li>
      <li><b>Dentro del partido:</b> arriba del marcador hay una etiqueta «Pantalla de bloqueo». Sale encendida (verde, con ✓) si sigues a alguno de los dos equipos o a un piloto; tocarla la enciende o apaga solo para ese partido. Está en fútbol, NBA, NFL, béisbol y Gran Premio, antes y durante el partido.</li>
      <li><b>Medidas reales:</b> todas las tarjetas y la isla expandida caben en el límite de iOS (160 puntos de alto) y la isla nunca dibuja sobre la cámara.</li>
    </ul>
    <h2>El cuadro de eliminatorias dentro del partido (pestaña Tabla)</h2>
    <ul>
      <li><b>Qué es:</b> en un partido de eliminatoria, la pestaña Tabla muestra el mismo cuadro de la pestaña «Liguilla» del perfil de la liga: columnas por ronda, el global, ida y vuelta, y se toca un equipo o un partido. La llave del partido abierto va con borde verde y arriba de su columna; el cuadro se desliza solo hasta su ronda.</li>
      <li><b>Fútbol:</b> abre Toluca – Cruz Azul (semifinal de la Liguilla, hoy). Si la liga también tiene tabla, arriba hay un selector «Liguilla / Clasificación» (en copas con grupos, «Cuadro / Grupos»). También sale en las copas (Copa del Rey, Copa de Alemania, Coppa Italia, FA Cup, Copa de Francia), en la Libertadores y en los playoffs de la MLS y de Argentina. La Champions está en fase de liga: su cuadro saldrá igual cuando lleguen los octavos.</li>
      <li><b>NBA Cup:</b> en Básquetbol, pasa al viernes 4 y abre un cuarto de final (76ers en Hawks). El selector queda «Cuadro / Oeste / Este / Divisiones».</li>
      <li><b>Playoffs de la NBA:</b> el número son los juegos ganados de la serie y debajo va quién ganó cada juego. En el prototipo se ve en los juegos de playoffs que se abren desde Historial: en Básquetbol ve al lunes 30 de noviembre, abre Lakers en Rockets (o Celtics en Mavericks), pestaña Historial, toca un juego de playoffs y entra a su pestaña Tabla.</li>
      <li><b>NFL:</b> la regla ya está (Comodines, Divisional, Campeonatos de conferencia y Super Bowl, a partido único), pero esta temporada todavía no tiene partidos de postemporada: se verá cuando lleguen en enero.</li>
    </ul>
    <h2>«Su camino en la tabla» en la previa (fútbol, NFL y NBA)</h2>
    <ul>
      <li><b>Qué es:</b> la gráfica del perfil de equipo, ahora en la previa y con los dos equipos del partido: una línea del color de cada uno. Toca una jornada o una semana y se lee el lugar de los dos.</li>
      <li><b>Fútbol:</b> entra a Fútbol y abre un partido por jugar de LaLiga o de la Premier League (por ejemplo, Athletic – Real Madrid, el domingo 6). Solo sale en ligas con jornadas: en copas y en Liguilla no aparece. En el prototipo solo esas dos ligas tienen la temporada completa cargada; en la app saldría en todas las ligas con jornadas.</li>
      <li><b>NFL:</b> cualquier partido de la Semana 13. Va semana por semana con el lugar de cada uno en su conferencia (del 1.º al 16.º); la línea del 7.º es el corte de la postemporada.</li>
      <li><b>NBA:</b> cualquier partido de hoy. Va por semana con el lugar en su conferencia; las líneas del 6.º y del 10.º son los cortes de playoffs directo y de Play-In.</li>
      <li>El último punto siempre es el mismo lugar que muestran «Cómo llegan» y la pestaña Tabla.</li>
    </ul>
    <h2>Béisbol · paso 5: en vivo (juegos reales de la LMP)</h2>
    <ul>
      <li><b>Cómo verlo:</b> arriba, elige el momento <b>«Mié 2 dic, 21:10 · béisbol en vivo (LMP)»</b>. Abre en Béisbol con cinco juegos reales de la Liga Mexicana del Pacífico, leídos del proveedor esa noche. Con <b>«+5 min», «+20 min» y «+1 hora»</b> adelantas el reloj para ver cómo avanza cada juego hasta el final; si lo dejas abierto, también avanza solo.</li>
      <li><b>Por qué la LMP:</b> es la liga en temporada; la MLB y la LMB vuelven en 2027 y usan la misma consulta y el mismo formato.</li>
      <li><b>En la tarjeta y arriba del juego:</b> marcador, «Alta 4.ª» o «Baja 4.ª», quién batea, y los hits y carreras de la entrada en curso. Cuando cae una carrera, el marcador destella.</li>
      <li><b>Ofensiva por entrada (la onda):</b> en cada media entrada, lo que produjo el equipo al bat: hits, errores del rival y carreras. Visitante arriba, local abajo. Toca la gráfica para ver el detalle y cuánto duró cada media entrada. Es lo que en los otros deportes se llama índice de presión; el nombre está por decidir.</li>
      <li><b>Probabilidad de ganar, ahora:</b> el mismo «Flujo del juego» de los partidos terminados, pero al momento.</li>
      <li><b>Minuto a minuto:</b> cada hit, error, carrera y cambio de entrada, con su hora. Se arma solo, comparando cada lectura del proveedor con la anterior.</li>
      <li><b>Entradas extra:</b> Charros en Cañeros se fue a la décima. Adelanta el reloj a las 23:40 (dos veces «+1 hora», una «+20 min» y dos «+5 min») para verlo empatado 6–6 en «Entradas extra»; terminó 7–9 a las 23:54. El proveedor lo marcó como terminado desde el empate: la app no puede fiarse de ese aviso y aquí ya no lo hace.</li>
      <li><b>Lo que no hay:</b> outs, corredores en base, cuenta, ni quién lanza y quién batea. El proveedor no los entrega; en pantalla se dice que todavía no se muestran, sin nombrar al proveedor. El marcador se mueve cada pocos minutos, no jugada por jugada.</li>
    </ul>
    <h2>Béisbol · paso 4: igual que los demás deportes</h2>
    <ul>
      <li>Usa el momento <b>«Sáb 15 ago · béisbol en temporada»</b> para verlo con juegos.</li>
      <li><b>Favoritos:</b> los juegos de tus equipos de béisbol (de ejemplo, Dodgers y Diablos Rojos) y los que sigues con la campana, con su liga, cómo va la serie y el chip de Modo Estadio. Abajo, la fila de Béisbol.</li>
      <li><b>Siguiendo:</b> chip de Béisbol con equipos de MLB y de LMB, las dos ligas (con pin, sin campana) y «Solo un evento» para los juegos sueltos. Sin jugadores.</li>
      <li><b>Notificaciones:</b> la campana de Béisbol abre sus ajustes: recordatorio, inicio, cada carrera (apagado de inicio), cambio de ventaja, cierre apretado, entradas extra y final, más el Modo Estadio de tus próximos juegos.</li>
      <li><b>Búsqueda:</b> la lupa de Béisbol busca solo en béisbol, por nombre, apodo, ciudad o siglas («tijuana», «nyy», «diablos»). Lo que sigues sale primero y desde ahí mismo se sigue o se abre el perfil.</li>
      <li><b>Corregido:</b> al votar en Predicciones el carrusel ya no regresa a la primera pregunta (en todos los deportes); las pestañas de equipo y liga quedan parejas; y el selector de semanas de NFL ya no encima «Salón de la Fama» y «Pretemporada».</li>
    </ul>
    <h2>Béisbol · paso 3: previa y perfil de equipo</h2>
    <ul>
      <li><b>Momento nuevo:</b> arriba, elige <b>«Sáb 15 ago · béisbol en temporada»</b> y entra a Béisbol (título → Béisbol). Todo se calcula a esa fecha: tabla, series en curso, rachas y cruces de postemporada. Con «Hoy · mié 2 dic» ves la vista de fuera de temporada.</li>
      <li><b>Previa:</b> abre cualquier juego por jugar. Predicciones (¿quién gana?, ¿más de N carreras?, ¿habrá carrera en la primera entrada?), hacia dónde se inclina, cómo va la serie, cómo llegan, ataque contra pitcheo con su lugar en la liga, en qué entradas hace daño cada uno y últimos enfrentamientos. La campana sigue solo ese juego y 🏟️ abre el Modo Estadio.</li>
      <li><b>«Hacia dónde se inclina»:</b> el proveedor publica los momios el mismo día del juego y los borra a la semana, así que hoy no hay ninguno de MLB ni de LMB. Mientras no existan, se muestra un cálculo propio con el récord y las carreras de cada equipo, y se dice. Cuando haya momios, ese bloque pasa a ser su lectura (sin nombres de casas).</li>
      <li><b>Perfil de equipo:</b> toca un escudo en un juego, en la tabla o en la liga. Resumen (último y próximo juego, su postemporada, forma, <b>la temporada juego a juego</b>, su lugar en la tabla, carreras por entrada, ataque y pitcheo con su lugar en la liga, y «cuando el juego se aprieta»), Juegos por mes agrupados por serie, Números (récord que sugieren sus carreras, series, mes a mes, dónde y contra quién, cuántas carreras anota) y Tabla.</li>
      <li><b>Liga en temporada:</b> en Postemporada, «así quedarían los cruces si la temporada terminara hoy»; en LMB (ese día está en el Primer Playoff), las series en curso.</li>
      <li><b>Sin jugadores:</b> no hay plantilla ni perfil de jugador.</li>
    </ul>
    <h2>Béisbol · paso 2: inicio, juego terminado y liga</h2>
    <ul>
      <li><b>Cómo entrar:</b> toca el título <b>NFL</b> y elige <b>Béisbol</b>. Con el momento «Hoy», las dos ligas ya terminaron y abre en <b>fuera de temporada</b>: campeón, la serie final juego por juego, la temporada en números y lo que sigue en 2027.</li>
      <li><b>Días con juegos:</b> usa «Último día con juegos» (Juego 5 de la Serie Mundial) o el ícono de calendario, que tiene las fechas clave. Cada tarjeta dice cómo va la serie, que es como se lee el béisbol.</li>
      <li><b>Juego terminado:</b> pizarra por entradas con carreras, hits y errores; <b>flujo del juego</b> (probabilidad de ganar media entrada por media entrada; toca la gráfica), la entrada que lo movió, carreras por entrada, la serie completa, estadísticas contra el promedio de cada equipo y qué tan común fue el marcador.</li>
      <li><b>Liga:</b> toca el título del juego. Clasificación calculada, <b>cuadro de postemporada</b> serie por serie, la temporada en números y los equipos.</li>
      <li><b>Lo que no hay:</b> alineaciones, lanzadores ni estadísticas de jugadores; el proveedor no los entrega para béisbol y se dice en pantalla. Tampoco jonrones, ponches ni jugada por jugada.</li>
      <li><b>Falta:</b> el vivo (se mide con la Liga Mexicana del Pacífico).</li>
    </ul>
    <h2>Lo nuevo en todos los deportes</h2>
    <ul>
      <li><b>La barra de abajo está siempre:</b> en partidos, Grandes Premios, perfiles y notificaciones. Dentro de una de esas pantallas, la primera pestaña te regresa al inicio del deporte.</li>
      <li><b>El título del detalle abre la liga:</b> «🏎️ Fórmula 1 · Ronda 23 de 23» lleva al campeonato, igual que «NFL · Semana 13» y «NBA · Temporada regular» llevan a su liga.</li>
    </ul>
    <h2>NFL · paso 5: en vivo (partido real medido)</h2>
    <ul>
      <li><b>Cómo verlo:</b> elige el momento <b>«Jue 3 dic · NFL en vivo»</b> y abre Chiefs en Rams. Es el partido del jueves 3 de diciembre, seguido lectura por lectura y vuelto a jugar tal como fueron llegando los datos. El reloj del prototipo corre: deja la pantalla abierta y verás moverse el reloj, las cifras y la onda.</li>
      <li><b>Índice de presión verdadero:</b> la onda en el tiempo, como en fútbol. Arriba aprieta la visita y abajo el local; cada minuto suma yardas, primeros y diez, llegadas a zona roja, capturas y balones recuperados. Debajo queda el «Dominio del partido» con sus siete frentes.</li>
      <li><b>Serie en curso:</b> quién tiene el balón y qué lleva (jugadas, yardas, primeros y diez y tiempo), con hace cuánto llegó el último dato.</li>
      <li><b>Destello de anotación:</b> momento <b>«NFL, a segundos de una anotación»</b>. A los pocos segundos cae el touchdown de los Chiefs (15–10); se anota sin detalle y unos minutos después llega la jugada con su conversión de 2 puntos (17–10).</li>
      <li><b>Al terminar:</b> momento <b>«NFL, al terminar»</b>. En unos segundos pasa a Final y queda como cualquier partido terminado, ahora con su onda guardada.</li>
      <li><b>También en vivo:</b> el inicio (marcador y reloj en la tarjeta), Favoritos, la tabla («Tabla en vivo» con punto rojo), las estadísticas con «Yardas por cuarto» y las alineaciones con lo que lleva cada jugador.</li>
      <li><b>Lo que se midió:</b> el marcador llega con la anotación, pero entre anotaciones los datos avanzan a saltos de 2 a 3 minutos y a veces de 9 a 16. Por eso se dice en pantalla hace cuánto llegó el último dato.</li>
    </ul>
    <h2>NFL · paso 4: igual que los demás deportes</h2>
    <ul>
      <li><b>«↩ Hoy»:</b> cambia de semana y aparece el botón flotante para volver a la semana en curso. También quedó en Motor, al salir del Gran Premio de la semana.</li>
      <li><b>Favoritos:</b> los partidos de tus equipos de NFL (de ejemplo, Chiefs y Buccaneers) y los que sigues con la campana. Ve a «Mañana» para ver Chiefs en Rams.</li>
      <li><b>Siguiendo:</b> chip de NFL con los 32 equipos, jugadores, la liga y los partidos sueltos.</li>
      <li><b>Notificaciones:</b> la campana de NFL abre sus ajustes (recordatorio, inactivos confirmados, inicio, anotaciones, cierre apretado, final, jugador seguido) y el Modo Estadio de tus próximos partidos.</li>
    </ul>
    <h2>NFL · paso 3: perfiles</h2>
    <ul>
      <li><b>Liga:</b> toca la franja «NFL · Temporada regular · Tabla ›» del inicio, o el título de cualquier partido. Clasificación con <b>«Si la temporada terminara hoy»</b> (quién descansa, cruces de comodines y quién sigue en la pelea), partidos, líderes en ocho categorías y los 32 equipos por división.</li>
      <li><b>Equipo:</b> toca un escudo dentro de un partido o en la tabla. Último y próximo partido, forma, su división, líderes, <b>ofensiva y defensiva con su lugar entre los 32</b>, puntos por cuarto, calendario completo con la semana de descanso y plantilla (organigrama o plantel completo).</li>
      <li><b>Jugador:</b> desde su ficha, «Ver perfil». Temporada con su lugar en la liga, su lugar en el equipo, últimos partidos, dónde rinde más, mejores marcas, todas sus estadísticas (los pateadores, con goles de campo por distancia), partido a partido y <b>trayectoria</b> de las tres temporadas anteriores.</li>
      <li>Seguir desde un perfil ya no muestra aviso: el botón cambia a «✓ Siguiendo».</li>
    </ul>
    <h2>NFL · paso 2</h2>
    <ul>
      <li><b>Previa:</b> abre cualquier partido de la <b>Semana 13</b> (el jueves, Chiefs en Rams). Predicciones, hacia dónde se inclina (lectura de momios sin casas, con marcador que sugiere, yardas esperadas de cada mariscal y candidatos a anotar), cómo llegan, ataque contra defensa con su lugar en la liga, bajas y dudas, y últimos enfrentamientos.</li>
      <li><b>Alineaciones como organigrama:</b> cada posición con su <b>Titular, 2.º y 3.º</b>, que es como se lee en la NFL. El orden sale del uso real de los últimos cinco partidos. En la previa es la formación probable, con el <b>reporte de lesiones</b> de la semana (Cuestionable, Descartado, lista de lesionados) y un «?» sobre los que están en duda.</li>
      <li><b>«Dominio del partido»</b> es el nuevo nombre del índice del Resumen: es un porcentaje del partido completo, no una onda en el tiempo. El <b>índice de presión</b> verdadero (la onda, como en fútbol) se arma con lecturas en vivo; la primera medición es Chiefs en Rams.</li>
      <li><b>Historial:</b> enfrentamientos anteriores y los últimos cinco de cada equipo.</li>
      <li>La campana del partido sigue solo ese partido; 🏟️ abre el Modo Estadio.</li>
    </ul>
    <h2>NFL · paso 1</h2>
    <ul>
      <li>La tira de arriba va <b>por semana</b>, no por día: pretemporada, las 18 semanas y la postemporada cuando se defina. Abre en la semana en curso.</li>
      <li>Toca <b>Semana 12</b> y entra a cualquier partido: los 16 tienen detalle. El de tus capturas es <b>Panthers 38, Buccaneers 20</b> (lunes 30).</li>
      <li><b>Resumen</b>: figura del partido, <b>flujo del partido</b> (ventaja minuto a minuto; toca la gráfica), dominio del partido, anotaciones y figuras.</li>
      <li><b>Estadísticas</b>: de dónde vinieron las yardas, oportunidades intento por intento, posesión y cómo terminó cada serie.</li>
      <li><b>Tabla</b>: AFC, NFC y divisiones, con los siete que hoy irían a postemporada.</li>
      <li>Buenos para probar: <b>Ravens en Texans</b> (tiempo extra), <b>Eagles en Cowboys</b> (39–38) y <b>Broncos en Steelers</b> (safety y regresos).</li>
    </ul>
    <h2>NFL · de dónde salen los datos</h2>
    <ul>
      <li>API-Sports, temporada 2026: calendario y marcador por cuarto, anotaciones con su reloj, estadísticas de equipo y de cada jugador de los 179 partidos jugados, tabla, planteles, fichas con foto, reporte de lesiones, momios e historial entre equipos.</li>
      <li><b>Lo calculamos nosotros:</b> el flujo del partido, el dominio del partido, la figura, cómo terminó cada serie, el rating de pasador, el organigrama por uso, los promedios y el lugar de cada equipo en la liga, y la lectura de los momios.</li>
      <li><b>Tablas propias:</b> abreviaturas, colores, conferencia y división de cada equipo, y el dibujo de la cancha.</li>
      <li><b>El proveedor no da:</b> jugada por jugada, el organigrama oficial ni las jugadas en el campo, la línea ofensiva (los planteles casi no traen tackles ni guardias), cuándo se falló un gol de campo, ni foto de la mitad de los jugadores.</li>
      <li>Los porcentajes de las Predicciones son de ejemplo.</li>
    </ul>
    <h2>Por dónde empezar</h2>
    <ul>
      <li>Momento <b>«Lun 14 dic · temporada terminada»</b>: así queda el inicio de F1 entre la última carrera y la primera del año siguiente.</li>
      <li>La <b>campana de arriba</b> abre las notificaciones del deporte que estás viendo; desde Favoritos, el índice de todos los deportes.</li>
      <li>Abre la pestaña <b>Siguiendo</b> (abajo): todo lo que sigues de todos los deportes en una lista, con filtro por deporte, búsqueda, campana por cada cosa y sugeridos.</li>
      <li>La <b>primera pestaña de abajo</b> cambia con el deporte («Carreras» con casco en F1, «Partidos» con balón en básquetbol). Tócala para cambiar de deporte; el título de arriba hace lo mismo.</li>
      <li>En <b>Básquetbol</b>, ve al <b>8 o 9 de diciembre</b>: no hay partidos y la pantalla dice cuándo fue el último día y cuándo es el próximo.</li>
      <li>Toca el título <b>F1</b> y elige <b>Favoritos</b>: tus equipos de fútbol y NBA junto con la F1. Con «Qué sigo de F1» (arriba) cambia lo que aparece.</li>
      <li>En <b>Qatar › Ver Gran Premio</b> está el <b>Flujo de la carrera</b>: posición vuelta por vuelta. Toca la gráfica o elige pilotos.</li>
      <li>Toca el <b>trazado</b> de la tarjeta: es un dibujo propio con sectores, meta y curvas numeradas. Pellizca o usa ＋ para acercarte.</li>
      <li><b>Predicciones</b>: tres preguntas por Gran Premio, deslizables. Cambia al momento «Dom 29 nov» para ver cómo quedan resueltas.</li>
      <li><b>Ver campeonato completo</b>: Tabla, Por carrera (puntos de cada fecha) y Evolución (gráfica), para pilotos y constructores.</li>
      <li>Toca cualquier <b>piloto</b> o <b>equipo</b> para abrir su perfil. Desde ahí se sigue o se deja de seguir.</li>
      <li>Toca <b>Qatar</b> y «Ver Gran Premio» para un fin de semana terminado. En <b>Sesiones › Carrera</b> prueba Resultado, Parrilla, Vueltas rápidas y Pits.</li>
      <li>La <b>campana</b> de la tarjeta sigue solo ese Gran Premio y deja elegir sesión por sesión.</li>
      <li>Cambia el <b>momento</b> y la <b>zona horaria</b> (arriba). El vivo y Favoritos son los siguientes pasos.</li>
    </ul>
    <h2>De dónde salen los datos</h2>
    <ul>
      <li>API-Sports: calendario, resultados de cada sesión, parrilla, vueltas rápidas, paradas, fichas, fotos y logos. Temporada 2026 hasta Qatar e historial desde 2012.</li>
      <li><b>Flujo de la carrera:</b> en la app se arma guardando lo que el proveedor entrega durante la carrera (así está el de Abu Dabi). El de las carreras anteriores sale aquí de telemetría abierta, solo para enseñar el diseño; en la app esas carreras no tendrán flujo.</li>
      <li><b>Favoritos y básquetbol:</b> partidos reales de Real Madrid, América y la NBA (API-Sports); los equipos seguidos son de ejemplo.</li>
      <li><b>Trazados:</b> la forma viene de un catálogo abierto de circuitos; sectores, meta y sentido, de la telemetría abierta de cada carrera; los números de curva, de datos de la comunidad (faltan Madrid y Sepang).</li>
      <li><b>Lo calculamos nosotros:</b> el campeonato a cualquier fecha (coincide con el del proveedor), «Lo que está en juego», victorias, podios, poles, comparación entre compañeros y la estrategia de pits.</li>
      <li><b>Tablas propias:</b> número de auto, abreviaturas, banderas y colores de equipo. El proveedor los trae mal o no los trae.</li>
      <li>Tus pilotos, el Gran Premio seguido (México) y los porcentajes de las encuestas son de ejemplo.</li>
    </ul>
    <h2>Lo que el proveedor no da</h2>
    <ul class="miss">
      <li>Posiciones vuelta a vuelta (por eso el flujo usa otra fuente), neumáticos, banderas, auto de seguridad y motivo de abandono.</li>
      <li>Clima (el campo llega vacío), canal de TV, hora de fin de cada sesión y momios.</li>
      <li>Vueltas rápidas en prácticas y paradas en el sprint.</li>
      <li>Totales de carrera al día: pueden ir una o dos carreras atrasados.</li>
    </ul>
  </section>'''
head = head[:n0] + notes + head[n1:]
if not head.lstrip().lower().startswith('<!doctype'):
    head = '<!DOCTYPE html>\n<html lang="es">\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n' + head.lstrip()
# Detalle de partido, equipo, jugador y liga de la NBA: es el código del prototipo de NBA, envuelto como módulo.
# Solo se adaptan las costuras: de dónde carga datos y logos, la hora en 24 h, y que dibuje y escuche clics
# únicamente cuando el cascarón le cede la pantalla.
nb = open(B + 'app.js').read()
def sw(a, c):
    global nb
    assert nb.count(a) == 1, (nb.count(a), a[:60]); nb = nb.replace(a, c)
sw('<img src="logos/${k}.webp"', '<img src="img/${k}.webp"')
sw("""<button class="follow ${S.follow.has(k) ? 'on' : ''}" data-follow="${k}">${S.follow.has(k) ? '✓ Siguiendo' : '+ Seguir'}</button>""",
   """<div class="rvrow"><button class="follow ${S.follow.has(k) ? 'on' : ''}" data-follow="${k}">${S.follow.has(k) ? '✓ Siguiendo' : '+ Seguir'}</button>${HOST.rival(k)}</div>""")          # Modo Rival, igual que en los demás deportes
i0 = nb.index('const t12 = t =>'); i1 = nb.index('\n', i0); nb = nb[:i0] + 'const t12 = t => t;      // 24 h, como el resto del cascarón' + nb[i1:]
sw("const S = {moment:'live',", "const S = {moment:'morning',")
sw("morning: {today:'2026-12-01', other:'2026-11-30',", "morning: {today:'2026-12-02', other:'2026-12-01',")
sw("morning:'2026-12-01T10:00:00-06:00'", "morning:'2026-12-02T10:00:00-06:00'")
sw("function render(keepScroll) {", "function render(keepScroll) {\n  if (!HOST.active()) return;\n  if (!cur()) return HOST.exit();")
sw("  document.querySelectorAll('#moment button').forEach(b => b.setAttribute('aria-pressed', b.dataset.moment === S.moment));\n", "")
sw("document.addEventListener('click', e => {", "document.addEventListener('click', e => {\n  if (!HOST.active() || !e.target.closest('#phone') || e.target.closest('.sheet,[data-sheet],[data-rv],.tabs')) return;\n  const hs = e.target.closest('[data-hsheet]'); if (hs) return HOST.sheet(hs.dataset.hsheet);")
# el partido usa las hojas y el Modo Estadio del cascarón (3 o 5 minutos), no un interruptor propio
sw(""": '');\n  if (keepScroll && $('.scroll', ph)) $('.scroll', ph).scrollTop = sc;""", """: '') + HOST.overlay();\n  if (keepScroll && $('.scroll', ph)) $('.scroll', ph).scrollTop = sc;""")
sw("""<button class="ib sm ${c.estadio ? 'on' : ''}" data-set="estadio=${c.estadio ? '' : '1'}" aria-label="Modo Estadio">""", """<button class="ib sm ${HOST.estm(i.id) ? 'on' : ''}" data-hsheet="estg:${i.id}" aria-label="Modo Estadio">""")
sw("""${c.estadio ? '<div class="estp">Modo Estadio · avisos 3 min después</div>' : ''}""", """${HOST.estm(i.id) ? `<div class="estp">Modo Estadio · avisos ${HOST.estm(i.id)} min después</div>` : ''}""")
# Selector de temporada (pieza común SEAS): la pastilla del encabezado y, al elegir una temporada anterior, la pantalla de bkh.js
sw("function league(c) {\n  const past = c.season && D.past[c.season]", "function league(c) {\n  if (c.season) return HOST.hist(c, {logo, T, backBtn, strip, follow, ptabs, poCuadro});\n  const past = c.season && D.past[c.season]")
sw("""<button class="season" data-set="smenu=1">${c.season || '2026-27'} ▾</button>""", "${HOST.pill(c)}")
i0 = nb.index("$('#phone').innerHTML = '<div class=\"empty\"><b>Cargando la temporada")
nb = nb[:i0] + "fetch('nbafull.json').then(r => r.json()).then(d => { D = d; T = D.teams; S.follow = HOST.fo; build(); render(); }).catch(e => console.error(e));\n"
nb += """return {render, open(k, v) { if (!D) return false;
  if (k === 'game') { if (!M.byId[+v]) return false; S.nav = [{k:'game', id:+v, tab:'resumen'}]; }
  else if (k === 'team') { if (!M.rec[v]) return false; S.nav = [{k:'team', t:v, tab:'resumen'}]; }
  else S.nav = [{k:'league', tab:'tabla', season:/^[0-9]{4}$/.test(v || '') ? v : ''}];
  return true; }, cur:() => cur()};
"""
module = ("\n/* ── Módulo NBA (generado desde ../multideporte/app.js) ── */\nconst NB = (function (HOST) {\n" + nb
          + "})({fo:S.fo, active:() => { const c = S.nav[S.nav.length - 1]; return !!c && c.k === 'nba'; }, exit:() => { S.nav.pop(); render(); },\n"
          + "  hist:(c, kit) => BKH.league(c, kit), pill:c => BKH.pill(c),\n"
          + "  rival:k => rvBtn(k), estm:id => S.estm[id] || 0, sheet:v => { S.sheet = v; NB.render(true); },\n"
          + "  overlay:() => bottomTabs() + (S.sheet ? sheet() : '') + (S.toast ? `<div class=\"toast\" role=\"status\">${esc(S.toast)}</div>` : '')});\n")
open(S + '/proto/index.html', 'w').write(head + '<script>\n' + open(S + '/app.js').read() + open(S + '/nfl.js').read() + open(S + '/bb.js').read() + open(S + '/fb.js').read() + open(S + '/fbp.js').read() + open(S + '/fbh.js').read() + open(S + '/ap.js').read() + module + open(S + '/bkh.js').read() + open(S + '/nfh.js').read() + open(S + '/f1h.js').read() + open(S + '/bbh.js').read() + open(S + '/v2.js').read() + open(S + '/la.js').read() + '</script>\n')
print('built', os.path.getsize(S + '/proto/index.html'))
