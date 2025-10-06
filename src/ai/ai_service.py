from typing import List
from pydantic import BaseModel, HttpUrl
from openai import OpenAI

# Models for the chat payload
class ChatMessage(BaseModel):
    role: str
    content: str

class ChatProvider(BaseModel):
    id: str
    name: str
    url: HttpUrl

class AiRequest(BaseModel):
    messages: List[ChatMessage]

# Service that calls the AI endpoint and streams the response.
class AiService:
    async def stream_response(self, request: AiRequest):
        messages = [msg.dict() for msg in request.messages]

        client = OpenAI()
        stream = client.responses.create(
            model="gpt-4o-mini",
            input=messages,
            stream=True,
        )

        for event in stream:
            if event.type == 'response.output_text.delta':
                yield f"data: {event.delta}\n\n"
        yield "data: [DONE]\n\n"