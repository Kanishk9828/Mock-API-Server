import logging
from datetime import datetime, timezone
from typing import Optional
from uuid import uuid4, UUID

from fastapi import HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from app.database.db_model_v2 import Project, Module, ProjectUser, ModuleUser, UserRole

logger = logging.getLogger("mockverse")


async def save_mock_endpoint(
    session: AsyncSession,
    project_name: str,
    module_name: str,
    schema: dict,
    user_id: Optional[UUID] = None,
    role: Optional[UserRole] = None,
    error_schemas: Optional[dict] = None,
    request_schema: Optional[dict] = None,
):
    # Get or create project
    result = await session.execute(
        select(Project).where(Project.project_name == project_name)
    )
    project = result.scalar_one_or_none()

    if not project:
        project = Project(
            project_id=uuid4(),
            project_name=project_name
        )
        session.add(project)
        await session.flush()

        if user_id and role:
            session.add(ProjectUser(
                project_id=project.project_id,
                user_id=user_id,
                role=role
            ))

    elif user_id:
        # the name belongs to a project someone already made: only its admins and maintainers may add to it
        result = await session.execute(
            select(ProjectUser.role).where(ProjectUser.project_id == project.project_id, ProjectUser.user_id == user_id)
        )
        if result.scalar_one_or_none() not in (UserRole.admin, UserRole.maintainer):
            raise HTTPException(status_code=403, detail=f"The project name '{project_name}' is taken. Pick another name.")

    # Check if module already exists
    result = await session.execute(
        select(Module).where(Module.module_name == module_name, Module.project_id == project.project_id)
    )
    existing = result.scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=409, detail=f"Endpoint {project_name}/{module_name} already exists.")

    new_module = Module(
        module_id=uuid4(),
        module_name=module_name,
        project_id=project.project_id,
        schema=schema,
        error_schemas=error_schemas,
        request_schema=request_schema,
    )
    try:
        session.add(new_module)
        await session.flush()
        if user_id and role:
            session.add(ModuleUser(
                module_id=new_module.module_id,
                user_id=user_id,
                role=role
            ))
        await session.refresh(new_module, attribute_names=["project"])
        return new_module
    except Exception as e:
        logger.error("Database insert failed: %s", str(e))
        await session.rollback()
        raise HTTPException(status_code=500, detail=f"Database insert failed: {str(e)}")
