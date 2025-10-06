import React, { useState, useMemo, useRef } from 'react';
import {
  Sheet,
  Input,
  Select,
  Button,
  CircularProgress,
  Alert,
  Stack,
  Option,
  IconButton,
  Menu,
  MenuItem,
  Checkbox,
  Dropdown,
  MenuButton,
  Modal,
  Typography,
  Tooltip,
  ModalDialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Box,
  Link,
  Snackbar,
  Chip,
  Table,
} from '@mui/joy';
import { Search, CheckCircle, Filter, X, Trash2, MoreVertical, AlertTriangle, Edit3, BrushCleaning, FilterX } from 'lucide-react';
import { XCircle, RefreshCw, Database, Eye, UserCheck, ThumbsUp, RotateCcw, UserX } from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { getUsersForAssignee } from '../../api/user';
import type { Template } from '@shared/schema';
import { DATASET_STATUS_LABELS, DATASET_STATUS_OPTIONS, FILTERABLE_FIELDS } from '../../../../shared/constants';
import DatasetViewerFocus from './DatasetViewerFocus';
import DatasetFilter from '../dataset/DatasetFilter';
import DatasetStatCard from '../dataset/DatasetStatCard';
import { DatasetStats, DatasetDetails } from '../../api/dataset';
import { usePermittedDatasetStatuses } from '../../hooks/usePermittedDatasetStatuses';
import type { User } from '../../../../shared/schema';
import ImagePreviewModal from './ImagePreviewModal';
import { usePermissions } from '@/hooks/usePermissions';
import { bulkUpdate, bulkDeleteQuestions } from '../../api/dataset';
import CleanUpWizard from './CleanUpWizard';


const truncateText = (text: string | null | undefined, maxLength: number): string => {
  if (!text) return '';
  if (text.length <= maxLength) {
    return text;
  }
  return text.substring(0, maxLength) + '...';
};

export interface Dataset {
  id: string;
  pipeline_run_id: string;
  assignee: string;
  status: string;
  created_at: string;
  updated_at: string;
  updated_by: string;
  not_usable: boolean;
  [key: string]: any;
}

export interface BatchData {
  page: number;
  page_size: number;
  total_rows: number;
  total_pages: number;
  data: Dataset[];
}

interface DatasetViewerProps {
  details?: DatasetDetails;
  stats?: DatasetStats;
  template?: Template;
  data: BatchData | null;
  loading: boolean;
  statusOptions: string[];
  onSave: (record: Dataset) => Promise<void>;
  onUpdate: (record: Dataset, field: string, value: string | boolean) => void;
  open: boolean;
  onClose: () => void;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  onFilterChange: (filters: { [key: string]: any }) => void;
  filters: { [key: string]: any };
  refreshListAndStats?: () => void;
  currentUser?: User | null;
}

const PAGE_SIZE_OPTIONS = [20, 50, 100];

const displayText = (text: any): string => {
  if (text === null || typeof text === 'undefined' || String(text).toLowerCase() === 'none') {
    return '-';
  }
  return String(text);
};

const StatusFilter = ({ 
  selected, 
  onChange, 
  statusOptions 
}: { 
  selected: string[];
  onChange: (values: string[]) => void;
  statusOptions: string[];
}) => {
  // Transform status options to match FilterOption interface
  const allOptions = useMemo(() => {
    return statusOptions.map(status => ({
      id: status,
      label: (DATASET_STATUS_LABELS as Record<string, string>)[status] || status,
      sublabel: '',
    }));
  }, [statusOptions]);

  return (
    <DatasetFilter
      options={allOptions}
      selected={selected}
      onChange={onChange}
      placeholder="Search statuses..."
      title="Filter by Status"
      icon={<Filter size={16} />}
      showClearButton={true}
      showApplyCancel={true}
    />
  );
};

// Generic field filter for any text field in the dataset
const FieldFilter = ({
  selected,
  onChange,
  fieldName,
  fieldLabel,
  data
}: {
  selected: string[];
  onChange: (values: string[]) => void;
  fieldName: string;
  fieldLabel: string;
  data: Dataset[];
}) => {
  // Extract unique values from the data for this field
  const allOptions = useMemo(() => {
    const uniqueValues = new Set<string>();
    data.forEach(item => {
      const value = item[fieldName as keyof Dataset];
      if (value && typeof value === 'string' && value.trim()) {
        uniqueValues.add(value);
      }
    });
    
    // Convert to options array and sort
    return Array.from(uniqueValues)
      .sort((a, b) => a.localeCompare(b))
      .map(value => ({
        id: value,
        label: value,
        sublabel: '',
      }));
  }, [data, fieldName]);

  // Always show the filter, even if there are no options on the current page
  // This allows users to clear existing filters or see that filtering is available
  return (
    <DatasetFilter
      options={allOptions}
      selected={selected}
      onChange={onChange}
      placeholder={`Search ${fieldLabel.toLowerCase()}...`}
      title={`Filter by ${fieldLabel}`}
      icon={<Filter size={16} />}
      showClearButton={true}
      showApplyCancel={true}
    />
  );
};

