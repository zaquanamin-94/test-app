import os
from dotenv import load_dotenv
from pathlib import Path

load_dotenv()


class Config:
    APP_PORT = int(os.getenv("APP_PORT", "8080"))
    APP_NAME = os.getenv("APP_NAME", "DOT App")
    APP_URL = os.getenv("APP_URL", "http://localhost:8080")
    API_PREFIX_VERSION = os.getenv("API_VERSION", "/api/v1")
    API_URL = os.getenv("API_URL", "http://localhost:8080/api/v1")
    APP_ENV = os.getenv("APP_ENV", "development")
    LOG_TO_FILE = os.getenv("LOG_TO_FILE", "true")
    DEBUG = os.getenv("DEBUG", "False")
    # MinIO Configuration
    FILE_STORAGE_TYPE = os.getenv("FILE_STORAGE_TYPE", "minio")  # 'local' or 'minio'
    MINIO_ENDPOINT = os.getenv("MINIO_ENDPOINT", "minio:9000")
    MINIO_ENDPOINT_URL = os.getenv("MINIO_ENDPOINT_URL", "http://minio:9000")
    MINIO_ACCESS_KEY = os.getenv("MINIO_ROOT_USER", "minioadmin")
    MINIO_SECRET_KEY = os.getenv("MINIO_ROOT_PASSWORD", "minioadmin")
    MINIO_SECURE = os.getenv("MINIO_SECURE", "False").lower() == "true"
    DELTA_TABLE_BUCKET = os.getenv("DELTA_TABLE_BUCKET", "deltalake")
    DELTA_TABLE_BASE_PATH = os.getenv("DELTA_TABLE_BASE_PATH", "data")

    # Annotation Status Configuration
    DATASET_STATUSES = [
        "in_progress",
        "annotation_complete", 
        "ready_for_qa",
        "qa_approve",
        "rework",
        "not_started",
        "unassigned"
    ]
    
def storage_path() -> Path:
    """
    Returns the path to the storage directory.
    """
    base_dir = Path(__file__).resolve().parent.parent # Two levels up from current file
    return base_dir / "storage"
