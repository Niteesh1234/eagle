"""Centralized application settings loaded from environment.

This uses pydantic-settings so we can configure via .env / real env vars.
Keeps secrets and environment-specific values out of code.
"""

from functools import lru_cache
from typing import List

from pydantic import AnyHttpUrl, Field
from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # App
    app_name: str = Field("Insurance Analytics API", validation_alias="APP_NAME")
    app_env: str = Field("dev", validation_alias="APP_ENV")
    app_debug: bool = Field(True, validation_alias="APP_DEBUG")
    api_v1_prefix: str = Field("/api/v1", validation_alias="API_V1_PREFIX")

    # CORS
    backend_cors_origins: List[AnyHttpUrl] | List[str] = Field(
        default_factory=lambda: [
            "http://localhost:5173",
            "http://127.0.0.1:5173",
            "http://localhost:3000",
            "http://127.0.0.1:3000",
        ],
        validation_alias="BACKEND_CORS_ORIGINS",
    )

    # Database (MongoDB)
    mongo_uri: str = Field("mongodb://localhost:27017/", validation_alias="MONGO_URI")
    mongo_db_name: str = Field("Nteesh", validation_alias="MONGO_DB_NAME")
    mongo_server_selection_timeout_ms: int = Field(
        2000, validation_alias="MONGO_SERVER_SELECTION_TIMEOUT_MS"
    )

    # Security / Auth
    secret_key: str = Field("change-me", validation_alias="SECRET_KEY")
    access_token_expire_minutes: int = Field(
        60, validation_alias="ACCESS_TOKEN_EXPIRE_MINUTES"
    )
    algorithm: str = Field("HS256", validation_alias="ALGORITHM")

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    @field_validator("backend_cors_origins", mode="before")
    @classmethod
    def assemble_cors_origins(cls, value: str | list[str] | None) -> list[str]:
        if value is None or value == "":
            return []
        if isinstance(value, str):
            return [origin.strip() for origin in value.split(",") if origin.strip()]
        return value

@lru_cache
def get_settings() -> Settings:
    return Settings()
