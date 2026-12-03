"""Arma proto/ap.json: las notas de la pestaña Noticias del prototipo.

Dos tipos de nota:
  · real: la nota más reciente del sitio del dueño (somosanalistas.com, el mismo WordPress que usa la app), con su imagen.
          La respuesta está guardada en ap_wp.json; «ap_prep.py bajar» la vuelve a pedir (una llamada, sitio público).
  · de ejemplo: escritas a mano SOLO con resultados reales que ya están en el prototipo (fb.json, nfl.json, data.json).
          No traen foto: usan la portada dibujada con los colores y escudos de los equipos, que es también lo que se ve
          en la app cuando una nota llega sin imagen.
El autor se muestra como «Redacción Analistas».
"""
import html, json, os, re, subprocess, sys
from PIL import Image
S = os.path.dirname(os.path.abspath(__file__)); P = S + '/proto/'; IMG = P + 'img/'; WP = S + '/ap_wp.json'
URL = 'https://somosanalistas.com/wp-json/wp/v2/posts?_embed=1&per_page=20&orderby=date&order=desc'
if 'bajar' in sys.argv or not os.path.exists(WP): subprocess.run(['curl', '-s', '-m', '30', '-o', WP, URL], check=True)

fb = json.load(open(P + 'fb.json')); nfl = json.load(open(P + 'nfl.json')); f1 = json.load(open(P + 'data.json'))
FT = fb['T']
def fbt(i): t = FT[str(i)]; return {'k': f'fb{i}', 'n': t['n'], 'c': t['c'][0], 'i': f'img/fb{i}.webp' if t.get('i') else None, 'a': t['a']}
def aft(i): t = nfl['T'][str(i)]; return {'k': f'af{i}', 'n': t['s'], 'c': t['c'], 'i': f'img/af{i}.webp', 'a': t['a']}
def f1t(i): t = f1['T'][str(i)]; return {'k': f't{i}', 'n': t['n'], 'c': t['c'], 'i': f'img/t{i}.webp', 'a': t['n'][:3].upper(), 'nd': 1}          # nd: logo claro, va sin disco blanco
afid = {v['s']: int(k) for k, v in nfl['T'].items()}

def img(url, name, w=840):
    out = IMG + name; raw = S + '/api_ap/' + name + '.orig'; os.makedirs(S + '/api_ap', exist_ok=True)
    if not os.path.exists(out):
        if not os.path.exists(raw): subprocess.run(['curl', '-s', '-m', '40', '-o', raw, url], check=True)
        im = Image.open(raw).convert('RGB'); im.thumbnail((w, w * 2)); im.save(out, 'WEBP', quality=80)
    im = Image.open(out); return name, im.size

# ── La nota real ──
def real():
    p = json.load(open(WP))[0]; emb = p.get('_embedded', {}); fm = (emb.get('wp:featuredmedia') or [{}])[0]
    sz = (fm.get('media_details') or {}).get('sizes') or {}; src = (sz.get('large') or sz.get('medium_large') or {}).get('source_url') or fm.get('source_url')
    cover, size = img(src.replace('http://', 'https://'), 'ap_r1.webp')
    body = []; n = 0
    for m in re.finditer(r'<(p|figure|h2|h3|blockquote)[^>]*>(.*?)</\1>', p['content']['rendered'], re.S):
        tag, inner = m.group(1), m.group(2)
        if tag == 'figure':
            if 'youtube' in inner or '<iframe' in inner: body.append(['vid', 'YouTube']); continue          # video incrustado: en la app se abre fuera
            u = re.search(r'src="([^"]+)"', inner)
            if u:
                n += 1
                try: f, s2 = img(u.group(1), f'ap_r1_{n}.webp'); body.append(['img', f, '', round(s2[0] / s2[1], 3)])
                except Exception as e: print('imagen omitida:', u.group(1)[-50:], type(e).__name__)
            continue
        txt = html.unescape(re.sub(r'<[^>]+>', '', inner)).strip()
        if not txt: continue
        solo_negrita = re.fullmatch(r'\s*<strong>.*?</strong>\s*', inner, re.S) is not None
        body.append(['h' if tag in ('h2', 'h3') or (solo_negrita and len(txt) < 90) else 'q' if tag == 'blockquote' else 'p', txt])
    lede = body.pop(0)[1] if body and body[0][0] in ('h', 'p') else ''
    return {'id': 'r1', 'sp': 'fb', 'lg': 'Historias', 't': p['date'] + '-06:00', 'ti': html.unescape(p['title']['rendered']), 'su': lede, 'img': cover, 'ar': round(size[0] / size[1], 3),
            'body': body, 'tm': [], 'tags': ['Historias', 'Cábalas'], 'real': 1, 'url': p['link']}

