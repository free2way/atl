import argparse
from collections import Counter
from urllib.error import HTTPError
from urllib.request import urlopen

parser = argparse.ArgumentParser()
parser.add_argument("count", type=int)
parser.add_argument("--expect", choices=["blue", "mixed"])
args = parser.parse_args()
if args.count < 1:
    parser.error("count must be positive")
counts = Counter()
for _ in range(args.count):
    try:
        with urlopen("http://127.0.0.1:18080/", timeout=3) as response:
            body = response.read().decode()
        counts["green" if "release=green" in body else "blue" if "release=blue" in body else "unexpected"] += 1
    except HTTPError as error:
        counts[str(error.code)] += 1
        error.close()
print(dict(counts))
if args.expect == "blue" and counts["blue"] != args.count:
    raise SystemExit("rollback did not restore all traffic to blue")
if args.expect == "mixed" and not (counts["blue"] + counts["green"] == args.count and 0.1 <= counts["green"] / args.count <= 0.35):
    raise SystemExit("expected approximately 20% green and zero errors")
