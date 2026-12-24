import logging
import os

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pathlib import Path
from contextlib import asynccontextmanager

from app.routes import register, mock_response, schema_generate, auth, manage, generate_api, team, openapi
from app.database.db_init import initialize_db

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
)
logger = logging.getLogger("mockverse")


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Starting MockVerse API...")
    await initialize_db()
    logger.info("Database initialized successfully")
    yield
    logger.info("Shutting down MockVerse API...")


app = FastAPI(
    title="MockVerse API",
    description="Generate mock data or infer JSON schema using LLM",
    version="2.0",
    lifespan=lifespan
)

# mocks are called from other sites; logins travel in a header, not in cookies
ALLOWED_ORIGINS = os.getenv("CORS_ORIGINS", "*").split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["*"],
    expose_headers=["X-Mock-Source"],
)


@app.middleware("http")
async def log_requests(request: Request, call_next):
    logger.info("%s %s", request.method, request.url.path)
    response = await call_next(request)
    logger.info("%s %s -> %s", request.method, request.url.path, response.status_code)
    return response


app.include_router(register.router, tags=["Register"])
app.include_router(mock_response.router, tags=["Mock Response"])
app.include_router(schema_generate.router, tags=["Reverse Schema Inference"])
app.include_router(auth.router, tags=["Auth"])
app.include_router(manage.router, tags=["Manage Projects & Modules"])
app.include_router(generate_api.router, tags=["AI API Designer"])
app.include_router(team.router, tags=["Team Management"])
app.include_router(openapi.router, tags=["OpenAPI Import/Export"])

DIST = Path(__file__).parent / "frontend" / "dist"
if DIST.is_dir():  # in the container the API also serves the built website
    app.mount("/assets", StaticFiles(directory=DIST / "assets"), name="assets")

    @app.get("/{path:path}", include_in_schema=False)
    async def website(path: str):
        if path.startswith("mockserver"):
            raise HTTPException(404, "Not found")
        file = (DIST / path).resolve()
        return FileResponse(file if file.is_file() and file.is_relative_to(DIST) else DIST / "index.html")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host=os.getenv("HOST", "127.0.0.1"), port=int(os.getenv("PORT", 8000)), reload=os.getenv("ENV", "dev") == "dev")
