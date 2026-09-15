import json
import logging
from typing import Optional

from fastapi import APIRouter, HTTPException, Depends
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy.orm import selectinload

from app.database.db import get_db
from app.database.db_model_v2 import Project, Module, User, ProjectUser
from app.database.db_mock_endpoint_service import save_mock_endpoint
from app.dependencies.authenticate import get_current_user
from app.dependencies.rbac import require_project_role

logger = logging.getLogger("mockverse")

router = APIRouter()


# --- OpenAPI Export ---

@router.get("/mockserver/project/{project_name}/export/openapi")
async def export_openapi(
    project_name: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_project_role("admin", "maintainer", "reader"))
):
    """Export a project as an OpenAPI 3.0 specification."""
    result = await db.execute(
        select(Project)
        .where(Project.project_name == project_name)
        .options(selectinload(Project.modules))
    )
    project = result.scalar_one_or_none()
    if not project:
        raise HTTPException(404, f"Project '{project_name}' not found.")

    paths = {}
    components_schemas = {}

    for module in project.modules:
        path = f"/mockserver/mock/{project_name}/{module.module_name}"
        schema_name = _to_pascal_case(module.module_name) + "Response"

        # Convert our schema format to OpenAPI schema format
        openapi_schema = _convert_to_openapi_schema(module.schema)
        components_schemas[schema_name] = openapi_schema

        # Build responses
        responses = {
            "200": {
                "description": "Successful mock response",
                "content": {
                    "application/json": {
                        "schema": {"$ref": f"#/components/schemas/{schema_name}"}
                    }
                }
            }
        }

        # Add error schemas if defined
        if module.error_schemas:
            for status_code, error_schema in module.error_schemas.items():
                error_schema_name = f"{schema_name}Error{status_code}"
                components_schemas[error_schema_name] = _convert_to_openapi_schema(error_schema)
                responses[str(status_code)] = {
                    "description": _status_description(int(status_code)),
                    "content": {
                        "application/json": {
                            "schema": {"$ref": f"#/components/schemas/{error_schema_name}"}
                        }
                    }
                }

        # Build request body
        request_body = None
        if module.request_schema:
            req_schema_name = _to_pascal_case(module.module_name) + "Request"
            components_schemas[req_schema_name] = _convert_to_openapi_schema(module.request_schema)
            request_body = {
                "required": True,
                "content": {
                    "application/json": {
                        "schema": {"$ref": f"#/components/schemas/{req_schema_name}"}
                    }
                }
            }

        operation = {
            "summary": f"Mock: {module.module_name}",
            "operationId": module.module_name,
            "tags": [project_name],
            "responses": responses,
        }
        if request_body:
            operation["requestBody"] = request_body

        paths[path] = {"post": operation}

    spec = {
        "openapi": "3.0.3",
        "info": {
            "title": f"{project_name} - MockVerse API",
            "description": f"Auto-generated OpenAPI spec for MockVerse project: {project_name}",
            "version": "1.0.0",
        },
        "servers": [
            {"url": "http://localhost:8000", "description": "Local MockVerse server"}
        ],
        "paths": paths,
        "components": {
            "schemas": components_schemas,
            "securitySchemes": {
                "bearerAuth": {
                    "type": "http",
                    "scheme": "bearer",
                    "bearerFormat": "JWT"
                }
            }
        },
        "security": [{"bearerAuth": []}]
    }

    return JSONResponse(
        content=spec,
        headers={"Content-Disposition": f'attachment; filename="{project_name}_openapi.json"'}
    )


# --- OpenAPI Import ---

class OpenAPIImportBody(BaseModel):
    spec: dict
    project_name: Optional[str] = None


