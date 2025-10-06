import React from 'react';
import { Modal, ModalDialog, DialogTitle, DialogContent, DialogActions, Button, Box, CircularProgress, Alert, IconButton, Typography } from '@mui/joy';
import { useQuery } from '@tanstack/react-query';
import { fetchPreviewImageBlob } from '../../api/dataset';
import { useImageZoomPan } from '../../hooks/useImageZoomPan';
import { Maximize2, Plus, Minus } from 'lucide-react';

interface ImagePreviewModalProps {
  open: boolean;
  onClose: () => void;
  batchId: string;
  file: string;
  title?: string;
}

const ImagePreviewModal: React.FC<ImagePreviewModalProps> = ({ open, onClose, batchId, file, title }) => {
  const {
    data: imgBlob,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ['preview-image', batchId, file],
    queryFn: () => file ? fetchPreviewImageBlob(batchId, file) : Promise.resolve(null),
    enabled: open && !!file,
    staleTime: 5 * 60 * 1000,
  });

  const imgUrl = React.useMemo(() => {
    if (!imgBlob) return null;
    return URL.createObjectURL(imgBlob);
  }, [imgBlob]);

  React.useEffect(() => {
    return () => {
      if (imgUrl) URL.revokeObjectURL(imgUrl);
    };
  }, [imgUrl]);

  const {
    zoom, setZoom, minZoom, maxZoom, zoomStep,
    translate, isDragging,
    handleMouseDown, handleMouseMove, handleMouseUp,
    handleTouchStart, handleTouchMove, handleTouchEnd,
    zoomIn, zoomOut
  } = useImageZoomPan();

  return (
    <Modal open={open} onClose={onClose}>
      <ModalDialog minWidth="60%" maxWidth={600}>
        <DialogTitle>{title || 'Image Preview'}</DialogTitle>
        <DialogContent>
          {isError ? (
            <Alert color="danger" variant="soft">{(error as Error)?.message || 'Failed to load image preview.'}</Alert>
          ) : isLoading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 300 }}>
              <CircularProgress />
            </Box>
          ) : imgUrl ? (
            <Box sx={{ position: 'relative', display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 300 }}>
              <img
                src={imgUrl}
                alt="Preview"
                style={{
                  maxWidth: '100%',
                  maxHeight: 600,
                  borderRadius: 8,
                  boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
                  cursor: zoom > 1 ? (isDragging ? 'grabbing' : 'grab') : 'default',
                  userSelect: 'none',
                  transform: `scale(${zoom}) translate(${translate.x / zoom}px, ${translate.y / zoom}px)`,
                  transition: isDragging ? 'none' : 'transform 0.2s',
                }}
                draggable={false}
                onMouseDown={handleMouseDown}
                onMouseMove={handleMouseMove}
                onMouseUp={handleMouseUp}
                onMouseLeave={handleMouseUp}
                onTouchStart={handleTouchStart}
                onTouchMove={handleTouchMove}
                onTouchEnd={handleTouchEnd}
              />
              {/* Overlayed Zoom controls */}
              <Box sx={{ position: 'absolute', bottom: 8, right: 8, zIndex: 2, display: 'flex', alignItems: 'center', bgcolor: 'background.body', borderRadius: 1, boxShadow: 1, p: 0.5 }}>
                <IconButton
                  size="sm"
                  onClick={zoomOut}
                  disabled={zoom <= minZoom}
                  variant="outlined"
                  sx={{ mr: 1 }}
                  aria-label="Zoom out"
                >
                  <Minus size={16} />
                </IconButton>
                <Typography level="body-sm" sx={{ minWidth: 40, textAlign: 'center' }}>{`${Math.round(zoom * 100)}%`}</Typography>
                <IconButton
                  size="sm"
                  onClick={zoomIn}
                  disabled={zoom >= maxZoom}
                  variant="outlined"
                  sx={{ ml: 1 }}
                  aria-label="Zoom in"
                >
                  <Plus size={16} />
                </IconButton>
              </Box>
            </Box>
          ) : (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 300 }}>
              <CircularProgress />
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} variant="outlined">Close</Button>
        </DialogActions>
      </ModalDialog>
    </Modal>
  );
};

export default ImagePreviewModal; 