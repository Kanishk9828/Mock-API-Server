from enum import Enum
from typing import Dict, Optional, Any, Union, List
from uuid import UUID

from pydantic import BaseModel, EmailStr, field_validator


class UserRole(str, Enum):
    admin = "admin"
    maintainer = "maintainer"
    reader = "reader"


class SignupRequest(BaseModel):
    mail: EmailStr
    password: str

    @field_validator("password")
    @classmethod
    def validate_password(cls, v):
        if len(v) < 8:
            raise ValueError("Password must be at least 8 characters")
        if not any(c.isupper() for c in v):
            raise ValueError("Password must contain at least one uppercase letter")
        if not any(c.isdigit() for c in v):
            raise ValueError("Password must contain at least one digit")
        return v


class LoginRequest(BaseModel):
    mail: EmailStr
    password: str


class UserResponse(BaseModel):
    user_id: Optional[UUID] = None
    mail: EmailStr
    role: Optional[UserRole] = None


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user_id: Optional[UUID] = None
    mail: EmailStr


class RegisterRequest(BaseModel):
    project_name: str
    module_name: str
    user_id: Optional[UUID] = None
    role: Optional[UserRole] = None
    response_schema: Dict[str, Any]
    error_schemas: Optional[Dict[str, Dict[str, Any]]] = None  # {"400": {...}, "404": {...}}
    request_schema: Optional[Dict[str, Any]] = None

    @field_validator("project_name", "module_name")
    @classmethod
    def validate_names(cls, v):
        if len(v) < 1 or len(v) > 100:
            raise ValueError("Name must be between 1 and 100 characters")
        if "/" in v or "?" in v or "#" in v:
            raise ValueError("Names are part of the URL, so they cannot contain / ? or #")
        return v.strip()


RegisterInput = Union[RegisterRequest, List[RegisterRequest]]


class MockRequest(BaseModel):
    project_name: str
    module_name: str


class MockCallBody(BaseModel):
    status_code: Optional[int] = 200
    input: Optional[Dict[str, Any]] = None


class SchemaGenerate(BaseModel):
    response: Dict[str, Any]


class UpdateModuleSchemas(BaseModel):
    response_schema: Optional[Dict[str, Any]] = None
    error_schemas: Optional[Dict[str, Dict[str, Any]]] = None
    request_schema: Optional[Dict[str, Any]] = None


class OpenAPIImportRequest(BaseModel):
    spec: Dict[str, Any]
    project_name: Optional[str] = None


class TeamMemberRequest(BaseModel):
    mail: EmailStr
    role: UserRole


class TeamMemberResponse(BaseModel):
    user_id: str
    mail: str
    role: str
