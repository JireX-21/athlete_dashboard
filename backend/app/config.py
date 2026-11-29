from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import Any, Literal

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT_DIR = Path(__file__).resolve().parents[2]
BACKEND_DIR = Path(__file__).resolve().parents[1]


class Settings(BaseSettings):
    """Application settings loaded from repo root .env or backend/.env."""

    model_config = SettingsConfigDict(
        env_file=(str(BACKEND_DIR / ".env"), str(ROOT_DIR / ".env")),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    garmin_mode: Literal["auto", "garmin", "demo"] = "auto"
    garmin_email: str = ""
    garmin_password: str = ""
    garmin_tokenstore: str = ".garmin_tokens"
    garmin_is_cn: bool = False

    garmin_personal_api_key: str = ""
    garmin_api_url: str = "https://personal.connectapi.garmin.com"
    garmin_access_token: str = ""

    athlete_max_hr: int = 190
    athlete_resting_hr: int = 52
    week_start_day: Literal["monday", "sunday"] = "monday"
    weekly_goal_hours: float = 8.0

    dashboard_username: str = "admin"
    dashboard_password: str = ""
    cors_origins: str = ""

    @field_validator("garmin_mode", mode="before")
    @classmethod
    def _clean_mode(cls, v: Any) -> Any:
        if isinstance(v, str):
            s = v.strip().lower()
            if s in ("auto", "garmin", "demo"):
                return s
            return "auto"
        return v

    @field_validator("garmin_is_cn", mode="before")
    @classmethod
    def _clean_bool(cls, v: Any) -> Any:
        if isinstance(v, str) and not v.strip():
            return False
        return v

    @field_validator("athlete_max_hr", mode="before")
    @classmethod
    def _clean_max_hr(cls, v: Any) -> Any:
        if isinstance(v, str) and not v.strip():
            return 190
        return v

    @field_validator("athlete_resting_hr", mode="before")
    @classmethod
    def _clean_resting_hr(cls, v: Any) -> Any:
        if isinstance(v, str) and not v.strip():
            return 52
        return v

    @field_validator("weekly_goal_hours", mode="before")
    @classmethod
    def _clean_goal_hours(cls, v: Any) -> Any:
        if isinstance(v, str) and not v.strip():
            return 8.0
        return v

    @field_validator("week_start_day", mode="before")
    @classmethod
    def _clean_week_start(cls, v: Any) -> Any:
        if isinstance(v, str):
            s = v.strip().lower()
            return s if s in ("monday", "sunday") else "monday"
        return v

    @field_validator("garmin_api_url", mode="before")
    @classmethod
    def _clean_api_url(cls, v: Any) -> Any:
        if isinstance(v, str) and not v.strip():
            return "https://personal.connectapi.garmin.com"
        return v

    @field_validator("dashboard_username", mode="before")
    @classmethod
    def _clean_dashboard_username(cls, v: Any) -> Any:
        if isinstance(v, str) and not v.strip():
            return "admin"
        return v

    @property
    def allowed_cors_origins(self) -> list[str]:
        origins = [
            "http://localhost:5173",
            "http://127.0.0.1:5173",
        ]
        if self.cors_origins.strip():
            for raw in self.cors_origins.split(","):
                cleaned = raw.strip().rstrip("/")
                if cleaned and cleaned not in origins:
                    origins.append(cleaned)
        return origins

    @property
    def has_connect_credentials(self) -> bool:
        return bool(self.garmin_email.strip() and self.garmin_password.strip())

    @property
    def has_personal_api_key(self) -> bool:
        return bool(self.garmin_personal_api_key.strip())

    @property
    def has_rest_token(self) -> bool:
        return bool(self.garmin_api_url.strip() and self.garmin_access_token.strip())

    @property
    def garmin_configured(self) -> bool:
        return self.has_connect_credentials or self.has_personal_api_key or self.has_rest_token

    @property
    def effective_source(self) -> Literal["garmin", "demo"]:
        if self.garmin_mode == "demo":
            return "demo"
        if self.garmin_mode == "garmin":
            return "garmin"
        return "garmin" if self.garmin_configured else "demo"

    @property
    def tokenstore_path(self) -> Path:
        raw = Path(self.garmin_tokenstore)
        if raw.is_absolute():
            return raw
        return ROOT_DIR / raw

    @property
    def hr_zone_bounds(self) -> list[int]:
        """Return 6 BPM boundary points defining Z1..Z5 based on max HR."""
        max_hr = max(140, min(225, self.athlete_max_hr))
        return [
            round(max_hr * 0.50),
            round(max_hr * 0.60),
            round(max_hr * 0.70),
            round(max_hr * 0.80),
            round(max_hr * 0.90),
            max_hr,
        ]


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
