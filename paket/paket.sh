#!/bin/sh
# Sestavi zip za prijatelje: paket/paket.sh ciljna-mapa
set -e; cd "$(dirname "$0")/.."; O="$1"; node build.mjs; T=$(mktemp -d); D="$T/zadnji-krog"; mkdir -p "$D/streznik" "$D/izvorna-koda"; cp dist/index.html "$D/zadnji-krog.html"; cp dist/index.html dist/server.mjs paket/zazeni.bat paket/zazeni.sh "$D/streznik/"; cp paket/PREBERI.txt "$D/"; git archive HEAD | tar -x -C "$D/izvorna-koda"; (cd "$T" && python3 -c "import shutil; shutil.make_archive('zadnji-krog','zip','.','zadnji-krog')"); cp "$T/zadnji-krog.zip" "$O/"; ls -la "$O/zadnji-krog.zip"
