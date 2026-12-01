#!/usr/bin/env bash
# ============================================================================
# SPEC GRAF-COM-B1-F7-H2-P10-VAL-01 — validação do FIX-01 no fluxo REAL de
# `php artisan migrate`.
#
# O que este runner faz, e só isso:
#   1. guardas de isolamento (rede interna de testes, imagem runtime, sem porta
#      publicada) — aborta se qualquer pré-condição mudar;
#   2. cria um schema DESCARTÁVEL novo (`gpros_p10_val_<utc>`) e um usuário
#      exclusivo (`p10val_<utc>`) com privilégio apenas nesse schema;
#   3. executa `php artisan migrate --force` do zero, sem provisionamento;
#   4. mede o catálogo, as permissões e a integridade por `p10-inventory.php`;
#   5. reexecuta `migrate` (idempotência) e um probe de reaplicação com módulo
#      desativado (R6: nada é reativado);
#   6. remove APENAS o schema e o usuário que criou (trap de saída).
#
# Proibições respeitadas:
#   * NÃO usa `gpros_grafica_tests` nem `gpros_grafica_f7h2` como alvo — só os lê
#     por `SELECT` para provar que ficaram intactos;
#   * NÃO executa `gpros:provision-core` (nem como preparação nem como correção);
#   * NÃO altera `runner.env` nem qualquer configuração persistente: o env do
#     runner é montado num arquivo temporário 0600 removido ao final;
#   * NÃO toca em container/rede/volume de outros projetos.
#
# Uso:
#   bash p10-val.sh
# ============================================================================
set -Eeuo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
OUT_DIR="${OUT_DIR:-$SCRIPT_DIR/out}"
SECRETS_DIR="${HOME}/.config/gpros-grafica-tests"
NETWORK="gpros_grafica_tests_network"
RUNTIME_IMAGE="gpros-grafica-runtime:local"
MYSQL_CONTAINER="gpros_grafica_tests_mysql"
SHARED_TESTS="gpros_grafica_tests"
SHARED_F7H2="gpros_grafica_f7h2"

# Schemas que nunca podem ser alvo (comparação literal).
FORBIDDEN_TARGETS=" $SHARED_TESTS $SHARED_F7H2 gpros gpros_sanit mysql information_schema performance_schema sys "

STAMP="$(date -u '+%Y%m%d%H%M%S')"
SCHEMA="gpros_p10_val_${STAMP}"
DB_USER="p10val_${STAMP}"
DB_PASS="$(openssl rand -hex 16)"

TMP_DIR="$(mktemp -d "${TMPDIR:-/tmp}/gpros-p10-val.XXXXXX")"
ENV_FILE="$TMP_DIR/runner.env"
SUMMARY="$OUT_DIR/summary.txt"

CHECKS=0
FAILS=0

say()  { printf '\n\033[1m== %s\033[0m\n' "$*"; }
info() { printf '   %s\n' "$*"; }

fail() {
  printf '\033[31mABORTADO:\033[0m %s\n' "$*" >&2
  printf 'ABORTADO: %s\n' "$*" >> "$SUMMARY" 2>/dev/null || true
  exit 1
}

pass() {
  CHECKS=$((CHECKS + 1))
  printf 'PASS %s\n' "$*" | tee -a "$SUMMARY"
}

failchk() {
  CHECKS=$((CHECKS + 1))
  FAILS=$((FAILS + 1))
  printf 'FAIL %s\n' "$*" | tee -a "$SUMMARY"
}

# expect_eq <label> <esperado> <obtido>
expect_eq() {
  if [[ "$2" == "$3" ]]; then pass "$1 = $3"; else failchk "$1 (esperado=$2 obtido=$3)"; fi
}

# expect_zero <label> <valor>
expect_zero() {
  if [[ "$2" == "0" ]]; then pass "$1 = 0"; else failchk "$1 (esperado=0 obtido=$2)"; fi
}

# inv <arquivo> <chave> — lê `chave=valor` do inventário.
inv() {
  sed -n "s/^$2=//p" "$1" | head -1
}

