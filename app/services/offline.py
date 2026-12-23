"""Mock data and schema inference without an LLM, used when ANTHROPIC_API_KEY is not set."""
import random
import uuid
from datetime import datetime, timezone

_WORDS = ["alpha", "harbor", "maple", "orbit", "quartz", "river", "summit", "willow"]


def _string(name: str) -> str:
    n = name.lower()
    if "email" in n or n == "mail":
        return f"{random.choice(_WORDS)}@example.com"
    if n.endswith(("id", "uuid")):
        return str(uuid.uuid4())
    if any(k in n for k in ("date", "time", "_at", "timestamp")):
        return datetime.now(timezone.utc).isoformat()
    return f"{random.choice(_WORDS)}-{random.randint(100, 999)}"


def _value(name: str, spec):
    if not isinstance(spec, dict):
        return spec
    if spec.get("enum"):
        return random.choice(spec["enum"])
    kind = spec.get("type", "object" if "properties" in spec else "string")
    if kind == "object":
        return {k: _value(k, v) for k, v in spec.get("properties", {}).items()}
    if kind == "array":
        return [_value(name, spec.get("items", {"type": "string"})) for _ in range(2)]
    if kind == "integer":
        return random.randint(1, 1000)
    if kind == "number":
        return round(random.uniform(1, 1000), 2)
    if kind == "boolean":
        return random.random() < 0.5
    return _string(name)


def infer(value):
    if isinstance(value, dict):
        return {"type": "object", "properties": {k: infer(v) for k, v in value.items()}}
    if isinstance(value, list):
        return {"type": "array", "items": infer(value[0]) if value else {"type": "string"}}
    if isinstance(value, bool):
        return {"type": "boolean"}
    if isinstance(value, int):
        return {"type": "integer"}
    if isinstance(value, float):
        return {"type": "number"}
    return {"type": "string"}


def generate(mode: str, schema: dict, request_input: dict, payload: dict) -> dict:
    if mode == "mock":
        keep = schema.pop("preserve_value", [])
        schema.pop("instruction", None)
        fields = schema["properties"] if schema.get("type") == "object" and "properties" in schema else schema
        out = {k: _value(k, v) for k, v in fields.items()}
        out.update({k: request_input[k] for k in keep if k in request_input})
        return out
    if mode == "reverse":
        return {k: infer(v) for k, v in payload.items()}
    raise Exception("The AI designer is switched off in this public demo")
