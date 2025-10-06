import logging
import os
from logging.handlers import RotatingFileHandler
import inspect
from src.config import storage_path

# Read log level from .env or default
LOG_LEVEL = os.getenv("LOG_LEVEL", "INFO").upper()
LOG_TO_FILE = os.getenv("LOG_TO_FILE", "true").lower() == "true"
LOG_FILE = os.getenv("LOG_FILE", "app.log")

# Convert string level to logging constant
LOG_LEVEL_NUM = getattr(logging, LOG_LEVEL, logging.INFO)

# Configure root logger
root_logger = logging.getLogger()
root_logger.setLevel(LOG_LEVEL_NUM)

# Prevent duplicate handlers
if not root_logger.handlers:
    formatter = logging.Formatter(
        "%(asctime)s - %(name)s - %(levelname)s - %(message)s"
    )

    # Console handler
    console_handler = logging.StreamHandler()
    console_handler.setLevel(LOG_LEVEL_NUM)
    console_handler.setFormatter(formatter)
    root_logger.addHandler(console_handler)

    # File handler (if enabled)
    if LOG_TO_FILE:
        log_dir = os.path.join(storage_path(), "logs")
        if log_dir:
            os.makedirs(log_dir, exist_ok=True)
        log_path = os.path.join(log_dir, LOG_FILE)
        if not os.path.exists(log_path):
            with open(log_path, "w"):
                pass
        # Rotating file handler
        file_handler = RotatingFileHandler(
            log_path, maxBytes=10 * 1024 * 1024, backupCount=5
        )
        file_handler.setLevel(LOG_LEVEL_NUM)
        file_handler.setFormatter(formatter)
        root_logger.addHandler(file_handler)


class LoggerProxy:
    def __getattr__(self, attr):
        # Get the caller's module name dynamically
        frame = inspect.stack()[1][0]
        caller_module = inspect.getmodule(frame)
        name = caller_module.__name__ if caller_module else "src.utils.logging"
        return getattr(logging.getLogger(name), attr)


# This is what you'll import everywhere
logger = LoggerProxy()
