import os
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    PROJECT_NAME: str = "SkillForge AI"
    API_V1_STR: str = "/api"
    SECRET_KEY: str = os.getenv("SECRET_KEY", "aggroso_super_secret_key_development_only_change_in_prod")
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 8  # 8 days
    
    # SQLite Database connection
    DB_FILE: str = "aggroso.db"
    
    @property
    def DATABASE_URL(self) -> str:
        backend_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        db_path = os.path.join(backend_dir, self.DB_FILE)
        return f"sqlite:///{db_path}"

    class Config:
        env_file = ".env"

settings = Settings()
