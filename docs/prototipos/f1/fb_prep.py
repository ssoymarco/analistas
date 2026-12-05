"""Arma proto/fb.json y los escudos de fútbol (todos en un solo archivo, proto/fbi.json) a partir de api_fb/ (fb_fetch.py).

Fútbol es el deporte que la app ya tiene; aquí entra al prototipo común para rediseñarlo igual que los demás.
Todo sale de API-Sports: partidos por día, detalle (eventos, alineaciones, estadísticas de equipo y de jugadores con su
calificación), tablas, lo que el proveedor sabe antes del partido (forma, enfrentamientos), momios y bajas.
Lo calculamos nosotros: la lectura de los momios (sin nombres de casas), colores de equipo (del escudo cuando el
proveedor no los da), nombres en español y abreviaturas.
Si api_fb/ no existe, se descomprime fb_api.tar.gz.
"""
import base64, colorsys, glob, json, math, os, re, shutil, statistics, subprocess, tarfile
from PIL import Image
S = os.path.dirname(os.path.abspath(__file__)); A = S + '/api_fb/'; IMG = S + '/proto/img/'; ESC = A + 'esc/'          # ESC: escudos sueltos, solo de trabajo; al prototipo van juntos en fbi.json
if not os.path.isdir(A) and os.path.exists(S + '/fb_api.tar.gz'): tarfile.open(S + '/fb_api.tar.gz').extractall(S)
os.makedirs(A + 'logos', exist_ok=True); os.makedirs(ESC, exist_ok=True)
J = lambda name: (json.load(open(A + name + '.json')).get('response') if os.path.exists(A + name + '.json') else None)

# ── Ligas: nombre en español, país, bandera, si es copa y orden de popularidad para México ──
LG = {262: ('Liga MX', 'México', '🇲🇽', 0), 140: ('LaLiga', 'España', '🇪🇸', 0), 39: ('Premier League', 'Inglaterra', '🏴󠁧󠁢󠁥󠁮󠁧󠁿', 0), 2: ('Champions League', 'Europa', '🇪🇺', 1),
      135: ('Serie A', 'Italia', '🇮🇹', 0), 78: ('Bundesliga', 'Alemania', '🇩🇪', 0), 61: ('Ligue 1', 'Francia', '🇫🇷', 0), 253: ('MLS', 'Estados Unidos', '🇺🇸', 0),
      13: ('Copa Libertadores', 'Sudamérica', '🌎', 1), 3: ('Europa League', 'Europa', '🇪🇺', 1), 71: ('Brasileirão', 'Brasil', '🇧🇷', 0), 128: ('Liga Profesional', 'Argentina', '🇦🇷', 0),
      143: ('Copa del Rey', 'España', '🇪🇸', 1), 137: ('Coppa Italia', 'Italia', '🇮🇹', 1), 81: ('Copa de Alemania', 'Alemania', '🇩🇪', 1), 45: ('FA Cup', 'Inglaterra', '🏴󠁧󠁢󠁥󠁮󠁧󠁿', 1),
      66: ('Copa de Francia', 'Francia', '🇫🇷', 1), 848: ('Conference League', 'Europa', '🇪🇺', 1)}
ORDEN = list(LG)          # el dict ya está en orden de popularidad para México
# ── Equipos: nombre en español (corto para tarjetas) y siglas; lo demás se deduce ──
ES = {'Club America': 'América', 'Guadalajara Chivas': 'Guadalajara', 'CF Pachuca': 'Pachuca', 'Atletico Madrid': 'Atlético de Madrid', 'Alaves': 'Alavés', 'Athletic Club': 'Athletic', 'Malaga': 'Málaga',
      'Deportivo La Coruna': 'Deportivo', 'Leon': 'León', 'Bayern München': 'Bayern Múnich', 'Paris Saint Germain': 'PSG', 'Borussia Mönchengladbach': 'M’gladbach', 'Manchester United': 'Manchester United',
      'Manchester City': 'Manchester City', 'Atletico-MG': 'Atlético Mineiro', 'Atletico Paranaense': 'Athletico Paranaense', 'Vasco DA Gama': 'Vasco da Gama', 'Sao Paulo': 'São Paulo', 'Gremio': 'Grêmio',
      'Estudiantes L.P.': 'Estudiantes', 'Gimnasia L.P.': 'Gimnasia', 'Velez Sarsfield': 'Vélez', 'Instituto Cordoba': 'Instituto', 'Los Angeles FC': 'LAFC', 'St. Louis City': 'St. Louis', 'FSV Mainz 05': 'Mainz',
      '1. FC Köln': 'Colonia', 'Borussia Dortmund': 'Dortmund', 'Bayer Leverkusen': 'Leverkusen', 'Eintracht Frankfurt': 'Eintracht', 'VfB Stuttgart': 'Stuttgart', 'Hamburger SV': 'Hamburgo', 'SC Freiburg': 'Friburgo',
      '1899 Hoffenheim': 'Hoffenheim', 'FC Augsburg': 'Augsburgo', 'SC Paderborn 07': 'Paderborn', 'FC Schalke 04': 'Schalke', 'SV Elversberg': 'Elversberg', 'Union Berlin': 'Unión Berlín', 'Werder Bremen': 'Werder Bremen',
      'AS Roma': 'Roma', 'AC Milan': 'Milan', 'Inter': 'Inter', 'Real Betis': 'Betis', 'Celta Vigo': 'Celta', 'Estac Troyes': 'Troyes', 'Nottingham Forest': 'Nottingham', 'Crystal Palace': 'Crystal Palace',
      'RB Bragantino': 'Bragantino', 'Chapecoense-sc': 'Chapecoense', 'Vitoria': 'Vitória', 'Sporting Gijon': 'Sporting', 'Castellón': 'Castellón', 'Leganes': 'Leganés', 'Mirandes': 'Mirandés', 'Cadiz': 'Cádiz',
      'Almeria': 'Almería', 'AD Ceuta FC': 'Ceuta', 'FC Andorra': 'Andorra', 'FC Cartagena': 'Cartagena', 'Europa Fc': 'Europa', 'Philadelphia Union': 'Philadelphia', 'New England Revolution': 'New England',
      'San Jose Earthquakes': 'San José', 'Houston Dynamo': 'Houston', 'FC Cincinnati': 'Cincinnati', 'Portland Timbers': 'Portland', 'Chicago Fire': 'Chicago', 'Nashville SC': 'Nashville', 'FC Dallas': 'Dallas',
      '1. FC Kaiserslautern': 'Kaiserslautern', 'SV Darmstadt 98': 'Darmstadt', 'Holstein Kiel': 'Holstein Kiel', 'VfL Bochum': 'Bochum', 'RB Leipzig': 'Leipzig', 'Racing Santander': 'Racing', 'Rayo Vallecano': 'Rayo',
      'Real Sociedad': 'Real Sociedad', 'Paris FC': 'Paris FC', 'Saint Etienne': 'Saint-Étienne', 'Atlético Paso': 'Atlético Paso', 'Tigres UANL': 'Tigres', 'Club Tijuana': 'Tijuana', 'U.N.A.M. - Pumas': 'Pumas',
      'Club Queretaro': 'Querétaro', 'Atletico San Luis': 'Atlético San Luis', 'Atlante FC': 'Atlante', 'FC Juarez': 'Juárez', 'Santos Laguna': 'Santos Laguna', 'Vancouver Whitecaps': 'Vancouver', 'Inter Miami': 'Inter Miami'}
