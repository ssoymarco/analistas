"""Une los estilos compartidos con NBA (../multideporte), f1.css y app.js en proto/index.html."""
import os
S = os.path.dirname(os.path.abspath(__file__)); B = S + '/../multideporte/'
t = open(B + 'template.html').read()
head = t[:t.index('<script>')]
head = head.replace('</style>', open(B + 'extra.css').read() + open(S + '/f1.css').read() + '</style>', 1)
for a, b in [("--logo-fx:none;", "--logo-fx:none; --hbox:rgba(0,0,0,.05); --hborder:rgba(0,0,0,.2);"),
             ("--court:#12141f;", "--court:#12141f; --hbox:rgba(255,255,255,.1); --hborder:rgba(255,255,255,.4);")]:
    assert a in head; head = head.replace(a, b)
head = head.replace('<title>Analistas multideporte</title>', '<title>Analistas · Fórmula 1</title>')
i0 = head.index('<header class="intro">'); i1 = head.index('</header>') + len('</header>')
head = head[:i0] + '''<header class="intro">
    <h1>Analistas · Fórmula 1</h1>
    <p class="lede">Inicio de F1, detalle del Gran Premio, campeonato y perfiles de piloto y equipo. La unidad es el fin de semana; la tira de arriba cambia de carrera en lugar de cambiar de día. Mismo diseño que fútbol y NBA.</p>
    <div class="seg-label">Momento</div>
    <div class="seg" id="moment" role="group" aria-label="Momento" style="flex-wrap:wrap">
      <button data-moment="hoy" aria-pressed="true">Hoy · mié 2 dic</button>
      <button data-moment="sab" aria-pressed="false">Sáb 28 nov · entre sesiones</button>
      <button data-moment="dom" aria-pressed="false">Dom 29 nov · tras la carrera</button>
    </div>
    <div class="seg-label" style="margin-top:14px">Zona horaria del teléfono</div>
    <div class="seg" id="tz" role="group" aria-label="Zona horaria" style="flex-wrap:wrap">
      <button data-tz="America/Mexico_City" aria-pressed="true">Ciudad de México</button>
      <button data-tz="America/Tijuana" aria-pressed="false">Tijuana</button>
      <button data-tz="America/Sao_Paulo" aria-pressed="false">São Paulo</button>
    </div>
  </header>''' + head[i1:]
n0 = head.index('<section class="notes">'); n1 = head.index('</section>') + len('</section>')
notes = '''<section class="notes">
    <h2>Por dónde empezar</h2>
    <ul>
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
      <li><b>Trazados:</b> la forma viene de un catálogo abierto de circuitos; sectores, meta y sentido, de la telemetría abierta de cada carrera; los números de curva, de datos de la comunidad (faltan Madrid y Sepang).</li>
      <li><b>Lo calculamos nosotros:</b> el campeonato a cualquier fecha (coincide con el del proveedor), «Lo que está en juego», el texto de la carrera, victorias, podios, poles, comparación entre compañeros y la estrategia de pits.</li>
      <li><b>Tablas propias:</b> número de auto, abreviaturas, banderas y colores de equipo. El proveedor los trae mal o no los trae.</li>
      <li>Tus pilotos, el Gran Premio seguido (México) y los porcentajes de las encuestas son de ejemplo.</li>
    </ul>
    <h2>Lo que el proveedor no da</h2>
    <ul class="miss">
      <li>Neumáticos, posiciones vuelta a vuelta, banderas, auto de seguridad y motivo de abandono.</li>
      <li>Clima (el campo llega vacío), canal de TV, hora de fin de cada sesión y momios.</li>
      <li>Vueltas rápidas en prácticas y paradas en el sprint.</li>
      <li>Totales de carrera al día: pueden ir una o dos carreras atrasados.</li>
    </ul>
  </section>'''
head = head[:n0] + notes + head[n1:]
if not head.lstrip().lower().startswith('<!doctype'):
    head = '<!DOCTYPE html>\n<html lang="es">\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n' + head.lstrip()
open(S + '/proto/index.html', 'w').write(head + '<script>\n' + open(S + '/app.js').read() + '</script>\n')
print('built', os.path.getsize(S + '/proto/index.html'))
