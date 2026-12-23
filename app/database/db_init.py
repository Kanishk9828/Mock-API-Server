import logging

from sqlalchemy import text

from app.database import db_model_v2
from app.database.db import engine

logger = logging.getLogger("mockverse")


async def initialize_db():
    try:
        async with engine.begin() as conn:
            await conn.execute(text("select pg_advisory_xact_lock(8000)"))  # several copies may start at once
            await conn.run_sync(db_model_v2.Base.metadata.create_all)
        logger.info("Database tables created/verified successfully")
    except Exception as e:
        logger.error("Failed to initialize database: %s", str(e))
        raise
