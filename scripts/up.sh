#!/usr/bin/env bash
# Sobe o produto com a seed carregada.
set -euo pipefail
cd "$(dirname "$0")/.."

docker compose up -d --build --wait
echo "Catraca no ar: http://localhost:${WEB_PORT:-8380}"
