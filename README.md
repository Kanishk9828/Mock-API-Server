# MockVerse - AI-Powered Mock API Server

MockVerse is an LLM-powered mock API server that lets developers register API endpoints with a JSON schema and generate **realistic fake data** using Claude AI — without building a real backend.

**The problem it solves:** Frontend teams are blocked waiting for backend APIs. MockVerse eliminates that wait — describe what your API should return, and get realistic mock responses instantly.

---

## Features

- **Mock Data Generation** — Register a JSON schema, call the endpoint, get realistic data, written by Claude or generated from the schema when the AI is off
- **Reverse Schema Inference** — Paste a sample JSON response, get the inferred schema back
- **AI API Designer** — Describe an API in plain English, get a full project with multiple endpoints auto-created
- **Multi-Status-Code Schemas** — Define different response schemas per error code (400, 404, 500); LLM generates realistic error data
- **Request Schema Validation** — Define expected input schema; invalid mock requests are rejected with helpful errors
- **LLM Response Validation** — Claude's output is validated against the schema; a mismatch falls back to data generated from the schema
- **OpenAPI Export** — Download any project as a valid OpenAPI 3.0 spec file
- **OpenAPI Import** — Upload an OpenAPI/Swagger spec to auto-register all endpoints
- **Schema Versioning & Rollback** — Every schema edit is versioned; rollback to any previous version
- **Response History** — Every mock call is logged with request/response for debugging
- **Team Management** — Invite users to projects, assign roles (admin/maintainer/reader)
- **Dashboard Analytics** — Track projects, modules, mock calls, and schema versions
- **JWT Auth + RBAC** — Secure authentication with role-based access control per project
- **React Frontend** — Full SPA with CodeMirror JSON editor, schema templates, mobile-responsive layout

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Backend** | Python 3.13, FastAPI 0.115, Uvicorn, async SQLAlchemy 2.0, Pydantic v2 |
| **Frontend** | React 19, Vite 7, Tailwind CSS v4, CodeMirror 6, Axios, React Router v7, Lucide Icons |
| **Database** | PostgreSQL 16 (Docker), with indexes, constraints, and composite unique keys |
| **AI/LLM** | Anthropic Claude (`claude-haiku-5-5` by default) via the `anthropic` SDK |
| **Auth** | JWT tokens (`python-jose`), bcrypt password hashing (`passlib`), session-based tracking |

---

## Architecture

```
┌──────────────────┐     Vite Proxy       ┌──────────────────┐      asyncpg        ┌─────────────────┐
│  React Frontend  │  localhost:5173      │  FastAPI Backend  │   localhost:5432    │  PostgreSQL 16  │
│  (Vite+Tailwind) │ ── /mockserver ───→  │  (Uvicorn :8000)  │ ─────────────────→  │  (Docker)       │
└──────────────────┘                      └────────┬─────────┘                     └─────────────────┘
                                                   │
                                                   │ API calls (3 modes)
                                                   ▼
                                          ┌──────────────────┐
                                          │  Anthropic Claude │
                                          │  (claude-sonnet)  │
                                          └──────────────────┘
```

---

## Quick Start

### Prerequisites
- Python 3.12+
- Node.js 18+
- Docker (for PostgreSQL)

### 1. Clone & Setup

```bash
git clone https://github.com/Kanishk9828/Mock-API-Server.git
cd Mock-Api-Server
```

### 2. Environment Variables

Create a `.env` file in the project root:

```env
# Optional. Without a key, mocks are generated from the schema and the AI designer is off
ANTHROPIC_API_KEY=your-anthropic-api-key
LLM_MODEL_NAME=claude-haiku-5-5
AI_USER_DAILY=20
AI_SITE_DAILY=300

DATABASE_USER=postgres
DATABASE_PASSWORD=your-secure-password
DATABASE_HOST=localhost
DATABASE_PORT=5432
DATABASE_NAME=mockserver

SECRET_KEY=your-jwt-secret-key
ALGORITHM=HS256
```

### 3. Start PostgreSQL

```bash
docker compose up -d
```

### 4. Start Backend

```bash
python -m venv venv
source venv/bin/activate   # On Windows: venv\Scripts\activate
pip install -r requirements.txt
python main.py
# Runs on http://localhost:8000
# Swagger UI at http://localhost:8000/docs
```

