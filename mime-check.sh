#!/bin/bash
# Mesure réelle du comportement de GitHub Pages pour les chemins Firebase.
# Usage : ./mime-check.sh https://<compte>.github.io/sdg-auth-test
BASE="${1:?Usage: $0 https://<compte>.github.io/sdg-auth-test}"
for p in /__/auth/handler /__/auth/handler/ /__/auth/iframe /__/auth/iframe/ /__/firebase/init.json; do
  echo "== $p"
  curl -s -o /dev/null -D - "$BASE$p" | grep -iE '^HTTP|^content-type|^location' | tr -d '\r'
done
