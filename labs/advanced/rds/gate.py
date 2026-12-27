"""Measure a bounded request sample and emit release evidence as JSON."""

import argparse
from datetime import datetime, timezone
import json
from time import perf_counter
from urllib.error import HTTPError, URLError
from urllib.request import urlopen


def measure(count):
    statuses = {}
    releases = {"blue": 0, "green": 0}
    latencies = []
    for _ in range(count):
        start = perf_counter()
        try:
            with urlopen("http://127.0.0.1:18080/", timeout=2) as response:
                body = response.read().decode()
                status = str(response.status)
                release = next((name for name in releases if f"release={name}" in body), None)
                if release:
                    releases[release] += 1
                else:
                    status = "unexpected-body"
        except HTTPError as error:
            status = str(error.code)
            error.close()
        except (URLError, TimeoutError):
            status = "unreachable"
        latencies.append(round((perf_counter() - start) * 1000, 3))
        statuses[status] = statuses.get(status, 0) + 1
    return {
        "observed_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "requests": count,
        "status_counts": statuses,
        "release_counts": releases,
        "error_rate": (count - sum(releases.values())) / count,
        "p95_ms": sorted(latencies)[(95 * count + 99) // 100 - 1],
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--requests", type=int, default=100)
    parser.add_argument("--max-error-rate", type=float, default=0.02)
    parser.add_argument("--expect-green", type=float, help="Expected green share between 0 and 1")
    args = parser.parse_args()
    if not 1 <= args.requests <= 300:
        parser.error("requests must be between 1 and 300")
    if not 0 <= args.max_error_rate <= 1 or (args.expect_green is not None and not 0 <= args.expect_green <= 1):
        parser.error("rates must be between 0 and 1")
    result = measure(args.requests)
    green_share = result["release_counts"]["green"] / args.requests
    traffic_ok = args.expect_green is None or abs(green_share - args.expect_green) <= 0.12
    if args.expect_green == 0:
        traffic_ok = result["release_counts"]["blue"] == args.requests
    result["decision"] = "pass" if result["error_rate"] <= args.max_error_rate and traffic_ok else "hold"
    print(json.dumps(result))
    raise SystemExit(0 if result["decision"] == "pass" else 1)