### 5. Start Frontend

```bash
cd frontend
npm install
npm run dev
# Runs on http://localhost:5173
```

---

## API Endpoints

All prefixed with `/mockserver`.

### Authentication
| Method | Path | Description |
|--------|------|-------------|
| POST | `/signup` | Create account (password: 8+ chars, uppercase, digit) |
| POST | `/login` | Login, returns JWT token |
| POST | `/logout` | Deactivates session |

### Endpoint Registration
| Method | Path | Description |
|--------|------|-------------|
| POST | `/register` | Register one or more endpoints with schema |
| POST | `/register/upload-json` | Bulk register from JSON file |

### Mock Generation
| Method | Path | Description |
|--------|------|-------------|
| POST | `/mock/{project}/{module}` | Generate mock data from schema via Claude AI |

### Schema & AI
| Method | Path | Description |
|--------|------|-------------|
| POST | `/generate-schema` | Reverse infer schema from sample JSON |
| POST | `/generate-api` | AI designs full API from English description |

### Project & Module CRUD
| Method | Path | Description |
|--------|------|-------------|
| GET | `/projects` | List all user's projects |
| GET | `/project/{name}` | Get project with all modules |
| PUT | `/project/{name}` | Rename project (admin) |
| DELETE | `/project/{name}` | Delete project (admin) |
| GET | `/project/{name}/module/{module}` | Get module details |
| PUT | `/project/{name}/module/{module}` | Update schema (admin/maintainer) |
| DELETE | `/project/{name}/module/{module}` | Delete module (admin) |

### Team Management
| Method | Path | Description |
|--------|------|-------------|
| GET | `/project/{name}/team` | List team members |
| POST | `/project/{name}/team` | Add team member by email (admin) |
| PUT | `/project/{name}/team/{user_id}` | Update member role (admin) |
| DELETE | `/project/{name}/team/{user_id}` | Remove member (admin) |

### OpenAPI Import/Export
| Method | Path | Description |
|--------|------|-------------|
| GET | `/project/{name}/export/openapi` | Export project as OpenAPI 3.0 spec |
| POST | `/import/openapi` | Import OpenAPI spec, auto-register endpoints |

### History, Versioning & Analytics
| Method | Path | Description |
|--------|------|-------------|
| GET | `.../module/{module}/history` | Mock response history |
| GET | `.../module/{module}/versions` | Schema version history |
| POST | `.../module/{module}/rollback/{ver}` | Rollback to version (admin) |
| GET | `/analytics` | Dashboard analytics |

---

## Schema Format

```json
{
  "response_schema": {
    "productId": { "type": "string" },
    "name": { "type": "string" },
    "price": { "type": "number" },
    "status": { "type": "string", "enum": ["SUCCESS", "FAILED"] },
    "preserve_value": ["productId"]
  }
}
```

- `type` — JSON Schema type (string, number, boolean, object, array)
- `enum` — Fixed set of values
- `preserve_value` — Fields echoed from request input to response

---

## Frontend Pages

| Page | Description |
|------|-------------|
| **Dashboard** | Project cards with analytics stats, search, pagination |
| **Project Detail** | Module list, rename/delete, team management link |
| **Module Detail** | 6 tabs: Response Schema, Error Schemas, Request Schema, Mock Tester (status code dropdown), History, Versions |
| **Register** | Schema templates (User, Product, Order, etc.), CodeMirror editor, preview |
| **AI Designer** | Natural language to full API project |
| **Schema Generator** | Paste sample JSON, AI infers schema — CodeMirror side-by-side layout |
| **OpenAPI Import** | Upload/paste OpenAPI spec, auto-register all endpoints |
| **Team Management** | Add/remove members, change roles |
| **Login/Signup** | Password strength validation, confirmation field |

---

## Security

- **Password Policy**: Min 8 characters, at least 1 uppercase letter, 1 digit
- **JWT Auth**: Token-based with session tracking in DB
- **RBAC**: 3 roles per project (admin, maintainer, reader)
- **CORS**: Configurable via `CORS_ORIGINS` env var
- **Request Logging**: All HTTP requests logged with structured logging
- **DB Credentials**: Read from environment variables (never hardcoded)

---

## License

MIT License.
