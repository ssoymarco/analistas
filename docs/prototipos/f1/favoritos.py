"""Partidos reales de otros deportes para la pantalla de Favoritos (proto/fav.json y logos).
Uso: favoritos.py <carpeta con fx541.json y fx2287.json de API-Football>. La NBA sale del prototipo multideporte."""
import json, os, sys, subprocess, shutil
from PIL import Image
W = sys.argv[1].rstrip('/') + '/'; S = os.path.dirname(os.path.abspath(__file__)); NB = S + '/../multideporte/proto/'
ES = {'Club America':'América','Monterrey':'Monterrey','Real Madrid':'Real Madrid','Alaves':'Alavés','Athletic Club':'Athletic','Real Sociedad':'Real Sociedad','Arsenal':'Arsenal'}
LG = {'Liga MX':'Liga MX','La Liga':'LaLiga','UEFA Champions League':'Champions League'}
RD = {'Apertura - Quarter-finals':'Cuartos de final'}
ev = []; teams = {}
def logo(tid, url):
    f = f'{S}/proto/img/fb{tid}.webp'
    if not os.path.exists(f):
        subprocess.run(['curl', '-s', '-m', '20', '-o', W + f'fb{tid}.png', url]); im = Image.open(W + f'fb{tid}.png').convert('RGBA'); im.thumbnail((96, 96)); im.save(f, 'WEBP', quality=85)
for t in (541, 2287):
    for f in json.load(open(f'{W}fx{t}.json'))['response']:
        for side in ('home', 'away'):
            x = f['teams'][side]; teams[f'fb{x["id"]}'] = ES.get(x['name'], x['name']); logo(x['id'], x['logo'])
        rd = f['league']['round']; rd = RD.get(rd, 'Jornada ' + rd.split(' - ')[-1] if 'Regular Season' in rd or 'League Stage' in rd else rd)
        cup = 'Champions' in f['league']['name']                  # la app solo muestra el estadio en copas, donde la sede varía
        ev.append({'sp': 'fb', 'id': f['fixture']['id'], 'd': f['fixture']['date'], 'lg': LG.get(f['league']['name'], f['league']['name']) + ' · ' + rd, 'venue': f['fixture']['venue']['name'] if cup else None,
                   'L': f'fb{f["teams"]["home"]["id"]}', 'R': f'fb{f["teams"]["away"]["id"]}', 'ls': f['goals']['home'], 'rs': f['goals']['away'], 'mine': f'fb{t}'})
nb = json.load(open(NB + 'data.json'))
for g in nb['G']:
    if 'bk145' in (g[3], g[4]) and '2026-11-25' <= g[1] <= '2026-12-09':          # visitante primero, como en Estados Unidos
        for k in (g[3], g[4]): teams[k] = nb['teams'][k]['s']; shutil.copy(f'{NB}logos/{k}.webp', f'{S}/proto/img/{k}.webp')
        ev.append({'sp': 'bk', 'id': g[0], 'd': f'{g[1]}T{g[2]}:00-06:00', 'lg': 'NBA · Temporada regular', 'L': g[4], 'R': g[3], 'ls': sum(g[7]) if g[5] == 'F' else None, 'rs': sum(g[6]) if g[5] == 'F' else None, 'mine': 'bk145'})
ev.sort(key=lambda e: e['d'])
json.dump({'follow': ['fb541', 'fb2287', 'bk145'], 'teams': teams, 'ev': ev}, open(S + '/proto/fav.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(ev), 'partidos', teams)

# Básquetbol: calendario real de la NBA alrededor de la fecha del prototipo, para la pantalla del deporte
# (cambio de pestaña «Partidos» y estado de «día sin partidos»).
games = [[g[1], g[2], g[3], g[4], sum(g[6]) if g[5] == 'F' else None, sum(g[7]) if g[5] == 'F' else None, g[0]] for g in nb['G'] if '2026-11-16' <= g[1] <= '2026-12-18']
tm = {}
for g in games:
    for k in (g[2], g[3]):
        tm[k] = nb['teams'][k]['s']; shutil.copy(f'{NB}logos/{k}.webp', f'{S}/proto/img/{k}.webp')
shutil.copy(f'{NB}logos/lg_nba.webp', f'{S}/proto/img/lg_nba.webp')
json.dump({'teams': tm, 'G': games}, open(S + '/proto/nba.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print('NBA', len(games), 'partidos', len(tm), 'equipos')

# Catálogo de ejemplo para la pestaña Siguiendo: equipos y ligas de fútbol (los de la NBA y la F1 salen de sus propios datos).
MX = {2278:'Guadalajara', 2295:'Cruz Azul', 2286:'Pumas', 2279:'Tigres', 2281:'Toluca', 2282:'Monterrey', 2287:'América'}
cat = []
for t in json.load(open(W + 'ligamx.json'))['response']:
    i = t['team']['id']
    if i in MX: logo(i, t['team']['logo']); cat.append([f'fb{i}', MX[i], 'Liga MX · México'])
cat += [['fb541', 'Real Madrid', 'LaLiga · España'], ['fb531', 'Athletic', 'LaLiga · España'], ['fb548', 'Real Sociedad', 'LaLiga · España'], ['fb42', 'Arsenal', 'Premier League · Inglaterra']]
fav = json.load(open(S + '/proto/fav.json'))
fav['cat'] = {'teams': cat,
  'leagues': [['lg262', 'Liga MX', 'México', '🇲🇽'], ['lg140', 'LaLiga', 'España', '🇪🇸'], ['lg2', 'Champions League', 'Europa', '🏆'], ['lg39', 'Premier League', 'Inglaterra', '🏴󠁧󠁢󠁥󠁮󠁧󠁿'], ['lg1', 'Copa del Mundo', 'Selecciones', '🌎']],
  'players': [['pl1', 'Santiago Giménez', 'México'], ['pl2', 'Jude Bellingham', 'Inglaterra', 129718], ['pl3', 'Kylian Mbappé', 'Francia', 278], ['pl4', 'Lamine Yamal', 'España', 386828]]}          # el cuarto dato es el id del jugador (su foto y su perfil); sin él, silueta
json.dump(fav, open(S + '/proto/fav.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print('catálogo', len(cat), 'equipos de fútbol')

# LNBP: equipos de la temporada 2026-2027 (API-Basketball, liga 63), para sugerirlos en Siguiendo.
LN = {'El Calor de Cancun': 'El Calor de Cancún'}
nbj = json.load(open(S + '/proto/nba.json')); nbj['lnbp'] = []
for t in json.load(open(W + 'lnbp_2026-2027.json'))['response']:
    f = f'{S}/proto/img/bk{t["id"]}.webp'
    if not os.path.exists(f):
        subprocess.run(['curl', '-s', '-m', '20', '-o', W + f'bk{t["id"]}.png', t['logo']])
        try: im = Image.open(W + f'bk{t["id"]}.png').convert('RGBA'); im.thumbnail((96, 96)); im.save(f, 'WEBP', quality=85)
        except Exception: pass
    nbj['lnbp'].append([f'bk{t["id"]}', LN.get(t['name'], t['name']), os.path.exists(f)])
json.dump(nbj, open(S + '/proto/nba.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print('LNBP', len(nbj['lnbp']), 'equipos', sum(1 for x in nbj['lnbp'] if x[2]), 'con logo')
