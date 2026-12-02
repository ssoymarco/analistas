"""Descarga la NFL del proveedor a api_nfl/ (no está en el repositorio como carpeta; va comprimida en nfl_api.tar.gz).

Uso: nfl_fetch.py [semana ...]   ·  sin argumentos baja calendario, tabla, planteles y bajas; con semanas, además el
detalle de cada partido terminado de esas semanas (anotaciones, estadísticas de equipo y de jugadores).
Necesita plan de pago: el gratuito no deja pedir la temporada actual. Respeta ~300 llamadas por minuto.
"""
import json, os, subprocess, sys, time
from concurrent.futures import ThreadPoolExecutor
A = os.path.dirname(os.path.abspath(__file__)) + '/api_nfl/'; B = 'https://v1.american-football.api-sports.io/'; SEASON = 2026
os.makedirs(A, exist_ok=True)
def get(path, name, force=False):
    f = A + name + '.json'
    if os.path.exists(f) and not force:
        try:
            d = json.load(open(f))
            if not d.get('errors'): return d['response']
        except Exception: pass
    for k in range(4):
        out = subprocess.run(['curl', '-s', '-m', '25', B + path], capture_output=True, text=True).stdout
        try: d = json.loads(out)
        except Exception: time.sleep(2); continue
        if d.get('errors'): print('ERR', path, d['errors'], file=sys.stderr); time.sleep(8); continue
        json.dump(d, open(f, 'w')); time.sleep(.5); return d['response']
    return None
def many(jobs):
    with ThreadPoolExecutor(4) as ex: return list(ex.map(lambda j: get(*j), jobs))
if __name__ == '__main__':
    games = get(f'games?league=1&season={SEASON}', f'games_{SEASON}', force=True)
    get(f'standings?league=1&season={SEASON}', f'standings_{SEASON}', force=True)
    teams = sorted({g['teams'][s]['id'] for g in games if g['game']['stage'] == 'Regular Season' for s in ('home', 'away')})
    many([(f'players?team={t}&season={SEASON}', f'players_{t}_{SEASON}') for t in teams] + [(f'injuries?team={t}', f'injuries_{t}') for t in teams])
    weeks = {f'Week {w}' for w in sys.argv[1:]}
    ids = [g['game']['id'] for g in games if g['game']['stage'] == 'Regular Season' and g['game']['week'] in weeks and g['game']['status']['short'] in ('FT', 'AOT')]
    many([j for i in ids for j in ((f'games/events?id={i}', f'events_{i}'), (f'games/statistics/teams?id={i}', f'tstats_{i}'), (f'games/statistics/players?id={i}', f'pstats_{i}'))])
    print('equipos', len(teams), 'partidos con detalle', len(ids), 'archivos', len(os.listdir(A)))
