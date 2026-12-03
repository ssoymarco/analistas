"""Arma las TEMPORADAS ANTERIORES de Fórmula 1 para el selector del campeonato: proto/f1h.json (índice) y
proto/f1h_<año>.json (una por temporada, se pide hasta que alguien la elige). Lee api_f1h/ (f1h_fetch.py; si falta,
descomprime f1h_api.tar.gz).

Lo que da el proveedor y lo que se pone aquí:
- Campeonato de pilotos y de constructores: tal cual (lugar y puntos). Victorias y podios se cuentan con las
  carreras y las victorias se comprueban contra las de su tabla (cuadran en las 14 temporadas).
- Nombre del equipo: el proveedor da el de HOY para cada número (Toro Rosso de 2015 sale como «Racing Bulls»,
  Renault de 2018 como «Alpine»). La tabla ERA pone el nombre y el color de cada época. El logo solo se usa cuando el
  equipo se llamaba como hoy; si no, van sus iniciales.
- Gran Premio: nombre, bandera y ciudad en español (tabla GP). El proveedor usa el mismo número para el Gran Premio
  de Europa (Valencia 2012 y Bakú 2016) y para el de Azerbaiyán: se distingue por circuito y año.
- «Largó primero»: sale de la parrilla de salida, que ya trae las sanciones; no siempre es quien hizo la pole.
- Carreras canceladas o pospuestas (2020 a 2023): se descartan.
- Tres resultados de 2020 llegan sin piloto (suplentes en Sakhir y Abu Dabi): no se muestran.
"""
import collections, datetime, json, os, re, tarfile
S = os.path.dirname(os.path.abspath(__file__)); A = S + '/api_f1h/'; OUT = S + '/proto/'
if not os.path.exists(A + 'seasons.json'): tarfile.open(S + '/f1h_api.tar.gz').extractall(S)
L = lambda n: json.load(open(A + n + '.json'))['response']
HOY = json.load(open(OUT + 'data.json'))                       # equipos y pilotos de 2026: de ahí salen el color y si hay logo

# Equipo por época: número del proveedor → [(desde, hasta, nombre, color o None = el de hoy)]
ERA = {1: [(2012, 2099, 'Red Bull', None)], 2: [(2012, 2099, 'McLaren', None)], 3: [(2012, 2099, 'Ferrari', None)], 5: [(2012, 2099, 'Mercedes', None)],
       12: [(2012, 2099, 'Williams', None)], 14: [(2016, 2099, 'Haas', None)],
       4: [(2012, 2016, 'Force India', '#FF8A1F'), (2017, 2018, 'Force India', '#F596C8')], 6: [(2012, 2015, 'Lotus', '#B6985A')], 8: [(2012, 2018, 'Sauber', '#5B7FA6')],
       7: [(2012, 2019, 'Toro Rosso', '#469BFF'), (2020, 2023, 'AlphaTauri', '#5E8FAA'), (2024, 2024, 'RB', '#6692FF'), (2025, 2099, 'Racing Bulls', None)],
       9: [(2012, 2014, 'Marussia', '#D4213A'), (2015, 2015, 'Manor Marussia', '#D4213A')], 16: [(2016, 2016, 'Manor', '#2D6FD2')],
       10: [(2012, 2014, 'Caterham', '#2E9E5B')], 11: [(2012, 2012, 'HRT', '#B08D57')],
       13: [(2016, 2020, 'Renault', '#E8C400'), (2021, 2099, 'Alpine', None)], 17: [(2019, 2020, 'Racing Point', '#F596C8'), (2021, 2099, 'Aston Martin', None)],
       18: [(2019, 2023, 'Alfa Romeo', '#B12039'), (2024, 2025, 'Kick Sauber', '#52E252')]}
