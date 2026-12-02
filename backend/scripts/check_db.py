"""CLI diagnostic script to verify MySQL connectivity and inspect prediction_images."""

import sys
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

backend_root = Path(__file__).resolve().parent.parent
if str(backend_root) not in sys.path:
    sys.path.insert(0, str(backend_root))

from dotenv import load_dotenv

load_dotenv(backend_root / ".env", override=False)

from sqlalchemy import func, inspect, select, text

from app.config import get_settings
from app.db.images import PredictionImage, get_engine, mask_db_url


def diagnose_db_error(exc: Exception) -> Tuple[str, str]:
    """Maps a SQLAlchemy/PyMySQL exception to a safe reason and suggested fix."""
    msg = str(exc)
    lower = msg.lower()

    if "1045" in msg or "access denied" in lower:
        return (
            "Authentication failed (bad database password or username).",
            "Check the username and password in DATABASE_URL inside backend/.env.",
        )
    if "1049" in msg or "unknown database" in lower:
        return (
            "Unknown database specified in DATABASE_URL.",
            "Ensure the 'satellite_change' database exists in MySQL.",
        )
    if (
        "2003" in msg
        or "can't connect" in lower
        or "connection refused" in lower
        or "timed out" in lower
        or "name or service not known" in lower
    ):
        return (
            "MySQL server is not running or is unreachable.",
            "Start MySQL locally (e.g., 'brew services start mysql') and verify 127.0.0.1:3306.",
        )
    if "1146" in msg or "doesn't exist" in lower or "no such table" in lower:
        return (
            "Table 'prediction_images' does not exist in the target database.",
            "Create the 'prediction_images' table in database 'satellite_change'.",
        )
    return (
        f"Database connection/query failed ({type(exc).__name__}).",
        "Verify DB_ENABLED, DATABASE_URL, and MySQL status in backend/.env.",
    )


def query_prediction_images(
    job_id: Optional[str] = None,
    limit: int = 10,
) -> Dict[str, Any]:
    """Connects using DATABASE_URL and queries prediction_images metadata and row counts."""
    settings = get_settings()
    if not settings.db_enabled:
        raise RuntimeError("DB_ENABLED is not set to 'true' (current value: %r)." % settings.DB_ENABLED)
    if not settings.DATABASE_URL:
        raise RuntimeError("DATABASE_URL is missing in backend/.env.")

    engine = get_engine()
    if engine is None:
        raise RuntimeError("Could not initialize SQLAlchemy engine from DATABASE_URL.")

    with engine.connect() as conn:
        conn.execute(text("SELECT 1"))

    inspector = inspect(engine)
    table_exists = inspector.has_table("prediction_images")
    if not table_exists:
        return {
            "masked_url": mask_db_url(settings.DATABASE_URL),
            "table_exists": False,
            "total_count": 0,
            "rows": [],
        }

    from sqlalchemy.orm import Session

    with Session(engine) as session:
        count_stmt = select(func.count()).select_from(PredictionImage)
        if job_id is not None:
            count_stmt = count_stmt.where(PredictionImage.job_id == job_id)
        total_count = session.execute(count_stmt).scalar_one()

        rows_stmt = (
            select(
                PredictionImage.job_id,
                PredictionImage.kind,
                PredictionImage.mode,
                PredictionImage.source,
                func.length(PredictionImage.png).label("size_bytes"),
                PredictionImage.created_at,
            )
            .order_by(PredictionImage.created_at.desc(), PredictionImage.id.desc())
            .limit(limit)
        )
        if job_id is not None:
            rows_stmt = rows_stmt.where(PredictionImage.job_id == job_id)

        records: List[Dict[str, Any]] = []
        for row in session.execute(rows_stmt).all():
            records.append(
                {
                    "job_id": row.job_id,
                    "kind": row.kind,
                    "mode": row.mode,
                    "source": row.source,
                    "size_bytes": int(row.size_bytes or 0),
                    "created_at": str(row.created_at),
                }
            )

    return {
        "masked_url": mask_db_url(settings.DATABASE_URL),
        "table_exists": True,
        "total_count": int(total_count),
        "rows": records,
    }


def main() -> int:
    """Runs database connectivity and table inspection checks."""
    get_settings.cache_clear()
    settings = get_settings()

    if not settings.db_enabled:
        print("FAIL: DB_ENABLED is not 'true' in environment / backend/.env.")
        print("Fix: Set DB_ENABLED=true in backend/.env before running check_db.py.")
        return 1

    if not settings.DATABASE_URL:
        print("FAIL: DATABASE_URL is not configured in backend/.env.")
        print("Fix: Set DATABASE_URL=mysql+pymysql://satellite_app:<password>@127.0.0.1:3306/satellite_change in backend/.env.")
        return 1

    try:
        summary = query_prediction_images(limit=10)
    except Exception as exc:
        if settings.DATABASE_URL and settings.DATABASE_URL.count("@") > 1:
            print("FAIL: DATABASE_URL contains an extra '@' character, which breaks host parsing.")
            print(f"Target: {mask_db_url(settings.DATABASE_URL)}")
            print("Fix: If your MySQL password contains '@', URL-encode it as '%40' in backend/.env (keep only the '@' before 127.0.0.1:3306).")
            return 1
        reason, fix = diagnose_db_error(exc)
        print(f"FAIL: {reason}")
        print(f"Target: {mask_db_url(settings.DATABASE_URL)}")
        print(f"Fix: {fix}")
        return 1

    print("DB connection OK")
    print(f"Target: {summary['masked_url']}")
    print(f"Table 'prediction_images' exists: {summary['table_exists']}")
    if not summary["table_exists"]:
        print("Fix: Ensure table 'prediction_images' has been created in database 'satellite_change'.")
        return 1

    print(f"Total rows in prediction_images: {summary['total_count']}")
    rows = summary["rows"]
    if not rows:
        print("Newest rows (up to 10): <none>")
    else:
        print("Newest rows (up to 10):")
        for r in rows:
            print(
                f"  job_id={r['job_id']} | kind={r['kind']} | mode={r['mode']} | "
                f"source={r['source']} | size={r['size_bytes']} bytes | created_at={r['created_at']}"
            )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
