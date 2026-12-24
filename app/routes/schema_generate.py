from fastapi import APIRouter, Depends

from app.database.db_model_v2 import User
from app.dependencies.authenticate import get_current_user
from app.models.schemas import SchemaGenerate
from app.services import ai_budget, llm_service, offline

router = APIRouter()


@router.post("/mockserver/generate-schema")
async def generate_schema(input: SchemaGenerate, current_user: User = Depends(get_current_user)):
    return {k: offline.infer(v) for k, v in input.response.items()}


@router.get("/mockserver/ai-status")
async def ai_status(current_user: User = Depends(get_current_user)):
    return {
        "enabled": llm_service.AI_ENABLED,
        "remaining": await ai_budget.remaining(current_user.user_id) if llm_service.AI_ENABLED else 0,
        "daily_limit": ai_budget.USER_DAILY,
    }
