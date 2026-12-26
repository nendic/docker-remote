#!/usr/bin/env bash
set -euo pipefail

ROOT="${WINDOWS_CROSS_ROOT:-$HOME/.local/windows-cross}"
LLVM_BIN="$ROOT/llvm/usr/lib/llvm-21/bin"
NSIS_BIN="$ROOT/nsis/usr/bin"
NSIS_DIR="$ROOT/nsis/usr/share/nsis"

if [[ ! -x "$LLVM_BIN/clang-cl" || ! -x "$LLVM_BIN/lld-link" || ! -x "$LLVM_BIN/llvm-rc" ]]; then
  echo "Не найден локальный LLVM для кросс-сборки Windows: $LLVM_BIN" >&2
  echo "Сначала выполните: bash scripts/setup-windows-cross.sh" >&2
  exit 1
fi

if [[ ! -x "$NSIS_BIN/makensis" ]]; then
  echo "Не найден локальный NSIS: $NSIS_BIN/makensis" >&2
  echo "Сначала выполните: bash scripts/setup-windows-cross.sh" >&2
  exit 1
fi

# Linux sysroot ломает Windows-линковку, поэтому убираем его из окружения.
unset PKG_CONFIG_PATH PKG_CONFIG_SYSROOT_DIR LIBRARY_PATH LD_LIBRARY_PATH CPATH C_INCLUDE_PATH

export PATH="$LLVM_BIN:$NSIS_BIN:$PATH"
export NSISDIR="$NSIS_DIR"
export CARGO_INCREMENTAL="${CARGO_INCREMENTAL:-0}"

exec "$@"