const Pagination = ({
  currentPage,
  totalPages,
  onPageChange
}: {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}) => {
  const pages = useMemo(() => {
    const items: (number | string)[] = [];
    const maxVisible = 7; // Show max 7 page buttons
    const halfVisible = Math.floor(maxVisible / 2);

    if (totalPages <= maxVisible) {
      // Show all pages if total is less than maxVisible
      for (let i = 1; i <= totalPages; i++) items.push(i);
    } else {
      // Always show first page
      items.push(1);
      
      if (currentPage > halfVisible + 2) {
        items.push('...');
      }

      // Calculate range around current page
      let start = Math.max(2, currentPage - halfVisible);
      let end = Math.min(totalPages - 1, currentPage + halfVisible);

      // Adjust range if at edges
      if (currentPage <= halfVisible + 2) {
        end = maxVisible - 1;
      } else if (currentPage >= totalPages - halfVisible - 1) {
        start = totalPages - maxVisible + 2;
      }

      // Add range
      for (let i = start; i <= end; i++) {
        items.push(i);
      }

      if (currentPage < totalPages - halfVisible - 1) {
        items.push('...');
      }

      // Always show last page
      if (totalPages > 1) items.push(totalPages);
    }

    return items;
  }, [currentPage, totalPages]);

  return (
    <Stack direction="row" spacing={1}>
      {pages.map((page, index) => 
        typeof page === 'string' ? (
          <span key={`ellipsis-${index}`} style={{ alignSelf: 'center' }}>{page}</span>
        ) : (
          <Button
            key={page}
            size="sm"
            variant={currentPage === page ? 'solid' : 'outlined'}
            color={currentPage === page ? 'primary' : 'neutral'}
            onClick={() => onPageChange(page)}
          >
            {page}
          </Button>
        )
      )}
    </Stack>
  );
};

const ColumnHeader = ({ width, label, icon }: { width: number, label: string, icon?: React.ReactNode }) => (
  <th style={{ width }}>
    <Tooltip title={label} variant="soft" placement="top">
      <span style={{ 
        display: 'block',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
        textAlign: 'center',
      }}>
        {icon ? icon : label}
      </span>
    </Tooltip>
  </th>
);

interface DeleteConfirmationProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  recordId: string;
}

const DeleteConfirmation: React.FC<DeleteConfirmationProps> = ({
  open,
  onClose,
  onConfirm,
  recordId,
}) => (
  <Modal open={open} onClose={onClose}>
    <ModalDialog variant="outlined" role="alertdialog">
      <DialogTitle>Confirm Deletion</DialogTitle>
      <DialogContent>
        Are you sure you want to delete record #{recordId}? This action cannot be undone.
      </DialogContent>
      <DialogActions>
        <Button
          variant="plain"
          color="neutral"
          onClick={onClose}
        >
          Cancel
        </Button>
        <Button
          variant="solid"
          color="danger"
          onClick={onConfirm}
        >
          Delete
        </Button>
      </DialogActions>
    </ModalDialog>
  </Modal>
);

const AssigneeFilter = ({
  selected,
  onChange,
  users
}: {
  selected: string[];
  onChange: (values: string[]) => void;
  users: User[];
}) => {
  // Create special "No assignee" option
  const noAssigneeOption = { 
    id: 'None', 
    label: 'No assignee', 
    sublabel: '',
    name: 'No assignee',
    username: ''
  };
  
  // Sort users alphabetically and add "No assignee" option
  const allOptions = useMemo(() => {
    const sorted = [...users].sort((a, b) => 
      a.name.localeCompare(b.name)
    );
    return [
      noAssigneeOption, 
      ...sorted.map(user => ({
        ...user,
        id: user.id,
        label: user.name,
        sublabel: `@${user.username}`
      }))
    ];
  }, [users]);

  return (
    <DatasetFilter
      options={allOptions}
      selected={selected}
      onChange={onChange}
      placeholder="Search assignees..."
      title="Filter by Assignee"
      icon={<Filter size={16} />}
      showClearButton={true}
      showApplyCancel={true}
    />
  );
};

const ReviewerFilter = ({
  selected,
  onChange,
  users
}: {
  selected: string[];
  onChange: (values: string[]) => void;
  users: User[];
}) => {
  // Create special "No reviewer" option
  const noReviewerOption = { 
    id: 'None', 
    label: 'No reviewer', 
    sublabel: '',
    name: 'No reviewer',
    username: ''
  };
  
  // Sort users alphabetically and add "No reviewer" option
  const allOptions = useMemo(() => {
    const sorted = [...users].sort((a, b) => 
      a.name.localeCompare(b.name)
    );
    return [
      noReviewerOption, 
      ...sorted.map(user => ({
        ...user,
        id: user.id,
        label: user.name,
        sublabel: `@${user.username}`
      }))
    ];
  }, [users]);

  return (
    <DatasetFilter
      options={allOptions}
      selected={selected}
      onChange={onChange}
      placeholder="Search reviewers..."
      title="Filter by Reviewer"
      icon={<Filter size={16} />}
      showClearButton={true}
      showApplyCancel={true}
    />
  );
};

