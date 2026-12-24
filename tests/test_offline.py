"""python -m tests.test_offline"""
import re
from datetime import date, datetime

from app.services.llm_service import validate_response_against_schema
from app.services.offline import infer, mock

SCHEMA = {
    "orderId": {"type": "string"},
    "total": {"type": "number"},
    "status": {"type": "string", "enum": ["pending", "shipped"]},
    "items": {"type": "array", "items": {"productId": {"type": "string"}, "quantity": {"type": "integer"}}},
    "customer": {"type": "object", "properties": {"email": {"type": "string"}}},
    "preserve_value": ["orderId"],
}

out = mock(dict(SCHEMA), {"orderId": "A-1"})
assert validate_response_against_schema(out, SCHEMA) == []
assert out["orderId"] == "A-1" and "preserve_value" not in out
assert set(out["items"][0]) == {"productId", "quantity"}
assert infer({"a": [1], "b": True}) == {"type": "object", "properties": {"a": {"type": "array", "items": {"type": "integer"}}, "b": {"type": "boolean"}}}
assert validate_response_against_schema({"total": "x"}, {"total": {"type": "number"}})
shape = {k: {"type": t} for k, t in {"createdAt": "string", "birth_date": "string", "userId": "string", "quantity": "number", "firstName": "string", "": "string"}.items()}
out = mock(shape, {})
datetime.fromisoformat(out["createdAt"]), date.fromisoformat(out["birth_date"])
assert re.fullmatch(r"USE-\d{4}", out["userId"]) and isinstance(out["quantity"], int) and out["firstName"].isalpha()
print("ok")
