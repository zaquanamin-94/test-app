import uvicorn
from src.config import Config

if __name__ == "__main__":
    uvicorn.run(
        "src.main:create_app",  # Points to the "app" instance created above
        host="0.0.0.0",  # Listen on all available IPs
        port=Config.APP_PORT,  # Port to run the app on
        reload=Config.APP_ENV == "development",  # Enable auto-reloading (for development)
    )
