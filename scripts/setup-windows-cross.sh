#!/usr/bin/env bash
set -euo pipefail

ROOT="${WINDOWS_CROSS_ROOT:-$HOME/.local/windows-cross}"
DEBS="$ROOT/debs"
LLVM_ROOT="$ROOT/llvm"
NSIS_ROOT="$ROOT/nsis"

mkdir -p "$DEBS" "$LLVM_ROOT" "$NSIS_ROOT"

echo "Скачиваю LLVM и NSIS в $ROOT..."
(
  cd "$DEBS"
  apt-get download clang-21 lld-21 llvm-21 llvm-21-runtime llvm-21-linker-tools libclang1-21 libclang-common-21-dev
  curl -fL -o nsis_3.10-2ubuntu2_amd64.deb "http://archive.ubuntu.com/ubuntu/pool/universe/n/nsis/nsis_3.10-2ubuntu2_amd64.deb"
  curl -fL -o nsis-common_3.10-2ubuntu2_all.deb "http://archive.ubuntu.com/ubuntu/pool/universe/n/nsis/nsis-common_3.10-2ubuntu2_all.deb"
)

for deb in "$DEBS"/clang-21*.deb "$DEBS"/lld-21*.deb "$DEBS"/llvm-21*.deb "$DEBS"/llvm-21-runtime*.deb "$DEBS"/llvm-21-linker-tools*.deb "$DEBS"/libclang1-21*.deb "$DEBS"/libclang-common-21-dev*.deb; do
  dpkg-deb -x "$deb" "$LLVM_ROOT"
done
dpkg-deb -x "$DEBS"/nsis_3.10-2ubuntu2_amd64.deb "$NSIS_ROOT"
dpkg-deb -x "$DEBS"/nsis-common_3.10-2ubuntu2_all.deb "$NSIS_ROOT"

echo "Готово: $ROOT"
echo "Дальше: npm run tauri:build:windows"