# Nombre corto para tarjetas y tablas, donde no caben más de unos 13 caracteres
CORTO = {'Manchester City': 'Man. City', 'Manchester United': 'Man. United', 'Atlético de Madrid': 'Atlético', 'Athletico Paranaense': 'Athletico-PR', 'Atlético Mineiro': 'Atlético-MG', 'Cultural Leonesa': 'Cultural',
         'Rayo Majadahonda': 'Majadahonda', 'Nottingham': 'Nottingham', 'Crystal Palace': 'Crystal Palace', 'Atlético San Luis': 'San Luis', 'Saint-Étienne': 'St-Étienne', 'Bayern Múnich': 'Bayern', 'Holstein Kiel': 'Holstein Kiel',
         'Wolverhampton Wanderers': 'Wolves', 'Internacional': 'Internacional', 'Independiente': 'Independiente', 'Rosario Central': 'Rosario Central', 'Barracas Central': 'Barracas', 'Real Sociedad': 'Real Sociedad',
         'Gimnástica Torrelavega': 'Torrelavega', 'Extremadura 1924': 'Extremadura', 'Racing Colombes 92': 'Racing Colombes', 'Kaiserslautern': 'K’lautern', 'Vasco da Gama': 'Vasco', 'Estudiantes': 'Estudiantes'}
AB = {'Real Madrid': 'RMA', 'Barcelona': 'BAR', 'Atletico Madrid': 'ATM', 'Club America': 'AME', 'Guadalajara Chivas': 'GDL', 'Cruz Azul': 'CAZ', 'Monterrey': 'MTY', 'Toluca': 'TOL', 'CF Pachuca': 'PAC', 'Leon': 'LEO',
      'Atlas': 'ATS', 'Real Sociedad': 'RSO', 'Alaves': 'ALA', 'Athletic Club': 'ATH', 'Sevilla': 'SEV', 'Villarreal': 'VIL', 'Manchester City': 'MCI', 'Manchester United': 'MUN', 'Arsenal': 'ARS', 'Liverpool': 'LIV',
      'Chelsea': 'CHE', 'Tottenham': 'TOT', 'Newcastle': 'NEW', 'Bayern München': 'BAY', 'Borussia Dortmund': 'BVB', 'Paris Saint Germain': 'PSG', 'Juventus': 'JUV', 'Inter': 'INT', 'AC Milan': 'MIL', 'Napoli': 'NAP',
      'Palmeiras': 'PAL', 'Flamengo': 'FLA', 'River Plate': 'RIV', 'Boca Juniors': 'BOC', 'Estudiantes L.P.': 'EST', 'Real Betis': 'BET', 'Rayo Vallecano': 'RAY', 'Brentford': 'BRE', 'Crystal Palace': 'CRY',
      'Aston Villa': 'AVL', 'Everton': 'EVE', 'Leeds': 'LEE', 'Sunderland': 'SUN', 'Brighton': 'BHA', 'Bournemouth': 'BOU', 'Hull City': 'HUL', 'Nottingham Forest': 'NFO', 'Fulham': 'FUL', 'Coventry': 'COV', 'Ipswich': 'IPS'}
RONDA = [('Regular Season - ', 'Jornada '), ('League Stage - ', 'Jornada '), ('Quarter-finals', 'Cuartos de final'), ('Semi-finals', 'Semifinales'), ('Round of 16', 'Octavos de final'), ('Round of 32', 'Dieciseisavos de final'),
         ('Round of 64', 'Ronda de 64'), ('Round of 128', 'Ronda de 128'), ('8th Finals', 'Octavos de final'), ('Play-offs', 'Repechaje'), ('Final', 'Final')]
RONDA2 = [('Group Stage - ', 'Grupos · Jornada '), ('1st Qualifying Round', 'Primera ronda previa'), ('2nd Qualifying Round', 'Segunda ronda previa'), ('3rd Qualifying Round', 'Tercera ronda previa'), ('Qualification Round ', 'Fase previa '),
          ('1/128-finals', 'Ronda previa'), ('Club Friendlies', 'Amistoso'), ('Friendlies', 'Amistoso')]
def ronda(r):
    r = r.split(' - ')[-1] if (' - ' in r and 'Season' not in r and 'Stage' not in r) else r
    if r.strip().isdigit(): return 'Jornada ' + r.strip()
    for a, b in RONDA2 + RONDA:
        if a in r: return (b + r.split(a)[-1]).strip() if b.endswith(' ') else b
    return r

# ── Colores del escudo, para cuando el proveedor no trae los del uniforme ──
def logo(kind, tid, url, size=96):
    out = f'{ESC}{"fbl" if kind == "leagues" else "fb"}{tid}.webp'; raw = f'{A}logos/{kind}_{tid}.png'
    if not os.path.exists(raw) or os.path.getsize(raw) < 200: subprocess.run(['curl', '-s', '-m', '20', '-o', raw, url])
    try: im = Image.open(raw).convert('RGBA')
    except Exception: return None
    if not os.path.exists(out) and (kind == 'leagues' or SOLO is None or tid in SOLO): t = im.copy(); t.thumbnail((size, size)); t.save(out, 'WEBP', quality=86)
    return im
def colores(im):
    if im is None: return ['#64748b', '#94a3b8']
    px = [p for p in im.resize((40, 40)).getdata() if p[3] > 200]; cnt = {}
    for r, g, b, a in px:
        h, l, s = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)
        if l > .93 or l < .07: continue          # ni blanco ni negro puro: no distinguen a un equipo en una gráfica
        k = (round(h * 18) % 18, 0 if s < .22 else 1, round(l * 4)); cnt.setdefault(k, []).append((r, g, b, s))
    if not cnt: return ['#8a8a8a', '#c9c9c9']
    best = sorted(cnt.values(), key=lambda v: -len(v) * (1 + 2 * statistics.mean(x[3] for x in v)))
    hx = lambda v: '#%02x%02x%02x' % tuple(round(statistics.mean(x[i] for x in v)) for i in range(3))
    c1 = hx(best[0]); c2 = next((hx(v) for v in best[1:] if sum(abs(int(hx(v)[i:i + 2], 16) - int(c1[i:i + 2], 16)) for i in (1, 3, 5)) > 150), '#94a3b8')
    return [c1, c2]

dias = sorted(glob.glob(A + 'dia_*.json')); todos = {}
for f in dias:
    for x in json.load(open(f))['response']:
        if x['league']['id'] in LG: todos[x['fixture']['id']] = x
