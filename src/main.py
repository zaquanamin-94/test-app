import asyncio
import random
from pathlib import Path
from src.config import Config, storage_path
from fastapi import FastAPI, Request, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from prometheus_fastapi_instrumentator import Instrumentator
from src.utils.logging import logger
from src.utils.security import get_current_user

# routes accessible without authentication
public_route_modules = [
    "src.auth.auth_route", # needs to be public for login
    "src.taxonomy.taxonomy_route", # register public routes
]

# Append the API route modules here. These routes require authentication.
api_route_modules = [
    "src.project.project_route",
    "src.data_v2.data_v2_route",
    "src.package.package_route",
    "src.permission.permission_route",
    "src.role.role_route",
    "src.deltalake.deltalake_route",
    "src.annotationTemplate.annotationTemplate_route",
    "src.taxonomy.taxonomy_route",
    "src.user.user_route",
    "src.ai.ai_route",
]

# Append the WebSocket route modules here.
ws_route_modules = [
]

def create_app() -> FastAPI:
    app = FastAPI(title=Config.APP_NAME, debug=Config.DEBUG)

    # log all config values
    for key, value in Config.__dict__.items():
        logger.info(f"{key}={value}")

    register_public_routes(app)

    register_api_routes(app)

    register_ws_routes(app)

    configure_instrumentation(app)

    configure_middlewares(app)

    configure_storage_path(app)

    configure_static_files(app)

    return app

def register_public_routes(app: FastAPI):
    for module_name in public_route_modules:
        try:
            module = __import__(module_name, fromlist=["public_v1_router"])
            if hasattr(module, "public_v1_router"):
                app.include_router(module.public_v1_router, prefix=Config.API_PREFIX_VERSION)
        except ImportError as e:
            logger.error(f"Failed to import module '{module_name}': {e}")

def register_ws_routes(app: FastAPI):
    # Register WebSocket routes
    for module_name in ws_route_modules:
        try:
            module = __import__(module_name, fromlist=["ws_router"])
            if hasattr(module, "ws_router"):
                app.include_router(module.ws_router, prefix="/ws")
        except ImportError as e:
            logger.error(f"Failed to import module '{module_name}': {e}")

def register_api_routes(app: FastAPI):
    # Register API routes with versioning
    for module_name in api_route_modules:
        try:
            module = __import__(module_name, fromlist=["v1_router"])
            if hasattr(module, "v1_router"):
                app.include_router(
                    module.v1_router,
                    prefix="/api/v1",
                    dependencies=[Depends(get_current_user)],
                )
        except ImportError as e:
            logger.error(f"Failed to import module '{module_name}': {e}")

def configure_instrumentation(app: FastAPI):
    # Enable Prometheus instrumentation for the app
    # and expose the metrics endpoint
    Instrumentator().instrument(app).expose(app, should_gzip=True)


def configure_middlewares(app: FastAPI):
    # Origins whitelisting for CORS
    origins = [
        "http://localhost",
        "https://localhost",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:5001",
        "http://localhost:5001",
        "http://127.0.0.1:5002",
        "http://localhost:5002",
    ]
    app.add_middleware(
        CORSMiddleware,
        allow_origins=origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # Middleware to intercept and log all requests and responses
    @app.middleware("http")
    async def log_requests(request: Request, call_next):
        logger.info(
            "Request - %s - %s - %s", request.client.host, request.method, request.url
        )

        try:
            response = await call_next(request)
            logger.info(
                "Response - %s - %s - %s - %s",
                request.client.host,
                request.method,
                request.url,
                response.status_code,
            )
            return response
        except Exception as e:  # noqa
            logger.exception(
                "Response - %s - %s - %s - %s",
                request.client.host,
                request.method,
                request.url,
                e
            )
            # Return a proper error response instead of None
            from fastapi.responses import JSONResponse
            return JSONResponse(
                status_code=500,
                content={"detail": "Internal server error"}
            )


def configure_storage_path(app: FastAPI):
    """
    Configure the storage path for the application.
    This function creates the storage directory if it does not exist and
        serves the storage directory as a static file path.
    """
    storage_dir = storage_path()
    storage_dir.mkdir(parents=True, exist_ok=True)
    logger.info(f"Storage directory is configured at {storage_dir}")

    # Serve the storage directory as a static file path
    app.mount("/storage", StaticFiles(directory=storage_dir), name="storage")

def configure_static_files(app: FastAPI):
    # check if the static directory exists
    static_dir = Path(__file__).resolve().parent.parent / "static"
    if static_dir.exists():
        app.mount("/static", StaticFiles(directory=static_dir), name="static")
        logger.info(f"Static directory is configured at {static_dir} on [{Config.APP_ENV}] environment")
    else:
        logger.warning(f"Static directory at {static_dir} does not exist on [{Config.APP_ENV}] environment")

app = create_app()

@app.get("/")
async def serve_index():
    return FileResponse("static/index.html")

@app.get("/VERSION.txt")
async def serve_version():
    return FileResponse("VERSION.txt")

# serve the react page for all routes
@app.get("/{full_path:path}")
async def serve_react_router(full_path: str):
    return FileResponse("static/index.html")