# Gran Premio: número del proveedor → (nombre corto, bandera, ciudad)
GP = {1: ('Australia', '🇦🇺', 'Melbourne'), 2: ('Baréin', '🇧🇭', 'Sakhir'), 4: ('China', '🇨🇳', 'Shanghái'), 6: ('España', '🇪🇸', 'Barcelona'), 7: ('Mónaco', '🇲🇨', 'Montecarlo'),
      9: ('Canadá', '🇨🇦', 'Montreal'), 12: ('Gran Bretaña', '🇬🇧', 'Silverstone'), 13: ('Alemania', '🇩🇪', 'Hockenheim'), 14: ('Hungría', '🇭🇺', 'Budapest'),
      15: ('Bélgica', '🇧🇪', 'Spa-Francorchamps'), 16: ('Italia', '🇮🇹', 'Monza'), 17: ('Singapur', '🇸🇬', 'Marina Bay'), 19: ('Japón', '🇯🇵', 'Suzuka'),
      20: ('Estados Unidos', '🇺🇸', 'Austin'), 22: ('Brasil', '🇧🇷', 'São Paulo'), 23: ('Abu Dabi', '🇦🇪', 'Yas Marina'), 94: ('Malasia', '🇲🇾', 'Sepang'),
      8: ('Azerbaiyán', '🇦🇿', 'Bakú'), 214: ('Corea', '🇰🇷', 'Yeongam'), 215: ('India', '🇮🇳', 'Nueva Delhi'), 11: ('Austria', '🇦🇹', 'Spielberg'), 18: ('Rusia', '🇷🇺', 'Sochi'),
      21: ('México', '🇲🇽', 'Ciudad de México'), 10: ('Francia', '🇫🇷', 'Le Castellet'), 24: ('Portugal', '🇵🇹', 'Portimão'), 25: ('Estiria', '🇦🇹', 'Spielberg'),
      26: ('70.º Aniversario', '🇬🇧', 'Silverstone'), 27: ('Toscana', '🇮🇹', 'Mugello'), 28: ('Eifel', '🇩🇪', 'Nürburgring'), 29: ('Emilia-Romaña', '🇮🇹', 'Imola'),
      30: ('Turquía', '🇹🇷', 'Estambul'), 31: ('Sakhir', '🇧🇭', 'Sakhir'), 5: ('Países Bajos', '🇳🇱', 'Zandvoort'), 32: ('Arabia Saudita', '🇸🇦', 'Yeda'),
      33: ('Qatar', '🇶🇦', 'Lusail'), 34: ('Miami', '🇺🇸', 'Miami'), 35: ('Las Vegas', '🇺🇸', 'Las Vegas')}
FULL = {34: 'Gran Premio de Miami', 35: 'Gran Premio de Las Vegas', 20: 'Gran Premio de Estados Unidos', 5: 'Gran Premio de los Países Bajos', 26: 'Gran Premio del 70.º Aniversario',
        27: 'Gran Premio de la Toscana', 28: 'Gran Premio de Eifel', 29: 'Gran Premio de Emilia-Romaña', 214: 'Gran Premio de Corea', 215: 'Gran Premio de la India', 25: 'Gran Premio de Estiria'}