det = {}
for f in glob.glob(A + 'det_*.json') + glob.glob(A + 'fx_*.json'):
    for x in json.load(open(f))['response']: det[x['fixture']['id']] = x; todos[x['fixture']['id']] = x if x['league']['id'] in LG else todos.get(x['fixture']['id'], x)

SOLO = {x['teams'][s]['id'] for x in todos.values() if x['league']['id'] not in (66, 45) for s in ('home', 'away')}          # escudo solo para estos; el resto, siglas
# Perfiles: equipos con perfil completo, ligas con calendario entero, y los equipos de esas ligas (también llevan escudo).
EQP = [541, 529, 530, 548, 542, 531, 2278, 2287, 2295, 2281, 2282, 2279, 2286, 42, 50]
LGP = [262, 140, 39, 13, 143, 2]
EXTRA = set(EQP)
for _lg in LGP:
    for _x in J(f'lgfx_{_lg}') or []:
        _r = _x['league']['round']
        if _lg in (262, 140, 39) or (_lg == 2 and 'League Stage' in _r) or (_lg == 13 and 'Qualif' not in _r) or (_lg == 143 and 'Round of 64' in _r): EXTRA.update((_x['teams']['home']['id'], _x['teams']['away']['id']))
SOLO |= EXTRA
T = {}; L = {}
def team(t, lu=None):
    k = str(t['id'])
    if k not in T:
        n = t['name']; es = ES.get(n, n); im = logo('teams', t['id'], t['logo'])
        ab = AB.get(n) or ''.join(c for c in es.replace('’', '').replace('.', '').replace('-', ' ').split()[0] if c.isalpha())[:3].upper()
        T[k] = {'n': es, 'a': ab, 'c': colores(im)}
        if es in CORTO and CORTO[es] != es: T[k]['s'] = CORTO[es]
    if lu and lu.get('colors') and (lu['colors'].get('player') or {}).get('primary'):
        c = '#' + lu['colors']['player']['primary'];
        if c.lower() not in ('#ffffff', '#000000') and not T[k].get('k'): T[k]['c'][0] = c; T[k]['k'] = 1          # el color del uniforme manda sobre el del escudo
    return int(k)
for lid, (n, c, fl, cup) in LG.items():
    x = next((f for f in todos.values() if f['league']['id'] == lid), None)
    if x: logo('leagues', lid, x['league']['logo'], 64); L[str(lid)] = {'n': n, 'c': c, 'fl': fl, 'cup': cup, 'o': ORDEN.index(lid)}

DT = {}
def dt(c, tid):          # anota al entrenador (para su foto y su ficha) y devuelve su id
    if not c or not c.get('id'): return None
    DT[c['id']] = {'name': c.get('name'), 'photo': c.get('photo'), 'team': tid}; return c['id']
SEASON = 2026
ST = {'NS': 0, 'TBD': 0, 'FT': 1, 'AET': 2, 'PEN': 3, 'PST': 5, 'CANC': 6, 'ABD': 6, 'SUSP': 6, 'AWD': 1, 'WO': 1}
def fila(i, x, con_detalle):
    f = x['fixture']; sc = x['score']; st = ST.get(f['status']['short'], 4)          # 4 = estaba en vivo al descargar
    pen = [sc['penalty']['home'], sc['penalty']['away']] if st == 3 else None
    if pen and pen[0] is None: pen = [None, None, 0 if x['teams']['home'].get('winner') else 1]      # el proveedor no trae la tanda: solo quién avanzó
    return [i, x['league']['id'], ronda(x['league']['round']), f['timestamp'], st, team(x['teams']['home']), team(x['teams']['away']), x['goals']['home'], x['goals']['away'],
            [sc['halftime']['home'], sc['halftime']['away']], pen, f['venue'].get('name'), f['venue'].get('city'), f.get('referee'), con_detalle]
G = []
for i, x in sorted(todos.items(), key=lambda kv: kv[1]['fixture']['timestamp']):
    G.append(fila(i, x, 1 if i in det and (det[i].get('events') or det[i].get('lineups')) else 0))

# ── Detalle de cada partido ──
EVD = {'Normal Goal': 'g', 'Penalty': 'p', 'Own Goal': 'og', 'Missed Penalty': 'mp', 'Yellow Card': 'y', 'Red Card': 'r', 'Second Yellow card': 'yr'}
VAR = {'Goal cancelled': 'Gol anulado', 'Penalty confirmed': 'Penal confirmado', 'Penalty cancelled': 'Penal anulado', 'Card upgrade confirmed': 'Roja tras la revisión', 'Red card cancelled': 'Roja anulada',
       'Goal Disallowed - offside': 'Gol anulado por fuera de juego', 'Goal Disallowed - handball': 'Gol anulado por mano', 'Goal confirmed': 'Gol confirmado', 'Card reviewed': 'Tarjeta revisada', 'Goal Disallowed': 'Gol anulado'}
MOTIVO = {'Foul': 'falta', 'Argument': 'discusión', 'Dissent': 'protestar', 'Time wasting': 'perder tiempo', 'Handball': 'mano', 'Unsportsmanlike conduct': 'conducta antideportiva', 'Professional foul': 'falta táctica',
          'Simulation': 'simulación', 'Holding': 'agarrón', 'Tripping': 'zancadilla', 'Roughing': 'juego brusco', 'Violent conduct': 'conducta violenta', 'Serious foul': 'falta grave', 'Elbowing': 'codazo',
          'Persistent fouling': 'faltas reiteradas', 'Off the ball foul': 'falta sin balón', 'Delay of game': 'retrasar el juego', 'Professional handball': 'mano deliberada'}
SK = ['expected_goals', 'Ball Possession', 'Total Shots', 'Shots on Goal', 'Shots off Goal', 'Blocked Shots', 'Shots insidebox', 'Shots outsidebox', 'Corner Kicks', 'Offsides', 'Fouls', 'Yellow Cards', 'Red Cards',
      'Goalkeeper Saves', 'Total passes', 'Passes accurate', 'Free Kicks', 'goals_prevented']
def num(v):
    if v is None or v == '': return None
    try: return round(float(str(v).rstrip('%')), 2)
    except Exception: return None