# done_count <log> — conta migrations distintas efetivamente aplicadas.
# Não dá para contar linhas com `DONE`: quando a migration emite `Log::`, o
# artisan intercala a linha de log no meio do progresso e o `DONE` cai numa
# linha seguinte (`... \n. 52.20ms DONE`). Contando nomes de arquivo distintos,
# o resultado é imune a esse emaranhado e ao cabeçalho
# `Creating migration table ... DONE`.
done_count() {
  { grep -oE '[0-9]{4}_[0-9]{2}_[0-9]{2}_[0-9]{6}_[A-Za-z0-9_]+' "$1" || true; } \
    | sort -u | wc -l | tr -d ' '
}

# run_inventory <log> — executa o inventário e converte falha/ruído em assertiva
# (nunca aborta a rodada inteira por causa do instrumento de medição).
run_inventory() {
  local log="$1" rc
  set +e
  RUN_P10 "$log" php /opt/p10/p10-inventory.php full
  rc=$?
  set -e
  if [[ "$rc" != "0" ]]; then
    failchk "inventário falhou com EXIT=$rc (ver $(basename "$log"))"
  fi
  expect_zero "inventário sem erro fatal/aviso PHP ($(basename "$log"))" \
    "$(grep -Ec 'Fatal error|Uncaught|Warning:' "$log" || true)"
}

mysql_root() {
  # SQL entra por STDIN; a senha de root vem do próprio ambiente do container
  # (`MYSQL_ROOT_PASSWORD`), nunca de argv nem de arquivo.
  docker exec -i "$MYSQL_CONTAINER" sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot -N -B "$@"' -- "$@"
}

cleanup() {
  local rc=$?
  set +e
  if [[ "${CLEANUP_DONE:-0}" == "1" ]]; then exit "$rc"; fi
  CLEANUP_DONE=1
  if [[ "${SCHEMA_CREATED:-0}" == "1" ]]; then
    say "limpeza — removendo SOMENTE o schema descartável e o usuário desta execução"
    {
      printf 'DROP DATABASE IF EXISTS `%s`;\n' "$SCHEMA"
      printf "DROP USER IF EXISTS '%s'@'%%';\n" "$DB_USER"
      printf 'FLUSH PRIVILEGES;\n'
    } | mysql_root > "$OUT_DIR/cleanup.log" 2>&1
    {
      echo "# verificação pós-limpeza ($(date -u '+%Y-%m-%dT%H:%M:%SZ'))"
      echo "schema_restante=$(mysql_root -e "SHOW DATABASES LIKE '${SCHEMA}';" | tr -d '\n')"
      echo "usuario_restante=$(mysql_root -e "SELECT user FROM mysql.user WHERE user = '${DB_USER}';" | tr -d '\n')"
      echo "bancos_apos=$(mysql_root -e 'SHOW DATABASES;' | tr '\n' ' ')"
    } >> "$OUT_DIR/cleanup.log" 2>&1
  fi
  rm -rf "$TMP_DIR"
  exit "$rc"
}
trap cleanup EXIT INT TERM
mkdir -p "$OUT_DIR"
: > "$SUMMARY"
# Sem `exec > >(tee …)`: no bash 3.2 desta máquina a substituição de processo
# engolia a saída. O log íntegro é produzido pelo próprio chamador
# (`bash p10-val.sh 2>&1 | tee out/run.log`), e `pass`/`failchk` também gravam
# em `out/summary.txt`.

say "0. guardas de isolamento"
case "$FORBIDDEN_TARGETS" in
  *" $SCHEMA "*) fail "nome de schema sorteado colide com alvo proibido: $SCHEMA" ;;
esac
[[ -f "$SECRETS_DIR/runner.env" ]] || fail "runner.env ausente em $SECRETS_DIR"
command -v docker >/dev/null || fail "docker indisponível"
docker inspect -f '{{.State.Health.Status}}' "$MYSQL_CONTAINER" 2>/dev/null | grep -qx healthy \
  || fail "container $MYSQL_CONTAINER ausente ou não saudável"
