#!/usr/bin/env bash
#
# SPEC GRAF-COM-B1-F7 / portão **H2** — runner efêmero dos scripts de evidência.
#
# Mesmo contrato do runner oficial (`infrastructure/tests/run-suites.sh`):
#   * container `--rm`, imagem `gpros-grafica-runtime:local`;
#   * anexado **somente** à rede interna `gpros_grafica_tests_network`;
#   * `backend/` montado em `/var/www/html` (o código real, não uma cópia);
#   * env do runner (`~/.config/gpros-grafica-tests/runner.env`) via `--env-file`;
#   * a pasta deste harness é montada em `/opt/harness` e a saída em `/opt/out`.
#
# Diferença deliberada: o schema alvo é **`gpros_grafica_f7h2`**, dedicado ao
# fixture de homologação, e não o `gpros_grafica_tests` da suíte oficial. O
# override entra por `-e DB_DATABASE=` **depois** do `--env-file` (que vence a
# variável do arquivo) e é reconferido dentro do container pelo `bootstrap.php`,
# que aborta em qualquer outro schema. A suíte oficial continua com a linha de
# base limpa; o fixture de homologação não é apagado nem recriado a cada rodada.
#
# Uso:
#   bash run-e01.sh e01.php                 # semeia o fixture (primeira vez)
#   bash run-e01.sh h2.php                  # conta numérica do cenário
#   bash run-e01.sh artisan migrate --force # migrations no schema do F7
#   bash run-e01.sh artisan gpros:provision-core --credentials-file=/run/gpros-creds/core-credentials.json
#
# O banco de desenvolvimento é inalcançável daqui: outro container, outro
# volume, outra rede. Não há `--network` alternativo nem fallback: se a rede de
# testes não existir, o script aborta em vez de usar a rede padrão.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../../../../.." && pwd)"
SECRETS_DIR="${HOME}/.config/gpros-grafica-tests"
NETWORK="gpros_grafica_tests_network"
RUNTIME_IMAGE="gpros-grafica-runtime:local"
F7_DATABASE="gpros_grafica_f7h2"
OUT_DIR="${OUT_DIR:-$SCRIPT_DIR/../out}"

TARGET="${1:?uso: run-e01.sh <script.php|artisan> [args...]}"
shift || true

fail() {
  printf 'ERRO: %s\n' "$1" >&2
  exit 1
}

[[ -f "$SECRETS_DIR/runner.env" ]] || fail "runner.env ausente em $SECRETS_DIR"
docker network inspect "$NETWORK" >/dev/null 2>&1 || fail "rede $NETWORK inexistente (ambiente de testes nao provisionado)"
docker image inspect "$RUNTIME_IMAGE" >/dev/null 2>&1 || fail "imagem $RUNTIME_IMAGE inexistente"

internal="$(docker network inspect "$NETWORK" --format '{{.Internal}}')"
[[ "$internal" == "true" ]] || fail "rede $NETWORK nao e interna (internal=$internal)"

case "$TARGET" in
  artisan) COMMAND=(php artisan "$@") ;;
  *.php)   COMMAND=(php "/opt/harness/${TARGET}" "$@") ;;
  *)       fail "alvo invalido: $TARGET (esperado <script.php> ou artisan)" ;;
esac

mkdir -p "$OUT_DIR"

docker run --rm \
  --network "$NETWORK" \
  --env-file "$SECRETS_DIR/runner.env" \
  -e APP_ENV=testing \
  -e DB_DATABASE="$F7_DATABASE" \
  -e OUT_DIR=/opt/out \
  -v "$REPO_ROOT/backend":/var/www/html \
  -v "$SCRIPT_DIR":/opt/harness:ro \
  -v "$OUT_DIR":/opt/out \
  -v "$SECRETS_DIR/credentials":/run/gpros-creds \
  -w /var/www/html "$RUNTIME_IMAGE" \
  "${COMMAND[@]}"
