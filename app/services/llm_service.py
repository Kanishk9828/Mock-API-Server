import copy
import json
import logging
import os
from textwrap import dedent

from dotenv import load_dotenv
from langchain_anthropic import ChatAnthropic

from app.services import offline

load_dotenv()

logger = logging.getLogger("mockverse")

LLM_MODEL_NAME = os.getenv("LLM_MODEL_NAME", "claude-sonnet-4-20250514")
SYSTEM_PROMPT = os.getenv("SYSTEM_PROMPT")
REVERSE_SYSTEM_PROMPT = os.getenv("REVERSE_SYSTEM_PROMPT")
ANTHROPIC_API_KEY = os.getenv("ANTHROPIC_API_KEY")

FORMATTED_SYSTEM_PROMPT = dedent(SYSTEM_PROMPT) if SYSTEM_PROMPT else ""
FORMATTED_REVERSE_SYSTEM_PROMPT = dedent(REVERSE_SYSTEM_PROMPT) if REVERSE_SYSTEM_PROMPT else ""

API_DESIGN_SYSTEM_PROMPT = dedent("""\
You are an API design architect. Given a plain English description of an API, generate a complete API project structure with multiple endpoints and their response schemas.

Return ONLY valid JSON in this exact format:
{
  "project_name": "ProjectName",
  "description": "Brief description of the API",
  "modules": [
    {
      "module_name": "endpoint_name",
      "description": "What this endpoint does",
      "method": "POST",
      "path": "/suggested/path",
      "response_schema": {
        "field_name": { "type": "string" },
        "nested_object": {
          "type": "object",
          "properties": {
            "sub_field": { "type": "number" }
          }
        },
        "status": { "type": "string", "enum": ["SUCCESS", "FAILED"] },
        "preserve_value": ["fields_to_preserve_from_input"]
      },
      "sample_input": {
        "example_field": "example_value"
      }
    }
  ]
}

Rules:
- Generate realistic, production-quality schemas with proper field types
- Include relevant fields that a real API would have (IDs, timestamps, status codes, etc.)
- Use preserve_value for fields that should be echoed from request to response (like IDs, reference numbers)
- Use enums for fields with fixed values (status, type, category, etc.)
- Generate 3-10 modules depending on the API complexity
- Use snake_case for module names, camelCase for field names
- Do not generate real PII fields (no Aadhaar, SSN, etc.)
- Return ONLY the JSON, no explanation or markdown
""")


def validate_response_against_schema(response: dict, schema: dict) -> list[str]:
    """Validate a mock response against its schema. Returns list of error messages."""
    errors = []
    for field_name, field_def in schema.items():
        if field_name in ("preserve_value", "instruction"):
            continue
        if not isinstance(field_def, dict):
            continue
        expected_type = field_def.get("type")
        if not expected_type:
            continue
        if field_name not in response:
            errors.append(f"Missing field: {field_name}")
            continue
        value = response[field_name]
        type_checks = {
            "string": str, "number": (int, float), "integer": int,
            "boolean": bool, "array": list, "object": dict,
        }
        expected_python_type = type_checks.get(expected_type)
        if expected_python_type and not isinstance(value, expected_python_type):
            errors.append(f"Field '{field_name}' expected {expected_type}, got {type(value).__name__}")
        if "enum" in field_def and value not in field_def["enum"]:
            errors.append(f"Field '{field_name}' value '{value}' not in enum {field_def['enum']}")
    return errors


def validate_request_input(input_data: dict, request_schema: dict) -> list[str]:
    """Validate request input against a request schema. Returns list of error messages."""
    errors = []
    required = request_schema.get("required", [])
    properties = request_schema.get("properties", request_schema)

    for field_name in required:
        if field_name not in input_data:
            errors.append(f"Missing required field: {field_name}")

    for field_name, field_def in properties.items():
        if field_name in ("required", "type"):
            continue
        if not isinstance(field_def, dict):
            continue
        if field_name not in input_data:
            continue
        value = input_data[field_name]
        expected_type = field_def.get("type")
        if not expected_type:
            continue
        type_checks = {
            "string": str, "number": (int, float), "integer": int,
            "boolean": bool, "array": list, "object": dict,
        }
        expected_python_type = type_checks.get(expected_type)
        if expected_python_type and not isinstance(value, expected_python_type):
            errors.append(f"Field '{field_name}' expected {expected_type}, got {type(value).__name__}")
    return errors