docker image inspect "$RUNTIME_IMAGE" >/dev/null 2>&1 || fail "imagem $RUNTIME_IMAGE ausente"
docker network inspect "$NETWORK" >/dev/null 2>&1 || fail "rede $NETWORK ausente"
NETWORK_INTERNAL="$(docker network inspect -f '{{.Internal}}' "$NETWORK")"
expect_eq "rede de testes é interna (sem rota para a internet)" "true" "$NETWORK_INTERNAL"
pass "schema descartável sorteado: $SCHEMA (usuário exclusivo $DB_USER)"

say "1. estado ANTES (somente leitura) — git e bancos compartilhados"
REPO_ROOT="$(git -C "$SCRIPT_DIR" rev-parse --show-toplevel)"
git -C "$REPO_ROOT" status --porcelain > "$OUT_DIR/git-status-antes.txt"
git -C "$REPO_ROOT" rev-parse HEAD > "$OUT_DIR/git-head.txt"
info "HEAD=$(cat "$OUT_DIR/git-head.txt")"
info "entradas em git status --porcelain: $(wc -l < "$OUT_DIR/git-status-antes.txt" | tr -d ' ')"

{
  echo "# estado dos bancos compartilhados ANTES ($(date -u '+%Y-%m-%dT%H:%M:%SZ')) — somente SELECT"
  mysql_root -e "SELECT table_schema, COUNT(*) AS tabelas FROM information_schema.tables WHERE table_schema IN ('${SHARED_TESTS}','${SHARED_F7H2}') GROUP BY table_schema ORDER BY table_schema;"
  mysql_root -e "SELECT '${SHARED_TESTS}' AS banco, COUNT(*) AS migrations FROM ${SHARED_TESTS}.migrations UNION ALL SELECT '${SHARED_F7H2}', COUNT(*) FROM ${SHARED_F7H2}.migrations;"
  mysql_root -e "SELECT '${SHARED_TESTS}' AS banco, COUNT(*) AS modules FROM ${SHARED_TESTS}.modules UNION ALL SELECT '${SHARED_F7H2}', COUNT(*) FROM ${SHARED_F7H2}.modules;"
  mysql_root -e 'SHOW DATABASES;'
} > "$OUT_DIR/bancos-compartilhados-antes.txt" 2>&1
sed 's/^/   /' "$OUT_DIR/bancos-compartilhados-antes.txt"

BEFORE_TESTS_MIG="$(mysql_root -e "SELECT COUNT(*) FROM ${SHARED_TESTS}.migrations;")"
BEFORE_TESTS_MOD="$(mysql_root -e "SELECT COUNT(*) FROM ${SHARED_TESTS}.modules;")"
BEFORE_F7H2_MIG="$(mysql_root -e "SELECT COUNT(*) FROM ${SHARED_F7H2}.migrations;")"
BEFORE_F7H2_MOD="$(mysql_root -e "SELECT COUNT(*) FROM ${SHARED_F7H2}.modules;")"
info "baseline: ${SHARED_TESTS}=${BEFORE_TESTS_MIG}mig/${BEFORE_TESTS_MOD}mod  ${SHARED_F7H2}=${BEFORE_F7H2_MIG}mig/${BEFORE_F7H2_MOD}mod"

say "2. inventário oficial de migrations-core"
MIGRATION_LIST="$OUT_DIR/migrations-core-files.txt"
find "$REPO_ROOT/backend/database/migrations-core" -maxdepth 1 -type f -name '*.php' | sort > "$MIGRATION_LIST"
MIGRATION_FILES="$(wc -l < "$MIGRATION_LIST" | tr -d ' ')"
info "arquivos .php em backend/database/migrations-core: $MIGRATION_FILES"
info "arquivos provision_commercial* (inclui o de catálogo, de 20/out): $(grep -c 'provision_commercial' "$MIGRATION_LIST" || true)"



