#!/bin/sh
# ============================================================================
# GPROS Grafica — entrypoint do backend/worker/scheduler (SPEC GRAF-INF-DEF-01)
# ============================================================================
# Executado como PID 1 nos tres servicos Laravel (mesma imagem, mesma
# preparacao), antes de `php-fpm`, `queue:work` ou `schedule:work`.
#
# Responsabilidades (apenas preparacao de runtime — SPEC §4.2 e §4.11):
#   1. garantir que o vendor Linux exista no volume nomeado;
#   2. garantir os diretorios de escrita do Laravel e as permissoes minimas
#      para o usuario `www-data` (o php-fpm entrega os requests como www-data).
#
# NAO executa: `migrate`, `db:seed`, `config:cache`, importacao de dump,
# alteracao de banco ou qualquer comando de negocio (SPEC §4.3/§4.4/§5).
# ============================================================================
set -eu

cd /var/www/html

# ---------------------------------------------------------------------------
# 1) Vendor Linux
# O bind mount do repositorio esconde o `vendor` da imagem; o volume nomeado
# `gpros_grafica_dev_backend_vendor` recebe o vendor da imagem na primeira
# subida. Esta verificacao cobre apenas o caso de volume pre-existente vazio
# (ex.: volume descartado manualmente) — nao reinstala em condicao normal.
# ---------------------------------------------------------------------------
if [ ! -f vendor/autoload.php ]; then
  echo "[dev] vendor/ ausente no volume: instalando dependencias de producao (composer install --no-dev)"
  composer install --no-interaction --prefer-dist --no-progress --no-dev
fi

# ---------------------------------------------------------------------------
# 2) Diretorios de runtime do Laravel
# `mkdir -p` e no-op quando ja existem (caso normal do repositorio).
# `chmod a+rwX`: adiciona leitura/escrita e execucao SOMENTE em diretorios —
# `X` (maiusculo) nunca liga o bit de execucao em arquivo regular, portanto o
# bit de execucao de arquivos versionados (unica permissao que o Git registra)
# permanece intacto e `git status` continua limpo. Falhas sao ignoradas
# (`|| true`): em compartilhamento de arquivos do host o chmod pode ser
# parcialmente emulado e o objetivo e habilitar a escrita, nao falhar a subida.
# ---------------------------------------------------------------------------
mkdir -p storage/framework/cache/data \
         storage/framework/sessions \
         storage/framework/views \
         storage/logs \
         bootstrap/cache

chmod -R a+rwX storage bootstrap/cache 2>/dev/null || true

exec "$@"
