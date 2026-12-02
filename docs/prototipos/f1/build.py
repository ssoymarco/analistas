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
    <p class="lede">Paso 1: el inicio de F1. La unidad es el fin de semana de Gran Premio; la tira de arriba cambia de carrera en lugar de cambiar de día. Mismo diseño que fútbol y NBA.</p>
    <div class="seg-label">Momento</div>
    <div class="seg" id="moment" role="group" aria-label="Momento" style="flex-wrap:wrap">
      <button data-moment="hoy" aria-pressed="true">Hoy · mié 2 dic</button>
      <button data-moment="sab" aria-pressed="false">Sáb 28 nov · entre sesiones</button>
      <button data-moment="dom" aria-pressed="false">Dom 29 nov · tras la carrera</button>
    </div>
  </header>''' + head[i1:]
n0 = head.index('<section class="notes">'); n1 = head.index('</section>') + len('</section>')
notes = '''<section class="notes">
    <h2>Por dónde empezar</h2>
    <ul>
      <li>La <b>tira de banderas</b> recorre las 23 carreras del año. Abre en el Gran Premio de la semana; toca <b>Qatar</b> para ver un fin de semana terminado.</li>
      <li>Cambia el <b>momento</b> (arriba) para ver el mismo inicio a media semana, entre sesiones y recién terminada la carrera.</li>
      <li>El ícono de <b>calendario</b> abre la temporada completa con el ganador de cada carrera.</li>
      <li>En <b>Campeonato</b>, cambia entre Pilotos y Constructores.</li>
      <li>La tarjeta del Gran Premio, cada sesión, los pilotos y «Ver campeonato completo» todavía no abren nada: son los siguientes pasos.</li>
    </ul>
    <h2>De dónde salen los datos</h2>
    <ul>
      <li>Todo es de API-Sports: calendario, resultados de cada sesión, circuito, fotos y logos. Temporada 2026 completa hasta Qatar.</li>
      <li><b>El campeonato se calcula</b> sumando los resultados; coincide punto por punto con el que publica el proveedor. Por eso se puede mostrar a cualquier fecha.</li>
      <li><b>«Lo que está en juego»</b> lo deducimos nosotros de la tabla y los puntos que quedan.</li>
      <li>Abreviaturas (ANT, PER…), banderas de pilotos y colores de equipo son tablas propias: el proveedor las trae mal o no las trae.</li>
      <li>Tus pilotos y equipos son de ejemplo.</li>
    </ul>
    <h2>Lo que el proveedor no da para esta pantalla</h2>
    <ul class="miss">
      <li>Hora de fin de cada sesión (se estima) y canal de TV.</li>
      <li>Clima del fin de semana: el campo existe pero llega vacío.</li>
      <li>Un trazado limpio: la imagen del circuito es pequeña (266×150) y trae etiquetas en inglés.</li>
      <li>Número de ronda y «con sprint»: se deducen del calendario.</li>
    </ul>
  </section>'''
head = head[:n0] + notes + head[n1:]
if not head.lstrip().lower().startswith('<!doctype'):
    head = '<!DOCTYPE html>\n<html lang="es">\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n' + head.lstrip()
open(S + '/proto/index.html', 'w').write(head + '<script>\n' + open(S + '/app.js').read() + '</script>\n')
print('built', os.path.getsize(S + '/proto/index.html'))
