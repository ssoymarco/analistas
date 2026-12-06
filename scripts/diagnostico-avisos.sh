#!/bin/bash
# Diagnóstico de avisos y de la pantalla de bloqueo (Live Activities) de la Beta.
# Lo corre el dueño en su Mac. NO cambia nada en el servidor: solo lee, y manda UN aviso de
# prueba al teléfono que usó la Beta más recientemente («Prueba de avisos de Analistas Beta»).
#
#   scripts/diagnostico-avisos.sh                      # los tres partidos del 5-dic-2026
#   scripts/diagnostico-avisos.sh 1557503 1570482      # otros partidos (ids de fb_matches)
#   SIN_PRUEBA=1 scripts/diagnostico-avisos.sh         # sin mandar el aviso de prueba
#
# Qué junta (y copia al portapapeles para pegarlo en la conversación; sin claves ni tokens completos):
#   1. Los teléfonos registrados para la pantalla de bloqueo (laDevices): si tienen token de avisos,
#      token de arranque, qué siguen.
#   2. Los registros de las tarjetas de esos partidos (liveActivities): si llegó el token de cada
#      tarjeta, si el servidor logró entregar algo (lastState), si se cerraron.
#   3. Lo que resolvió el servidor para arrancarlas solas (la_auto).
#   4. La bitácora del servidor de fútbol: a qué hora detectó cada jugada de esos partidos, y los
#      errores de envío con su código.
#   5. A qué temas de avisos está suscrito el teléfono, y el resultado del aviso de prueba.
#
# Requiere gcloud con la sesión del proyecto analistas-8ba26 (la misma de lista-participantes.sh).
set -uo pipefail
cd "$(dirname "$0")/.."

PROJECT=analistas-8ba26
if ! command -v gcloud >/dev/null 2>&1; then
  echo "Falta «gcloud» en esta Mac. Avísale a Claude: hay otra forma de sacar la bitácora." >&2
  exit 1
fi
TOKEN=$(gcloud auth print-access-token 2>/dev/null)
if [ -z "$TOKEN" ]; then
  echo "gcloud no tiene sesión. Corre: gcloud auth login   (y vuelve a correr este comando)" >&2
  exit 1
fi

IDS="${*:-1557503 1570482 1557499}"
SINCE="${DESDE:-$(date -u -v-14H +%Y-%m-%dT%H:%M:%SZ 2>/dev/null || date -u -d '14 hours ago' +%Y-%m-%dT%H:%M:%SZ)}"
TMP="${TMPDIR:-/tmp}"
OUT="$(mktemp "$TMP/diagnostico-avisos.XXXXXX")"
LOGS1="$(mktemp "$TMP/diag-logs1.XXXXXX")"
LOGS2="$(mktemp "$TMP/diag-logs2.XXXXXX")"

MATCH_FILTER=""
for id in $IDS; do MATCH_FILTER="${MATCH_FILTER:+$MATCH_FILTER OR }jsonPayload.matchId=\"$id\" OR jsonPayload.key=\"$id\""; done

echo "Leyendo la bitácora del servidor (tarda un poco)…" >&2
gcloud logging read \
  "resource.labels.service_name=\"fbpolllive\" AND timestamp>=\"$SINCE\" AND ($MATCH_FILTER) AND NOT jsonPayload.message:\"liveActivities\" AND NOT textPayload:\"liveActivities\"" \
  --project "$PROJECT" --limit 600 --format json > "$LOGS1" 2>/dev/null || echo "[]" > "$LOGS1"
gcloud logging read \
  "resource.labels.service_name=\"fbpolllive\" AND timestamp>=\"$SINCE\" AND (severity>=WARNING OR jsonPayload.message:\"liveActivities\" OR textPayload:\"liveActivities\" OR jsonPayload.message:\"la auto\" OR textPayload:\"la auto\" OR jsonPayload.message:\"fbPollLive: done\")" \
  --project "$PROJECT" --limit 4000 --format json > "$LOGS2" 2>/dev/null || echo "[]" > "$LOGS2"

python3 - "$TOKEN" "$PROJECT" "$LOGS1" "$LOGS2" "${SIN_PRUEBA:-}" $IDS > "$OUT" <<'PY'
import json, sys, urllib.request, urllib.error, collections, datetime

token, project, logs1, logs2, no_test = sys.argv[1:6]
ids = sys.argv[6:]
BASE = f"https://firestore.googleapis.com/v1/projects/{project}/databases/(default)/documents"
H = {"Authorization": f"Bearer {token}", "Content-Type": "application/json", "x-goog-user-project": project}

def http(url, data=None, headers=None, method=None):
    req = urllib.request.Request(url, data=json.dumps(data).encode() if data is not None else None,
                                 headers=headers or H, method=method)
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return r.status, json.load(r)
    except urllib.error.HTTPError as e:
        body = e.read().decode(errors="replace")
        try: return e.code, json.loads(body)
        except Exception: return e.code, {"raw": body[:400]}
    except Exception as e:
        return 0, {"raw": str(e)}