# ── Notas de ejemplo: solo hechos que están en los datos del prototipo ──
def nota(i, sp, lg, t, ti, su, body, teams=(), rel=None, tags=(), lgk=None, tipo=None):
    return {'id': i, 'sp': sp, 'lg': lg, 'lgk': lgk, 't': t + ':00-06:00', 'ti': ti, 'su': su, 'body': [[('h' if x.startswith('## ') else 'p'), x[3:] if x.startswith('## ') else x] for x in body],
            'cv': list(teams), 'tm': [x['k'] for x in teams], 'rel': rel, 'tags': list(tags), 'tipo': tipo}
RMA, RSO, ALA, EUR, RAY, PAL, EST, COM, JUV, ARS, MCI, GDL, PAC, TOL, CAZ, BAR, DEP, MTY = (fbt(i) for i in (541, 548, 542, 593, 728, 121, 450, 895, 496, 42, 50, 2278, 2292, 2281, 2295, 529, next(int(k) for k, v in FT.items() if v['n'] == 'Deportivo'), 2282))
N = [
 nota('e1', 'fb', 'LaLiga', '2026-12-02T08:20', 'El Madrid visita Anoeta sin Bellingham y sin margen de error',
      'Tercero a seis puntos del Barcelona, llega a San Sebastián tras caer en casa con el Alavés. La Real Sociedad, sexta, viene de recibir cuatro goles del Sevilla.',
      ['El Real Madrid juega hoy a las 12:00 en casa de la Real Sociedad con una baja que pesa: Jude Bellingham, expulsado el sábado frente al Alavés, cumple suspensión. El equipo es tercero con 33 puntos, a seis del Barcelona y a uno del Atlético.',
       '## Dos equipos que vienen de perder',
       'El Madrid cayó 1-2 en el Bernabéu pese a tener el 75 % de la posesión y rematar 24 veces. La Real Sociedad perdió 2-4 en casa con el Sevilla y es sexta con 22 puntos.',
       'En casa, la Real ha ganado cuatro, empatado uno y perdido dos. El Madrid no ha empatado como visitante: cinco victorias y dos derrotas.',
       '## Lo que dice el mercado',
       'El Madrid sale como favorito y se esperan más goles de lo normal. La previa completa, con las bajas y la alineación, está en el partido.'],
      [RSO, RMA], 'fbg:1570561', ['LaLiga', 'Real Madrid', 'Real Sociedad'], 'lg140', 'Previa'),
 nota('e2', 'fb', 'Liga MX', '2026-12-02T07:05', 'Toluca y Cruz Azul abren esta noche las semifinales',
      'La ida se juega a las 20:00 en Toluca. Mañana, Monterrey recibe a Guadalajara; las vueltas son el sábado.',
      ['Las semifinales de la Liga MX arrancan hoy con el Toluca–Cruz Azul, a las 20:00. La otra serie empieza mañana a las 21:00: Monterrey contra Guadalajara. Los dos partidos de vuelta se juegan el sábado 5 de diciembre a las 15:00.',
       '## Cómo llegaron',
       'En los cuartos de final, Guadalajara goleó 4-1 al Pachuca y Monterrey ganó 0-2 en casa del América. Toluca empató 2-2 con el Atlas y Cruz Azul igualó 2-2 con el León.',
       'Puedes seguir cada partido con la campana para recibir el inicio, los goles y el final sin seguir a ningún equipo.'],
      [TOL, CAZ], 'fbg:1653454', ['Liga MX', 'Liguilla'], 'lg262', 'Previa'),
 nota('e3', 'fb', 'Copa del Rey', '2026-12-01T16:45', 'El Europa elimina al Rayo en penales tras un 4-4 de locura',
      'Perdía 1-3 al minuto 57. Khalid Noureddine marcó tres goles en 28 minutos y el Rayo forzó la prórroga al 90+1.',
      ['El Europa está en la siguiente ronda de la Copa del Rey. Empató 4-4 con el Rayo Vallecano en el Nou Sardenya y ganó 4-3 en la tanda de penales.',
       '## De 1-3 a 4-3',
       'El Rayo se puso 0-2 con goles de Randy Nteka (20\') y Alemão (32\'). Teto Martín descontó al 34\', pero Mujaid Sadick hizo el 1-3 al 57\'. Entonces apareció Khalid Noureddine: marcó al 60\', al 77\' y al 88\' para darle la vuelta.',
       'Marash Kumbulla empató al 90+1 y llevó el partido a la prórroga, que terminó sin goles.',
       '## La tanda',
       'El Europa anotó cuatro de sus cinco penales; el Rayo falló los dos últimos, el de Andrei Rațiu y el de Mujaid Sadick.'],
      [EUR, RAY], 'fbg:1651664', ['Copa del Rey', 'Rayo'], None, 'Crónica'),
 nota('e4', 'nfl', 'NFL', '2026-11-30T23:10', 'Panthers arrolla a Buccaneers en Tampa: 38-20',
      'Carolina anotó 28 puntos entre el segundo y el tercer cuarto y cerró la Semana 12 con una victoria de visitante.',
      ['Los Carolina Panthers ganaron 38-20 a los Tampa Bay Buccaneers en el último partido de la Semana 12.',
       'Carolina hizo 14 puntos en el segundo cuarto y 14 más en el tercero. Tampa Bay se acercó con 13 puntos en el tercer cuarto, pero no anotó en el último.',
       'La Semana 13 empieza el jueves. El calendario completo y la tabla están en la pestaña de NFL.'],
      [aft(afid['Panthers']), aft(afid['Buccaneers'])], 'nflg:21691', ['NFL', 'Semana 12'], None, 'Crónica'),
 nota('e5', 'f1', 'Fórmula 1', '2026-12-01T12:00', 'Antonelli llega a Abu Dabi con el título en el bolsillo',
      'Ganó en Qatar con 31 segundos de ventaja y suma 427 puntos, 111 más que Verstappen, con una sola carrera por correr.',
      ['Kimi Antonelli cierra la temporada este domingo en Abu Dabi con el campeonato decidido: tiene 427 puntos por 316 de Max Verstappen, y en una carrera no hay puntos suficientes para alcanzarlo.',
       '## Qatar, de principio a fin',
       'El piloto de Mercedes ganó el Gran Premio de Qatar con 31.476 segundos sobre su compañero George Russell. Oscar Piastri completó el podio con McLaren.',
       'La pelea que sigue abierta es la del segundo lugar: Verstappen tiene 316 puntos y Russell 282.',
       'Las prácticas de Abu Dabi son el viernes, la clasificación el sábado y la carrera el domingo a las 7:00.'],
      [f1t(5)], None, ['Fórmula 1', 'Mercedes', 'Abu Dabi'], None, 'Previa'),
 nota('e6', 'fb', 'Serie A', '2026-11-29T16:10', 'El Como golea 3-0 a una Juventus que jugó 85 minutos con diez',
      'Kolo Muani vio la roja al minuto 5. N. Paz abrió el marcador antes del descanso y Douvikas hizo dos.',
      ['El Como ganó 3-0 a la Juventus en el Giuseppe Sinigaglia. El partido cambió muy pronto: Kolo Muani fue expulsado al minuto 5.',
       'Con uno más, el Como tuvo el 80 % de la posesión y remató 18 veces. N. Paz marcó el primero al 45+1 y Douvikas anotó al 63\' y al 80\'.'],
      [COM, JUV], 'fbg:1550209', ['Serie A', 'Juventus'], None, 'Crónica'),
 nota('e7', 'fb', 'LaLiga', '2026-11-29T11:40', 'Raphinha firma un triplete y el Barcelona golea en Riazor',
      'El líder ganó 1-5 al Deportivo con tres goles del brasileño en la segunda parte y dos asistencias de Lamine Yamal.',
      ['El Barcelona ganó 1-5 al Deportivo y sigue líder con 39 puntos. Lamine Yamal abrió el marcador al minuto 2; Aubameyang empató al 9\' y Dani Olmo devolvió la ventaja al 20\'.',
       'En la segunda parte fue todo de Raphinha: marcó al 50\', al 83\' y al 90+1. Lamine Yamal dio dos de esas asistencias.',
       'El Barcelona remató 23 veces y tuvo el 74 % de la posesión.'],
      [DEP, BAR], 'fbg:1570465', ['LaLiga', 'Barcelona'], 'lg140', 'Crónica'),
 nota('e8', 'fb', 'Premier League', '2026-11-29T12:50', 'Arsenal rescata el empate ante el City al minuto 83',
      'Haaland y E. Fernández adelantaron dos veces al Manchester City; Havertz y Timber respondieron.',
      ['Arsenal y Manchester City empataron 2-2 en el Emirates. Haaland abrió el marcador al 34\' y Havertz igualó al 40\'.',
       'E. Fernández puso el 1-2 al 48\' y Timber empató al 83\'. Arsenal generó más: 1.99 goles esperados contra 1.07.'],
      [ARS, MCI], 'fbg:1557477', ['Premier League', 'Arsenal', 'Manchester City'], None, 'Crónica'),
 nota('e9', 'fb', 'Liga MX', '2026-11-29T21:30', 'Guadalajara golea al Pachuca y se cita con Monterrey',
      'Ganó 4-1 en el Akron. Rondón descontó de penal y falló otro en el descuento.',
      ['Guadalajara venció 4-1 al Pachuca en el Estadio Akron y jugará las semifinales contra Monterrey.',
       'L. Romo abrió el marcador al 28\' y R. Marín hizo el segundo al 39\'. S. Rondón descontó de penal al 70\', pero A. Sepúlveda respondió un minuto después. En el descuento, Rondón falló otro penal y J. Hernández cerró la goleada.'],
      [GDL, PAC], 'fbg:1651509', ['Liga MX', 'Chivas'], 'lg262', 'Crónica'),
 nota('e10', 'fb', 'LaLiga', '2026-11-28T16:20', 'El Alavés asalta el Bernabéu y el Madrid termina con diez',
      'Ganó 1-2 con goles de Toni Martínez y Ángel Pérez. A Bellingham le anularon un penal y lo expulsaron un minuto después.',
      ['El Alavés ganó 1-2 en el Santiago Bernabéu y nunca estuvo abajo en el marcador. Toni Martínez marcó al 22\' y Ángel Pérez al 61\'.',
       'Kylian Mbappé descontó al 69\', con asistencia de Bellingham. El inglés tuvo un final para olvidar: el VAR le anuló un penal al 87\' y vio la roja directa al 88\'.',
       '## Dominar no alcanzó',
       'El Madrid tuvo el 75 % de la posesión y remató 24 veces por 8 del Alavés, pero solo generó 2.0 goles esperados.'],
      [RMA, ALA], 'fbg:1570470', ['LaLiga', 'Real Madrid', 'Alavés'], 'lg140', 'Crónica'),
 nota('e11', 'fb', 'Copa Libertadores', '2026-11-28T16:35', 'Palmeiras, campeón de la Libertadores',
      'Le ganó 1-0 a Estudiantes en la final de Montevideo con un gol de Sosa al minuto 52.',
      ['Palmeiras es campeón de la Copa Libertadores. Venció 1-0 a Estudiantes en el Estadio Centenario de Montevideo.',
       'El único gol llegó al minuto 52: lo marcó R. Sosa con asistencia de J. Arias. Estudiantes remató más (13 contra 10), pero generó menos peligro.'],
      [PAL, EST], 'fbg:1647178', ['Copa Libertadores', 'Palmeiras'], None, 'Crónica'),
 nota('e12', 'nfl', 'NFL', '2026-11-29T15:30', 'Texans vence a Ravens en tiempo extra',
      'Houston anotó 10 puntos en el último cuarto para empatar y ganó 26-23 con un gol de campo en la prórroga.',
      ['Los Houston Texans ganaron 26-23 a los Baltimore Ravens en tiempo extra. Baltimore llegó al último cuarto con ventaja de 20-13.',
       'Houston hizo 10 puntos en ese cuarto para forzar la prórroga y la resolvió con tres puntos más.'],
      [aft(afid['Texans']), aft(afid['Ravens'])], 'nflg:21686', ['NFL', 'Semana 12'], None, 'Crónica'),
]
# ── Íconos de la app: los 13 que la app ya ofrece (src/screens/AppIconScreen.tsx), en una sola hoja ──
R = os.path.abspath(S + '/../../..') + '/assets/'
ICONOS = [('DEFAULT', 'Original', 'icon.png'), ('Mexico', 'México', 'appIcons/Mexico.png'), ('Argentina', 'Argentina', 'appIcons/Argentina.png'), ('Portugal', 'Portugal', 'appIcons/Portugal.png'),
          ('Aguilas', 'Águilas', 'appIcons/America.png'), ('Rebano', 'Rebaño', 'appIcons/Chivas.png'), ('Blaugrana', 'Blaugrana', 'appIcons/Barca.png'), ('Madrid', 'Madrid', 'appIcons/Madrid.png'),
          ('City', 'City', 'appIcons/City.png'), ('Dorado', 'Dorado', 'appIcons/Dorado.png'), ('Blanco', 'Blanco', 'appIcons/Blanco.png'), ('Futbol', 'Fútbol', 'appIcons/Futbol.png'), ('Clasico', 'Clásico', 'appIcons/Version2.png')]
ICOL, ICEL = 5, 168; hoja = Image.new('RGB', (ICOL * ICEL, -(-len(ICONOS) // ICOL) * ICEL), (20, 20, 21))
for n, (_, _, f) in enumerate(ICONOS): hoja.paste(Image.open(R + f).convert('RGB').resize((ICEL, ICEL), Image.LANCZOS), ((n % ICOL) * ICEL, (n // ICOL) * ICEL))
hoja.save(IMG + 'ap_ico.webp', 'WEBP', quality=88)
out = {'N': sorted(N + [real()], key=lambda n: n['t'], reverse=True), 'IC': [[k, l] for k, l, _ in ICONOS], 'ICc': [ICOL, ICEL]}
json.dump(out, open(P + 'ap.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print('ap.json', os.path.getsize(P + 'ap.json') // 1024, 'KB ·', len(out['N']), 'notas ·', sum(1 for n in out['N'] if n.get('real')), 'real')