say "3. criação do schema descartável e do usuário exclusivo"
{
  printf 'CREATE DATABASE `%s` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;\n' "$SCHEMA"
  printf "CREATE USER '%s'@'%%' IDENTIFIED BY '%s';\n" "$DB_USER" "$DB_PASS"
  printf "GRANT ALL PRIVILEGES ON \`%s\`.* TO '%s'@'%%';\n" "$SCHEMA" "$DB_USER"
  printf 'FLUSH PRIVILEGES;\n'
} | mysql_root > "$OUT_DIR/schema-create.log" 2>&1 || fail "falha ao criar schema/usuário (ver schema-create.log)"
SCHEMA_CREATED=1
pass "schema $SCHEMA criado (usuário $DB_USER só tem privilégio nele)"
expect_eq "schema recém-criado está vazio (0 tabelas)" "0" \
  "$(mysql_root -e "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='${SCHEMA}';")"
expect_eq "privilégio do usuário exclusivo limitado ao schema descartável" "1" \
  "$(mysql_root -e "SELECT COUNT(*) FROM mysql.db WHERE Db='${SCHEMA}' AND User='${DB_USER}';")"

# Env do runner: arquivo temporário 0600 com SOMENTE os overrides. Entra como
# último `--env-file`, portanto vence as chaves homônimas do runner.env sem
# modificá-lo (precedência verificada: o último arquivo ganha).
(
  umask 077
  {
    echo "APP_ENV=testing"
    echo "DB_DATABASE=$SCHEMA"
    echo "DB_USERNAME=$DB_USER"
    echo "DB_PASSWORD=$DB_PASS"
  } > "$ENV_FILE"
)
chmod 600 "$ENV_FILE"
info "overrides de conexão em arquivo temporário (schema/usuário visíveis, senha não)"

# RUN_P10 <log> <comando...> — container efêmero, rede interna, backend montado.
RUN_P10() {
  local log="$1"
  shift
  docker run --rm \
    --network "$NETWORK" \
    --env-file "$SECRETS_DIR/runner.env" \
    --env-file "$ENV_FILE" \
    -v "$REPO_ROOT/backend":/var/www/html \
    -v "$SCRIPT_DIR":/opt/p10:ro \
    -w /var/www/html "$RUNTIME_IMAGE" "$@" > "$log" 2>&1
}

say "4. execução 1 — php artisan migrate --force sobre base vazia (sem provisionamento)"
set +e
RUN_P10 "$OUT_DIR/e1-migrate.log" php artisan migrate --force
E1_EXIT=$?
set -e
if [[ "$E1_EXIT" == "0" ]]; then pass "execução 1 terminou com EXIT=0"; else failchk "execução 1 terminou com EXIT=$E1_EXIT (ver e1-migrate.log)"; fi
sed 's/^/   | /' "$OUT_DIR/e1-migrate.log" | head -20

E1_DONE="$(done_count "$OUT_DIR/e1-migrate.log")"
expect_eq "execução 1 aplicou todas as migrations de migrations-core" "$MIGRATION_FILES" "$E1_DONE"
expect_zero "execução 1 não emitiu exceção/SQLSTATE" \
  "$(grep -Eic 'SQLSTATE|RuntimeException|ErrorException|Migration failed' "$OUT_DIR/e1-migrate.log" || true)"
expect_zero "execução 1 não invocou o provisionamento" \
  "$(grep -c 'gpros:provision' "$OUT_DIR/e1-migrate.log" || true)"
# H2-P02/A1: em base vazia a raiz `commercial` não existe e M-A a cria, emitindo
# UMA anomalia declarada (`parent_module_bootstrapped`). É o caminho esperado.
expect_eq "execução 1 registrou exatamente 1 anomalia (bootstrap da raiz comercial)" "1" \
  "$(grep -c 'parent_module_bootstrapped' "$OUT_DIR/e1-migrate.log" || true)"

say "5. inventário pós execução 1"
run_inventory "$OUT_DIR/e1-inventory.txt"
E1_INV="$OUT_DIR/e1-inventory.txt"
sed -n '/^\[commercial\]/,/^\[permissions\]/p' "$E1_INV" | sed 's/^/   | /'

