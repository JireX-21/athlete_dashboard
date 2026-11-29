#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_PID=""
FRONTEND_PID=""

kill_tree() {
  local pid="$1"
  if [[ -z "$pid" ]]; then
    return 0
  fi
  local children
  children="$(pgrep -P "$pid" 2>/dev/null || true)"
  for child in $children; do
    kill_tree "$child"
  done
  if kill -0 "$pid" 2>/dev/null; then
    kill "$pid" 2>/dev/null || true
  fi
}

free_port() {
  local port="$1"
  local pids
  pids="$(lsof -ti tcp:"$port" -sTCP:LISTEN 2>/dev/null || true)"
  if [[ -n "$pids" ]]; then
    echo "Cleaning up previous process on port $port..."
    for p in $pids; do
      kill "$p" 2>/dev/null || true
    done
    sleep 0.4
  fi
}

cleanup() {
  trap - EXIT INT TERM
  echo ""
  echo "Shutting down BluePulse..."
  kill_tree "$FRONTEND_PID"
  kill_tree "$BACKEND_PID"
  wait 2>/dev/null || true
}

trap cleanup EXIT INT TERM

free_port 8000
free_port 5173

echo "Starting BluePulse backend on http://127.0.0.1:8000 ..."
(
  cd "$ROOT_DIR/backend"
  if [[ -x ".venv/bin/uvicorn" ]]; then
    exec .venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload --reload-dir app
  else
    exec uv run --no-sync uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload --reload-dir app
  fi
) &
BACKEND_PID=$!

# Wait for backend health endpoint before starting Vite to prevent ECONNREFUSED proxy errors
for _ in {1..40}; do
  if ! kill -0 "$BACKEND_PID" 2>/dev/null; then
    echo "Backend exited unexpectedly during startup."
    exit 1
  fi
  if curl -fsS "http://127.0.0.1:8000/api/health" >/dev/null 2>&1; then
    break
  fi
  sleep 0.25
done

echo "Starting BluePulse frontend on http://127.0.0.1:5173 ..."
(
  cd "$ROOT_DIR/frontend"
  exec npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
) &
FRONTEND_PID=$!

echo "BluePulse is running at http://127.0.0.1:5173 (API: http://127.0.0.1:8000)"
wait