def val(v):
    for k in ("stringValue", "booleanValue", "timestampValue"):
        if k in v: return v[k]
    if "integerValue" in v: return int(v["integerValue"])
    if "doubleValue" in v: return v["doubleValue"]
    if "nullValue" in v: return None
    if "mapValue" in v: return {k: val(x) for k, x in v["mapValue"].get("fields", {}).items()}
    if "arrayValue" in v: return [val(x) for x in v["arrayValue"].get("values", [])]
    return None

def doc(d):
    o = {k: val(x) for k, x in d.get("fields", {}).items()}
    o["_id"] = d["name"].rsplit("/", 1)[1]
    o["_upd"] = d.get("updateTime", "")
    return o

def query(coll, field, op, value, limit=100):
    q = {"structuredQuery": {"from": [{"collectionId": coll}], "limit": limit,
         "where": {"fieldFilter": {"field": {"fieldPath": field}, "op": op, "value": value}}}}
    st, res = http(f"{BASE}:runQuery", q)
    if st != 200: return [], f"error {st}: {json.dumps(res)[:200]}"
    return [doc(x["document"]) for x in res if "document" in x], ""

def tail(s, n=6): return ("…" + s[-n:]) if isinstance(s, str) and s else "NO"
def short(s, n=10): return (s[:n] + "…") if isinstance(s, str) and len(s) > n else s
def hm(ts): return ts[11:19] if isinstance(ts, str) and len(ts) >= 19 else str(ts)

print("DIAGNÓSTICO DE AVISOS Y PANTALLA DE BLOQUEO — horas en UTC (México centro = UTC−6)")
UTC = datetime.timezone.utc
print("generado:", datetime.datetime.now(UTC).strftime("%Y-%m-%d %H:%M:%S"), "UTC · partidos:", " ".join(ids))

# 1. Teléfonos
print("\n== 1. TELÉFONOS (laDevices) ==")
st, res = http(f"{BASE}/laDevices?pageSize=100")
devices = [doc(d) for d in res.get("documents", [])] if st == 200 else []
if st != 200: print("error", st, json.dumps(res)[:200])
devices.sort(key=lambda d: d.get("_upd", ""), reverse=True)
print("total:", len(devices))
for d in devices[:12]:
    f = d.get("follows") or []
    print(f"- {short(d['_id'], 14)} {d.get('platform')} v{d.get('contractVersion')} enabled={d.get('enabled')} "
          f"fcm={tail(d.get('fcmToken'))} arranque={tail(d.get('startToken'))} sigue={len(f)} {[x for x in f if x.startswith('fb:')][:12]} "
          f"on={(d.get('on') or [])[-6:]} off={(d.get('off') or [])[-6:]} act={d.get('_upd','')[:19]}")

# 2. Registros de las tarjetas
print("\n== 2. TARJETAS (liveActivities) ==")
regs = []
for mid in ids:
    r, err = query("liveActivities", "matchId", "EQUAL", {"stringValue": mid})
    if err: print(mid, err)
    regs += r
opened, err = query("liveActivities", "ended", "EQUAL", {"booleanValue": False}, 60)
seen = {r["_id"] for r in regs}
regs += [r for r in opened if r["_id"] not in seen]
print("total:", len(regs), "(de los partidos pedidos y las que siguen abiertas)")
for r in sorted(regs, key=lambda r: str(r.get("createdAt", ""))):
    print(f"- partido={r.get('matchId')} {r.get('platform')} v{r.get('contractVersion')} origen={r.get('origin')} "
          f"fcm={tail(r.get('fcmToken'))} tokenTarjeta={tail(r.get('activityPushToken'))} cerrada={r.get('ended')} "
          f"entregado={'SÍ ' + str(r.get('lastState'))[:46] if r.get('lastState') else 'NADA'} "
          f"creada={str(r.get('createdAt',''))[:19]} act={r.get('_upd','')[:19]} disp={short(str(r.get('deviceId','')), 8)}")

# 3. Arranque automático
print("\n== 3. ARRANQUE SOLO (la_auto) ==")
for mid in ids:
    st, res = http(f"{BASE}/la_auto/{mid}")
    if st == 200:
        a = doc(res)
        print(f"- {mid}: resuelto={a.get('done')} equipos={a.get('teams')} pendientes={len(a.get('pending') or [])} "
              f"a las={datetime.datetime.fromtimestamp(a['at'], UTC).strftime('%H:%M:%S') if a.get('at') else '?'}")
    elif st == 404:
        print(f"- {mid}: sin documento (el servidor nunca hizo la pasada de arranque de ese partido)")
    else:
        print(f"- {mid}: no se pudo leer [{st}] {json.dumps(res)[:160]}")

# 4. Bitácora
def load(p):
    try: return json.load(open(p))
    except Exception: return []
def msg(e):
    jp = e.get("jsonPayload") or {}
    return (jp.get("message") or e.get("textPayload") or "").strip(), jp

