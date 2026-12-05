"""Convierte la medición en vivo de un partido de NFL (nfl_medir.py) en el partido reproducible del prototipo.

Uso: nfl_vivo.py [informe]
Lee mediciones/nfl_<id>/ (o, si no está la carpeta, mediciones/nfl_<id>.tar.gz) y agrega a proto/nfl.json la clave L:
  L[id] = {K: nombres de las cifras de equipo, R: lecturas, E: anotaciones tal como fueron llegando, PK/PS: jugadores}
  - R: [hora, estado, segundos que quedan en el cuarto, puntos visita, puntos local, cuartos visita, cuartos local,
        cifras visita, cifras local]. Una fila cada vez que cambió el reloj, el marcador o una estadística. Los cuartos
        siempre suman el total (el proveedor sube primero el total y después la casilla).
  - E: [hora, lista completa de anotaciones] cada vez que cambió (así se reproducen también las correcciones).
  - PS: [hora, {equipo: {grupo: [[jugador, cifras…]]}}], una foto cada ~3 minutos y la última.
Con «informe» imprime además cada cuánto actualizó el proveedor cada cosa. nfl_prep.py lo llama al final.
"""
import datetime, glob, json, os, re, statistics, sys, tarfile, tempfile
S = os.path.dirname(os.path.abspath(__file__)); M = S + '/mediciones/'
num = lambda v: None if v is None else (int(v) if re.fullmatch(r'-?\d+', str(v)) else float(v) if re.fullmatch(r'-?\d+\.\d+', str(v)) else v)
utc = lambda t: datetime.datetime.fromtimestamp(t, datetime.timezone.utc).replace(tzinfo=None)
def frac(s):
    p = re.split(r'[-/]', str(s or '0-0')); return [int(p[0] or 0), int(p[1] or 0)] if len(p) > 1 else [0, 0]
def secs(s):
    try: m, c = str(s or '0:00').split(':'); return int(m) * 60 + int(c)
    except Exception: return None
K = ['fd', 'fdp', 'fdr', 'fdx', 'c3', 'a3', 'c4', 'a4', 'pl', 'yd', 'ypp', 'dr', 'py', 'pc', 'pa', 'ypa', 'itn', 'skr', 'sky', 'ry', 'rn', 'ypr', 'rzm', 'rza', 'pn', 'pny', 'to', 'fl', 'toi', 'pos', 'int', 'fr', 'sk', 'sf', 'itd']
def flat(s):
    f = s['first_downs']; c3 = frac(f['third_down_efficiency']); c4 = frac(f['fourth_down_efficiency']); p = s['passing']; ca = frac(p['comp_att']); sk = frac(p['sacks_yards_lost'])
    rz = frac(s['red_zone']['made_att']); pn = frac(s['penalties']['total']); t = s['turnovers']
    return [f['total'], f['passing'], f['rushing'], f['from_penalties'], c3[0], c3[1], c4[0], c4[1], s['plays']['total'], s['yards']['total'], num(s['yards']['yards_per_play']), int(s['yards']['total_drives'] or 0),
            p['total'], ca[0], ca[1], num(p['yards_per_pass']), p['interceptions_thrown'], sk[0], sk[1], s['rushings']['total'], s['rushings']['attempts'], num(s['rushings']['yards_per_rush']), rz[0], rz[1], pn[0], pn[1],
            t['total'], t['lost_fumbles'], t['interceptions'], secs(s['posession']['total']) or 0, s['interceptions']['total'], s['fumbles_recovered']['total'], s['sacks']['total'], s['safeties']['total'], s['int_touchdowns']['total']]
def folder(gid):
    d = f'{M}nfl_{gid}/'
    if os.path.isdir(d): return d
    tmp = tempfile.mkdtemp(); tarfile.open(f'{M}nfl_{gid}.tar.gz').extractall(tmp, filter='data'); return f'{tmp}/nfl_{gid}/'
def stamp(name):                               # «04_012116_games_id21692.json» → hora UTC en segundos (la medición fue el 3 y 4 de diciembre de 2026)
    d, h = name[:2], name[3:9]; return int(datetime.datetime(2026, 12, int(d), int(h[:2]), int(h[2:4]), int(h[4:]), tzinfo=datetime.timezone.utc).timestamp())
