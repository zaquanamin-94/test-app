import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Sheet,
  Typography,
  Button,
  Stack,
  Card,
  Table,
  Modal,
  ModalDialog,
  ModalClose,
  FormControl,
  FormLabel,
  Input,
  Textarea,
  Select,
  Option,
  Chip,
  Box,
  CircularProgress,
  Alert,
  IconButton,
} from '@mui/joy';
import { Plus, Edit, Trash2, ChevronDown, ChevronRight, Copy, Search } from 'lucide-react';
import * as API from '../api/annotationTemplate';
import * as USER_API from '../api/user';
import { DATASET_STATUSES, DATASET_STATUS_LABELS } from '../../../shared/constants';
import { Skeleton } from '@/components/ui/skeleton';

interface TemplateField {
  id: string;
  label: string;
  type: 'text' | 'checkbox' | 'select';
  defaultValue?: string | boolean;
  options?: string[];
}

interface Template {
  id: string;
  name: string;
  description?: string;
  fields: TemplateField[];
  is_active: boolean;
  modality?: 'text' | 'audio' | 'visual' | null;
  is_default?: boolean;
  created_at: string;
  updated_at: string;
  created_by: string;
  updated_by: string;
}

interface FormData {
  name: string;
  description: string;
  fields: TemplateField[];
  modality: 'text' | 'audio' | 'visual' | null;
  is_default: boolean;
}

const initialField: TemplateField = {
  id: crypto.randomUUID(),
  label: '',
  type: 'text',
};

// --- Required fields mapping by modality ---
const REQUIRED_FIELDS_BY_MODALITY: Record<string, TemplateField[]> = {
  text: [
    { id: 'assignee', label: 'Assignee', type: 'text', defaultValue: '' },
    { id: 'status', label: 'Status', type: 'select', options: Object.values(DATASET_STATUSES), defaultValue: DATASET_STATUSES.IN_PROGRESS },
    { id: 'not_usable', label: 'Not Usable', type: 'checkbox', defaultValue: false },
    { id: 'corrected_question', label: 'Question Improved', type: 'text', defaultValue: '' },
    { id: 'corrected_answer', label: 'Answer Improved', type: 'text', defaultValue: '' },
    { id: 'qa_feedback', label: 'QA Feedback', type: 'text', defaultValue: ''},
    { id: 'qa_flag', label: 'QA Flag', type: 'select', options: ['PASS', 'FAIL'], defaultValue: 'PASS' },
  ],
  audio: [
    { id: 'assignee', label: 'Assignee', type: 'text', defaultValue: '' },
    { id: 'status', label: 'Status', type: 'select', options: Object.values(DATASET_STATUSES), defaultValue: DATASET_STATUSES.IN_PROGRESS },
    { id: 'not_usable', label: 'Not Usable', type: 'checkbox', defaultValue: false },
    { id: 'qa_feedback', label: 'QA Feedback', type: 'text', defaultValue: ''},
    { id: 'qa_flag', label: 'QA Flag', type: 'select', options: ['PASS', 'FAIL'], defaultValue: 'PASS' },
  ],
  visual: [
    { id: 'assignee', label: 'Assignee', type: 'text', defaultValue: '' },
    { id: 'status', label: 'Status', type: 'select', options: Object.values(DATASET_STATUSES), defaultValue: DATASET_STATUSES.IN_PROGRESS },
    { id: 'not_usable', label: 'Not Usable', type: 'checkbox', defaultValue: false },
    { id: 'corrected_text', label: 'Text Improved', type: 'text', defaultValue: '' },
    { id: 'qa_feedback', label: 'QA Feedback', type: 'text', defaultValue: ''},
    { id: 'qa_flag', label: 'QA Flag', type: 'select', options: ['PASS', 'FAIL'], defaultValue: 'PASS' },
  ],
};

