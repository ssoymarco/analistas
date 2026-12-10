#!/bin/bash
# Avisos directos al teléfono (por token, en segundos) en lugar de por las listas de difusión de
# Firebase (30 a 100 segundos). Lo corre el dueño en su Mac. Plan aprobado el 9-dic-2026; el
# detalle está en docs/V2_CONSTRUCCION.md y en functions/src/push-direct.ts.
#
#   scripts/avisos-directos.sh subir            # sube el servidor. El carril queda CERRADO: nadie cambia.
#   scripts/avisos-directos.sh yo CORREO        # mete al carril los teléfonos de esa cuenta (la tuya)
#   scripts/avisos-directos.sh yo CLAVE         # o un solo teléfono, por la clave que muestra «estado»
#   scripts/avisos-directos.sh estado           # cuántos teléfonos hay y cuáles van en el carril
#   scripts/avisos-directos.sh todos            # abre el carril a todos los que tengan la versión nueva
#   scripts/avisos-directos.sh apagar           # lo cierra para todos (vuelven a las listas al abrir la app)
#
# «yo», «todos» y «apagar» no suben nada: cambian una marca en la base, y cada teléfono se entera la
# siguiente vez que abre la app (hay que cerrarla del todo y volver a abrirla).
# Requiere, salvo «subir», gcloud con la sesión del proyecto (la misma de diagnostico-avisos.sh).
set -uo pipefail
cd "$(dirname "$0")/.."

PROJECT=analistas-8ba26
ACTION="${1:-}"

if [ "$ACTION" = "subir" ]; then
  set -e
  (cd functions && npm ci --silent)
  # pushSync es la función nueva; las demás son las que mandan avisos o llevan el Modo Estadio.
  FUNCS="pushSync fbPollLive fbSyncFixtures fbAdmin fbEstadio spEstadio deliverDelayedPush bkPollLive nflPollLive bbPollLive f1PollLive"
  ONLY=""
  for f in $FUNCS; do ONLY="${ONLY:+$ONLY,}functions:$f"; done
  firebase deploy --project "$PROJECT" --only "$ONLY"
  echo
  echo "Listo: el servidor ya sabe mandar avisos directos. El carril está cerrado: nadie cambia todavía."
  exit 0
fi

case "$ACTION" in
  yo|estado|todos|apagar) ;;
  *) echo "Usa: scripts/avisos-directos.sh subir | yo CORREO | yo CLAVE | estado | todos | apagar" >&2; exit 1 ;;
esac
if [ "$ACTION" = "yo" ] && [ -z "${2:-}" ]; then
  echo "Falta el correo de tu cuenta en la app:  scripts/avisos-directos.sh yo tucorreo@ejemplo.com" >&2
  exit 1
fi
if ! command -v gcloud >/dev/null 2>&1; then
  echo "Falta «gcloud» en esta Mac. Avísale a Claude." >&2
  exit 1
fi
TOKEN=$(gcloud auth print-access-token 2>/dev/null)
if [ -z "$TOKEN" ]; then
  echo "gcloud no tiene sesión. Corre: gcloud auth login   (y vuelve a correr este comando)" >&2
  exit 1
fi

python3 - "$TOKEN" "$PROJECT" "$ACTION" "${2:-}" <<'PY'
import json, sys, time, urllib.request, urllib.error

token, project, action, email = sys.argv[1:5]
BASE = f"https://firestore.googleapis.com/v1/projects/{project}/databases/(default)/documents"
H = {"Authorization": f"Bearer {token}", "Content-Type": "application/json", "x-goog-user-project": project}

def http(url, data=None, method=None):
    req = urllib.request.Request(url, data=json.dumps(data).encode() if data is not None else None, headers=H, method=method)
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return r.status, json.load(r)
    except urllib.error.HTTPError as e:
        body = e.read().decode(errors="replace")
        try: return e.code, json.loads(body)
        except Exception: return e.code, {"raw": body[:300]}
    except Exception as e:
        return 0, {"raw": str(e)}

def val(v):
    for k in ("stringValue", "booleanValue"):
        if k in v: return v[k]
    if "integerValue" in v: return int(v["integerValue"])
    if "arrayValue" in v: return [val(x) for x in v["arrayValue"].get("values", [])]
    return None

def doc(d):
    o = {k: val(x) for k, x in d.get("fields", {}).items()}
    o["_id"] = d["name"].rsplit("/", 1)[1]
    return o

