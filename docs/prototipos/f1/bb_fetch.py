"""Descarga béisbol (MLB, LMB y LMP) del proveedor a api_bb/ (la carpeta no va al repositorio; va comprimida en bb_api.tar.gz).

Uso: bb_fetch.py [hist] [force]
- Sin argumentos: ligas, calendario 2026 y 2027 de MLB (más pretemporada), LMB 2026, equipos, tablas, estadísticas de
  cada equipo, historial de los cruces de postemporada y la LMP 2026-27 (calendario, equipos, tabla y momios). Los
  momios se guardan además con la fecha del día (odds_22_2026_MMDD.json): el proveedor los borra a la semana.
  Las temporadas anteriores de la LMP las baja bbh_fetch.py.
- «hist»: además, todas las temporadas anteriores (MLB desde 2010, LMB desde 2008). Sirven para la probabilidad de
  ganar por entrada y para la trayectoria de cada equipo.
- «force»: vuelve a pedir lo que cambia (temporada en curso, tablas, momios).
El proveedor de béisbol solo tiene: leagues, teams, teams/statistics, standings, games, games/h2h y odds.
Respeta ~300 llamadas por minuto (plan Pro: 7,500 al día).
"""
import json, os, subprocess, sys, time
from concurrent.futures import ThreadPoolExecutor
A = os.path.dirname(os.path.abspath(__file__)) + '/api_bb/'; B = 'https://v1.baseball.api-sports.io/'
MLB, LMB, LMP, PRE = 1, 21, 22, 71; SEASON = 2026
os.makedirs(A, exist_ok=True)
def get(path, name, force=False):
    f = A + name + '.json'
    if os.path.exists(f) and not force:
        try:
            d = json.load(open(f))
            if not d.get('errors'): return d['response']
        except Exception: pass
    for k in range(4):
        out = subprocess.run(['curl', '-s', '-m', '40', B + path], capture_output=True, text=True).stdout
        try: d = json.loads(out)
        except Exception: time.sleep(2); continue
        if d.get('errors'): print('ERR', path, d['errors'], file=sys.stderr); time.sleep(8); continue
        json.dump(d, open(f, 'w')); time.sleep(.4); return d['response']
    return None
def many(jobs):
    with ThreadPoolExecutor(4) as ex: return list(ex.map(lambda j: get(*j), jobs))
if __name__ == '__main__':
    force = 'force' in sys.argv
    get('leagues', 'leagues', force)
    many([(f'games?league={l}&season={y}', f'games_{l}_{y}', force) for l, y in ((MLB, SEASON), (MLB, SEASON + 1), (LMB, SEASON), (LMB, SEASON + 1), (PRE, SEASON), (PRE, SEASON + 1), (LMP, SEASON))])
    many([(f'teams?league={l}&season={SEASON}', f'teams_{l}_{SEASON}') for l in (MLB, LMB, LMP)])
    many([(f'standings?league={l}&season={y}', f'standings_{l}_{y}', force) for l, y in ((MLB, SEASON), (MLB, SEASON - 1), (LMB, SEASON), (LMB, 2023), (LMP, SEASON))])
    for l in (MLB, LMB):
        gs = get(f'games?league={l}&season={SEASON}', f'games_{l}_{SEASON}')
        teams = sorted({g['teams'][s]['id'] for g in gs if not g['week'] for s in ('home', 'away')})
        many([(f'teams/statistics?league={l}&season={SEASON}&team={t}', f'tstats_{l}_{SEASON}_{t}', force) for t in teams])
        pairs = sorted({tuple(sorted((g['teams']['home']['id'], g['teams']['away']['id']))) for g in gs if g['week'] and g['status']['short'] == 'FT'})
        many([(f'games/h2h?h2h={a}-{b}', f'h2h_{a}-{b}') for a, b in pairs])
    get(f'odds?league={LMP}&season={SEASON}', f'odds_{LMP}_{SEASON}', True)          # el proveedor solo conserva los momios de la última semana
    import shutil; shutil.copy(A + f'odds_{LMP}_{SEASON}.json', A + f'odds_{LMP}_{SEASON}_{time.strftime("%m%d", time.gmtime())}.json')
    if 'hist' in sys.argv:
        many([(f'games?league={MLB}&season={y}', f'games_{MLB}_{y}') for y in range(2010, SEASON)] + [(f'games?league={LMB}&season={y}', f'games_{LMB}_{y}') for y in range(2008, SEASON)])
    print('archivos', len(os.listdir(A)))
