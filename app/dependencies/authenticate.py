import logging
from datetime import datetime, timezone

from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError, jwt
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from app.utils.jwt_handler import SECRET_KEY, ALGORITHM
from app.database.db_model_v2 import User, Session
from app.database.db import get_db

logger = logging.getLogger("mockverse")

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/mockserver/login")


async def get_current_user(token: str = Depends(oauth2_scheme), db: AsyncSession = Depends(get_db)):
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid authentication credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )

    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = payload.get("sub")
        jid = payload.get("jid")

        if not user_id or not jid:
            logger.warning("Missing 'jid' or 'sub' in token payload")
            raise credentials_exception
    except JWTError as e:
        logger.warning("JWT decoding failed: %s", str(e))
        raise credentials_exception

    result = await db.execute(select(Session).where(Session.jid == jid))
    session = result.scalar_one_or_none()

    if not session or not session.is_active:
        logger.info("Session not found or inactive for jid=%s", jid)
        raise credentials_exception

    if session.expires_at < datetime.now(timezone.utc).replace(tzinfo=None):
        logger.info("Session expired for jid=%s", jid)
        session.is_active = False
        raise credentials_exception

    result = await db.execute(select(User).where(User.user_id == user_id))
    user = result.scalar_one_or_none()

    if user is None:
        logger.warning("User not found for user_id=%s", user_id)
        raise credentials_exception

    logger.debug("User authenticated: %s", user.mail)
    return user