FUERA = {'DNF': 'Abandonó', 'Retired': 'Abandonó', 'DNS': 'No salió', 'DSQ': 'Descalificado', 'Accident': 'Accidente', 'Collision': 'Choque', 'Accident damage': 'Daños por accidente',
         'Collision damage': 'Daños por choque', 'Engine': 'Motor', 'Brakes': 'Frenos', 'Gearbox': 'Caja de cambios', 'Suspension': 'Suspensión', 'Technical Problem': 'Falla técnica',
         'Technical Issue': 'Falla técnica', 'Power unit': 'Unidad de potencia', 'Power Unit': 'Unidad de potencia', 'Hydraulics': 'Hidráulica', 'Exhaust': 'Escape',
         'Electrical': 'Falla eléctrica', 'Electronics': 'Electrónica', 'Spin': 'Trompo', 'Spun off': 'Trompo', 'ERS': 'Sistema híbrido', 'Wheel': 'Rueda', 'Oil pressure': 'Presión de aceite',
         'Oil leak': 'Fuga de aceite', 'Steering': 'Dirección', 'Transmission': 'Transmisión', 'Fuel pressure': 'Presión de combustible', 'Injury': 'Lesión', 'Puncture': 'Pinchazo',
         'Turbo': 'Turbo', 'Water pressure': 'Presión de agua', 'Water leak': 'Fuga de agua', 'Overheating': 'Sobrecalentamiento', 'Withdrew': 'Se retiró', 'Illness': 'Enfermedad',
         'Clutch': 'Embrague', 'Battery': 'Batería', 'Driveshaft': 'Semieje', 'Fuel system': 'Sistema de combustible', 'Tyre': 'Neumático', 'Vibrations': 'Vibraciones',
         'Alternator': 'Alternador', 'Throttle': 'Acelerador', 'Out of fuel': 'Sin combustible', 'Damage': 'Daños', 'Debris': 'Restos en pista', 'Fuel leak': 'Fuga de combustible',
         'Mechanical': 'Falla mecánica', 'Undertray': 'Daños en el piso', 'Radiator': 'Radiador', 'Rear wing': 'Alerón trasero', 'Front wing': 'Alerón delantero', 'Wheel nut': 'Tuerca de rueda',
         'Differential': 'Diferencial', 'Cooling system': 'Enfriamiento', 'Excluded': 'Excluido', 'Disqualified': 'Descalificado', 'Did not start': 'No salió', 'Not classified': 'No clasificado',
         'DQ': 'Descalificado', 'FuelSystem': 'Sistema de combustible', 'Engine problem': 'Motor', 'Thecnical Problem': 'Falla técnica', 'Broken Suspension': 'Suspensión',
         'Gearbox Problem': 'Caja de cambios', 'Fuel pump': 'Bomba de combustible', 'Energy storage syste': 'Sistema híbrido', 'Drive train': 'Transmisión', 'Suspension damage': 'Suspensión',
         'Ignition': 'Encendido', 'Cooling': 'Enfriamiento', 'Power box': 'Falla eléctrica', 'Wiring loom': 'Falla eléctrica', 'Puncture damage': 'Pinchazo',
         'Exhaust/differential': 'Escape', 'Steering damage': 'Dirección', 'Technical': 'Falla técnica'}
FUERA = {k.lower(): v for k, v in FUERA.items()}
SIN = collections.Counter()

def num(t, y): return 18 if t == 8 and y >= 2019 else 9 if t == 16 and y == 2015 else t          # el proveedor mezcla dos números del mismo equipo en 2015 y 2024

def pts(p):          # en 2021 (medios puntos en Bélgica) llegan como texto: '395.5'
    p = float(p or 0); return int(p) if p == int(p) else p

def equipo(t, y):
    for a, b, n, c in ERA[t]:
        if a <= y <= b:
            hoy = HOY['T'].get(str(t)); igual = bool(hoy) and c is None
            return [n, c or hoy['c'], 1 if igual else 0]
    raise KeyError((t, y))

def estado(x):
    """(lugar o 0 si no se clasificó, texto)"""
    t = (x['time'] or '').strip(); p = x['position'] or 0
    if p == 1: return 1, t
    m = re.fullmatch(r'\+?\s*(\d+)\s*laps?\s*', t, re.I) or re.fullmatch(r'(\d+) Lap\1 Lap', t)
    if m: return p, f"+{m.group(1)} {'vuelta' if m.group(1) == '1' else 'vueltas'}"
    if re.fullmatch(r'\+?[\d:.]+s?', t): return p, ('+' + t.lstrip('+').rstrip('s')).replace('.', '.')
    if not t: return p, ''
    if t.lower() not in FUERA: SIN[t] += 1
    return 0, FUERA.get(t.lower(), 'Abandonó')

