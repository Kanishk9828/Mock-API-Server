from fastapi import APIRouter, HTTPException, Depends
from app.models.schemas import SchemaGenerate
from app.services.llm_service import LLMService
from app.dependencies.authenticate import get_current_user
from app.database.db_model_v2 import User

router = APIRouter()

@router.post("/mockserver/generate-schema")
async def generate_schema(input: SchemaGenerate, current_user: User = Depends(get_current_user)):
    try:
        llm = LLMService(mode="reverse")
        inferred_schema = llm.generate(input.response)
        return {
            **inferred_schema
        }
    except Exception as e:
        raise HTTPException(500, f"Schema inference error: {str(e)}")
      
  
        