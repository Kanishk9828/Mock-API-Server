# MockVerse API - Testing Flow

## Prerequisites
- Backend running: `http://localhost:8000`
- Frontend running: `http://localhost:5173`
- PostgreSQL running (Docker container: `mockserver_db`)

---

## Part 1: Frontend Testing (http://localhost:5173)

### 1. Authentication

#### Signup
- Open http://localhost:5173 — should redirect to `/login`
- Click **"Sign up"** link at the bottom
- Enter email: `test@example.com`, password: `test1234`
- Click **Sign Up** — should redirect to Dashboard with a "Account created!" toast

#### Logout
- Click the **logout icon** (top-right corner next to your email)
- Should redirect to `/login`

#### Login
- Enter same credentials: `test@example.com` / `test1234`
- Click **Sign In** — should reach Dashboard with "Welcome back!" toast

---

### 2. Register Endpoint

- Click **"Register"** in the navbar (or the Register button on Dashboard)
- Fill in:
  - Project Name: `EcommerceAPI`
  - Module Name: `get_products`
- Paste this schema in the textarea:
```json
{
  "productId": { "type": "string" },
  "name": { "type": "string" },
  "price": { "type": "number" },
  "category": { "type": "string", "enum": ["electronics", "clothing", "food"] },
  "inStock": { "type": "boolean" }
}
```
- Click **Register Endpoint**
- Should navigate to the module detail page for `get_products`

---

### 3. Module Detail — Schema Tab

- Verify the schema JSON is displayed in the textarea
- Edit the schema — add a new field, e.g. `"rating": { "type": "number" }`
- Click **Save Schema**
- Should show "Schema updated" toast

---

### 4. Module Detail — Mock Tester Tab

- Click the **"Mock Tester"** tab
- Enter this input:
```json
{"productId": "PROD-001"}
```
- Click **Generate Mock**
- Should display a realistic JSON response from Claude with all schema fields
- Verify `productId` is preserved as `PROD-001`

---

### 5. Module Detail — History Tab

- Click the **"History"** tab
- Should show the mock response you just generated
- Click **"View response"** to expand and verify the logged response data

---

### 6. Module Detail — Versions Tab

- Click the **"Versions"** tab
- Should show **Version 1** (the original schema before your edit in step 3)
- Click **"View schema"** to verify it's the old schema without the `rating` field
- Click **Rollback** on Version 1 — confirm the dialog
- Should show "Rolled back to version 1" toast and switch to Schema tab
- Verify the schema no longer has the `rating` field

---

### 7. AI API Designer

- Click **"AI Designer"** in the navbar
- Enter description:
```
A food delivery API with restaurants, menu items, orders, delivery tracking, and ratings
```
- Set project name: `FoodDeliveryAPI`
- Click **Generate API** — wait ~10-15 seconds for Claude to respond
- Should show 3-8 generated endpoints with schemas and sample inputs
- Expand any endpoint to view its response schema and sample input
- Click **"View Project"** button — should navigate to project detail page with all modules listed

---

### 8. Project Detail

- Verify all AI-generated modules are listed with their names and creation dates
- Click any module — verify it has a schema in the Schema tab
- Go to Mock Tester tab and test mock generation for an AI-generated module
- Go back to the project detail page
- Click **Rename** — enter a new name (e.g. `FoodAPI`) — click Save
- Verify the URL updates to `/project/FoodAPI`
- Delete a single module using the trash icon — confirm — module should disappear
- Click **Delete** (red button) to delete the entire project — confirm
- Should redirect to Dashboard

---

### 9. Dashboard

- Verify all remaining projects are shown with:
  - Project name
  - Role badge (admin)
  - Module count
- Click into any project — verify navigation works
- Try the **"AI Designer"** button on the Dashboard — should go to AI Designer page

---

### 10. Edge Cases

- Try registering a module with the same name in the same project — should show error toast
- Try saving invalid JSON in schema editor — should show "Invalid JSON" toast
- Try generating a mock with invalid JSON input — should show error toast
- Logout and try accessing `/` directly — should redirect to `/login`

---

## Part 2: Backend Testing via Swagger (http://localhost:8000/docs)

Open **http://localhost:8000/docs** — this is the auto-generated Swagger UI from FastAPI.

### 1. Authentication

| Step | Endpoint | Request Body | Expected Response |
|------|----------|-------------|-------------------|
| Signup | `POST /mockserver/signup` | `{"mail":"swagger@test.com","password":"test1234"}` | 200 — returns `access_token`, `user_id`, `mail` |
| Login | `POST /mockserver/login` | `{"mail":"swagger@test.com","password":"test1234"}` | 200 — returns `access_token` |

**Important:** Copy the `access_token` from the response. Click the **"Authorize"** button (lock icon, top-right of Swagger UI), paste the token in the `Value` field, click **Authorize**.

All subsequent requests will include the token automatically.

---

### 2. Register Endpoints

| Step | Endpoint | Request Body | Expected |
|------|----------|-------------|----------|
| Register module 1 | `POST /mockserver/register` | `{"project_name":"SwaggerTest","module_name":"get_orders","response_schema":{"orderId":{"type":"string"},"amount":{"type":"number"},"status":{"type":"string","enum":["pending","completed","cancelled"]}}}` | 200 — endpoint registered |
| Register module 2 | `POST /mockserver/register` | `{"project_name":"SwaggerTest","module_name":"get_payment","response_schema":{"paymentId":{"type":"string"},"method":{"type":"string","enum":["card","upi","cash"]},"amount":{"type":"number"}}}` | 200 — endpoint registered |

