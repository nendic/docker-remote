#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"

if ss -lnt | grep -q ':1420 '; then
  echo "Порт 1420 уже занят." >&2
  echo "Скорее всего, Docker Remote уже запущен через npm run tauri:dev." >&2
  echo "Закройте предыдущий процесс или выполните:" >&2
  echo "  pkill -f '$ROOT/node_modules/.bin/tauri dev'" >&2
  exit 1
fi

# Перед долгой сборкой освобождаем место от прошлого кэша.
bash "$ROOT/scripts/clean-build-cache.sh"

cleanup() {
  bash "$ROOT/scripts/clean-build-cache.sh" || true
}
trap cleanup EXIT

bash "$ROOT/scripts/tauri-env.sh" npm run tauri dev
