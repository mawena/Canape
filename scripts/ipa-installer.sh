#!/bin/bash
# Construit l'IPA de Canapé sur Codemagic, la télécharge, la copie sur lp-work (réseau maillé)
# et l'installe sur l'iPhone par plumesign puis ideviceinstaller (Wi-Fi/netmuxd ou USB).
# Usage : scripts/ipa-installer.sh [tag vX.Y.Z | branche NOM]   (défaut : branche develop)
# Prérequis : codemagic.yaml poussé sur GitHub, iPhone sur le Wi-Fi de lp-work ou branché.
set -euo pipefail
JETON=jeton3                                  # compte Codemagic qui a des minutes
APP=6b23890c00019e90ad493a37                  # appli Canape (compte 3)
LPWORK=100.64.0.2
UDID=00008120-000A75D22252201E
T=$(cat ~/.config/codemagic/$JETON)
TYPE=${1:-branche}; REF=${2:-develop}
if [ "$TYPE" = tag ]; then CH='"tag"'; WF=ios-flutter; else CH='"branch"'; WF=ios-flutter-branche; fi
CORPS=$(printf '{"appId":"%s","workflowId":"%s",%s:"%s"}' "$APP" "$WF" "$CH" "$REF")

echo "Réseau maillé vers lp-work…"; tailscale ping -c 1 $LPWORK >/dev/null
echo "Lancement de la construction ($WF, $REF)…"
B=$(curl -s -X POST -H "x-auth-token: $T" -H 'Content-Type: application/json' -d "$CORPS" \
  https://api.codemagic.io/builds | python3 -c "import sys,json;print(json.load(sys.stdin)['buildId'])")
echo "Build $B"
SORTIE=$(CM_JETON=$JETON ~/.local/bin/cm-suivre "$B" | tee /dev/stderr)
echo "$SORTIE" | grep -q '^statut : finished' || { echo "Construction échouée (journaux ci-dessus)."; exit 1; }
URL=$(echo "$SORTIE" | awk '/^artefact Canape.ipa/{print $3}')
[ -n "$URL" ] || { echo "Pas d'artefact Canape.ipa."; exit 1; }

D=$(mktemp -d); trap 'rm -rf "$D"' EXIT
curl -sL -H "x-auth-token: $T" -o "$D/Canape.ipa" "$URL"
unzip -tq "$D/Canape.ipa" >/dev/null
echo "Copie sur lp-work…"
scp -q "$D/Canape.ipa" $LPWORK:Downloads/Canape.ipa

echo "Signature (plumesign) puis installation sur l'iPhone…"
# plumesign veut un pseudo-terminal pour choisir l'appareil : Entrée envoyée à la main.
(sleep 25; printf '\r'; sleep 5; printf '\r'; sleep 300) | timeout 400 ssh -tt $LPWORK \
  'bash -lc "cd ~/Downloads && plumesign sign -p Canape.ipa --apple-id -o Canape-signe.ipa"' || true
ssh $LPWORK "bash -lc 'test -s ~/Downloads/Canape-signe.ipa && ideviceinstaller -n -u $UDID install ~/Downloads/Canape-signe.ipa'"
echo "Canapé installé (ouvrir l'appli sur l'iPhone ; réglage Appareil/Profil si iOS le demande)."