// Mapping of modality to column definitions
const MODALITY_COLUMNS: Record<string, Array<{ label: string, field: string, width: number }>> = {
  text: [
    { label: 'ID', field: 'id', width: 200 },
    { label: 'Question', field: 'question', width: 300 },
    { label: 'Answer', field: 'answer', width: 300 },
    { label: 'Domain', field: 'domain', width: 200 },
    { label: 'Task', field: 'task', width: 300 },
    { label: 'Reason', field: 'reason', width: 300 },
    { label: 'Reviewer', field: 'reviewer', width: 200 },
    { label: 'Assignee', field: 'assignee', width: 200 },
    { label: 'Status', field: 'status', width: 200 },
  ],
  audio: [
    { label: 'ID', field: 'id', width: 200 },
    { label: 'Domain', field: 'domain', width: 200 },
    { label: 'Audio', field: 'audio_url', width: 200 },
    { label: 'Transcript', field: 'transcript', width: 200 },
    { label: 'Reviewer', field: 'reviewer', width: 200 },
    { label: 'Assignee', field: 'assignee', width: 200 },
    { label: 'Status', field: 'status', width: 200 },
  ],
  visual: [
    { label: 'ID', field: 'id', width: 200 },
    { label: 'Image', field: 'image', width: 200 },
    { label: 'Text', field: 'text', width: 300 },
    { label: 'Year', field: 'year_level', width: 200 },
    { label: 'Subject', field: 'subject', width: 200 },
    { label: 'Reviewer', field: 'reviewer', width: 200 },
    { label: 'Assignee', field: 'assignee', width: 200 },
    { label: 'Status', field: 'status', width: 200 },
  ],
};

