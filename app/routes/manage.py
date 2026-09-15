import logging

from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy.orm import selectinload
from sqlalchemy import desc, delete
from pydantic import BaseModel
from typing import Dict, Any, Optional, List

from app.database.db import get_db
from app.database.db_model_v2 import Project, Module, User, MockResponseLog, SchemaVersion, ProjectUser
from app.dependencies.authenticate import get_current_user
from app.dependencies.rbac import require_project_role

logger = logging.getLogger("mockverse")

router = APIRouter()


# --- List endpoints ---

@router.get("/mockserver/projects")
async def list_projects(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """List all projects the current user has access to."""
    result = await db.execute(
        select(Project, ProjectUser.role)
        .join(ProjectUser, ProjectUser.project_id == Project.project_id)
        .where(ProjectUser.user_id == current_user.user_id)
        .options(selectinload(Project.modules))
    )
    rows = result.unique().all()

    return {
        "count": len(rows),
        "projects": [
            {
                "project_id": str(p.project_id),
                "project_name": p.project_name,
                "role": role,
                "modules": [
                    {
                        "module_id": str(m.module_id),
                        "module_name": m.module_name,
                        "created_at": m.created_at.isoformat() if m.created_at else None
                    }
                    for m in p.modules
                ]
            }
            for p, role in rows
        ]
    }


@router.get("/mockserver/project/{project_name}")
async def get_project_details(
    project_name: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_project_role("admin", "maintainer", "reader"))
):
    """Get project details with all modules and their schemas."""
    result = await db.execute(
        select(Project)
        .where(Project.project_name == project_name)
        .options(selectinload(Project.modules))
    )
    project = result.scalar_one_or_none()
    if not project:
        raise HTTPException(404, f"Project '{project_name}' not found.")

    # Get the current user's role for this project
    role_result = await db.execute(
        select(ProjectUser.role)
        .where(ProjectUser.project_id == project.project_id, ProjectUser.user_id == current_user.user_id)
    )
    role = role_result.scalar_one_or_none() or "reader"

    return {
        "project_id": str(project.project_id),
        "project_name": project.project_name,
        "role": role,
        "modules": [
            {
                "module_id": str(m.module_id),
                "module_name": m.module_name,
                "response_schema": m.schema,
                "error_schemas": m.error_schemas,
                "request_schema": m.request_schema,
                "created_at": m.created_at.isoformat() if m.created_at else None
            }
            for m in project.modules
        ]
    }


@router.get("/mockserver/project/{project_name}/module/{module_name}")
async def get_module_details(
    project_name: str,
    module_name: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_project_role("admin", "maintainer", "reader"))
):
    """Get module details including schema."""
    result = await db.execute(
        select(Project).where(Project.project_name == project_name)
    )
    project = result.scalar_one_or_none()
    if not project:
        raise HTTPException(404, f"Project '{project_name}' not found.")

    result = await db.execute(
        select(Module).where(Module.module_name == module_name, Module.project_id == project.project_id)
    )
    module = result.scalar_one_or_none()
    if not module:
        raise HTTPException(404, f"Module '{module_name}' not found in project '{project_name}'.")

    return {
        "module_id": str(module.module_id),
        "module_name": module.module_name,
        "project_name": project_name,
        "response_schema": module.schema,
        "error_schemas": module.error_schemas,
        "request_schema": module.request_schema,
        "created_at": module.created_at.isoformat() if module.created_at else None
    }


class UpdateSchemaRequest(BaseModel):
    response_schema: Optional[Dict[str, Any]] = None
    error_schemas: Optional[Dict[str, Dict[str, Any]]] = None
    request_schema: Optional[Dict[str, Any]] = None


class UpdateProjectRequest(BaseModel):
    project_name: str


# --- Module endpoints ---

@router.put("/mockserver/project/{project_name}/module/{module_name}")
async def update_module_schema(
    project_name: str,
    module_name: str,
    body: UpdateSchemaRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_project_role("admin", "maintainer"))
):
    """Update the response schema for a module. Requires admin or maintainer role."""
    result = await db.execute(
        select(Project).where(Project.project_name == project_name)
    )
    project = result.scalar_one_or_none()
    if not project:
        raise HTTPException(404, f"Project '{project_name}' not found.")

    result = await db.execute(
        select(Module).where(Module.module_name == module_name, Module.project_id == project.project_id)
    )
    module = result.scalar_one_or_none()
    if not module:
        raise HTTPException(404, f"Module '{module_name}' not found in project '{project_name}'.")

    # Save current schema as a version before updating
    result = await db.execute(
        select(SchemaVersion)
        .where(SchemaVersion.module_id == module.module_id)
        .order_by(desc(SchemaVersion.version_number))
        .limit(1)
    )
    latest = result.scalar_one_or_none()
    next_version = (latest.version_number + 1) if latest else 1

    version = SchemaVersion(
        module_id=module.module_id,
        version_number=next_version,
        schema=module.schema,
        created_by=current_user.user_id
    )
    db.add(version)

    if body.response_schema is not None:
        module.schema = body.response_schema
    if body.error_schemas is not None:
        module.error_schemas = body.error_schemas
    if body.request_schema is not None:
        module.request_schema = body.request_schema
    await db.flush()

    return {
        "status": "success",
        "message": f"Schema for {project_name}/{module_name} updated (previous saved as v{next_version}).",
        "module_name": module.module_name,
        "version": next_version,
        "response_schema": module.schema,
        "error_schemas": module.error_schemas,
        "request_schema": module.request_schema,
    }


