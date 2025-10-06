import React from 'react';
import { Modal, ModalDialog, ModalClose, DialogTitle, DialogContent, DialogActions, Button, Divider, Box, Typography, Stack, CircularProgress } from '@mui/joy';
import ReactMarkdown from 'react-markdown';

interface EditLogEntry {
  value: any;
  field: string;
}

interface EditHistoryItem {
  id: string;
  pipeline_run_id: string;
  internal_uuid: string;
  edit_log: string;
  updated_at: string;
  updated_by: string;
}

interface User {
  id: string;
  name: string;
  [key: string]: any;
}

interface QuestionHistoryModalProps {
  open: boolean;
  onClose: () => void;
  loading: boolean;
  error: string | null;
  history: EditHistoryItem[];
  users?: User[];
}

function parseEditLog(editLogString: string): EditLogEntry[] {
  try {
    return JSON.parse(editLogString);
  } catch (error) {
    console.error('Failed to parse edit_log:', error);
    return [];
  }
}

function getFieldLabel(field: string): string {
  return field.split('_').map(word => 
    word.charAt(0).toUpperCase() + word.slice(1)
  ).join(' ');
}

function formatFieldValue(field: string, value: any, users?: User[]): string {
  if ((field.includes('assignee') || field.includes('reviewer')) && typeof value === 'string') {
    return getUsernameById(value, users);
  }
  if (typeof value === 'boolean') {
    return value ? 'Yes' : 'No';
  }
  if (value === 'None') {
    return 'None';
  }
  return String(value || '');
}

function getUsernameById(id: string, users?: User[]): string {
  if (!id) return '';
  if (!users) return id;
  const user = users.find(u => u.id === id);
  return user ? user.name : id;
}

function formatDateTime(dt: string) {
  return new Date(dt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
}

function EditHistoryActivityLog({ history, users }: { history: EditHistoryItem[], users?: User[] }) {
  if (!history || history.length === 0) {
    return <Typography>No edit history found.</Typography>;
  }
  const sorted = [...history].sort(
    (a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
  );
  
  // Get previous values for comparison
  const getPreviousValues = (currentIndex: number, field: string): any => {
    for (let i = currentIndex + 1; i < sorted.length; i++) {
      const prevEditEntries = parseEditLog(sorted[i].edit_log);
      const prevEntry = prevEditEntries.find(entry => entry.field === field);
      if (prevEntry) {
        return prevEntry.value;
      }
    }
    return 'None'; // Default if no previous value found
  };
  
  return (
    <Stack spacing={3}>
      {sorted.map((item, itemIndex) => {
        const editEntries = parseEditLog(item.edit_log);
        const changedEntries = editEntries.filter(entry => {
          const previousValue = getPreviousValues(itemIndex, entry.field);
          return entry.value !== previousValue;
        });
        
        return (
          <Box key={item.id} sx={{ p: 2, border: '1px solid #eee', borderRadius: 2 }}>
            <Typography sx={{ mb: 1 }}>
              📅 {formatDateTime(item.updated_at)}
            </Typography>
            <Typography>Updated by: {getUsernameById(item.updated_by, users)}</Typography>
            {changedEntries.length === 0 ? (
              <Typography color="neutral">
                <b>No changes from previous version</b>
              </Typography>
            ) : (
              <>
                <Typography>Changes:</Typography>
                <ul style={{ marginTop: 4 }}>
                  {changedEntries.map((entry, i) => {
                    const fieldLabel = getFieldLabel(entry.field);
                    const isMarkdownField = entry.field.includes('question') || entry.field.includes('answer') || entry.field.includes('text');
                    const previousValue = getPreviousValues(itemIndex, entry.field);
                    const fromValue = formatFieldValue(entry.field, previousValue, users);
                    const toValue = formatFieldValue(entry.field, entry.value, users);
                    
                    return (
                      <Box key={i} sx={{ mb: 1 }}>
                        {isMarkdownField ? (
                          <details>
                            <summary>
                              {fieldLabel}
                            </summary>
                            <Box sx={{ ml: 2, mt: 1 }}>
                              <Typography level="body-sm" sx={{ color: '#d73a49', fontWeight: 'bold' }}>From:</Typography>
                              <ReactMarkdown>{fromValue}</ReactMarkdown>
                              <Typography level="body-sm" sx={{ color: '#22863a', fontWeight: 'bold', mt: 1 }}>To:</Typography>
                              <ReactMarkdown>{toValue}</ReactMarkdown>
                            </Box>
                          </details>
                        ) : (
                          <li>
                            {fieldLabel}: <b><span style={{color:'#d73a49'}}>{fromValue}</span></b> → <b><span style={{color:'#22863a'}}>{toValue}</span></b>
                          </li>
                        )}
                      </Box>
                    );
                  })}
                </ul>
              </>
            )}
          </Box>
        );
      })}
    </Stack>
  );
}

export default function QuestionHistoryModal({ open, onClose, loading, error, history, users }: QuestionHistoryModalProps) {
  return (
    <Modal open={open} onClose={onClose}>
      <ModalDialog sx={{ width: '40%' }}>
        <ModalClose />
        <DialogTitle>Edit History</DialogTitle>
        <Divider />
        <DialogContent>
          {loading ? (
            <Box display="flex" alignItems="center" justifyContent="center" minHeight={100}>
              <CircularProgress size="md" />
              <Typography sx={{ ml: 2 }}>Loading edit history...</Typography>
            </Box>
          ) : error ? (
            <Typography color="danger">{error}</Typography>
          ) : (
            <EditHistoryActivityLog history={history} users={users} />
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Close</Button>
        </DialogActions>
      </ModalDialog>
    </Modal>
  );
} 