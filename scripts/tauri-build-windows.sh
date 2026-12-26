#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

cleanup() {
  bash "$ROOT/scripts/clean-build-cache.sh" || true
}
trap cleanup EXIT

bash "$ROOT/scripts/windows-cross-env.sh" npm run tauri build -- --runner cargo-xwin --target x86_64-pc-windows-msvc --bundles nsis
