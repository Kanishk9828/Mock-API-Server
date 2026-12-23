import logging
import os
from uuid import uuid4

from dotenv import load_dotenv
from sqlalchemy.engine import make_url
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.pool import NullPool
from sqlalchemy.orm import sessionmaker, declarative_base

load_dotenv()

logger = logging.getLogger("mockverse")

DATABASE_USER = os.getenv("DATABASE_USER", "postgres")
DATABASE_PASSWORD = os.getenv("DATABASE_PASSWORD", "1234")
DATABASE_HOST = os.getenv("DATABASE_HOST", "localhost")
DATABASE_PORT = os.getenv("DATABASE_PORT", "5432")
DATABASE_NAME = os.getenv("DATABASE_NAME", "mockserver")

DATABASE_URL = os.getenv(
    "DATABASE_URL",
    f"postgresql+asyncpg://{DATABASE_USER}:{DATABASE_PASSWORD}@{DATABASE_HOST}:{DATABASE_PORT}/{DATABASE_NAME}"
)

# Hosts hand out postgres://...?sslmode=require, which asyncpg does not understand
_url = make_url(DATABASE_URL).set(drivername="postgresql+asyncpg")
_ssl = {"ssl": "require"} if _url.query.get("sslmode") in ("require", "verify-ca", "verify-full") else {}
_url = _url.difference_update_query(["sslmode", "channel_binding"])

engine = create_async_engine(
    _url,
    # no pool and no cached statements: safe behind a connection pooler and on serverless hosts
    poolclass=NullPool,
    connect_args={**_ssl, "statement_cache_size": 0, "prepared_statement_name_func": lambda: f"__asyncpg_{uuid4()}__"},
    echo=False,
)

SessionLocal = sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False
)

Base = declarative_base()


async def get_db():
    async with SessionLocal() as session:
        async with session.begin():
            yield session
