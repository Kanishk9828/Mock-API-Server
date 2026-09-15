import logging

from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy import delete, func

from app.database.db import get_db
from app.database.db_model_v2 import (
    User, Project, Module, ProjectUser, ModuleUser, UserRole,
    MockResponseLog, SchemaVersion
)
from app.dependencies.authenticate import get_current_user
from app.dependencies.rbac import require_project_role
from app.models.schemas import TeamMemberRequest

logger = logging.getLogger("mockverse")

router = APIRouter()


# --- Team Management ---

@router.get("/mockserver/project/{project_name}/team")
async def list_team_members(
    project_name: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_project_role("admin", "maintainer", "reader"))
):
    """List all team members for a project."""
    result = await db.execute(
        select(Project).where(Project.project_name == project_name)
    )
    project = result.scalar_one_or_none()
    if not project:
        raise HTTPException(404, f"Project '{project_name}' not found.")

    result = await db.execute(
        select(User.user_id, User.mail, ProjectUser.role, ProjectUser.created_at)
        .join(ProjectUser, ProjectUser.user_id == User.user_id)
        .where(ProjectUser.project_id == project.project_id)
    )
    members = result.all()

    return {
        "project_name": project_name,
        "count": len(members),
        "members": [
            {
                "user_id": str(m.user_id),
                "mail": m.mail,
                "role": m.role.value if hasattr(m.role, 'value') else m.role,
                "joined_at": m.created_at.isoformat() if m.created_at else None
            }
            for m in members
        ]
    }


@router.post("/mockserver/project/{project_name}/team")
async def add_team_member(
    project_name: str,
    body: TeamMemberRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_project_role("admin"))
):
    """Add a user to a project. Requires admin role."""
    result = await db.execute(
        select(Project).where(Project.project_name == project_name)
    )
    project = result.scalar_one_or_none()
    if not project:
        raise HTTPException(404, f"Project '{project_name}' not found.")

    # Find user by email
    result = await db.execute(select(User).where(User.mail == body.mail))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(404, f"User '{body.mail}' not found. They must sign up first.")

    # Check if already a member
    result = await db.execute(
        select(ProjectUser).where(
            ProjectUser.project_id == project.project_id,
            ProjectUser.user_id == user.user_id
        )
    )
    existing = result.scalar_one_or_none()
    if existing:
        raise HTTPException(409, f"User '{body.mail}' is already a member of this project.")

    db.add(ProjectUser(
        project_id=project.project_id,
        user_id=user.user_id,
        role=body.role
    ))

    logger.info("Added %s to project %s as %s", body.mail, project_name, body.role.value)
    return {
        "status": "success",
        "message": f"User '{body.mail}' added to project '{project_name}' as {body.role.value}."
    }


@router.put("/mockserver/project/{project_name}/team/{user_id}")
async def update_team_member_role(
    project_name: str,
    user_id: str,
    body: TeamMemberRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_project_role("admin"))
):
    """Update a team member's role. Requires admin role."""
    result = await db.execute(
        select(Project).where(Project.project_name == project_name)
    )
    project = result.scalar_one_or_none()
    if not project:
        raise HTTPException(404, f"Project '{project_name}' not found.")

    result = await db.execute(
        select(ProjectUser).where(
            ProjectUser.project_id == project.project_id,
            ProjectUser.user_id == user_id
        )
    )
    membership = result.scalar_one_or_none()
    if not membership:
        raise HTTPException(404, "User is not a member of this project.")

    membership.role = body.role

    return {
        "status": "success",
        "message": f"Role updated to {body.role.value}."
    }


@router.delete("/mockserver/project/{project_name}/team/{user_id}")
async def remove_team_member(
    project_name: str,
    user_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_project_role("admin"))
):
    """Remove a user from a project. Requires admin role."""
    result = await db.execute(
        select(Project).where(Project.project_name == project_name)
    )
    project = result.scalar_one_or_none()
    if not project:
        raise HTTPException(404, f"Project '{project_name}' not found.")

    # Prevent removing yourself if you're the only admin
    if str(current_user.user_id) == user_id:
        result = await db.execute(
            select(func.count()).select_from(ProjectUser).where(
                ProjectUser.project_id == project.project_id,
                ProjectUser.role == UserRole.admin
            )
        )
        admin_count = result.scalar()
        if admin_count <= 1:
            raise HTTPException(400, "Cannot remove the only admin from a project.")

    await db.execute(
        delete(ProjectUser).where(
            ProjectUser.project_id == project.project_id,
            ProjectUser.user_id == user_id
        )
    )

    return {
        "status": "success",
        "message": "User removed from project."
    }


# --- Dashboard Analytics ---

@router.get("/mockserver/analytics")
async def get_analytics(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get dashboard analytics for the current user."""
    # Total projects
    result = await db.execute(
        select(func.count()).select_from(ProjectUser).where(
            ProjectUser.user_id == current_user.user_id
        )
    )
    total_projects = result.scalar() or 0

    # Total modules across user's projects
    result = await db.execute(
        select(func.count()).select_from(Module)
        .join(Project, Project.project_id == Module.project_id)
        .join(ProjectUser, ProjectUser.project_id == Project.project_id)
        .where(ProjectUser.user_id == current_user.user_id)
    )
    total_modules = result.scalar() or 0

    # Total mock calls
    result = await db.execute(
        select(func.count()).select_from(MockResponseLog)
        .where(MockResponseLog.user_id == current_user.user_id)
    )
    total_mock_calls = result.scalar() or 0

    # Total schema versions
    result = await db.execute(
        select(func.count()).select_from(SchemaVersion)
        .join(Module, Module.module_id == SchemaVersion.module_id)
        .join(Project, Project.project_id == Module.project_id)
        .join(ProjectUser, ProjectUser.project_id == Project.project_id)
        .where(ProjectUser.user_id == current_user.user_id)
    )
    total_versions = result.scalar() or 0

    # Recent activity (last 10 mock calls)
    result = await db.execute(
        select(
            MockResponseLog.created_at,
            MockResponseLog.status_code,
            Module.module_name,
            Project.project_name
        )
        .join(Module, Module.module_id == MockResponseLog.module_id)
        .join(Project, Project.project_id == Module.project_id)
        .where(MockResponseLog.user_id == current_user.user_id)
        .order_by(MockResponseLog.created_at.desc())
        .limit(10)
    )
    recent = result.all()

    return {
        "total_projects": total_projects,
        "total_modules": total_modules,
        "total_mock_calls": total_mock_calls,
        "total_schema_versions": total_versions,
        "recent_activity": [
            {
                "project_name": r.project_name,
                "module_name": r.module_name,
                "status_code": r.status_code,
                "created_at": r.created_at.isoformat()
            }
            for r in recent
        ]
    }