class LLMService:
    def __init__(self, mode: str):
        self.mode = mode
        if mode == "mock":
            self.system_prompt = FORMATTED_SYSTEM_PROMPT
        elif mode == "reverse":
            self.system_prompt = FORMATTED_REVERSE_SYSTEM_PROMPT
        elif mode == "design":
            self.system_prompt = API_DESIGN_SYSTEM_PROMPT
        else:
            raise ValueError("Invalid LLM mode. Use 'mock', 'reverse', or 'design'.")

        if not ANTHROPIC_API_KEY:  # public demo: no paid calls
            self.llm = None
            return

        self.llm = ChatAnthropic(
            api_key=ANTHROPIC_API_KEY,
            model=LLM_MODEL_NAME,
            timeout=60,
            max_retries=2,
        )

    def generate(self, payload_data: dict, max_tokens: int = 1000, temperature: float = 1.0, validate_schema: dict = None) -> dict:
        # Deep copy to avoid mutating caller's data
        schema = copy.deepcopy(payload_data.get("schema", {}))
        request_input = payload_data.get("input", {})

        if self.llm is None:
            return offline.generate(self.mode, schema, request_input, payload_data)

        instruction = ""
        if self.mode == "mock":
            instruction = schema.pop("instruction", "")

            prompt_input = {
                "schema": schema,
                "input": request_input
            }

            user_prompt = json.dumps(prompt_input, indent=2)
            if instruction:
                user_prompt += f"\n\n# Instruction: \n{instruction.strip()}"

        elif self.mode == "reverse":
            user_prompt = json.dumps(payload_data, indent=2)

        elif self.mode == "design":
            user_prompt = payload_data.get("description", "")

        else:
            raise ValueError("Invalid mode")

        messages = [
            {"role": "system", "content": self.system_prompt},
            {"role": "user", "content": user_prompt}
        ]

        max_attempts = 3 if validate_schema else 1
        last_error = None

        for attempt in range(max_attempts):
            try:
                response = self.llm.invoke(
                    messages,
                    temperature=temperature,
                    max_tokens=max_tokens
                )
                reply = response.content.strip()
                logger.debug("LLM response received (%d chars, attempt %d)", len(reply), attempt + 1)

                # Strip markdown code fences if present
                if reply.startswith("```"):
                    lines = reply.split("\n")
                    lines = [l for l in lines if not l.strip().startswith("```")]
                    reply = "\n".join(lines).strip()

                if "Here is the generated JSON schema for the provided input:" in reply:
                    reply = reply.split("Here is the generated JSON schema for the provided input:")[1].split("\n")[0]

                parsed = json.loads(reply)

                # Validate against schema if provided
                if validate_schema and self.mode == "mock":
                    validation_errors = validate_response_against_schema(parsed, validate_schema)
                    if validation_errors:
                        logger.warning(
                            "LLM response validation failed (attempt %d/%d): %s",
                            attempt + 1, max_attempts, "; ".join(validation_errors)
                        )
                        last_error = validation_errors
                        if attempt < max_attempts - 1:
                            continue  # Retry
                        # Return anyway on last attempt with a warning
                        logger.warning("Returning response despite validation errors after %d attempts", max_attempts)

                return parsed
            except json.JSONDecodeError as e:
                logger.error("Failed to parse LLM response as JSON (attempt %d): %s", attempt + 1, str(e))
                last_error = str(e)
                if attempt < max_attempts - 1:
                    continue
                raise Exception(f"LLM returned invalid JSON: {str(e)}")
            except Exception as e:
                logger.error("LLM generation failed: %s", str(e))
                raise Exception(f"LLM generation failed: {str(e)}")

        raise Exception(f"LLM generation failed after {max_attempts} attempts: {last_error}")
