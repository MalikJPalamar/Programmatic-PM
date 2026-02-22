#!/usr/bin/env bash
# Start Programmatic PM — backend + frontend
set -e

ROOT="$(cd "$(dirname "$0")" && pwd)"

echo "=== Programmatic PM — Starting ==="

# ── Backend ──────────────────────────────────────────────────────────────
cd "$ROOT/backend"

if [ ! -d ".venv" ]; then
  echo "[backend] Creating virtualenv…"
  python3 -m venv .venv
fi

source .venv/bin/activate
echo "[backend] Installing dependencies…"
pip install -q -r requirements.txt

# Seed if DB is fresh
if [ ! -f "programmatic_pm.db" ]; then
  echo "[backend] Seeding database with demo data…"
  python seed.py
fi

echo "[backend] Starting FastAPI on :8000 …"
uvicorn main:app --host 0.0.0.0 --port 8000 --reload &
BACKEND_PID=$!

# ── Frontend ─────────────────────────────────────────────────────────────
cd "$ROOT/frontend"
echo "[frontend] Installing dependencies…"
npm install --silent

echo "[frontend] Starting Vite dev server on :5173 …"
npm run dev &
FRONTEND_PID=$!

echo ""
echo "✓ Backend:  http://localhost:8000"
echo "✓ API docs: http://localhost:8000/docs"
echo "✓ Frontend: http://localhost:5173"
echo ""
echo "Press Ctrl+C to stop both servers."

trap "kill $BACKEND_PID $FRONTEND_PID 2>/dev/null" EXIT INT TERM
wait