# Sanidade do instrumento: se o inventário não enxergar o próprio schema criado,
# todas as assertivas abaixo passariam às cegas. Estas duas provam o contrário.
# O conjunto de DDL do produto é de 53 tabelas base (medido também nos bancos
# compartilhados), então o piso de sanidade é 50, não 100.
E1_TABLES="$(inv "$E1_INV" schema.tables_total)"
if [[ "${E1_TABLES:-0}" -ge 50 ]]; then
  pass "inventário enxerga o schema criado ($E1_TABLES tabelas base)"
else
  failchk "inventário cego: schema.tables_total=$E1_TABLES (esperado >= 50)"
fi
E1_MODCOLS="$(inv "$E1_INV" modules.columns)"
if printf '%s' "$E1_MODCOLS" | grep -q 'parent_id'; then
  pass "inventário leu as colunas de modules ($(printf '%s' "$E1_MODCOLS" | tr ',' ' ' | wc -w | tr -d ' ') colunas)"
else
  failchk "inventário não leu as colunas de modules: '$E1_MODCOLS'"
fi

expect_eq "migrations registradas após a execução 1" "$MIGRATION_FILES" "$(inv "$E1_INV" migrations.total)"
expect_zero "migrations duplicadas" "$(inv "$E1_INV" migrations.duplicadas)"
expect_eq "execução 1 gravou um único batch" "1" "$(inv "$E1_INV" migrations.batches)"
expect_zero "nenhuma tabela obrigatória ausente" \
  "$(grep -c 'schema.table.*=AUSENTE' "$E1_INV" || true)"
if [[ "$(inv "$E1_INV" commercial.testemunhas_provisionamento)" == "ausentes" ]]; then
  pass "nenhuma testemunha de provisionamento (dashboard/adm/cpanel ausentes)"
else
  failchk "testemunhas de provisionamento presentes: $(inv "$E1_INV" commercial.testemunhas_provisionamento)"
fi

ROOT_ID="$(inv "$E1_INV" commercial.root_id)"
info "módulo raiz comercial: id=$ROOT_ID"
if [[ "$ROOT_ID" != "AUSENTE" ]]; then pass "módulo raiz 'commercial' existe"; else failchk "módulo raiz 'commercial' AUSENTE"; fi

for scope in commercial.configurations commercial.cost_rules commercial.pricing_policies; do
  line="$(inv "$E1_INV" "commercial.scope.$scope")"
  info "$scope -> $line"
  if [[ "$line" == "AUSENTE" || -z "$line" ]]; then
    failchk "escopo $scope ausente após a execução 1"
    continue
  fi
  pass "escopo $scope criado na execução 1"
  case "$line" in
    *"parent=$ROOT_ID "*) pass "  $scope pendurado no módulo raiz ($ROOT_ID)" ;;
    *) failchk "  $scope com parent inesperado (esperado=$ROOT_ID)" ;;
  esac
  case "$line" in
    *"level=3 "*) pass "  $scope no nível 3" ;;
    *) failchk "  $scope fora do nível 3" ;;
  esac
  case "$line" in
    *"route=NULL "*) pass "  $scope sem rota (não publica menu)" ;;
    *) failchk "  $scope com rota publicada" ;;
  esac
  case "$line" in
    *"active=1 "*) pass "  $scope nasce ativo" ;;
    *) failchk "  $scope nasceu inativo" ;;
  esac
done

expect_zero "concessões de grupo criadas em base sem grupos" "$(inv "$E1_INV" permissions.group_module_permissions)"
expect_zero "concessões de template criadas em base sem templates" "$(inv "$E1_INV" permissions.group_template_permissions)"
expect_zero "empresas criadas pela execução 1" "$(inv "$E1_INV" permissions.companies)"
expect_zero "usuários criados pela execução 1" "$(inv "$E1_INV" permissions.users)"

say "6. integridade estrutural pós execução 1"
expect_eq "linhas do catálogo comercial (raiz + 3 escopos)" "4" "$(inv "$E1_INV" commercial.rows)"
for key in \
  integrity.modules_parent_orfao \
  integrity.modules_nivel_inconsistente \
  integrity.modules_raiz_nivel_invalido \
  integrity.modules_slug_duplicado \
  integrity.gmp_grupo_orfao \
  integrity.gmp_modulo_orfao \
  integrity.gmp_empresa_orfao \
  integrity.gmp_empresa_divergente \
  integrity.gmp_duplicado \
  integrity.gtp_modulo_orfao \
  integrity.gtp_template_orfao \
  integrity.gtp_duplicado ; do
  expect_zero "$key" "$(inv "$E1_INV" "$key")"