def build(gid, N, informe=False):
    d = folder(gid); files = sorted(os.path.basename(f) for f in glob.glob(d + '*.json')); g = next(x for x in N['G'] if x['id'] == gid); A, H = g['a'], g['h']
    seq = []
    for f in files:
        kind = 'pl' if '_games_statistics_players_' in f else 'ts' if '_games_statistics_teams_' in f else 'ev' if '_games_events_' in f else 'inj' if '_injuries_' in f else 'odds' if '_odds_' in f else 'g'
        seq.append((stamp(f), kind, f))
    R, E, PSall, cur, ts = [], [], [], None, None; chg = {'g': [], 'score': [], 'ts': [], 'ev': [], 'pl': []}; inj = []
    for t, kind, f in seq:
        r = json.load(open(d + f))
        if kind == 'inj': inj.append((t, f, len(r), sum('Inactive' in (x['description'] or '') for x in r))); continue
        if kind == 'odds' or not r: continue
        if kind == 'g':
            x = r[0]; st = x['game']['status']['short']
            if st == 'NS': continue
            sc = x['scores']; q = lambda s: [sc[s][k] for k in ('quarter_1', 'quarter_2', 'quarter_3', 'quarter_4', 'overtime')]
            new = [st, secs(x['game']['status']['timer']), sc['away']['total'] or 0, sc['home']['total'] or 0, q('away'), q('home')]
            if cur and abs(new[2] + new[3] - cur[2] - cur[3]) > 1: chg['score'].append(t)          # el punto extra llega aparte y no trae anotación nueva
            cur = new; chg['g'].append(t)
        elif kind == 'ts':
            by = {x['team']['id']: flat(x['statistics']) for x in r}
            if A in by and H in by: ts = [by[A], by[H]]; chg['ts'].append(t)
        elif kind == 'ev':
            evs = [[e['quarter'], e['minute'], e['team']['id'], (e['player'] or {}).get('id'), e['type'], e['comment'], e['score']['home'], e['score']['away']] for e in r]
            for e in r:
                p = e['player'] or {}
                if p.get('id') and str(p['id']) not in N['P']: N['P'][str(p['id'])] = {'n': p['name'], 't': e['team']['id']}
            if not E or E[-1][1] != evs: E.append([t, evs]); chg['ev'].append(t)
            continue
        elif kind == 'pl':
            snap = {}
            for tm in r:
                grp = snap[tm['team']['id']] = {}
                for gr in tm['groups']:
                    grp[gr['name']] = [[p['player']['id'], {s['name']: num(s['value']) for s in p['statistics'] if s['value'] is not None}] for p in gr['players']]
                    for p in gr['players']:
                        if str(p['player']['id']) not in N['P']: N['P'][str(p['player']['id'])] = {'n': p['player']['name'], 't': tm['team']['id']}
            PSall.append([t, snap]); chg['pl'].append(t); continue
        if cur and ts: R.append([t] + cur + ts)
        elif cur: R.append([t] + cur + [[0] * len(K), [0] * len(K)])
    # cuartos: se recortan a los jugados y los que aún no tienen valor valen 0
    QI = {'Q1': 1, 'Q2': 2, 'HT': 2, 'Q3': 3, 'Q4': 4, 'OT': 5, 'FT': 4, 'AOT': 5}
    for r in R:
        n = QI.get(r[1], 4)
        for k in (5, 6):
            r[k] = [v or 0 for v in r[k][:n]]; r[k] += [0] * (n - len(r[k]))
            r[k][-1] += r[k - 2] - sum(r[k])          # el total sube antes que la casilla del cuarto (un touchdown entra como 6 y su casilla espera al extra): lo que falta va al cuarto en curso
    # fotos de jugadores: una cada ~3 min, la última de cada cuarto y la final
    PS, lastt = [], 0; qend = set()
    for i, (t, snap) in enumerate(PSall):
        st = next((r[1] for r in reversed(R) if r[0] <= t), 'Q1'); nxt = next((r[1] for r in R if r[0] > t), st)
        if t - lastt >= 180 or i == len(PSall) - 1 or (nxt != st and st not in qend): PS.append([t, snap]); lastt = t; qend.add(st) if nxt != st else None
    PK = {}
    for _, snap in PS:
        for grp in snap.values():
            for name, rows in grp.items():
                ks = PK.setdefault(name, [])
                for _, v in rows:
                    for k in v:
                        if k not in ks: ks.append(k)
    PSc = [[t, {tid: {name: [[pid] + [v.get(k) for k in PK[name]] for pid, v in rows] for name, rows in grp.items()} for tid, grp in snap.items()}] for t, snap in PS]
    N.setdefault('L', {})[str(gid)] = {'K': K, 'R': R, 'E': E, 'PK': PK, 'PS': PSc}
    if informe:
        gap = lambda l: [b - a for a, b in zip(l, l[1:])]; med = lambda l: f'{statistics.median(l):.0f} s (máx. {max(l)} s)' if l else '—'
        live = [r for r in R if r[1] not in ('HT', 'FT', 'AOT')]
        print('lecturas', len(R), '· estados', sorted({r[1] for r in R}), '· primera', utc(R[0][0]), '· última', utc(R[-1][0]), R[-1][1], f'{R[-1][3]}-{R[-1][4]}')
        tl = [r[0] for r in live]
        print('reloj y marcador: cambio cada', med(gap([t for t in chg['g'] if t in set(tl)])))
        print('estadísticas de equipo: cambio cada', med(gap(chg['ts'])), '·', len(chg['ts']), 'cambios')
        print('jugadores: cambio cada', med(gap(chg['pl'])), '·', len(chg['pl']), 'cambios')
        print('anotaciones:', len(chg['ev']), 'versiones de la lista ·', len(E[-1][1]) if E else 0, 'anotaciones')
        for t in chg['score']:                # retraso entre el marcador y la lista de anotaciones
            ev = next((x for x in chg['ev'] if x >= t - 5), None); print('  marcador cambió', utc(t).strftime('%H:%M:%S'), '· anotación en la lista', f'{ev - t:+d} s' if ev else 'no llegó')
        for t, f, n, ina in inj: print('  bajas', utc(t).strftime('%d %H:%M:%S'), f.split('_')[-1], n, 'filas ·', ina, 'inactivos')
    return len(R)
if __name__ == '__main__':
    N = json.load(open(S + '/proto/nfl.json')); n = 0
    for f in sorted(glob.glob(M + 'nfl_*.tar.gz')): n += build(int(re.search(r'nfl_(\d+)', f).group(1)), N, 'informe' in sys.argv)
    json.dump(N, open(S + '/proto/nfl.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    print('partidos medidos', len(N.get('L', {})), '· lecturas', n, '· nfl.json', os.path.getsize(S + '/proto/nfl.json') // 1024, 'KB')
