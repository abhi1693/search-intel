"""Local Google web client, fixed callback and persistent token encryption."""

import os
from pathlib import Path

from cryptography.fernet import Fernet
from pydantic import BaseModel, Field, SecretStr, ValidationError


class Client(BaseModel):
    client_id: str = Field(min_length=1)
    client_secret: SecretStr = Field(min_length=1)
    redirect_uris: list[str]


class ClientFile(BaseModel):
    web: Client


class ConfigurationError(Exception):
    pass


def api_origin() -> str:
    return "http://localhost:" + os.getenv("API_PORT", "8000")


def web_origin() -> str:
    return "http://localhost:" + os.getenv("WEB_PORT", "3001")


def redirect_uri() -> str:
    return api_origin() + "/api/gsc/callback"


def client_settings() -> Client:
    path = Path(os.getenv("GSC_CLIENT_FILE", "../.secrets/google-client.json"))
    try:
        client = ClientFile.model_validate_json(path.read_bytes()).web
    except FileNotFoundError as exc:
        raise ConfigurationError("missing_client") from exc
    except (OSError, ValidationError) as exc:
        raise ConfigurationError("invalid_client") from exc
    if redirect_uri() not in client.redirect_uris:
        raise ConfigurationError("redirect_mismatch")
    return client


def cipher() -> Fernet:
    path = Path(os.getenv("GSC_KEY_FILE", "../.secrets/token.key"))
    try:
        # Exclusive creation keeps reloads and other workers from overwriting a key.
        if not path.exists():
            try:
                fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
            except FileExistsError:
                pass
            else:
                with os.fdopen(fd, "wb") as stream:
                    stream.write(Fernet.generate_key())
        return Fernet(path.read_bytes())
    except (ValueError, OSError) as exc:
        raise ConfigurationError("key_unavailable") from exc
