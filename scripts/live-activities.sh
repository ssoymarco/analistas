#!/bin/bash
# Enciende o apaga en el servidor las Live Activities nuevas (pantalla de bloqueo e isla):
#   - las de NBA, NFL y Fórmula 1 (carrera y sprint), con su actualización de cada minuto;
#   - las que arrancan solas en los partidos de lo que sigues (también fútbol).
# Lo corre el dueño en su Mac, con su sesión de Firebase, cuando la versión nueva de la app
# (la que trae el diseño nuevo de la tarjeta) ya esté en TestFlight.
#
#   scripts/live-activities.sh                 # enciende las dos cosas
#   scripts/live-activities.sh solo-deportes   # solo NBA, NFL y F1 (sin las automáticas)
#   scripts/live-activities.sh apagar          # apaga las dos
#
# Qué hace: guarda LA_SPORTS_ENABLED y LA_AUTOSTART_ENABLED en functions/.env.analistas-8ba26
# (solo en esta Mac; no se sube a git), sube las reglas de Firestore (laDevices, el aviso de
# cada teléfono) y vuelve a subir los cuatro pollers en vivo. No gasta consultas de datos:
# todo sale de lo que los pollers ya guardan. Solo les llega a teléfonos con la versión nueva.
set -euo pipefail

PROJECT=analistas-8ba26
case "${1:-encender}" in
  encender) SPORTS=true; AUTO=true ;;
  solo-deportes) SPORTS=true; AUTO=false ;;
  apagar) SPORTS=false; AUTO=false ;;
  *) echo "Usa: scripts/live-activities.sh  (o «solo-deportes» o «apagar»)" >&2; exit 1 ;;
esac

cd "$(dirname "$0")/.."
ENV_FILE="functions/.env.$PROJECT"
touch "$ENV_FILE"
set_var() {
  grep -v "^$1=" "$ENV_FILE" > "$ENV_FILE.tmp" || true
  echo "$1=$2" >> "$ENV_FILE.tmp"
  mv "$ENV_FILE.tmp" "$ENV_FILE"
}
set_var LA_SPORTS_ENABLED "$SPORTS"
set_var LA_AUTOSTART_ENABLED "$AUTO"

(cd functions && npm ci --silent)
firebase deploy --project "$PROJECT" \
  --only firestore:rules,functions:fbPollLive,functions:bkPollLive,functions:nflPollLive,functions:f1PollLive

echo
case "$SPORTS/$AUTO" in
  true/true) echo "Listo: Live Activities de NBA, NFL y F1 encendidas, y las automáticas de lo que sigues." ;;
  true/false) echo "Listo: Live Activities de NBA, NFL y F1 encendidas (sin las automáticas)." ;;
  *) echo "Listo: Live Activities nuevas apagadas (las de fútbol encendidas a mano siguen igual)." ;;
esac
