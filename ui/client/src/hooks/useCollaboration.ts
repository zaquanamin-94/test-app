import { useState, useEffect, useCallback, useRef } from 'react';

export interface CollaborationMarker {
  position: {
    x: number;
    y: number;
  };
  selection?: {
    start: number;
    end: number;
  };
  timestamp: number;
  color?: string;
}

export interface CollaboratorInfo {
  id: number;
  name: string;
  role: string;
  color: string;
  marker?: CollaborationMarker;
  lastActivity: number;
}

export interface CollaborationMessage {
  type: string;
  user_id?: number;
  user?: {
    id: number;
    name: string;
    role: string;
    color: string;
  };
  data?: any;
  markers?: Record<string, CollaborationMarker>;
}

interface UseCollaborationProps {
  annotationId: number;
  userId: number;
  onAnnotationUpdate?: (data: any) => void;
}

const COLORS = [
  '#2563EB', // blue
  '#10B981', // green
  '#F59E0B', // amber
  '#8B5CF6', // purple
  '#EC4899', // pink
  '#EF4444', // red
];

export const useCollaboration = ({ annotationId, userId, onAnnotationUpdate }: UseCollaborationProps) => {
  const [collaborators, setCollaborators] = useState<Record<number, CollaboratorInfo>>({});
  const [connected, setConnected] = useState(false);
  const socket = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<number | null>(null);

  // Connect to WebSocket server
  const connect = useCallback(() => {
    if (socket.current?.readyState === WebSocket.OPEN) return;

    try {
      // Use correct protocol based on page protocol
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws`;
      
      const ws = new WebSocket(wsUrl);
      
      ws.onopen = () => {
        console.log('WebSocket connection established');
        setConnected(true);
        
        // Send join message
        ws.send(JSON.stringify({
          type: 'join',
          annotation_id: annotationId,
          user_id: userId,
          user: {
            id: userId,
            name: 'Current User', // In a real app, would come from auth context
            role: 'annotator',
            color: COLORS[userId % COLORS.length]
          }
        }));
      };
      
      ws.onmessage = (event) => {
        try {
          const message: CollaborationMessage = JSON.parse(event.data);
          
          switch (message.type) {
            case 'join':
              if (message.user && message.user.id !== userId) {
                setCollaborators(prev => ({
                  ...prev,
                  [message.user!.id]: {
                    ...message.user!,
                    lastActivity: Date.now()
                  }
                }));
              }
              break;
              
            case 'leave':
              if (message.user_id && message.user_id !== userId) {
                setCollaborators(prev => {
                  const newCollaborators = { ...prev };
                  delete newCollaborators[message.user_id!];
                  return newCollaborators;
                });
              }
              break;
              
            case 'marker_update':
              if (message.user_id && message.user_id !== userId && message.markers) {
                setCollaborators(prev => {
                  const collaborator = prev[message.user_id!];
                  if (!collaborator) return prev;
                  
                  return {
                    ...prev,
                    [message.user_id!]: {
                      ...collaborator,
                      marker: message.markers![message.user_id!.toString()],
                      lastActivity: Date.now()
                    }
                  };
                });
              }
              break;
              
            case 'annotation_update':
              if (message.user_id && message.user_id !== userId && message.data) {
                onAnnotationUpdate?.(message.data);
              }
              break;
              
            case 'collaborators':
              if (message.data) {
                const newCollaborators: Record<number, CollaboratorInfo> = {};
                
                // Filter out the current user
                Object.entries(message.data).forEach(([id, info]: [string, any]) => {
                  if (parseInt(id) !== userId) {
                    newCollaborators[parseInt(id)] = {
                      ...info,
                      lastActivity: Date.now()
                    };
                  }
                });
                
                setCollaborators(newCollaborators);
              }
              break;
              
            default:
              console.log('Unknown message type:', message.type);
          }
        } catch (error) {
          console.error('Error parsing WebSocket message:', error);
        }
      };
      
      ws.onclose = () => {
        console.log('WebSocket closed');
        setConnected(false);
        
        // Try to reconnect after a delay
        if (reconnectTimeoutRef.current) {
          window.clearTimeout(reconnectTimeoutRef.current);
        }
        
        reconnectTimeoutRef.current = window.setTimeout(() => {
          connect();
        }, 3000);
      };
      
      ws.onerror = (error) => {
        console.error('WebSocket error:', error);
        ws.close();
      };
      
      socket.current = ws;
    } catch (error) {
      console.error('Failed to connect to WebSocket server:', error);
      setConnected(false);
    }
  }, [annotationId, userId, onAnnotationUpdate]);
  
  // Initialize connection
  useEffect(() => {
    connect();
    
    return () => {
      // Clean up on unmount
      if (socket.current) {
        if (socket.current.readyState === WebSocket.OPEN) {
          socket.current.send(JSON.stringify({
            type: 'leave',
            annotation_id: annotationId,
            user_id: userId
          }));
        }
        
        socket.current.close();
      }
      
      if (reconnectTimeoutRef.current) {
        window.clearTimeout(reconnectTimeoutRef.current);
      }
    };
  }, [connect, annotationId, userId]);
  
  // Send marker updates
  const updateMarker = useCallback((marker: Partial<CollaborationMarker>) => {
    if (!socket.current || socket.current.readyState !== WebSocket.OPEN) return;
    
    socket.current.send(JSON.stringify({
      type: 'marker_update',
      annotation_id: annotationId,
      user_id: userId,
      markers: {
        [userId]: {
          ...marker,
          color: COLORS[userId % COLORS.length]
        }
      }
    }));
  }, [annotationId, userId]);
  
  // Send annotation updates
  const sendAnnotationUpdate = useCallback((data: any) => {
    if (!socket.current || socket.current.readyState !== WebSocket.OPEN) return;
    
    socket.current.send(JSON.stringify({
      type: 'annotation_update',
      annotation_id: annotationId,
      user_id: userId,
      data
    }));
  }, [annotationId, userId]);
  
  return {
    collaborators,
    connected,
    updateMarker,
    sendAnnotationUpdate
  };
};