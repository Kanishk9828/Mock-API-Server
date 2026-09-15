# MockVerse API - Full Project Context

> Use this file to give any AI agent (Claude, ChatGPT, etc.) complete context about the MockVerse project — for creating PPTs, documentation, reports, or extending the codebase.

---

## 1. Project Summary


**What it does:** Developers register API endpoints with a JSON schema, then call those endpoints to get realistic AI-generated mock data — no real backend needed. It also supports reverse schema inference (JSON → schema) and an AI API Designer that generates entire API projects from plain English descriptions.


---

## 2. Tech Stack

| Layer | Technology |
|-------|-----------|
| **Backend** | Python 3.13, FastAPI 0.115, Uvicorn, async SQLAlchemy 2.0, Pydantic v2 |
| **Frontend** | React 19, Vite 7, Tailwind CSS v4, CodeMirror 6 (JSON editor), Axios, React Router v7, Lucide Icons, react-hot-toast |
| **Database** | PostgreSQL 16 (Docker container: `mockserver_db`) with indexes, constraints, composite unique keys |
| **AI/LLM** | Anthropic Claude (`claude-sonnet-4-20250514`) via `langchain-anthropic` (60s timeout, 2 retries) |
| **Auth** | JWT tokens (`python-jose`), bcrypt password hashing (`passlib`), session-based with DB tracking |
| **Logging** | Python `logging` module with structured format, request/response middleware |
| **Infrastructure** | Docker Compose (PostgreSQL with healthcheck), GitHub (private repo) |

---

## 3. Architecture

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

- Frontend runs on `:5173`, Vite proxies all `/mockserver/*` requests to backend on `:8000`
- Backend connects to PostgreSQL via async SQLAlchemy + asyncpg driver (connection pooling: 10 base, 20 overflow)
- Backend calls Claude AI for 3 purposes: mock generation, schema inference, API design
- All routes are protected by JWT auth + session validation + RBAC
- Structured logging on all requests with Python `logging` module
- Frontend uses code splitting (CodeMirror + vendor chunks separated)

---

## 4. Directory Structure