def detalle(x):
    hid = x['teams']['home']['id']; lus = x.get('lineups') or []; nm = {}; pst = {}
    for tp in x.get('players') or []:
        for p in tp['players']:
            s = p['statistics'][0]; g = s['games']; rt = num(g.get('rating'))
            pst[p['player']['id']] = {'rt': rt if rt and rt > 0 else None, 'm': g.get('minutes') or 0, 'g': s['goals'].get('total') or 0, 'as': s['goals'].get('assists') or 0, 'sh': s['shots'].get('total') or 0, 'so': s['shots'].get('on') or 0,
                                      'kp': s['passes'].get('key') or 0, 'pa': s['passes'].get('total') or 0, 'tk': s['tackles'].get('total') or 0, 'in': s['tackles'].get('interceptions') or 0, 'dw': s['duels'].get('won') or 0,
                                      'dt': s['duels'].get('total') or 0, 'dr': s['dribbles'].get('success') or 0, 'sv': s['goals'].get('saves') or 0, 'fd': s['fouls'].get('drawn') or 0, 'cap': 1 if g.get('captain') else 0, 'n': p['player']['name']}
    lu = []
    for l in sorted(lus, key=lambda l: l['team']['id'] != hid):
        team(l['team'], l['team'])
        def pl(q, bench):
            p = q['player']; s = pst.get(p['id'], {}); nm[p['id']] = p['name']; gr = (p.get('grid') or '').split(':')
            return [p['id'], p['name'], p.get('number'), p.get('pos'), int(gr[0]) if len(gr) == 2 else 0, int(gr[1]) if len(gr) == 2 else 0, s.get('rt'), s.get('m', 0), s.get('g', 0), s.get('as', 0), s.get('cap', 0)]
        if l.get('startXI'): lu.append({'f': l.get('formation'), 'co': (l.get('coach') or {}).get('name'), 'ci': dt(l.get('coach'), x['teams']['home' if l['team']['id'] == hid else 'away']['id']), 'xi': [pl(q, 0) for q in l['startXI']], 'bn': [pl(q, 1) for q in l.get('substitutes') or []]})
    for pid, s in pst.items(): nm.setdefault(pid, s['n'])
    ev = []
    for e in x.get('events') or []:
        side = 0 if e['team']['id'] == hid else 1; t = e['type']; d = e['detail'] or ''; p = e.get('player') or {}; a = e.get('assist') or {}
        pn = nm.get(p.get('id')) or p.get('name'); an = nm.get(a.get('id')) or a.get('name')
        if t == 'Goal' and e.get('comments') == 'Penalty Shootout': ev.append([120, e['time'].get('extra'), side, 'pm' if d == 'Missed Penalty' else 'ps', pn, None, None, p.get('id')])   # tanda: no son goles del partido
        elif t == 'Goal': ev.append([e['time']['elapsed'], e['time'].get('extra'), side, EVD.get(d, 'g'), pn, an, None, p.get('id')])
        elif t == 'Card': ev.append([e['time']['elapsed'], e['time'].get('extra'), side, EVD.get(d, 'y'), pn, None, MOTIVO.get(e.get('comments') or ''), p.get('id')])
        elif t == 'subst': ev.append([e['time']['elapsed'], e['time'].get('extra'), side, 's', an, pn, None, a.get('id')])          # entra (assist) por (player)
        elif t == 'Var': ev.append([e['time']['elapsed'], e['time'].get('extra'), side, 'v', pn, None, VAR.get(d, d), p.get('id')])
    stt = []
    for tp in sorted(x.get('statistics') or [], key=lambda s: s['team']['id'] != hid):
        m = {s['type']: num(s['value']) for s in tp.get('statistics') or []}; stt.append([m.get(k) for k in SK])
    top = sorted(([pid, nm.get(pid, s['n']), 0 if any(pid == q[0] for l in lu[:1] for q in l['xi'] + l['bn']) else 1] + [s[k] for k in ('rt', 'm', 'g', 'as', 'sh', 'so', 'kp', 'pa', 'tk', 'in', 'dw', 'dt', 'dr', 'sv', 'fd')] for pid, s in pst.items() if s['m'] > 0), key=lambda r: -(r[3] or 0))
    return {'e': ev, 'l': lu, 's': stt if len(stt) == 2 and any(v is not None for v in stt[0]) else None, 'p': top}
D = {str(i): detalle(x) for i, x in det.items() if i in todos}

# ── Tablas ──
def zona(d):
    d = (d or '').lower()
    return 'r' if 'relegation' in d else 1 if ('champions league' in d or 'quarter-finals' in d or 'libertadores' in d or '1/8-finals' in d or 'knockout' in d or 'semi-finals' in d) else 2 if ('europa league' in d or 'play-in' in d or 'sudamericana' in d or 'play offs' in d or 'reclasificacion' in d) else 3 if 'conference' in d else 0
TB = {}
for lid in LG:
    r = J(f'tabla_{lid}')
    if not r: continue
    grupos = []
    for g in r[0]['league']['standings']:
        if len(g) > 24 and lid != 2: continue          # la tabla anual acumulada de Argentina no se usa (la de 36 de la Champions sí)
        grupos.append({'n': g[0].get('group'), 'r': [[s['rank'], team(s['team']), s['points'], s['all']['played'], s['all']['win'], s['all']['draw'], s['all']['lose'], s['all']['goals']['for'], s['all']['goals']['against'], s.get('form') or '',
                                                     zona(s.get('description')), s.get('description'), [s['home']['win'], s['home']['draw'], s['home']['lose']], [s['away']['win'], s['away']['draw'], s['away']['lose']]] for s in g]})
    TB[str(lid)] = grupos

# ── Previas: forma, enfrentamientos, bajas y lectura de los momios (mediana entre casas, sin nombrarlas) ──
def implied(odds):
    inv = [1 / o for o in odds]; s = sum(inv); return [round(100 * v / s, 1) for v in inv]
def mercado(o):
    if not o: return None
    bets = {}
    for bk in o[0]['bookmakers']:
        for b in bk['bets']:
            for v in b['values']:
                try: bets.setdefault(b['name'], {}).setdefault(str(v['value']), []).append(float(v['odd']))
                except Exception: pass
    med = lambda name: {k: statistics.median(v) for k, v in bets.get(name, {}).items() if len(v) >= 2}
    out = {'n': len(o[0]['bookmakers'])}; w = med('Match Winner')
    if all(k in w for k in ('Home', 'Draw', 'Away')): out['p'] = implied([w['Home'], w['Draw'], w['Away']])
    ou = med('Goals Over/Under'); lines = sorted({k.split()[-1] for k in ou if k.startswith('Over')}, key=float); best = None
    for ln in lines:
        if f'Over {ln}' in ou and f'Under {ln}' in ou:
            po = implied([ou[f'Over {ln}'], ou[f'Under {ln}']])[0]
            if ln == '2.5': out['o25'] = po
            if best is None or abs(po - 50) < abs(best[1] - 50): best = (float(ln), po)
    if best:          # goles esperados: la media de Poisson que da esa probabilidad de superar la línea
        ln, po = best; lo, hi = 0.2, 7.0
        for _ in range(40):
            lam = (lo + hi) / 2; cdf = sum(math.exp(-lam) * lam ** k / math.factorial(k) for k in range(int(ln) + 1))
            lo, hi = (lam, hi) if 1 - cdf < po / 100 else (lo, lam)
        out['tot'] = round(lam, 1); out['ln'] = [ln, po]
    bt = med('Both Teams Score')
    if 'Yes' in bt and 'No' in bt: out['bt'] = implied([bt['Yes'], bt['No']])[0]
    ex = med('Exact Score')
    if ex: out['sc'] = [k for k, v in sorted(ex.items(), key=lambda kv: kv[1])[:3]]
    fh = med('First Half Winner')
    if all(k in fh for k in ('Home', 'Draw', 'Away')): out['fh'] = implied([fh['Home'], fh['Draw'], fh['Away']])
    return out if 'p' in out else None