done
FKS="$(inv "$E1_INV" integrity.fks_declaradas)"
UNIQUES="$(inv "$E1_INV" integrity.unique_declarados)"
info "FKs declaradas no schema: $FKS · UNIQUEs declarados: $UNIQUES"
if [[ "${FKS:-0}" -gt 0 ]]; then pass "DDL saiu com chaves estrangeiras declaradas ($FKS)"; else failchk "nenhuma FK declarada (DDL incompleto)"; fi

R1_FINGERPRINT="$(inv "$E1_INV" fingerprint.sha256)"
info "fingerprint pós execução 1: $R1_FINGERPRINT"
if [[ -n "$R1_FINGERPRINT" ]]; then pass "fingerprint calculado sobre o estado 1"; else failchk "fingerprint vazio no estado 1"; fi

say "7. execução 2 — idempotência do fluxo real de migrate"
set +e
RUN_P10 "$OUT_DIR/e2-migrate.log" php artisan migrate --force
E2_EXIT=$?
set -e
if [[ "$E2_EXIT" == "0" ]]; then pass "execução 2 terminou com EXIT=0"; else failchk "execução 2 terminou com EXIT=$E2_EXIT"; fi
sed 's/^/   | /' "$OUT_DIR/e2-migrate.log" | head -10
if grep -qi 'Nothing to migrate' "$OUT_DIR/e2-migrate.log"; then
  pass "execução 2 não tinha nada a migrar (idempotência)"
else
  failchk "execução 2 relatou migrations pendentes"
fi
expect_zero "execução 2 não aplicou nenhuma migration (0 DONE)" \
  "$(done_count "$OUT_DIR/e2-migrate.log")"
expect_zero "execução 2 não registrou anomalia de bootstrap" \
  "$(grep -c 'parent_module_bootstrapped' "$OUT_DIR/e2-migrate.log" || true)"

run_inventory "$OUT_DIR/e2-inventory.txt"
E2_INV="$OUT_DIR/e2-inventory.txt"
expect_eq "migrations registradas após a execução 2" "$MIGRATION_FILES" "$(inv "$E2_INV" migrations.total)"
expect_eq "execução 2 manteve um único batch" "1" "$(inv "$E2_INV" migrations.batches)"
expect_eq "linhas do catálogo comercial após a execução 2" "4" "$(inv "$E2_INV" commercial.rows)"
R2_FINGERPRINT="$(inv "$E2_INV" fingerprint.sha256)"
expect_eq "fingerprint idêntico ao da execução 1 (estado congelado)" "$R1_FINGERPRINT" "$R2_FINGERPRINT"