```
Mock-API-Server/
├── main.py                              # FastAPI app: logging setup, CORS, request middleware, router mounting
├── requirements.txt                     # Python dependencies (clean encoding)
├── Dockerfile
├── docker-compose.yml                   # PostgreSQL 16 with healthcheck, env var interpolation
├── .env                                 # Secrets: ANTHROPIC_API_KEY, JWT_SECRET, DB vars, system prompts
├── .gitignore                           # Python, Node, OS, IDE, logs, secrets, dist
├── PROJECT_OVERVIEW.md                  # Human-readable project overview
├── TESTING.md                           # Comprehensive testing guide
├── CONTEXT.md                           # This file
│
├── app/
│   ├── database/
│   │   ├── db.py                        # Async engine with connection pooling (10/20), env-based config
│   │   ├── db_init.py                   # Table creation with error handling and logging
│   │   ├── db_model_v2.py              # 8 SQLAlchemy models with indexes, constraints, timestamps
│   │   └── db_mock_endpoint_service.py # save_mock_endpoint() helper — creates project/module/roles
│   │
│   ├── dependencies/
│   │   ├── authenticate.py              # get_current_user — JWT decode + session check (structured logging)
│   │   └── rbac.py                      # require_project_role() — dependency factory for role checks
│   │
│   ├── models/
│   │   └── schemas.py                   # Pydantic models with password validation (8+ chars, upper, digit) + name validation
│   │
│   ├── routes/
│   │   ├── auth.py                      # POST /signup, /login, /logout
│   │   ├── register.py                  # POST /register (single + bulk JSON upload)
│   │   ├── mock_response.py             # POST /mock/{project}/{module} — generate mock via LLM
│   │   ├── schema_generate.py           # POST /generate-schema — reverse inference via LLM
│   │   ├── generate_api.py              # POST /generate-api — AI API Designer via LLM
│   │   ├── manage.py                    # All CRUD, list, history, versioning, rollback endpoints
│   │   ├── team.py                      # Team management (add/remove/update members) + dashboard analytics
│   │   └── openapi.py                   # OpenAPI 3.0 import/export
│   │
│   ├── services/
│   │   └── llm_service.py              # LLMService: 3 modes, 60s timeout, 2 retries, deep-copy schema, no mutation
│   │
│   └── utils/
│       ├── jwt_handler.py               # create_access_token(), decode_access_token() — timezone-aware datetime
│       └── security.py                  # hash_password(), verify_password() using bcrypt
│
├── frontend/
│   ├── vite.config.js                   # Vite: proxy + code splitting (codemirror/vendor/app chunks)
│   ├── package.json
│   └── src/
│       ├── main.jsx                     # React entry point
│       ├── App.jsx                      # BrowserRouter, Protected/Public routes, 11 page routes
│       ├── index.css                    # Tailwind CSS import
│       ├── lib/
│       │   ├── api.js                   # Axios instance with JWT interceptor (auto-attach token, 401 handling)
│       │   └── cn.js                    # clsx + tailwind-merge utility
│       ├── context/
│       │   └── AuthContext.jsx          # Auth state (user, token), login/signup/logout methods
│       ├── components/
│       │   ├── Layout.jsx               # Navbar with mobile hamburger menu + 6 nav links
│       │   ├── JsonEditor.jsx           # CodeMirror 6 wrapper (JSON syntax, dark theme, fold gutters, brackets)
│       │   ├── ConfirmModal.jsx         # Reusable confirmation dialog (danger/warning variants)
│       │   ├── AuthForm.jsx             # Shared login/signup form (password toggle, strength indicator, validation)
│       │   ├── Pagination.jsx           # Reusable pagination with ellipsis and page buttons
│       │   └── CopyButton.jsx           # Copy-to-clipboard with visual feedback
│       └── pages/
│           ├── Login.jsx                # Uses AuthForm component
│           ├── Signup.jsx               # Uses AuthForm with password confirmation
│           ├── Dashboard.jsx            # Analytics stats cards, project search, pagination
│           ├── ProjectDetail.jsx        # Module list, team link, confirm modals, copy buttons
│           ├── ModuleDetail.jsx         # 6 tabs: Response Schema, Error Schemas, Request Schema, Mock Tester, History, Versions
│           ├── AIDesigner.jsx           # AI generation with copy buttons and loading spinner
│           ├── Register.jsx             # 6 schema templates, CodeMirror editor, preview, success state
│           ├── TeamManagement.jsx       # Add/remove team members, role management, permissions legend
│           ├── SchemaGenerator.jsx     # Paste JSON, AI infers schema (side-by-side CodeMirror)
│           └── OpenAPIImport.jsx       # Upload/paste OpenAPI spec, auto-register endpoints
```

---

## 5. Database Schema (8 Tables)

### Relationships
```
Users ──1:N──→ Sessions           (user can have multiple login sessions)
Users ──M:N──→ Projects           (via ProjectUsers join table, with role)
Projects ──1:N──→ Modules         (project has many API endpoints)
Modules ──1:N──→ SchemaVersions   (old schemas saved on update)
Modules ──1:N──→ MockResponseLogs (every mock call is logged)
Users ──M:N──→ Modules            (via ModuleUsers join table, with role)
```

### Table Details

**Users**
| Column | Type | Notes |
|--------|------|-------|
| user_id (PK) | UUID | Auto-generated |
| mail | VARCHAR | Unique, not null, indexed |
| password | VARCHAR | bcrypt hashed |
| created_at | TIMESTAMP | Auto-set on creation |

**Projects**
| Column | Type | Notes |
|--------|------|-------|
| project_id (PK) | UUID | Auto-generated |
| project_name | VARCHAR | Unique, not null, indexed |
| created_at | TIMESTAMP | Auto-set on creation |
| updated_at | TIMESTAMP | Auto-updated on change |

**Modules**
| Column | Type | Notes |
|--------|------|-------|
| module_id (PK) | UUID | Auto-generated |
| module_name | VARCHAR | Not null |
| project_id (FK) | UUID | → projects.project_id, CASCADE delete, indexed |
| schema | JSON | The response schema (status 200) |
| error_schemas | JSON | Optional. Per-status-code error schemas: `{"400": {...}, "404": {...}}` |
| request_schema | JSON | Optional. Expected input schema for request validation |
| created_at | TIMESTAMP | Auto-set on creation |
| **Unique constraint** | — | `(project_id, module_name)` composite unique index |

**ProjectUsers** (composite PK)
| Column | Type | Notes |
|--------|------|-------|
| project_id (PK, FK) | UUID | → projects.project_id, CASCADE delete |
| user_id (PK, FK) | UUID | → users.user_id, CASCADE delete, indexed |
| role | ENUM | 'admin', 'maintainer', 'reader' |
| created_at | TIMESTAMP | Auto-set when user added to project |

