"""Descarga las TEMPORADAS ANTERIORES de básquetbol (API-Sports, v1.basketball) a api_bkh/ (va comprimida en bkh_api.tar.gz).

Para el selector de temporadas del perfil de liga (misma pieza que en fútbol). De la NBA baja la lista de temporadas
del proveedor y, de cada una anterior a la actual, todos los partidos (con marcador por cuarto y ronda) y la tabla:
2 llamadas por temporada. Una temporada terminada no cambia, así que se baja una sola vez.
El proveedor no da líderes por temporada: solo las estadísticas de jugadores partido por partido (unas 1,300
llamadas por temporada), que no se bajan.

Uso: bkh_fetch.py            todo lo que falte (lo ya descargado no se vuelve a pedir)
     bkh_fetch.py cuenta     solo dice cuántas llamadas faltan, sin hacer ninguna

La cuenta de básquetbol es aparte de la de fútbol (7,500 llamadas al día); la primera vez son unas 40.
De la NBA Cup (ligas 404 y 422 del proveedor) se bajan las eliminatorias de cada año: 3 llamadas.
"""
import json, os, subprocess, sys, time
A = os.path.dirname(os.path.abspath(__file__)) + '/api_bkh/'; B = 'https://v1.basketball.api-sports.io/'; TZ = 'America/Mexico_City'
ACTUAL = '2026-2027'
LIGAS = [12]                                   # NBA. La LNBP (63) se agrega cuando tenga perfil de liga en el prototipo.
CUP = [(404, 2023, '2023-2024'), (422, 2024, '2024-2025'), (422, 2025, '2025-2026')]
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
    for lg in LIGAS:
        r = get(f'leagues?id={lg}', f'liga_{lg}')
        if not r:
            if SOLO_CONTAR: N[0] += 18 * 2
            continue
        temps = sorted(s['season'] for s in r[0]['seasons'] if str(s['season']) < ACTUAL)
        for s in temps:
            get(f'games?league={lg}&season={s}&timezone={TZ}', f'games_{lg}_{s}')
            get(f'standings?league={lg}&season={s}', f'tabla_{lg}_{s}')
        if lg == 12:                             # eliminatorias de la NBA Cup: el proveedor las guarda en otra liga (cuartos y semis cuentan para la tabla)
            for cl, y, s in CUP: get(f'games?league={cl}&season={y}&timezone={TZ}', f'cup_{s}')
        print(r[0]['name'], '·', len(temps), 'temporadas anteriores:', temps[0], 'a', temps[-1])
    print('llamadas', 'que faltan:' if SOLO_CONTAR else 'nuevas:', N[0])
