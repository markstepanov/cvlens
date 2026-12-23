#!/bin/zsh
set -e
cd "${0:A:h}"
export PATH="$HOME/.docker/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
./start.sh
open "${ORIGIN:-http://localhost:3080}"
