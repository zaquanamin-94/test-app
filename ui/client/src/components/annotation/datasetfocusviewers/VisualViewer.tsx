import React, { useState } from 'react';
import { Box, Grid, Stack, Typography, FormLabel, FormControl, IconButton, Link, Snackbar } from '@mui/joy';
import { Maximize2, Plus, Minus, CheckCircle } from 'lucide-react';
import MDEditor from '@uiw/react-md-editor';
import TurndownService from 'turndown';
import type { Dataset } from '../DatasetViewer';
import type { Template, TemplateField } from '@shared/schema';
import ReactMarkdown from 'react-markdown';
import { fetchPreviewImageBlob } from '../../../api/dataset';
import { useQuery } from '@tanstack/react-query';
import ImagePreviewModal from '../ImagePreviewModal';
import { useImageZoomPan } from '../../../hooks/useImageZoomPan';

const turndownService = new TurndownService();

interface VisualViewerProps {
  question: Dataset;
  template: Template;
  indicator: number;
  getStringFieldValue: (fieldId: string) => string;
  handleFieldChange: (fieldId: string, value: any) => void;
  batchId: string;
  editable?: boolean;
}

const VisualViewer: React.FC<VisualViewerProps> = ({
  question,
  template,
  indicator,
  getStringFieldValue,
  handleFieldChange,
  batchId,
  editable = true
}) => {
  const [snackbarOpen, setSnackbarOpen] = useState(false);
  const [snackbarMessage, setSnackbarMessage] = useState('');

  const handleIdClick = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    navigator.clipboard.writeText(id);
    setSnackbarMessage(`${id} copied!`);
    setSnackbarOpen(true);
  };

  // Fetch image blob using TanStack Query
  const {
    data: imgBlob,
    isLoading: isImgLoading,
    isError: isImgError,
  } = useQuery({
    queryKey: ['preview-image', batchId, question.image],
    queryFn: () => question.image ? fetchPreviewImageBlob(batchId, question.image) : Promise.resolve(null),
    enabled: !!question.image,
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

  const [previewModalOpen, setPreviewModalOpen] = React.useState(false);

  return (
    <>
    <Box>
      <Grid container spacing={4} wrap="nowrap">
        {/* Left column: Image (top) and Output (bottom) */}
        <Grid xs={4} md={6}>
          <Stack spacing={2} sx={{ height: '100%' }}>
            {/* Top: Image */}
            <Box>
              <Box sx={{ mb: 2, display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 1 }}>
              <Typography fontWeight="bold">{`Question#: ${indicator}`}</Typography>
              <Link 
                onClick={(e) => handleIdClick(e, question.id)} 
                sx={{ cursor: 'pointer', fontSize: 14 }}
              >
                ({question.id})
              </Link>
              </Box>
              <FormLabel sx={{ fontWeight: 'bold', mt: 2 }}>Image</FormLabel>
            
              <Box sx={{ position: 'relative', height: '250px', p: 1, borderRadius: 1, bgcolor: 'background.level1', border: '1px solid #eee', minHeight: 40, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'auto' }}>
                {/* Overlayed Zoom controls */}
                <Box sx={{ position: 'absolute', bottom: 8, right: 8, zIndex: 2, display: 'flex', alignItems: 'center',bgcolor: 'background.body', borderRadius: 1, boxShadow: 1, p: 0.5 }}>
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
                    sx={{ ml: 1, mr: 1 }}
                    aria-label="Zoom in"
                  >
                    <Plus size={16} />
                  </IconButton>
                  {imgUrl && (
                    <IconButton
                      size="sm"
                      onClick={() => setPreviewModalOpen(true)}
                      aria-label="View larger"
                      variant="outlined"
                    >
                      <Maximize2 size={16} />
                    </IconButton>
                  )}
                </Box>
                {question.image ? (
                  isImgLoading ? (
                    <Typography>Loading image...</Typography>
                  ) : isImgError ? (
                    <Typography color="danger">Failed to load image</Typography>
                  ) : imgUrl ? (
                    <>
                      <img
                        src={imgUrl}
                        alt={question.image}
                        style={{
                          maxHeight: '100%',
                          maxWidth: '100%',
                          objectFit: 'contain',
                          display: 'block',
                          margin: '0 auto',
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
                    </>
                  ) : (
                    <Typography>No image available</Typography>
                  )
                ) : (
                  <Typography>No file available</Typography>
                )}
              </Box>
            </Box>
            {/* Bottom: Output */}
            <Box>
              <FormLabel sx={{ fontWeight: 'bold' }}>Text</FormLabel>
              <Box sx={{ height: '400px', p: 1, borderRadius: 1, bgcolor: 'background.level1', border: '1px solid #eee', minHeight: 40, overflowX: 'auto', wordBreak: 'break-word', fontFamily: 'inherit', fontSize: '0.95em', '& p': { margin: '0 0 1em 0', lineHeight: 1.5 }, '& strong, & em': { lineHeight: 'inherit', display: 'inline' }, '& code': { fontFamily: 'monospace' } }}>
                {question.text ? (
                  <ReactMarkdown>{question.text}</ReactMarkdown>
                ) : (
                  <Typography>No output available</Typography>
                )}
              </Box>
            </Box>
          </Stack>
        </Grid>
        {/* Right column: Annotation Fields (MDEditor) */}
        <Grid xs={8} md={6}>
          <Stack spacing={2} sx={{ height: '100%' }}>
            <Typography fontWeight="bold">Annotation Fields</Typography>
            {template.fields.filter(field => ['corrected_text'].includes(field.id.toLowerCase())).map((field) => (
              <FormControl key={field.id} sx={{ height: '100%' }}>
                <FormLabel sx={{ fontWeight: 'bold' }}>{field.label}</FormLabel>
                <Box 
                  className="editor-container"
                  sx={{ 
                    height: 680, 
                    cursor: 'text',
                    '&.editor-focused': {
                      outline: '2px solid #2196f3',
                      outlineOffset: '1px',
                      boxShadow: '0 0 0 4px rgba(33, 150, 243, 0.2)',
                      borderRadius: '4px'
                    }
                  }}
                  onClick={(e) => {
                    // Focus the textarea when clicking anywhere in the editor area
                    const editorContainer = e.currentTarget;
                    const textarea = editorContainer.querySelector('textarea');
                    if (textarea) {
                      textarea.focus();
                    }
                  }}
                >
                  <MDEditor
                    value={getStringFieldValue(field.id)}
                    onChange={(val: string | undefined) => handleFieldChange(field.id, val ?? '')}
                    height={680}
                    preview={ editable ? 'edit' : 'preview'}
                    textareaProps={{
                      style: { height: '680px', minHeight: '680px', fontFamily: 'inherit', fontSize: '1rem' },
                      onFocus: (e: React.FocusEvent<HTMLTextAreaElement>) => {
                        // Add focused class to the editor container
                        const editorContainer = e.target.closest('.editor-container');
                        console.log('Focus event - container found:', editorContainer);
                        if (editorContainer) {
                          editorContainer.classList.add('editor-focused');
                          console.log('Added editor-focused class');
                        }
                      },
                      onBlur: (e: React.FocusEvent<HTMLTextAreaElement>) => {
                        // Remove focused class from the editor container
                        const editorContainer = e.target.closest('.editor-container');
                        console.log('Blur event - container found:', editorContainer);
                        if (editorContainer) {
                          editorContainer.classList.remove('editor-focused');
                          console.log('Removed editor-focused class');
                        }
                      },
                      onPaste: (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
                        const html = e.clipboardData.getData('text/html');
                        if (html) {
                          e.preventDefault();
                          const markdown = turndownService.turndown(html);
                          const textarea = e.currentTarget;
                          const start = textarea.selectionStart;
                          const end = textarea.selectionEnd;
                          const oldValue = getStringFieldValue(field.id);
                          const newValue = oldValue.slice(0, start) + markdown + oldValue.slice(end);
                          handleFieldChange(field.id, newValue);
                          setTimeout(() => {
                            textarea.selectionStart = textarea.selectionEnd = start + markdown.length;
                          }, 0);
                        }
                      },
                    }}
                  />
                </Box>
              </FormControl>
            ))}
          </Stack>
        </Grid>
      </Grid>
      <ImagePreviewModal
        open={previewModalOpen}
        onClose={() => setPreviewModalOpen(false)}
        batchId={batchId}
        file={question.image || ''}
        title={question.image}
      />
    </Box>
    <Snackbar
      open={snackbarOpen}
      autoHideDuration={3000}
      onClose={() => setSnackbarOpen(false)}
      anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
      color="success"
      variant="soft"
    >
      <Box sx={{ mr: 1, display: 'flex', alignItems: 'center' }}>
        <CheckCircle />
      </Box>
      {snackbarMessage}
    </Snackbar>
    </>
  );
};

export default VisualViewer; 