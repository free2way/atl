import argparse
import json
import os
from pathlib import Path
from tempfile import NamedTemporaryFile

RUNTIME = Path(os.getenv("ATL_RDS_RUNTIME", Path(__file__).parent / "runtime"))

def publish(version, green, reject=False):
    route = {"cluster": "blue"}
    if green == 100:
        route = {"cluster": "green"}
    elif green:
        route = {"weighted_clusters": {"clusters": [
            {"name": "blue", "weight": 100 - green},
            {"name": "green", "weight": green},
        ]}}
    match = {"safe_regex": {"regex": "["}} if reject else {"prefix": "/"}
    type_url = "type.googleapis.com/envoy.config.route.v3.RouteConfiguration"
    snapshot = {
        "version_info": version,
        "type_url": type_url,
        "resources": [{
            "@type": type_url,
            "name": "products",
            "response_headers_to_add": [{"header": {"key": "x-atl-release", "value": version}}],
            "virtual_hosts": [{"name": "products", "domains": ["*"], "routes": [{"match": match, "route": route}]}],
        }],
    }
    RUNTIME.mkdir(exist_ok=True)
    with NamedTemporaryFile(mode="w", dir=RUNTIME, delete=False) as candidate:
        json.dump(snapshot, candidate)
        os.fchmod(candidate.fileno(), 0o644)
    Path(candidate.name).replace(RUNTIME / "routes.json")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Publish a filesystem RDS snapshot")
    parser.add_argument("version")
    parser.add_argument("green", type=int, choices=range(101), metavar="GREEN_PERCENT")
    parser.add_argument("--reject", action="store_true", help="publish an invalid regular expression")
    args = parser.parse_args()
    publish(args.version, args.green, args.reject)
