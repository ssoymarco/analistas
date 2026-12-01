import re,os
S=os.path.dirname(os.path.abspath(__file__))
t=open(S+'/template.html').read()
head=t[:t.index('<script>')]
head=head.replace('</style>',open(S+'/extra.css').read()+'</style>',1)
for a,b in [("--logo-fx:none;","--logo-fx:none; --hbox:rgba(0,0,0,.05); --hborder:rgba(0,0,0,.2); --ct-a:#c8935a; --ct-b:#d09d66; --ct-line:rgba(255,255,255,.95); --ct-edge:rgba(0,0,0,.1);"),
            ("--court:#12141f;","--court:#12141f; --hbox:rgba(255,255,255,.1); --hborder:rgba(255,255,255,.4); --ct-a:#1a1a1a; --ct-b:#242424; --ct-line:rgba(255,255,255,.82); --ct-edge:rgba(255,255,255,.07);")]:
    assert a in head; head=head.replace(a,b)
n0=head.index('<section class="notes">'); n1=head.index('</section>')+len('</section>')
notes='''<section class="notes">
    <h2>Por dónde empezar</h2>
    <ul>
      <li>Toca el título <b>Favoritos</b> para cambiar de deporte.</li>
      <li>Abre cualquier partido terminado de NBA: todos traen cancha, estadísticas por jugador y por equipo.</li>
      <li>Toca un <b>equipo</b>, un <b>jugador</b> o el nombre de la <b>liga</b> para abrir su perfil.</li>
      <li>Cambia a <b>martes</b> y abre un partido de hoy: la previa trae encuesta, cómo llegan y quinteto probable.</li>
      <li>En <b>Últimos enfrentamientos</b>, toca cualquier partido para abrir su resumen, aunque sea de la temporada pasada.</li>
    </ul>
    <h2>De dónde salen los datos</h2>
    <ul>
      <li>NBA: la temporada 2026-27 completa hasta hoy, 303 partidos de API-Sports. Tabla, promedios, líderes y rachas se calculan con esos resultados.</li>
      <li>Los dos partidos en vivo del lunes muestran el marcador real al cierre del tercer cuarto.</li>
      <li>De fútbol y NFL solo hay datos del lunes 30 y el martes 1.</li>
      <li>Los equipos favoritos y los porcentajes de la encuesta son de ejemplo.</li>
    </ul>
  </section>'''
head=head[:n0]+notes+head[n1:]
open(S+'/proto/index.html','w').write(head+'<script>\n'+open(S+'/app.js').read()+'</script>\n')
print('built',os.path.getsize(S+'/proto/index.html'))
