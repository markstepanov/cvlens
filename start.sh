#!/bin/sh
set -eu
cd "$(dirname "$0")"
docker compose up -d --build --wait
docker compose exec -T web node accounts.js init
echo "CV Lens  ${ORIGIN:-http://localhost:3080}"
