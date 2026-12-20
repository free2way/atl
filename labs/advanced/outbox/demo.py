import sqlite3
from pathlib import Path
from tempfile import TemporaryDirectory


def reconcile(consumer, event_id, generation):
    with consumer:
        inserted = consumer.execute("INSERT OR IGNORE INTO inbox VALUES (?)", (event_id,)).rowcount
        if inserted:
            consumer.execute("UPDATE actual SET generation = ? WHERE generation < ?", (generation, generation))
    return bool(inserted)


def demo(directory):
    # Separate database files make the publisher and consumer transaction boundaries explicit.
    with sqlite3.connect(directory / "broker.db") as broker, sqlite3.connect(directory / "worker.db") as worker:
        broker.executescript("""
            CREATE TABLE desired (generation INTEGER NOT NULL);
            CREATE TABLE outbox (id TEXT PRIMARY KEY, generation INTEGER NOT NULL, sent INTEGER DEFAULT 0);
        """)
        worker.executescript("""
            CREATE TABLE actual (generation INTEGER NOT NULL);
            CREATE TABLE inbox (id TEXT PRIMARY KEY);
            INSERT INTO actual VALUES (0);
        """)
        with broker:
            broker.execute("INSERT INTO desired VALUES (1)")
            broker.execute("INSERT INTO outbox (id, generation) VALUES ('route-1', 1)")

        pending = "SELECT id, generation FROM outbox WHERE sent = 0"
        assert broker.execute("SELECT generation FROM desired").fetchone() == (1,)
        assert broker.execute(pending).fetchall() == [("route-1", 1)]
        assert worker.execute("SELECT generation FROM actual").fetchone() == (0,)
        print("queue unavailable: generation=1 persisted; unsent=1; applied=0")

        event = broker.execute(pending).fetchone()
        assert reconcile(worker, *event)
        print("delivery succeeded; publisher crashed before marking sent")

        replay = broker.execute(pending).fetchone()
        assert replay == event
        assert not reconcile(worker, *replay)
        with broker:
            broker.execute("UPDATE outbox SET sent = 1 WHERE id = ?", (replay[0],))
        assert reconcile(worker, "stale-route", 0)
        assert worker.execute("SELECT generation FROM actual").fetchone() == (1,)
        assert worker.execute("SELECT count(*) FROM inbox WHERE id = 'route-1'").fetchone() == (1,)
        assert broker.execute(pending).fetchall() == []
        print("PASS: replay was idempotent and stale generation was ignored")


if __name__ == "__main__":
    with TemporaryDirectory(prefix="atl-outbox-") as temp_dir:
        demo(Path(temp_dir))
