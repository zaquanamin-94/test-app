from fastapi import WebSocket
from src.utils.logging import logger
import asyncio
import json

class WebSocketConnectionManager:
    def __init__(self):
        self.active_connections: Dict[str, WebSocket] = {}

    async def connect(self, websocket: WebSocket, client_id: str):
        try:
            await websocket.accept()
            websocket.client_id = client_id  # Attach client_id to the WebSocket object
            self.active_connections[client_id] = websocket
        except Exception as e:
            logger.error(f"Error during WebSocket connection for client_id {client_id}: {e}")

    def disconnect(self, client_id: str):
        try:
            self.active_connections.pop(client_id, None)
        except KeyError:
            logger.error(f"Error: client_id {client_id} not found during disconnection")

    async def send_message(self, websocket: WebSocket, message: str):
        try:
            # Retrieve client_id from the WebSocket object
            client_id = getattr(websocket, "client_id", None)
            if client_id and client_id in self.active_connections:
                await websocket.send_text(message)
        except Exception as e:
            logger.error(f"Error sending message to client_id {client_id}: {e}")

    def broadcast(self, event: str, data: dict):
        """
        Broadcast a message to all connected clients.
        Args:
            event (str): The event type.
            data (dict): The data to send.
        """
        message = {
            "event": event,
            "data": data,
        }
        # Iterate over all active WebSocket connections and send the message
        for client_id, websocket in self.active_connections.items():
            try:
                asyncio.run(self.send_message(websocket, json.dumps(message)))
                logger.info(f"Broadcast to client_id {client_id}: {message}")
            except Exception as e:
                logger.error(f"Error broadcasting to client_id {client_id}: {e}")

# Singleton instance
ws_manager = WebSocketConnectionManager()