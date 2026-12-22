#!/usr/bin/env bash
# Roda os gates (tipos e testes) em containers descartáveis, sem tocar no produto que estiver no ar.
set -euo pipefail
cd "$(dirname "$0")/.."

gates() {
  docker compose -p "${COMPOSE_PROJECT_NAME:-catraca}-gates" -f compose.gates.yml "$@"
}
trap 'gates down --volumes --remove-orphans' EXIT

gates build gates
gates run --rm gates
echo "Gates aprovados."
