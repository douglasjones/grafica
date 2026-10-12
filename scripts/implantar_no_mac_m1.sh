#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

if [[ ! -f .env ]]; then
  echo "ERRO: arquivo .env nao encontrado em $ROOT_DIR"
  exit 1
fi

set -a
source .env
set +a

if [[ -z "${DB_NAME:-}" || -z "${DB_ROOT_PASS:-}" ]]; then
  echo "ERRO: DB_NAME e DB_ROOT_PASS precisam estar definidos no .env"
  exit 1
fi

DUMP_FILE="${1:-}"
if [[ -z "$DUMP_FILE" ]]; then
  DUMP_FILE="$(ls -1t crm_db_dump_*.sql 2>/dev/null | head -n 1 || true)"
fi
if [[ -z "$DUMP_FILE" && -f crm_db_dump.sql ]]; then
  DUMP_FILE="crm_db_dump.sql"
fi
if [[ -z "$DUMP_FILE" || ! -f "$DUMP_FILE" ]]; then
  echo "ERRO: dump SQL nao encontrado. Informe manualmente:"
  echo "  ./scripts/implantar_no_mac_m1.sh crm_db_dump_YYYYMMDD_HHMMSS.sql"
  exit 1
fi

echo "[1/7] Derrubando stack e limpando volume antigo do MySQL..."
docker compose down -v

echo "[2/7] Buildando imagens locais (M1/ARM)..."
docker compose build --no-cache --pull

echo "[3/7] Subindo apenas o banco..."
docker compose up -d db

echo "[4/7] Aguardando MySQL ficar healthy..."
for i in {1..60}; do
  STATUS="$(docker inspect -f '{{.State.Health.Status}}' crm-db 2>/dev/null || true)"
  if [[ "$STATUS" == "healthy" ]]; then
    echo "MySQL healthy."
    break
  fi
  sleep 2
  if [[ "$i" -eq 60 ]]; then
    echo "ERRO: MySQL nao ficou healthy a tempo. Verifique logs: docker compose logs db"
    exit 1
  fi
done

echo "[5/7] Importando dump: ${DUMP_FILE}"
docker compose exec -T db mysql -uroot -p"${DB_ROOT_PASS}" "${DB_NAME}" < "$DUMP_FILE"

echo "[6/7] Subindo aplicacao completa..."
docker compose up -d

echo "[7/7] Status final"
docker compose ps

echo "Implantacao concluida. Acesse: http://localhost:8080"
