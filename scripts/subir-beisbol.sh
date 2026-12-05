#!/bin/bash
# Sube el servidor de béisbol (lo corre el dueño en su Mac, con su sesión de Firebase):
#   - las reglas de Firestore (lectura pública de bb_games, bb_game_details, bb_standings, bb_season_index,
#     bb_odds, bb_h2h y bb_winprob);
#   - las funciones bb* (calendario, en vivo, momios, tablas, a pedido y operador) y bbPollLive.
# No toca las funciones de los demás deportes. Enciende los avisos de béisbol (BB_PUSH_ENABLED=true en
# functions/.env.analistas-8ba26, solo en esta Mac); «scripts/subir-beisbol.sh sin-avisos» los deja apagados.
# Las Live Activities usan LA_SPORTS_ENABLED / LA_AUTOSTART_ENABLED (scripts/live-activities.sh).
# La clave del proveedor (APISPORTS_BASEBALL_KEY) la pide Firebase la primera vez; es la misma de API-Sports.
set -euo pipefail
cd "$(dirname "$0")/.."
ENV_FILE="functions/.env.analistas-8ba26"
touch "$ENV_FILE"
BB=true; [ "${1:-}" = "sin-avisos" ] && BB=false
grep -v "^BB_PUSH_ENABLED=" "$ENV_FILE" > "$ENV_FILE.tmp" || true
echo "BB_PUSH_ENABLED=$BB" >> "$ENV_FILE.tmp"
mv "$ENV_FILE.tmp" "$ENV_FILE"
(cd functions && npm ci --silent)
FUNCS="bbPollLive bbSync bbSyncOdds bbDaily bbOnDemand bbAdmin"
ONLY="firestore:rules"
for f in $FUNCS; do ONLY="$ONLY,functions:$f"; done
firebase deploy --project analistas-8ba26 --only "$ONLY"
echo
echo "Listo: béisbol en el servidor. En 15 min bbSync llena el calendario de la LMP (o al momento con bbAdmin 'sync')."
