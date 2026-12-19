"""Smoke test for MongoDB Atlas connectivity: ping, insert, read back, and cleanup."""

from datetime import datetime, timezone
import sys

from pymongo.errors import PyMongoError

from db import close_client, get_client, get_db


def main() -> int:
    try:
        client = get_client()
        ping_result = client.admin.command("ping")
        print(f"Ping succeeded: {ping_result}")

        db = get_db()
        collection = db["smoke_test"]

        test_doc = {
            "app": "carebridge",
            "check": "mongo_smoke_test",
            "created_at": datetime.now(timezone.utc).isoformat(),
        }
        insert_result = collection.insert_one(test_doc)
        print(f"Inserted document id: {insert_result.inserted_id}")

        fetched = collection.find_one({"_id": insert_result.inserted_id})
        print(f"Read back document: {fetched}")

        collection.delete_one({"_id": insert_result.inserted_id})
        print("Cleaned up test document.")
        return 0
    except (PyMongoError, RuntimeError) as exc:
        print(f"MongoDB check failed: {type(exc).__name__}: {exc}", file=sys.stderr)
        return 1
    finally:
        close_client()


if __name__ == "__main__":
    raise SystemExit(main())
