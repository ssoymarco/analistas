"""Historial 2012-2024 (podio y pole de cada carrera) para la pestaña Circuito. Uso: hist.py <carpeta api>"""
import sys, time, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fetch
fetch.A = sys.argv[1].rstrip('/') + '/'
n = 0
def slow(p):
    global n
    if not os.path.exists(fetch.fn(p)):
        n += 1; time.sleep(0.28)        # ~210 llamadas por minuto, bajo el límite de 300
    return fetch.get(p)
for y in range(2024, 2011, -1):
    for r in slow(f'races?season={y}&type=Race') or []:
        if r['status'] == 'Completed':
            slow(f"rankings/races?race={r['id']}"); slow(f"rankings/startinggrid?race={r['id']}")
    print(y, n, flush=True)
