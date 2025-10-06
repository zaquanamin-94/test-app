import React, { useEffect, useState } from 'react';
import { CollaboratorInfo } from '@/hooks/useCollaboration';

interface CollaborationMarkersProps {
  collaborators: Record<number, CollaboratorInfo>;
  containerRef: React.RefObject<HTMLElement>;
}

const CollaborationMarkers: React.FC<CollaborationMarkersProps> = ({ 
  collaborators,
  containerRef
}) => {
  const [mounted, setMounted] = useState(false);

  // Wait for component to mount to avoid hydration issues
  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return null;
  }

  return (
    <>
      {Object.values(collaborators).map((collaborator) => {
        if (!collaborator.marker?.position) return null;
        
        const { x, y } = collaborator.marker.position;
        
        // Calculate time since last activity
        const now = Date.now();
        const timeSinceLastActivity = now - (collaborator.lastActivity || 0);
        
        // Fade out cursor after 5 seconds of inactivity
        const opacity = Math.max(0, Math.min(1, 1 - (timeSinceLastActivity - 5000) / 3000));
        
        // Don't render if fully transparent
        if (opacity <= 0) return null;
        
        return (
          <div 
            key={collaborator.id}
            className="absolute pointer-events-none z-50 flex flex-col items-start"
            style={{ 
              left: `${x}px`, 
              top: `${y}px`,
              opacity,
              transition: 'opacity 0.3s ease-out'
            }}
          >
            {/* Cursor triangle */}
            <div 
              className="w-4 h-4 transform rotate-45"
              style={{ 
                backgroundColor: collaborator.color,
                clipPath: 'polygon(0% 0%, 50% 100%, 100% 0%)'
              }}
            />
            
            {/* User name tag */}
            <div 
              className="text-xs px-2 py-1 mt-1 rounded whitespace-nowrap font-medium shadow-sm"
              style={{ 
                backgroundColor: collaborator.color,
                color: '#fff'
              }}
            >
              {collaborator.name}
            </div>
            
            {/* Text selection if any */}
            {collaborator.marker.selection && (
              <div 
                className="absolute rounded-sm"
                style={{
                  left: 0,
                  height: '20px',
                  width: '100px', // Would be calculated based on actual selection
                  backgroundColor: `${collaborator.color}33`,
                  border: `1px solid ${collaborator.color}`
                }}
              />
            )}
          </div>
        );
      })}
    </>
  );
};

export default CollaborationMarkers;