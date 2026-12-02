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
      <li><b>Mar 1 · en vivo real</b> repite la noche del martes con lo que envió el proveedor. Abre un partido en vivo: el <b>impulso</b> es lo primero que ves.</li>
      <li>Mira el <b>destello</b>: cuando cambia el marcador aparece +2 o +3 con el color del equipo, en la lista y dentro del partido.</li>
      <li>En <b>Jugadores</b> y <b>Equipos</b> las estadísticas avanzan durante el partido y dicen de hace cuánto son.</li>
      <li>Toca el título <b>Favoritos</b> para cambiar de deporte, y un <b>equipo</b>, <b>jugador</b> o <b>liga</b> para abrir su perfil.</li>
      <li>La lupa busca en el deporte donde estás; desde Favoritos busca en todos.</li>
    </ul>
    <h2>De dónde salen los datos</h2>
    <ul>
      <li>NBA: la temporada 2026-27 completa hasta el 30 de noviembre, 303 partidos de API-Sports.</li>
      <li>El en vivo es una grabación real del 1 de diciembre: marcador cada 5 segundos y estadísticas cada minuto.</li>
      <li>El lunes 30 es simulado: marcador real al cierre del tercer cuarto.</li>
      <li>Los equipos favoritos y los porcentajes de la encuesta son de ejemplo.</li>
    </ul>
  </section>'''
head=head[:n0]+notes+head[n1:]
open(S+'/proto/index.html','w').write(head+'<script>\n'+open(S+'/app.js').read()+'</script>\n')
print('built',os.path.getsize(S+'/proto/index.html'))
