import logging
from uuid import uuid4

import anthropic
from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from pydantic import BaseModel, Field
from typing import Optional
from app.database.db import get_db
from app.database.db_model_v2 import Project, User
from app.database.db_mock_endpoint_service import save_mock_endpoint
from app.dependencies.authenticate import get_current_user
from app.services import llm_service

logger = logging.getLogger("mockverse")

router = APIRouter()


class GenerateAPIRequest(BaseModel):
    description: str = Field(min_length=10, max_length=2000)
    project_name: Optional[str] = Field(None, max_length=100)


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
        result = await llm_service.design_api(body.description, current_user.user_id)
    except llm_service.AIUnavailable as e:
        raise HTTPException(503, str(e))
    except (anthropic.APIError, ValueError) as e:
        logger.error("API design failed: %s", e)
        raise HTTPException(502, "The AI did not return a usable design. Try again, or describe it differently.")

    # Use provided project_name or the one Claude suggested
    project_name = body.project_name or result.get("project_name", "GeneratedProject")
    if not body.project_name and (await db.execute(select(Project).where(Project.project_name == project_name))).scalar_one_or_none():
        project_name = f"{project_name}-{uuid4().hex[:4]}"  # the AI picked a name that is already in use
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
