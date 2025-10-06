import { useState, useRef, useEffect } from 'react';

interface UseImageZoomPanOptions {
  minZoom?: number;
  maxZoom?: number;
  zoomStep?: number;
}

export function useImageZoomPan({ minZoom = 0.2, maxZoom = 3, zoomStep = 0.2 }: UseImageZoomPanOptions = {}) {
  const [zoom, setZoom] = useState(1);
  const [translate, setTranslate] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStart = useRef({ x: 0, y: 0 });
  const lastTranslate = useRef({ x: 0, y: 0 });

  useEffect(() => {
    if (zoom <= 1) setTranslate({ x: 0, y: 0 });
  }, [zoom]);

  // Mouse handlers
  const handleMouseDown = (e: React.MouseEvent<HTMLImageElement, MouseEvent>) => {
    if (zoom <= 1) return;
    setIsDragging(true);
    dragStart.current = { x: e.clientX, y: e.clientY };
    lastTranslate.current = { ...translate };
    e.preventDefault();
  };
  const handleMouseMove = (e: React.MouseEvent<HTMLImageElement, MouseEvent>) => {
    if (!isDragging || zoom <= 1) return;
    const dx = e.clientX - dragStart.current.x;
    const dy = e.clientY - dragStart.current.y;
    setTranslate({ x: lastTranslate.current.x + dx, y: lastTranslate.current.y + dy });
  };
  const handleMouseUp = () => setIsDragging(false);

  // Touch handlers
  const handleTouchStart = (e: React.TouchEvent<HTMLImageElement>) => {
    if (zoom <= 1) return;
    setIsDragging(true);
    const touch = e.touches[0];
    dragStart.current = { x: touch.clientX, y: touch.clientY };
    lastTranslate.current = { ...translate };
  };
  const handleTouchMove = (e: React.TouchEvent<HTMLImageElement>) => {
    if (!isDragging || zoom <= 1) return;
    const touch = e.touches[0];
    const dx = touch.clientX - dragStart.current.x;
    const dy = touch.clientY - dragStart.current.y;
    setTranslate({ x: lastTranslate.current.x + dx, y: lastTranslate.current.y + dy });
  };
  const handleTouchEnd = () => setIsDragging(false);

  // Zoom controls
  const zoomIn = () => setZoom(z => Math.min(maxZoom, +(z + zoomStep).toFixed(2)));
  const zoomOut = () => setZoom(z => Math.max(minZoom, +(z - zoomStep).toFixed(2)));

  return {
    zoom, setZoom, minZoom, maxZoom, zoomStep,
    translate, setTranslate,
    isDragging, setIsDragging,
    handleMouseDown, handleMouseMove, handleMouseUp,
    handleTouchStart, handleTouchMove, handleTouchEnd,
    zoomIn, zoomOut,
  };
} 