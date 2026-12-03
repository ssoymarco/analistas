"""Descarga las TEMPORADAS ANTERIORES de Fórmula 1 (API-Sports, v1.formula-1) a api_f1h/ (va comprimida en f1h_api.tar.gz).

Para el selector de temporadas del campeonato (misma pieza que en los demás deportes). De cada temporada anterior a
la actual baja el campeonato de pilotos, el de constructores y el calendario de carreras (3 llamadas), y de cada
carrera corrida su clasificación final y su parrilla de salida (2 llamadas por carrera): unas 45 por temporada.
Una temporada terminada no cambia, así que se baja una sola vez.

Uso: f1h_fetch.py            todo lo que falte (lo ya descargado no se vuelve a pedir)
     f1h_fetch.py cuenta     solo dice cuántas llamadas faltan, sin hacer ninguna

La cuenta de Fórmula 1 es aparte de la de fútbol (7,500 llamadas al día); la primera vez son unas 640.
"""
import json, os, subprocess, sys, time
A = os.path.dirname(os.path.abspath(__file__)) + '/api_f1h/'; B = 'https://v1.formula-1.api-sports.io/'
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
    temps = [y for y in (get('seasons', 'seasons') or []) if y < ACTUAL]
    for y in temps:
        get(f'rankings/drivers?season={y}', f'rd_{y}'); get(f'rankings/teams?season={y}', f'rt_{y}')
        carreras = get(f'races?season={y}&type=Race', f'races_{y}')
        if carreras is None: N[0] += 42; continue
        for r in carreras:
            if r['status'] != 'Completed': continue
            get(f"rankings/races?race={r['id']}", f"res_{r['id']}"); get(f"rankings/startinggrid?race={r['id']}", f"grid_{r['id']}")
        print(y, len(carreras), 'carreras', flush=True)
    print('llamadas', 'que faltan:' if SOLO_CONTAR else 'nuevas:', N[0])
