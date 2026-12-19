"""Shared MongoDB Atlas client and database accessor for CareBridge."""

import os
from pathlib import Path
from typing import Optional

from dotenv import load_dotenv
from pymongo import MongoClient
from pymongo.database import Database

DEFAULT_DB_NAME = "carebridge"

_ENV_PATH = Path(__file__).resolve().parent / ".env"
_client: Optional[MongoClient] = None


def get_client() -> MongoClient:
    """Return a singleton MongoClient configured from MONGODB_URI in .env."""
    global _client
    if _client is not None:
        return _client

    load_dotenv(_ENV_PATH, override=False)
    mongo_uri = os.environ.get("MONGODB_URI", "").strip()
    if not mongo_uri:
        raise RuntimeError(
            "MONGODB_URI is not set. Add it to .env or export it in your environment."
        )

    _client = MongoClient(mongo_uri, serverSelectionTimeoutMS=10000)
    return _client


def get_db(db_name: str = DEFAULT_DB_NAME) -> Database:
    """Return the CareBridge MongoDB database reusing the shared client."""
    return get_client()[db_name]


def close_client() -> None:
    """Close and reset the shared MongoClient if initialized."""
    global _client
    if _client is not None:
        _client.close()
        _client = None
