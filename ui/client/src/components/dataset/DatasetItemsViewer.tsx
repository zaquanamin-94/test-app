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
  Checkbox,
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
import { Search, CheckCircle, Filter, Trash2, MoreVertical, AlertTriangle, Edit3, BrushCleaning, FilterX, X } from 'lucide-react';
import { XCircle, RefreshCw, Database, Eye, UserCheck, ThumbsUp, RotateCcw, UserX } from 'lucide-react';
import type { Template } from '@shared/schema';
import { DATASET_STATUS_LABELS, DATASET_STATUS_OPTIONS, FILTERABLE_FIELDS } from '../../../../shared/constants';
import DatasetFilter from './DatasetFilter';
import DatasetStatCard from './DatasetStatCard';
import { DatasetStats, DatasetDetails } from '../../api/dataset';
import type { User } from '../../../../shared/schema';
import ImagePreviewModal from '../annotation/ImagePreviewModal';
import CleanUpWizard from '../annotation/CleanUpWizard';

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

interface DatasetItemsViewerProps {
  open: boolean;
  onClose: () => void;
  details?: DatasetDetails;
  stats?: DatasetStats;
  template?: Template;
  data: BatchData | null;
  loading: boolean;
  statusOptions: string[];
  onUpdate: (record: Dataset, field: string, value: string | boolean) => void;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  onFilterChange: (filters: { [key: string]: any }) => void;
  filters: { [key: string]: any };
  refreshListAndStats?: () => void;
  users?: User[];
  hasPermission: (permission: string) => boolean;
  onRecordClick: (record: Dataset) => void;
  permittedStatuses: string[];
  onBulkUpdate: (batchId: string, questionIds: string[], updates: any) => Promise<void>;
  onBulkDelete: (batchId: string, questionIds: string[]) => Promise<{ success: boolean; deleted_count: number }>;
  onBulkCleanup: (batchId: string, statuses?: string[], hasUnassigned?: boolean) => Promise<{ success: boolean; deleted_count: number; message?: string }>;
  getDataByStatusForCleanup: (batchId: string, page: number, pageSize: number, filters: any) => Promise<any>;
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
  const allOptions = useMemo(() => {
    const uniqueValues = new Set<string>();
    data.forEach(item => {
      const value = item[fieldName as keyof Dataset];
      if (value && typeof value === 'string' && value.trim()) {
        uniqueValues.add(value);
      }
    });
    
    return Array.from(uniqueValues)
      .sort((a, b) => a.localeCompare(b))
      .map(value => ({
        id: value,
        label: value,
        sublabel: '',
      }));
  }, [data, fieldName]);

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
    const maxVisible = 7;
    const halfVisible = Math.floor(maxVisible / 2);

