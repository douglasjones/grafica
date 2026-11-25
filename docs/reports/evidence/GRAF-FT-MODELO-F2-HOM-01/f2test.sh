#!/usr/bin/env bash
set -uo pipefail
cd /Volumes/MACWORK/gpros-workspace/02-products/gpros-grafica
docker run --rm --network gpros_grafica_tests_network \
  --env-file "$HOME/.config/gpros-grafica-tests/runner.env" -e APP_ENV=testing \
  -v "$PWD/backend":/var/www/html \
  -v "$PWD/frontend":/var/www/frontend:ro \
  -v "$PWD/infrastructure/tests/checks":/var/www/checks:ro \
  -v "$HOME/.config/gpros-grafica-tests/credentials":/run/gpros-creds \
  -w /var/www/html gpros-grafica-runtime:local \
  php vendor/bin/phpunit "$@" --colors=never
