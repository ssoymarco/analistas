#!/bin/bash
# Sube el Modo Estadio de básquetbol, NFL y béisbol (lo corre el dueño en su Mac, con su sesión de Firebase):
#   - spEstadio (encender y apagar el modo en un partido);
#   - los tres sondeos en vivo (bkPollLive, nflPollLive, bbPollLive), que mandan los avisos retrasados y
#     cierran las sesiones al terminar el partido;
#   - deliverDelayedPush (la cola que entrega los avisos retrasados; ya la usa fútbol).
#   - bkSync y bkOnDemand: las estadísticas de los partidos de la NBA Cup (el servidor las tenía excluidas y
#     salía «Sin estadísticas»); bkSync repone solo las de los últimos 3 días.
# No cambia interruptores: los avisos retrasados salen solo en los deportes con avisos encendidos
# (BK_/NFL_/BB_PUSH_ENABLED, scripts/avisos-deportes.sh y scripts/subir-beisbol.sh).
set -euo pipefail
cd "$(dirname "$0")/.."
(cd functions && npm ci --silent)
FUNCS="spEstadio bkPollLive nflPollLive bbPollLive deliverDelayedPush bkSync bkOnDemand"
ONLY=""
for f in $FUNCS; do ONLY="${ONLY:+$ONLY,}functions:$f"; done
firebase deploy --project analistas-8ba26 --only "$ONLY"
echo
echo "Listo: Modo Estadio en básquetbol (NBA), NFL y béisbol."
echo "Listo: estadísticas de la NBA Cup (las de los últimos 3 días se reponen solas en la siguiente pasada)."
