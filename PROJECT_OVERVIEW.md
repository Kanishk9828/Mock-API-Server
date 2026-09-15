# MockVerse - Project Overview

## What is MockVerse?

MockVerse is an **AI-powered Mock API Server**. It lets developers register API endpoints with a JSON schema, and then generates **realistic fake data** using Claude AI — without needing to build an actual backend.

**The problem it solves:** Frontend teams often wait for backend APIs to be ready. MockVerse eliminates that wait — you describe what your API should return, and it instantly generates realistic mock responses.

---

## How It Works (The Core Flow)

```
Developer → Register an endpoint with a schema → Call the mock endpoint →
Claude AI reads the schema → Generates realistic JSON → Returns it
```

**Concrete example:**

1. You register an endpoint called `get_products` with this schema:
   ```json
   {
     "productId": { "type": "string" },
     "name": { "type": "string" },
     "price": { "type": "number" },
     "inStock": { "type": "boolean" }
   }
   ```

2. You call `POST /mock/MyProject/get_products` with input `{"productId": "PROD-001"}`

3. Claude AI generates:
   ```json
   {
     "productId": "PROD-001",
     "name": "Wireless Bluetooth Headphones",
     "price": 79.99,
     "inStock": true
   }
   ```

The input value (`PROD-001`) is preserved, and Claude fills in the rest realistically.

---

## Architecture — How Everything Connects

```
┌─────────────────┐     Vite Proxy      ┌──────────────────┐      asyncpg       ┌─────────────────┐
│                 │   localhost:5173     │                  │   localhost:5432   │                 │
│  React Frontend │ ──── /mockserver ──→ │  FastAPI Backend  │ ────────────────→ │  PostgreSQL 16  │
│  (Vite+Tailwind)│                     │  (Uvicorn :8000)  │                   │  (Docker)       │
│                 │                      │                  │                   │                 │
└─────────────────┘                      └────────┬─────────┘                   └─────────────────┘
                                                  │
                                                  │ API call
                                                  ▼
                                         ┌──────────────────┐
                                         │  Anthropic Claude │
                                         │  (claude-sonnet)  │
                                         │  via langchain    │
                                         └──────────────────┘
```

### The 3 Layers

**1. Frontend (React SPA)** — `frontend/` folder
- Runs on `localhost:5173` via Vite
- 11 pages: Login, Signup, Dashboard, Project Detail, Module Detail, AI Designer, Register, Team Management, Schema Generator, OpenAPI Import
- Talks to backend through Vite's proxy — any request to `/mockserver/*` gets forwarded to `localhost:8000`
- Stores JWT token in localStorage, sends it with every API request via Axios interceptor
- CodeMirror 6 for JSON editing with syntax highlighting
- Mobile-responsive layout with hamburger menu

**2. Backend (FastAPI)** — `main.py` + `app/` folder
- Runs on `localhost:8000` via Uvicorn
- Structured logging (Python `logging` module) with request/response middleware
- Handles all business logic: auth, registration, mock generation, CRUD, team management, analytics
- Connects to Claude AI for 3 things (the 3 LLM modes):
  - **Mock generation** — generate fake data from schema
  - **Reverse inference** — given sample JSON, infer the schema
  - **AI Designer** — given English description, design entire API project
- Connects to PostgreSQL via async SQLAlchemy with connection pooling
- Password validation (8+ chars, uppercase, digit)
- LLM client with 60s timeout and 2 automatic retries

**3. Database (PostgreSQL 16)** — Docker container `mockserver_db`
- Stores all persistent data
- 8 tables with proper indexes, constraints, and cascade deletes
- Composite unique indexes on (project_id, module_name) and (module_id, version_number)
- Health check configured in docker-compose

---

## Database — The 8 Tables and How They Relate

