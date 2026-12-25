#!/usr/bin/env bash
# Firma la app con la clave de Citora. Uso: firmar.sh <sin-firmar.apk> <salida.apk>
# La clave llega en dos secretos de GitHub (Settings > Secrets and variables > Actions):
#   ANDROID_KEYSTORE  signing.keystore en base64
#   ANDROID_KEY_INFO  el texto de signing-key-info.txt, tal cual
# No imprime nunca las contraseñas. Si la clave no es la de la app publicada, falla: Android no
# dejaría instalarla como actualización.
set -euo pipefail
tools=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
umask 077

# Valor de la primera línea «nombre: valor» cuyo nombre encaja
value() { printf '%s\n' "$ANDROID_KEY_INFO" | tr -d '\r' | grep -iE "^[^:]*($1)[^:]*:" | head -1 | sed -E 's/^[^:]*:[[:space:]]*//; s/[[:space:]]+$//' || true; }
export STORE_PASS KEY_PASS
STORE_PASS=$(value 'store password')
KEY_PASS=$(value '(^|[^e])key password')
alias=$(value 'alias')
for v in "$STORE_PASS" "$KEY_PASS"; do [ -n "$v" ] && echo "::add-mask::$v"; done
[ -n "$STORE_PASS" ] && [ -n "$KEY_PASS" ] && [ -n "$alias" ] || { echo "ANDROID_KEY_INFO: faltan las contraseñas o el alias"; exit 1; }
printf '%s' "$ANDROID_KEYSTORE" | tr -d '[:space:]' | base64 -d > "$tmp/k" || { echo "ANDROID_KEYSTORE no está bien copiado"; exit 1; }

"$tools/zipalign" -f -p 4 "$1" "$tmp/a.apk"
"$tools/apksigner" sign --ks "$tmp/k" --ks-key-alias "$alias" --ks-pass env:STORE_PASS --key-pass env:KEY_PASS --out "$2" "$tmp/a.apk"
rm -f "$2.idsig"

got=$("$tools/apksigner" verify --print-certs "$2" | grep -im1 'SHA-256 digest' | sed 's/.*: *//' | tr a-f A-F)
want=${ESPERADA:-$(grep -oE '([0-9A-F]{2}:){31}[0-9A-F]{2}' "$(dirname "$0")/../public/.well-known/assetlinks.json" | tr -d :)}
[ "$got" = "$want" ] || { echo "Esta clave no es la de la app publicada"; rm -f "$2"; exit 1; }
echo "Firmada con la clave correcta"
