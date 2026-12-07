#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

if ! command -v node >/dev/null 2>&1; then
  echo "Loi: Chua cai dat Node.js (>= 18). Tai tai https://nodejs.org"
  exit 1
fi

if [ ! -d "node_modules" ]; then
  echo "Dang cai dat thu vien (npm install)..."
  npm install
fi

echo "Dang khoi dong The Memory Book (1967 - 2027)..."
npm run dev -- --open --port 5173