    if (totalPages <= maxVisible) {
      for (let i = 1; i <= totalPages; i++) items.push(i);
    } else {
      items.push(1);
      
      if (currentPage > halfVisible + 2) {
        items.push('...');
      }

      let start = Math.max(2, currentPage - halfVisible);
      let end = Math.min(totalPages - 1, currentPage + halfVisible);

      if (currentPage <= halfVisible + 2) {
        end = maxVisible - 1;
      } else if (currentPage >= totalPages - halfVisible - 1) {
        start = totalPages - maxVisible + 2;
      }

      for (let i = start; i <= end; i++) {
        items.push(i);
      }

      if (currentPage < totalPages - halfVisible - 1) {
        items.push('...');
      }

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
  const noAssigneeOption = { 
    id: 'None', 
    label: 'No assignee', 
    sublabel: '',
    name: 'No assignee',
    username: ''
  };
  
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
  const noReviewerOption = { 
    id: 'None', 
    label: 'No reviewer', 
    sublabel: '',
    name: 'No reviewer',
    username: ''
  };
  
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

const DatasetItemsViewer: React.FC<DatasetItemsViewerProps> = ({
  open,
  onClose,
  details,
  stats,
  template,
  data,
  loading,
  statusOptions: _statusOptions,
  onUpdate,
  onPageChange,
  onPageSizeChange,
  onFilterChange,
  filters,
  refreshListAndStats,
  users,
  hasPermission,
  onRecordClick,
  permittedStatuses,
  onBulkUpdate,
  onBulkDelete,
  onBulkCleanup,
  getDataByStatusForCleanup,
}) => {
  const batchId = details?.id || '';
  const currentTemplate = template || null;
  const modality = (details?.modality || 'text') as 'text' | 'audio' | 'visual';
  
  const tableContainerRef = useRef<HTMLDivElement>(null);
  const [deleteRecord, setDeleteRecord] = useState<string | null>(null);
  const [snackbarOpen, setSnackbarOpen] = useState(false);
  const [snackbarMessage, setSnackbarMessage] = useState('');
  const [imageModalOpen, setImageModalOpen] = useState(false);
  const [imageModalFile, setImageModalFile] = useState<string | null>(null);
  const [selectedRows, setSelectedRows] = useState<string[]>([]);
  const [isBulkUpdating, setIsBulkUpdating] = useState(false);
  const [bulkUpdateError, setBulkUpdateError] = useState<string | null>(null);
  
  const [bulkUpdateModalOpen, setBulkUpdateModalOpen] = useState(false);
  const [bulkUpdateAssignee, setBulkUpdateAssignee] = useState<string>('');
  const [bulkUpdateReviewer, setBulkUpdateReviewer] = useState<string>('');
  const [bulkUpdateStatus, setBulkUpdateStatus] = useState<string>('');
  
  const [bulkDeleteModalOpen, setBulkDeleteModalOpen] = useState(false);
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);
  const [bulkDeleteError, setBulkDeleteError] = useState<string | null>(null);
  
  const [cleanUpModalOpen, setCleanUpModalOpen] = useState(false);

  const getUserNameById = (userId: string): string => {
    if (!users || !userId || typeof userId == "object") return '';
    const user = users.find((u: User) => u.id === userId);
    return user ? user.name : userId;
  };

  const paginatedData = useMemo(() => {
    return data?.data || [];
  }, [data?.data]);

  const handlePageChange = (page: number) => {
    onPageChange(page);
  };

  const handlePageSizeChange = (size: number) => {
    onPageSizeChange(size);
    if (tableContainerRef.current) {
      tableContainerRef.current.scrollTop = 0;
    }
  };

  const handleDeleteClick = (recordId: string) => {
    setDeleteRecord(recordId);
  };

  const handleDeleteConfirm = async () => {
    if (!deleteRecord) return;
    
    try {
      const result = await onBulkDelete(batchId, [deleteRecord]);
      
      if (result.success) {
        if (refreshListAndStats) refreshListAndStats();
        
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

  const handleStatusFilterChange = (statuses: string[]) => {
    onFilterChange({ ...filters, status: statuses });
  };

  const handleAssigneeFilterChange = (assignees: string[]) => {
    onFilterChange({ ...filters, assignee: assignees });
  };

  const handleReviewerFilterChange = (reviewers: string[]) => {
    onFilterChange({ ...filters, reviewer: reviewers });
  };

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

  const handleFileClick = (e: React.MouseEvent, _batchId: string, file: string) => {
    e.stopPropagation();
    setImageModalFile(file);
    setImageModalOpen(true);
  };

  const handleRowSelect = (id: string, checked: boolean) => {
    setSelectedRows(prev =>
      checked ? [...prev, id] : prev.filter(rowId => rowId !== id)
    );
  };

  const handleSelectAll = (checked: boolean) => {
    if (checked && data?.data) {
      setSelectedRows(data.data.map(q => q.id));
    } else {
      setSelectedRows([]);
    }
  };

  const totalPages = data?.total_pages || 0;
  const modalityColumns: { label: string; field: string; width: number }[] = MODALITY_COLUMNS[modality] || MODALITY_COLUMNS['text'];

  const modalContent = () => (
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
                value={stats?.total || 0}
                icon={<Database size={16} />}
                color="primary"
              />
              {hasPermission('annotation.status.unassigned.access') && (
                <DatasetStatCard
                  variant="compact"
                  title="Unassigned"
                  value={stats?.unassigned || 0}
                  icon={<UserX size={16} />}
                  color="primary"
                />
              )}
              <DatasetStatCard
                variant="compact"
                title={DATASET_STATUS_LABELS.not_started}
                value={stats?.not_started || 0}
                icon={<XCircle size={16} />}
                color="danger"
                statusKey="not_started"
                onClick={handleStatClick}
                isSelected={filters.status?.includes('not_started')}
              />
              <DatasetStatCard
                variant="compact"
                title={DATASET_STATUS_LABELS.in_progress}
                value={stats?.in_progress || 0}
                icon={<RefreshCw size={16}/>}
                color="warning"
                statusKey="in_progress"
                onClick={handleStatClick}
                isSelected={filters.status?.includes('in_progress')}
              />
              <DatasetStatCard
                variant="compact"
                title={DATASET_STATUS_LABELS.annotation_complete}
                value={stats?.annotation_complete || 0}
                icon={<UserCheck size={16} />}
                color="success"
                statusKey="annotation_complete"
                onClick={handleStatClick}
                isSelected={filters.status?.includes('annotation_complete')}
              />
              <DatasetStatCard
                variant="compact"
                title={DATASET_STATUS_LABELS.ready_for_qa}
                value={stats?.ready_for_qa || 0}
                icon={<Eye size={16} />}
                color="warning"
                statusKey="ready_for_qa"
                onClick={handleStatClick}
                isSelected={filters.status?.includes('ready_for_qa')}
              />
              <DatasetStatCard
                variant="compact"
                title={DATASET_STATUS_LABELS.qa_approve}
                value={stats?.qa_approve || 0}
                icon={<ThumbsUp size={16} />}
                color="success"
                statusKey="qa_approve"
                onClick={handleStatClick}
                isSelected={filters.status?.includes('qa_approve')}
              />
              <DatasetStatCard
                variant="compact"
                title={DATASET_STATUS_LABELS.rework}
                value={stats?.rework || 0}
                icon={<RotateCcw size={16} />}
                color="danger"
                statusKey="rework"
                onClick={handleStatClick}
                isSelected={filters.status?.includes('rework')}
              />
            </Stack>
          </Box>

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
                    if ((FILTERABLE_FIELDS as readonly string[]).includes(col.field) && data) {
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
                    onClick={() => onRecordClick(record)}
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
                            onChange={(e) => onUpdate(record, field.id, e.target.checked)}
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
        <ImagePreviewModal
          open={imageModalOpen && !!imageModalFile}
          onClose={() => setImageModalOpen(false)}
          batchId={batchId}
          file={imageModalFile || ''}
        />
    </Box>
  );

  return (
    <>
      {/* Main modal */}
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

      {/* Bulk Update Modal */}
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
                    if (bulkUpdateAssignee === 'clear') {
                      updates.new_status = 'unassigned';
                    } else {
                      updates.new_assignee = bulkUpdateAssignee;
                    }
                  }
                  if (bulkUpdateReviewer) updates.new_reviewer = bulkUpdateReviewer;
                  if (bulkUpdateStatus) updates.new_status = bulkUpdateStatus;
                  
                  await onBulkUpdate(batchId, selectedRows, updates);
                  setBulkUpdateModalOpen(false);
                  setSelectedRows([]);
                  setBulkUpdateAssignee('');
                  setBulkUpdateReviewer('');
                  setBulkUpdateStatus('');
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
                  await onBulkDelete(batchId, selectedRows);
                  setBulkDeleteModalOpen(false);
                  setSelectedRows([]);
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
      
      <CleanUpWizard
        open={cleanUpModalOpen}
        onClose={() => setCleanUpModalOpen(false)}
        batchId={batchId}
        modality={modality}
        users={users}
        modalityColumns={MODALITY_COLUMNS[modality]}
        getUserNameById={getUserNameById}
        truncateText={truncateText}
        onBulkCleanup={onBulkCleanup}
        getBatchData={getDataByStatusForCleanup}
      />
    </>
  );
};

export default DatasetItemsViewer;