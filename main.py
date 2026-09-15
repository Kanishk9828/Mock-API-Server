import logging
import os

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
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

ALLOWED_ORIGINS = os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["*"],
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


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=os.getenv("ENV", "dev") == "dev")
