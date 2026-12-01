#!/usr/bin/env bash
# ============================================================================
# GPROS Grafica — subida PADRONIZADA do ambiente de DESENVOLVIMENTO
# SPEC GRAF-INFRA-01-B — exclusao mutua DEV x TESTE
#
# Este script e o caminho padronizado de ativacao do DEV: delega ao Compose
# oficial exatamente como documentado no README §4 e, antes disso, RECUSA a
# subida quando o ambiente de TESTES (SPEC GRAF-INF-P1) esta ativo.
#
# Garantias:
#   * NENHUM container e parado, reiniciado ou removido — a recusa apenas
#     aborta e explica como encerrar o TESTE conscientemente;
#   * nenhum banco, volume ou rede e criado, renomeado ou apagado aqui;
#   * o `--env-file` continua fora do repositorio (nenhuma credencial neste
#     arquivo);
#   * sem docker disponivel a recusa e fail-closed (nada sobe sem verificacao).
#
# Uso:
#   infrastructure/dev/dev-up.sh             # equivale ao `up -d` do README §4
#   infrastructure/dev/dev-up.sh --build     # argumentos extras vao para `up`
#
# Variavel opcional:
#   GPROS_DEV_ENV_FILE  sobrescreve o caminho do env-file de desenvolvimento
# ============================================================================
set -Eeuo pipefail

DEV_COMPOSE_PROJECT="gpros-grafica-dev"
DEV_COMPOSE_REL="infrastructure/dev/docker-compose.dev.yml"
DEV_ENV_FILE="${GPROS_DEV_ENV_FILE:-$HOME/.config/gpros-grafica-core/dev/env.dev}"

# Identificadores do ambiente de TESTES — SOMENTE leitura (`docker ps`).
TESTS_COMPOSE_PROJECT="gpros-grafica-tests"
TESTS_CONTAINER="gpros_grafica_tests_mysql"

say()  { printf '\033[1m%s\033[0m\n' "$*"; }
info() { printf '  %s\n' "$*"; }
fail() { printf '\033[31mRECUSADO:\033[0m %s\n' "$*" >&2; exit 1; }

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
COMPOSE_FILE="$REPO_ROOT/$DEV_COMPOSE_REL"

# Ambiente de TESTES ativo? Duas provas independentes:
#   1. label automatica do Compose v2 do projeto `gpros-grafica-tests`;
#   2. container de testes vivo pelo nome aprovado (cobre subida sem `-p`).
tests_environment_running() {
  local running

  running="$(docker ps --quiet \
    --filter "label=com.docker.compose.project=$TESTS_COMPOSE_PROJECT" 2>/dev/null || true)"
  if [[ -n "$running" ]]; then
    return 0
  fi

  running="$(docker ps --quiet \
    --filter "name=^/${TESTS_CONTAINER}\$" 2>/dev/null || true)"
  if [[ -n "$running" ]]; then
    return 0
  fi

  return 1
}

assert_preconditions() {
  command -v docker >/dev/null 2>&1 \
    || fail "docker ausente: impossivel verificar a exclusao mutua DEV x TESTE."
  docker compose version >/dev/null 2>&1 \
    || fail "plugin 'docker compose' (v2) ausente: a subida padronizada do DEV depende dele."
  [[ -f "$COMPOSE_FILE" ]] || fail "Compose de desenvolvimento ausente: $COMPOSE_FILE"
  [[ -f "$DEV_ENV_FILE" ]] \
    || fail "env-file de desenvolvimento ausente: $DEV_ENV_FILE (crie a partir de infrastructure/dev/env.example — README §3)."
}

assert_tests_environment_stopped() {
  if tests_environment_running; then
    local names
    names="$(docker ps --filter "label=com.docker.compose.project=$TESTS_COMPOSE_PROJECT" \
      --format '{{.Names}}' 2>/dev/null | tr '\n' ' ' || true)"
    fail "ambiente de TESTES ativo (${names:-projeto $TESTS_COMPOSE_PROJECT}): DEV e TESTE sao MUTUAMENTE EXCLUSIVOS (GRAF-INFRA-01-B). Nada foi parado. Encerre o TESTE conscientemente — GPROPS_TESTS_CONFIRM_TEARDOWN=yes infrastructure/tests/run-suites.sh teardown — e repita."
  fi

  info "ambiente de testes: parado (exclusao mutua DEV x TESTE verificada)"
}

cd "$REPO_ROOT"
assert_preconditions
assert_tests_environment_stopped

# Sem argumentos, o padrao e a ativacao em segundo plano do README §4 (`up -d`).
if [[ $# -eq 0 ]]; then
  set -- -d
fi

say "== DEV: docker compose -p $DEV_COMPOSE_PROJECT -f $DEV_COMPOSE_REL up $* =="
exec docker compose -p "$DEV_COMPOSE_PROJECT" -f "$COMPOSE_FILE" \
  --env-file "$DEV_ENV_FILE" up "$@"