**ModuleUsers** (composite PK)
| Column | Type | Notes |
|--------|------|-------|
| module_id (PK, FK) | UUID | → modules.module_id, CASCADE delete |
| user_id (PK, FK) | UUID | → users.user_id, CASCADE delete, indexed |
| role | ENUM | 'admin', 'maintainer', 'reader' |

**Sessions**
| Column | Type | Notes |
|--------|------|-------|
| jid (PK) | VARCHAR | UUID string, unique per session |
| user_id (FK) | UUID | → users.user_id, CASCADE delete |
| issued_at | DATETIME | Token creation time |
| expires_at | DATETIME | Token expiry (default 60 min) |
| is_active | BOOLEAN | Set to false on logout |
| **Index** | — | `(user_id, is_active)` composite index |

**MockResponseLogs**
| Column | Type | Notes |
|--------|------|-------|
| log_id (PK) | UUID | Auto-generated |
| module_id (FK) | UUID | → modules.module_id, CASCADE delete, indexed |
| user_id (FK) | UUID | → users.user_id, SET NULL on delete |
| request_input | JSON | What the user sent |
| response_output | JSON | What Claude generated |
| status_code | INT | Default 200 |
| created_at | TIMESTAMP | Auto-set on creation |
| **Index** | — | `(module_id, created_at)` composite index |

**SchemaVersions**
| Column | Type | Notes |
|--------|------|-------|
| version_id (PK) | UUID | Auto-generated |
| module_id (FK) | UUID | → modules.module_id, CASCADE delete, indexed |
| version_number | INT | Sequential (1, 2, 3...) |
| schema | JSON | The old schema before update |
| created_at | TIMESTAMP | Auto-set on creation |
| created_by (FK) | UUID | → users.user_id, SET NULL on delete |
| **Unique constraint** | — | `(module_id, version_number)` composite unique index |

---

## 6. API Endpoints (All prefixed with `/mockserver`)

### Authentication
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/signup` | No | Create account (password: 8+ chars, uppercase, digit), returns JWT token |
| POST | `/login` | No | Login, returns JWT token |
| POST | `/logout` | Yes | Deactivates session in DB |

### Endpoint Registration
| Method | Path | Auth | Roles | Description |
|--------|------|------|-------|-------------|
| POST | `/register` | Yes | Any | Register one or more endpoints with schema. Creates project if needed, assigns user as admin |
| POST | `/register/upload-json` | Yes | Any | Bulk register from uploaded JSON file |

### Mock Generation
| Method | Path | Auth | Roles | Description |
|--------|------|------|-------|-------------|
| POST | `/mock/{project}/{module}` | Yes | admin, maintainer, reader | Generate mock data. Body: `{status_code, input}`. Non-200 returns error. 200 sends schema+input to Claude |

### Schema Inference
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/generate-schema` | Yes | Send sample JSON, get inferred schema back |

