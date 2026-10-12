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

TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
DUMP_FILE="crm_db_dump_${TIMESTAMP}.sql"
PACKAGE_FILE="crm-projeto-m1-${TIMESTAMP}.tar.gz"


echo "[1/4] Subindo banco para gerar dump..."
docker compose up -d db

echo "[2/4] Gerando dump: ${DUMP_FILE}"
docker compose exec -T db mysqldump -uroot -p"${DB_ROOT_PASS}" "${DB_NAME}" > "${DUMP_FILE}"

echo "[3/4] Gerando pacote para copiar ao HD: ${PACKAGE_FILE}"
tar \
  --exclude='.git' \
  --exclude='frontend/node_modules' \
  --exclude='frontend/.next' \
  --exclude='backend/vendor' \
  --exclude='*.tar.gz' \
  -czf "${PACKAGE_FILE}" .

echo "[4/4] Concluido"
echo "Dump: ${ROOT_DIR}/${DUMP_FILE}"
echo "Pacote: ${ROOT_DIR}/${PACKAGE_FILE}"
echo "Copie o arquivo ${PACKAGE_FILE} para o HD externo e leve ao MacBook M1."