say "8. probe R6 — reaplicação sobre catálogo com módulos desativados"
# O schema é descartável: a única forma de forçar `up()` a rodar de novo é
# retirar do controle de migrations as linhas dos provisionamentos. Depois disso
# `migrate` volta a aplicar exatamente esses arquivos — o cenário em que um
# `updateOrCreate(... is_active = 1)` reativaria o catálogo em silêncio.
{
  printf "UPDATE modules SET is_active = 0 WHERE slug IN ('commercial.configurations','commercial.cost_rules','commercial.pricing_policies');\n"
  printf "DELETE FROM migrations WHERE migration IN ('2026_11_04_120000_provision_commercial_cost_scopes_navigation','2026_11_04_120100_provision_commercial_cost_rules_permissions','2026_11_11_120100_provision_commercial_pricing_policies_permission');\n"
  printf "SELECT COUNT(*) FROM migrations;\n"
  printf "SELECT slug, is_active FROM modules WHERE slug LIKE 'commercial%%' ORDER BY slug;\n"
} | mysql_root "$SCHEMA" > "$OUT_DIR/e3-prepare.log" 2>&1 || fail "falha ao preparar o probe R6 (ver e3-prepare.log)"
sed 's/^/   | /' "$OUT_DIR/e3-prepare.log"
expect_zero "probe R6 desativou os 3 escopos comerciais antes da reaplicação" \
  "$(mysql_root -e "SELECT COUNT(*) FROM \`${SCHEMA}\`.modules WHERE slug IN ('commercial.configurations','commercial.cost_rules','commercial.pricing_policies') AND is_active = 1;")"

set +e
RUN_P10 "$OUT_DIR/e3-migrate.log" php artisan migrate --force
E3_EXIT=$?
set -e
if [[ "$E3_EXIT" == "0" ]]; then pass "probe R6 terminou com EXIT=0 (catálogo desativado não bloqueia o migrate)"; else failchk "probe R6 terminou com EXIT=$E3_EXIT"; fi
expect_eq "probe R6 reaplicou exatamente os 3 provisionamentos" "3" \
  "$(done_count "$OUT_DIR/e3-migrate.log")"
expect_zero "probe R6 não registrou anomalia de bootstrap (raiz já existia)" \
  "$(grep -c 'parent_module_bootstrapped' "$OUT_DIR/e3-migrate.log" || true)"
sed 's/^/   | /' "$OUT_DIR/e3-migrate.log" | head -12

run_inventory "$OUT_DIR/e3-inventory.txt"
E3_INV="$OUT_DIR/e3-inventory.txt"
expect_eq "probe R6 devolveu o total de migrations ao inventário" "$MIGRATION_FILES" "$(inv "$E3_INV" migrations.total)"
expect_eq "probe R6 não duplicou o catálogo comercial" "4" "$(inv "$E3_INV" commercial.rows)"
expect_zero "probe R6 NÃO reativou escopo desativado (R6 do FIX-01)" \
  "$(mysql_root -e "SELECT COUNT(*) FROM \`${SCHEMA}\`.modules WHERE slug IN ('commercial.configurations','commercial.cost_rules','commercial.pricing_policies') AND is_active = 1;")"
expect_zero "probe R6 não criou concessões" "$(inv "$E3_INV" permissions.group_module_permissions)"
expect_zero "probe R6 não criou concessões de template" "$(inv "$E3_INV" permissions.group_template_permissions)"
expect_zero "probe R6 manteve slugs únicos" "$(inv "$E3_INV" integrity.modules_slug_duplicado)"
expect_zero "probe R6 manteve hierarquia íntegra" "$(inv "$E3_INV" integrity.modules_parent_orfao)"

say "9. evidência textual dos logs de provisionamento (witnesses do FIX-01)"
cat "$OUT_DIR"/e1-migrate.log "$OUT_DIR"/e3-migrate.log 2>/dev/null \
  | grep -i 'gpros.provision' | sed 's/^/   | /' > "$OUT_DIR/provision-witnesses.log" || true
cat "$OUT_DIR/provision-witnesses.log"
if [[ -s "$OUT_DIR/provision-witnesses.log" ]]; then
  pass "logs de provisionamento capturados ($(wc -l < "$OUT_DIR/provision-witnesses.log" | tr -d ' ') linhas)"
  # A linha de log pode ser cortada pelo progresso do artisan quando os dois
  # escrevem no mesmo stdout, então a contagem é feita no log bruto do migrate,
  # por ocorrência, e não por linha do extrato.
  REACT_ZERO="$( { grep -o '"modules_reactivated":0' "$OUT_DIR"/e1-migrate.log "$OUT_DIR"/e3-migrate.log 2>/dev/null || true; } | wc -l | tr -d ' ')"
  REACT_POS="$( { grep -oE '"modules_reactivated":[1-9][0-9]*' "$OUT_DIR"/e1-migrate.log "$OUT_DIR"/e3-migrate.log 2>/dev/null || true; } | wc -l | tr -d ' ')"
  if [[ "${REACT_ZERO:-0}" -ge 5 ]]; then
    pass "FIX-01: $REACT_ZERO provisionamentos registraram modules_reactivated=0"
  else
    failchk "FIX-01: só $REACT_ZERO provisionamentos registraram modules_reactivated=0 (esperado >= 5)"
  fi
  expect_zero "FIX-01: nenhum provisionamento reativou módulo desativado" "$REACT_POS"
else
  info "sem linhas de log no stdout; o inventário do catálogo é a fonte de verdade desta rodada"
fi


say "10. bancos compartilhados DEPOIS (prova de não interferência)"
{
  echo "# estado dos bancos compartilhados DEPOIS ($(date -u '+%Y-%m-%dT%H:%M:%SZ')) — somente SELECT"
  mysql_root -e "SELECT table_schema, COUNT(*) AS tabelas FROM information_schema.tables WHERE table_schema IN ('${SHARED_TESTS}','${SHARED_F7H2}') GROUP BY table_schema ORDER BY table_schema;"
  mysql_root -e "SELECT '${SHARED_TESTS}' AS banco, COUNT(*) AS migrations FROM ${SHARED_TESTS}.migrations UNION ALL SELECT '${SHARED_F7H2}', COUNT(*) FROM ${SHARED_F7H2}.migrations;"
  mysql_root -e "SELECT '${SHARED_TESTS}' AS banco, COUNT(*) AS modules FROM ${SHARED_TESTS}.modules UNION ALL SELECT '${SHARED_F7H2}', COUNT(*) FROM ${SHARED_F7H2}.modules;"
} > "$OUT_DIR/bancos-compartilhados-depois.txt" 2>&1
sed 's/^/   /' "$OUT_DIR/bancos-compartilhados-depois.txt"
expect_eq "${SHARED_TESTS}: migrations intactas" "$BEFORE_TESTS_MIG" \
  "$(mysql_root -e "SELECT COUNT(*) FROM ${SHARED_TESTS}.migrations;")"
expect_eq "${SHARED_TESTS}: catálogo de módulos intacto" "$BEFORE_TESTS_MOD" \
  "$(mysql_root -e "SELECT COUNT(*) FROM ${SHARED_TESTS}.modules;")"
expect_eq "${SHARED_F7H2}: migrations intactas" "$BEFORE_F7H2_MIG" \
  "$(mysql_root -e "SELECT COUNT(*) FROM ${SHARED_F7H2}.migrations;")"
expect_eq "${SHARED_F7H2}: catálogo de módulos intacto" "$BEFORE_F7H2_MOD" \
  "$(mysql_root -e "SELECT COUNT(*) FROM ${SHARED_F7H2}.modules;")"

say "11. estado do repositório DEPOIS (nada de produto alterado)"
git -C "$REPO_ROOT" status --porcelain > "$OUT_DIR/git-status-depois.txt"
grep -v 'P10-VAL' "$OUT_DIR/git-status-antes.txt" > "$OUT_DIR/git-antes-filtrado.txt" || true
grep -v 'P10-VAL' "$OUT_DIR/git-status-depois.txt" > "$OUT_DIR/git-depois-filtrado.txt" || true
if diff -q "$OUT_DIR/git-antes-filtrado.txt" "$OUT_DIR/git-depois-filtrado.txt" >/dev/null; then
  pass "git status idêntico antes/depois (fora a pasta de evidência desta SPEC)"
else
  failchk "git status mudou durante a execução (ver git-status-depois.txt)"
  diff "$OUT_DIR/git-antes-filtrado.txt" "$OUT_DIR/git-depois-filtrado.txt" | sed 's/^/   | /' || true
fi
info "entradas em git status --porcelain ao final: $(wc -l < "$OUT_DIR/git-status-depois.txt" | tr -d ' ')"

say "12. veredito"
printf 'P10 checks=%s falhas=%s migrations_core=%s schema=%s\n' \
  "$CHECKS" "$FAILS" "$MIGRATION_FILES" "$SCHEMA" | tee -a "$SUMMARY"
if [[ "$FAILS" -eq 0 ]]; then
  printf 'VEREDITO=P10_APROVADO\n' | tee -a "$SUMMARY"
else
  printf 'VEREDITO=P10_REPROVADO\n' | tee -a "$SUMMARY"
fi
printf 'evidencias=%s\n' "$OUT_DIR" | tee -a "$SUMMARY"

