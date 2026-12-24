import enum
from datetime import datetime, timezone
from uuid import uuid4

from sqlalchemy import Date, Column, String, Integer, ForeignKey, Boolean, DateTime, JSON, Index
from sqlalchemy import Enum as PgEnum
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from app.database.db import Base


def utcnow():
    return datetime.now(timezone.utc).replace(tzinfo=None)


class UserRole(enum.Enum):
    admin = "admin"
    maintainer = "maintainer"
    reader = "reader"


class User(Base):
    __tablename__ = "users"

    user_id = Column(UUID(as_uuid=True), primary_key=True, default=uuid4)
    mail = Column(String, unique=True, nullable=False, index=True)
    password = Column(String, nullable=False)
    created_at = Column(DateTime, default=utcnow)

    project_roles = relationship("ProjectUser", back_populates="user", cascade="all, delete-orphan")
    module_roles = relationship("ModuleUser", back_populates="user", cascade="all, delete-orphan")
    sessions = relationship("Session", back_populates="user", cascade="all, delete-orphan")


class Project(Base):
    __tablename__ = "projects"

    project_id = Column(UUID(as_uuid=True), primary_key=True, default=uuid4)
    project_name = Column(String, unique=True, nullable=False, index=True)
    created_at = Column(DateTime, default=utcnow)
    updated_at = Column(DateTime, default=utcnow, onupdate=utcnow)

    modules = relationship("Module", back_populates="project", cascade="all, delete-orphan")
    user_roles = relationship("ProjectUser", back_populates="project", cascade="all, delete-orphan")


class Module(Base):
    __tablename__ = "modules"
    __table_args__ = (
        Index("ix_module_project_name", "project_id", "module_name", unique=True),
    )

    module_id = Column(UUID(as_uuid=True), primary_key=True, default=uuid4)
    module_name = Column(String, nullable=False)
    project_id = Column(UUID(as_uuid=True), ForeignKey("projects.project_id", ondelete="CASCADE"), nullable=False, index=True)
    schema = Column(JSON, nullable=False)
    error_schemas = Column(JSON, nullable=True)  # {400: {...}, 404: {...}, 500: {...}}
    request_schema = Column(JSON, nullable=True)  # Expected input schema for validation
    created_at = Column(DateTime, default=utcnow)

    project = relationship("Project", back_populates="modules")
    user_roles = relationship("ModuleUser", back_populates="module", cascade="all, delete-orphan")
    response_logs = relationship("MockResponseLog", back_populates="module", cascade="all, delete-orphan", passive_deletes=True)
    schema_versions = relationship("SchemaVersion", back_populates="module", cascade="all, delete-orphan", passive_deletes=True)


class ProjectUser(Base):
    __tablename__ = "project_users"

    project_id = Column(UUID(as_uuid=True), ForeignKey("projects.project_id", ondelete="CASCADE"), primary_key=True, nullable=False)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.user_id", ondelete="CASCADE"), primary_key=True, nullable=False, index=True)
    role = Column(PgEnum(UserRole, name="userrole_enum"), nullable=False)
    created_at = Column(DateTime, default=utcnow)

    user = relationship("User", back_populates="project_roles")
    project = relationship("Project", back_populates="user_roles")


class ModuleUser(Base):
    __tablename__ = "module_users"

    module_id = Column(UUID(as_uuid=True), ForeignKey("modules.module_id", ondelete="CASCADE"), primary_key=True, nullable=False)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.user_id", ondelete="CASCADE"), primary_key=True, nullable=False, index=True)
    role = Column(PgEnum(UserRole, name="userrole_enum"), nullable=False)

    user = relationship("User", back_populates="module_roles")
    module = relationship("Module", back_populates="user_roles")


class Session(Base):
    __tablename__ = "sessions"
    __table_args__ = (
        Index("ix_session_user_active", "user_id", "is_active"),
    )

    jid = Column(String, primary_key=True, unique=True, nullable=False)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.user_id", ondelete="CASCADE"))
    issued_at = Column(DateTime, nullable=False)
    expires_at = Column(DateTime, nullable=False)
    is_active = Column(Boolean, default=True)

    user = relationship("User", back_populates="sessions")


class MockResponseLog(Base):
    __tablename__ = "mock_response_logs"
    __table_args__ = (
        Index("ix_mock_log_module_created", "module_id", "created_at"),
    )

    log_id = Column(UUID(as_uuid=True), primary_key=True, default=uuid4)
    module_id = Column(UUID(as_uuid=True), ForeignKey("modules.module_id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.user_id", ondelete="SET NULL"), nullable=True)
    request_input = Column(JSON, nullable=True)
    response_output = Column(JSON, nullable=False)
    status_code = Column(Integer, default=200)
    created_at = Column(DateTime, default=utcnow)

    module = relationship("Module", back_populates="response_logs")
    user = relationship("User", backref="mock_logs")


class SchemaVersion(Base):
    __tablename__ = "schema_versions"
    __table_args__ = (
        Index("ix_schema_version_module_version", "module_id", "version_number", unique=True),
    )

    version_id = Column(UUID(as_uuid=True), primary_key=True, default=uuid4)
    module_id = Column(UUID(as_uuid=True), ForeignKey("modules.module_id", ondelete="CASCADE"), nullable=False, index=True)
    version_number = Column(Integer, nullable=False)
    schema = Column(JSON, nullable=False)
    created_at = Column(DateTime, default=utcnow)
    created_by = Column(UUID(as_uuid=True), ForeignKey("users.user_id", ondelete="SET NULL"), nullable=True)

    module = relationship("Module", back_populates="schema_versions")


class AIUsage(Base):
    """AI calls per day. `who` is a user id, or "site" for everyone together."""
    __tablename__ = "ai_usage"

    day = Column(Date, primary_key=True)
    who = Column(String, primary_key=True)
    calls = Column(Integer, nullable=False, default=0)
