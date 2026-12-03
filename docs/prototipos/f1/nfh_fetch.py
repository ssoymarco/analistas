"""Descarga las TEMPORADAS ANTERIORES de la NFL (API-Sports, v1.american-football) a api_nfh/ (va comprimida en nfh_api.tar.gz).

Para el selector de temporadas del perfil de liga (misma pieza que en fútbol y NBA). De cada temporada anterior a la
actual baja todos los partidos (con marcador por cuarto, semana y fase) y la tabla: 2 llamadas por temporada. Una
temporada terminada no cambia, así que se baja una sola vez.

Uso: nfh_fetch.py            todo lo que falte (lo ya descargado no se vuelve a pedir)
     nfh_fetch.py cuenta     solo dice cuántas llamadas faltan, sin hacer ninguna
     nfh_fetch.py lideres    además, las estadísticas de temporada de los jugadores de cada equipo, para los líderes
                             (el proveedor las tiene desde 2022: 32 llamadas por temporada)

La cuenta de NFL es aparte de la de fútbol (7,500 llamadas al día); la primera vez son unas 35.
"""
import json, os, subprocess, sys, time
A = os.path.dirname(os.path.abspath(__file__)) + '/api_nfh/'; B = 'https://v1.american-football.api-sports.io/'
ACTUAL = 2026
os.makedirs(A, exist_ok=True)
N = [0]; SOLO_CONTAR = 'cuenta' in sys.argv

def get(path, name):
    f = A + name + '.json'
    if os.path.exists(f):
        try:
            d = json.load(open(f))
            if not d.get('errors'): return d['response']
        except Exception: pass
    if SOLO_CONTAR: N[0] += 1; return None
    for k in range(4):
        out = subprocess.run(['curl', '-s', '-m', '60', B + path], capture_output=True, text=True).stdout; N[0] += 1
        try: d = json.loads(out)
        except Exception: time.sleep(2); continue
        if d.get('errors'): print('ERR', path, d['errors'], file=sys.stderr); time.sleep(8); continue
        json.dump(d, open(f, 'w')); time.sleep(.3); return d['response']
    return None

if __name__ == '__main__':
    r = get('leagues?id=1', 'liga_1')
    años = sorted(s['year'] for s in r[0]['seasons'] if s['year'] < ACTUAL) if r else []
    for y in años:
        gs = get(f'games?league=1&season={y}', f'games_{y}')
        get(f'standings?league=1&season={y}', f'tabla_{y}')
        cov = next(s for s in r[0]['seasons'] if s['year'] == y)['coverage']
        if 'lideres' in sys.argv and cov['statistics']['season']['players'] and gs:
            for t in sorted({g['teams'][k]['id'] for g in gs if g['game']['stage'] == 'Regular Season' for k in ('home', 'away')}):
                get(f'players/statistics?team={t}&season={y}', f'pst_{y}_{t}')
    print('NFL ·', len(años), 'temporadas anteriores:', años[0] if años else '', 'a', años[-1] if años else '')
    print('llamadas', 'que faltan:' if SOLO_CONTAR else 'nuevas:', N[0])
