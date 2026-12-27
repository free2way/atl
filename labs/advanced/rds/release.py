"""Single-worker release controller used by the Capstone."""

import argparse
from contextlib import closing
import json
from pathlib import Path
import sqlite3
import time
from urllib.error import URLError
from urllib.request import urlopen

from publish import RUNTIME, publish

ADMIN = "http://127.0.0.1:19901"


def pending_release(db, request_id, green, reject):
    with db:
        db.execute("BEGIN IMMEDIATE")
        row = db.execute("SELECT * FROM releases WHERE request_id = ?", (request_id,)).fetchone()
        if row is not None:
            if (row["green"], row["reject"]) != (green, reject):
                raise ValueError("request ID already used with different parameters")
            return dict(row)
        result = db.execute(
            "INSERT INTO releases(request_id, green, reject, state) VALUES (?, ?, ?, 'queued')",
            (request_id, green, reject),
        )
        return dict(db.execute("SELECT * FROM releases WHERE id = ?", (result.lastrowid,)).fetchone())


def admin(path):
    with urlopen(ADMIN + path, timeout=2) as response:
        return json.load(response)


def applied_version():
    for config in admin("/config_dump")["configs"]:
        for route in config.get("dynamic_route_configs", []):
            if route.get("route_config", {}).get("name") == "products":
                return route.get("version_info")
    return None


def rejection_count():
    stats = admin("/stats?format=json&filter=update_rejected")["stats"]
    return next((stat["value"] for stat in stats if stat["name"] == "http.edge.rds.products.update_rejected"), 0)


def wait_for(version, rejected_before=None):
    deadline = time.monotonic() + 12
    while time.monotonic() < deadline:
        if applied_version() == version:
            return "applied"
        if rejected_before is not None and rejection_count() > rejected_before:
            return "rejected"
        time.sleep(0.15)
    raise TimeoutError(f"Envoy did not confirm {version}; release remains queued")


def reconcile(db, simulate_crash=False):
    # A single reconciliation transaction prevents two workers from publishing concurrently.
    with db:
        db.execute("BEGIN IMMEDIATE")
        row = db.execute("SELECT * FROM releases WHERE state = 'queued' ORDER BY id LIMIT 1").fetchone()
        if row is None:
            return {"state": "idle"}
        version = f"release-{row['id']}"
        previous = db.execute("SELECT id, green FROM releases WHERE state = 'applied' ORDER BY id DESC LIMIT 1").fetchone()
        if applied_version() == version:
            state = "applied"
        else:
            baseline = rejection_count()
            publish(version, row["green"], bool(row["reject"]))
            state = wait_for(version, baseline)
        if state == "rejected":
            last_good = f"release-{previous['id']}" if previous else "baseline"
            publish(last_good, previous["green"] if previous else 0)
            wait_for(last_good)
        if simulate_crash:
            raise RuntimeError("simulated interruption after Envoy update, before DB commit")
        db.execute("UPDATE releases SET state = ? WHERE id = ?", (state, row["id"]))
        return {"id": row["id"], "version": version, "state": state}


def main():
    parser = argparse.ArgumentParser()
    commands = parser.add_subparsers(dest="command", required=True)
    submit = commands.add_parser("submit")
    submit.add_argument("request_id")
    submit.add_argument("green", type=int, choices=range(101), metavar="GREEN_PERCENT")
    submit.add_argument("--reject", action="store_true")
    run = commands.add_parser("reconcile")
    run.add_argument("--simulate-crash", action="store_true")
    commands.add_parser("status")
    args = parser.parse_args()

    RUNTIME.mkdir(exist_ok=True)
    db_file = Path(RUNTIME) / "releases.db"
    with closing(sqlite3.connect(db_file, timeout=20)) as db:
        db.row_factory = sqlite3.Row
        db.execute("""
            CREATE TABLE IF NOT EXISTS releases(
                id INTEGER PRIMARY KEY,
                request_id TEXT UNIQUE NOT NULL,
                green INTEGER NOT NULL,
                reject INTEGER NOT NULL,
                state TEXT NOT NULL CHECK(state IN ('queued', 'applied', 'rejected'))
            )
        """)
        if args.command == "submit":
            result = pending_release(db, args.request_id, args.green, args.reject)
        elif args.command == "reconcile":
            result = reconcile(db, args.simulate_crash)
        else:
            result = [dict(row) for row in db.execute("SELECT * FROM releases ORDER BY id")]
        print(json.dumps(result))


if __name__ == "__main__":
    try:
        main()
    except (ValueError, RuntimeError, TimeoutError, URLError) as error:
        raise SystemExit(str(error))
