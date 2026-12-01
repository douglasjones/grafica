#!/usr/bin/env bash
# ============================================================================
# GPROS Grafica — runner do ambiente de testes EXCLUSIVO (SPEC GRAF-INF-P1)
#
# Objetivo: executar a suite completa do GPROS Grafica contra um MySQL 8.0
# exclusivo, em rede Docker propria (internal), sem tocar em nenhum recurso
# persistente do host (containers, redes, volumes, bancos, arquivos .env).
#
# Recusas obrigatorias (SPEC §4.1/§4.2) — o script ABORTA se detectar:
#   * host, schema ou usuario diferentes dos identificadores aprovados;
#   * qualquer referencia a `gpros_sanit_*`, `gpros_grafica_local`, `gpros_network`
#     ou ao banco `gpros`/`gpros_sanit` no Compose ou no runner.env;
#   * container/rede/volume com nome aprovado ja existente SEM os labels do
#     projeto `gpros-grafica-tests` (colisao de nome com outro projeto);
#   * container persistente (`gpros_grafica_backend`, `gpros_sanit_mysql`)
#     anexado a rede de testes;
#   * publicacao de porta pelo MySQL de testes;
#   * execucao concorrente (lock de execucao serial).
#
# Modos: all (padrao) | infra | migrate | provision | checks | suites | verify | teardown
#
# Uso:
#   infrastructure/tests/run-suites.sh            # fluxo completo
#   infrastructure/tests/run-suites.sh infra      # so sobe/verifica o MySQL
#   infrastructure/tests/run-suites.sh verify     # so as provas de isolamento
# ============================================================================
set -Eeuo pipefail

# ------------------------------------------------------------- identificadores
COMPOSE_PROJECT="gpros-grafica-tests"
COMPOSE_FILE_REL="infrastructure/tests/docker-compose.tests.yml"
MYSQL_CONTAINER="gpros_grafica_tests_mysql"
NETWORK="gpros_grafica_tests_network"
VOLUME="gpros_grafica_tests_mysql_data"
TEST_DATABASE="gpros_grafica_tests"
TEST_DB_USER="gpros_grafica_tests"
RUNTIME_IMAGE="gpros-grafica-runtime:local"
PROJECT_LABEL="com.gpros.projeto-compose=gpros-grafica-tests"
EPOCH_LABEL="com.gpros.etapa=GRAF-INF-P1"

# Identificadores que NUNCA podem aparecer no escopo de testes.
FORBIDDEN_MARKERS="gpros_sanit_network gpros_sanit_mysql gpros_grafica_local gpros_network"

MODE="${1:-${GPROS_TESTS_MODE:-all}}"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
COMPOSE_FILE="$REPO_ROOT/$COMPOSE_FILE_REL"

SECRETS_DIR="${GPROS_TESTS_SECRETS_DIR:-$HOME/.config/gpros-grafica-tests}"
EVIDENCE_DIR="${GPROS_TESTS_EVIDENCE_DIR:-/private/tmp/gpros-inf-p1}"
if ! mkdir -p "$EVIDENCE_DIR" 2>/dev/null; then
  EVIDENCE_DIR="${TMPDIR:-/tmp}/gpros-inf-p1"
  mkdir -p "$EVIDENCE_DIR"
fi
OUT_DIR="$EVIDENCE_DIR/out"
SUMMARY="$OUT_DIR/summary.txt"

FAILED=0
SUITE_EXIT=0
SUITES_RAN=0

# ------------------------------------------------------------------- utilidades
say()  { printf '\033[1m%s\033[0m\n' "$*"; }
info() { printf '  %s\n' "$*"; }
fail() { printf '\033[31mRECUSADO:\033[0m %s\n' "$*" >&2; exit 1; }

require_cmd() {
  command -v "$1" >/dev/null 2>&1 || fail "comando obrigatorio ausente: $1"
}

random_hex() {
  if command -v openssl >/dev/null 2>&1; then
    openssl rand -hex "$1"
  else
    LC_ALL=C tr -dc 'a-f0-9' </dev/urandom | head -c "$(( $1 * 2 ))"
  fi
}