BAJA = [('acl', 'lesión de ligamento'), ('hamstring', 'lesión muscular'), ('muscle', 'lesión muscular'), ('thigh', 'lesión muscular'), ('calf', 'lesión muscular'), ('groin', 'lesión en la ingle'), ('knee', 'lesión de rodilla'),
        ('ankle', 'lesión de tobillo'), ('foot', 'lesión en el pie'), ('broken', 'fractura'), ('back', 'lesión de espalda'), ('shoulder', 'lesión de hombro'), ('achilles', 'lesión de tendón'), ('head', 'golpe en la cabeza'),
        ('concussion', 'conmoción'), ('illness', 'enfermedad'), ('yellow card', 'suspendido por amarillas'), ('red card', 'suspendido por roja'), ('suspen', 'suspendido'), ('national', 'con su selección'),
        ('injury', 'lesión'), ('knock', 'golpe'), ('rest', 'descanso'), ('coach', 'decisión técnica'), ('inactive', 'no disponible')]
def baja(reason):
    r = (reason or '').lower()
    return next((es for k, es in BAJA if k in r), 'no disponible')
P = {}
for f in glob.glob(A + 'pred_*.json'):
    i = int(f.split('_')[-1].split('.')[0]); r = json.load(open(f))['response']
    if not r or i not in todos: continue
    r = r[0]; hid = todos[i]['teams']['home']['id']
    def lado(t):
        l = t['league']; fx = l['fixtures']; g = l['goals']
        return {'f': (l.get('form') or '')[-5:], 'pj': fx['played']['total'], 'w': fx['wins']['total'], 'd': fx['draws']['total'], 'l': fx['loses']['total'],
                'hm': [fx['wins']['home'], fx['draws']['home'], fx['loses']['home']], 'aw': [fx['wins']['away'], fx['draws']['away'], fx['loses']['away']],
                'gf': num(g['for']['average']['total']), 'gc': num(g['against']['average']['total']), 'gfh': num(g['for']['average']['home']), 'gfa': num(g['for']['average']['away']),
                'gch': num(g['against']['average']['home']), 'gca': num(g['against']['average']['away']), 'cs': l['clean_sheet']['total'], 'fs': l['failed_to_score']['total']}
    h2 = [[x['fixture']['timestamp'], team(x['teams']['home']), team(x['teams']['away']), x['goals']['home'], x['goals']['away'], LG.get(x['league']['id'], (x['league']['name'],))[0]] for x in sorted(r.get('h2h') or [], key=lambda x: -x['fixture']['timestamp']) if x['goals']['home'] is not None]
    bj = [[0 if b['team']['id'] == hid else 1, b['player']['name'], 'd' if 'question' in (b['player'].get('type') or '').lower() else 'x', baja(b['player'].get('reason'))] for b in (J(f'bajas_{i}') or [])]
    P[str(i)] = {'h': lado(r['teams']['home']), 'a': lado(r['teams']['away']), 'h2h': h2[:10], 'o': mercado(J(f'odds_{i}')), 'b': bj}
H = {}
for f in glob.glob(A + 'h2h_*.json'):
    i = f.split('_')[-1].split('.')[0]; r = json.load(open(f))['response']
    H[i] = [[x['fixture']['timestamp'], team(x['teams']['home']), team(x['teams']['away']), x['goals']['home'], x['goals']['away'], LG.get(x['league']['id'], (x['league']['name'],))[0], x['fixture']['id']] for x in sorted(r, key=lambda x: -x['fixture']['timestamp']) if x['goals']['home'] is not None]
PAIS = {'Spain': 'España', 'Germany': 'Alemania', 'Italy': 'Italia', 'France': 'Francia', 'England': 'Inglaterra', 'Mexico': 'México', 'Brazil': 'Brasil', 'Netherlands': 'Países Bajos', 'Belgium': 'Bélgica', 'Croatia': 'Croacia',
        'Switzerland': 'Suiza', 'Denmark': 'Dinamarca', 'Scotland': 'Escocia', 'USA': 'Estados Unidos', 'Türkiye': 'Turquía', 'Turkey': 'Turquía', 'Serbia': 'Serbia', 'Austria': 'Austria', 'Sweden': 'Suecia', 'Norway': 'Noruega'}
# ── Perfiles de equipo, jugador y liga: van aparte, en fbp.json (se carga después de abrir) ──
NLG = {'Friendlies Clubs': 'Amistosos', 'Super Cup': 'Supercopa de España', 'UEFA Super Cup': 'Supercopa de Europa', 'Community Shield': 'Community Shield', 'League Cup': 'Copa de la Liga', 'Leagues Cup': 'Leagues Cup',
       'CONCACAF Champions League': 'Copa de Campeones Concacaf', 'Campeones Cup': 'Campeones Cup', 'FIFA Club World Cup': 'Mundial de Clubes', 'Campeón de Campeones': 'Campeón de Campeones', 'UEFA Europa League': 'Europa League',
       'UEFA Champions League': 'Champions League', 'Copa del Rey': 'Copa del Rey', 'FA Cup': 'FA Cup', 'Copa Por México': 'Copa por México', 'CONCACAF Champions Cup': 'Copa de Campeones Concacaf'}
def liga(x):          # da de alta la liga si no estaba (las de amistosos y supercopas llegan por el calendario de un equipo)
    lid = x['league']['id']
    if str(lid) not in L:
        logo('leagues', lid, x['league']['logo'], 64)
        L[str(lid)] = dict(zip(('n', 'c', 'fl', 'cup'), LG[lid]), o=ORDEN.index(lid)) if lid in LG else {'n': NLG.get(x['league']['name'], x['league']['name']), 'c': PAIS2.get(x['league'].get('country'), x['league'].get('country') or ''), 'fl': '', 'cup': 1, 'o': 99}
    return lid
PAIS2 = {'World': 'Internacional', 'Spain': 'España', 'England': 'Inglaterra', 'Mexico': 'México'}
enG = {g[0] for g in G}; G2 = {}; D2 = {}
for src in [f'fxt_{t}' for t in EQP] + [f'lgfx_{l}' for l in LGP]:
    for x in J(src) or []:
        i = x['fixture']['id']; liga(x)
        if i not in enG and i not in G2: G2[i] = fila(i, x, 0)
for f in sorted(glob.glob(A + 'detp_*.json')):
    for x in json.load(open(f))['response']:
        i = x['fixture']['id']
        if i in G2 and (x.get('events') or x.get('lineups')): D2[str(i)] = detalle(x); G2[i][14] = 1