def query(coll, field, value, limit=500):
    q = {"structuredQuery": {"from": [{"collectionId": coll}], "limit": limit,
         "where": {"fieldFilter": {"field": {"fieldPath": field}, "op": "EQUAL", "value": value}}}}
    st, res = http(f"{BASE}:runQuery", q)
    if st != 200:
        print(f"No se pudo leer «{coll}» (respuesta {st}): {json.dumps(res)[:200]}"); sys.exit(1)
    return [doc(x["document"]) for x in res if "document" in x]

def mark(dev_id, on):
    st, res = http(f"{BASE}/push_devices/{dev_id}?updateMask.fieldPaths=direct&currentDocument.exists=true",
                   {"fields": {"direct": {"booleanValue": on}}}, "PATCH")
    return st == 200

def set_all(on):
    st, res = http(f"{BASE}/push_meta/config?updateMask.fieldPaths=directAll", {"fields": {"directAll": {"booleanValue": on}}}, "PATCH")
    if st != 200:
        print(f"No se pudo guardar (respuesta {st}): {json.dumps(res)[:200]}"); sys.exit(1)

def line(d):
    teams = sorted({t.split("_")[2] for t in (d.get("topics") or []) if t.startswith("fb_team_")})
    ago = int(time.time()) - int(d.get("updatedAt") or 0)
    when = f"hace {ago // 3600} h" if ago >= 3600 else f"hace {ago // 60} min"
    lane = "EN EL CARRIL" if d.get("active") else ("marcado, entra al abrir la app" if d.get("direct") else "en las listas")
    return f"- {d.get('platform')} · {len(d.get('topics') or [])} avisos declarados · equipos de fútbol: {', '.join(teams[:8]) or 'ninguno'} · registrado {when} · {lane}"

def all_devices():
    st, res = http(f"{BASE}/push_devices?pageSize=300")
    if st != 200:
        print(f"No se pudo leer la lista de teléfonos (respuesta {st}): {json.dumps(res)[:200]}"); sys.exit(1)
    return [doc(d) for d in res.get("documents", [])]

def registered():
    devs = sorted(all_devices(), key=lambda d: -(d.get("updatedAt") or 0))[:15]
    if not devs:
        print("Ningún teléfono se ha registrado todavía.")
        print("Abre la app Beta con la actualización nueva, espera unos segundos y vuelve a correr este comando.")
        return
    print("Teléfonos registrados (del más reciente al más antiguo):")
    for d in devs: print(f"{line(d)}\n    clave: {d['_id']}")
    print("\nSi el tuyo es uno de esos, mételo con su clave:  scripts/avisos-directos.sh yo CLAVE")

if action == "yo":
    who = email.strip()
    if "@" in who:
        users = [u for e in dict.fromkeys([who, who.lower()]) for u in query("users", "email", {"stringValue": e}, 5)]
        devs = [d for u in users for d in query("push_devices", "uid", {"stringValue": u["_id"]})]
        if not devs:
            print(f"No hay ninguna cuenta con el correo {who}." if not users else "Tu cuenta existe, pero ningún teléfono suyo se ha registrado todavía.")
            registered(); sys.exit(1)
    else:
        devs = [d for d in all_devices() if d["_id"] == who]
        if not devs:
            print(f"No hay ningún teléfono con la clave {who}."); registered(); sys.exit(1)
    done = [d for d in devs if mark(d["_id"], True)]
    print(f"Marcados {len(done)} teléfono(s) de tu cuenta para el carril directo:")
    for d in done: print(line({**d, "direct": True}))
    print("\nAhora cierra la app del todo y vuelve a abrirla: al abrir entra al carril.")
elif action == "todos":
    set_all(True)
    print("Carril abierto para todos. Cada teléfono entra la siguiente vez que abre la app.")
elif action == "apagar":
    set_all(False)
    marked = [d for d in all_devices() if d.get("direct")]
    for d in marked: mark(d["_id"], False)
    print(f"Carril cerrado para todos (se quitó la marca a {len(marked)} teléfono(s)).")
    print("Cada teléfono vuelve a las listas la siguiente vez que abre la app.")
else:
    st, res = http(f"{BASE}/push_meta/config")
    print("Carril abierto para TODOS." if st == 200 and doc(res).get("directAll") else "Carril cerrado (solo entran los teléfonos marcados).")
    devs = all_devices()
    print(f"Teléfonos registrados: {len(devs)} · en el carril: {sum(1 for d in devs if d.get('active'))}")
    for d in sorted(devs, key=lambda d: -(d.get("updatedAt") or 0))[:30]: print(f"{line(d)}\n    clave: {d['_id']}")
PY