### AI API Designer
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/generate-api` | Yes | Send English description + optional project_name, Claude designs full API project with multiple endpoints, all auto-registered |

### Project & Module CRUD
| Method | Path | Auth | Roles | Description |
|--------|------|------|-------|-------------|
| GET | `/projects` | Yes | Any | List all projects user has access to (with role and module list) |
| GET | `/project/{name}` | Yes | Any role | Get project detail with all modules |
| PUT | `/project/{name}` | Yes | admin | Rename project. Body: `{project_name}` |
| DELETE | `/project/{name}` | Yes | admin | Delete project + all modules + logs + versions |
| GET | `/project/{name}/module/{module}` | Yes | Any role | Get module detail with schema |
| PUT | `/project/{name}/module/{module}` | Yes | admin, maintainer | Update schema. Body: `{response_schema}`. Old schema saved as version |
| DELETE | `/project/{name}/module/{module}` | Yes | admin | Delete module |

### Team Management
| Method | Path | Auth | Roles | Description |
|--------|------|------|-------|-------------|
| GET | `/project/{name}/team` | Yes | Any role | List all team members with roles |
| POST | `/project/{name}/team` | Yes | admin | Add user by email. Body: `{mail, role}` |
| PUT | `/project/{name}/team/{user_id}` | Yes | admin | Update member's role. Body: `{mail, role}` |
| DELETE | `/project/{name}/team/{user_id}` | Yes | admin | Remove member (prevents removing last admin) |

### OpenAPI Import/Export
| Method | Path | Auth | Roles | Description |
|--------|------|------|-------|-------------|
| GET | `/project/{name}/export/openapi` | Yes | Any role | Export project as OpenAPI 3.0 JSON spec (includes error schemas, request schemas) |
| POST | `/import/openapi` | Yes | Any | Import OpenAPI/Swagger spec. Body: `{spec, project_name?}`. Auto-registers all endpoints |

### History, Versioning & Analytics
| Method | Path | Auth | Roles | Description |
|--------|------|------|-------|-------------|
| GET | `.../module/{module}/history?limit=20` | Yes | Any role | Get mock response history |
| GET | `.../module/{module}/versions` | Yes | Any role | Get all schema versions + current schema |
| POST | `.../module/{module}/rollback/{version_number}` | Yes | admin | Rollback schema to a previous version |
| GET | `/analytics` | Yes | Any | Dashboard analytics (projects, modules, mock calls, versions, recent activity) |

---

## 7. LLM Integration (3 Modes)

All handled by `LLMService` class in `app/services/llm_service.py`. Uses `langchain-anthropic`'s `ChatAnthropic` wrapper with **60-second timeout** and **2 automatic retries**. Schema is **deep-copied** before processing to prevent mutation of the caller's data.

### Mode 1: Mock Generation (`mode="mock"`)
- **System prompt** (from .env `SYSTEM_PROMPT`): "You are a mock data generator. Given a JSON schema and optional input, generate a realistic JSON response..."
- **User prompt**: `{"schema": {...}, "input": {...}}`
- **Behavior**: Fields in `preserve_value` array use exact values from input. All other fields get realistic generated data.

### Mode 2: Reverse Schema Inference (`mode="reverse"`)
- **System prompt** (from .env `REVERSE_SYSTEM_PROMPT`): "You are a reverse schema inference engine..."
- **User prompt**: The raw JSON object
- **Output**: JSON Schema describing the structure

### Mode 3: AI API Designer (`mode="design"`)
- **System prompt** (hardcoded in llm_service.py): "You are an API design architect..."
- **User prompt**: English description like "A food delivery API with restaurants, menus, orders"
- **Output**: Complete project JSON with 3-10 modules, each having `module_name`, `response_schema`, `sample_input`
- **Post-processing**: Each module is auto-registered via `save_mock_endpoint()`, ready to mock immediately

---

## 8. Security & Auth Flow

### Authentication Flow
1. User signs up → password validated (8+ chars, uppercase, digit) → hashed with bcrypt → stored in `users` table
2. JWT token created with payload: `{sub: user_id, mail, jid: session_uuid, exp}` using timezone-aware datetime
3. Token + session row stored in `sessions` table (`is_active=True`)
4. Frontend stores token in `localStorage`, Axios interceptor attaches `Authorization: Bearer <token>` to every request
5. On logout: session's `is_active` set to `False` in DB, token removed from localStorage
6. On 401 response: Axios interceptor clears localStorage and redirects to `/login`

### JWT Validation (`get_current_user`)
1. Decode JWT token using `python-jose`
2. Extract `jid` (session ID) and `sub` (user ID)
3. Verify session exists in DB and `is_active=True`
4. Verify session hasn't expired using timezone-aware comparison
5. Fetch and return the User object
6. All failures logged with structured logging (no print statements)

### RBAC (Role-Based Access Control)
- **3 roles**: admin, maintainer, reader
- Roles are per-project (stored in `project_users` table)
- `require_project_role("admin", "maintainer")` is a FastAPI dependency factory
- It calls `get_current_user` first, then checks user's role for the specific project
- **Admin**: full control (CRUD, delete, rollback, manage team)
- **Maintainer**: edit schemas, generate mocks
- **Reader**: view-only (list, get, history, generate mocks)

---

## 9. Frontend Components & Pages (11 pages, 7 shared components)

### Shared Components
| Component | Purpose |
|-----------|---------|
| `AuthForm` | Reusable login/signup form with password toggle, strength indicator, validation, confirm password |
| `JsonEditor` | CodeMirror 6 wrapper with JSON syntax highlighting, dark theme, bracket matching, fold gutters |
| `ConfirmModal` | Modal dialog with danger/warning variants (replaces browser `confirm()`) |
| `Pagination` | Page buttons with ellipsis for large datasets |
| `CopyButton` | One-click copy to clipboard with visual "Copied!" feedback |
| `Layout` | Navigation bar with desktop links + mobile hamburger menu |

### Pages

| Page | Route | Key Features |
|------|-------|-------------|
| Login | `/login` | AuthForm, client-side email validation |
| Signup | `/signup` | AuthForm with password confirmation + strength bars |
| Dashboard | `/` | 4 analytics stat cards, search/filter, pagination (9/page), loading spinner |
| Project Detail | `/project/:name` | Module list with copy URLs, team link, confirm modals, rename |
| Module Detail | `/project/:name/module/:module` | 6 tabs: Response Schema, Error Schemas, Request Schema, Mock Tester (status code dropdown), History, Versions |
| AI Designer | `/ai-designer` | Textarea (2000 char limit), loading spinner, copy buttons |
| Register | `/register` | 6 templates, CodeMirror, preview, success state with copy URL |
| Team Management | `/project/:name/team` | Add/remove/update members, role dropdown, permissions legend |
| Schema Generator | `/schema-generator` | Paste sample JSON, AI infers schema — side-by-side CodeMirror layout |
| OpenAPI Import | `/import` | Upload/paste OpenAPI spec, auto-register all endpoints with schemas |

---

## 10. Key Implementation Details

### Delete Operations
- Project and module deletes use SQL-level `delete()` statements (not ORM `db.delete()`), because SQLAlchemy ORM cascades have issues with backref relationships on MockResponseLog and SchemaVersion
- PostgreSQL handles FK cascades via `ondelete="CASCADE"` on foreign keys

### Field Name Convention
- Backend stores schema in `Module.schema` column
- API responses return it as `response_schema` (not `schema`)
- Frontend reads/sends `response_schema` in all requests

### Database Configuration
- Connection pooling: 10 base connections, 20 max overflow, `pool_pre_ping=True`
- `echo=False` (no SQL logging in production)
- All credentials from environment variables with sensible defaults
- `expire_on_commit=False` for session factory

### Vite Proxy & Code Splitting
- `vite.config.js` proxies `/mockserver` → `http://127.0.0.1:8000`
- Frontend Axios `baseURL` is `/mockserver`, so requests go through the proxy
- Build produces 3 chunks: `codemirror` (~338KB), `vendor` (~92KB), `app` (~244KB)

