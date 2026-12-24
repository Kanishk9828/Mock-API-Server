import logging

from fastapi import APIRouter, HTTPException, Depends, Response
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from app.models.schemas import MockCallBody
from app.database.db_model_v2 import Project, Module, User, MockResponseLog
from app.services import llm_service
from app.services.llm_service import validate_request_input
from app.database.db import get_db
from app.dependencies.authenticate import get_current_user
from app.dependencies.rbac import require_project_role

logger = logging.getLogger("mockverse")

router = APIRouter()

_default_messages = {
    400: {"error": "Bad Request", "message": "The request was invalid or cannot be served."},
    401: {"error": "Unauthorized", "message": "Authentication is required."},
    403: {"error": "Forbidden", "message": "You don't have permission to access this resource."},
    404: {"error": "Not Found", "message": "The requested resource could not be found."},
    409: {"error": "Conflict", "message": "The request conflicts with the current state."},
    422: {"error": "Unprocessable Entity", "message": "The request was well-formed but contains semantic errors."},
    500: {"error": "Internal Server Error", "message": "An unexpected error occurred."},
    502: {"error": "Bad Gateway", "message": "The server received an invalid response from upstream."},
    503: {"error": "Service Unavailable", "message": "The service is temporarily unavailable."},
}


@router.post("/mockserver/mock/{project_name}/{module_name}")
async def generate_mock_response(
    project_name: str,
    module_name: str,
    body: MockCallBody,
    response: Response,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_project_role("admin", "maintainer", "reader"))
):
    result = await db.execute(
        select(Project).where(Project.project_name == project_name)
    )
    project = result.scalar_one_or_none()
    if not project:
        raise HTTPException(404, f"Project '{project_name}' not found. Please register it first.")

    result = await db.execute(
        select(Module).where(Module.module_name == module_name, Module.project_id == project.project_id)
    )
    module = result.scalar_one_or_none()
    if not module:
        raise HTTPException(404, f"Module '{module_name}' not found in project '{project_name}'.")

    status_code = body.status_code or 200
    request_input = body.input or {}

    # Validate request input against request_schema if defined
    if module.request_schema and request_input:
        validation_errors = validate_request_input(request_input, module.request_schema)
        if validation_errors:
            raise HTTPException(422, {
                "error": "Request validation failed",
                "details": validation_errors
            })

    # Non-200 status codes: use error_schemas if available, else return default message
    if status_code != 200:
        error_schemas = module.error_schemas or {}
        error_schema = error_schemas.get(str(status_code))

        if error_schema:
            # Generate error response from the error schema using LLM
            try:
                mock_response, source = await llm_service.mock_response(error_schema, request_input, current_user.user_id)
                response.headers["X-Mock-Source"] = source

                log = MockResponseLog(
                    module_id=module.module_id,
                    user_id=current_user.user_id,
                    request_input=request_input,
                    response_output=mock_response,
                    status_code=status_code
                )
                db.add(log)
                return mock_response
            except Exception as e:
                logger.error("Error schema mock generation failed: %s", str(e))
                raise HTTPException(500, f"Error mock generation failed: {str(e)}")
        else:
            # No error schema defined — return default error message
            default = _default_messages.get(status_code, {"error": "Error", "message": "Custom error"})
            return {**default, "status_code": status_code}

    # 200 — generate from main response schema with validation
    try:
        mock_response, source = await llm_service.mock_response(module.schema, request_input, current_user.user_id)
        response.headers["X-Mock-Source"] = source

        log = MockResponseLog(
            module_id=module.module_id,
            user_id=current_user.user_id,
            request_input=request_input,
            response_output=mock_response,
            status_code=200
        )
        db.add(log)

        return mock_response
    except Exception as e:
        logger.error("Mock generation error: %s", str(e))
        raise HTTPException(500, f"Mock generation error: {str(e)}")
