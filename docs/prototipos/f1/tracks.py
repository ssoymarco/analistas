"""Dibuja los trazados propios: proto/tracks.json con la forma, la meta, el sentido y las curvas numeradas.
Uso: tracks.py <carpeta con bac.geojson y mvNN.json>
- Forma: catálogo abierto bacinger/f1-circuits (GeoJSON).
- Curvas, meta, sentido y orientación de pantalla: datos de la comunidad (los que usa FastF1), alineados sobre esa forma."""
import json, math, os, sys
import numpy as np
SRC = sys.argv[1].rstrip('/') + '/'; S = os.path.dirname(os.path.abspath(__file__))
MAP = {1:('au-1953',10),4:('cn-2004',49),19:('jp-1962',46),2:('bh-2002',63),29:('sa-2021',149),31:('us-2022',151),9:('ca-1978',23),
 7:('mc-1929',22),6:('es-1991',15),11:('at-1969',19),12:('gb-1948',2),15:('be-1925',7),14:('hu-1986',4),5:('nl-1948',55),16:('it-1922',39),
 103:('es-2026',None),8:('az-2016',144),62:('my-1999',None),17:('sg-2008',61),20:('us-2012',9),21:('mx-1962',65),22:('br-1940',14),
 32:('us-2023',152),30:('qa-2004',150),23:('ae-2009',70)}
geo = {f['properties']['id']: f['geometry']['coordinates'] for f in json.load(open(SRC + 'bac.geojson'))['features']}
N = 720
def resample(z, n=N):                 # lazo cerrado de complejos, n puntos a distancias iguales
    z = np.append(z, z[0]); d = np.abs(np.diff(z)); s = np.concatenate([[0], np.cumsum(d)])
    t = np.linspace(0, s[-1], n, endpoint=False)
    return np.interp(t, s, z.real) + 1j * np.interp(t, s, z.imag)
def fit(a, b):                        # mejor giro+escala+desfase de b sobre a; devuelve (error, c, desfase)
    a0, b0 = a - a.mean(), b - b.mean()
    cc = np.fft.ifft(np.fft.fft(a0) * np.conj(np.fft.fft(b0)))        # <a, b desplazado s>
    s = int(np.argmax(np.abs(cc))); c = cc[s] / (np.abs(b0) ** 2).sum()
    err = 1 - np.abs(cc[s]) ** 2 / ((np.abs(a0) ** 2).sum() * (np.abs(b0) ** 2).sum())
    return err, c, s