```
Users ──1:N──→ Sessions           (each user can have multiple login sessions)
Users ──M:N──→ Projects           (via ProjectUsers table, with role: admin/maintainer/reader)
Projects ──1:N──→ Modules         (each project has multiple API endpoints)
Modules ──1:N──→ SchemaVersions   (every schema edit saves the old version)
Modules ──1:N──→ MockResponseLogs (every mock call is logged)
```

| Table | Purpose | Key Fields |
|-------|---------|------------|
| **Users** | Email + bcrypt password | user_id, mail, password, created_at |
| **Projects** | Groups of related endpoints | project_id, project_name, created_at, updated_at |
| **Modules** | Individual endpoints with JSON schema | module_id, module_name, project_id, schema, created_at |
| **ProjectUsers** | Who has access to which project + role | project_id, user_id, role, created_at |
| **ModuleUsers** | Per-module role mapping | module_id, user_id, role |
| **Sessions** | Active JWT sessions, revocable on logout | jid, user_id, issued_at, expires_at, is_active |
| **SchemaVersions** | Old schemas saved on update, supports rollback | version_id, module_id, version_number, schema, created_by |
| **MockResponseLogs** | Every mock response with input/output/timestamp | log_id, module_id, user_id, request_input, response_output |

---

## Request Flow — What Happens When You Call a Mock Endpoint

```
1. User clicks "Generate Mock" in frontend
2. Frontend sends POST /mockserver/mock/MyProject/get_products with JWT token
3. Backend receives request:
   a. Request logged by middleware
   b. Validates JWT token (is it valid? is session active? is it expired?)
   c. Checks RBAC (does this user have access to this project?)
   d. Fetches the module's schema from PostgreSQL
4. Backend deep-copies schema (prevents mutation) and sends to Claude AI
5. Claude returns realistic JSON matching the schema
6. Backend logs the response to mock_response_logs table
7. Backend returns the mock JSON to frontend
8. Frontend displays it in the Mock Tester tab
```

---

## The 3 LLM Modes (Claude AI)

All handled in `app/services/llm_service.py` with 60s timeout and 2 retries:

| Mode | Endpoint | What it does |
|------|----------|-------------|
| **Mock Generation** | `POST /mock/{project}/{module}` | Takes schema + optional input → generates realistic fake data |
| **Schema Inference** | `POST /generate-schema` | Takes sample JSON → reverse-engineers the schema |
| **AI API Designer** | `POST /generate-api` | Takes English description → designs full project with multiple endpoints + schemas |

---

## Security Layer

- **Password Policy**: Minimum 8 characters, at least 1 uppercase letter, 1 digit (validated both frontend & backend)
- **Passwords**: Hashed with bcrypt (never stored in plain text)
- **Authentication**: JWT tokens created on login, stored in `sessions` table
- **Authorization (RBAC)**: 3 roles per project:
  - **Admin** — full control (CRUD, delete, rollback, manage team)
  - **Maintainer** — edit schemas, generate mocks
  - **Reader** — view-only (list, get, history, generate mocks)
- **Logout**: Deactivates the session in DB, so the JWT becomes invalid
- **CORS**: Configurable origins via `CORS_ORIGINS` env var (specific HTTP methods, not wildcard)
- **DB Credentials**: Read from environment variables (never hardcoded in code)
- **Request Logging**: Structured logging with Python `logging` module
- **LLM Safety**: Deep-copy schema before processing (prevents mutation), no sensitive data in logs

---

## Frontend Pages (11 Pages)

### Login (`/login`)
- Email + password form with client-side validation
- Password visibility toggle
- Calls `POST /mockserver/login`

### Signup (`/signup`)
- Shared `AuthForm` component with Login (no code duplication)
- Password strength indicator (3 bars: length, uppercase, digit)
- Confirm password field
- Calls `POST /mockserver/signup`

### Dashboard (`/`)
- **Analytics stats**: total projects, modules, mock calls, schema versions
- Project cards with role badge and module count
- **Search/filter** projects by name
- **Pagination** (9 projects per page)
- Loading spinner, empty state with CTA