# Base64 de N bytes aleatorios (usado na APP_KEY: aes-256-cbc exige 32 bytes).
random_b64() {
  if command -v openssl >/dev/null 2>&1; then
    openssl rand -base64 "$1" | tr -d '\n'
  else
    head -c "$1" /dev/urandom | base64 | tr -d '\n'
  fi
}

# Le um valor de um arquivo KEY=VALUE (primeira ocorrencia).
env_value() {
  sed -n "s/^$2=//p" "$1" | head -n 1
}

# Linhas de CONFIGURACAO EFETIVA (comentarios removidos). As recusas de escopo
# valem para o que o arquivo realmente configura: os arquivos de teste citam os
# nomes proibidos em comentarios justamente para documentar o limite.
effective_lines() {
  sed -e 's/#.*$//' "$1"
}

# ------------------------------------------------------- execucao serial (lock)
LOCK_DIR="$EVIDENCE_DIR/.run-suites.lock"
LOCK_OWNED=0
acquire_lock() {
  if ! mkdir "$LOCK_DIR" 2>/dev/null; then
    local owner
    owner="$(cat "$LOCK_DIR/pid" 2>/dev/null || echo '')"
    if [[ -n "$owner" ]] && kill -0 "$owner" 2>/dev/null; then
      fail "execucao concorrente detectada (pid $owner): as suites rodam SERIALMENTE (SPEC §2.8)."
    fi
    info "lock obsoleto removido (pid ${owner:-desconhecido} inexistente)"
    rm -rf "$LOCK_DIR"
    mkdir "$LOCK_DIR"
  fi
  echo "$$" > "$LOCK_DIR/pid"
  LOCK_OWNED=1
}
release_lock() {
  # Remove SOMENTE o lock criado por esta execucao (nunca o de outro processo).
  [[ "$LOCK_OWNED" == "1" ]] || return 0
  rm -rf "$LOCK_DIR"
}
trap release_lock EXIT