@router.delete("/mockserver/project/{project_name}/module/{module_name}")
async def delete_module(
    project_name: str,
    module_name: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_project_role("admin"))
):
    """Delete a module from a project. Requires admin role."""
    result = await db.execute(
        select(Project).where(Project.project_name == project_name)
    )
    project = result.scalar_one_or_none()
    if not project:
        raise HTTPException(404, f"Project '{project_name}' not found.")

    result = await db.execute(
        select(Module).where(Module.module_name == module_name, Module.project_id == project.project_id)
    )
    module = result.scalar_one_or_none()
    if not module:
        raise HTTPException(404, f"Module '{module_name}' not found in project '{project_name}'.")

    await db.execute(delete(Module).where(Module.module_id == module.module_id))
    await db.flush()

    return {
        "status": "success",
        "message": f"Module '{module_name}' deleted from project '{project_name}'."
    }


# --- Project endpoints ---

@router.put("/mockserver/project/{project_name}")
async def update_project(
    project_name: str,
    body: UpdateProjectRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_project_role("admin"))
):
    """Rename a project. Requires admin role."""
    result = await db.execute(
        select(Project).where(Project.project_name == project_name)
    )
    project = result.scalar_one_or_none()
    if not project:
        raise HTTPException(404, f"Project '{project_name}' not found.")

    # Check new name isn't taken
    existing = await db.execute(
        select(Project).where(Project.project_name == body.project_name)
    )
    if existing.scalar_one_or_none():
        raise HTTPException(409, f"Project name '{body.project_name}' already exists.")

    project.project_name = body.project_name
    await db.flush()

    return {
        "status": "success",
        "message": f"Project renamed from '{project_name}' to '{body.project_name}'."
    }


@router.delete("/mockserver/project/{project_name}")
async def delete_project(
    project_name: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_project_role("admin"))
):
    """Delete a project and all its modules. Requires admin role."""
    result = await db.execute(
        select(Project).where(Project.project_name == project_name)
    )
    project = result.scalar_one_or_none()
    if not project:
        raise HTTPException(404, f"Project '{project_name}' not found.")

    await db.execute(delete(Project).where(Project.project_id == project.project_id))
    await db.flush()

    return {
        "status": "success",
        "message": f"Project '{project_name}' and all its modules deleted."
    }


# --- Response History ---

@router.get("/mockserver/project/{project_name}/module/{module_name}/history")
async def get_mock_history(
    project_name: str,
    module_name: str,
    limit: int = 20,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_project_role("admin", "maintainer", "reader"))
):
    """Get mock response history for a module."""
    result = await db.execute(
        select(Project).where(Project.project_name == project_name)
    )
    project = result.scalar_one_or_none()
    if not project:
        raise HTTPException(404, f"Project '{project_name}' not found.")

    result = await db.execute(
        select(Module).where(Module.module_name == module_name, Module.project_id == project.project_id)
    )
    module = result.scalar_one_or_none()
    if not module:
        raise HTTPException(404, f"Module '{module_name}' not found in project '{project_name}'.")

    result = await db.execute(
        select(MockResponseLog)
        .where(MockResponseLog.module_id == module.module_id)
        .order_by(desc(MockResponseLog.created_at))
        .limit(limit)
    )
    logs = result.scalars().all()

    return {
        "project_name": project_name,
        "module_name": module_name,
        "count": len(logs),
        "history": [
            {
                "log_id": str(log.log_id),
                "request_input": log.request_input,
                "response_output": log.response_output,
                "status_code": log.status_code,
                "created_at": log.created_at.isoformat()
            }
            for log in logs
        ]
    }


# --- Schema Versioning ---

@router.get("/mockserver/project/{project_name}/module/{module_name}/versions")
async def get_schema_versions(
    project_name: str,
    module_name: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_project_role("admin", "maintainer", "reader"))
):
    """Get all schema versions for a module."""
    result = await db.execute(
        select(Project).where(Project.project_name == project_name)
    )
    project = result.scalar_one_or_none()
    if not project:
        raise HTTPException(404, f"Project '{project_name}' not found.")

    result = await db.execute(
        select(Module).where(Module.module_name == module_name, Module.project_id == project.project_id)
    )
    module = result.scalar_one_or_none()
    if not module:
        raise HTTPException(404, f"Module '{module_name}' not found in project '{project_name}'.")

    result = await db.execute(
        select(SchemaVersion)
        .where(SchemaVersion.module_id == module.module_id)
        .order_by(desc(SchemaVersion.version_number))
    )
    versions = result.scalars().all()

    return {
        "project_name": project_name,
        "module_name": module_name,
        "current_schema": module.schema,
        "versions": [
            {
                "version_number": v.version_number,
                "schema": v.schema,
                "created_at": v.created_at.isoformat()
            }
            for v in versions
        ]
    }


@router.post("/mockserver/project/{project_name}/module/{module_name}/rollback/{version_number}")
async def rollback_schema(
    project_name: str,
    module_name: str,
    version_number: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_project_role("admin"))
):
    """Rollback module schema to a previous version. Requires admin role."""
    result = await db.execute(
        select(Project).where(Project.project_name == project_name)
    )
    project = result.scalar_one_or_none()
    if not project:
        raise HTTPException(404, f"Project '{project_name}' not found.")

    result = await db.execute(
        select(Module).where(Module.module_name == module_name, Module.project_id == project.project_id)
    )
    module = result.scalar_one_or_none()
    if not module:
        raise HTTPException(404, f"Module '{module_name}' not found.")

    result = await db.execute(
        select(SchemaVersion).where(
            SchemaVersion.module_id == module.module_id,
            SchemaVersion.version_number == version_number
        )
    )
    target_version = result.scalar_one_or_none()
    if not target_version:
        raise HTTPException(404, f"Version {version_number} not found.")

    module.schema = target_version.schema
    await db.flush()

    return {
        "status": "success",
        "message": f"Schema rolled back to version {version_number}.",
        "response_schema": module.schema
    }
