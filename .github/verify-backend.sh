#!/usr/bin/env bash
set -euo pipefail
git ls-tree -r --name-only HEAD:backend | diff -u .github/space-files.txt -
if git ls-tree -r HEAD:backend | grep -v '^100644 '; then
  echo "Unexpected executable, link or submodule in backend" >&2
  exit 1
fi
if git ls-files | grep -E '(^|/)(pipeline_logs/|__pycache__/|\.env($|\.))|\.(pyc|log|key|pem)$' | grep -vE '(^|/)\.env\.example$'; then
  echo "Remove runtime data and private configuration before merging" >&2
  exit 1
fi
docker build -t beatle-check backend
docker run --rm --network=none --read-only --tmpfs /tmp \
  -v "$PWD/backend/test_privacy.py:/app/test_privacy.py:ro" \
  -v "$PWD/backend/test_limits.py:/app/test_limits.py:ro" \
  -v "$PWD/backend/test_trial.py:/app/test_trial.py:ro" \
  beatle-check python -B -m unittest -v test_privacy test_limits test_trial