// Helper to get required field ids for current modality
const getRequiredFieldIds = (modality: 'text' | 'audio' | 'visual' | null) => {
  if (!modality) return [];
  return REQUIRED_FIELDS_BY_MODALITY[modality].map(f => f.id);
};

// --- initialFormData now only has name/desc/modality/is_default, fields will be set on modality selection ---
const initialFormData: FormData = {
  name: '',
  description: '',
  fields: [...REQUIRED_FIELDS_BY_MODALITY['text']], // populate required fields for default modality
  modality: 'text', // default to text
  is_default: false,
};

// --- isDefaultRequiredField now checks current modality ---
// We'll need to move this function inside the component to access formData.modality

export default function AnnotationTemplateManagement() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<Template | null>(null);
  const [formData, setFormData] = useState<FormData>(initialFormData);
  const [error, setError] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const [collapsedFields, setCollapsedFields] = useState<Record<string, boolean>>({});
  const [isDuplicateModalOpen, setIsDuplicateModalOpen] = useState(false);
  const [templateToDuplicate, setTemplateToDuplicate] = useState<Template | null>(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [templateToDelete, setTemplateToDelete] = useState<Template | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const { data: templates, isLoading, error: queryError } = useQuery<Template[]>({
    queryKey: ['annotationTemplates'],
    queryFn: async () => {
      try {
        const response = await API.getTemplates();
        return response || [];
      } catch (err) {
        setError('Failed to fetch templates');
        return [];
      }
    },
  });

  // TODO: This is temporary, until we have an auth system
  // MUST REMOVE!!!!
  const { data: users, isLoading: isLoadingUsers } = useQuery({
    queryKey: ['users'],
    queryFn: USER_API.getAll,
    staleTime: 5 * 60 * 1000,
  });

  const createMutation = useMutation({
    mutationFn: async (data: typeof initialFormData) => {
      try {
        if (!users || users.length === 0) throw new Error('No users found');
        const userId = users[0].id;
        const response = await API.createTemplate({ ...data, created_by: userId, updated_by: userId });
        return response;
      } catch (err) {
        setError('Failed to create template');
        throw err;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['annotationTemplates'] });
      handleCloseModal();
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: typeof initialFormData }) => {
      try {
        if (!users || users.length === 0) throw new Error('No users found');
        const userId = users[0].id;
        const response = await API.updateTemplate(id, { ...data, updated_by: userId });
        return response;
      } catch (err) {
        setError('Failed to update template');
        throw err;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['annotationTemplates'] });
      handleCloseModal();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      try {
        await API.deleteTemplate(id);
      } catch (err) {
        setError('Failed to delete template');
        throw err;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['annotationTemplates'] });
    },
  });

  const duplicateMutation = useMutation({
    mutationFn: async (id: string) => {
      if (!users || users.length === 0) throw new Error('No users found');
      const userId = users[0].id;
      return API.duplicateTemplate(id, userId, userId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['annotationTemplates'] });
      setIsDuplicateModalOpen(false);
      setTemplateToDuplicate(null);
    },
    onError: () => {
      setError('Failed to duplicate template');
    }
  });

  const handleOpenModal = (template?: Template) => {
    setError(null);
    if (template) {
      setEditingTemplate(template);
      const modality = template.modality ?? 'text';
      const requiredFields = REQUIRED_FIELDS_BY_MODALITY[modality];
      // Merge existing template fields with required fields for display consistency
      const existingFields = template.fields || [];
      const mergedFields = [
        ...requiredFields,
        ...existingFields.filter(field => !requiredFields.some(rf => rf.id === field.id))
      ];
      setFormData({
        name: template.name,
        description: template.description || '',
        fields: mergedFields,
        modality: modality,
        is_default: template.is_default ?? false,
      });
      setCollapsedFields(
        Object.fromEntries(mergedFields.map(f => [f.id, true]))
      );
    } else {
      setEditingTemplate(null);
      setFormData({
        ...initialFormData,
        fields: [...REQUIRED_FIELDS_BY_MODALITY['text']], // always reset to required fields for default modality
        modality: 'text',
      });
      setCollapsedFields(
        Object.fromEntries(REQUIRED_FIELDS_BY_MODALITY['text'].map(f => [f.id, true]))
      );
    }
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingTemplate(null);
    setFormData(initialFormData);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!formData.name.trim()) {
      setError('Template name is required');
      return;
    }
    if (!formData.fields.length) {
      setError('At least one field is required');
      return;
    }
    if (!formData.modality) {
      formData.modality = 'text';
    }
    if (formData.fields.some(field => !field.label.trim())) {
      setError('All fields must have a label');
      return;
    }
    // Check for duplicate field labels (case-insensitive, trimmed)
    const labels = formData.fields.map(field => field.label.trim().toLowerCase());
    const hasDuplicate = labels.some((label, idx) => labels.indexOf(label) !== idx);
    if (hasDuplicate) {
      setError('Field names must be unique');
      return;
    }
    try {
      // Generate IDs from labels for fields without IDs or with temp IDs
      const fieldsWithGeneratedIds = formData.fields.map(field => ({
        ...field,
        id: (!field.id || field.id.startsWith('temp_')) ? field.label.toLowerCase().replace(/\s+/g, '_') : field.id
      }));
      
      // Filter out assignee and status fields as they are handled separately in the backend
      const filteredFields = fieldsWithGeneratedIds.filter(field => 
        field.id !== 'assignee' && field.id !== 'status'
      );
      
      const submissionData = { ...formData, fields: filteredFields };
      
      if (editingTemplate) {
        await updateMutation.mutateAsync({ id: editingTemplate.id, data: submissionData });
      } else {
        await createMutation.mutateAsync(submissionData);
      }
    } catch (err) {
      // Error is already set in the mutation
    }
  };

  // --- Update fields when modality changes ---
  const handleModalityChange = (_: any, value: string | null) => {
    if (!value || !(value === 'text' || value === 'audio' || value === 'visual')) {
      setFormData({ ...formData, modality: 'text', fields: [...REQUIRED_FIELDS_BY_MODALITY['text']] });
      setCollapsedFields(Object.fromEntries(REQUIRED_FIELDS_BY_MODALITY['text'].map(f => [f.id, true])));
      return;
    }
    // Get required fields for new modality
    const requiredFields = REQUIRED_FIELDS_BY_MODALITY[value];
    // Preserve any custom (non-required) fields from previous selection
    const customFields = formData.fields.filter(
      f => !getRequiredFieldIds(formData.modality as 'text' | 'audio' | 'visual' | null).includes(f.id)
    );
    // Remove any custom fields that would conflict with required field ids
    const filteredCustomFields = customFields.filter(
      f => !getRequiredFieldIds(value as 'text' | 'audio' | 'visual').includes(f.id)
    );
    const newFields = [...requiredFields, ...filteredCustomFields];
    setFormData({ ...formData, modality: value as 'text' | 'audio' | 'visual', fields: newFields });
    setCollapsedFields(Object.fromEntries(newFields.map(f => [f.id, true])));
  };

  // --- Update handleAddField to prevent adding a field with a required id ---
  const handleAddField = () => {
    const tempId = `temp_${Date.now()}`; // Use temp ID only for UI state
    const newField = { ...initialField, id: tempId }; // Keep temp ID for UI, will be replaced during submission
    setFormData({
      ...formData,
      fields: [...formData.fields, newField],
    });
    setCollapsedFields({ ...collapsedFields, [tempId]: false });
  };

  // --- Update handleRemoveField to use new isDefaultRequiredField ---
  const handleRemoveField = (fieldId: string) => {
    if (isDefaultRequiredField(fieldId)) {
      return;
    }
    setFormData({
      ...formData,
      fields: formData.fields.filter((field) => field.id !== fieldId),
    });
    const { [fieldId]: _, ...rest } = collapsedFields;
    setCollapsedFields(rest);
  };

  const handleFieldChange = (fieldId: string, key: keyof TemplateField, value: any) => {
    setFormData({
      ...formData,
      fields: formData.fields.map((field) =>
        field.id === fieldId ? { ...field, [key]: value } : field
      ),
    });
  };

  const handleAddOption = (fieldId: string) => {
    setFormData({
      ...formData,
      fields: formData.fields.map((field) =>
        field.id === fieldId
          ? { ...field, options: [...(field.options || []), ''] }
          : field
      ),
    });
  };

  const handleRemoveOption = (fieldId: string, optionIndex: number) => {
    setFormData({
      ...formData,
      fields: formData.fields.map((field) =>
        field.id === fieldId
          ? {
              ...field,
              options: field.options?.filter((_, index) => index !== optionIndex),
            }
          : field
      ),
    });
  };

  const handleOptionChange = (fieldId: string, optionIndex: number, value: string) => {
    setFormData({
      ...formData,
      fields: formData.fields.map((field) =>
        field.id === fieldId
          ? {
              ...field,
              options: field.options?.map((option, index) =>
                index === optionIndex ? value : option
              ),
            }
          : field
      ),
    });
  };

  const toggleCollapseField = (fieldId: string) => {
    setCollapsedFields(prev => ({ ...prev, [fieldId]: !prev[fieldId] }));
  };

  const handleOpenDuplicateModal = (template: Template) => {
    setTemplateToDuplicate(template);
    setIsDuplicateModalOpen(true);
  };

  const handleCloseDuplicateModal = () => {
    setIsDuplicateModalOpen(false);
    setTemplateToDuplicate(null);
  };

  const handleConfirmDuplicate = () => {
    if (templateToDuplicate) {
      duplicateMutation.mutate(templateToDuplicate.id);
    }
  };

  const handleOpenDeleteModal = (template: Template) => {
    setTemplateToDelete(template);
    setIsDeleteModalOpen(true);
  };

  const handleCloseDeleteModal = () => {
    setIsDeleteModalOpen(false);
    setTemplateToDelete(null);
  };

  const handleConfirmDelete = () => {
    if (templateToDelete) {
      deleteMutation.mutate(templateToDelete.id);
      handleCloseDeleteModal();
    }
  };

  const getDuplicateLabelIds = () => {
    const labelMap: Record<string, string[]> = {};
    formData.fields.forEach(field => {
      const label = field.label.trim().toLowerCase();
      if (!labelMap[label]) labelMap[label] = [];
      labelMap[label].push(field.id);
    });
    return Object.values(labelMap).filter(ids => ids.length > 1).flat();
  };
  const duplicateLabelIds = getDuplicateLabelIds();

  // --- Replace isDefaultRequiredField with a closure that uses formData.modality ---
  const isDefaultRequiredField = (fieldId: string) => {
    const requiredIds = getRequiredFieldIds(formData.modality);
    return requiredIds.includes(fieldId);
  };

  // Filter templates by search query (name or description)
  const filteredTemplates = templates?.filter(template => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      template.name.toLowerCase().includes(q) ||
      (template.description?.toLowerCase().includes(q) ?? false)
    );
  }) || [];

  if (isLoading) {
    return (
      <Sheet sx={{ p: 3 }}>
        <Stack direction="row" justifyContent="flex-end" alignItems="center">
          <Button startDecorator={<Plus />} disabled>
            New Template
          </Button>
        </Stack>
        <Sheet sx={{ maxHeight: 'calc(100vh - 200px)', overflow: 'auto' }}>
          <Table aria-label="annotation templates">
            <thead>
              <tr>
                <th>Name</th>
                <th>Description</th>
                <th>Fields</th>
                <th>Modality</th>
                <th>Default</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {[...Array(5)].map((_, i) => (
                <tr key={i}>
                  <td><Skeleton style={{ width: 120, height: 20 }} /></td>
                  <td><Skeleton style={{ width: 180, height: 20 }} /></td>
                  <td>
                    <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                      {[...Array(3)].map((_, j) => (
                        <Skeleton key={j} style={{ width: 60, height: 24, borderRadius: 12 }} />
                      ))}
                    </Stack>
                  </td>
                  <td><Skeleton style={{ width: 60, height: 20 }} /></td>
                  <td><Skeleton style={{ width: 40, height: 20 }} /></td>
                  <td><Skeleton style={{ width: 60, height: 20 }} /></td>
                  <td>
                    <Stack direction="row" spacing={1}>
                      {[...Array(3)].map((_, j) => (
                        <Skeleton key={j} style={{ width: 32, height: 32, borderRadius: 16 }} />
                      ))}
                    </Stack>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Sheet>
      </Sheet>
    );
  }

  if (queryError) {
    return (
      <Box sx={{ p: 3 }}>
        <Alert color="danger">
          Failed to load templates. Please try again later.
        </Alert>
      </Box>
    );
  }

  return (
    <Sheet sx={{ p: 3 }}>
      {error && (
        <Alert color="danger" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}
      <Stack direction="row" justifyContent="space-between" alignItems="center" mb={3}>
        <Input
          placeholder="Search templates..."
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          startDecorator={<Search size={18} />}
          sx={{ flex: 1, mr: 2 }}
        />
        <Button startDecorator={<Plus />} onClick={() => handleOpenModal()} sx={{ flexShrink: 0 }}>
          New Template
        </Button>
      </Stack>
      {!filteredTemplates.length ? (
        <Card sx={{ p: 3, textAlign: 'center' }}>
          <Typography level="h4" color="neutral" gutterBottom>
            No templates found
          </Typography>
          <Typography color="neutral">
            Click the "New Template" button to create your first template
          </Typography>
        </Card>
      ) : (
        <Sheet sx={{ maxHeight: 'calc(100vh - 200px)', overflow: 'auto' }}>
          <Table aria-label="annotation templates">
            <thead>
              <tr>
                <th>Name</th>
                <th>Description</th>
                <th>Fields</th>
                <th>Modality</th>
                <th>Default</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredTemplates.map((template) => (
                <tr key={template.id}>
                  <td>{template.name}</td>
                  <td>{template.description}</td>
                  <td>
                    <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                      {template.fields.map((field) => (
                        <Chip
                          key={field.id}
                          variant="soft"
                          color="primary"
                          size="sm"
                          sx={{ mb: 0.5 }}
                        >
                          {field.label} ({field.type})
                        </Chip>
                      ))}
                    </Stack>
                  </td>
                  <td>{template.modality || '-'}</td>
                  <td>{template.is_default ? 'Yes' : 'No'}</td>
                  <td>
                    <Chip
                      variant="soft"
                      color={template.is_active ? 'success' : 'neutral'}
                      size="sm"
                    >
                      {template.is_active ? 'Active' : 'Inactive'}
                    </Chip>
                  </td>
                  <td>
                    <IconButton onClick={() => handleOpenModal(template)} size="sm">
                      <Edit size={16} />
                    </IconButton>
                    <IconButton onClick={() => handleOpenDuplicateModal(template)} size="sm" color="primary" title="Duplicate template">
                      <Copy size={16} />
                    </IconButton>
                    <IconButton onClick={() => { setTemplateToDelete(template); setIsDeleteModalOpen(true); }} size="sm" color="danger">
                      <Trash2 size={16} />
                    </IconButton>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Sheet>
      )}
      <Modal open={isModalOpen} onClose={handleCloseModal}>
        <ModalDialog sx={{ maxHeight: '80vh', overflowY: 'auto', minWidth: '50vw' }}>
          <ModalClose />
          <Typography level="h4" mb={2}>
            {editingTemplate ? 'Edit Template' : 'New Template'}
          </Typography>
          <form onSubmit={handleSubmit}>
            <Stack spacing={2}>
              <FormControl required error={!!error && !formData.name.trim()}>
                <FormLabel>Template Name</FormLabel>
                <Input
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  autoFocus
                />
              </FormControl>
              <FormControl>
                <FormLabel>Description</FormLabel>
                <Textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  minRows={2}
                />
              </FormControl>
              <FormControl required error={!!error && !formData.modality}>
                <FormLabel>Modality</FormLabel>
                <Select
                  value={formData.modality || ''}
                  onChange={handleModalityChange}
                  placeholder="Select modality"
                >
                  <Option value="text">Text</Option>
                  <Option value="audio">Audio</Option>
                  <Option value="visual">Visual</Option>
                </Select>
              </FormControl>
              <FormControl orientation="horizontal" sx={{ alignItems: 'center' }}>
                <FormLabel>Set Default</FormLabel>
                <input
                  type="checkbox"
                  checked={!!formData.is_default}
                  onChange={e => setFormData({ ...formData, is_default: e.target.checked })}
                  style={{ marginLeft: 8 }}
                />
              </FormControl>
              <Typography level="title-lg" mt={2}>
                Fields
              </Typography>
              {formData.fields.map((field) => (
                <Card key={field.id} variant="outlined" sx={{ mb: 1 }}>
                  <Stack direction="row" spacing={2} alignItems="center">
                    {!isDefaultRequiredField(field.id) && (
                      <IconButton onClick={() => toggleCollapseField(field.id)} size="sm" variant="plain">
                        {collapsedFields[field.id] ? <ChevronRight size={18} /> : <ChevronDown size={18} />}
                      </IconButton>
                    )}
                    <Typography sx={{ minWidth: 0, flex: 1 }} noWrap>
                      <b>{field.label || <i>Untitled</i>}</b> <span style={{ color: '#888' }}>({field.type})</span>
                      {isDefaultRequiredField(field.id) && (
                        <Chip size="sm" color="primary" variant="soft" sx={{ ml: 1 }}>
                          Required
                        </Chip>
                      )}
                    </Typography>
                    {!isDefaultRequiredField(field.id) && (
                      <IconButton 
                        color="danger" 
                        onClick={() => handleRemoveField(field.id)} 
                        disabled={formData.fields.length === 1}
                        title="Remove field"
                      >
                        <Trash2 size={16} />
                      </IconButton>
                    )}
                  </Stack>
                  {!collapsedFields[field.id] && (
                    <Box sx={{ mt: 2 }}>
                      <Stack direction="row" spacing={2} alignItems="center">
                        <FormControl required error={!!error && !field.label.trim() || duplicateLabelIds.includes(field.id)} sx={{ flex: 1 }}>
                          <FormLabel>Label</FormLabel>
                          <Input
                            value={field.label}
                            onChange={(e) => handleFieldChange(field.id, 'label', e.target.value)}
                          />
                          {duplicateLabelIds.includes(field.id) && (
                            <Typography color="danger" level="body-sm">Field name must be unique</Typography>
                          )}
                        </FormControl>
                        <FormControl sx={{ width: 240 }}>
                          <FormLabel>Type</FormLabel>
                          <Select
                            value={field.type}
                            onChange={(_, value) => handleFieldChange(field.id, 'type', value)}
                          >
                            <Option value="text">Text</Option>
                            <Option value="checkbox">Checkbox</Option>
                            <Option value="select">Select</Option>
                          </Select>
                        </FormControl>
                      </Stack>
                      {field.type === 'select' && (
                        <FormControl sx={{ mt: 1 }}>
                          <FormLabel>Options</FormLabel>
                          <Stack spacing={1}>
                            {field.options?.map((option, index) => (
                              <Stack key={index} direction="row" spacing={1}>
                                <Input
                                  value={option}
                                  onChange={(e) => handleOptionChange(field.id, index, e.target.value)}
                                  placeholder="Enter option"
                                />
                                <IconButton
                                  color="danger"
                                  onClick={() => handleRemoveOption(field.id, index)}
                                  disabled={field.options?.length === 1}
                                >
                                  <Trash2 size={16} />
                                </IconButton>
                              </Stack>
                            ))}
                            <Button
                              size="sm"
                              variant="outlined"
                              startDecorator={<Plus />}
                              onClick={() => handleAddOption(field.id)}
                            >
                              Add Option
                            </Button>
                          </Stack>
                        </FormControl>
                      )}
                      {field.type === 'checkbox' && (
                        <FormControl sx={{ width: 180, mt: 1 }}>
                          <FormLabel>Default Value</FormLabel>
                          <Select
                            value={field.defaultValue ? 'true' : 'false'}
                            onChange={(_, value) => handleFieldChange(field.id, 'defaultValue', value === 'true')}
                          >
                            <Option value="true">True</Option>
                            <Option value="false">False</Option>
                          </Select>
                        </FormControl>
                      )}
                      {field.type === 'text' && (
                        <FormControl sx={{ mt: 1 }}>
                          <FormLabel>Default Value</FormLabel>
                          <Input
                            value={typeof field.defaultValue === 'string' ? field.defaultValue : ''}
                            onChange={(e) => handleFieldChange(field.id, 'defaultValue', e.target.value)}
                            placeholder="Enter default value"
                          />
                        </FormControl>
                      )}
                    </Box>
                  )}
                </Card>
              ))}
              <Button size="sm" variant="outlined" startDecorator={<Plus />} onClick={handleAddField} sx={{ mt: 1 }}>
                Add Field
              </Button>
              <Stack direction="row" justifyContent="flex-end" spacing={2} mt={2}>
                <Button variant="plain" color="neutral" onClick={handleCloseModal}>
                  Cancel
                </Button>
                <Button type="submit" loading={createMutation.isPending || updateMutation.isPending}>
                  {editingTemplate ? 'Update' : 'Create'}
                </Button>
              </Stack>
            </Stack>
          </form>
        </ModalDialog>
      </Modal>
      <Modal open={isDuplicateModalOpen} onClose={handleCloseDuplicateModal}>
        <ModalDialog>
          <ModalClose />
          <Typography level="h4" mb={2}>Duplicate Template</Typography>
          <Typography mb={2}>
            Are you sure you want to duplicate the template <b>{templateToDuplicate?.name}</b>?
          </Typography>
          <Stack direction="row" justifyContent="flex-end" spacing={2} mt={2}>
            <Button variant="plain" color="neutral" onClick={handleCloseDuplicateModal} disabled={duplicateMutation.isPending || isLoadingUsers}>
              Cancel
            </Button>
            <Button onClick={handleConfirmDuplicate} loading={duplicateMutation.isPending || isLoadingUsers} color="primary" disabled={isLoadingUsers || !users || users.length === 0}>
              Duplicate
            </Button>
          </Stack>
        </ModalDialog>
      </Modal>
      <Modal open={isDeleteModalOpen} onClose={handleCloseDeleteModal}>
        <ModalDialog>
          <ModalClose />
          <Typography level="h4" mb={2}>Delete Template</Typography>
          <Typography mb={2}>
            Are you sure you want to delete the template <b>{templateToDelete?.name}</b>? This action cannot be undone.
          </Typography>
          <Stack direction="row" justifyContent="flex-end" spacing={2} mt={2}>
            <Button variant="plain" color="neutral" onClick={handleCloseDeleteModal} disabled={deleteMutation.isPending}>
              Cancel
            </Button>
            <Button onClick={handleConfirmDelete} loading={deleteMutation.isPending} color="danger">
              Delete
            </Button>
          </Stack>
        </ModalDialog>
      </Modal>
    </Sheet>
  );
} 