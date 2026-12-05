#!/bin/bash
# Sube al servidor (lo corre el dueño en su Mac, con su sesión de Firebase):
#   - las reglas de Firestore (devuelven la lectura de fb_player_extras, fb_player_career y fb_team_details);
#   - los tiempos nuevos en vivo de NBA, NFL y Fórmula 1 (aprobados por el dueño el 5-dic-2026).
# No toca las funciones de fútbol.
set -euo pipefail
cd "$(dirname "$0")/.."
(cd functions && npm ci --silent)
FUNCS="bkPollLive bkSync nflPollLive nflSync f1PollLive"
ONLY="firestore:rules"
for f in $FUNCS; do ONLY="$ONLY,functions:$f"; done
firebase deploy --project analistas-8ba26 --only "$ONLY"
echo
echo "Listo: reglas y tiempos nuevos de NBA, NFL y F1 en el servidor."
