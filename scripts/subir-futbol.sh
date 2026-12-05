#!/bin/bash
# Sube al servidor de PRODUCCIÓN los avisos de fútbol más rápidos (aprobado por el dueño el 5-dic-2026).
# Lo corre el dueño en su Mac, con su sesión de Firebase.
#   - fbPollLive: lee hasta cada 5/10/15 s según el saldo del día (football/pace.ts); Modo Estadio a la misma hora.
#   - fbOnDemand: la reserva de los pedidos de la app usa la compuerta del poller.
#   - fbEstadio, deliverDelayedPush, fbSyncFixtures: el retraso del Modo Estadio y las seis fallas de avisos
#     corregidas y aprobadas el 3-dic-2026 (commit f929850), que nunca se publicaron.
# Incluye también lo que producción ya corre de la rama del jugador del 1-dic (se juntó en esta rama).
#   - Los diez pendientes de avisos de fútbol (H1 a H5, H7, H11, H12, H18, H19), aprobados con las recomendaciones
#     el 6-dic-2026. fbAdmin también corre la sincronización del calendario. La app de la tienda sigue igual.
set -euo pipefail
cd "$(dirname "$0")/.."
(cd functions && npm ci --silent)
FUNCS="fbPollLive fbOnDemand fbEstadio deliverDelayedPush fbSyncFixtures fbAdmin"
ONLY=""
for f in $FUNCS; do ONLY="${ONLY:+$ONLY,}functions:$f"; done
firebase deploy --project analistas-8ba26 --only "$ONLY"
echo
echo "Listo: avisos de fútbol al día en producción."
