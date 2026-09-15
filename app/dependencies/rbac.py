from fastapi import HTTPException, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from app.database.db import get_db
from app.database.db_model_v2 import User, Project, ProjectUser, ModuleUser, UserRole
from app.dependencies.authenticate import get_current_user
from uuid import UUID


async def get_project_role(user_id: UUID, project_name: str, db: AsyncSession) -> str | None:
    """Get user's role for a project. Returns None if no role assigned."""
    result = await db.execute(
        select(ProjectUser.role)
        .join(Project, Project.project_id == ProjectUser.project_id)
        .where(Project.project_name == project_name, ProjectUser.user_id == user_id)
    )
    role = result.scalar_one_or_none()
    return role.value if role else None


def require_project_role(*allowed_roles: str):
    """Dependency factory: checks user has one of the allowed roles for the project."""
    async def check_role(
        project_name: str,
        db: AsyncSession = Depends(get_db),
        current_user: User = Depends(get_current_user)
    ):
        role = await get_project_role(current_user.user_id, project_name, db)
        if role is None:
            raise HTTPException(403, f"You have no access to project '{project_name}'.")
        if role not in allowed_roles:
            raise HTTPException(403, f"Role '{role}' is not allowed. Required: {', '.join(allowed_roles)}.")
        return current_user
    return check_role
