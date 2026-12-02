"""End-to-end smoke test verifying API prediction and MySQL image persistence."""

import argparse
import sys
import time
from pathlib import Path

backend_root = Path(__file__).resolve().parent.parent
if str(backend_root) not in sys.path:
    sys.path.insert(0, str(backend_root))

from dotenv import load_dotenv

load_dotenv(backend_root / ".env", override=False)

import httpx

from app.config import get_settings
from scripts.check_db import diagnose_db_error, query_prediction_images


def main() -> int:
    parser = argparse.ArgumentParser(description="Smoke test /api/predict and MySQL persistence.")
    parser.add_argument(
        "--base-url",
        default="http://localhost:8000",
        help="Running FastAPI server base URL (default: http://localhost:8000)",
    )
    args = parser.parse_args()
    base_url = args.base_url.rstrip("/")

    get_settings.cache_clear()
    settings = get_settings()

    if not settings.db_enabled:
        print("FAIL: DB_ENABLED is not 'true' in environment / backend/.env.")
        return 1

    expected_kinds = settings.save_kinds_list
    if not expected_kinds:
        print("FAIL: SAVE_KINDS resolves to an empty list.")
        return 1

    try:
        with httpx.Client(base_url=base_url, timeout=60.0, trust_env=False) as client:
            health_res = client.get("/api/health")
            if health_res.status_code != 200:
                print(f"FAIL: GET /api/health returned {health_res.status_code}")
                return 1
            health_data = health_res.json()
            print(f"GET /api/health -> {health_res.status_code} (mode={health_data.get('mode')})")

            presets_res = client.get("/api/presets")
            if presets_res.status_code != 200:
                print(f"FAIL: GET /api/presets returned {presets_res.status_code}")
                return 1
            presets = presets_res.json()
            if not presets:
                print("FAIL: GET /api/presets returned no presets.")
                return 1
            first_preset_id = presets[0]["id"]
            print(f"Selected preset: {first_preset_id}")

            t0 = time.perf_counter()
            predict_res = client.post(
                "/api/predict",
                files={"preset_id": (None, first_preset_id)},
            )
            elapsed_ms = (time.perf_counter() - t0) * 1000.0
            print(f"POST /api/predict status={predict_res.status_code} elapsed={elapsed_ms:.1f}ms")

            if predict_res.status_code != 200:
                print(f"FAIL: POST /api/predict returned status {predict_res.status_code}")
                return 1

            pred_data = predict_res.json()
            job_id = pred_data.get("job_id")
            mode = pred_data.get("mode")
            print(f"Prediction result: job_id={job_id} mode={mode}")
    except httpx.RequestError as exc:
        print(f"FAIL: Could not reach server at {base_url} ({type(exc).__name__}).")
        return 1

    # Allow background task time to finish persisting to MySQL
    time.sleep(2.0)

    try:
        db_result = query_prediction_images(job_id=job_id, limit=20)
    except Exception as exc:
        reason, fix = diagnose_db_error(exc)
        print(f"FAIL: {reason} ({fix})")
        return 1

    if not db_result["table_exists"]:
        print("FAIL: Table 'prediction_images' does not exist in database.")
        return 1

    saved_kinds = {r["kind"] for r in db_result["rows"]}
    for r in db_result["rows"]:
        print(
            f"  DB row: job_id={r['job_id']} | kind={r['kind']} | mode={r['mode']} | "
            f"source={r['source']} | size={r['size_bytes']} bytes | created_at={r['created_at']}"
        )

    missing = [k for k in expected_kinds if k not in saved_kinds]
    if missing:
        print(f"FAIL: Missing saved kinds for job {job_id}: {missing} (found: {sorted(saved_kinds)})")
        return 1

    print(f"PASS: All expected kinds {expected_kinds} saved in MySQL for job {job_id}.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
