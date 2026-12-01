#!/usr/bin/env bash
# ============================================================================
# GRAF-COM-B1-F7-H2-D3-G2-VAL-01 — reexecução dos testes AFETADOS
#
# Roda apenas os artefatos que dependem do catálogo de provisionamento, no
# mesmo runner isolado do `infrastructure/tests/run-suites.sh` (rede exclusiva,
# `--env-file` fora do repositório, `APP_ENV=testing`). Nenhuma variável de
# ambiente é impressa.
# ============================================================================
set -Eeuo pipefail

MYSQL_CONTAINER="gpros_grafica_tests_mysql"
NETWORK="gpros_grafica_tests_network"
RUNTIME_IMAGE="gpros-grafica-runtime:local"
SECRETS_DIR="${GPROS_TESTS_SECRETS_DIR:-$HOME/.config/gpros-grafica-tests}"
PROJECT_LABEL="com.gpros.projeto-compose=gpros-grafica-tests"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../../../.." && pwd)"
LOG_DIR="$SCRIPT_DIR/logs"

say()  { printf '\033[1m%s\033[0m\n' "$*"; }
die()  { printf '\033[31mRECUSADO:\033[0m %s\n' "$*" >&2; exit 1; }

docker container inspect "$MYSQL_CONTAINER" >/dev/null 2>&1 || die "container $MYSQL_CONTAINER ausente"
[[ "$(docker inspect "$MYSQL_CONTAINER" --format '{{.State.Health.Status}}')" == "healthy" ]] || die "MySQL de testes sem health=healthy"
[[ -z "$(docker port "$MYSQL_CONTAINER" 2>/dev/null || true)" ]] || die "MySQL de testes publica porta"
[[ "$(docker network inspect "$NETWORK" --format '{{.Internal}}')" == "true" ]] || die "rede $NETWORK não é interna"
case "$SECRETS_DIR" in "$REPO_ROOT"/*) die "credenciais dentro do repositório" ;; esac
[[ -f "$SECRETS_DIR/runner.env" ]] || die "runner.env ausente em $SECRETS_DIR"

mkdir -p "$LOG_DIR"
FAILED=0

RUN() {
  docker run --rm \
    --network "$NETWORK" \
    --label "$PROJECT_LABEL" \
    --env-file "$SECRETS_DIR/runner.env" -e APP_ENV=testing \
    -v "$REPO_ROOT/backend":/var/www/html \
    -v "$REPO_ROOT/frontend":/var/www/frontend:ro \
    -w /var/www/html "$RUNTIME_IMAGE" "$@"
}

run_target() {
  local name="$1"; shift
  local log="$LOG_DIR/g2val-$name.txt" code=0
  set +e
  RUN php vendor/bin/phpunit "$@" --colors=never > "$log" 2>&1
  code=$?
  set -e
  local result
  result="$(grep -E '^(OK|FAILURES|ERRORS|Tests:)' "$log" | tail -n 2 | tr '\n' ' ' || true)"
  printf '%-32s EXIT=%s %s\n' "$name" "$code" "$result"
  grep -E '^(OK|Tests:)' "$log" | tail -n 1 >> "$LOG_DIR/g2val-testes-afetados.txt" 2>/dev/null || true
  [[ $code -eq 0 ]] || FAILED=1
}

: > "$LOG_DIR/g2val-testes-afetados.txt"

say '== testes afetados pela validação do catálogo =='
run_target instance-provisioning tests/Feature/InstanceProvisioningTest.php
run_target commercial-provisioning tests/Feature/CommercialProvisioningTest.php
run_target business-domain-legacy tests/Feature/BusinessDomainLegacyRemovalTest.php
run_target core-contract-structure tests/Unit/CoreContractStructureTest.php

say '== resultado =='
cat "$LOG_DIR/g2val-testes-afetados.txt"
exit $FAILED