@router.post("/mockserver/import/openapi")
async def import_openapi(
    body: OpenAPIImportBody,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Import an OpenAPI 3.0 spec and auto-register all endpoints."""
    spec = body.spec

    # Validate it's an OpenAPI spec
    if "openapi" not in spec and "swagger" not in spec:
        raise HTTPException(400, "Invalid spec: must contain 'openapi' or 'swagger' field.")

    paths = spec.get("paths", {})
    if not paths:
        raise HTTPException(400, "No paths found in the spec.")

    # Determine project name
    project_name = body.project_name or spec.get("info", {}).get("title", "ImportedAPI")
    project_name = project_name.replace(" ", "_")[:100]

    schemas_ref = spec.get("components", {}).get("schemas", {})
    # Also support Swagger 2.0 definitions
    if not schemas_ref:
        schemas_ref = spec.get("definitions", {})

    registered = []
    skipped = []

    for path, methods in paths.items():
        for method, operation in methods.items():
            if method.lower() in ("parameters", "servers", "summary", "description"):
                continue

            module_name = operation.get("operationId")
            if not module_name:
                # Generate from path
                module_name = path.strip("/").replace("/", "_").replace("{", "").replace("}", "")
                if method.lower() != "get":
                    module_name = f"{method.lower()}_{module_name}"

            module_name = module_name[:100]

            # Extract response schema for 200/201
            response_schema = {}
            responses = operation.get("responses", {})
            for success_code in ("200", "201", 200, 201):
                resp = responses.get(success_code, responses.get(str(success_code), {}))
                if resp:
                    # OpenAPI 3.x
                    content = resp.get("content", {})
                    json_content = content.get("application/json", {})
                    schema = json_content.get("schema", {})
                    if "$ref" in schema:
                        ref_name = schema["$ref"].split("/")[-1]
                        schema = schemas_ref.get(ref_name, {})
                    response_schema = _convert_from_openapi_schema(schema)
                    if response_schema:
                        break

                    # Swagger 2.x
                    if "schema" in resp:
                        schema = resp["schema"]
                        if "$ref" in schema:
                            ref_name = schema["$ref"].split("/")[-1]
                            schema = schemas_ref.get(ref_name, {})
                        response_schema = _convert_from_openapi_schema(schema)
                        if response_schema:
                            break

            if not response_schema:
                skipped.append({"module_name": module_name, "path": path, "reason": "No response schema found"})
                continue

            # Extract error schemas
            error_schemas = {}
            for code, resp in responses.items():
                code_str = str(code)
                if code_str.startswith(("4", "5")):
                    content = resp.get("content", {})
                    json_content = content.get("application/json", {})
                    schema = json_content.get("schema", resp.get("schema", {}))
                    if "$ref" in schema:
                        ref_name = schema["$ref"].split("/")[-1]
                        schema = schemas_ref.get(ref_name, {})
                    converted = _convert_from_openapi_schema(schema)
                    if converted:
                        error_schemas[code_str] = converted

            # Extract request schema
            request_schema = None
            request_body = operation.get("requestBody", {})
            if request_body:
                content = request_body.get("content", {})
                json_content = content.get("application/json", {})
                schema = json_content.get("schema", {})
                if "$ref" in schema:
                    ref_name = schema["$ref"].split("/")[-1]
                    schema = schemas_ref.get(ref_name, {})
                request_schema = _convert_from_openapi_schema(schema)

            try:
                await save_mock_endpoint(
                    db,
                    project_name=project_name,
                    module_name=module_name,
                    user_id=current_user.user_id,
                    role="admin",
                    schema=response_schema,
                    error_schemas=error_schemas or None,
                    request_schema=request_schema,
                )
                registered.append({
                    "module_name": module_name,
                    "method": method.upper(),
                    "path": path,
                    "mock_url": f"/mockserver/mock/{project_name}/{module_name}",
                })
            except HTTPException as e:
                if e.status_code == 409:
                    skipped.append({"module_name": module_name, "path": path, "reason": "Already exists"})
                else:
                    raise

    return {
        "status": "success",
        "project_name": project_name,
        "message": f"{len(registered)} endpoint(s) imported. {len(skipped)} skipped.",
        "registered": registered,
        "skipped": skipped,
    }


# --- Helper functions ---

def _to_pascal_case(snake_str: str) -> str:
    return "".join(word.capitalize() for word in snake_str.split("_"))


def _status_description(code: int) -> str:
    descriptions = {
        400: "Bad Request", 401: "Unauthorized", 403: "Forbidden",
        404: "Not Found", 409: "Conflict", 422: "Unprocessable Entity",
        500: "Internal Server Error", 502: "Bad Gateway", 503: "Service Unavailable",
    }
    return descriptions.get(code, f"HTTP {code}")


def _convert_to_openapi_schema(our_schema: dict) -> dict:
    """Convert our internal schema format to OpenAPI schema format."""
    properties = {}
    required = []

    for field_name, field_def in our_schema.items():
        if field_name in ("preserve_value", "instruction"):
            continue
        if not isinstance(field_def, dict):
            continue

        prop = {}
        field_type = field_def.get("type", "string")
        prop["type"] = field_type

        if "enum" in field_def:
            prop["enum"] = field_def["enum"]
        if "properties" in field_def:
            prop["properties"] = {
                k: {"type": v.get("type", "string")} if isinstance(v, dict) else {"type": "string"}
                for k, v in field_def["properties"].items()
            }
        if "items" in field_def:
            items = field_def["items"]
            if isinstance(items, dict) and "properties" in items:
                prop["items"] = {
                    "type": "object",
                    "properties": {
                        k: {"type": v.get("type", "string")} if isinstance(v, dict) else {"type": "string"}
                        for k, v in items["properties"].items()
                    }
                }
            elif isinstance(items, dict):
                prop["items"] = items
            else:
                prop["items"] = {"type": "string"}

        properties[field_name] = prop
        required.append(field_name)

    result = {"type": "object", "properties": properties}
    if required:
        result["required"] = required
    return result


def _convert_from_openapi_schema(openapi_schema: dict) -> dict:
    """Convert OpenAPI schema format to our internal schema format."""
    if not openapi_schema:
        return {}

    properties = openapi_schema.get("properties", {})
    if not properties:
        # Maybe it's already in our format
        return openapi_schema if any(
            isinstance(v, dict) and "type" in v for v in openapi_schema.values()
        ) else {}

    our_schema = {}
    for field_name, field_def in properties.items():
        if not isinstance(field_def, dict):
            continue
        our_field = {"type": field_def.get("type", "string")}
        if "enum" in field_def:
            our_field["enum"] = field_def["enum"]
        if "properties" in field_def:
            our_field["properties"] = field_def["properties"]
        if "items" in field_def:
            our_field["items"] = field_def["items"]
        our_schema[field_name] = our_field

    return our_schema
