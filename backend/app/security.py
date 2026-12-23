"""Ownership for client projects.

Every project stores the SHA-256 hash of the owner token that created it. The raw token is a
random secret kept by the browser (X-Owner-Token header). The server never stores the raw token,
and a request for another owner's project gets the same 404 as a missing project, so project
IDs cannot be used to probe for existence.
"""

import hashlib
import re

from fastapi import Depends, HTTPException, Header

OWNER_HEADER = "X-Owner-Token"
_TOKEN_RE = re.compile(r"^[A-Za-z0-9_-]{32,256}$")


def hash_owner_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def get_owner_hash(x_owner_token: str | None = Header(default=None, alias=OWNER_HEADER)) -> str:
    """FastAPI dependency: returns the hashed owner identity or rejects the request with 401."""
    if not x_owner_token or not _TOKEN_RE.match(x_owner_token):
        raise HTTPException(status_code=401, detail="Owner token required. Send the X-Owner-Token header.")
    return hash_owner_token(x_owner_token)


OwnerDep = Depends(get_owner_hash)
