#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

RUN_OTA=1
RUN_WEB=1
SKIP_TYPECHECK="${HOTLOAD_SKIP_TYPECHECK:-0}"
MESSAGE=""

usage() {
  cat <<'EOF'
Usage: npm run preview:hotload -- --message "Short summary"

Options:
  --message <text>     Release/update message shown in EAS Update
  --ota-only           Publish only the Expo preview OTA update
  --web-only           Trigger only the Cloud Run web deploy
  --skip-typecheck     Skip npm run typecheck
  --help               Show this help text
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --message)
      shift
      MESSAGE="${1:-}"
      ;;
    --ota-only)
      RUN_WEB=0
      ;;
    --web-only)
      RUN_OTA=0
      ;;
    --skip-typecheck)
      SKIP_TYPECHECK=1
      ;;
    --help|-h)
      usage
      exit 0
      ;;
    *)
      echo "Unknown option: $1" >&2
      usage
      exit 1
      ;;
  esac
  shift || true
done

if [[ -z "$MESSAGE" ]]; then
  MESSAGE="Hotload update $(date -u +'%Y-%m-%d %H:%M:%S UTC')"
fi

echo "=== ASAP preview hotload ==="
echo "Message: $MESSAGE"

ensure_frontend_deps() {
  if [[ ! -d node_modules/expo || ! -d node_modules/expo-router || ! -d node_modules/three ]]; then
    echo "=== Installing frontend dependencies ==="
    npm install --no-audit --no-fund
  fi
}

run_eas() {
  if npx eas --version >/dev/null 2>&1; then
    CI=1 EXPO_NO_TELEMETRY=1 npx eas "$@"
  else
    CI=1 EXPO_NO_TELEMETRY=1 npx eas-cli@latest "$@"
  fi
}

ensure_frontend_deps

if [[ "$SKIP_TYPECHECK" != "1" ]]; then
  echo "=== Running client typecheck ==="
  npm run typecheck
fi

if [[ "$RUN_OTA" == "1" ]]; then
  if [[ -n "${EXPO_TOKEN:-}" ]] || run_eas whoami --non-interactive >/dev/null 2>&1; then
    echo "=== Publishing Expo preview OTA update ==="
    run_eas update --branch preview --environment preview --non-interactive --message "$MESSAGE"
  else
    echo "Skipping Expo preview OTA update: EAS auth is not configured in this shell."
    echo "Set EXPO_TOKEN or run 'eas login'. Pushes to main will still use the existing GitHub Quality & OTA workflow."
  fi
fi

if [[ "$RUN_WEB" == "1" ]]; then
  if command -v gcloud >/dev/null 2>&1; then
    echo "=== Triggering Cloud Build deploy to Cloud Run ==="
    gcloud builds submit --config cloudbuild.yaml --async .
  else
    echo "Skipping Cloud Run deploy: gcloud is not installed in this shell."
  fi
fi

echo "=== Hotload finished ==="
echo "Preview builds will auto-pull the OTA update, and the web app will refresh after the next deployed build is detected."
