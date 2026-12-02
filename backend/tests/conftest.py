"""Pytest fixtures and configuration."""

import io
import os
import sys
from pathlib import Path
from typing import Generator

# Ensure tests default to DB_ENABLED=false even if backend/.env exists locally
os.environ["DB_ENABLED"] = "false"

import numpy as np
import pytest
from httpx import ASGITransport, AsyncClient
from PIL import Image

# Ensure backend root is on sys.path
backend_dir = Path(__file__).resolve().parent.parent
if str(backend_dir) not in sys.path:
    sys.path.insert(0, str(backend_dir))

from app.main import app


@pytest.fixture(scope="session")
def anyio_backend():
    return "asyncio"


@pytest.fixture
async def client() -> Generator[AsyncClient, None, None]:
    """Async test client using httpx."""
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://testserver") as ac:
        yield ac


def make_test_image_bytes(width: int = 128, height: int = 128, color=(120, 140, 160)) -> bytes:
    """Creates in-memory PNG image bytes."""
    img = Image.new("RGB", (width, height), color=color)
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()
