import os
from pydantic_settings import BaseSettings, SettingsConfigDict

IS_VERCEL = bool(os.environ.get("VERCEL"))


class Settings(BaseSettings):
    """Application configuration loaded from backend/.env and environment."""

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    # development (default) or production. Production requires PostgreSQL.
    app_env: str = "development"
    ai_provider: str = "auto"  # auto | openai | gemini
    openai_api_key: str = ""
    openai_model: str = "gpt-4o-mini"
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash-lite"
    gemini_base_url: str = "https://generativelanguage.googleapis.com/v1beta/openai/"

    # Required in production (Supabase Postgres). SQLite is a development-only fallback.
    database_url: str = ""
    # Comma-separated list of exact browser origins allowed to call the API.
    frontend_origin: str = "http://localhost:5173,http://localhost:3000"
    upload_dir: str = "/tmp/uploads" if IS_VERCEL else "uploads"
    max_upload_bytes: int = 10 * 1024 * 1024

    @property
    def frontend_origins(self) -> list[str]:
        origins = [o.strip().rstrip("/") for o in self.frontend_origin.split(",") if o.strip()]
        for env_key in ("VERCEL_URL", "VERCEL_PROJECT_PRODUCTION_URL"):
            host = os.environ.get(env_key, "").strip().rstrip("/")
            if host:
                url = host if host.startswith("http") else f"https://{host}"
                if url not in origins:
                    origins.append(url)
        return origins

    @property
    def is_production(self) -> bool:
        return IS_VERCEL or self.app_env.strip().lower() == "production"

    @property
    def resolved_database_url(self) -> str:
        """Return a SQLAlchemy URL. Raises RuntimeError whenever production would use anything but PostgreSQL.

        Production never falls back to a filesystem database: serverless /tmp storage is discarded between
        invocations, and a local file is lost when a host restarts. Both would silently lose client projects.
        """
        url = self.database_url.strip()
        if not url:
            if self.is_production:
                raise RuntimeError("DATABASE_URL is required in production and must point to PostgreSQL.")
            return "sqlite:///./briefready.db"
        if url.startswith("postgres://") or url.startswith("postgresql://"):
            url = "postgresql+psycopg://" + url.split("://", 1)[1]
        if self.is_production and not url.startswith("postgresql"):
            raise RuntimeError("Production requires PostgreSQL. SQLite is for development only.")
        return url

    @property
    def is_postgres(self) -> bool:
        # Deliberately does not swallow configuration errors: callers should see them.
        return self.resolved_database_url.startswith("postgresql")

    def database_backend_label(self) -> str:
        """Safe label for health endpoints. Never raises, so a misconfigured deployment can still report why."""
        try:
            return "postgresql" if self.is_postgres else "sqlite"
        except RuntimeError:
            return "unconfigured"

    def resolve_ai_provider(self) -> tuple[str, str, str, str | None]:
        """Return (provider, api_key, model_name, base_url) safely without logging secrets."""
        explicit = (self.ai_provider or "auto").strip().lower()
        gem_key = self.gemini_api_key.strip()
        oai_key = self.openai_api_key.strip()

        def _looks_like_gemini(key: str) -> bool:
            return key.startswith("AIza") or key.startswith("AQ.")

        if explicit == "gemini" or (explicit == "auto" and (gem_key or _looks_like_gemini(oai_key))):
            key = gem_key or oai_key
            model = self.gemini_model.strip() or "gemini-3.5-flash-lite"
            if self.openai_model and not self.openai_model.startswith("gpt-") and not gem_key:
                model = self.openai_model.strip()
            return "gemini", key, model, self.gemini_base_url

        return "openai", oai_key, self.openai_model.strip() or "gpt-4o-mini", None


settings = Settings()
