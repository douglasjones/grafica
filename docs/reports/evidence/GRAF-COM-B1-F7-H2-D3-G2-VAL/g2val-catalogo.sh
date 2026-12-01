#!/usr/bin/env bash
# ============================================================================
# GRAF-COM-B1-F7-H2-D3-G2-VAL-01 — medição do catálogo em banco ISOLADO
#
# Fluxo real medido: `php artisan migrate --force` → `php artisan
# gpros:provision-instance --force`, num schema PRÓPRIO dentro do MySQL 8.0
# exclusivo do ambiente de testes (SPEC GRAF-INF-P1). Nada é executado contra
# o banco de desenvolvimento, homologação ou produção.
#
# Recusas (fail-stop), antes de qualquer escrita:
#   * container/rede fora dos identificadores aprovados;
#   * MySQL de testes com porta publicada ou rede não interna;
#   * schema de medição diferente de `gpros_g2val_catalog`;
#   * arquivo de credenciais fora de `$HOME/.config/gpros-grafica-tests`.
#
# Uso: bash docs/reports/evidence/GRAF-COM-B1-F7-H2-D3-G2-VAL/g2val-catalogo.sh
# ============================================================================
set -Eeuo pipefail

MYSQL_CONTAINER="gpros_grafica_tests_mysql"
NETWORK="gpros_grafica_tests_network"
DB_NAME="gpros_g2val_catalog"
RUNTIME_IMAGE="gpros-grafica-runtime:local"
SECRETS_DIR="${GPROS_TESTS_SECRETS_DIR:-$HOME/.config/gpros-grafica-tests}"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../../../.." && pwd)"
OUT_DIR="$SCRIPT_DIR/out"
LOG_DIR="$SCRIPT_DIR/logs"

say()  { printf '\033[1m%s\033[0m\n' "$*"; }
info() { printf '  %s\n' "$*"; }
die()  { printf '\033[31mRECUSADO:\033[0m %s\n' "$*" >&2; exit 1; }

# ---------------------------------------------------------------- recusas
[[ "$DB_NAME" == "gpros_g2val_catalog" ]] || die "schema fora do aprovado: $DB_NAME"
[[ "$(basename "$REPO_ROOT")" == "gpros-grafica" ]] || die "raiz inesperada: $REPO_ROOT"
docker container inspect "$MYSQL_CONTAINER" >/dev/null 2>&1 || die "container $MYSQL_CONTAINER ausente"
[[ "$(docker inspect "$MYSQL_CONTAINER" --format '{{.State.Health.Status}}')" == "healthy" ]] || die "MySQL de testes sem health=healthy"
[[ -z "$(docker port "$MYSQL_CONTAINER" 2>/dev/null || true)" ]] || die "MySQL de testes publica porta"
[[ "$(docker network inspect "$NETWORK" --format '{{.Internal}}')" == "true" ]] || die "rede $NETWORK não é interna"
case "$SECRETS_DIR" in
  "$REPO_ROOT"/*) die "credenciais dentro do repositório: $SECRETS_DIR" ;;
esac
[[ -f "$SECRETS_DIR/env.mysql" && -f "$SECRETS_DIR/runner.env" ]] || die "credenciais de teste ausentes em $SECRETS_DIR"

ROOT_PW="$(sed -n 's/^TESTS_MYSQL_ROOT_PASSWORD=//p' "$SECRETS_DIR/env.mysql" | head -n1)"
APP_USER="$(sed -n 's/^DB_USERNAME=//p' "$SECRETS_DIR/runner.env" | head -n1)"
[[ -n "$ROOT_PW" && -n "$APP_USER" ]] || die "não foi possível ler as credenciais de teste"

mkdir -p "$OUT_DIR" "$LOG_DIR"

# Runner efêmero: rede exclusiva, sem porta, credenciais por --env-file e
# `DB_DATABASE` sobrescrito para o schema de medição.
RUN() {
  docker run --rm \
    --network "$NETWORK" \
    --env-file "$SECRETS_DIR/runner.env" \
    -e APP_ENV=testing \
    -e DB_DATABASE="$DB_NAME" \
    -e G2VAL_MIGRATE_SNAPSHOT=/var/www/g2val/out/catalog-after-migrate.json \
    -v "$REPO_ROOT/backend":/var/www/html \
    -v "$SCRIPT_DIR":/var/www/g2val:ro \
    -w /var/www/html "$RUNTIME_IMAGE" "$@"
}

# ------------------------------------------------------- 1. schema isolado
say '== 1/4 schema de medição isolado =='
docker exec -e MYSQL_PWD="$ROOT_PW" "$MYSQL_CONTAINER" mysql -uroot -e "
  DROP DATABASE IF EXISTS \`$DB_NAME\`;
  CREATE DATABASE \`$DB_NAME\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  GRANT ALL PRIVILEGES ON \`$DB_NAME\`.* TO '$APP_USER'@'%';
  FLUSH PRIVILEGES;"
docker exec -e MYSQL_PWD="$ROOT_PW" "$MYSQL_CONTAINER" mysql -uroot -N -B -e "
  SELECT CONCAT('schema=', schema_name, ' charset=', default_character_set_name)
    FROM information_schema.schemata WHERE schema_name = '$DB_NAME';"
docker exec -e MYSQL_PWD="$ROOT_PW" "$MYSQL_CONTAINER" mysql -uroot -N -B -e "
  SELECT CONCAT('bancos_do_container=', GROUP_CONCAT(schema_name ORDER BY schema_name))
    FROM information_schema.schemata;"

# ------------------------------------------------------------- 2. migrate
say '== 2/4 migrations oficiais (database/migrations-core) =='
set +e
RUN php artisan migrate --force > "$LOG_DIR/g2val-migrate.txt" 2>&1
MIGRATE_EXIT=$?
set -e
printf 'migrate_exit=%s log=%s\n' "$MIGRATE_EXIT" "$LOG_DIR/g2val-migrate.txt"
[[ $MIGRATE_EXIT -eq 0 ]] || { tail -n 40 "$LOG_DIR/g2val-migrate.txt"; exit 1; }

RUN php artisan migrate:status > "$LOG_DIR/g2val-migrate-status.txt" 2>&1 || true
RUN php /var/www/g2val/g2val-measure.php after-migrate > "$OUT_DIR/catalog-after-migrate.json"
info "after-migrate: $(grep -o '"modules_total": [0-9]*' "$OUT_DIR/catalog-after-migrate.json" | head -n1)"

# ----------------------------------------------------- 3. provision-instance
say '== 3/4 gpros:provision-instance --force =='
set +e
RUN php artisan gpros:provision-instance --force > "$LOG_DIR/g2val-provision-instance.txt" 2>&1
PROVISION_EXIT=$?
set -e
printf 'provision_exit=%s log=%s\n' "$PROVISION_EXIT" "$LOG_DIR/g2val-provision-instance.txt"
[[ $PROVISION_EXIT -eq 0 ]] || { tail -n 40 "$LOG_DIR/g2val-provision-instance.txt"; exit 1; }

# A fotografia das migrations entra no cálculo de interseção/união (via `RUN`).
RUN php /var/www/g2val/g2val-measure.php after-provision > "$OUT_DIR/catalog-after-provision.json"

say '== 4/4 medição final =='
cat "$OUT_DIR/catalog-after-provision.json"

say '== resultado =='
printf 'schema=%s migrate_exit=%s provision_exit=%s\n' "$DB_NAME" "$MIGRATE_EXIT" "$PROVISION_EXIT"
printf 'evidencias: %s\n' "$OUT_DIR"