OFK = {1:10,4:49,19:46,31:151,9:23,7:22,6:15,11:19,12:2,15:7,14:4,5:55,16:39,103:153,8:144,62:12,17:61,20:9,21:65,22:14,32:152,30:150,23:70}
out = {}
for cid, (gid, mv) in MAP.items():
    if cid not in OFK: continue                                          # cancelados en 2026: sin vuelta de referencia
    co = np.array(geo[gid]); lat0 = math.radians(co[:, 1].mean())
    g = co[:, 0] * math.cos(lat0) - 1j * co[:, 1]                        # x al este, y hacia abajo (como en pantalla)
    if abs(g[0] - g[-1]) < 1e-9: g = g[:-1]
    of = json.load(open(f'{SRC}of{OFK[cid]}.json')); lap = np.array(of['x']) + 1j * np.array(of['y'])
    m = json.load(open(f'{SRC}mv{mv}.json')) if mv else None
    rot = np.exp(1j * math.radians(m['rotation'])) if m else 1
    best = None
    for flip in (False, True):                                           # la geografía dice cuál es la orientación real
        A = resample(np.conj(lap * rot) if flip else lap * rot)
        for r in (False, True):
            B = resample(g[::-1] if r else g); e, c, sft = fit(A, B)
            if best is None or e < best[0]: best = (e, c, sft, flip, r, A, B)
    e, c, sft, flip, rev, A, B = best
    if rev: g = g[::-1]
    z = (g - B.mean()) * c + A.mean()                                    # la forma abierta, llevada a la orientación de pantalla
    tr = lambda p: np.conj(p * rot) if flip else p * rot
    turn = 1
    if not m and np.ptp(z.imag) > np.ptp(z.real): turn = 1j              # sin orientación de referencia: acostar el trazado
    z = z * turn; size = max(np.ptp(z.real), np.ptp(z.imag))
    def proj(z, p):                                                      # punto del trazado más cercano a p: (tramo, punto, distancia)
        a_, b_ = z, np.roll(z, -1); t = np.clip(((p - a_) * np.conj(b_ - a_)).real / np.abs(b_ - a_) ** 2, 0, 1); q = a_ + t * (b_ - a_)
        j = int(np.argmin(np.abs(p - q))); return j, q[j], abs(p - q[j]), j + t[j]
    def ins(z, p): j, q, _, _ = proj(z, p); return np.insert(z, j + 1, q), j + 1
    at = lambda t: tr(complex(np.interp(t, of['t'], of['x']), np.interp(t, of['t'], of['y']))) * turn
    z, i0 = ins(z, at(0)); z = np.roll(z, -i0)                           # el lazo empieza en la meta
    if proj(z, at(of['s1']))[3] > proj(z, at(of['s1'] + of['s2']))[3]: z = np.concatenate([z[:1], z[:0:-1]])      # sentido de carrera
    z, i1 = ins(z, at(of['s1'])); z, i2 = ins(z, at(of['s1'] + of['s2'])); n = len(z)
    corners = []
    for k in (m['corners'] if m else []):
        raw = complex(k['trackPosition']['x'], k['trackPosition']['y']); p = tr(raw) * turn
        off = tr(raw + np.exp(1j * math.radians(k['angle']))) * turn - p; _, q, dist, _ = proj(z, p)
        corners.append([str(k['number']) + (k.get('letter') or ''), q if dist < size * .03 else p, off / abs(off)])
    print(cid, gid, 'error %.4f' % e, 'curvas', len(corners), 'sectores en', i1, i2, 'de', n)
    pad = 110; k = (1000 - 2 * pad) / np.ptp(z.real)                     # a un lienzo de 1000 de ancho con margen
    T = lambda p: ((p.real - z.real.min()) * k + pad, (p.imag - z.imag.min()) * k + pad)
    pts = [T(p) for p in z]; H = np.ptp(z.imag) * k + 2 * pad
    dense = resample(np.array([complex(*p) for p in pts]), 900); placed = []; C = []
    for nm, q, u in corners:                                             # etiqueta de cada curva: fuera del trazado y sin encimarse
        q = complex(*T(q)); best = None
        for dist in (56, 74, 92):
            for deg in (0, 22, -22, 45, -45, 70, -70, 100, -100, 180):
                l = q + u * np.exp(1j * math.radians(deg)) * dist
                if not (30 < l.real < 970 and 30 < l.imag < H - 30): continue
                sc = min(np.min(np.abs(dense - l)) / 44, min([abs(l - x) for x in placed] or [999]) / 56)
                if best is None or sc > best[0] + (0.15 if best[0] >= 1 else 0): best = (sc, l)
                if sc >= 1: break
            if best and best[0] >= 1: break
        l = best[1] if best else q + u * 56; placed.append(l); C.append([nm, round(q.real, 1), round(q.imag, 1), round(l.real, 1), round(l.imag, 1)])
    seg = []                                                             # Catmull-Rom cerrado → curvas Bézier suaves
    for i in range(n):
        p0, p1, p2, p3 = pts[i - 1], pts[i], pts[(i + 1) % n], pts[(i + 2) % n]
        seg.append('C%.1f %.1f %.1f %.1f %.1f %.1f' % (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]))
    part = lambda a, b: 'M%.1f %.1f' % pts[a] + ''.join(seg[a:b])
    ang = math.degrees(math.atan2(pts[1][1] - pts[0][1], pts[1][0] - pts[0][0]))
    out[cid] = {'w': 1000, 'h': round(H), 'd': [part(0, i1), part(i1, i2), part(i2, n)], 's': [round(pts[0][0], 1), round(pts[0][1], 1), round(ang)], 'c': C}
json.dump(out, open(S + '/proto/tracks.json', 'w'), separators=(',', ':'))
print('tracks.json', os.path.getsize(S + '/proto/tracks.json'))
