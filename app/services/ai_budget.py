"""Daily limits on AI calls, so a public site cannot run up the bill."""
import os
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert

from app.database.db import SessionLocal
from app.database.db_model_v2 import AIUsage

USER_DAILY = int(os.getenv("AI_USER_DAILY", 20))
SITE_DAILY = int(os.getenv("AI_SITE_DAILY", 300))


def _today():
    return datetime.now(timezone.utc).date()


async def spend(user_id) -> bool:
    """Take one call from today's allowance. False when the visitor or the whole site has used theirs up."""
    async with SessionLocal() as db, db.begin():
        # site first, always the same order, so two requests cannot deadlock
        for who, limit in (("site", SITE_DAILY), (str(user_id), USER_DAILY)):
            if limit <= 0:
                await db.rollback()
                return False
            row = insert(AIUsage).values(day=_today(), who=who, calls=1)
            row = row.on_conflict_do_update(
                index_elements=[AIUsage.day, AIUsage.who],
                set_={"calls": AIUsage.calls + 1},
                where=AIUsage.calls < limit,
            ).returning(AIUsage.calls)
            if (await db.execute(row)).scalar_one_or_none() is None:
                await db.rollback()
                return False
    return True


async def remaining(user_id) -> int:
    async with SessionLocal() as db:
        rows = dict((await db.execute(
            select(AIUsage.who, AIUsage.calls).where(AIUsage.day == _today(), AIUsage.who.in_(["site", str(user_id)]))
        )).all())
    return max(0, min(SITE_DAILY - rows.get("site", 0), USER_DAILY - rows.get(str(user_id), 0)))
