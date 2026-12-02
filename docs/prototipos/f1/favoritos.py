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
games = [[g[1], g[2], g[3], g[4], sum(g[6]) if g[5] == 'F' else None, sum(g[7]) if g[5] == 'F' else None] for g in nb['G'] if '2026-11-16' <= g[1] <= '2026-12-18']
tm = {}
for g in games:
    for k in (g[2], g[3]):
        tm[k] = nb['teams'][k]['s']; shutil.copy(f'{NB}logos/{k}.webp', f'{S}/proto/img/{k}.webp')
shutil.copy(f'{NB}logos/lg_nba.webp', f'{S}/proto/img/lg_nba.webp')
json.dump({'teams': tm, 'G': games}, open(S + '/proto/nba.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print('NBA', len(games), 'partidos', len(tm), 'equipos')
