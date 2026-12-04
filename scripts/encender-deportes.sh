#!/bin/bash
# Enciende los servidores de básquetbol (NBA y LNBP) y de la NFL.
# Lo corre el dueño en su Mac, con su sesión de Firebase. Aprobado el 4-dic-2026.
#
#   scripts/encender-deportes.sh            # todo: claves, despliegue y llenado
#   scripts/encender-deportes.sh llenar     # solo el llenado (si ya se desplegó)
#
# Qué hace:
#   1. Pide las dos claves de API-Sports (básquetbol y fútbol americano) si aún
#      no están guardadas. Se escriben en la Terminal, nunca en el chat.
#   2. Despliega SOLO las funciones nuevas (bk* y nfl*) y las reglas de
#      Firestore. Las funciones de fútbol no se tocan.
#   3. Llena Firestore una vez: ~50 consultas de básquetbol y ~800 de NFL, cada
#      una en su propia cuenta. La cuenta de fútbol no se usa.
#
# Los avisos de NBA y NFL quedan apagados (BK_PUSH_ENABLED / NFL_PUSH_ENABLED).
# Pasos y detalles: docs/NBA_SERVIDOR.md y docs/NFL_SERVIDOR.md, sección 7.
set -euo pipefail

PROJECT=analistas-8ba26
REGION=us-central1
ONLY_FILL="${1:-}"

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
  ask_secret APISPORTS_BASKETBALL_KEY "básquetbol"
  ask_secret APISPORTS_NFL_KEY "fútbol americano (NFL)"

  # ── 2. Despliegue (solo lo nuevo) ──────────────────────────────────────────
  echo
  echo "Preparando el servidor…"
  (cd functions && npm ci --silent)
  FUNCS="bkPollLive bkSync bkSyncStandings bkSyncOdds bkDaily bkOnDemand bkAdmin"
  FUNCS="$FUNCS nflPollLive nflSync nflSyncOdds nflDaily nflOnDemand nflAdmin"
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
  echo "listo $(echo "$out" | cut -c1-160)"
}

echo
echo "Llenando básquetbol (unas 50 consultas)…"
call bkAdmin '{"action":"sync"}'
call bkAdmin '{"action":"standings"}'
call bkAdmin '{"action":"boxes"}'
call bkAdmin '{"action":"odds"}'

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

echo
echo "Listo. NBA y NFL ya tienen datos. Abre la Beta y elige NBA o NFL en el menú de deportes."
