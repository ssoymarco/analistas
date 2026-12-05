#!/bin/bash
# Enciende o apaga los avisos de NBA (y LNBP), NFL y Fórmula 1.
# Lo corre el dueño en su Mac, con su sesión de Firebase. Encenderlos lo aprobó el dueño el 5-dic-2026.
#
#   scripts/avisos-deportes.sh            # enciende los tres
#   scripts/avisos-deportes.sh apagar     # los apaga
#
# Qué hace: guarda BK_PUSH_ENABLED, NFL_PUSH_ENABLED y F1_PUSH_ENABLED en
# functions/.env.analistas-8ba26 (solo en esta Mac; no se sube a git) y vuelve a subir
# las tres funciones que mandan los avisos (bkPollLive, nflPollLive, f1PollLive).
# No toca fútbol ni gasta consultas. Solo les llegan a quienes tienen la Beta:
# la app de la tienda no está suscrita a los temas bk_*, nfl_* ni f1_*.
set -euo pipefail

PROJECT=analistas-8ba26
case "${1:-encender}" in
  encender) VALUE=true ;;
  apagar) VALUE=false ;;
  *) echo "Usa: scripts/avisos-deportes.sh  (o «apagar»)" >&2; exit 1 ;;
esac

cd "$(dirname "$0")/.."
ENV_FILE="functions/.env.$PROJECT"
touch "$ENV_FILE"
for k in BK_PUSH_ENABLED NFL_PUSH_ENABLED F1_PUSH_ENABLED; do
  grep -v "^$k=" "$ENV_FILE" > "$ENV_FILE.tmp" || true
  echo "$k=$VALUE" >> "$ENV_FILE.tmp"
  mv "$ENV_FILE.tmp" "$ENV_FILE"
done

(cd functions && npm ci --silent)
firebase deploy --project "$PROJECT" --only functions:bkPollLive,functions:nflPollLive,functions:f1PollLive

echo
if [[ "$VALUE" == true ]]; then
  echo "Listo: avisos de NBA, NFL y Fórmula 1 encendidos (solo la Beta los recibe)."
else
  echo "Listo: avisos de NBA, NFL y Fórmula 1 apagados."
fi
