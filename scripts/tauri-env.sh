#!/usr/bin/env bash
set -euo pipefail

SYSROOT="${TAURI_SYSROOT:-$HOME/.local/tauri-sysroot}"

if [[ ! -f "$SYSROOT/usr/lib/x86_64-linux-gnu/pkgconfig/webkit2gtk-4.1.pc" ]]; then
  echo "Не найден локальный sysroot Tauri: $SYSROOT" >&2
  echo "Сначала выполните: bash scripts/setup-linux-deps.sh" >&2
  exit 1
fi

export PKG_CONFIG_PATH="$SYSROOT/usr/lib/x86_64-linux-gnu/pkgconfig:$SYSROOT/usr/lib/pkgconfig:$SYSROOT/usr/share/pkgconfig:${PKG_CONFIG_PATH:-}"
export PKG_CONFIG_SYSROOT_DIR="$SYSROOT"
export LIBRARY_PATH="$SYSROOT/usr/lib/x86_64-linux-gnu:$SYSROOT/usr/lib:${LIBRARY_PATH:-}"
export LD_LIBRARY_PATH="$SYSROOT/usr/lib/x86_64-linux-gnu:${LD_LIBRARY_PATH:-}"
export CPATH="$SYSROOT/usr/include:${CPATH:-}"
export C_INCLUDE_PATH="$SYSROOT/usr/include:${C_INCLUDE_PATH:-}"
# Инкрементальный кэш быстро занимает несколько гигабайт.
export CARGO_INCREMENTAL="${CARGO_INCREMENTAL:-0}"

exec "$@"
