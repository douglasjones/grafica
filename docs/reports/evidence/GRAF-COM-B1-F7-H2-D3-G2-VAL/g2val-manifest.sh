#!/usr/bin/env bash
# ============================================================================
# GRAF-COM-B1-F7-H2-D3-G2-VAL-01 — manifesto SHA-256 das evidências
#
# Gera `manifest.sha256` sobre tudo o que é versionável nesta pasta (scripts,
# medições em `out/` e transcrições em `logs/`). Não executa nada contra banco:
# só lê arquivos. Arquivos `.log` brutos são ignorados pelo `.gitignore`
# (regra `*.log`, linha 62), por isso os scripts gravam `.txt`.
#
# Uso: bash docs/reports/evidence/GRAF-COM-B1-F7-H2-D3-G2-VAL/g2val-manifest.sh
# ============================================================================
set -Eeuo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

shasum -a 256 \
  g2val-catalogo.sh \
  g2val-measure.php \
  g2val-testes-afetados.sh \
  g2val-manifest.sh \
  00-evidencias.md \
  out/*.json \
  logs/*.txt \
  | sed 's|  \./|  |' > manifest.sha256

printf 'manifest.sha256: %s arquivo(s)\n' "$(wc -l < manifest.sha256 | tr -d ' ')"
cat manifest.sha256
