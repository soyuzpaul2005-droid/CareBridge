"""Minimal smoke test for Geniffy memory: save, wait, briefing, and cleanup."""

import os
from pathlib import Path
import sys

from geniffy import Geniffy, GeniffyError

TEST_SPACE = "setup_smoke_test"


def load_dotenv(path: Path) -> None:
    """Populate os.environ from a local .env file without overriding existing vars."""
    if not path.is_file():
        return
    for raw_line in path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        if key and value and not os.environ.get(key):
            os.environ[key] = value


def main() -> int:
    root = Path(__file__).resolve().parent
    # CareBridge keeps its key in .env.local (Next.js); .env also works.
    load_dotenv(root / ".env.local")
    load_dotenv(root / ".env")
    if not os.environ.get("GENIFFY_API_KEY"):
        print(
            "GENIFFY_API_KEY is not set. Paste your key into .env.local or export it, then re-run.",
            file=sys.stderr,
        )
        return 1

    client = Geniffy()
    try:
        mem = client.space(TEST_SPACE)
        source = mem.memories.add(
            messages=[
                {
                    "role": "user",
                    "content": "Smoke test: Buildathon 2026 uses Python and Geniffy memory.",
                }
            ]
        )
        print(f"Saved memory source: {source.id}")

        waited = mem.sources.wait(source.id, timeout=60.0)
        print(f"Learning finished (done={waited.done}).")

        briefing = mem.briefing(cue="What does Buildathon 2026 use?")
        print("Briefing:")
        print(briefing or "Nothing is known about this user yet.")
        return 0
    except GeniffyError as exc:
        print(
            f"GeniffyError: {exc} (request_id={exc.request_id})",
            file=sys.stderr,
        )
        return 1
    finally:
        try:
            client.forget_space(TEST_SPACE)
            print(f"Cleaned up test space: {TEST_SPACE}")
        except GeniffyError as exc:
            print(
                f"Cleanup failed for {TEST_SPACE}: {exc} (request_id={exc.request_id})",
                file=sys.stderr,
            )
        client.close()


if __name__ == "__main__":
    raise SystemExit(main())
