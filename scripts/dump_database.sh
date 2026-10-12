#!/usr/bin/env bash
# ============================================================================
# Script: dump_database.sh
# Descrição: Gera um dump do banco de dados MySQL (container gpros_mysql)
#            e salva na pasta database/ do projeto com timestamp.
# Credenciais: lidas da configuração local (.env). Não existe senha fixa no
#              script e nenhuma senha é passada em linha de comando, terminal
#              ou log (ver docs/m2_9_b_saneamento_credenciais.md).
# Uso: ./scripts/dump_database.sh
# ============================================================================

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

SERVICE_NAME="mysql"
CONTAINER_NAME="gpros_mysql"

# --- Configuração local ------------------------------------------------
# Carrega as credenciais do .env da raiz (mesmo padrão dos demais scripts).
ENV_FILE="${ROOT_DIR}/.env"
if [[ ! -f "$ENV_FILE" ]]; then
  echo "ERRO: arquivo .env nao encontrado em ${ROOT_DIR}" >&2
  echo "      Crie o .env a partir do .env.example antes de executar o dump." >&2
  exit 1
fi

set -a
source "$ENV_FILE"
set +a

# Usuário administrativo (não é segredo; pode ser sobrescrito pelo .env).
DB_ROOT_USER="${DB_ROOT_USER:-root}"

# Ausência de variável obrigatória => erro claro de configuração.
: "${DB_NAME:?ERRO: defina DB_NAME no arquivo .env}"
: "${DB_ROOT_PASS:?ERRO: defina DB_ROOT_PASS no arquivo .env}"

# Timestamp para o nome do arquivo
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
DUMP_FILE="database/crm_db_dump_${TIMESTAMP}.sql"

echo "=============================================="
echo "  Dump do Banco de Dados - GPROS"
echo "=============================================="
echo "Banco   : ${DB_NAME}"
echo "Serviço : ${SERVICE_NAME} (container ${CONTAINER_NAME})"
echo ""

# Verifica se o container MySQL está rodando
if ! docker ps --format '{{.Names}}' | grep -q "^${CONTAINER_NAME}$"; then
  echo "[!] Container ${CONTAINER_NAME} não está rodando."
  echo "    Vamos subir o banco com 'docker compose up -d ${SERVICE_NAME}'..."
  docker compose up -d "${SERVICE_NAME}"
  echo "    Aguardando MySQL ficar saudável..."
  for i in $(seq 1 60); do
    STATUS="$(docker inspect -f '{{.State.Health.Status}}' "${CONTAINER_NAME}" 2>/dev/null || true)"
    if [[ "$STATUS" == "healthy" ]]; then
      echo "    MySQL está pronto!"
      break
    fi
    if [[ "$i" -eq 60 ]]; then
      echo "ERRO: MySQL não ficou saudável a tempo. Verifique logs: docker compose logs ${SERVICE_NAME}"
      exit 1
    fi
    sleep 2
  done
fi

# Coerência com o ambiente: o container recebe MYSQL_ROOT_PASSWORD do mesmo .env
# (via docker-compose.yml). Divergência é avisada sem exibir qualquer senha.
CONTAINER_PWD="$(docker inspect -f '{{range .Config.Env}}{{println .}}{{end}}' "${CONTAINER_NAME}" 2>/dev/null | sed -n 's/^MYSQL_ROOT_PASSWORD=//p' | head -n 1 || true)"
if [[ -n "${CONTAINER_PWD}" && "${CONTAINER_PWD}" != "${DB_ROOT_PASS}" ]]; then
  echo "AVISO: DB_ROOT_PASS do .env difere da senha configurada no container ${CONTAINER_NAME}." >&2
  echo "       O dump usará a senha do container. Alinhe o .env ou recrie o container." >&2
fi

echo ""
echo "[1/2] Gerando dump do banco '${DB_NAME}'..."
echo "      Arquivo: ${DUMP_FILE}"
echo ""

# A senha não aparece na linha de comando: MYSQL_PWD é resolvido dentro do
# container a partir de MYSQL_ROOT_PASSWORD, que o compose alimenta com o .env.
docker compose exec -T "${SERVICE_NAME}" \
  sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysqldump \
      -u"$1" "$2" \
      --add-drop-database \
      --add-drop-table \
      --comments \
      --complete-insert \
      --routines \
      --triggers \
      --events \
      --hex-blob \
      --single-transaction \
      --order-by-primary \
      --default-character-set=utf8mb4' \
  sh "${DB_ROOT_USER}" "${DB_NAME}" \
  > "${DUMP_FILE}"

echo "[2/2] Verificando dump..."
echo ""
DUMP_SIZE="$(du -h "${DUMP_FILE}" | cut -f1)"
DUMP_LINES="$(wc -l < "${DUMP_FILE}")"
echo "      Tamanho:  ${DUMP_SIZE}"
echo "      Linhas:   ${DUMP_LINES}"
echo ""

if [[ "$DUMP_LINES" -gt 5 ]]; then
  echo "=============================================="
  echo "  Dump concluído com sucesso!"
  echo "  Arquivo: ${ROOT_DIR}/${DUMP_FILE}"
  echo "=============================================="
else
  echo "ERRO: O dump parece vazio ou muito pequeno. Algo pode ter dado errado."
  exit 1
fi