def temporada(y):
    R = sorted([r for r in L(f'races_{y}') if r['status'] == 'Completed'], key=lambda r: r['date'])
    rd, rt = L(f'rd_{y}'), L(f'rt_{y}'); D = {}; T = {}; G = []; wins = collections.Counter(); pods = collections.Counter(); tw = collections.Counter(); tp = collections.Counter(); ult = {}
    def piloto(d):
        if d['id'] is None: return
        ap = (d['name'] or '?').split()[-1]; hoy = HOY['D'].get(str(d['id']))
        D.setdefault(d['id'], [d['name'], hoy['s'] if hoy else ap, d['abbr'] or (hoy['a'] if hoy else ap[:3].upper()), 1 if hoy and hoy.get('img') else 0])
    for n, r in enumerate(R):
        c = r['competition']['id']; nom, fl, city = GP[c]
        if c == 8 and 'Valencia' in r['circuit']['name']: nom, fl, city = 'Europa', '🇪🇸', 'Valencia'
        elif c == 8 and y == 2016: nom = 'Europa'
        full = 'Gran Premio de Europa' if nom == 'Europa' else FULL.get(c, 'Gran Premio de ' + nom)
        res = []
        for x in L(f"res_{r['id']}"):
            if x['driver']['id'] is None: continue
            piloto(x['driver']); t = num(x['team']['id'], y); T.setdefault(t, equipo(t, y)); p, tx = estado(x); ult[x['driver']['id']] = t
            res.append([x['driver']['id'], t, p, tx, x['laps'] or 0, int(x['grid']) if str(x['grid'] or '').isdigit() else 0])
        res.sort(key=lambda a: (a[2] == 0, a[2] if a[2] else -a[4]))
        assert res and res[0][2] == 1, (y, r['id'])
        wins[res[0][0]] += 1; tw[res[0][1]] += 1
        for a in res[:3]: pods[a[0]] += 1; tp[a[1]] += 1
        grid = L(f"grid_{r['id']}") or []; g1 = next((x['driver']['id'] for x in grid if x['position'] == 1), None) or next((a[0] for a in res if a[5] == 1), None)
        fl_ = r.get('fastest_lap') or {}; fd = (fl_.get('driver') or {}).get('id')
        ts = int(datetime.datetime.fromisoformat(r['date']).timestamp())
        G.append([r['id'], ts, nom, full, fl, city, r['circuit']['name'], r['laps']['total'] or 0, [fd, fl_.get('time')] if fd in D else None, g1 if g1 in D else None, res])
    RD = []
    for d in rd:
        piloto(d['driver']); t = num(d['team']['id'], y) if d['team']['id'] else ult[d['driver']['id']]; T.setdefault(t, equipo(t, y))          # sin equipo en la tabla: el último con el que corrió
        assert (d['wins'] or 0) == wins.get(d['driver']['id'], 0), (y, d['driver']['name'], d['wins'], wins.get(d['driver']['id']))
        RD.append([d['driver']['id'], t, pts(d['points']), wins.get(d['driver']['id'], 0), pods.get(d['driver']['id'], 0)])
    RT = [[t['team']['id'], pts(t['points']), tw.get(t['team']['id'], 0), tp.get(t['team']['id'], 0)] for t in rt]
    for t in RT:
        T.setdefault(t[0], equipo(t[0], y)); suma = sum(r[2] for r in RD if r[1] == t[0])
        if suma - t[1] == 0.5: t[1] = suma          # 2021: la tabla de constructores llega sin los medios puntos de Bélgica; se toma la suma de sus pilotos
    assert sum(wins.values()) == len(G)
    d = {'y': y, 'T': T, 'D': D, 'RD': RD, 'RT': RT, 'G': G}
    json.dump(d, open(OUT + f'f1h_{y}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    cd, ct = RD[0], RT[0]
    return [y, str(y), cd[0], D[cd[0]][0], T[cd[1]][1], T[ct[0]][0]], len(G), os.path.getsize(OUT + f'f1h_{y}.json')

if __name__ == '__main__':
    idx = [[None, str(HOY['season']), None, None, None, None]]; tot = 0
    for y in sorted((s for s in L('seasons') if s < HOY['season']), reverse=True):
        e, n, kb = temporada(y); idx.append(e); tot += n; print(y, e[3], '·', e[5], '·', n, 'carreras', kb // 1024, 'KB')
    json.dump({'f1': idx}, open(OUT + 'f1h.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    print('temporadas', len(idx) - 1, 'carreras', tot); print('estados sin traducir:', dict(SIN) or 'ninguno')
