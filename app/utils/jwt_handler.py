import hashlib
import os
import uuid
from datetime import datetime, timedelta, timezone

from dotenv import load_dotenv
from jose import JWTError, jwt

load_dotenv()

SECRET_KEY = os.getenv("SECRET_KEY")
if not SECRET_KEY and os.getenv("DATABASE_URL"):  # derive one from the (secret) database address
    SECRET_KEY = hashlib.sha256(f"mockverse:{os.environ['DATABASE_URL']}".encode()).hexdigest()
if not SECRET_KEY:
    raise RuntimeError("SECRET_KEY is not set")
ALGORITHM = os.getenv("ALGORITHM", "HS256")
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", 7 * 24 * 60))


def create_access_token(user_id: str, email: str):
    jti = str(uuid.uuid4())
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    expires = now + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)

    payload = {
        "sub": user_id,
        "mail": email,
        "jid": jti,
        "exp": expires
    }

    token = jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)
    return token, jti, now, expires


def decode_access_token(token: str):
    try:
        return jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
    except JWTError:
        return None