# orden de las rondas de cada liga, por la fecha de su primer partido
LX = {}
for lg in LGP:
    prim = {}
    for g in G + list(G2.values()):
        if g[1] == lg: prim[g[2]] = min(prim.get(g[2], 9e12), g[3])
    LX[str(lg)] = {'rd': sorted(prim, key=prim.get)}
    for kind, key in (('topscorers', 'g'), ('topassists', 'a'), ('topyellowcards', 'y'), ('topredcards', 'r')):
        rows = []
        for e in J(f'top_{lg}_{kind}') or []:
            st = e['statistics'][0]; team(st['team'])
            rows.append([e['player']['id'], e['player']['name'], st['team']['id'], {'g': st['goals']['total'], 'a': st['goals']['assists'], 'y': st['cards']['yellow'], 'r': (st['cards']['red'] or 0) + (st['cards']['yellowred'] or 0)}[key] or 0,
                         st['games']['appearences'] or 0, st['games']['minutes'] or 0, st['penalty']['scored'] or 0 if key == 'g' else st['goals']['total'] or 0])
        if rows: LX[str(lg)][key] = rows
# equipos
POSC = {'Goalkeeper': 'G', 'Defender': 'D', 'Midfielder': 'M', 'Attacker': 'F'}
TIPO = {'Free agent': 'Libre', 'Free Transfer': 'Libre', 'Free transfer': 'Libre', 'Swap': 'Intercambio', 'Free': 'Libre', 'Loan': 'Cedido', 'N/A': '', 'Back from Loan': 'Vuelve de cesión', 'Return from loan': 'Vuelve de cesión', 'Transfer': 'Traspaso', 'End of loan': 'Fin de cesión'}
b6 = lambda d: [((d or {}).get(k) or {}).get('total') or 0 for k in ('0-15', '16-30', '31-45', '46-60', '61-75', '76-90')]
tri = lambda d: [d.get('home') or 0, d.get('away') or 0, d.get('total') or 0]
TMP = {}; PLP = {}; CEL2, COL2 = 64, 8
for t in EQP:
    info = J(f'tm_{t}')[0]; st = J(f'tst_{t}'); sq = J(f'sq_{t}')[0]['players']; team(info['team']); v = info.get('venue') or {}
    bio = {}
    for f in sorted(glob.glob(f'{A}pls_{t}_*.json')):
        for e in json.load(open(f))['response']: bio[e['player']['id']] = e
    hoja = Image.new('RGB', (COL2 * CEL2, max(1, math.ceil(len(sq) / COL2)) * CEL2), (60, 60, 62)); plantel = []
    for n, q in enumerate(sq):
        raw = f'{A}logos/pl_{q["id"]}.png'
        if not os.path.exists(raw) or os.path.getsize(raw) < 200: subprocess.run(['curl', '-s', '-m', '20', '-o', raw, q['photo']])
        try: hoja.paste(Image.open(raw).convert('RGB').resize((CEL2, CEL2)), ((n % COL2) * CEL2, (n // COL2) * CEL2)); x = n
        except Exception: x = None
        plantel.append(q['id']); e = bio.get(q['id']) or {}; b = e.get('player') or {}; ss = []
        for z in e.get('statistics') or []:
            g = z['games']
            if not (g.get('appearences') or 0) and not (z['substitutes'].get('bench') or 0): continue
            ss.append([z['league']['id'], g.get('appearences') or 0, g.get('lineups') or 0, g.get('minutes') or 0, num(g.get('rating')), z['goals'].get('total') or 0, z['goals'].get('assists') or 0, z['shots'].get('total') or 0, z['shots'].get('on') or 0,
                       z['passes'].get('total') or 0, z['passes'].get('key') or 0, num(z['passes'].get('accuracy')), z['tackles'].get('total') or 0, z['tackles'].get('interceptions') or 0, z['duels'].get('total') or 0, z['duels'].get('won') or 0,
                       z['dribbles'].get('attempts') or 0, z['dribbles'].get('success') or 0, z['fouls'].get('drawn') or 0, z['fouls'].get('committed') or 0, z['cards'].get('yellow') or 0, (z['cards'].get('red') or 0) + (z['cards'].get('yellowred') or 0),
                       z['penalty'].get('scored') or 0, z['penalty'].get('missed') or 0, z['goals'].get('saves') or 0, z['goals'].get('conceded') or 0, z['substitutes'].get('in') or 0])
            if str(z['league']['id']) not in L: L[str(z['league']['id'])] = {'n': NLG.get(z['league']['name'], z['league']['name']), 'c': '', 'fl': '', 'cup': 1, 'o': 99, 'sl': 1}          # sl: sin logo
        PLP[str(q['id'])] = {'n': q['name'], 'fn': ' '.join(k for k in (b.get('firstname'), b.get('lastname')) if k) or q['name'], 'age': q.get('age') or b.get('age'), 'num': q.get('number'), 'pos': POSC.get(q.get('position'), 'M'), 't': t, 'x': x,
                             'bd': (b.get('birth') or {}).get('date'), 'bp': (b.get('birth') or {}).get('place'), 'nat': PAIS.get(b.get('nationality'), b.get('nationality')) if b else None, 'h': num(b.get('height')), 'w': num(b.get('weight')), 'inj': 1 if b.get('injured') else 0, 'ss': ss}
    # hoja.save(f'{IMG}fbs{t}.webp', 'WEBP', quality=76)          # ya no se usa: las fotos de perfiles y listas salen de las mismas hojas que las alineaciones (fb_fotos.py → img/fbx<hoja>.webp)
    mov = []
    for e in J(f'trt_{t}') or []:
        for m in e.get('transfers') or []:
            if (m.get('date') or '') >= '2026-01-01' and m.get('teams'):
                a, b = m['teams'].get('in') or {}, m['teams'].get('out') or {}
                if t in (a.get('id'), b.get('id')): mov.append([m['date'], e['player']['name'], TIPO.get(m.get('type'), m.get('type') or ''), 1 if a.get('id') == t else 0, ES.get((b if a.get('id') == t else a).get('name'), (b if a.get('id') == t else a).get('name') or ''), e['player']['id']])
    mov.sort(reverse=True)
    TMP[str(t)] = {'lg': st['league']['id'], 'f': info['team'].get('founded'), 've': [v.get('name'), v.get('city'), v.get('capacity'), v.get('surface')], 'sq': plantel, 'tr': mov[:24],
                   'st': {'form': st.get('form') or '', 'pj': tri(st['fixtures']['played']), 'w': tri(st['fixtures']['wins']), 'd': tri(st['fixtures']['draws']), 'l': tri(st['fixtures']['loses']), 'gf': tri(st['goals']['for']['total']), 'ga': tri(st['goals']['against']['total']),
                          'gm': [b6(st['goals']['for']['minute']), b6(st['goals']['against']['minute'])], 'cs': tri(st['clean_sheet']), 'fts': tri(st['failed_to_score']), 'pen': [st['penalty']['scored']['total'] or 0, st['penalty']['missed']['total'] or 0],
                          'rk': [st['biggest']['streak'].get(k) or 0 for k in ('wins', 'draws', 'loses')], 'big': [st['biggest']['wins'].get('home'), st['biggest']['wins'].get('away'), st['biggest']['loses'].get('home'), st['biggest']['loses'].get('away')],
                          'fo': [[x['formation'], x['played']] for x in st.get('lineups') or []], 'yc': b6(st['cards'].get('yellow')), 'rc': b6(st['cards'].get('red'))}}
# jugadores con trayectoria completa (los que se pidieron con «fb_fetch.py perfiles <id>…»)
for f in glob.glob(A + 'ptr_*.json'):
    pid = f.split('ptr_')[-1].split('.')[0]
    if pid not in PLP: continue
    tr = (J(f'ptr_{pid}') or [{}])[0].get('transfers') or []
    PLP[pid]['tr'] = [[m.get('date'), ES.get((m['teams'].get('out') or {}).get('name'), (m['teams'].get('out') or {}).get('name')), ES.get((m['teams'].get('in') or {}).get('name'), (m['teams'].get('in') or {}).get('name')), TIPO.get(m.get('type'), m.get('type') or '')] for m in tr if m.get('teams')]
    PLP[pid]['tro'] = [[x.get('league'), x.get('country'), x.get('season'), x.get('place')] for x in J(f'ptro_{pid}') or []]
    PLP[pid]['sl'] = [[x.get('type'), x.get('start'), x.get('end')] for x in J(f'psl_{pid}') or []][:12]
    hist = []
    for sea in (SEASON - 1, SEASON - 2, SEASON - 3):
        r = J(f'psea_{pid}_{sea}') or []
        if not r: continue
        tot = {}
        for z in r[0].get('statistics') or []:
            k = ES.get(z['team']['name'], PAIS.get(z['team']['name'], z['team']['name'])); o = tot.setdefault(k, [0, 0, 0, 0, 0, 0]); g = z['games']; ap = g.get('appearences') or 0; rt = num(g.get('rating'))
            o[0] += ap; o[1] += z['goals'].get('total') or 0; o[2] += z['goals'].get('assists') or 0; o[3] += g.get('minutes') or 0
            if rt and ap: o[4] += rt * ap; o[5] += ap
        for k, o in tot.items():
            if o[0]: hist.append([sea, k, o[0], o[1], o[2], o[3], round(o[4] / o[5], 2) if o[5] else None])
    PLP[pid]['hist'] = hist
json.dump({'G': sorted(G2.values(), key=lambda g: g[3]), 'D': D2, 'TM': TMP, 'PL': PLP, 'LX': LX, 'cel': [COL2, CEL2]}, open(S + '/proto/fbp.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print('fbp.json', os.path.getsize(S + '/proto/fbp.json') // 1024, 'KB ·', len(G2), 'partidos más ·', len(D2), 'con detalle ·', len(TMP), 'equipos ·', len(PLP), 'jugadores')

# Colores propios de los clubes más conocidos (el escudo no siempre da el color con que se les identifica); se revisan una vez al año.
COL = {541: ['#c9a038', '#1b4383'], 529: ['#a50044', '#004d98'], 530: ['#cb3524', '#272e61'], 548: ['#0067b1', '#e4b630'], 531: ['#ee2523', '#6b6b6b'], 536: ['#d4001f', '#8a8a8a'], 533: ['#e8c400', '#005187'],
       543: ['#0bb363', '#e7a614'], 532: ['#e55b17', '#8a8a8a'], 542: ['#0c2c91', '#5068b1'], 42: ['#ef0107', '#9c824a'], 50: ['#6cabdd', '#1c2c5b'], 40: ['#c8102e', '#00b2a9'], 49: ['#034694', '#dba111'],
       47: ['#132257', '#8a8a8a'], 33: ['#da291c', '#fbe122'], 34: ['#8f8f8f', '#41b6e6'], 66: ['#670e36', '#95bfe5'], 45: ['#003399', '#8a8a8a'], 157: ['#dc052d', '#0066b2'], 165: ['#e6c700', '#8a8a8a'],
       168: ['#e32221', '#8a8a8a'], 85: ['#004170', '#da291c'], 496: ['#8f8f8f', '#c9a038'], 505: ['#0068a8', '#8a8a8a'], 489: ['#fb090b', '#8a8a8a'], 492: ['#12a0d7', '#8a8a8a'], 497: ['#8e1f2f', '#f0bc42'],
       2287: ['#e9c400', '#0a2240'], 2278: ['#cd1f2d', '#1d2d5c'], 2295: ['#1b3f94', '#d81f2a'], 2282: ['#0b2d5b', '#8a8a8a'], 2281: ['#d2232a', '#8a8a8a'], 2292: ['#1c2c5b', '#8a8a8a'], 2289: ['#1b7a3e', '#e3c21d'],
       2283: ['#c8102e', '#6b6b6b'], 2279: ['#f9b233', '#00529b'], 121: ['#006437', '#8a8a8a'], 127: ['#c52613', '#6b6b6b'], 435: ['#e30613', '#8a8a8a'], 451: ['#003f7f', '#f4c200'], 450: ['#d2232a', '#8a8a8a']}
PRINC = EXTRA | {x['teams'][s]['id'] for x in todos.values() if x['league']['id'] not in (66, 45) for s in ('home', 'away')} | {r[1] for g in TB.values() for gp in g for r in gp['r']}
for k, t in T.items():
    t.pop('k', None); t['i'] = 1 if int(k) in PRINC and os.path.exists(f'{ESC}fb{k}.webp') else 0
    if int(k) in COL: t['c'] = COL[int(k)]
    if not t['i'] and os.path.exists(f'{ESC}fb{k}.webp') and int(k) not in PRINC: os.remove(f'{ESC}fb{k}.webp')          # equipos de copas menores: siglas en lugar de escudo
# ── Entrenadores: una sola hoja con todas las fotos (img/fbco.webp) y, de los que se bajó su ficha (dt_<id>.json), edad, país y trayectoria ──
import hashlib
def huella(i):
    try: return hashlib.md5(open(f'{A}logos/coach_{i}.png', 'rb').read()).hexdigest()
    except Exception: return None
CELDA, COLS = 72, 14; ids = sorted(DT); CO = {}; hoja = Image.new('RGB', (COLS * CELDA, max(1, math.ceil(len(ids) / COLS)) * CELDA), (60, 60, 62))
from collections import Counter
RELLENO = {h for h, k in Counter(huella(i) for i in ids).items() if h and k >= 3}          # la misma imagen repetida es el relleno del proveedor
for n, i in enumerate(ids):
    c = DT[i]; raw = f'{A}logos/coach_{i}.png'; ok = 0
    if not os.path.exists(raw) or os.path.getsize(raw) < 200: subprocess.run(['curl', '-s', '-m', '20', '-o', raw, c['photo'] or f'https://media.api-sports.io/football/coachs/{i}.png'])
    try:
        if huella(i) in RELLENO: raise ValueError('sin foto')          # la imagen de «sin foto» del proveedor no se usa
        im = Image.open(raw).convert('RGB').resize((CELDA, CELDA)); hoja.paste(im, ((n % COLS) * CELDA, (n // COLS) * CELDA)); ok = 1
    except Exception: pass
    e = {'n': c['name'], 't': c['team'], 'x': n if ok else None}; f = J(f'dt_{i}')
    if f:
        f = f[0]; b = f.get('birth') or {}
        e.update({'full': ' '.join(x for x in (f.get('firstname'), f.get('lastname')) if x), 'age': f.get('age'), 'nat': PAIS.get(f.get('nationality'), f.get('nationality')), 'bp': b.get('place'),
                  'car': [[ES.get(k['team']['name'], k['team']['name']), (k.get('start') or '')[:4], (k.get('end') or '')[:4]] for k in (f.get('career') or [])[:7] if k.get('team')]})
    CO[str(i)] = e
hoja.save(IMG + 'fbco.webp', 'WEBP', quality=78)

# ── Partidos medidos en vivo (mediciones/fb_<id>.jsonl, una lectura por minuto) ──
# De cada lectura se guarda el estado, el minuto, el marcador y las estadísticas, para volver a «jugar» el partido a la
# hora del prototipo, y el índice de presión: lo que cada equipo sumó en ese minuto (remates al arco ×3, dentro del área
# ×2, remates ×1, tiros de esquina ×1.2, goles esperados ×6 y pases ×0.04), suavizado, local menos visitante.
PESO = {'Shots on Goal': 3, 'Shots insidebox': 2, 'Total Shots': 1, 'Corner Kicks': 1.2, 'expected_goals': 6, 'Total passes': .04}
STC = {'1H': 1, 'HT': 2, '2H': 3, 'ET': 4, 'BT': 5, 'P': 6, 'FT': 7, 'AET': 7, 'PEN': 7}
M = {}
for f in sorted(glob.glob(S + '/mediciones/fb_*.jsonl')):
    gid = int(f.split('fb_')[-1].split('.')[0]); rs = [json.loads(l) for l in open(f) if l.strip()]; rs = [r for r in rs if r['st'] in STC]
    if not rs or str(gid) not in D and gid not in {g[0] for g in G}: continue
    w = lambda st: sum(k * (num(st.get(n)) or 0) for n, k in PESO.items())
    raw = []; prev = None
    for r in rs:
        st = r.get('stats') or [{}, {}]; cur = [w(st[0]), w(st[1])] if len(st) == 2 else prev or [0, 0]
        juego = STC[r['st']] in (1, 3, 4)
        raw.append([max(0, cur[0] - prev[0]), max(0, cur[1] - prev[1])] if prev and juego else [0, 0]); prev = cur
    net = []
    for i in range(len(raw)):          # media de los últimos 6 minutos, con más peso a lo reciente
        a = b = k = 0
        for j in range(max(0, i - 5), i + 1): q = 1 + (j - (i - 5)) * .25; a += raw[j][0] * q; b += raw[j][1] * q; k += q
        net.append((a - b) / k)
    mx = max(1e-9, max(abs(v) for v in net))
    M[str(gid)] = [[r['t'], STC[r['st']], r.get('el') or 0, r.get('ex') or 0, (r['g'] or [0, 0])[0] or 0, (r['g'] or [0, 0])[1] or 0, round((1 if net[i] >= 0 else -1) * math.sqrt(abs(net[i]) / mx), 3),          # raíz: que un minuto muy cargado no aplaste el resto de la curva
                   
                    [[num((r['stats'][sd] if r.get('stats') and len(r['stats']) == 2 else {}).get(k)) for k in SK] for sd in (0, 1)]] for i, r in enumerate(rs)]
TBt = {k: int(os.path.getmtime(f'{A}tabla_{k}.json')) for k in TB}          # cuándo se bajó cada tabla: lo jugado después se le suma en el prototipo
# ── Alineación probable: la última de cada equipo que no tiene ninguna en los partidos del prototipo (fb_fetch.py probable) ──
XI = {}
for f in glob.glob(A + 'detu_*.json'):
    for x in json.load(open(f))['response']:
        for l in x.get('lineups') or []:
            t = str(l['team']['id']); ts = x['fixture']['timestamp']
            if t in T and l.get('startXI') and l.get('formation') and (t not in XI or XI[t][0] < ts):
                xi = [[q['player']['id'], q['player']['name'], q['player'].get('number'), q['player'].get('pos')] + [int(v) for v in (q['player'].get('grid') or '0:0').split(':')] for q in l['startXI']]
                if all(q[4] for q in xi): XI[t] = [ts, {'f': l['formation'], 'xi': xi, 'bn': []}]
out = {'L': L, 'T': T, 'G': G, 'D': D, 'TB': TB, 'P': P, 'H': H, 'SK': SK, 'M': M, 'CO': CO, 'COc': [COLS, CELDA], 'TBt': TBt, 'XI': XI}
json.dump(out, open(S + '/proto/fb.json', 'w'), ensure_ascii=False, separators=(',', ':'))
# ── Escudos y logotipos: todos en un solo archivo (fbi.json). Un archivo por escudo llenaba el artefacto, que admite 512.
#    Sueltos en proto/img/ solo quedan los que usa la parte común del prototipo (Siguiendo y Noticias). ──
b64 = lambda f: base64.b64encode(open(f, 'rb').read()).decode()
ICO = {'t': {k: b64(f'{ESC}fb{k}.webp') for k, t in T.items() if t['i']}, 'l': {k: b64(f'{ESC}fbl{k}.webp') for k in L if os.path.exists(f'{ESC}fbl{k}.webp')}}
json.dump(ICO, open(S + '/proto/fbi.json', 'w'), separators=(',', ':'))
comun = set()
for f in ('fav.json', 'ap.json'):
    if os.path.exists(S + '/proto/' + f): comun |= set(re.findall(r'fb(\d+)', open(S + '/proto/' + f).read()))
for f in glob.glob(IMG + 'fb[0-9]*.webp') + glob.glob(IMG + 'fbl[0-9]*.webp'): os.remove(f)
for k in sorted(comun & set(ICO['t'])): shutil.copy(f'{ESC}fb{k}.webp', f'{IMG}fb{k}.webp')
print('fbi.json', os.path.getsize(S + '/proto/fbi.json') // 1024, 'KB ·', len(ICO['t']), 'escudos ·', len(ICO['l']), 'logotipos ·', len(comun & set(ICO['t'])), 'sueltos para la parte común')
print('fb.json', os.path.getsize(S + '/proto/fb.json') // 1024, 'KB ·', len(XI), 'alineaciones probables ·', len(G), 'partidos ·', len(D), 'con detalle ·', len(T), 'equipos ·', len(P), 'previas ·', len(TB), 'tablas')
