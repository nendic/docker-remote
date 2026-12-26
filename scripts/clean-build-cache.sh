#!/usr/bin/env bash
# Удаляет кэш сборки Cargo. Готовые deb и NSIS-пакеты сохраняет.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TARGET="$ROOT/src-tauri/target"
MANIFEST="$ROOT/src-tauri/Cargo.toml"

is_project_build_running() {
  pgrep -af '[c]argo|[r]ustc|[c]argo-xwin' | grep -F "$ROOT/src-tauri" >/dev/null 2>&1
}

if [[ ! -d "$TARGET" ]]; then
  echo "Кэш сборки уже пуст."
  exit 0
fi

if is_project_build_running; then
  echo "Сборка ещё идёт, очистка кэша пропущена." >&2
  exit 0
fi

BEFORE="$(du -sh "$TARGET" | awk '{print $1}')"
KEEP="$(mktemp -d)"
restore_bundles() {
  if [[ -d "$KEEP/linux-bundle" ]]; then
    mkdir -p "$TARGET/release"
    rm -rf "$TARGET/release/bundle"
    mv "$KEEP/linux-bundle" "$TARGET/release/bundle"
  fi
  if [[ -d "$KEEP/windows-bundle" ]]; then
    mkdir -p "$TARGET/x86_64-pc-windows-msvc/release"
    rm -rf "$TARGET/x86_64-pc-windows-msvc/release/bundle"
    mv "$KEEP/windows-bundle" "$TARGET/x86_64-pc-windows-msvc/release/bundle"
  fi
  rm -rf "$KEEP"
}
trap restore_bundles EXIT

if [[ -d "$TARGET/release/bundle" ]]; then
  mv "$TARGET/release/bundle" "$KEEP/linux-bundle"
fi
if [[ -d "$TARGET/x86_64-pc-windows-msvc/release/bundle" ]]; then
  mv "$TARGET/x86_64-pc-windows-msvc/release/bundle" "$KEEP/windows-bundle"
fi

cargo clean --manifest-path "$MANIFEST"

restore_bundles
trap - EXIT

AFTER="0"
if [[ -d "$TARGET" ]]; then
  AFTER="$(du -sh "$TARGET" | awk '{print $1}')"
fi

echo "Кэш сборки очищен: было ${BEFORE}, осталось ${AFTER}."
