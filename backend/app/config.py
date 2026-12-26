from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=Path(__file__).resolve().parent.parent / ".env", extra="ignore"
    )

    db_host: str = "localhost"
    db_port: int = 5432
    db_user: str = "postgres"
    db_password: str
    db_name: str = "investment_demo"

    secret_key: str = Field(min_length=32)
    session_hours: int = 12
    admin_username: str = "admin"
    admin_password: str = ""  # empty turns the admin panel off
    cookie_secure: bool = False
    roi_day_seconds: int = Field(default=86400, gt=0)


settings = Settings()
