from __future__ import annotations

import base64
import binascii
import secrets
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse

from app.config import ROOT_DIR, get_settings
from app.routers.dashboard import router as dashboard_router

FRONTEND_DIST_DIR: Path = ROOT_DIR / "frontend" / "dist"


def _verify_basic_auth(
    auth_header: str | None,
    expected_user: str,
    expected_password: str,
) -> bool:
    if not auth_header:
        return False
    scheme, _, credentials = auth_header.partition(" ")
    if scheme.lower() != "basic" or not credentials:
        return False
    try:
        decoded = base64.b64decode(credentials.strip()).decode("utf-8")
    except (binascii.Error, UnicodeDecodeError, ValueError):
        return False
    if ":" not in decoded:
        return False
    username, password = decoded.split(":", 1)
    user_ok = secrets.compare_digest(username.encode("utf-8"), expected_user.encode("utf-8"))
    pass_ok = secrets.compare_digest(password.encode("utf-8"), expected_password.encode("utf-8"))
    return user_ok and pass_ok


app = FastAPI(
    title="BluePulse Garmin Telemetry API",
    version="0.1.0",
    description="Backend API for BluePulse Garmin workout analytics and trends.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=get_settings().allowed_cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def optional_basic_auth(request: Request, call_next):
    settings = get_settings()
    if (
        settings.dashboard_password
        and request.url.path != "/api/health"
        and request.method != "OPTIONS"
    ):
        if not _verify_basic_auth(
            request.headers.get("Authorization"),
            expected_user=settings.dashboard_username,
            expected_password=settings.dashboard_password,
        ):
            return Response(
                content="Authentication required",
                status_code=401,
                headers={"WWW-Authenticate": 'Basic realm="BluePulse Dashboard"'},
            )
    return await call_next(request)


app.include_router(dashboard_router)


@app.get("/{full_path:path}", include_in_schema=False)
def serve_frontend(full_path: str) -> FileResponse:
    if full_path == "api" or full_path.startswith("api/"):
        raise HTTPException(status_code=404, detail="Not Found")

    dist_dir = FRONTEND_DIST_DIR.resolve()
    index_file = dist_dir / "index.html"
    if not index_file.is_file():
        raise HTTPException(status_code=404, detail="Frontend build not found")

    if full_path:
        candidate = (dist_dir / full_path).resolve()
        if candidate.is_relative_to(dist_dir) and candidate.is_file():
            return FileResponse(candidate)

    return FileResponse(index_file)
