#!/bin/bash
# Sube el servidor de béisbol (lo corre el dueño en su Mac, con su sesión de Firebase):
#   - las reglas de Firestore (lectura pública de bb_games, bb_game_details, bb_standings, bb_season_index,
#     bb_odds, bb_h2h y bb_winprob);
#   - las funciones bb* (calendario, en vivo, momios, tablas, a pedido y operador) y bbPollLive.
# No toca las funciones de los demás deportes. Avisos y Live Activities siguen apagados hasta poner en
# functions/.env BB_PUSH_ENABLED=true (y LA_SPORTS_ENABLED / LA_AUTOSTART_ENABLED, compartidos).
# Antes, una sola vez: firebase functions:secrets:set APISPORTS_BASEBALL_KEY --project analistas-8ba26
set -euo pipefail
cd "$(dirname "$0")/.."
(cd functions && npm ci --silent)
FUNCS="bbPollLive bbSync bbSyncOdds bbDaily bbOnDemand bbAdmin"
ONLY="firestore:rules"
for f in $FUNCS; do ONLY="$ONLY,functions:$f"; done
firebase deploy --project analistas-8ba26 --only "$ONLY"
echo
echo "Listo: béisbol en el servidor. En 15 min bbSync llena el calendario de la LMP (o al momento con bbAdmin 'sync')."