---

### 3. List & Get

| Step | Endpoint | Expected |
|------|----------|----------|
| List projects | `GET /mockserver/projects` | Shows `SwaggerTest` with `role: "admin"` and 2 modules |
| Project detail | `GET /mockserver/project/SwaggerTest` | Shows both modules with `response_schema` and `role: "admin"` |
| Module detail | `GET /mockserver/project/SwaggerTest/module/get_orders` | Shows full `response_schema` for get_orders |

---

### 4. Mock Generation

| Step | Endpoint | Request Body | Expected |
|------|----------|-------------|----------|
| Generate mock (200) | `POST /mockserver/mock/SwaggerTest/get_orders` | `{"input":{"orderId":"ORD-9999"}}` | Realistic JSON — `orderId` preserved as `ORD-9999` |
| Generate mock (no input) | `POST /mockserver/mock/SwaggerTest/get_orders` | `{}` | Realistic JSON with random values |
| Error status code | `POST /mockserver/mock/SwaggerTest/get_orders` | `{"status_code":404}` | 404 — `"Not Found"` |
| Error status code | `POST /mockserver/mock/SwaggerTest/get_orders` | `{"status_code":500}` | 500 — `"Internal Server Error"` |

---

### 5. Schema Update & Versioning

| Step | Endpoint | Request Body | Expected |
|------|----------|-------------|----------|
| Update schema | `PUT /mockserver/project/SwaggerTest/module/get_orders` | `{"response_schema":{"orderId":{"type":"string"},"amount":{"type":"number"},"status":{"type":"string","enum":["pending","completed","cancelled"]},"deliveryDate":{"type":"string"}}}` | 200 — "previous saved as v1" |
| Get versions | `GET /mockserver/project/SwaggerTest/module/get_orders/versions` | — | Shows version 1 with old schema (without `deliveryDate`) |
| Rollback | `POST /mockserver/project/SwaggerTest/module/get_orders/rollback/1` | — | 200 — schema reverted to version 1 |
| Verify rollback | `GET /mockserver/project/SwaggerTest/module/get_orders` | — | `response_schema` should not have `deliveryDate` |

---

### 6. Response History

| Step | Endpoint | Expected |
|------|----------|----------|
| Get history | `GET /mockserver/project/SwaggerTest/module/get_orders/history?limit=10` | Shows mock responses generated in step 4 with `request_input`, `response_output`, `status_code`, `created_at` |

---

### 7. AI API Designer

| Step | Endpoint | Request Body | Expected |
|------|----------|-------------|----------|
| Generate API | `POST /mockserver/generate-api` | `{"description":"A banking API with accounts, transactions, beneficiaries, and statements","project_name":"BankingAPI"}` | 200 — multiple endpoints auto-registered with schemas |

Verify by listing: `GET /mockserver/projects` — should now include `BankingAPI` project.

---

### 8. Schema Inference (Reverse)

| Step | Endpoint | Request Body | Expected |
|------|----------|-------------|----------|
| Infer schema | `POST /mockserver/generate-schema` | `{"response":{"userId":"abc-123","name":"John Doe","balance":500.50,"active":true,"tags":["premium","verified"]}}` | Returns inferred JSON schema with types for each field |

---

### 9. Project Management (Destructive)

Run these in order:

| Step | Endpoint | Request Body | Expected |
|------|----------|-------------|----------|
| Delete module | `DELETE /mockserver/project/SwaggerTest/module/get_payment` | — | 200 — module deleted |
| Verify deletion | `GET /mockserver/project/SwaggerTest` | — | Only `get_orders` remains |
| Rename project | `PUT /mockserver/project/SwaggerTest` | `{"project_name":"SwaggerRenamed"}` | 200 — project renamed |
| Verify rename | `GET /mockserver/project/SwaggerRenamed` | — | Project accessible with new name |
| Delete project | `DELETE /mockserver/project/SwaggerRenamed` | — | 200 — project + all modules + logs + versions deleted |
| Verify deletion | `GET /mockserver/projects` | — | `SwaggerRenamed` no longer listed |

---

### 10. Logout

| Step | Endpoint | Expected |
|------|----------|----------|
| Logout | `POST /mockserver/logout` | 200 — `"Logout successful"` |
| Verify session invalid | `GET /mockserver/projects` | 401 — `"Invalid authentication credentials"` |

---

### 11. Negative / Edge Case Tests

| Test | How to Test | Expected |
|------|------------|----------|
| No token | Remove authorization, call any protected endpoint | 401 Unauthorized |
| Expired/invalid token | Use a garbage token in Authorize | 401 Unauthorized |
| Non-existent project | `GET /mockserver/project/DoesNotExist` | 404 Not Found |
| Non-existent module | `GET /mockserver/project/BankingAPI/module/fake` | 404 Not Found |
| Duplicate module | Register same project+module name twice | 409 Conflict |
| Delete as non-admin | (Requires second user with reader role) | 403 Forbidden |
| Invalid JSON schema in register | `{"project_name":"X","module_name":"Y","response_schema":"not json"}` | 422 Validation Error |
| Rollback non-existent version | `POST .../rollback/999` | 404 Not Found |