print("\n== 4a. LO QUE DETECTÓ Y ENVIÓ EL SERVIDOR EN ESOS PARTIDOS ==")
rows = sorted(load(logs1), key=lambda e: e.get("timestamp", ""))
print("renglones:", len(rows))
for e in rows[:220]:
    m, jp = msg(e)
    extra = {k: v for k, v in jp.items() if k in ("matchId", "key", "code", "codes", "type", "msg", "device", "platform", "target", "err")}
    if "topics" in jp: extra["temas"] = len(jp["topics"]) if isinstance(jp["topics"], list) else jp["topics"]
    print(f"{hm(e.get('timestamp',''))} {e.get('severity','')[:4]:4} {m[:150]} {json.dumps(extra, ensure_ascii=False)[:260] if extra else ''}")

print("\n== 4b. ERRORES Y ENVÍOS A LA PANTALLA DE BLOQUEO (agrupados) ==")
rows2 = sorted(load(logs2), key=lambda e: e.get("timestamp", ""))
groups = collections.OrderedDict()
done = []
for e in rows2:
    m, jp = msg(e)
    if m.startswith("fbPollLive: done"):
        done.append((e.get("timestamp", ""), jp)); continue
    key = (e.get("severity", ""), m[:90], str(jp.get("code", "")), str(jp.get("matchId", jp.get("key", ""))))
    g = groups.setdefault(key, {"n": 0, "first": e.get("timestamp", ""), "last": "", "sample": ""})
    g["n"] += 1; g["last"] = e.get("timestamp", "")
    if not g["sample"]: g["sample"] = str(jp.get("msg") or jp.get("err") or "")[:230]
print("renglones:", len(rows2), "· grupos:", len(groups))
for (sev, m, code, mid), g in list(groups.items())[:60]:
    print(f"- x{g['n']} [{sev[:4]}] {m} | código={code or '-'} | partido={mid or '-'} | {hm(g['first'])}–{hm(g['last'])} | {g['sample']}")

print("\n== 4c. RITMO DE LECTURA DEL SERVIDOR (lecturas por minuto) ==")
by = collections.Counter(); calls = {}; ms = collections.defaultdict(list)
for ts, jp in done:
    h = ts[11:13]
    by[(h, jp.get("polls"))] += 1
    calls[h] = jp.get("remainingDay")
    if isinstance(jp.get("ms"), (int, float)): ms[(h, jp.get("polls"))].append(jp["ms"])
for (h, polls), n in sorted(by.items(), key=lambda kv: (kv[0][0], str(kv[0][1]))):
    m = ms.get((h, polls)) or [0]
    print(f"- {h}h UTC: {n} min con {polls} lecturas/min · cada vuelta duró {round(sum(m)/len(m)/1000)} s en promedio, {round(max(m)/1000)} s la más larga "
          f"(saldo de consultas al final de la hora: {calls.get(h)})")

# 5. Temas y aviso de prueba
print("\n== 5. TEMAS DEL TELÉFONO Y AVISO DE PRUEBA ==")
ios = [d for d in devices if d.get("platform") == "ios" and d.get("fcmToken")]
if not ios:
    print("No hay ningún iPhone con token de avisos en laDevices: la Beta no ha registrado su token.")
else:
    d = ios[0]
    tok = d["fcmToken"]
    st, res = http(f"https://iid.googleapis.com/iid/info/{tok}?details=true",
                   headers={"Authorization": f"Bearer {token}", "access_token_auth": "true", "x-goog-user-project": project})
    if st == 200:
        topics = sorted((res.get("rel") or {}).get("topics", {}).keys())
        fb = [t for t in topics if t.startswith("fb_")]
        print(f"app={res.get('application')} plataforma={res.get('platform')} temas={len(topics)} (fútbol: {len(fb)})")
        print("temas de fútbol:", ", ".join(fb[:40]) or "NINGUNO")
        print("otros:", ", ".join([t for t in topics if not t.startswith('fb_')][:30]) or "ninguno")
    else:
        print(f"temas del teléfono: Google no deja leerlos con esta cuenta (respuesta {st}); no afecta a los avisos.")
    if no_test:
        print("aviso de prueba: omitido (SIN_PRUEBA)")
    else:
        body = {"message": {"token": tok,
                "notification": {"title": "Prueba de avisos de Analistas Beta", "body": "Si ves esto, los avisos sí llegan a este teléfono."},
                "apns": {"headers": {"apns-priority": "10"}, "payload": {"aps": {"sound": "default"}}}}}
        st, res = http(f"https://fcm.googleapis.com/v1/projects/{project}/messages:send", body)
        if st == 200:
            print("aviso de prueba: ACEPTADO por Firebase y Apple →", res.get("name", "")[-24:], "(debió sonar en el teléfono)")
        else:
            err = res.get("error", {})
            det = [x.get("errorCode") for x in err.get("details", []) if isinstance(x, dict) and x.get("errorCode")]
            print(f"aviso de prueba: RECHAZADO → http {st} · {err.get('status')} · {det} · {str(err.get('message'))[:300]}")
PY

cat "$OUT"
if command -v pbcopy >/dev/null 2>&1; then
  pbcopy < "$OUT"
  echo
  echo "✅ El reporte ya está copiado: ve a la conversación con Claude y pégalo (Cmd+V)."
else
  echo
  echo "Reporte guardado en: $OUT"
fi
