#!/bin/bash
# Publica una actualización por aire SOLO para «Analistas Beta» (canal beta).
# No toca la app de la tienda: va a otro canal y a otra app.
#
#   scripts/ota-beta.sh "<mensaje>"            # iPhone y Android
#   scripts/ota-beta.sh "<mensaje>" ios        # solo una plataforma
#
# Llega a las Betas instaladas cuya versión sea la `expo.version` de app.json
# (hoy 2.0.0). Si el cambio agrega piezas nativas (una librería nueva, permisos,
# íconos), no basta con esto: hace falta compilar la Beta otra vez.
#
# DRY_RUN=1 muestra lo que se publicaría sin llamar a EAS.
set -euo pipefail

MESSAGE="${1:-}"; PLATFORM="${2:-all}"
if [[ -z "$MESSAGE" ]] || [[ "$PLATFORM" != "all" && "$PLATFORM" != "ios" && "$PLATFORM" != "android" ]]; then
  echo 'Uso: scripts/ota-beta.sh "<mensaje>" [ios|android]' >&2
  exit 1
fi

cd "$(dirname "$0")/.."
export APP_VARIANT=beta

VERSION=$(node -p 'require("./app.json").expo.version')
if [[ "${VERSION%%.*}" -lt 2 ]]; then
  echo "app.json dice versión $VERSION: esta no es la rama de la v2. No se publicó nada." >&2
  exit 1
fi

# Comprueba que la configuración resuelta sea de verdad la de la Beta.
for f in firebase/beta/GoogleService-Info.plist firebase/beta/google-services.json; do
  if [[ ! -f "$f" ]]; then
    echo "Falta $f (archivo de Firebase de la Beta; ver docs/V2_CONSTRUCCION.md). No se publicó nada." >&2
    exit 1
  fi
done
if ! CONFIG_JSON=$(npx expo config --type public --json 2>/dev/null); then
  npx expo config --type public 2>&1 | grep -m3 -i "error" >&2 || true
  echo "No se pudo leer la configuración de la Beta. No se publicó nada." >&2
  exit 1
fi
RESOLVED_ID=$(echo "$CONFIG_JSON" | node -e '
  let s = ""; process.stdin.on("data", d => (s += d)).on("end", () => {
    try { const c = JSON.parse(s.slice(s.indexOf("{"))); console.log(c.ios.bundleIdentifier + " " + c.android.package); }
    catch { console.log(""); }
  });')
if [[ "$RESOLVED_ID" != "app.analistas.beta app.analistas.beta" ]]; then
  echo "La configuración no es la de la Beta (identificadores: \"$RESOLVED_ID\"). No se publicó nada." >&2
  exit 1
fi

echo "→ Publicando para Analistas Beta $VERSION (canal beta, plataforma: $PLATFORM)"
if [[ "${DRY_RUN:-}" == "1" ]]; then
  echo "DRY_RUN: eas update --branch beta --platform $PLATFORM --message \"$MESSAGE\""
else
  # Usa `eas` si está instalado; si no, la versión que baja npx.
  if command -v eas >/dev/null 2>&1; then EAS=(eas); else EAS=(npx --yes eas-cli@latest); fi
  "${EAS[@]}" update --branch beta --platform "$PLATFORM" --message "$MESSAGE"
fi
