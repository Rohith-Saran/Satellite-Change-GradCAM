"""CLI script to export saved prediction PNGs from MySQL to local folders."""

import argparse
import sys
from pathlib import Path

backend_root = Path(__file__).resolve().parent.parent
if str(backend_root) not in sys.path:
    sys.path.insert(0, str(backend_root))

from dotenv import load_dotenv

load_dotenv(backend_root / ".env", override=False)

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.db.images import PredictionImage, get_engine, mask_db_url
from scripts.check_db import diagnose_db_error


def main() -> int:
    parser = argparse.ArgumentParser(description="Export stored PNG images from prediction_images.")
    parser.add_argument(
        "--out",
        default="./saved_images",
        help="Destination folder for exported job directories (default: ./saved_images)",
    )
    parser.add_argument(
        "--job",
        default=None,
        help="Optional job_id filter",
    )
    args = parser.parse_args()

    get_settings.cache_clear()
    settings = get_settings()
    if not settings.DATABASE_URL:
        print("FAIL: DATABASE_URL is not configured in backend/.env.")
        return 1

    out_dir = Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)

    try:
        engine = get_engine()
        if engine is None:
            print("FAIL: Could not initialize database engine.")
            return 1

        stmt = select(PredictionImage).order_by(PredictionImage.created_at.desc(), PredictionImage.id.desc())
        if args.job:
            stmt = stmt.where(PredictionImage.job_id == args.job)

        jobs_seen = set()
        files_written = 0
        total_bytes = 0

        with Session(engine) as session:
            for row in session.execute(stmt).scalars():
                job_folder = out_dir / row.job_id
                job_folder.mkdir(parents=True, exist_ok=True)
                target_file = job_folder / f"{row.kind}.png"
                target_file.write_bytes(row.png)
                jobs_seen.add(row.job_id)
                files_written += 1
                total_bytes += len(row.png)

        print(f"Export source: {mask_db_url(settings.DATABASE_URL)}")
        print(
            f"Export complete: {files_written} PNG file(s) across {len(jobs_seen)} job(s) "
            f"({total_bytes} bytes) -> {out_dir.resolve()}"
        )
        return 0
    except Exception as exc:
        reason, fix = diagnose_db_error(exc)
        print(f"FAIL: {reason}")
        print(f"Fix: {fix}")
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
