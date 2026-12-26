#!/usr/bin/env bash
set -euo pipefail

SYSROOT="${TAURI_SYSROOT:-$HOME/.local/tauri-sysroot}"
WORKDIR="$(mktemp -d)"
trap 'rm -rf "$WORKDIR"' EXIT

PACKAGES=(
  libwebkit2gtk-4.1-dev
  libjavascriptcoregtk-4.1-dev
  libgtk-3-dev
  libsoup-3.0-dev
  libayatana-appindicator3-dev
  librsvg2-dev
  libxdo-dev
  libssl-dev
)

echo "Собираю список -dev пакетов..."
apt-cache depends --recurse --no-recommends --no-suggests --no-conflicts --no-breaks --no-replaces --no-enhances --no-pre-depends "${PACKAGES[@]}" \
  | grep '^\w' | grep -- '-dev' | sort -u > "$WORKDIR/dev-pkgs.txt"

echo "Скачиваю пакеты в $WORKDIR..."
(
  cd "$WORKDIR"
  apt-get download $(cat dev-pkgs.txt)
  mkdir -p "$SYSROOT"
  for deb in *.deb; do
    dpkg-deb -x "$deb" "$SYSROOT"
  done
)

# В -dev пакетах лежат только ссылки libfoo.so -> libfoo.so.N.
# Сами runtime-библиотеки уже есть в системе, поэтому дотягиваем цели ссылок.
LIBDIR="$SYSROOT/usr/lib/x86_64-linux-gnu"
mkdir -p "$LIBDIR"
find "$LIBDIR" -maxdepth 1 -type l -name '*.so' | while read -r link; do
  target="$(readlink "$link")"
  if [[ "$target" != /* && ! -e "$LIBDIR/$target" && -e "/usr/lib/x86_64-linux-gnu/$target" ]]; then
    ln -sfn "/usr/lib/x86_64-linux-gnu/$target" "$LIBDIR/$target"
  fi
done

echo "Готово: $SYSROOT"
echo "Дальше: npm run tauri:dev"
