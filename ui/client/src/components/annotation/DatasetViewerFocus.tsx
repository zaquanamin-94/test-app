import React, { useState, useEffect } from 'react';
import {
  Modal,
  ModalDialog,
  ModalClose,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Typography,
  Stack,
  FormControl,
  FormLabel,
  Input,
  Select,
  Option,
  Divider,
  Checkbox,
  Grid,
  Box,
  CircularProgress,
} from '@mui/joy';
import MDEditor from '@uiw/react-md-editor';
import type { Dataset } from './DatasetViewer';
import type { User } from '../../../../shared/schema';
import type { Template, TemplateField } from '@shared/schema';
import { DATASET_STATUSES, DATASET_STATUS_LABELS, DISABLED_ANNOTATION_STATUS } from '../../../../shared/constants';
import { Edit, CheckCircle, AlertCircle } from 'lucide-react';
import { annotateData, getQuestionEditHistory } from '../../api/dataset';
import { usePermissions } from '@/hooks/usePermissions';
import { useToast } from '@/hooks/use-toast';
import QuestionHistoryModal from './QuestionHistoryModal';
import '@uiw/react-md-editor/markdown-editor.css';
import TurndownService from 'turndown';

import TextViewer from './datasetfocusviewers/TextViewer';
import AudioViewer from './datasetfocusviewers/AudioViewer';
import VisualViewer from './datasetfocusviewers/VisualViewer';

const turndownService = new TurndownService();


interface AnnotationViewerFocusProps {
  open: boolean;
  onClose: () => void;
  onUpdate: (record: Dataset, field: string, value: string | boolean) => void;
  onNext: () => void;
  onPrevious: () => void;
  selectedQuestion: Dataset | null;
  template: Template | undefined;
  isLastQuestion: boolean;
  isFirstQuestion: boolean;
  totalQuestions: number;
  currentQuestionIndex: number;
  users?: User[];
  isLoadingUsers?: boolean;
  statusOptions: string[];
  isLoading?: boolean;
  batchId: string;
  batchStatus?: string;
  isPageLoading?: boolean;
  modalNavDirection?: 'next' | 'prev' | null;
  modality: 'text' | 'audio' | 'visual';
}

// Helper to get status label safely
const getStatusLabel = (status: string) => {
  return (DATASET_STATUS_LABELS as Record<string, string>)[status] || status;
};

function getDiffs(current: Record<string, any>, previous: Record<string, any>): Array<{ label: string; from: any; to: any }> {
  const diffs: Array<{ label: string; from: any; to: any }> = [];
  if (!previous) return diffs;
  if (current.corrected_question !== previous.corrected_question) {
    diffs.push({
      label: "Corrected Question",
      from: previous.corrected_question,
      to: current.corrected_question,
    });
  }
  if (current.corrected_answer !== previous.corrected_answer) {
    diffs.push({
      label: "Corrected Answer",
      from: previous.corrected_answer,
      to: current.corrected_answer,
    });
  }
  // Add more fields as needed
  return diffs;
}