const DatasetViewer: React.FC<DatasetViewerProps> = ({
  details,
  stats,
  template,
  data,
  loading,
  statusOptions: _statusOptions,
  onSave,
  onUpdate,
  open,
  onClose,
  onPageChange,
  onPageSizeChange,
  onFilterChange,
  filters,
  refreshListAndStats,
  currentUser,
}) => {
  // Extract values from details prop
  const batchId = details?.id || '';
  const currentTemplate = template || null;
  const batchStatus = details?.status;
  const modality = (details?.modality || 'text') as 'text' | 'audio' | 'visual';
  
  const tableContainerRef = useRef<HTMLDivElement>(null);
  const [deleteRecord, setDeleteRecord] = useState<string | null>(null);
  // Refactored modal state
  const [modalIndex, setModalIndex] = useState<number>(0);
  const [modalPage, setModalPage] = useState<number>(1);
  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [loadingNextPage, setLoadingNextPage] = useState(false);
  const [modalNavDirection, setModalNavDirection] = useState<'next' | 'prev' | null>(null);
  const [snackbarOpen, setSnackbarOpen] = useState(false);
  const [snackbarMessage, setSnackbarMessage] = useState('');
  const permittedStatuses = usePermittedDatasetStatuses();
  const [imageModalOpen, setImageModalOpen] = useState(false);
  const [imageModalFile, setImageModalFile] = useState<string | null>(null);
  // Bulk selection state
  const [selectedRows, setSelectedRows] = useState<string[]>([]);
  const [isBulkUpdating, setIsBulkUpdating] = useState(false);
  const [bulkUpdateError, setBulkUpdateError] = useState<string | null>(null);
  
  // Bulk update modal state
  const [bulkUpdateModalOpen, setBulkUpdateModalOpen] = useState(false);
  const [bulkUpdateAssignee, setBulkUpdateAssignee] = useState<string>('');
  const [bulkUpdateReviewer, setBulkUpdateReviewer] = useState<string>('');
  const [bulkUpdateStatus, setBulkUpdateStatus] = useState<string>('');
  
  // Bulk delete state
  const [bulkDeleteModalOpen, setBulkDeleteModalOpen] = useState(false);
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);
  const [bulkDeleteError, setBulkDeleteError] = useState<string | null>(null);
  
  // Clean up wizard state
  const [cleanUpModalOpen, setCleanUpModalOpen] = useState(false);

  const { hasPermission } = usePermissions();
  const queryClient = useQueryClient();

  // Fetch users for assignee selection
  const { data: users, isLoading: isLoadingUsers, error: usersError } = useQuery({
    queryKey: ['users', 'assignee'],
    queryFn: getUsersForAssignee,
    enabled: open, // Only fetch when modal is open
  });

  // Helper function to get user name by ID
  const getUserNameById = (userId: string): string => {
    if (!users || !userId || typeof userId == "object") return '';
    const user = users.find((u: User) => u.id === userId);
    return user ? user.name : userId;
  };

  // Use stats from props instead of fetching separately
  const isLoadingStats = false; // Stats are provided via props

  // Data is already paginated and filtered by the server.
  // The `data.data` is the final data to be displayed.
  const paginatedData = useMemo(() => {
    return data?.data || [];
  }, [data?.data]);

  const handlePageChange = (page: number) => {
    onPageChange(page);
  };

  const handlePageSizeChange = (size: number) => {
    onPageSizeChange(size);
    // Scroll to top of table container
    if (tableContainerRef.current) {
      tableContainerRef.current.scrollTop = 0;
    }
  };

  // Handler for delete confirmation
  const handleDeleteClick = (recordId: string) => {
    setDeleteRecord(recordId);
  };

  const handleDeleteConfirm = async () => {
    if (!deleteRecord) return;
    
    try {
      const result = await bulkDeleteQuestions(batchId, [deleteRecord]);
      
      if (result.success) {
        // Refresh the data to reflect the deletion
        queryClient.invalidateQueries({
          queryKey: ['dataset', 'batch', batchId]
        });
        
        // Refresh stats
        queryClient.invalidateQueries({
          queryKey: ['dataset', 'batch-stats', batchId, filters, currentUser?.id]
        });
        
        // Show success message
        setSnackbarMessage(`Successfully deleted ${result.deleted_count} question(s)`);
        setSnackbarOpen(true);
      }
    } catch (error) {
      console.error('Error deleting question:', error);
      setSnackbarMessage('Failed to delete question');
      setSnackbarOpen(true);
    } finally {
      setDeleteRecord(null);
    }
  };

  const handleDeleteCancel = () => {
    setDeleteRecord(null);
  };

  // Update the onUpdate handler to track changes
  const handleUpdate = (record: Dataset, field: string, value: string | boolean) => {
    setHasUnsavedChanges(true);
    onUpdate(record, field, value);
  };

  // Derive the current question for the modal
  const modalQuestion = data?.data[modalIndex] || null;
  // Calculate the global index for the indicator
  const globalDisplayIndex = ((data?.page || 1) - 1) * (data?.page_size || 1) + modalIndex + 1;

  // Open modal to a specific question
  const handleQuestionClick = (record: Dataset) => {
    if (!data) return;
    const idx = data.data.findIndex(a => a.id === record.id);
    setModalPage(data.page);
    setModalIndex(idx);
    setModalOpen(true);
  };

  // Close modal
  const handleQuestionModalClose = () => {
    setModalOpen(false);
    // Only invalidate the specific queries we need after annotation changes
    queryClient.invalidateQueries({
      queryKey: ['dataset', 'batch-stats', batchId, filters, currentUser?.id]
    });
    // Refresh the data view to reflect any changes
    queryClient.invalidateQueries({
      queryKey: ['dataset', 'batch', batchId]
    });
  };

  // Modal navigation logic
  const handleModalNext = () => {
    if (!data) return;
    if (modalIndex < data.data.length - 1) {
      setModalIndex(modalIndex + 1);
    } else if (data.page < data.total_pages) {
      setModalPage(data.page + 1);
      setLoadingNextPage(true);
      setModalNavDirection('next');
      onPageChange(data.page + 1);
    }
  };

  const handleModalPrevious = () => {
    if (!data) return;
    if (modalIndex > 0) {
      setModalIndex(modalIndex - 1);
    } else if (data.page > 1) {
      setModalPage(data.page - 1);
      setLoadingNextPage(true);
      setModalNavDirection('prev');
      onPageChange(data.page - 1);
    }
  };

  // When new data arrives after page change, set modalIndex based on navigation direction
  React.useEffect(() => {
    if (
      loadingNextPage &&
      data &&
      data.data.length > 0 &&
      data.page === modalPage // Ensure the loaded data is for the intended page
    ) {
      if (modalNavDirection === 'next') {
        setModalIndex(0);
      } else if (modalNavDirection === 'prev') {
        setModalIndex(data.data.length - 1);
      } else {
        setModalIndex(0);
      }
      setLoadingNextPage(false);
      setModalNavDirection(null);
    }
  }, [data, loadingNextPage, modalNavDirection, modalPage]);

  // Removed handleQuestionSave since DatasetViewerFocus now saves directly to backend

  const handleStatusFilterChange = (statuses: string[]) => {
    onFilterChange({ ...filters, status: statuses });
  };

  const handleAssigneeFilterChange = (assignees: string[]) => {
    onFilterChange({ ...filters, assignee: assignees });
  };

  const handleReviewerFilterChange = (reviewers: string[]) => {
    onFilterChange({ ...filters, reviewer: reviewers });
  };

  // Generic handler for field filters
  const handleFieldFilterChange = (fieldName: string, values: string[]) => {
    onFilterChange({ ...filters, [fieldName]: values });
  };

  const handleIdClick = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    navigator.clipboard.writeText(id);
    setSnackbarMessage(`${id} copied!`);
    setSnackbarOpen(true);
  };

  const handleStatClick = (status: string) => {
    const currentStatuses = filters.status || [];
    const newStatuses = currentStatuses.includes(status)
      ? currentStatuses.filter((s: string) => s !== status)
      : [...currentStatuses, status];

    onFilterChange({
      ...filters,
      status: newStatuses,
    });
  };

  // Handler to open image modal
  const handleFileClick = (e: React.MouseEvent, batchId: string, file: string) => {
    e.stopPropagation();
    setImageModalFile(file);
    setImageModalOpen(true);
  };

  // Handler for selecting/deselecting a row
  const handleRowSelect = (id: string, checked: boolean) => {
    setSelectedRows(prev =>
      checked ? [...prev, id] : prev.filter(rowId => rowId !== id)
    );
  };

  // Handler for select all
  const handleSelectAll = (checked: boolean) => {
    if (checked && data?.data) {
      setSelectedRows(data.data.map(q => q.id));
    } else {
      setSelectedRows([]);
    }
  };

  const modalContent = () => {
    const totalPages = data?.total_pages || 0;

    // Get the columns for the current modality
    const modalityColumns: { label: string; field: string; width: number }[] = MODALITY_COLUMNS[modality] || MODALITY_COLUMNS['text'];
                    
    return (
      <Box sx={{ position: 'relative' }}>
        {loading && (
          <Sheet
            sx={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: 'rgba(255, 255, 255, 0.5)',
              zIndex: 10,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <CircularProgress />
          </Sheet>
        )}
        <Stack spacing={1.5}>
          <Box>
            {isLoadingStats ? (
              <CircularProgress />
            ) : (
              <>
                <Stack direction="row" alignItems="center" sx={{ mb: 1 }}>
                  <Stack direction="row" alignItems="center" spacing={2}>
                    <Typography level="h4">
                      {details?.run_name} Dataset
                    </Typography>
                    {template?.name && (
                      <Chip variant="soft" color="primary" size="sm">Template: {template?.name}</Chip>
                    )}
                  </Stack>
                  <IconButton 
                    variant="plain" 
                    color="neutral" 
                    onClick={onClose}
                    size="sm"
                    sx={{ ml: 'auto', borderRadius: '50%', p: 1 }}
                  >
                    <X size={24} />
                  </IconButton>
                </Stack>
                <Stack direction="row" spacing={0.5} useFlexGap sx={{ overflowX: 'auto', whiteSpace: 'nowrap', width: '100%' }}>
                  <DatasetStatCard
                    variant="compact"
                    title="Total"
                    value={stats?.total}
                    icon={<Database size={16} />}
                    color="primary"
                  />
                  {hasPermission('annotation.status.unassigned.access') && (
                    <DatasetStatCard
                      variant="compact"
                      title="Unassigned"
                      value={stats?.unassigned}
                      icon={<UserX size={16} />}
                      color="primary"
                    />
                  )}
                  <DatasetStatCard
                    variant="compact"
                    title={DATASET_STATUS_LABELS.not_started}
                    value={stats?.not_started}
                    icon={<XCircle size={16} />}
                    color="danger"
                    statusKey="not_started"
                    onClick={handleStatClick}
                    isSelected={filters.status?.includes('not_started')}
                  />
                  <DatasetStatCard
                    variant="compact"
                    title={DATASET_STATUS_LABELS.in_progress}
                    value={stats?.in_progress}
                    icon={<RefreshCw size={16}/>}
                    color="warning"
                    statusKey="in_progress"
                    onClick={handleStatClick}
                    isSelected={filters.status?.includes('in_progress')}
                  />
                  <DatasetStatCard
                    variant="compact"
                    title={DATASET_STATUS_LABELS.annotation_complete}
                    value={stats?.annotation_complete}
                    icon={<UserCheck size={16} />}
                    color="success"
                    statusKey="annotation_complete"
                    onClick={handleStatClick}
                    isSelected={filters.status?.includes('annotation_complete')}
                  />
                  <DatasetStatCard
                    variant="compact"
                    title={DATASET_STATUS_LABELS.ready_for_qa}
                    value={stats?.ready_for_qa}
                    icon={<Eye size={16} />}
                    color="warning"
                    statusKey="ready_for_qa"
                    onClick={handleStatClick}
                    isSelected={filters.status?.includes('ready_for_qa')}
                  />
                  <DatasetStatCard
                    variant="compact"
                    title={DATASET_STATUS_LABELS.qa_approve}
                    value={stats?.qa_approve}
                    icon={<ThumbsUp size={16} />}
                    color="success"
                    statusKey="qa_approve"
                    onClick={handleStatClick}
                    isSelected={filters.status?.includes('qa_approve')}
                  />
                  <DatasetStatCard
                    variant="compact"
                    title={DATASET_STATUS_LABELS.rework}
                    value={stats?.rework}
                    icon={<RotateCcw size={16} />}
                    color="danger"
                    statusKey="rework"
                    onClick={handleStatClick}
                    isSelected={filters.status?.includes('rework')}
                  />
                </Stack>
              </>
            )}
          </Box>

          {/* Unified toolbar row: search, bulk update, template info */}
          <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 2, flexWrap: 'wrap' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flex: 1, minWidth: 200 }}>
              <Input
                sx={{ flex: 1 }}
                placeholder="Search data..."
                startDecorator={<Search size={20} />}
                value={filters.search || ''}
                onChange={(e) => {
                  onFilterChange({ ...filters, search: e.target.value });
                }}
              />
            </Box>
            <Tooltip title="Clear all filters">
              <IconButton
                variant="soft"
                color="primary"
                size="sm"
                disabled={!Object.keys(filters).some(key => {
                  const value = filters[key];
                  return value && (
                    (typeof value === 'string' && value.length > 0) ||
                    (Array.isArray(value) && value.length > 0)
                  );
                })}
                onClick={() => {
                  onFilterChange({});
                }}
              >
                <FilterX size={16} />
              </IconButton>
            </Tooltip>
            {hasPermission('dataset.annotators.bulkassign') && (
              <Tooltip title="Update">
                <IconButton
                  variant="soft"
                  color="success"
                  disabled={selectedRows.length === 0}
                  onClick={() => setBulkUpdateModalOpen(true)}
                >
                  <Edit3 size={16} />
                </IconButton>
              </Tooltip>
            )}
            {hasPermission('dataset.annotators.bulkassign') && (
              <Tooltip title="Delete">
                <IconButton
                  variant="soft"
                  color="danger"
                  disabled={selectedRows.length === 0}
                  onClick={() => setBulkDeleteModalOpen(true)}
                >
                  <Trash2 size={16} />
                </IconButton>
              </Tooltip>
            )}
            {hasPermission('dataset.annotators.bulkassign') && (
              <Tooltip title="Clean Up">
                <IconButton
                  variant="soft"
                  color="warning"
                  onClick={() => setCleanUpModalOpen(true)}
                >
                  <BrushCleaning size={16} />
                </IconButton>
              </Tooltip>
            )}
          </Stack>

          <Sheet
            ref={tableContainerRef}
            variant="outlined"
            sx={{
              height: 'calc(100vh - 315px)',
              overflow: 'auto',
              borderRadius: 'md',
              '--Table-headerBackground': 'var(--joy-palette-background-level1)',
            }}
          >
            <Table
              borderAxis="both"
              stickyHeader
              hoverRow
              sx={{
                '& tr > *:first-child': { pl: 2, wordBreak: 'break-all' },
                '& tr > *:last-child': { pr: 2 },
                '& th': {
                  backgroundColor: 'var(--Table-headerBackground)',
                  py: 1.5,
                },
              }}
            >
              <thead>
                <tr>
                  <th style={{ width: 54 }}>
                    <Checkbox
                      checked={!!(data?.data && selectedRows.length === data.data.length)}
                      indeterminate={selectedRows.length > 0 && data?.data && selectedRows.length < data.data.length}
                      onChange={e => handleSelectAll(e.target.checked)}
                      onClick={e => e.stopPropagation()}
                    />
                  </th>
                  {modalityColumns.map((col: { label: string; field: string; width: number }) => {
                    if (col.field === 'assignee') {
                      return (
                        <th
                          key={col.field}
                          style={{
                            width: col.width,
                            verticalAlign: 'top',
                            position: 'sticky',
                            top: 0,
                            background: 'var(--Table-headerBackground, #fff)',
                            zIndex: 2,
                          }}
                        >
                          <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1}>
                            <span>{col.label}</span>
                            {users && (
                              <AssigneeFilter selected={filters.assignee || []} onChange={handleAssigneeFilterChange} users={users} />
                            )}
                          </Stack>
                        </th>
                      );
                    }
                    if (col.field === 'reviewer') {
                      return (
                        <th
                          key={col.field}
                          style={{
                            width: col.width,
                            verticalAlign: 'top',
                            position: 'sticky',
                            top: 0,
                            background: 'var(--Table-headerBackground, #fff)',
                            zIndex: 2,
                          }}
                        >
                          <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1}>
                            <span>{col.label}</span>
                            {users && (
                              <ReviewerFilter selected={filters.reviewer || []} onChange={handleReviewerFilterChange} users={users} />
                            )}
                          </Stack>
                        </th>
                      );
                    }
                    if (col.field === 'status') {
                      return (
                        <th
                          key={col.field}
                          style={{
                            width: col.width,
                            verticalAlign: 'top',
                            position: 'sticky',
                            top: 0,
                            background: 'var(--Table-headerBackground, #fff)',
                            zIndex: 2,
                          }}
                        >
                          <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1}>
                            <span>{col.label}</span>
                            <StatusFilter selected={filters.status || []} onChange={handleStatusFilterChange} statusOptions={permittedStatuses} />
                          </Stack>
                        </th>
                      );
                    }
                    if (FILTERABLE_FIELDS.includes(col.field) && data) {
                      return (
                        <th
                          key={col.field}
                          style={{
                            width: col.width,
                            verticalAlign: 'top',
                            position: 'sticky',
                            top: 0,
                            background: 'var(--Table-headerBackground, #fff)',
                            zIndex: 2,
                          }}
                        >
                          <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1}>
                            <span>{col.label}</span>
                            <FieldFilter 
                              selected={filters[col.field] || []} 
                              onChange={(values) => handleFieldFilterChange(col.field, values)} 
                              fieldName={col.field}
                              fieldLabel={col.label}
                              data={data.data}
                            />
                          </Stack>
                        </th>
                      );
                    }
                    return <ColumnHeader key={col.field} width={col.width} label={col.label} />;
                  })}
                  {currentTemplate?.fields.filter((field) => {
                    const isAssigneeField = field.label.toLowerCase() === 'assignee' || field.id.toLowerCase() === 'assignee';
                    const isStatusField = field.label.toLowerCase() === 'status' || field.id.toLowerCase() === 'status';
                    return !isAssigneeField && !isStatusField;
                  }).map((field) => {
                    return (
                      <ColumnHeader 
                        key={field.id} 
                        width={field.type === 'checkbox' ? 100 : 300} 
                        label={field.label} 
                      />
                    );
                  })}
                  <ColumnHeader width={50} label="Actions" icon={<MoreVertical size={16} />} />
                </tr>
              </thead>
              <tbody>
                {paginatedData.map((record) => (
                  <tr
                    key={record.id}
                    onClick={() => handleQuestionClick(record)}
                    style={{ cursor: 'pointer' }}
                  >
                    <td style={{ width: 54 }}>
                      <Checkbox
                        checked={selectedRows.includes(record.id)}
                        onChange={e => handleRowSelect(record.id, e.target.checked)}
                        onClick={e => e.stopPropagation()}
                      />
                    </td>
                    {modalityColumns.map((col: { label: string; field: string; width: number }) => (
                      <td key={col.field} style={{ 
                        maxWidth: col.width || 200,
                        wordBreak: 'break-word',
                        overflowWrap: 'break-word',
                        whiteSpace: 'normal'
                      }}>
                        {col.field === 'id' ? (
                          <Link onClick={(e) => handleIdClick(e, record.id)} sx={{ cursor: 'pointer' }}>
                            {record.id}
                          </Link>
                        ) : col.field === 'image' && record[col.field] ? (
                            <Link
                              onClick={(e) => handleFileClick(e, batchId, record[col.field])}
                              sx={{ cursor: 'pointer' }}
                              underline="always"
                            >
                              click to preview image
                            </Link>
                        ) : col.field === 'reviewer' && record[col.field] ? (
                          <>{displayText(getUserNameById((record[col.field] || {})))}</>
                        ) : col.field === 'assignee' && record[col.field] ? (
                          <>{displayText(getUserNameById(record[col.field]))}</>
                        ) : col.field === 'status' && record[col.field] ? (
                          <span>{(DATASET_STATUS_LABELS as Record<string, string>)[record[col.field]] || record[col.field]}</span>
                        ) :
                        (
                          <span>{truncateText(record[col.field], col.width <= 200 ? 70 : 100)}</span>
                        )}
                      </td>
                    ))}
                    {currentTemplate?.fields.filter((field) => {
                      const isAssigneeField = field.label.toLowerCase() === 'assignee' || field.id.toLowerCase() === 'assignee';
                      const isStatusField = field.label.toLowerCase() === 'status' || field.id.toLowerCase() === 'status';
                      return !isAssigneeField && !isStatusField;
                    }).map((field) => (
                      <td key={field.id} style={{
                        maxWidth: 300,
                        wordBreak: 'break-word',
                        overflowWrap: 'break-word',
                        whiteSpace: 'normal'
                      }}>
                        {field.type === 'checkbox' ? (
                          <Checkbox
                            readOnly
                            size="sm"
                            checked={(() => {
                              const value = (record || {})[field.id];
                              if (value === undefined || value === null) return false;
                              return String(value).toLowerCase() === 'true';
                            })()}
                            onChange={(e) => handleUpdate(record, field.id, e.target.checked)}
                            sx={{ pointerEvents: 'none' }}
                          />
                        ) : <>{displayText(truncateText(record[field.id], 100))}</>
                        }
                      </td>
                    ))}
                    <td>
                      {hasPermission('dataset.question.delete') && (
                      <IconButton
                        variant="plain"
                        color="neutral"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteClick(record.id);
                        }}
                      >
                        <Trash2 size={16} />
                      </IconButton>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Sheet>

          <Sheet
            variant="outlined"
            sx={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              borderRadius: 'md',
              p: 2,
              minHeight: '60px',
              flexShrink: 0,
            }}
          >
            <Stack direction="row" spacing={1} alignItems="center">
              <Select
                size="sm"
                value={data?.page_size || 20}
                onChange={(_, value) => value && handlePageSizeChange(value as number)}
              >
                {PAGE_SIZE_OPTIONS.map((size) => (
                  <Option key={size} value={size}>
                    {size} / page
                  </Option>
                ))}
              </Select>
              <span>
                {`${( (data?.page || 1) - 1) * (data?.page_size || 0) + 1}-${Math.min((data?.page || 1) * (data?.page_size || 0), data?.total_rows || 0)} of ${data?.total_rows || 0} items`}
              </span>
            </Stack>

              {/* Always show pagination, even when there's only 1 page */}
              {totalPages > 0 && (
                <Pagination
                  currentPage={data?.page || 1}
                  totalPages={totalPages}
                  onPageChange={handlePageChange}
                />
              )}
          </Sheet>

          <DeleteConfirmation
            open={deleteRecord !== null}
            onClose={handleDeleteCancel}
            onConfirm={handleDeleteConfirm}
            recordId={deleteRecord || ''}
          />

          <DatasetViewerFocus
            open={modalOpen}
            onClose={handleQuestionModalClose}
            onUpdate={handleUpdate}
            onNext={handleModalNext}
            onPrevious={handleModalPrevious}
            selectedQuestion={modalQuestion}
            template={currentTemplate || undefined}
            isLastQuestion={data ? (data.page === data.total_pages && modalIndex === data.data.length - 1) : true}
            isFirstQuestion={modalIndex === 0}
            totalQuestions={data?.total_rows || 0}
            currentQuestionIndex={globalDisplayIndex}
            users={users}
            isLoadingUsers={isLoadingUsers}
            statusOptions={permittedStatuses}
            isLoading={loading}
            batchId={batchId}
            batchStatus={batchStatus}
            isPageLoading={loadingNextPage || loading}
            modalNavDirection={modalNavDirection}
            modality={modality}
          />
        </Stack>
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
        {/* Image Preview Modal */}
        <ImagePreviewModal
          open={imageModalOpen && !!imageModalFile}
          onClose={() => setImageModalOpen(false)}
          batchId={batchId}
          file={imageModalFile || ''}
        />
      </Box>
    );
  };

  // --- Bulk Update Modal ---
  return (
    <>
      <Modal
        open={bulkUpdateModalOpen}
        onClose={() => setBulkUpdateModalOpen(false)}
      >
        <ModalDialog>
          <DialogTitle>Bulk Update</DialogTitle>
          <DialogContent>
            <Typography level="body-sm" sx={{ mb: 2 }}>
              Update fields for {selectedRows.length} selected questions.
            </Typography>
            
            <Stack spacing={2}>
              <Box>
                <Typography level="body-sm" sx={{ mb: 1 }}>Assignee:</Typography>
                <Select
                  value={bulkUpdateAssignee}
                  onChange={(_, value) => setBulkUpdateAssignee(value || '')}
                  placeholder="Select assignee (optional)"
                  sx={{ mb: 1 }}
                >
                  <Option value="clear">Clear Assignee (Unassign)</Option>
                  {users && users.map((user: User) => (
                    <Option key={user.id} value={user.id}>
                      {user.name} ({user.username})
                    </Option>
                  ))}
                </Select>
              </Box>
              
              <Box>
                <Typography level="body-sm" sx={{ mb: 1 }}>Reviewer:</Typography>
                <Select
                  value={bulkUpdateReviewer}
                  onChange={(_, value) => setBulkUpdateReviewer(value || '')}
                  placeholder="Select reviewer (optional)"
                  sx={{ mb: 1 }}
                >
                  {users && users.map((user: User) => (
                    <Option key={user.id} value={user.id}>
                      {user.name} ({user.username})
                    </Option>
                  ))}
                </Select>
              </Box>
              
              <Box>
                <Typography level="body-sm" sx={{ mb: 1 }}>Status:</Typography>
                <Select
                  value={bulkUpdateStatus}
                  onChange={(_, value) => setBulkUpdateStatus(value || '')}
                  placeholder="Select status (optional)"
                  sx={{ mb: 1 }}
                >
                  {DATASET_STATUS_OPTIONS.map((status) => (
                    <Option key={status.value} value={status.value}>
                      {status.label}
                    </Option>
                  ))}
                </Select>
              </Box>
            </Stack>
            
            {bulkUpdateError && <Alert color="danger">{bulkUpdateError}</Alert>}
          </DialogContent>
          <DialogActions>
            <Button variant="plain" onClick={() => setBulkUpdateModalOpen(false)} disabled={isBulkUpdating}>Cancel</Button>
            <Button
              variant="solid"
              color="primary"
              loading={isBulkUpdating}
              disabled={selectedRows.length === 0 || (!bulkUpdateAssignee && !bulkUpdateReviewer && !bulkUpdateStatus)}
              onClick={async () => {
                setIsBulkUpdating(true);
                setBulkUpdateError(null);
                try {
                  const updates: any = {};
                  if (bulkUpdateAssignee) {
                    // Handle special "clear" value to unassign
                    if (bulkUpdateAssignee === 'clear') {
                      updates.new_status = 'unassigned'; // This will clear assignee in backend
                    } else {
                      updates.new_assignee = bulkUpdateAssignee;
                    }
                  }
                  if (bulkUpdateReviewer) updates.new_reviewer = bulkUpdateReviewer;
                  if (bulkUpdateStatus) updates.new_status = bulkUpdateStatus;
                  
                  await bulkUpdate(batchId, selectedRows, updates);
                  setBulkUpdateModalOpen(false);
                  setSelectedRows([]);
                  setBulkUpdateAssignee('');
                  setBulkUpdateReviewer('');
                  setBulkUpdateStatus('');
                  // Reset filters to clear any "None" values
                  onFilterChange({});
                  if (refreshListAndStats) refreshListAndStats();
                } catch (e: any) {
                  setBulkUpdateError('Failed to update fields.');
                } finally {
                  setIsBulkUpdating(false);
                }
              }}
            >
              Update
            </Button>
          </DialogActions>
        </ModalDialog>
      </Modal>
      
      {/* Bulk Delete Modal */}
      <Modal
        open={bulkDeleteModalOpen}
        onClose={() => setBulkDeleteModalOpen(false)}
      >
        <ModalDialog>
          <DialogTitle>
            <Typography level="h4" startDecorator={<AlertTriangle />}>
              Confirm Bulk Delete
            </Typography>
          </DialogTitle>
          <DialogContent>
            <Typography level="body-md" sx={{ mb: 2 }}>
              Are you sure you want to delete {selectedRows.length} selected questions?
            </Typography>
            <Alert color="danger" variant="soft">
              This action cannot be undone. All selected questions will be permanently deleted.
            </Alert>
            {bulkDeleteError && (
              <Alert color="danger" sx={{ mt: 2 }}>
                {bulkDeleteError}
              </Alert>
            )}
          </DialogContent>
          <DialogActions>
            <Button 
              variant="plain" 
              onClick={() => setBulkDeleteModalOpen(false)} 
              disabled={isBulkDeleting}
            >
              Cancel
            </Button>
            <Button
              variant="solid"
              color="danger"
              loading={isBulkDeleting}
              disabled={selectedRows.length === 0}
              onClick={async () => {
                setIsBulkDeleting(true);
                setBulkDeleteError(null);
                try {
                  // Delete questions one by one
                  for (const questionId of selectedRows) {
                    await bulkDeleteQuestions(batchId, [questionId]);
                  }
                  setBulkDeleteModalOpen(false);
                  setSelectedRows([]);
                  // Refresh the dataset
                  onFilterChange({});
                  if (refreshListAndStats) refreshListAndStats();
                } catch (e: any) {
                  setBulkDeleteError('Failed to delete some questions. Please try again.');
                } finally {
                  setIsBulkDeleting(false);
                }
              }}
            >
              Delete {selectedRows.length} Questions
            </Button>
          </DialogActions>
        </ModalDialog>
      </Modal>
      
      {/* Clean Up Wizard */}
      <CleanUpWizard
        open={cleanUpModalOpen}
        onClose={() => setCleanUpModalOpen(false)}
        batchId={batchId}
        currentUser={currentUser}
        modality={modality}
        users={users}
        modalityColumns={MODALITY_COLUMNS[modality]}
        getUserNameById={getUserNameById}
        truncateText={truncateText}
      />
      
      {/* Main modal content */}
      <Modal
        open={open}
        onClose={onClose}
      >
        <Sheet
          variant="outlined"
          sx={{
            maxWidth: '100vw',
            maxHeight: '100vh',
            bgcolor: 'background.surface',
            overflow: 'hidden',
            p: 0,
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <Box sx={{ flex: '1 1 auto', minHeight: 0, overflow: 'auto', p: 3 }}>
            {modalContent()}
          </Box>
        </Sheet>
      </Modal>
    </>
  );
};

export default DatasetViewer; 