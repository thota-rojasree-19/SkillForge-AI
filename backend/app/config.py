import os
from pathlib import Path
from dotenv import load_dotenv
from pydantic_settings import BaseSettings, SettingsConfigDict

# Explicitly search and load .env files
base_dir = Path(__file__).resolve().parent.parent
root_dir = base_dir.parent

env_paths = [
    base_dir / ".env",
    root_dir / ".env",
]

for path in env_paths:
    if path.is_file():
        load_dotenv(dotenv_path=path, override=False)

class Settings(BaseSettings):
    PROJECT_NAME: str = "SkillForge AI"
    API_V1_STR: str = "/api"
    SECRET_KEY: str = os.getenv("SECRET_KEY", "aggroso_super_secret_key_development_only_change_in_prod")
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 8  # 8 days
    
    # PostgreSQL Database Connection URL
    DATABASE_URL: str = os.getenv(
        "DATABASE_URL",
        "postgresql+psycopg://postgres:postgres@localhost:5432/aggrosodb"
    )
    
    @property
    def NORMALIZED_DATABASE_URL(self) -> str:
        url = self.DATABASE_URL
        if url.startswith("postgres://"):
            url = url.replace("postgres://", "postgresql+psycopg://", 1)
        elif url.startswith("postgresql://"):
            url = url.replace("postgresql://", "postgresql+psycopg://", 1)
        return url

    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"),
        env_file_encoding="utf-8",
        extra="ignore"
    )

settings = Settings()


