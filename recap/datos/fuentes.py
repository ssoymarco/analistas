"""Lectura de lo que el servidor ya guarda (Firestore público, solo lectura) y de las tablas propias de la app.

No consulta al proveedor de datos: lee los documentos fb_*, bk_*, nfl_*, bb_* y f1_* que la app ya usa.
Cada documento leído se guarda en datos/cache/ para no volver a pedirlo.
"""
import json, os, re, urllib.request, urllib.parse, io, base64, hashlib

AQUI = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(AQUI, '..', '..'))
CACHE = os.path.join(AQUI, 'cache')
BASE = 'https://firestore.googleapis.com/v1/projects/analistas-8ba26/databases/(default)/documents/'


def _dec(v):
    if 'stringValue' in v: return v['stringValue']
    if 'integerValue' in v: return int(v['integerValue'])
    if 'doubleValue' in v: return v['doubleValue']
    if 'booleanValue' in v: return v['booleanValue']
    if 'nullValue' in v: return None
    if 'timestampValue' in v: return v['timestampValue']
    if 'mapValue' in v: return {k: _dec(x) for k, x in v['mapValue'].get('fields', {}).items()}
    if 'arrayValue' in v: return [_dec(x) for x in v['arrayValue'].get('values', [])]
    return None


def doc(path):
    """Documento de Firestore como diccionario, o None si no existe."""
    os.makedirs(CACHE, exist_ok=True)
    fn = os.path.join(CACHE, path.replace('/', '__') + '.json')
    if os.path.exists(fn):
        return json.load(open(fn))
    try:
        r = urllib.request.urlopen(BASE + urllib.parse.quote(path), timeout=60)
        out = {k: _dec(v) for k, v in json.load(r).get('fields', {}).items()}
    except urllib.error.HTTPError as e:
        if e.code != 404: raise
        out = None
    json.dump(out, open(fn, 'w'))
    return out


def proto(nombre):
    """Archivo de datos del prototipo común (solo lectura)."""
    return json.load(open(os.path.join(REPO, 'docs', 'prototipos', 'f1', 'proto', nombre)))


def _src(rel):
    return open(os.path.join(REPO, rel), encoding='utf-8').read()


def club_names():
    s = _src('functions/src/shared/football/clubNames.ts')
    return {m[0]: (m[1], m[2]) for m in re.findall(r"'(\d+)':\s*\['([^']+)',\s*'([^']+)'\]", s)}


def paises_es():
    s = _src('src/utils/nationalTeams.ts')
    a = s.index('const TEAMS_ES'); b = s.index('};', a)
    return dict(re.findall(r"""['"]([^'"]+)['"]:\s*'([^']+)'""", s[a:b]))


def kit_colors():
    s = _src('src/config/teamKitColors.ts')
    return {m[0]: (m[1], m[2]) for m in re.findall(r"^\s*(\d+):\s*\['(#[0-9a-fA-F]+)',\s*'(#[0-9a-fA-F]+)'\]", s, re.M)}


def bk_colors():
    s = _src('src/config/bkTeamColors.ts')
    return {m[0]: (m[1], m[2]) for m in re.findall(r"^\s*([A-Z]{2,3}):\s*\['(#[0-9a-fA-F]+)',\s*'(#[0-9a-fA-F]+)'\]", s, re.M)}


def nfl_colors():
    s = _src('src/config/nflTeamColors.ts')
    return {m[0]: (m[1], m[2]) for m in re.findall(r"'(\d+)':\s*\['(#[0-9a-fA-F]+)',\s*'(#[0-9a-fA-F]+)'\]", s)}


def bb_teams():
    """id → (nombre, apodo, siglas, color1, color2) de la tabla propia de béisbol."""
    s = _src('functions/src/shared/baseball/teams.ts')
    return {m[0]: m[1:] for m in re.findall(r"'(\d+)':\s*t\(\['([^']+)',\s*'([^']+)',\s*'([^']+)',\s*'(#[0-9a-fA-F]+)',\s*'(#[0-9a-fA-F]+)'", s)}


def imagen(url, lado=168, quitar_fondo=False):
    """Imagen pública (escudo o foto) reducida, como data URI. Se guarda en la caché."""
    from PIL import Image
    os.makedirs(CACHE, exist_ok=True)
    fn = os.path.join(CACHE, 'img_' + hashlib.md5(url.encode()).hexdigest() + '.bin')
    if not os.path.exists(fn):
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
        open(fn, 'wb').write(urllib.request.urlopen(req, timeout=60).read())
    im = Image.open(fn).convert('RGBA')
    im.thumbnail((lado, lado), Image.LANCZOS)
    b = io.BytesIO(); im.save(b, 'WEBP', quality=88, method=6)
    return 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode()