function formatTime(dt: string | number | Date): string {
  return new Date(dt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
function formatDateTime(dt: string | number | Date): string {
  return new Date(dt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
}


const AnnotationViewerFocus: React.FC<AnnotationViewerFocusProps> = ({
  open,
  onClose,
  onUpdate,
  onNext,
  onPrevious,
  selectedQuestion,
  template,
  isLastQuestion,
  isFirstQuestion,
  totalQuestions,
  currentQuestionIndex,
  users,
  isLoadingUsers,
  statusOptions,
  isLoading,
  batchId,
  batchStatus,
  isPageLoading,
  modalNavDirection,
  modality
}) => {
  // Use selectedQuestion/currentQuestionIndex directly
  const question = selectedQuestion;
  const indicator = currentQuestionIndex;
  const { toast } = useToast();

  // 1. Local state for annotation fields (array of TemplateField)
  const [localFields, setLocalFields] = useState<TemplateField[]>([]);
  const [initialFields, setInitialFields] = useState<TemplateField[]>([]); // Track initial fields
  const [saving, setSaving] = useState(false);
  const [savingDots, setSavingDots] = useState('');
  const [saveError, setSaveError] = useState(false);
  const [editHistoryOpen, setEditHistoryOpen] = useState(false);
  const [editHistory, setEditHistory] = useState<any[]>([]);
  const [editHistoryLoading, setEditHistoryLoading] = useState(false);
  const [editHistoryError, setEditHistoryError] = useState<string | null>(null);
  // Add state for button click effect
  const [prevActive, setPrevActive] = useState(false);
  const [nextActive, setNextActive] = useState(false);
  // State to force disable fields on 403 error
  const [forceDisabled, setForceDisabled] = useState(false);
  
  // State for assignee and status
  const [localAssignee, setLocalAssignee] = useState<string>('');
  const [localStatus, setLocalStatus] = useState<string>('');
  const [initialAssignee, setInitialAssignee] = useState<string>('');
  const [initialStatus, setInitialStatus] = useState<string>('');

  const { hasPermission } = usePermissions();

  // Effect to animate dots
  useEffect(() => {
    let interval: NodeJS.Timeout | undefined;
    if (saving) {
      interval = setInterval(() => {
        setSavingDots((dots) => (dots.length >= 3 ? '.' : dots + '.'));
      }, 300);
    } else {
      setSavingDots('');
    }

    return () => {
      if (interval) {
        clearInterval(interval);
      }
    };
  }, [saving]);

  // Helper to normalize field values for consistent comparison
  const normalizeFieldValue = (value: any, fieldType: string): any => {
    if (fieldType === 'checkbox') {
      if (typeof value === 'string') {
        return value.toLowerCase() === 'true';
      }
      return !!value;
    }
    
    // For text/select fields, normalize empty values
    if (value === null || value === undefined || value === '') {
      return 'None';
    }
    return value;
  };

  // 4. Reset local state when question or template changes
  useEffect(() => {
    if (question && template) {
      // Reset forceDisabled and saveError when question changes
      setForceDisabled(false);
      setSaveError(false);
      
      // Deep copy template fields to localFields, excluding assignee and status
      // since they're now handled separately from the question object
      const fieldsCopy: TemplateField[] = template.fields
        .filter(field => !['assignee', 'status'].includes(field.id.toLowerCase()))
        .map((field) => {
          const rawValue = (question[field.id] !== undefined)
            ? question[field.id]
            : field.defaultValue ?? '';
          
          return {
            ...field,
            defaultValue: normalizeFieldValue(rawValue, field.type),
          };
        });
      setLocalFields(fieldsCopy);
      setInitialFields(JSON.parse(JSON.stringify(fieldsCopy))); // Deep copy for change tracking
      
      // Set assignee and status from question object
      setLocalAssignee(question.assignee || '');
      setLocalStatus(question.status || DATASET_STATUSES.NOT_STARTED);
      setInitialAssignee(question.assignee || '');
      setInitialStatus(question.status || DATASET_STATUSES.NOT_STARTED);
    }
  }, [question, template]);

  // Helper to check if fields have changed
  const haveFieldsChanged = () => {
    // Check if assignee or status changed
    if (localAssignee !== initialAssignee || localStatus !== initialStatus) return true;
    
    // Check template fields
    if (localFields.length !== initialFields.length) return true;
    return localFields.some((field, idx) => {
      const initial = initialFields[idx];
      if (!initial || field.id !== initial.id) return true;
      
      // Normalize both values before comparison
      const normalizedCurrent = normalizeFieldValue(field.defaultValue, field.type);
      const normalizedInitial = normalizeFieldValue(initial.defaultValue, field.type);
      
      return normalizedCurrent !== normalizedInitial;
    });
  };

  // 2. Update local state on field change (no API calls or localStorage here)
  const handleFieldChange = (fieldId: string, value: any) => {
    setLocalFields((prevFields) => {
      const updatedFields = prevFields.map((field) =>
        field.id === fieldId
          ? {
              ...field,
              defaultValue: normalizeFieldValue(value, field.type)
            }
          : field
      );

      // If assignee is being updated and status is unassigned, change status to not_started
      if (fieldId.toLowerCase() === 'assignee' && value) {
        const currentStatus = prevFields.find(f => f.id.toLowerCase() === 'status')?.defaultValue;
        if (currentStatus === 'unassigned') {
          return updatedFields.map((field) =>
            field.id.toLowerCase() === 'status'
              ? { ...field, defaultValue: 'not_started' }
              : field
          );
        }
      }

      return updatedFields;
    });
  };

  // Helper to get the value for a field from localFields
  const getFieldValue = (fieldId: string) => {
    const field = localFields.find((f) => f.id === fieldId);
    return field ? field.defaultValue : '';
  };

  // Helper to get string value for text/select fields
  const getStringFieldValue = (fieldId: string) => {
    const val = getFieldValue(fieldId);
    // If value is null/undefined/empty string or the string 'None', display as blank
    if (val === null || val === undefined || val === '' || val === 'None') {
      if (fieldId === 'status') return DATASET_STATUSES.NOT_STARTED;
      return ''
    };
    if (typeof val === 'string') return val;
    if (typeof val === 'boolean') return val ? 'true' : '';
    return val ?? '';
  };
  // Helper to get boolean value for checkbox fields
  const getBooleanFieldValue = (fieldId: string) => {
    const val = getFieldValue(fieldId);
    if (typeof val === 'string') {
      return val.toLowerCase() === 'true';
    }
    return !!val;
  };

  // Determine if fields should be disabled
  // If status is in DISABLED_ANNOTATION_STATUS and user lacks permission, disable all fields and show only the status
  const statusValue = question ? question.status : '';
  const isStatusDisabled = Array.isArray(DISABLED_ANNOTATION_STATUS)
    ? (DISABLED_ANNOTATION_STATUS as string[]).includes(statusValue)
    : statusValue === DISABLED_ANNOTATION_STATUS;
  const lacksQAAssigneeEdit = !hasPermission('dataset.annotators.qaassignee.edit');
  const forceStatusDisabled = isStatusDisabled && lacksQAAssigneeEdit;
  const fieldsDisabled = batchStatus === 'CLOSED' || 
    (batchStatus === 'ANNOTATION_ENDED' && lacksQAAssigneeEdit) || 
    forceStatusDisabled || 
    forceDisabled;

  // Helper to prepare fields for API: convert blank/empty string to null for text/select fields
  const prepareFieldsForAPI = (fields: TemplateField[]) => {
    return fields.map((field, idx) => {
      // Find the initial value for this field
      const initialField = initialFields.find(f => f.id === field.id);
      let isUpdated = false;
      if (initialField) {
        isUpdated = JSON.stringify(field.defaultValue) !== JSON.stringify(initialField.defaultValue);
      } else {
        isUpdated = true; // If no initial, treat as updated
      }
      if (field.type === 'text' || field.type === 'select') {
        // If value is blank, set to 'None' (the string)
        const value = field.defaultValue;
        return {
          ...field,
          defaultValue: (value === '' || value === null || value === undefined) ? 'None' : value,
          isUpdated
        };
      }
      // For checkbox, ensure boolean value is passed robustly
      if (field.type === 'checkbox') {
        let boolValue = field.defaultValue;
        if (typeof boolValue === 'string') {
          boolValue = boolValue.toLowerCase();
          boolValue = (boolValue === 'true');
        } else {
          boolValue = !!boolValue;
        }
        return {
          ...field,
          defaultValue: boolValue,
          isUpdated
        };
      }
      // For other field types, keep as is
      return {
        ...field,
        isUpdated
      };
    });
  };

  // 3. On Next/Previous, call API if changes were made, then navigate
  const handleNext = async () => {
    if (!question) return;
    if (fieldsDisabled) {
      onNext();
      return;
    }
    if (!haveFieldsChanged()) {
      onNext();
      return;
    }

    // Prepare data and call API - pass all field values
    const updatedData: Record<string, any> = {};
    prepareFieldsForAPI(localFields).forEach(field => {
      updatedData[field.id] = field.defaultValue;
    });
    
    // Add assignee and status
    updatedData.assignee = localAssignee;
    updatedData.status = localStatus;
    
    // Call API first before navigating
    try {
      const questionId = question.id;
      await annotateData(batchId, questionId, updatedData);
      
      // Update parent component's data with saved changes
      prepareFieldsForAPI(localFields).forEach(field => {
        onUpdate(question, field.id, field.defaultValue ?? '');
      });
      onUpdate(question, 'assignee', localAssignee);
      onUpdate(question, 'status', localStatus);
      
      // Navigate after successful save
      onNext();
    } catch (e: any) {
      console.error('Failed to save annotation:', e);
      
      // Handle 401 unauthorized errors specifically
      if (e.status === 401) {
        // Surface authentication error to the user
        toast({
          title: 'Authentication Failed',
          description: 'Please log in again.',
          variant: 'destructive'
        });
        // Redirect to login page
        window.location.href = '/login';
        return; // Don't navigate on auth error
      }

      if (e.status === 403) {
        // Surface authentication error to the user
        toast({
          title: 'Unauthorized',
          description: 'You do not have permission to edit this record. Please contact an administrator.',
          variant: 'destructive'
        });
        // Set fields to disabled when 403 error occurs
        setForceDisabled(true);
        // Reset all fields to their initial values to discard changes
        setLocalFields(initialFields);
        setLocalAssignee(initialAssignee);
        setLocalStatus(initialStatus);
        // Set save error state
        setSaveError(true);
        setSaving(false);
        return; // Don't navigate on auth error
      }
      
      // For other errors, still navigate even if save failed
      onNext();
    }
  };
  const handlePrevious = async () => {
    if (!question) return;
    if (fieldsDisabled) {
      onPrevious();
      return;
    }
    if (!haveFieldsChanged()) {
      onPrevious();
      return;
    }

    // Prepare data and call API - pass all field values
    const updatedData: Record<string, any> = {};
    prepareFieldsForAPI(localFields).forEach(field => {
      updatedData[field.id] = field.defaultValue;
    });
    
    // Add assignee and status
    updatedData.assignee = localAssignee;
    updatedData.status = localStatus;
    
    // Call API first before navigating
    try {
      const questionId = question.id;
      await annotateData(batchId, questionId, updatedData);
      
      // Update parent component's data with saved changes
      prepareFieldsForAPI(localFields).forEach(field => {
        onUpdate(question, field.id, field.defaultValue ?? '');
      });
      onUpdate(question, 'assignee', localAssignee);
      onUpdate(question, 'status', localStatus);
      
      // Navigate after successful save
      onPrevious();
    } catch (e: any) {
      console.error('Failed to save annotation:', e);
      
      // Handle 401 unauthorized errors specifically
      if (e.status === 401) {
        // Surface authentication error to the user
        toast({
          title: 'Authentication Failed',
          description: 'Please log in again.',
          variant: 'destructive'
        });
        // Redirect to login page
        window.location.href = '/login';
        return; // Don't navigate on auth error
      }
      
      // For other errors, still navigate even if save failed
      onPrevious();
    }
  };

  // Save handler for last/only question
  const handleSave = async () => {
    if (!question) return;
    if (!haveFieldsChanged()) {
      return;
    }
    setSaving(true);
    try {
      // Prepare data and call API - pass all field values
      const updatedData: Record<string, any> = {};
      prepareFieldsForAPI(localFields).forEach(field => {
        updatedData[field.id] = field.defaultValue;
      });
      
      // Add assignee and status
      updatedData.assignee = localAssignee;
      updatedData.status = localStatus;
      
      // Call API directly
      const questionId = question.id;
      await annotateData(batchId, questionId, updatedData);
      
      // Update parent component's data with saved changes
      prepareFieldsForAPI(localFields).forEach(field => {
        onUpdate(question, field.id, field.defaultValue ?? '');
      });
      onUpdate(question, 'assignee', localAssignee);
      onUpdate(question, 'status', localStatus);
      
      setSaving(false);
      setSaveError(false); // Clear any previous error state
      // Update initial fields to reflect saved state with deep copy
      setInitialFields(JSON.parse(JSON.stringify(localFields)));
      setInitialAssignee(localAssignee);
      setInitialStatus(localStatus);
    } catch (e: any) {
      setSaving(false);
      console.error('Failed to save annotation:', e);
      
      // Handle 401 unauthorized errors specifically
      if (e.status === 401) {
        // Surface authentication error to the user
        toast({
          title: 'Authentication Failed',
          description: 'Please log in again.',
          variant: 'destructive'
        });
        // Redirect to login page
        window.location.href = '/login';
        return; // Don't continue on auth error
      }
    }
  };

  // Keyboard navigation for left/right arrows
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      // Check if focus is on an editor field
      const activeElement = document.activeElement;
      const isEditorFocused = activeElement && (
        activeElement.tagName === 'TEXTAREA' || 
        (activeElement.tagName === 'INPUT')
      );

      if (e.key === 'ArrowLeft' && indicator !== 1 && !saving) {
        if (!isEditorFocused) {
          e.preventDefault();
          setPrevActive(true);
          setTimeout(() => setPrevActive(false), 150);
          handlePrevious();
        }
        // If editor is focused, let default behavior handle cursor movement
      } else if (e.key === 'ArrowRight' && !isLastQuestion && !saving) {
        if (!isEditorFocused) {
          e.preventDefault();
          setNextActive(true);
          setTimeout(() => setNextActive(false), 150);
          handleNext();
        }
        // If editor is focused, let default behavior handle cursor movement
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, indicator, isLastQuestion, saving, handlePrevious, handleNext]);

  // Placeholder for edit history click
  const handleViewEditHistory = async (question: Dataset) => {
    setEditHistoryOpen(true);
    setEditHistoryLoading(true);
    setEditHistoryError(null);
    try {
      const history = await getQuestionEditHistory(batchId, question.id);
      setEditHistory(history);
    } catch (e: any) {
      setEditHistoryError('Failed to fetch edit history');
      setEditHistory([]);
    } finally {
      setEditHistoryLoading(false);
    }
  };

  if (!question) return null;

  return (
    <>
      <Modal open={open} onClose={onClose}>
        <ModalDialog
          sx={{
            width: '96vw',
            height: '96vh',
          }}
        >
          <ModalClose sx={{ top: 20, right: 20 }} />
          <DialogTitle sx={{ position: 'relative' }}>
            <Box display="flex" alignItems="center" gap={2}>
              <Edit size={20} style={{ color: '#1976d2' }} />
              <Box>
                <Typography level="h4" fontWeight="lg">Annotation Wizard</Typography>
                {question && template && (
                  <Typography level="body-sm" color="neutral">
                    {typeof question.index !== 'undefined' ? question.index + 1 : ''}
                  </Typography>
                )}
              </Box>
            </Box>
            <Button
              variant="plain"
              color="primary"
              size="sm"
              sx={{ 
                position: 'absolute',
                right: 40,
                top: '50%',
                transform: 'translateY(-50%)',
                width: 'fit-content'
              }}
              onClick={() => handleViewEditHistory(question)}
            >
              View Edit History
            </Button>
          </DialogTitle>
          <Divider />

          {isPageLoading ? (
          <DialogContent>
              <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: 200 }}>
                <CircularProgress size="lg" />
                <Typography level="body-md" sx={{ mt: 2 }}>
                  {modalNavDirection === 'prev' ? 'Loading previous page...' : 'Loading next page...'}
                </Typography>
              </Box>
            </DialogContent>) : (


          <DialogContent sx={{ p: 1 }}>
            <Box sx={{ padding: 1,overflowX: 'hidden', width: '100%' }}>
            <Box display="flex" justifyContent="flex-end">
                   
                </Box>
              
                {/* Modality-specific viewer */}
                {modality === 'text' && question && template && (
                  <TextViewer
                    question={question}
                    template={template}
                    indicator={indicator}
                    getStringFieldValue={getStringFieldValue}
                    handleFieldChange={handleFieldChange}
                    editable={!fieldsDisabled}
                  />
                )}
                {modality === 'audio' && question && template && (
                  <AudioViewer
                    question={question}
                    template={template}
                    indicator={indicator}
                    getStringFieldValue={getStringFieldValue}
                    handleFieldChange={handleFieldChange}
                    editable={!fieldsDisabled}
                  />
                )}
                {modality === 'visual' && question && template && (
                  <VisualViewer
                    question={question}
                    template={template}
                    indicator={indicator}
                    getStringFieldValue={getStringFieldValue}
                    handleFieldChange={handleFieldChange}
                    batchId={batchId}
                    editable={!fieldsDisabled}
                  />
                )}
                {/* Remove the third grid here */}
              <Grid container spacing={4} wrap="nowrap">
                <Grid xs={12} md={6} minWidth={0}>
                {template && (
                    <Stack spacing={2} sx={{ flex: 1 }}>
                      <Grid container spacing={2}>
                        {template.fields
                          .filter(field => {
                            const fieldIdLower = field.id.toLowerCase();
                            const fieldLabelLower = field.label.toLowerCase();
                            return !['corrected_question', 'corrected_answer', 'assignee', 'status', 'corrected_text', 'qa_flag', 'qa_feedback'].includes(fieldIdLower) &&
                                   !['assignee', 'status','qa_flag', 'qa_feedback'].includes(fieldLabelLower);
                          })
                          .map((field) => (
                            <Grid
                              key={field.id}
                              xs={field.type === 'checkbox' ? 6 : 12}
                              md={field.type === 'checkbox' ? 6 : 12}
                            >
                              <FormControl>
                                <FormLabel sx={{ fontWeight: 'bold' }}>{field.label}</FormLabel>
                                {field.type === 'text' && (
                                  <Input
                                    value={getStringFieldValue(field.id)}
                                    onChange={e => handleFieldChange(field.id, e.target.value)}
                                    disabled={fieldsDisabled}
                                  />
                                )}
                                {field.type === 'checkbox' && (
                                  <Checkbox
                                    checked={getBooleanFieldValue(field.id)}
                                    onChange={(e) =>
                                      handleFieldChange(field.id, e.target.checked)
                                    }
                                    disabled={fieldsDisabled}
                                  />
                                )}
                                {field.type === 'select' && field.options && (
                                  <Select
                                    value={typeof getFieldValue(field.id) === 'string' ? getFieldValue(field.id) : ''}
                                    onChange={(_, value) =>
                                      handleFieldChange(field.id, value)
                                    }
                                    disabled={fieldsDisabled}
                                  >
                                    {field.options.map((option) => (
                                      <Option key={option} value={option}>
                                        {option}
                                      </Option>
                                    ))}
                                  </Select>
                                )}
                              </FormControl>
                            </Grid>
                          ))}
                      </Grid>
                      {/* Assignee, Status, QA Feedback and QA Flag at the bottom, from question object */}
                      <Box mt={4}>
                        {/* Status Field */}
                        <FormControl sx={{ mb: 2 }}>
                          <FormLabel sx={{ fontWeight: 'bold' }}>Status</FormLabel>
                          {forceStatusDisabled ? (
                            // Show only the READY_FOR_QA status as a label
                            <Typography sx={{ py: 1, px: 2, borderRadius: 1, bgcolor: 'background.level1', border: '1px solid #eee', minHeight: 40 }}>
                              {getStatusLabel(localStatus)}
                            </Typography>
                          ) : (
                            <Select
                              value={localStatus}
                              onChange={(_, value) => setLocalStatus(value || DATASET_STATUSES.NOT_STARTED)}
                              disabled={fieldsDisabled}
                            >
                              {statusOptions.map((status) => (
                                <Option key={status} value={status}>
                                  {getStatusLabel(status)}
                                </Option>
                              ))}
                            </Select>
                          )}
                        </FormControl>
                        
                        {/* Assignee Field */}
                        <FormControl sx={{ mb: 2 }}>
                          <FormLabel sx={{ fontWeight: 'bold' }}>Assignee</FormLabel>
                          <Select
                            value={localAssignee}
                            onChange={(_, value) => {
                              setLocalAssignee(value || '');
                              // If assignee is being updated and status is unassigned, change status to not_started
                              if (value && localStatus === 'unassigned') {
                                setLocalStatus('not_started');
                              }
                            }}
                            placeholder="Select assignee"
                            disabled={!hasPermission('dataset.annotators.qaassignee.edit') || fieldsDisabled}
                          >
                            {/* If user does NOT have permission, show only the current value as an option */}
                            {!hasPermission('dataset.annotators.qaassignee.edit') && (
                              <Option value={localAssignee}>
                                {users?.find(u => u.id === localAssignee)?.name || "No assignee"}
                              </Option>
                            )}
                            {/* If user has permission, show all options */}
                            {hasPermission('dataset.annotators.qaassignee.edit') && (
                              <>
                                <Option value="">No assignee</Option>
                                {users?.map((user: User) => (
                                  <Option key={user.id} value={user.id}>
                                    {user.name} ({user.username})
                                  </Option>
                                ))}
                              </>
                            )}
                          </Select>
                        </FormControl>
                        {/* QA Feedback Field */}
                        {template.fields
                          .filter(field => field.id.toLowerCase() === 'qa_feedback')
                          .map(field => (
                            <FormControl key={field.id} sx={{ mb: 2 }}>
                              <FormLabel sx={{ fontWeight: 'bold' }}>{field.label}</FormLabel>
                              {/* If user lacks permission, show read-only preview */}
                              {!hasPermission('dataset.annotation.qa.review') || fieldsDisabled ? (
                                <Box
                                  sx={{
                                    py: 1,
                                    px: 2,
                                    borderRadius: 1,
                                    bgcolor: 'background.level1',
                                    border: '1px solid #eee',
                                    minHeight: 40,
                                  }}
                                >
                                  <MDEditor.Markdown source={getStringFieldValue(field.id)} />
                                </Box>
                              ) : (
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
                                onClick={e => {
                                  if (!hasPermission('dataset.annotation.qa.review') || fieldsDisabled) return;
                                  const editorContainer = e.currentTarget;
                                  const textarea = editorContainer.querySelector('textarea');
                                  if (textarea) textarea.focus();
                                }}
                              >
                                <MDEditor
                                  value={getStringFieldValue(field.id)}
                                  onChange={(val: string | undefined) => handleFieldChange(field.id, val ?? '')}
                                  height={250}
                                  preview={!hasPermission('dataset.annotation.qa.review') || fieldsDisabled ? 'preview' : 'edit'}
                                  textareaProps={{
                                    style: {
                                      height: '250px',
                                      minHeight: '250px',
                                      fontFamily: 'inherit',
                                      fontSize: '1rem'
                                    },
                                    onFocus: e => {
                                      const editorContainer = e.target.closest('.editor-container');
                                      if (editorContainer) {
                                        editorContainer.classList.add('editor-focused');
                                      }
                                    },
                                    onBlur: e => {
                                      const editorContainer = e.target.closest('.editor-container');
                                      if (editorContainer) {
                                        editorContainer.classList.remove('editor-focused');
                                      }
                                    },
                                    onPaste: e => {
                                      if (!hasPermission('dataset.annotation.qa.review') || fieldsDisabled) return;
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
                                    }
                                  }}
                                />
                              </Box>
                              )}
                            </FormControl>
                          ))}

                        {/* QA Flag (PASS/FAIL) */}
                        {template.fields
                          .filter(field => field.id.toLowerCase() === 'qa_flag')
                          .map(field => (
                            <FormControl key={field.id}>
                              <FormLabel sx={{ fontWeight: 'bold' }}>{field.label}</FormLabel>
                              {!hasPermission('dataset.annotation.qa.review') || fieldsDisabled ? (
                              <Typography
                                sx={{
                                  py: 1,
                                  px: 2,
                                  borderRadius: 1,
                                  bgcolor: 'background.level1',
                                  border: '1px solid #eee',
                                  minHeight: 40,
                                }}
                              >
                                {getStringFieldValue(field.id) || '—'}
                              </Typography>
                            ) : (
                              <Select
                                value={getStringFieldValue(field.id) || ''}
                                onChange={(_, val) => handleFieldChange(field.id, val)}
                                sx={{ minWidth: 200 }}
                              >
                                <Option value="PASS">PASS</Option>
                                <Option value="FAIL">FAIL</Option>
                              </Select>
                            )}
                            </FormControl>
                          ))}
                      </Box>
                    </Stack>
                  )}
                </Grid>
              </Grid>
            </Box>
          </DialogContent>
          )}
          <DialogActions sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Box display="flex" gap={1}>
              <Button
                variant="outlined"
                onClick={handlePrevious}
                disabled={indicator == 1 || saving}
                sx={prevActive ? {
                  backgroundColor: 'var(--joy-palette-neutral-200, #DDE7EE)'
                } : {}}
              >
                Previous
              </Button>
              <Button
                variant="outlined"
                onClick={handleNext}
                disabled={isLastQuestion || saving}
                sx={nextActive ? {
                  backgroundColor: 'var(--joy-palette-neutral-200, #DDE7EE)'
                } : {}}
              >
                Next
              </Button>
              {/* Save button for last/only question */}
              {(isLastQuestion || (isFirstQuestion && isLastQuestion)) && (
                <Button
                  variant="solid"
                  onClick={handleSave}
                  disabled={saving}
                >
                  Save
                </Button>
              )}
            </Box>
            <Box display="flex" alignItems="center" gap={2}>
              <Typography level="body-sm" color="neutral">
                {indicator}/{totalQuestions}
              </Typography>
              {saving ? (
                <Typography level="body-sm" color="neutral" sx={{ width: '80px', display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Edit size={16} style={{ verticalAlign: 'middle' }} />
                  Saving{savingDots}
                </Typography>
              ) : saveError ? (
                <Typography level="body-sm" color="danger" sx={{ width: '80px', display: 'flex', alignItems: 'center', gap: 1 }}>
                  <AlertCircle size={16} style={{ verticalAlign: 'middle' }} />
                  Error
                </Typography>
              ) : haveFieldsChanged() ? (
                <Typography level="body-sm" color="warning" sx={{ width: '80px', display: 'flex', alignItems: 'center', gap: 1 }}>
                  <AlertCircle size={16} style={{ verticalAlign: 'middle' }} />
                  Unsaved
                </Typography>
              ) : (
                <Typography level="body-sm" color="success" sx={{ width: '80px', display: 'flex', alignItems: 'center', gap: 1 }}>
                  <CheckCircle size={16} style={{ verticalAlign: 'middle' }} />
                  Saved
                </Typography>
              )}
            </Box>
          </DialogActions>
        </ModalDialog>
      </Modal>
      {/* Edit History Modal */}
      <QuestionHistoryModal
        open={editHistoryOpen}
        onClose={() => setEditHistoryOpen(false)}
        loading={editHistoryLoading}
        error={editHistoryError}
        history={editHistory}
        users={users}
      />
    </>
  );
};

export default AnnotationViewerFocus;
