from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    app_name: str = "GovAssist AI API"
    app_env: str = "development"
    api_v1_prefix: str = "/api/v1"
    database_url: str = "postgresql+psycopg://govassist:govassist_dev_pass@localhost:5432/govassist_db"
    cors_origins: str = "http://localhost:5173,http://localhost:3000"
    jwt_fallback_secret: str = "dev-only-secret-change-in-production"
    admin_email: str = "samivullasami02@gmail.com"

    # Firebase Admin SDK
    firebase_credentials_path: str = ""
    firebase_project_id: str = ""

    # Google Maps (server-side only)
    google_maps_server_api_key: str = ""

    # Optional Authorized Official Government APIs
    myscheme_api_key: str = ""
    myscheme_client_id: str = ""
    data_gov_in_api_key: str = ""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    @property
    def cors_origin_list(self) -> List[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


settings = Settings()
