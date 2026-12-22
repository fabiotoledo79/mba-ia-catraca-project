#!/usr/bin/env bash
# Derruba tudo que a subida iniciou. Os dados ficam no volume do banco.
set -euo pipefail
cd "$(dirname "$0")/.."

docker compose down --remove-orphans
