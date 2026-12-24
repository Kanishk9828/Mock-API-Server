"""Mock data without AI (when it is off or the daily allowance is used up), and schema inference."""
import random
import re
from datetime import datetime, timedelta, timezone

_TEXT = [  # words in a field name -> believable values, first match wins
    (("email", "mail"), ["asha.verma@example.com", "leo.martin@example.com", "mina.cho@example.com"]),
    (("first",), ["Asha", "Leo", "Mina", "Tomas"]),
    (("last", "surname"), ["Verma", "Martin", "Cho", "Silva"]),
    (("phone", "mobile"), ["+1 555 0100", "+1 555 0142", "+1 555 0187"]),
    (("url", "avatar", "image", "link", "website"), ["https://example.com/files/2041", "https://example.com/files/2042"]),
    (("address", "street"), ["14 Hill Road, Springfield", "220 Lake Street, Riverton"]),
    (("city",), ["Bengaluru", "Lisbon", "Osaka"]),
    (("country",), ["India", "Portugal", "Japan"]),
    (("currency",), ["INR", "USD", "EUR"]),
    (("product", "item", "title"), ["Desk lamp", "Notebook", "Travel mug"]),
    (("category", "type"), ["Home", "Stationery", "Outdoor"]),
    (("description", "message", "comment", "note", "notes"), ["Arrived on time and works well", "Please leave it at the front desk"]),
    (("customer", "user", "name", "author", "owner"), ["Asha Verma", "Leo Martin", "Mina Cho"]),
]
_DATE = {"date", "time", "at", "timestamp", "datetime"}
_WHOLE = {"quantity", "count", "qty", "age", "page", "pages", "items", "stock", "year", "number"}


def _words(name: str) -> list[str]:
    return re.sub(r"(?<=[a-z0-9])(?=[A-Z])", " ", name).replace("_", " ").replace("-", " ").lower().split() or [""]


def _string(name: str) -> str:
    words = _words(name)
    if words[-1] in ("id", "uuid", "reference", "ref"):
        return f"{(words[0][:3] if len(words) > 1 else 'id').upper()}-{random.randint(1000, 9999)}"
    if words[-1] in _DATE:
        moment = datetime.now(timezone.utc) - timedelta(minutes=random.randint(1, 40_000))
        return moment.date().isoformat() if words[-1] == "date" else moment.isoformat(timespec="seconds")
    for keys, values in _TEXT:
        if any(k in words for k in keys):
            return random.choice(values)
    return f"sample {' '.join(words)}".strip()


def _number(name: str, whole: bool):
    words = _words(name)
    if "rating" in words:
        return random.randint(3, 5) if whole else round(random.uniform(3, 5), 1)
    if whole or _WHOLE & set(words):
        return random.randint(1, 9)
    return round(random.uniform(5, 500), 2)


def _value(name: str, spec):
    if not isinstance(spec, dict):
        return spec
    if spec.get("enum"):
        return random.choice(spec["enum"])
    kind = spec.get("type")
    if not isinstance(kind, str):  # plain nesting: {"productId": {...}, "price": {...}}
        return {k: _value(k, v) for k, v in (spec.get("properties") or spec).items()}
    if kind == "object":
        return {k: _value(k, v) for k, v in spec.get("properties", {}).items()}
    if kind == "array":
        return [_value(name, spec.get("items", {"type": "string"})) for _ in range(2)]
    if kind == "integer":
        return _number(name, True)
    if kind == "number":
        return _number(name, False)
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


def mock(schema: dict, request_input: dict) -> dict:
    keep = schema.pop("preserve_value", [])
    schema.pop("instruction", None)
    fields = schema["properties"] if schema.get("type") == "object" and "properties" in schema else schema
    out = {k: _value(k, v) for k, v in fields.items()}
    out.update({k: request_input[k] for k in keep if k in request_input})
    return out