# --------------------------------------------------- recusas de escopo (fail-stop)
assert_scope() {
  [[ -f "$COMPOSE_FILE" ]] || fail "Compose de testes ausente: $COMPOSE_FILE"
  [[ "$(basename "$REPO_ROOT")" == "gpros-grafica" ]] || fail "raiz inesperada do repositorio: $REPO_ROOT"

  # Auto-guarda: os identificadores aprovados na SPEC GRAF-INF-P1 §4.
  [[ "$COMPOSE_PROJECT" == "gpros-grafica-tests" ]]            || fail "projeto Compose fora do aprovado: $COMPOSE_PROJECT"
  [[ "$MYSQL_CONTAINER" == "gpros_grafica_tests_mysql" ]]      || fail "container fora do aprovado: $MYSQL_CONTAINER"
  [[ "$NETWORK" == "gpros_grafica_tests_network" ]]            || fail "rede fora do aprovado: $NETWORK"
  [[ "$VOLUME" == "gpros_grafica_tests_mysql_data" ]]          || fail "volume fora do aprovado: $VOLUME"
  [[ "$TEST_DATABASE" == "gpros_grafica_tests" ]]              || fail "banco fora do aprovado: $TEST_DATABASE"
  [[ "$TEST_DB_USER" == "gpros_grafica_tests" ]]               || fail "usuario fora do aprovado: $TEST_DB_USER"

  # O Compose de testes nao pode referenciar nenhum recurso de outro ambiente
  # (na configuracao efetiva; comentarios explicativos sao permitidos).
  local marker
  for marker in $FORBIDDEN_MARKERS; do
    if effective_lines "$COMPOSE_FILE" | grep -q "$marker"; then
      fail "Compose de testes referencia recurso de outro ambiente: $marker"
    fi
  done
  if effective_lines "$COMPOSE_FILE" | grep -qE '^[[:space:]]*ports:'; then
    fail "Compose de testes nao pode publicar portas (SPEC §2.3)."
  fi

  # Evidencias e segredos fora da arvore do repositorio (nunca versionaveis).
  case "$EVIDENCE_DIR" in
    "$REPO_ROOT"/*) fail "diretorio de evidencias dentro do repositorio: $EVIDENCE_DIR" ;;
  esac
  case "$SECRETS_DIR" in
    "$REPO_ROOT"/*) fail "diretorio de segredos dentro do repositorio: $SECRETS_DIR" ;;
  esac

  # Exclusao mutua DEV x TESTE (SPEC GRAF-INFRA-01-B). O `teardown` fica de
  # fora: ele remove apenas os recursos do proprio TESTE e precisa continuar
  # disponivel mesmo com o DEV no ar.
  if [[ "$MODE" != "teardown" ]]; then
    assert_dev_environment_stopped
  fi
}

# ------------------------------- exclusao mutua DEV x TESTE (GRAF-INFRA-01-B)
# DEV e TESTE nunca rodam ao mesmo tempo. Esta recusa APENAS ABORTA: nenhum
# container do DEV e parado, reiniciado ou alterado, e nenhum recurso de banco,
# volume ou rede e tocado — a deteccao usa somente `docker ps` (leitura).
DEV_COMPOSE_PROJECT="gpros-grafica-dev"
DEV_CONTAINER_PREFIX="gpros_grafica_dev_"

# Ambiente de DESENVOLVIMENTO ativo? Duas provas independentes:
#   1. label automatica do Compose v2 do projeto `gpros-grafica-dev`;
#   2. prefixo de nomes `gpros_grafica_dev_` (cobre subida sem `-p`).
dev_environment_running() {
  local running

  running="$(docker ps --quiet \
    --filter "label=com.docker.compose.project=$DEV_COMPOSE_PROJECT" 2>/dev/null || true)"
  if [[ -n "$running" ]]; then
    return 0
  fi

  running="$(docker ps --quiet \
    --filter "name=^/${DEV_CONTAINER_PREFIX}" 2>/dev/null || true)"
  if [[ -n "$running" ]]; then
    return 0
  fi

  return 1
}

assert_dev_environment_stopped() {
  # Fail-closed: sem docker nao ha como provar que o DEV esta parado.
  require_cmd docker

  if dev_environment_running; then
    local names
    names="$(docker ps --filter "name=^/${DEV_CONTAINER_PREFIX}" \
      --format '{{.Names}}' 2>/dev/null | tr '\n' ' ' || true)"
    fail "ambiente de DESENVOLVIMENTO ativo (${names:-projeto $DEV_COMPOSE_PROJECT}): DEV e TESTE sao MUTUAMENTE EXCLUSIVOS (GRAF-INFRA-01-B). Nada foi parado. Encerre o DEV conscientemente (docker compose -p $DEV_COMPOSE_PROJECT stop) e repita."
  fi

  info "ambiente de desenvolvimento: parado (exclusao mutua DEV x TESTE verificada)"
}

# ------------------------------------------------------------------- credenciais
ensure_secrets() {
  umask 077
  mkdir -p "$SECRETS_DIR"
  chmod 700 "$SECRETS_DIR"

  local env_file="$SECRETS_DIR/env.mysql"

  if [[ ! -f "$env_file" ]]; then
    info "gerando credenciais exclusivas de teste em $env_file (0600, fora do repositorio)"
    {
      echo "# GPROS Grafica — credenciais EXCLUSIVAS do ambiente de testes (SPEC GRAF-INF-P1)."
      echo "# Arquivo fora do repositorio. Nao versionado. Nao imprimir o conteudo."
      echo "TESTS_MYSQL_ROOT_PASSWORD=$(random_hex 32)"
      echo "TESTS_MYSQL_APP_PASSWORD=$(random_hex 32)"
    } > "$env_file"
    chmod 600 "$env_file"
  fi

  chmod 600 "$env_file"
  # shellcheck disable=SC1090
  . "$env_file"

  [[ -n "${TESTS_MYSQL_ROOT_PASSWORD:-}" ]] || fail "TESTS_MYSQL_ROOT_PASSWORD vazia em $env_file"
  [[ -n "${TESTS_MYSQL_APP_PASSWORD:-}" ]]  || fail "TESTS_MYSQL_APP_PASSWORD vazia em $env_file"
  [[ "$TESTS_MYSQL_ROOT_PASSWORD" != "$TESTS_MYSQL_APP_PASSWORD" ]] || fail "as duas senhas de teste devem ser distintas"

  # Distincao obrigatoria em relacao ao ambiente descartavel do M2.10, quando presente.
  local sanit_env="$HOME/.config/gpros-grafica-sanit/env.mysql"
  if [[ -f "$sanit_env" ]]; then
    local sanit_app
    sanit_app="$(env_value "$sanit_env" SANIT_MYSQL_APP_PASSWORD)"
    [[ "$TESTS_MYSQL_APP_PASSWORD" != "$sanit_app" ]] || fail "senha de teste igual a do ambiente sanit (M2.10)"
  fi

  mkdir -p "$SECRETS_DIR/credentials"
  chmod 700 "$SECRETS_DIR/credentials"
}

ensure_runner_env() {
  umask 077
  local file="$SECRETS_DIR/runner.env"

  if [[ ! -f "$file" ]]; then
    info "gerando $file (env do runner efemero, 0600, fora do repositorio)"
    {
      echo "# GPROS Grafica — env do runner efemero do ambiente de testes (SPEC GRAF-INF-P1)."
      echo "# Gerado por infrastructure/tests/run-suites.sh. Nao versionado."
      echo "APP_ENV=testing"
      echo "APP_NAME=GPROS Grafica (Tests)"
      echo "APP_KEY=base64:$(random_b64 32)"
      echo "APP_DEBUG=true"
      echo "DB_CONNECTION=mysql"
      echo "DB_HOST=$MYSQL_CONTAINER"
      echo "DB_PORT=3306"
      echo "DB_DATABASE=$TEST_DATABASE"
      echo "DB_USERNAME=$TEST_DB_USER"
      echo "DB_PASSWORD=$TESTS_MYSQL_APP_PASSWORD"
      echo "CACHE_STORE=array"
      echo "SESSION_DRIVER=array"
      echo "QUEUE_CONNECTION=sync"
      echo "MAIL_MAILER=array"
      echo "BCRYPT_ROUNDS=4"
      echo "LOG_CHANNEL=stderr"
    } > "$file"
    chmod 600 "$file"
  fi

  chmod 600 "$file"

  # Recusa se o env do runner apontar para qualquer coisa diferente do aprovado.
  local host database username
  host="$(env_value "$file" DB_HOST)"
  database="$(env_value "$file" DB_DATABASE)"
  username="$(env_value "$file" DB_USERNAME)"

  [[ "$host" == "$MYSQL_CONTAINER" ]]   || fail "runner.env aponta DB_HOST para \"$host\" (aprovado: $MYSQL_CONTAINER)"
  [[ "$database" == "$TEST_DATABASE" ]] || fail "runner.env aponta DB_DATABASE para \"$database\" (aprovado: $TEST_DATABASE)"
  [[ "$username" == "$TEST_DB_USER" ]]  || fail "runner.env aponta DB_USERNAME para \"$username\" (aprovado: $TEST_DB_USER)"

  local banned
  for banned in "gpros_sanit" "gpros_grafica_backend" "gpros_network"; do
    if effective_lines "$file" | grep -q "$banned"; then
      fail "runner.env referencia ambiente proibido: $banned"
    fi
  done
}

# ------------------------------------------------------------------ Docker util
compose() {
  docker compose -p "$COMPOSE_PROJECT" -f "$COMPOSE_FILE" --env-file "$SECRETS_DIR/env.mysql" "$@"
}

assert_no_name_conflict() {
  local label

  if docker container inspect "$MYSQL_CONTAINER" >/dev/null 2>&1; then
    label="$(docker inspect "$MYSQL_CONTAINER" --format '{{index .Config.Labels "com.gpros.projeto-compose"}}' 2>/dev/null || true)"
    [[ "$label" == "$COMPOSE_PROJECT" ]] || fail "container $MYSQL_CONTAINER ja existe e NAO pertence a $COMPOSE_PROJECT (colisao de nome)"
  fi

  if docker network inspect "$NETWORK" >/dev/null 2>&1; then
    label="$(docker network inspect "$NETWORK" --format '{{index .Labels "com.gpros.projeto-compose"}}' 2>/dev/null || true)"
    [[ "$label" == "$COMPOSE_PROJECT" ]] || fail "rede $NETWORK ja existe e NAO pertence a $COMPOSE_PROJECT (colisao de nome)"
  fi

  if docker volume inspect "$VOLUME" >/dev/null 2>&1; then
    label="$(docker volume inspect "$VOLUME" --format '{{index .Labels "com.gpros.projeto-compose"}}' 2>/dev/null || true)"
    [[ "$label" == "$COMPOSE_PROJECT" ]] || fail "volume $VOLUME ja existe e NAO pertence a $COMPOSE_PROJECT (colisao de nome)"
  fi
}

# Runner efemero: SEMPRE --rm, anexado SOMENTE a rede de testes, com os dois
# mounts exigidos pelos testes estruturais (backend + frontend:ro) e as
# credenciais passadas por --env-file (nunca em linha de comando).
RUN() {
  docker run --rm \
    --network "$NETWORK" \
    --label "$PROJECT_LABEL" --label "$EPOCH_LABEL" \
    --env-file "$SECRETS_DIR/runner.env" -e APP_ENV=testing \
    -v "$REPO_ROOT/backend":/var/www/html \
    -v "$REPO_ROOT/frontend":/var/www/frontend:ro \
    -v "$SCRIPT_DIR/checks":/var/www/checks:ro \
    -v "$SECRETS_DIR/credentials":/run/gpros-creds \
    -w /var/www/html "$RUNTIME_IMAGE" "$@"
}

# ---------------------------------------------------- provas de isolamento (§5)
verify_isolation() {
  say "== provas de isolamento (SPEC §5.6, §5.7) =="

  docker container inspect "$MYSQL_CONTAINER" >/dev/null 2>&1 || fail "container $MYSQL_CONTAINER nao existe"

  # 1. nenhuma porta publicada
  local published bindings
  published="$(docker port "$MYSQL_CONTAINER" 2>/dev/null || true)"
  [[ -z "$published" ]] || fail "porta publicada pelo MySQL de testes: $published"
  bindings="$(docker inspect "$MYSQL_CONTAINER" --format '{{json .HostConfig.PortBindings}}')"
  [[ "$bindings" == "{}" || "$bindings" == "null" ]] || fail "HostConfig.PortBindings nao vazio: $bindings"
  info "portas publicadas: nenhuma (docker port vazio; PortBindings=$bindings)"

  # 2. anexado somente a rede de testes
  local nets
  nets="$(docker inspect "$MYSQL_CONTAINER" --format '{{range $k, $v := .NetworkSettings.Networks}}{{$k}} {{end}}')"
  [[ "$nets" == "$NETWORK " ]] || fail "MySQL de testes anexado a rede inesperada: [$nets]"
  info "redes do MySQL de testes: [$nets]"

  # 3. rede interna e com membros exclusivos do projeto
  local internal members member label
  internal="$(docker network inspect "$NETWORK" --format '{{.Internal}}')"
  [[ "$internal" == "true" ]] || fail "rede $NETWORK nao e interna (internal=$internal)"
  members="$(docker network inspect "$NETWORK" --format '{{range .Containers}}{{.Name}} {{end}}')"
  info "rede $NETWORK: internal=$internal | membros=[${members}]"
  for member in $members; do
    label="$(docker inspect "$member" --format '{{index .Config.Labels "com.gpros.projeto-compose"}}' 2>/dev/null || true)"
    [[ "$label" == "$COMPOSE_PROJECT" ]] || fail "membro $member anexado a $NETWORK sem label $COMPOSE_PROJECT"
  done

  # 4. nenhum container persistente dentro da rede de testes
  local banned
  for banned in gpros_grafica_backend gpros_sanit_mysql gpros_mysql gpros_backend gpros_frontend; do
    case " $members " in
      *" $banned "*) fail "container persistente $banned anexado a $NETWORK" ;;
    esac
  done
  info "containers persistentes na rede de testes: nenhum"

  # 5. volume exclusivo, com label do projeto
  local vlabel
  vlabel="$(docker volume inspect "$VOLUME" --format '{{index .Labels "com.gpros.projeto-compose"}}')"
  [[ "$vlabel" == "$COMPOSE_PROJECT" ]] || fail "volume $VOLUME sem label do projeto (label=$vlabel)"
  info "volume exclusivo: $VOLUME (label=$vlabel)"

  # 6. backend persistente intacto e fora da rede de testes
  local backend_nets backend_status
  backend_status="$(docker inspect gpros_grafica_backend --format '{{.State.Status}}' 2>/dev/null || echo 'ausente')"
  backend_nets="$(docker inspect gpros_grafica_backend --format '{{range $k, $v := .NetworkSettings.Networks}}{{$k}} {{end}}' 2>/dev/null || true)"
  case " $backend_nets " in
    *" $NETWORK "*) fail "gpros_grafica_backend pertence a $NETWORK" ;;
  esac
  info "gpros_grafica_backend: status=$backend_status | redes=[$backend_nets] (nenhuma alteracao feita)"

  docker container inspect "$MYSQL_CONTAINER" \
    > "$OUT_DIR/isolation-docker-inspect.txt" 2>&1 || true
  docker network inspect "$NETWORK" > "$OUT_DIR/isolation-network-inspect.txt" 2>&1 || true
}

# ------------------------------------------------------------------- evidencia
record_git_state() {
  local suffix="$1"
  {
    echo "# Estado do Git — GRAF-INF-P1 ($(date -u '+%Y-%m-%dT%H:%M:%SZ'))"
    echo "branch=$(git -C "$REPO_ROOT" branch --show-current 2>/dev/null || echo '-')"
    echo "head=$(git -C "$REPO_ROOT" rev-parse HEAD 2>/dev/null || echo '-')"
    echo '--- git status --porcelain ---'
    git -C "$REPO_ROOT" status --porcelain 2>/dev/null || true
  } > "$OUT_DIR/git-state-$suffix.txt" 2>&1 || true
}

snapshot_host() {
  local suffix="$1"
  {
    echo "# Containers do host ($(date -u '+%Y-%m-%dT%H:%M:%SZ'))"
    docker ps -a --format '{{.Names}}\t{{.Image}}\t{{.Status}}\t{{.Ports}}' 2>&1 || true
    echo '--- redes com prefixo gpros ---'
    docker network ls --format '{{.Name}}\t{{.Driver}}' 2>&1 | grep '^gpros' || true
    echo '--- volumes com prefixo gpros ---'
    docker volume ls --format '{{.Driver}}\t{{.Name}}' 2>&1 | grep gpros || true
  } > "$OUT_DIR/host-$suffix.txt" 2>&1 || true
}

# ---------------------------------------------------------------------- passos
step_up() {
  say '== 1/5 infraestrutura: MySQL 8.0 exclusivo de testes =='
  assert_no_name_conflict
  compose up -d --wait
  docker inspect "$MYSQL_CONTAINER" \
    --format 'status={{.State.Status}} health={{if .State.Health}}{{.State.Health.Status}}{{end}} image={{.Config.Image}} id={{.Id}}' \
    | tee "$OUT_DIR/mysql-status.txt"
}

step_migrate() {
  say '== 2/5 migrations oficiais (database/migrations-core) no banco de testes =='
  run_capture migrate        php artisan migrate --force
  run_capture migrate-status php artisan migrate:status
}

step_provision() {
  say '== 3/5 provisionamento oficial do Core =='
  run_capture provision php artisan gpros:provision-core --credentials-file=/run/gpros-creds/core-credentials.json
}

step_checks() {
  say '== 4/5 verificacoes fail-closed do ambiente =='
  run_capture checks php /var/www/checks/environment.php
  grep '^info -' "$OUT_DIR/checks.log" 2>/dev/null | sed 's/^/  /' || true
}

step_suites() {
  say '== 5/5 suite completa (execucao serial) =='
  run_suite unit    php vendor/bin/phpunit tests/Unit --colors=never
  run_suite feature php vendor/bin/phpunit tests/Feature --colors=never
  run_suite full    php vendor/bin/phpunit --colors=never
}

run_capture() {
  local name="$1"
  shift
  local log="$OUT_DIR/$name.log" code=0
  set +e
  RUN "$@" > "$log" 2>&1
  code=$?
  set -e
  printf '%-14s EXIT=%s LOG=%s\n' "$name" "$code" "$log" | tee -a "$SUMMARY"
  [[ $code -eq 0 ]] || FAILED=1
  return 0
}

run_suite() {
  local name="$1"
  shift
  local log="$OUT_DIR/$name.log" code=0 start end result
  start="$(date +%s)"
  set +e
  RUN "$@" > "$log" 2>&1
  code=$?
  set -e
  end="$(date +%s)"
  SUITES_RAN=1
  [[ "$name" == "full" ]] && SUITE_EXIT=$code
  result="$(grep -E 'Tests:|OK \(' "$log" 2>/dev/null | tail -n 2 | tr '\n' ' ' || true)"
  printf '%-8s EXIT=%s DURATION=%ss %s\n' "$name" "$code" "$((end - start))" "$result" | tee -a "$SUMMARY"
  [[ $code -eq 0 ]] || FAILED=1
  return 0
}

# ---------------------------------------------------------------------- modos
usage() {
  cat <<'USO'
Uso: infrastructure/tests/run-suites.sh [modo]

  all (padrao) | infra | migrate | provision | checks | suites | verify | teardown
USO
}

prepare_common() {
  mkdir -p "$OUT_DIR"
  acquire_lock
  assert_scope
  record_git_state initial
  snapshot_host initial
  : > "$SUMMARY"
}

prepare_runner() {
  ensure_secrets
  ensure_runner_env
}

cd "$REPO_ROOT"

case "$MODE" in
  all)
    prepare_common
    prepare_runner
    step_up
    verify_isolation
    step_migrate
    step_provision
    step_checks
    step_suites
    verify_isolation
    record_git_state final
    snapshot_host final
    ;;
  infra)
    prepare_common
    prepare_runner
    step_up
    verify_isolation
    ;;
  migrate)   prepare_common; prepare_runner; step_migrate ;;
  provision) prepare_common; prepare_runner; step_provision ;;
  checks)    prepare_common; prepare_runner; step_checks ;;
  suites)    prepare_common; prepare_runner; step_suites ;;
  verify)    prepare_common; verify_isolation ;;
  teardown)
    # A confirmacao e verificada ANTES de qualquer escrita de evidencia: uma
    # recusa do teardown nao deve truncar o resultado da execucao anterior.
    [[ "${GPROPS_TESTS_CONFIRM_TEARDOWN:-}" == "yes" ]] \
      || fail "teardown exige GPROPS_TESTS_CONFIRM_TEARDOWN=yes e remove SOMENTE os recursos de $COMPOSE_PROJECT"
    prepare_common
    prepare_runner
    assert_no_name_conflict
    compose down -v
    ;;
  -h|--help|help) usage; exit 0 ;;
  *) usage; fail "modo desconhecido: $MODE" ;;
esac

say '== resultado =='
printf 'steps_failed=%s suite_exit=%s suites_ran=%s\n' "$FAILED" "$SUITE_EXIT" "$SUITES_RAN" | tee -a "$SUMMARY"
printf 'evidencias: %s\n' "$OUT_DIR"

if [[ $FAILED -ne 0 ]]; then
  exit 1
fi

if [[ $SUITES_RAN -ne 0 ]]; then
  # Codigo de saida REAL da suite (SPEC §4.6).
  exit "$SUITE_EXIT"
fi

exit 0