### CORS
- Configurable via `CORS_ORIGINS` env var (comma-separated, defaults to `http://localhost:5173`)
- Specific HTTP methods allowed: GET, POST, PUT, DELETE, OPTIONS (not wildcard)

### Logging
- Python `logging` module with structured format: `%(asctime)s [%(levelname)s] %(name)s: %(message)s`
- Logger name: `mockverse`
- Request/response logging middleware in `main.py`
- All route handlers and services use `logger.info()` / `logger.error()` / `logger.warning()`

### LLM Safety
- Schema deep-copied before processing (`copy.deepcopy`) to prevent mutation
- 60-second timeout, 2 automatic retries
- JSON parsing errors caught and logged separately
- No sensitive data in log output (only response length logged)

---

## 11. How to Run

```bash
# 1. Start PostgreSQL
docker compose up -d
# (healthcheck ensures DB is ready before accepting connections)

# 2. Start backend
source venv/bin/activate
python main.py
# Runs on http://localhost:8000
# Swagger UI at http://localhost:8000/docs

# 3. Start frontend
cd frontend
npm install
npm run dev
# Runs on http://localhost:5173
```

---

## 12. Environment Variables (.env)

| Variable | Purpose | Default |
|----------|---------|---------|
| `ANTHROPIC_API_KEY` | Claude API key for LLM calls | (required) |
| `LLM_MODEL_NAME` | Model ID | `claude-sonnet-4-20250514` |
| `SYSTEM_PROMPT` | System prompt for mock generation | (required) |
| `REVERSE_SYSTEM_PROMPT` | System prompt for reverse inference | (required) |
| `DATABASE_USER` | PostgreSQL username | `postgres` |
| `DATABASE_PASSWORD` | PostgreSQL password | `1234` |
| `DATABASE_HOST` | PostgreSQL host | `localhost` |
| `DATABASE_PORT` | PostgreSQL port | `5432` |
| `DATABASE_NAME` | PostgreSQL database name | `mockserver` |
| `DATABASE_URL` | Full connection string (overrides individual vars) | (auto-built from above) |
| `SECRET_KEY` | JWT signing secret | (required) |
| `ALGORITHM` | JWT algorithm | `HS256` |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Token expiry in minutes | `60` |
| `CORS_ORIGINS` | Comma-separated allowed origins | `http://localhost:5173` |
| `ENV` | Environment (`dev` enables auto-reload) | `dev` |

