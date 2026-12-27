#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"

scenario="${1:-}"
case "$scenario" in
  submit|replay|reject|game-day|platform) ;;
  *) echo "usage: bash exercise.sh submit|replay|reject|game-day|platform" >&2; exit 2 ;;
esac

mkdir -p runtime
export ATL_RDS_RUNTIME
ATL_RDS_RUNTIME="$(mktemp -d "$PWD/runtime/run.XXXXXX")"
chmod 755 "$ATL_RDS_RUNTIME"
project="atl-rds-$(basename "$ATL_RDS_RUNTIME" | tr '[:upper:].' '[:lower:]-')"
compose() { docker compose -p "$project" "$@"; }
wait_ready() {
  curl --silent --show-error --fail --retry 16 --retry-all-errors --retry-delay 1 --max-time 3 \
    http://127.0.0.1:18080/ >/dev/null
}
cleanup() {
  compose logs --no-color > "$ATL_RDS_RUNTIME/compose.log" 2>&1 || true
  compose down >&2
  echo "Evidence: $ATL_RDS_RUNTIME"
}
trap cleanup EXIT

python3 publish.py baseline 0
compose up -d
wait_ready
release() { python3 release.py "$@"; }
record() {
  local output="$1"
  shift
  "$@" | tee "$ATL_RDS_RUNTIME/$output"
}

case "$scenario" in
  submit|platform)
    release submit stable 0 > "$ATL_RDS_RUNTIME/submitted.json"
    release submit stable 0 > "$ATL_RDS_RUNTIME/retried.json"
    cmp "$ATL_RDS_RUNTIME/submitted.json" "$ATL_RDS_RUNTIME/retried.json"
    if release submit stable 20; then
      echo "Expected a request ID conflict" >&2
      exit 1
    fi
    record applied.json release reconcile
    record stable-probe.json python3 gate.py --requests 20 --expect-green 0
    ;;
  replay)
    release submit replay 100
    if release reconcile --simulate-crash; then
      echo "Expected a controller interruption" >&2
      exit 1
    fi
    record before-replay.json release status
    python3 -c 'import json, sys; rows = json.load(open(sys.argv[1])); assert len(rows) == 1 and rows[0]["state"] == "queued"' \
      "$ATL_RDS_RUNTIME/before-replay.json"
    python3 gate.py --requests 20 --expect-green 1
    record after-replay.json release reconcile
    python3 -c 'import json, sys; data = json.load(open(sys.argv[1])); assert data == {"id": 1, "version": "release-1", "state": "applied"}' \
      "$ATL_RDS_RUNTIME/after-replay.json"
    ;;
esac

if [[ "$scenario" == reject || "$scenario" == platform ]]; then
  release submit invalid-candidate 100 --reject
  record rejected.json release reconcile
  python3 -c 'import json, sys; assert json.load(open(sys.argv[1]))["state"] == "rejected"' \
    "$ATL_RDS_RUNTIME/rejected.json"
  record after-rejection.json python3 gate.py --requests 20 --expect-green 0
  compose restart envoy
  wait_ready
  record after-restart.json python3 gate.py --requests 20 --expect-green 0
fi

if [[ "$scenario" == game-day ]]; then
  record baseline.json python3 gate.py --requests 50 --expect-green 0
  envoy_before="$(compose ps -q envoy)"
  release submit canary 20
  release reconcile
  record canary.json python3 gate.py --requests 200 --expect-green 0.2
  compose stop green
  if record incident.json python3 gate.py --requests 100; then
    echo "Expected the release gate to hold" >&2
    exit 1
  fi
  python3 -c 'import json, sys; result = json.load(open(sys.argv[1])); assert result["decision"] == "hold" and result["status_counts"].get("503", 0) > 0' \
    "$ATL_RDS_RUNTIME/incident.json"
  release submit rollback 0
  release reconcile
  record recovery.json python3 gate.py --requests 50 --expect-green 0
  test "$envoy_before" = "$(compose ps -q envoy)"
  printf '%s\n' "$envoy_before" > "$ATL_RDS_RUNTIME/envoy-container.txt"
fi

record releases.json release status
