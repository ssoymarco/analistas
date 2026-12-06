"""Flujo de la carrera armado solo con lecturas propias de API-Sports (sin otra fuente).
Toma una medición en vivo de la carrera (mediciones/<archivo>.tar.gz, hecha con medir.py: una copia de
`rankings/races` cada vez que cambió) y saca el lugar de cada piloto al terminar cada vuelta. Así lo hará el
servidor de la app: guardar cada lectura mientras la carrera está en vivo.
Uso: flujo_propio.py <medición.tar.gz> <id de la carrera>   (agrega o reemplaza esa carrera en proto/flow.json)"""
import json, os, sys, tarfile, re
S = os.path.dirname(os.path.abspath(__file__)); src, rid = sys.argv[1], int(sys.argv[2])
D = json.load(open(S + '/proto/data.json'))
g = next(g for g in D['G'] if any(s['id'] == rid for s in g['S'])); key = g['S'][0]['d'][:10]
total = next(s for s in g['S'] if s['id'] == rid).get('laps') or 0
reads = []
with tarfile.open(src) as t:
    for m in t.getmembers():
        h = re.search(r'(\d\d)_(\d{6})_rankings_races_race=%d\.json$' % rid, m.name)
        if h: reads.append((h.group(1) + h.group(2), json.load(t.extractfile(m))))
reads.sort()
P = {}; n = 0
for _, rows in reads:
    for r in rows:
        lap, i = r.get('laps') or 0, r['driver']['id']
        if lap < 1: continue
        n = max(n, lap); P.setdefault(i, {}).setdefault(lap, r['position'])   # primera lectura en que ya completó esa vuelta
out = {}; falt = 0
for i, laps in P.items():
    last = max(laps); row = []
    for lap in range(1, (total or n) + 1):
        if lap > last: row.append(0); continue
        if lap not in laps: falt += 1                # vuelta que no se alcanzó a ver: se queda con el lugar anterior
        row.append(laps.get(lap) or (row[-1] if row else 0))
    out[str(i)] = row
F = S + '/proto/flow.json'; fl = json.load(open(F)) if os.path.exists(F) else {}
fl[key] = {'laps': total or n, 'P': out, 'src': 'propio'}
json.dump(fl, open(F, 'w'), separators=(',', ':'))
print(key, g['n'], '·', len(reads), 'lecturas ·', n, 'vueltas ·', len(out), 'pilotos · vueltas rellenadas:', falt)
