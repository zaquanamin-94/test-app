import React, { useState } from 'react';
import { Box, Grid, Stack, Typography, FormLabel, FormControl, Link, Snackbar, Option, Select } from '@mui/joy';
import { CheckCircle } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import MDEditor from '@uiw/react-md-editor';
import TurndownService from 'turndown';
import type { Dataset } from '../DatasetViewer';
import type { Template, TemplateField } from '@shared/schema';

const turndownService = new TurndownService();

interface TextViewerProps {
  question: Dataset;
  template: Template;
  indicator: number;
  getStringFieldValue: (fieldId: string) => string;
  handleFieldChange: (fieldId: string, value: any) => void;
  editable?: boolean;
}

const TextViewer: React.FC<TextViewerProps> = ({
  question,
  template,
  indicator,
  getStringFieldValue,
  handleFieldChange,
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

  return (
    <>
    <Grid container spacing={4}>
      {/* 1st column: Question and Answer */}
      <Grid xs={12} md={6} minWidth={0}>
        <Stack spacing={2}>
          <Box sx={{ mb: 2, display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 1 }}>
          <Typography fontWeight="bold">{`Question#: ${indicator}`}</Typography>
          <Link 
            onClick={(e) => handleIdClick(e, question.id)} 
            sx={{ cursor: 'pointer', fontSize: 14 }}
          >
            ({question.id})
          </Link>
          </Box>
          <FormLabel sx={{ fontWeight: 'bold' }}>Original Question</FormLabel>
          <Box
            sx={{
              p: 1,
              borderRadius: 1,
              bgcolor: 'background.level1',
              border: '1px solid #eee',
              minHeight: 40,
              overflowX: 'auto',
              fontFamily: 'inherit',
              fontSize: '0.95em',
              '& p': { margin: '0 0 1em 0', lineHeight: 1.5 },
              '& strong, & em': { lineHeight: 'inherit', display: 'inline' },
              '& code': { fontFamily: 'monospace' }
            }}
          >
            <ReactMarkdown>{question.question || ''}</ReactMarkdown>
          </Box>
          <FormLabel sx={{ fontWeight: 'bold' }}>Original Answer</FormLabel>
          <Box
            sx={{
              p: 1,
              borderRadius: 1,
              bgcolor: 'background.level1',
              border: '1px solid #eee',
              minHeight: 40,
              overflowX: 'auto',
              fontFamily: 'inherit',
              fontSize: '0.95em',
              '& p': { margin: '0 0 1em 0', lineHeight: 1.5 },
              '& strong, & em': { lineHeight: 'inherit', display: 'inline' },
              '& code': { fontFamily: 'monospace' }
            }}
          >
            <ReactMarkdown>{question.answer}</ReactMarkdown>
          </Box>
          <FormLabel sx={{ fontWeight: 'bold' }}>Task</FormLabel>
          <Typography>{question.task}</Typography>
          <FormLabel sx={{ fontWeight: 'bold' }}>Reason</FormLabel>
          <Typography>{question.reason}</Typography>
        </Stack>
      </Grid>
      {/* 2nd column: Annotation Fields dynamically from template, only corrected_question and corrected_answer by label */}
      <Grid xs={12} md={6} minWidth={0}>
        <Stack spacing={2}>
          <Typography fontWeight="bold">Annotation Fields</Typography>
          {template.fields.filter(field => ['corrected_question', 'corrected_answer'].includes(field.id.toLowerCase())).map((field) => (
            <FormControl key={field.id}>
              <FormLabel sx={{ fontWeight: 'bold' }}>{field.label}</FormLabel>
              <Box 
                className="editor-container"
                sx={{ 
                  minHeight: 200,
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
                  height={250}
                  preview={editable ? 'edit' : 'preview'}
                  textareaProps={{
                    style: { height: '250px', minHeight: '250px', fontFamily: 'inherit', fontSize: '1rem' },
                    onFocus: (e: React.FocusEvent<HTMLTextAreaElement>) => {
                      // Add focused class to the editor container
                      const editorContainer = e.target.closest('.editor-container');
                      if (editorContainer) {
                        editorContainer.classList.add('editor-focused');
                      }
                    },
                    onBlur: (e: React.FocusEvent<HTMLTextAreaElement>) => {
                      // Remove focused class from the editor container
                      const editorContainer = e.target.closest('.editor-container');
                      if (editorContainer) {
                        editorContainer.classList.remove('editor-focused');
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

export default TextViewer; 