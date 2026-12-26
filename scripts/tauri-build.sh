#!/usr/bin/env bash
# Собирает Linux-пакет и после этого удаляет кэш Cargo.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

cleanup() {
  bash "$ROOT/scripts/clean-build-cache.sh" || true
}
trap cleanup EXIT

bash "$ROOT/scripts/tauri-env.sh" npm run tauri build
