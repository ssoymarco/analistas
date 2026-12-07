#!/bin/bash
# Compila «Analistas Beta» para TestFlight y la manda a Apple (App Store Connect).
# No toca la app de la tienda: es otra app (app.analistas.beta) con su propio registro.
#
#   scripts/testflight.sh
#
# Es la misma Beta de siempre, solo que firmada para la tienda en vez de para los
# teléfonos registrados: cualquiera invitado por TestFlight la puede instalar. Recibe
# las mismas actualizaciones por aire (`scripts/ota-beta.sh`, canal beta).
# Al terminar, la compilación aparece en App Store Connect → TestFlight en 10 a 15 minutos.
#
# DRY_RUN=1 muestra lo que se haría sin llamar a EAS.
set -euo pipefail

cd "$(dirname "$0")/.."

VERSION=$(node -p 'require("./app.json").expo.version')
if [[ "${VERSION%%.*}" -lt 2 ]]; then
  echo "app.json dice versión $VERSION: esta no es la rama de la v2. No se compiló nada." >&2
  exit 1
fi
if [[ ! -f firebase/beta/GoogleService-Info.plist ]]; then
  echo "Falta firebase/beta/GoogleService-Info.plist (archivo de Firebase de la Beta; ver docs/V2_CONSTRUCCION.md). No se compiló nada." >&2
  exit 1
fi

# Comprueba que la configuración resuelta sea de verdad la de la Beta.
RESOLVED_ID=$(APP_VARIANT=beta EAS_BUILD_PLATFORM=ios npx expo config --type public --json 2>/dev/null | node -e '
  let s = ""; process.stdin.on("data", d => (s += d)).on("end", () => {
    try { const c = JSON.parse(s.slice(s.indexOf("{"))); console.log(c.ios.bundleIdentifier); }
    catch { console.log(""); }
  });')
if [[ "$RESOLVED_ID" != "app.analistas.beta" ]]; then
  echo "La configuración no es la de la Beta (identificador: \"$RESOLVED_ID\"). No se compiló nada." >&2
  exit 1
fi

echo "→ Compilando Analistas Beta $VERSION para TestFlight (perfil testflight, canal beta)"
if [[ "${DRY_RUN:-}" == "1" ]]; then
  echo "DRY_RUN: eas build --profile testflight --platform ios --auto-submit"
else
  # Usa `eas` si está instalado; si no, la versión que baja npx.
  if command -v eas >/dev/null 2>&1; then EAS=(eas); else EAS=(npx --yes eas-cli@latest); fi
  "${EAS[@]}" build --profile testflight --platform ios --auto-submit
fi
