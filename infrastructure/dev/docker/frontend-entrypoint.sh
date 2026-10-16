#!/bin/sh
# ============================================================================
# GPROS Grafica — entrypoint do frontend Next.js (SPEC GRAF-INF-DEF-01 §3.1)
# ============================================================================
# Executado como PID 1 do servico `frontend`, antes de `npm run dev`.
# So executa preparacao de runtime: o codigo do repositorio chega por bind
# mount e as dependencias vem do volume nomeado (Linux), nunca do
# `node_modules` do host (compilado para macOS).
# ============================================================================
set -eu

cd /app

# Volume nomeado recebe `node_modules` da imagem na criacao. Se o volume
# estiver vazio (ex.: removido manualmente) as dependencias sao reinstaladas
# com `npm ci` (lockfile versionado: reprodutivel).
if [ ! -x node_modules/.bin/next ]; then
  echo "[dev] node_modules/ ausente no volume: instalando dependencias (npm ci)"
  npm ci --no-audit --no-fund
fi

exec "$@"
