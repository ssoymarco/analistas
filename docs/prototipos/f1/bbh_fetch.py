"""Descarga las TEMPORADAS ANTERIORES de béisbol (API-Sports, v1.baseball) a api_bbh/ (va comprimida en bbh_api.tar.gz).

Para el selector de temporadas del perfil de liga (misma pieza que en los demás deportes). De MLB y LMB baja la
lista de temporadas del proveedor y, de cada una anterior a la actual, todos sus juegos y la tabla (2 llamadas por
temporada). La tabla solo existe para algunas temporadas de MLB (las demás llegan vacías y se calculan con los
juegos); donde existe sirve para comprobar el cálculo.
Una temporada terminada no cambia, así que se baja una sola vez.

Uso: bbh_fetch.py            todo lo que falte (lo ya descargado no se vuelve a pedir)
     bbh_fetch.py cuenta     solo dice cuántas llamadas faltan, sin hacer ninguna

La cuenta de béisbol es aparte de la de fútbol (7,500 llamadas al día); la primera vez son unas 70.
"""
import json, os, subprocess, sys, time
A = os.path.dirname(os.path.abspath(__file__)) + '/api_bbh/'; B = 'https://v1.baseball.api-sports.io/'; TZ = 'America/Mexico_City'
ACTUAL = 2026
LIGAS = [1, 21, 22]                            # MLB, LMB y LMP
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
        out = subprocess.run(['curl', '-s', '-m', '90', B + path], capture_output=True, text=True).stdout; N[0] += 1
        try: d = json.loads(out)
        except Exception: time.sleep(2); continue
        if d.get('errors'): print('ERR', path, d['errors'], file=sys.stderr); time.sleep(8); continue
        json.dump(d, open(f, 'w')); time.sleep(.3); return d['response']
    return None

if __name__ == '__main__':
    for lg in LIGAS:
        r = get(f'leagues?id={lg}', f'liga_{lg}')
        if not r:
            if SOLO_CONTAR: N[0] += 17
            continue
        temps = sorted(s['season'] for s in r[0]['seasons'] if s['season'] < ACTUAL)
        for y in temps: get(f'games?league={lg}&season={y}&timezone={TZ}', f'games_{lg}_{y}'); get(f'standings?league={lg}&season={y}', f'tabla_{lg}_{y}')
        print(r[0]['name'], '·', len(temps), 'temporadas anteriores:', temps[0], 'a', temps[-1])
    print('llamadas', 'que faltan:' if SOLO_CONTAR else 'nuevas:', N[0])
