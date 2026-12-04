#!/bin/bash
# Enciende los servidores de básquetbol (NBA y LNBP), NFL y Fórmula 1.
# Lo corre el dueño en su Mac, con su sesión de Firebase. Aprobado el 4-dic-2026.
#
#   scripts/encender-deportes.sh                # NBA y NFL: claves, despliegue y llenado
#   scripts/encender-deportes.sh f1             # solo Fórmula 1
#   scripts/encender-deportes.sh bk nfl f1      # los que se nombren
#   scripts/encender-deportes.sh llenar f1      # solo el llenado (si ya se desplegó)
#
# Qué hace:
#   1. Pide las dos claves de API-Sports (básquetbol y fútbol americano) si aún
#      no están guardadas. Se escriben en la Terminal, nunca en el chat.
#   2. Despliega SOLO las funciones nuevas (bk* y nfl*) y las reglas de
#      Firestore. Las funciones de fútbol no se tocan.
#   3. Llena Firestore una vez: ~50 consultas de básquetbol, ~800 de NFL y ~930
#      de F1, cada una en su propia cuenta. La cuenta de fútbol no se usa.
#
# Los avisos de NBA y NFL quedan apagados (BK_PUSH_ENABLED / NFL_PUSH_ENABLED).
# Pasos y detalles: docs/NBA_SERVIDOR.md y docs/NFL_SERVIDOR.md, sección 7.
set -euo pipefail

PROJECT=analistas-8ba26
REGION=us-central1
ONLY_FILL=""
SPORTS=()
for a in "$@"; do
  case "$a" in
    llenar) ONLY_FILL=llenar ;;
    bk|nfl|f1) SPORTS+=("$a") ;;
    *) echo "No conozco «$a». Usa: bk, nfl, f1 o llenar." >&2; exit 1 ;;
  esac
done
[[ ${#SPORTS[@]} -eq 0 ]] && SPORTS=(bk nfl)
has() { [[ " ${SPORTS[*]} " == *" $1 "* ]]; }

cd "$(dirname "$0")/.."

if ! command -v firebase >/dev/null 2>&1; then
  echo "Falta la herramienta de Firebase. Instálala con:  npm install -g firebase-tools" >&2
  exit 1
fi
if ! firebase projects:list >/dev/null 2>&1; then
  echo "Inicia sesión en Firebase con la cuenta de Analistas:"
  firebase login
fi

if [[ "$ONLY_FILL" != "llenar" ]]; then
  # ── 1. Claves ──────────────────────────────────────────────────────────────
  ask_secret() {
    local name="$1" what="$2"
    if firebase functions:secrets:access "$name" --project "$PROJECT" >/dev/null 2>&1; then
      echo "✓ La clave $name ya estaba guardada."
    else
      echo
      echo "Pega la clave de API-Sports de la cuenta con $what (dashboard.api-sports.io → Account)."
      echo "No se ve mientras la pegas. Luego Enter."
      firebase functions:secrets:set "$name" --project "$PROJECT"
    fi
  }
  has bk && ask_secret APISPORTS_BASKETBALL_KEY "básquetbol"
  has nfl && ask_secret APISPORTS_NFL_KEY "fútbol americano (NFL)"
  has f1 && ask_secret APISPORTS_F1_KEY "Fórmula 1"

  # ── 2. Despliegue (solo lo nuevo) ──────────────────────────────────────────
  echo
  echo "Preparando el servidor…"
  (cd functions && npm ci --silent)
  FUNCS=""
  has bk && FUNCS="$FUNCS bkPollLive bkSync bkSyncStandings bkSyncOdds bkDaily bkOnDemand bkAdmin"
  has nfl && FUNCS="$FUNCS nflPollLive nflSync nflSyncOdds nflDaily nflOnDemand nflAdmin"
  has f1 && FUNCS="$FUNCS f1PollLive f1Sync f1Daily f1Admin"
  ONLY="firestore:rules"
  for f in $FUNCS; do ONLY="$ONLY,functions:$f"; done
  firebase deploy --project "$PROJECT" --only "$ONLY"
fi

# ── 3. Llenado inicial ────────────────────────────────────────────────────────
TOKEN=$(firebase functions:secrets:access BACKFILL_TOKEN --project "$PROJECT")
call() {
  local fn="$1" args="$2" body out
  body=$(T="$TOKEN" A="$args" node -e 'console.log(JSON.stringify({data:{adminToken:process.env.T,...JSON.parse(process.env.A)}}))')
  printf '  %s %s … ' "$fn" "$args"
  out=$(curl -sS --max-time 600 -X POST "https://$REGION-$PROJECT.cloudfunctions.net/$fn" \
    -H 'Content-Type: application/json' --data-binary "$body") || { echo "falló la conexión"; return 1; }
  if [[ "$out" == *'"error"'* ]]; then echo "ERROR: $out"; return 1; fi
  LAST="$out"
  echo "listo $(echo "$out" | cut -c1-160)"
}

if has bk; then
  echo
  echo "Llenando básquetbol (unas 50 consultas)…"
  call bkAdmin '{"action":"sync"}'
  call bkAdmin '{"action":"standings"}'
  call bkAdmin '{"action":"boxes"}'
  call bkAdmin '{"action":"odds"}'
fi

if has nfl; then
  echo
  echo "Llenando NFL (unas 800 consultas, tarda varios minutos)…"
  call nflAdmin '{"action":"sync"}'
  call nflAdmin '{"action":"standings"}'
  call nflAdmin '{"action":"rosters"}'
  call nflAdmin '{"action":"injuries"}'
  call nflAdmin '{"action":"totals"}'
  call nflAdmin '{"action":"history"}'
  call nflAdmin '{"action":"details"}'
  call nflAdmin '{"action":"details"}'
  call nflAdmin '{"action":"odds"}'
fi

if has f1; then
  echo
  echo "Llenando Fórmula 1 (unas 930 consultas; el historial tarda varios minutos)…"
  call f1Admin '{"action":"sync"}'
  call f1Admin '{"action":"standings"}'
  call f1Admin '{"action":"profiles"}'
  # El historial (2012-2025) puede quedar a medias por tiempo: se repite hasta que no falte ningún año.
  for i in 1 2 3 4; do
    call f1Admin '{"action":"history"}'
    [[ "$LAST" == *'"left":[]'* ]] && break
  done
  call f1Admin '{"action":"rebuild"}'
fi

echo
echo "Listo: ${SPORTS[*]} ya tienen datos."
