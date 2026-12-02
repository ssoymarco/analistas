"""Descarga la NFL del proveedor a api_nfl/ (no está en el repositorio como carpeta; va comprimida en nfl_api.tar.gz).

Uso: nfl_fetch.py [all | semana ...]   ·  sin argumentos baja calendario, tabla, planteles y bajas; con semanas (o
«all»), además el detalle de cada partido terminado (anotaciones, estadísticas de equipo y de jugadores). Siempre
baja los momios y el historial de los partidos de la próxima semana.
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
    reg = [g for g in games if g['game']['stage'] == 'Regular Season']
    # totales de temporada de cada jugador, por equipo: la actual (cifras que no vienen por partido) y tres anteriores (trayectoria)
    many([(f'players/statistics?team={t}&season={y}', f'pseason_{t}_{y}') for y in range(SEASON - 3, SEASON + 1) for t in teams])
    weeks = {g['game']['week'] for g in reg} if 'all' in sys.argv else {f'Week {w}' for w in sys.argv[1:]}
    ids = [g['game']['id'] for g in reg if g['game']['week'] in weeks and g['game']['status']['short'] in ('FT', 'AOT')]
    many([j for i in ids for j in ((f'games/events?id={i}', f'events_{i}'), (f'games/statistics/teams?id={i}', f'tstats_{i}'), (f'games/statistics/players?id={i}', f'pstats_{i}'))])
    # la semana que viene: momios e historial entre los dos equipos de cada partido
    pend = [g for g in reg if g['game']['status']['short'] == 'NS']; nxt = [g for g in pend if g['game']['week'] == pend[0]['game']['week']] if pend else []
    many([j for g in nxt for j in ((f"odds?game={g['game']['id']}", f"odds_{g['game']['id']}"), (f"games?h2h={g['teams']['away']['id']}-{g['teams']['home']['id']}", f"h2h_{g['teams']['away']['id']}-{g['teams']['home']['id']}"))])
    done = [g for g in reg if g['game']['status']['short'] in ('FT', 'AOT')]; lastw = [g for g in done if g['game']['week'] == done[-1]['game']['week']] if done else []          # y el historial de la última semana jugada
    many([(f"games?h2h={g['teams']['away']['id']}-{g['teams']['home']['id']}", f"h2h_{g['teams']['away']['id']}-{g['teams']['home']['id']}") for g in lastw])
    print('equipos', len(teams), 'partidos con detalle', len(ids), 'próxima semana', len(nxt), 'archivos', len(os.listdir(A)))
