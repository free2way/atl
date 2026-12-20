import argparse
import json
import os
from pathlib import Path
from tempfile import NamedTemporaryFile

parser = argparse.ArgumentParser(description="Publish a filesystem RDS snapshot")
parser.add_argument("version")
parser.add_argument("green", type=int, choices=range(101), metavar="GREEN_PERCENT")
parser.add_argument("--reject", action="store_true", help="publish an invalid regular expression")
args = parser.parse_args()

route = {"cluster": "blue"}
if args.green == 100:
    route = {"cluster": "green"}
elif args.green:
    route = {"weighted_clusters": {"clusters": [
        {"name": "blue", "weight": 100 - args.green},
        {"name": "green", "weight": args.green},
    ]}}
match = {"safe_regex": {"regex": "["}} if args.reject else {"prefix": "/"}
type_url = "type.googleapis.com/envoy.config.route.v3.RouteConfiguration"
snapshot = {
    "version_info": args.version,
    "type_url": type_url,
    "resources": [{
        "@type": type_url,
        "name": "products",
        "virtual_hosts": [{"name": "products", "domains": ["*"], "routes": [{"match": match, "route": route}]}],
    }],
}
runtime = Path(__file__).parent / "runtime"
runtime.mkdir(exist_ok=True)
with NamedTemporaryFile(mode="w", dir=runtime, delete=False) as candidate:
    json.dump(snapshot, candidate)
    os.fchmod(candidate.fileno(), 0o644)
Path(candidate.name).replace(runtime / "routes.json")
