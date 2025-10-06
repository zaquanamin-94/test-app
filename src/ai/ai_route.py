from fastapi import APIRouter, HTTPException, Depends
from fastapi.responses import StreamingResponse
from src.ai.ai_service import AiRequest, AiService
from src.utils.security import get_current_user
from sqlmodel import Session
from src.utils.db import get_session
from src.user.user_model import User

v1_router = APIRouter(prefix="/ai", tags=["AI"])

# Instantiate the AI service.
ai_service = AiService()

@v1_router.post("/")
async def ai_endpoint(request: AiRequest, session: Session = Depends(get_session), current_user: User = Depends(get_current_user)):
    """
    POST /ai
    Expects a payload like:
    {
      "messages": [{"role": "user", "content": "hi"}]
    }
    Streams the AI response back as Server-Sent Events (SSE).
    """
    try:
        async def event_generator():
            # Use the service's async generator to stream response chunks.
            async for chunk in ai_service.stream_response(request):
                yield chunk
        return StreamingResponse(event_generator(), media_type="text/event-stream")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