### Project Detail (`/project/:projectName`)
- Module list with copy-to-clipboard for mock URLs
- **Team management** link (admin only)
- Rename project with inline form (admin only)
- Delete project/module with **confirmation modals** (not browser `confirm()`)
- Loading states on all async actions

### Module Detail (`/project/:projectName/module/:moduleName`)
- **6 tabs**:
  1. **Response Schema Tab**: CodeMirror 6 JSON editor for the main 200 response schema
  2. **Error Schemas Tab**: Define response schemas per error code (400, 404, 500). LLM generates realistic error data when those codes are requested
  3. **Request Schema Tab**: Define expected input schema. Invalid mock requests are rejected with helpful error messages
  4. **Mock Tester Tab**: CodeMirror input editor, status code dropdown (200 calls AI with validation; error codes use error schemas or default messages), generate mock, copy response
  3. **History Tab**: Paginated list of past mock responses with copy buttons
  4. **Versions Tab**: Schema version history with rollback (confirmation modal)
- **Copy-to-clipboard** for mock URL

### AI Designer (`/ai-designer`)
- Textarea with character counter (max 2000)
- Loading spinner during generation
- Results with copy buttons for mock URLs and schemas
- "View Project" navigation

### Register (`/register`)
- **6 schema templates**: Custom, User Profile, Product, Order, Payment, API Response
- CodeMirror 6 JSON editor with real-time validation
- **Schema preview** button
- **Success state** with copy-to-clipboard for mock URL and "Register Another" option

### Team Management (`/project/:projectName/team`)
- List all project members with roles and join dates
- **Add member** by email with role selector
- **Inline role change** via dropdown
- **Remove member** with confirmation modal
- **Role permissions legend**

### OpenAPI Import (`/import`)
- Upload or paste an OpenAPI 3.0 / Swagger 2.0 spec
- Auto-registers all endpoints with response schemas, error schemas, and request schemas
- Toggle between paste JSON and file upload modes
- Shows registered endpoints with mock URLs and copy buttons
- Skipped endpoints listed with reasons

### Schema Generator (`/schema-generator`)
- Paste a sample JSON response, AI infers the schema
- **Side-by-side layout**: input JSON on left, inferred schema on right
- Both panels use CodeMirror 6 with syntax highlighting
- Pre-filled sample JSON to try immediately
- Copy-to-clipboard, reset button, loading spinner, JSON validation

---

## File Structure

