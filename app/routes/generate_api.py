from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from pydantic import BaseModel
from typing import Optional
from app.database.db import get_db
from app.database.db_model_v2 import User
from app.database.db_mock_endpoint_service import save_mock_endpoint
from app.dependencies.authenticate import get_current_user
from app.services.llm_service import LLMService

router = APIRouter()


class GenerateAPIRequest(BaseModel):
    description: str
    project_name: Optional[str] = None


@router.post("/mockserver/generate-api")
async def generate_api_from_description(
    body: GenerateAPIRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Describe an API in plain English and let Claude design the entire project
    with multiple endpoints, schemas, and sample inputs — all auto-registered
    and ready to mock.
    """
    try:
        llm = LLMService(mode="design")
        result = llm.generate(
            {"description": body.description},
            max_tokens=4000,
            temperature=0.7
        )
    except Exception as e:
        raise HTTPException(500, f"API design generation failed: {str(e)}")

    # Use provided project_name or the one Claude suggested
    project_name = body.project_name or result.get("project_name", "GeneratedProject")
    modules = result.get("modules", [])

    if not modules:
        raise HTTPException(500, "LLM generated no modules. Try a more detailed description.")

    registered = []
    skipped = []

    for mod in modules:
        module_name = mod.get("module_name")
        response_schema = mod.get("response_schema", {})

        if not module_name or not response_schema:
            skipped.append({"module_name": module_name, "reason": "Missing name or schema"})
            continue

        try:
            new_endpoint = await save_mock_endpoint(
                db,
                project_name=project_name,
                module_name=module_name,
                user_id=current_user.user_id,
                role="admin",
                schema=response_schema
            )
            await db.refresh(new_endpoint, attribute_names=["project"])

            registered.append({
                "endpoint_id": f"{project_name}/{module_name}",
                "module_name": module_name,
                "description": mod.get("description", ""),
                "method": mod.get("method", "POST"),
                "path": mod.get("path", f"/mockserver/mock/{project_name}/{module_name}"),
                "response_schema": response_schema,
                "sample_input": mod.get("sample_input", {}),
                "mock_url": f"/mockserver/mock/{project_name}/{module_name}"
            })
        except HTTPException as e:
            if e.status_code == 409:
                skipped.append({
                    "module_name": module_name,
                    "reason": "Already exists"
                })
            else:
                raise

    return {
        "status": "success",
        "project_name": project_name,
        "description": result.get("description", ""),
        "message": f"{len(registered)} endpoint(s) generated and registered. {len(skipped)} skipped.",
        "endpoints": registered,
        "skipped": skipped
    }