---

## 13. Development History

### Phase 1 (Initial)
- FastAPI backend setup with Uvicorn
- PostgreSQL 16 with Docker
- Endpoint registration (single + bulk JSON upload)
- LLM mock data generation (originally using Groq)
- Reverse schema inference from JSON
- JWT authentication (signup / login)
- Basic project / module structure

### Phase 2 (Feature Complete)
- Migrated LLM from Groq → Anthropic Claude
- RBAC: Admin / Maintainer / Reader roles per project
- Full CRUD: rename projects, delete projects & modules
- Schema versioning with rollback to any version
- Mock response history & logging
- AI API Designer (English description → full project with schemas)
- Complete React + Tailwind frontend (7 pages, 4-tab module detail)
- CORS middleware & Vite dev proxy setup

### Phase 3 (Quality & Features)
- **Backend fixes**: Removed hardcoded DB credentials, replaced all `print()` with structured logging, fixed `datetime.utcnow()` deprecation, fixed `flush()` vs `commit()` patterns, fixed schema mutation bug in LLM service
- **Database improvements**: Added indexes on all FKs, composite unique constraints, `created_at`/`updated_at` timestamps on all tables, connection pooling config, proper relationship definitions
- **Security**: Password validation (8+ chars, uppercase, digit), input name validation, configurable CORS, env-based DB config, LLM timeout (60s) + retries (2)
- **New API endpoints**: Team management (list/add/update/remove members), dashboard analytics (stats + recent activity)
- **Frontend overhaul**: CodeMirror 6 JSON editor (syntax highlighting, dark theme), 6 schema templates, confirmation modals (replaced `confirm()`), shared AuthForm (Login/Signup DRY), password strength indicator + confirm field, mobile hamburger menu, pagination, search/filter, copy-to-clipboard buttons, analytics dashboard stats, Team Management page, loading spinners, error states
- **Build optimization**: Code splitting (CodeMirror/vendor/app chunks), fixed requirements.txt encoding
- **Infrastructure**: Docker healthcheck, env var interpolation in docker-compose, comprehensive .gitignore

### Phase 4 (Advanced Features)
- **Multi-status-code schemas**: `error_schemas` JSON column on modules — define response schemas per error code (400, 404, 500). LLM generates realistic error data from error schemas instead of hardcoded messages
- **Request schema validation**: `request_schema` JSON column on modules — validate mock request input against expected schema, reject invalid requests with helpful errors
- **LLM response validation with auto-retry**: Mock generation validates Claude's output against the schema (type checks, enum checks, missing fields). Auto-retries up to 3 times on mismatch
- **OpenAPI 3.0 export**: Export any project as a valid OpenAPI spec including error schemas, request schemas, and security definitions
- **OpenAPI import**: Upload/paste an OpenAPI or Swagger spec, auto-register all endpoints with response schemas, error schemas, and request schemas
- **Schema Generator page**: Frontend page for reverse schema inference with side-by-side CodeMirror layout
- **OpenAPI Import page**: Frontend page to paste/upload OpenAPI specs
- **Module Detail 6-tab layout**: Response Schema, Error Schemas, Request Schema, Mock Tester (status code dropdown), History, Versions

---

## 14. Future Scope

### Medium Priority
| Feature | Impact |
|---------|--------|
| Stateful mock sequences | Ordered responses: first call returns "created", second returns "already exists" |
| Persistent mock store | Store generated data so GET /users/123 returns same user every time |
| Usage dashboard + rate limiting | Track hit counts, LLM costs, set per-user/project limits |
| Activity feed | Show who generated mocks, edited schemas, or rolled back versions |

### Lower Priority
| Feature | Impact |
|---------|--------|
| GraphQL/gRPC support | Mock queries, mutations, protobuf responses |
| WebSocket/webhook mocking | Push mock messages over WebSocket or to callback URLs |
| Docker full-stack compose | Single `docker compose up` for backend + frontend + PostgreSQL + nginx |
| Cloud deployment scripts | AWS/GCP/Azure Terraform or Pulumi scripts |
| Multi-tenant SaaS mode | Org-level accounts, billing, usage limits |