```
Mock-API-Server/
├── main.py                              # FastAPI app entry point, logging, CORS, request middleware
├── requirements.txt                     # Python dependencies (clean encoding)
├── Dockerfile
├── docker-compose.yml                   # PostgreSQL 16 with healthcheck, env var interpolation
├── .env                                 # Secrets (not committed)
├── .gitignore                           # Python, Node, OS, IDE, logs, secrets
│
├── app/
│   ├── database/
│   │   ├── db.py                        # Async engine with connection pooling, env-based config
│   │   ├── db_init.py                   # Table creation with error handling and logging
│   │   ├── db_model_v2.py              # 8 SQLAlchemy models with indexes and constraints
│   │   └── db_mock_endpoint_service.py # save_mock_endpoint() helper
│   │
│   ├── dependencies/
│   │   ├── authenticate.py              # JWT validation (no print statements, proper logging)
│   │   └── rbac.py                      # require_project_role() dependency factory
│   │
│   ├── models/
│   │   └── schemas.py                   # Pydantic models with password + name validation
│   │
│   ├── routes/
│   │   ├── auth.py                      # POST /signup, /login, /logout
│   │   ├── register.py                  # POST /register (single + bulk JSON upload)
│   │   ├── mock_response.py             # POST /mock/{project}/{module}
│   │   ├── schema_generate.py           # POST /generate-schema
│   │   ├── generate_api.py              # POST /generate-api (AI Designer)
│   │   ├── manage.py                    # CRUD, list, history, versioning, rollback
│   │   ├── team.py                      # Team management + analytics endpoints
│   │   └── openapi.py                   # OpenAPI 3.0 import/export
│   │
│   ├── services/
│   │   └── llm_service.py              # LLMService: 3 modes, timeout, retries, no schema mutation
│   │
│   └── utils/
│       ├── jwt_handler.py               # JWT with timezone-aware datetime
│       └── security.py                  # bcrypt hash/verify
│
├── frontend/
│   ├── vite.config.js                   # Proxy + code splitting (CodeMirror/vendor chunks)
│   ├── package.json
│   └── src/
│       ├── main.jsx                     # React entry point
│       ├── App.jsx                      # Router with 11 routes
│       ├── index.css                    # Tailwind CSS
│       ├── lib/
│       │   ├── api.js                   # Axios with JWT interceptor
│       │   └── cn.js                    # clsx + tailwind-merge
│       ├── context/
│       │   └── AuthContext.jsx          # Auth state management
│       ├── components/
│       │   ├── Layout.jsx               # Navbar with mobile hamburger menu + 6 nav links
│       │   ├── JsonEditor.jsx           # CodeMirror 6 wrapper (syntax highlighting, dark theme)
│       │   ├── ConfirmModal.jsx         # Reusable confirmation dialog
│       │   ├── AuthForm.jsx             # Shared login/signup form with validation
│       │   ├── Pagination.jsx           # Reusable pagination with ellipsis
│       │   └── CopyButton.jsx           # Copy-to-clipboard with feedback
│       └── pages/
│           ├── Login.jsx                # Uses AuthForm component
│           ├── Signup.jsx               # Uses AuthForm with password confirmation
│           ├── Dashboard.jsx            # Analytics stats, search, pagination
│           ├── ProjectDetail.jsx        # Modules, team link, confirm modals
│           ├── ModuleDetail.jsx         # 4 tabs with CodeMirror, pagination, copy
│           ├── AIDesigner.jsx           # AI generation with copy buttons
│           ├── Register.jsx             # Schema templates, CodeMirror, preview
│           ├── TeamManagement.jsx       # Add/remove members, role management
│           ├── SchemaGenerator.jsx     # Paste JSON, AI infers schema (side-by-side CodeMirror)
│           └── OpenAPIImport.jsx       # Upload/paste OpenAPI spec, auto-register endpoints
```

---

## Environment Variables (.env)

| Variable | Purpose |
|----------|---------|
| `ANTHROPIC_API_KEY` | Claude API key for LLM calls |
| `LLM_MODEL_NAME` | Model ID (default: `claude-sonnet-4-20250514`) |
| `SYSTEM_PROMPT` | System prompt for mock data generation mode |
| `REVERSE_SYSTEM_PROMPT` | System prompt for reverse schema inference mode |
| `DATABASE_USER` | PostgreSQL username (default: `postgres`) |
| `DATABASE_PASSWORD` | PostgreSQL password |
| `DATABASE_HOST` | PostgreSQL host (default: `localhost`) |
| `DATABASE_PORT` | PostgreSQL port (default: `5432`) |
| `DATABASE_NAME` | PostgreSQL database (default: `mockserver`) |
| `DATABASE_URL` | Full connection string (optional, overrides individual DB vars) |
| `SECRET_KEY` | JWT signing secret |
| `ALGORITHM` | JWT algorithm (default: `HS256`) |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Token expiry (default: `60`) |
| `CORS_ORIGINS` | Comma-separated allowed origins (default: `http://localhost:5173`) |
| `ENV` | Environment mode (`dev` enables hot reload) |

---

## How to Run

1. Start PostgreSQL: `docker compose up -d`
2. Start backend: `source venv/bin/activate && python main.py`
3. Start frontend: `cd frontend && npm run dev`
4. Open `http://localhost:5173` (frontend) or `http://localhost:8000/docs` (Swagger UI)
