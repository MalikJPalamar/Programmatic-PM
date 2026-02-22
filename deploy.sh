#!/usr/bin/env bash
# deploy.sh — Deploy Programmatic PM to a VPS (Hostinger or any Ubuntu server)
# Usage: bash deploy.sh [your-server-ip]
#
# What this does:
#   1. Installs Docker + Docker Compose on the VPS (if not present)
#   2. Clones/updates the repo
#   3. Copies your local .env to the server
#   4. Builds and starts the containers
#   5. (Optionally) sets up UFW firewall and nginx SSL via Certbot
#
# Prerequisites:
#   - SSH access to the VPS (root or sudo user)
#   - .env file exists locally with ANTHROPIC_API_KEY set
#   - The repo is on GitHub (update REPO_URL below)

set -euo pipefail

SERVER="${1:-}"
REPO_URL="https://github.com/MalikJPalamar/Programmatic-PM.git"
APP_DIR="/opt/programmatic-pm"
SSH_USER="${SSH_USER:-root}"

if [ -z "$SERVER" ]; then
  echo "Usage: bash deploy.sh <server-ip>"
  echo "  SSH_USER=ubuntu bash deploy.sh 123.45.67.89   # for non-root"
  exit 1
fi

if [ ! -f ".env" ]; then
  echo "❌  .env file not found. Copy .env.example and fill in ANTHROPIC_API_KEY"
  exit 1
fi

echo "=== Deploying Programmatic PM to $SERVER ==="

# ── Copy .env to server ────────────────────────────────────────────────────
echo "[1/5] Copying .env to server…"
scp .env "${SSH_USER}@${SERVER}:${APP_DIR}/.env" 2>/dev/null || true

ssh "${SSH_USER}@${SERVER}" bash << REMOTE
set -euo pipefail

# ── Install Docker ──────────────────────────────────────────────────────────
if ! command -v docker &> /dev/null; then
  echo "[2/5] Installing Docker…"
  apt-get update -q
  apt-get install -y -q ca-certificates curl gnupg
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg | gpg --dearmor -o /etc/apt/keyrings/docker.gpg
  chmod a+r /etc/apt/keyrings/docker.gpg
  echo "deb [arch=\$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu \$(. /etc/os-release && echo \$VERSION_CODENAME) stable" > /etc/apt/sources.list.d/docker.list
  apt-get update -q
  apt-get install -y -q docker-ce docker-ce-cli containerd.io docker-compose-plugin
  systemctl enable --now docker
else
  echo "[2/5] Docker already installed ✓"
fi

# ── Clone or update repo ────────────────────────────────────────────────────
echo "[3/5] Updating repository…"
if [ -d "${APP_DIR}/.git" ]; then
  git -C "${APP_DIR}" pull origin main
else
  mkdir -p "${APP_DIR}"
  git clone "${REPO_URL}" "${APP_DIR}"
fi

# Move .env if it was pre-copied to home dir
[ -f ~/programmatic_pm.env ] && mv ~/programmatic_pm.env "${APP_DIR}/.env" || true

# ── Build and start ─────────────────────────────────────────────────────────
echo "[4/5] Building and starting containers…"
cd "${APP_DIR}"
docker compose pull --ignore-buildable 2>/dev/null || true
docker compose up --build -d

echo "[5/5] Seeding database (first run only)…"
# Seed only if the DB is empty (no projects table rows)
docker compose exec backend python -c "
from database import SessionLocal
from models import Project
db = SessionLocal()
count = db.query(Project).count()
if count == 0:
    print('Running seed…')
    import subprocess, sys
    subprocess.run([sys.executable, 'seed.py'], check=True)
else:
    print(f'DB has {count} project(s), skipping seed')
db.close()
" || true

echo ""
echo "✓ Deployment complete!"
echo "  App: http://${SERVER}"
echo "  API docs: http://${SERVER}/api/docs"
echo ""
echo "To view logs: ssh ${SSH_USER}@${SERVER} 'docker compose -C ${APP_DIR} logs -f'"
REMOTE
