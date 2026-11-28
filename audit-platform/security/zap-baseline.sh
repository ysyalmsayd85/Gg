#!/usr/bin/env bash
# OWASP ZAP passive baseline scan against an authorized local target.
# Usage: ./zap-baseline.sh [target-url]
set -euo pipefail
TARGET="${1:-http://host.docker.internal:3000}"
OUT_DIR="$(cd "$(dirname "$0")/.." && pwd)/raw"
mkdir -p "$OUT_DIR"
docker run --rm -t \
  -v "$OUT_DIR:/zap/wrk:rw" \
  ghcr.io/zaproxy/zaproxy:stable \
  zap-baseline.py -t "$TARGET" -J zap-baseline.json -r zap-baseline.html -I
