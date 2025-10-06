import React, { useState, useMemo, useRef, useEffect } from 'react';
import { 
  Sheet, 
  Typography, 
  Input, 
  Stack, 
  Card, 
  CardContent,
  Box, 
  Alert,
  IconButton,
  Grid,
  Skeleton,
  Dropdown,
  Menu,
  MenuItem,
  MenuButton,
  Tooltip,
  CircularProgress,
  Tabs, TabList, TabPanel
} from '@mui/joy';
import Tab, { tabClasses } from '@mui/joy/Tab';
import { DatasetCard } from '../components/dataset/DatasetCard';
import StatusChip from '../components/dataset/StatusChip';
import AnnotatorsProgress from '../components/dataset/AnnotatorsProgress';
import { useLocation } from 'wouter';
import { 
  Search, 
  Plus, 
  Edit2, 
  Trash2,
  Database,
  Package,
  Upload,
  Save,
  X,
  IdCardLanyard,
  MoreVertical,
  UserPlus,
  CheckSquare,
  StopCircle,
  LockKeyholeOpen,
  CalendarCheck,
  CalendarX,
  Play,
  Bird,
  XCircle, RefreshCw, Eye, UserCheck, ThumbsUp, RotateCcw, UserX
} from 'lucide-react';
import DeleteDatasetModal from '../components/dataset/DeleteDatasetModal';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/components/layout/AuthProvider';
import { usePermissions } from '@/hooks/usePermissions';
import type { Template } from '@shared/schema';
import * as TEMPLATE_API from '../api/annotationTemplate';
import * as DATASET_API from '../api/dataset';
import * as ANNOTATOR_API from '../api/annotator';
import * as PACKAGE_API from '../api/package';
import { format } from 'date-fns';
import { useToast } from '@/hooks/use-toast';
import UploadDatasetModal from '../components/annotation/UploadDatasetModal';
import DatasetStatCard from '../components/dataset/DatasetStatCard';
import StartAnnotationConfirmationModal from '../components/annotation/StartAnnotationConfirmationModal';
import StopAnnotationConfirmationModal from '../components/annotation/StopAnnotationConfirmationModal';
import CloseAnnotationConfirmationModal from '../components/annotation/CloseAnnotationConfirmationModal';
import AssignAnnotatorsModal from '../components/annotation/AssignAnnotatorsModal';
import QAReviewModal from '../components/annotation/QAReviewModal';
import PackageQAModal from '../components/package/PackageQAModal';
import PackageList from '../components/package/PackageList';
import { DATASET_STATUS_LABELS } from '../../../shared/constants';
import type { AnnotatorStats } from '../api/annotator';

const Dataset: React.FC = () => {
  const { user } = useAuth();
  const { hasPermission } = usePermissions();
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [selectedDataset, setSelectedDataset] = useState<string | null>(null);
  const cancelButtonClickedRef = useRef(false);
  const [isUploadDatasetModalOpen, setIsUploadDatasetModalOpen] = useState(false);
  const [, setLocation] = useLocation();
  
  // Dataset inline editing states
  const [isEditingDatasetInline, setIsEditingDatasetInline] = useState(false);
  const [datasetInlineEditData, setDatasetInlineEditData] = useState({
    run_name: ''
  });

  // Modal states
  const [deleteDatasetConfirmation, setDeleteDatasetConfirmation] = useState({ 
    open: false, 
    datasetId: null as string | null
  });
  const [isConfirmStartModalOpen, setIsConfirmStartModalOpen] = useState(false);
  const [isStopConfirmModalOpen, setIsStopConfirmModalOpen] = useState(false);
  const [isCloseConfirmModalOpen, setIsCloseConfirmModalOpen] = useState(false);
  const [isAssignAnnotatorsModalOpen, setIsAssignAnnotatorsModalOpen] = useState(false);
  const [isQAReviewModalOpen, setIsQAReviewModalOpen] = useState(false);
  const [isPackageQAModalOpen, setIsPackageQAModalOpen] = useState(false);

  // Stats
  const [activeTab, setActiveTab] = useState('stats');

  // Debounce search input
  useEffect(() => {
    const delayTimer = setTimeout(() => {
      setSearchQuery(searchInput);
    }, 500); // 500ms delay

    return () => clearTimeout(delayTimer);
  }, [searchInput]);

  // fetch available templates
  const { data: templates = [] } = useQuery<Template[]>({
    queryKey: ['annotation-templates'],
    queryFn: () => TEMPLATE_API.getTemplates(),
    enabled: !!selectedDataset || isConfirmStartModalOpen === true,
  });

  // Fetch all available datasets for the user
  // @TODO - filter this on the backend side
  const availableDatasetsQuery = useQuery({
    queryKey: ['all-available-datasets'],
    queryFn: () => DATASET_API.getBatches(user ?? undefined),
    staleTime: 60 * 1000,
  });

  // Fetch dataset details
  const { data: datasetDetails, isLoading: detailsLoading } = useQuery({
    queryKey: ['dataset-details', selectedDataset],
    queryFn: () => DATASET_API.getDatasetDetails(selectedDataset!),
    enabled: !!selectedDataset,
  });

  // Fetch per-annotator stats for the selected dataset
  const { data: annotatorStats = [], isLoading: isLoadingAnnotatorStats } = useQuery<AnnotatorStats[]>({
    queryKey: ['dataset-annotator-stats', selectedDataset],
    queryFn: () => selectedDataset ? ANNOTATOR_API.getAnnotatorStats(selectedDataset) : Promise.resolve([]),
    enabled: !!selectedDataset && hasPermission('dataset.details.annotatorsprogress.view') 
      && (activeTab === 'annotators' || isConfirmStartModalOpen === true || isAssignAnnotatorsModalOpen === true),
    staleTime: 60 * 1000,
  });

  // Fetch packages for the selected batch when the packages tab is active
  const { data: packages, isLoading: isLoadingPackages } = useQuery<PACKAGE_API.PackageWithPipelineInfo[]>({
    queryKey: ['dataset-packages', selectedDataset],
    queryFn: () => selectedDataset ? PACKAGE_API.getPackagesForBatch(selectedDataset) : Promise.resolve([]),
    enabled: !!selectedDataset && hasPermission('dataset.details.packages.view') && activeTab === 'packages',
  });

  // Filter datasets based on search
  const filteredDatasets = useMemo(() => {
    if (!availableDatasetsQuery.data) return [];
    if (!searchQuery.trim()) return availableDatasetsQuery.data;
    
    const query = searchQuery.toLowerCase();
    return availableDatasetsQuery.data.filter(dataset => 
      dataset.run_name.toLowerCase().includes(query) ||
      dataset.run_id.toLowerCase().includes(query)
    );
  }, [availableDatasetsQuery.data, searchQuery]);

  const handleDatasetSelect = (datasetId: string) => {
    setSelectedDataset(datasetId);
  };

  const handleDeleteDataset = (datasetId: string) => {
    setDeleteDatasetConfirmation({ open: true, datasetId });
  };

  const confirmDeleteDataset = () => {
    if (deleteDatasetConfirmation.datasetId) {
      deleteDatasetMutation.mutate(deleteDatasetConfirmation.datasetId);
    }
  };

  // Dataset inline editing handlers
  const startDatasetInlineEdit = () => {
    if (datasetDetails) {
      setDatasetInlineEditData({
        run_name: datasetDetails.run_name || ''
      });
      setIsEditingDatasetInline(true);
    }
  };

  const cancelDatasetInlineEdit = () => {
    cancelButtonClickedRef.current = true;
    setIsEditingDatasetInline(false);
    setDatasetInlineEditData({
      run_name: ''
    });
    // Reset the ref after a short delay to allow onBlur to check it
    setTimeout(() => {
      cancelButtonClickedRef.current = false;
    }, 100);
  };

  const saveDatasetInlineEdit = () => {
    if (!selectedDataset || !datasetDetails) return;
    
    updateDatasetMutation.mutate({
      batchId: selectedDataset,
      batchName: datasetInlineEditData.run_name
    });
    setIsEditingDatasetInline(false);
  };

  const startAnnotationMutation = useMutation({
    mutationFn: ({ datasetId, startDate, endDate, templateId }: { datasetId: string; startDate: string; endDate: string; templateId?: string }) => 
      DATASET_API.startAnnotation(datasetId, startDate, endDate, templateId),
    onSuccess: () => {
      setIsConfirmStartModalOpen(false);
      // update dataset details
      queryClient.invalidateQueries({ queryKey: ['dataset-details', selectedDataset] });
      // update dataset list without a project
      queryClient.invalidateQueries({ queryKey: ['all-available-datasets'] });
      // update dataset list in assign dataset to project modal
      queryClient.invalidateQueries({ queryKey: ['available-datasets'] });
      toast({ title: 'Annotation', description: 'The dataset is ready for annotation.' });
    },
    onError: (error: any) => {
      toast({ variant: "destructive", title: 'Failed to start annotation', description: error?.message || 'An error occurred.' });
    },
  });

  const stopAnnotationMutation = useMutation({
    mutationFn: ({ datasetId }: { datasetId: string; }) => 
      DATASET_API.stopAnnotation(datasetId),
    onSuccess: async () => {
      setIsStopConfirmModalOpen(false);
      // Add a delay, so the annotation ended will take effect
      await new Promise(resolve => setTimeout(resolve, 500));
      // update dataset details
      queryClient.invalidateQueries({ queryKey: ['dataset-details', selectedDataset] });
      // update dataset list without a project
      queryClient.invalidateQueries({ queryKey: ['all-available-datasets'] });
      // update dataset list in assign dataset to project modal
      queryClient.invalidateQueries({ queryKey: ['available-datasets'] });
      toast({ title: 'Annotation stopped', description: 'The annotation process has been stopped for this dataset.' });
    },
    onError: (error: any) => {
      setIsStopConfirmModalOpen(false);
      toast({ variant: "destructive", title: 'Failed to stop annotation', description: error?.message || 'An error occurred.' });
    },
  });

  const closeAnnotationMutation = useMutation({
    mutationFn: ({ datasetId }: { datasetId: string; }) => 
      DATASET_API.closeDataset(datasetId),
    onSuccess: () => {
      setIsCloseConfirmModalOpen(false);
      // update dataset details
      queryClient.invalidateQueries({ queryKey: ['dataset-details', selectedDataset] });
      // update dataset list without a project
      queryClient.invalidateQueries({ queryKey: ['all-available-datasets'] });
      // update dataset list in assign dataset to project modal
      queryClient.invalidateQueries({ queryKey: ['available-datasets'] });
      toast({ title: 'Annotation is closed', description: 'The annotation has been closed successfully.' });
    },
    onError: (error: any) => {
      setIsCloseConfirmModalOpen(false);
      toast({ variant: "destructive", title: 'Failed to close annotation', description: error?.message || 'An error occurred.' });
    },
  });

  const autoAssignAnnotatorsMutation = useMutation({
    mutationFn: ({ datasetId, assignments }: { datasetId: string; assignments: Record<string, number> }) => 
      ANNOTATOR_API.assignAnnotators(datasetId, assignments),
    onSuccess: () => {
      setIsAssignAnnotatorsModalOpen(false);
      // update dataset stats
      queryClient.invalidateQueries({ queryKey: ['dataset-details', selectedDataset] });
      // update annotators progress list
      queryClient.invalidateQueries({ queryKey: ['dataset-annotator-stats', selectedDataset] });
      toast({ title: 'Annotators have been assigned', description: 'The annotators have been assigned successfully.' });
    },
    onError: (error: any) => {
      setIsAssignAnnotatorsModalOpen(false);
      toast({ variant: "destructive", title: 'Failed to assign annotators', description: error?.message || 'An error occurred.' });
    },
  });

  // Assign QA Review
  const assignQAReviewerMutation = useMutation({
    mutationFn: ({ datasetId, dataCount }: { datasetId: string; dataCount: number }) => {
      if (!user?.id) {
        throw new Error('User not authenticated');
      }
      return DATASET_API.assignQAReviewers(datasetId, {
        qa_assignments: { [user.id]: dataCount }
      });
    },
    onSuccess: () => {
      setIsQAReviewModalOpen(false);
      // update dataset stats
      queryClient.invalidateQueries({ queryKey: ['dataset-details', selectedDataset] });
      // update annotators progress list
      queryClient.invalidateQueries({ queryKey: ['dataset-annotator-stats', selectedDataset] });
      toast({ title: 'QA reviewer has been assigned', description: 'QA reviewer has been assigned successfully.' });
    },
    onError: (error: any) => {
      setIsQAReviewModalOpen(false);
      toast({ variant: "destructive", title: 'Failed to assign QA reviewer', description: error?.message || 'An error occurred.' });
    },
  });

  // update dataset mutation
  const updateDatasetMutation = useMutation({
    mutationFn: ({ batchId, batchName }: { batchId: string; batchName: string }) =>
      DATASET_API.updateBatchName(batchId, batchName),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dataset-details', selectedDataset] });
      queryClient.invalidateQueries({ queryKey: ['all-available-datasets'] });
      queryClient.invalidateQueries({ queryKey: ['available-datasets'] });
      toast({
        title: "Update Successful",
        description: "Dataset has been updated successfully",
        variant: "default",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Update Failed",
        description: error.message || "An error occurred while updating the dataset",
        variant: "destructive",
      });
    },
  });

  const uploadDatasetMutation = useMutation({
    mutationFn: (formData: { file: File; data_type: string; run_id: string; run_name: string; modality: string }) => {
      const token = localStorage.getItem('token') || '';
      return DATASET_API.uploadDataset({ ...formData, token });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['all-available-datasets'] });
      queryClient.invalidateQueries({ queryKey: ['available-datasets'] });
      setIsUploadDatasetModalOpen(false);
      toast({
        title: "Success",
        description: "Dataset uploaded successfully",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to upload dataset",
        variant: "destructive",
      });
    },
  });

  // Delete dataset mutation
  const deleteDatasetMutation = useMutation({
    mutationFn: (batchId: string) => DATASET_API.deleteBatch(batchId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['all-available-datasets'] });
      queryClient.invalidateQueries({ queryKey: ['available-datasets'] });
      setDeleteDatasetConfirmation({ open: false, datasetId: null });
      setSelectedDataset(null);
      toast({
        title: "Delete Successful",
        description: "Dataset has been deleted successfully",
        variant: "default",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Delete Failed",
        description: error.message || "An error occurred while deleting the dataset",
        variant: "destructive",
      });
    },
  });

  const renderDatasetStat = (stats: any) => {
    return (
      <Stack spacing={1} useFlexGap sx={{ 
        width: '100%',
        flexDirection: 'row',
        flexWrap: 'wrap',
        '& > *': {
          flexBasis: 'calc(33% - 8px)',
          minWidth: 0
        }
      }}>
        <DatasetStatCard
          variant="grid"
          title="Total"
          value={stats?.total}
          valueLevel="h4"
          icon={<Database size={16} />}
          color="primary"
        />
        {hasPermission('annotation.status.unassigned.access') && (
          <DatasetStatCard
            variant="grid"
            title="Unassigned"
            value={stats?.unassigned}
            valueLevel="h4"
            icon={<UserX size={16} />}
            color="primary"
          />
        )}
        <DatasetStatCard
          variant="grid"
          title={DATASET_STATUS_LABELS.not_started}
          value={stats?.not_started}
          valueLevel="h4"
          icon={<XCircle size={16} />}
          color="danger"
          statusKey="not_started"
        />
        <DatasetStatCard
          variant="grid"
          title={DATASET_STATUS_LABELS.in_progress}
          value={stats?.in_progress}
          valueLevel="h4"
          icon={<RefreshCw size={16}/>}
          color="warning"
          statusKey="in_progress"
        />
        <DatasetStatCard
          variant="grid"
          title={DATASET_STATUS_LABELS.annotation_complete}
          value={stats?.annotation_complete}
          valueLevel="h4"
          icon={<UserCheck size={16} />}
          color="success"
        />
        <DatasetStatCard
          variant="grid"
          title={DATASET_STATUS_LABELS.ready_for_qa}
          subtitle={'Unassigned: ' + stats?.unassigned_ready_for_qa}
          value={stats?.ready_for_qa}
          valueLevel="h4"
          icon={<Eye size={16} />}
          color="warning"
        />
        <DatasetStatCard
          variant="grid"
          title={DATASET_STATUS_LABELS.qa_approve}
          value={stats?.qa_approve}
          valueLevel="h4"
          icon={<ThumbsUp size={16} />}
          color="success"
        />
        <DatasetStatCard
          variant="grid"
          title={DATASET_STATUS_LABELS.rework}
          value={stats?.rework}
          valueLevel="h4"
          icon={<RotateCcw size={16} />}
          color="danger"
        />
      </Stack>
    );
  };

  return (
    <Sheet sx={{ height: 'calc(100vh - 150px)', p: 3 }}>
      {availableDatasetsQuery.error && (
        <Alert
          color="danger"
          variant="soft"
          sx={{ mb: 3 }}
        >
          Failed to load datasets: {(availableDatasetsQuery.error as Error).message}
        </Alert>
      )}
      
      <Grid container spacing={3}>
        {/* Left Panel - Dataset List */}
        <Grid xs={6} lg={6}>
          <Card variant="outlined" sx={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 400 }}>
            <Stack spacing={2} sx={{ flex: 1, minHeight: 0 }}>
              <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 3 }}>
                <Input
                  placeholder="Search datasets..."
                  startDecorator={<Search size={20} />}
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  sx={{ flex: 1 }}
                />
                {hasPermission('dataset.new.upload') && (
                  <Dropdown>
                    <MenuButton
                      variant="solid"
                      color="primary"
                      startDecorator={<Plus size={18} />}
                      disabled={uploadDatasetMutation.isPending}
                    >
                      New
                    </MenuButton>
                    <Menu placement="bottom-end">
                      <MenuItem onClick={() => setIsUploadDatasetModalOpen(true)}>
                        <Upload size={16} style={{ marginRight: 2 }} />
                        Upload Dataset
                      </MenuItem>
                    </Menu>
                  </Dropdown>
                )}
              </Stack>
              {/* Dataset List */}
              <Stack spacing={1} sx={{ maxHeight: 'calc(100vh - 200px)', overflow: 'auto' }}>
                {/* Available Datasets List */}
                {availableDatasetsQuery.isLoading ? (
                  Array(5).fill(null).map((_, i) => (
                    <Card key={i} variant="outlined" size="sm">
                      <CardContent>
                        <Stack direction="row" spacing={1} alignItems="center">
                          <Skeleton variant="circular" width={16} height={16} />
                          <Box sx={{ flex: 1 }}>
                            <Skeleton variant="text" width="70%" height={14} sx={{ mb: 0.5 }} />
                            <Skeleton variant="text" width="50%" height={12} />
                          </Box>
                        </Stack>
                      </CardContent>
                    </Card>
                  ))
                ) : availableDatasetsQuery.error ? (
                  <Alert color="danger" variant="soft">Failed to load datasets</Alert>
                ) : !filteredDatasets || filteredDatasets.length === 0 ? (
                  <Box sx={{ textAlign: 'center', py: 4, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                    <Package size={48} color="var(--joy-palette-neutral-400)" />
                    <Typography level="body-sm" color="neutral" sx={{ mt: 2 }}>
                      {searchQuery.trim() 
                        ? `No datasets match your search "${searchQuery}"`
                        : "No datasets found. Upload your first dataset to get started."
                      }
                    </Typography>
                  </Box>
                ) : (
                  filteredDatasets.map((dataset) => (
                    <DatasetCard 
                      key={dataset.id} 
                      dataset={dataset} 
                      hasBorder={false}
                      selected={selectedDataset === dataset.id}
                      onClick={() => handleDatasetSelect(dataset.id)}
                      onDoubleClick={(dataset) => {
                        setLocation(`/dataset-view/${dataset.id}`);
                      }}
                      onDownload={(dataset) => {
                        try {
                          DATASET_API.downloadRawDataset(dataset.id);
                        } catch (err: any) {
                          toast({ title: 'Download failed', description: err?.message || 'Could not download raw data zip.' });
                        }
                      }}
                    />
                  ))
                )}
              </Stack>
            </Stack>
          </Card>
        </Grid>

        {/* Right Panel - Selected Dataset Details */}
        <Grid xs={6} lg={6}>
          <Card variant="outlined" sx={{ flex: 1, height: '100%', overflowY: 'auto' }}>
            {!selectedDataset && (
              <Stack
                alignItems="center"
                justifyContent="center"
                spacing={2}
                sx={{ py: 6 }}
              >
                <Package size={48} color="var(--joy-palette-neutral-400)" />
                <Typography level="h4">No Dataset Selected</Typography>
                <Typography level="body-sm" color="neutral">Select a dataset from the list to view details.</Typography>
              </Stack>
            )}
            {selectedDataset && datasetDetails && (
              <>
              {/* Dataset Header */}
              <Stack direction="row" spacing={2}>
                <Box sx={{ flex: 1 }}>
                  <Stack direction="row" spacing={2} alignItems="center">
                    {isEditingDatasetInline ? (
                      <Input
                        value={datasetInlineEditData.run_name}
                        onChange={(e) => setDatasetInlineEditData(prev => ({ ...prev, run_name: e.target.value }))}
                        onBlur={() => {
                          // Only save if the cancel button wasn't clicked
                          if (!cancelButtonClickedRef.current) {
                            saveDatasetInlineEdit();
                          }
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            saveDatasetInlineEdit();
                          } else if (e.key === 'Escape') {
                            e.preventDefault();
                            cancelDatasetInlineEdit();
                          }
                        }}
                        sx={{ 
                          flex: 1,
                          minWidth: 0,
                          fontSize: 'var(--joy-fontSize-md)',
                          fontWeight: 'var(--joy-fontWeight-md)'
                        }}
                        variant="soft"
                        autoFocus
                      />
                    ) : (
                      <Typography level="title-lg">{datasetDetails?.run_name}</Typography>
                    )}
                  </Stack>
                </Box>
                {/* Dataset Actions */}
                <Stack direction="row" spacing={0.5} alignItems="flex-start">
                  {!isEditingDatasetInline ? (
                    <>
                      {hasPermission('dataset.name.edit') && (
                        <Tooltip title="Edit Title">
                          <IconButton
                            variant="plain"
                            color="neutral"
                            onClick={startDatasetInlineEdit}
                            title="Edit Title"
                          >
                            <Edit2 size={16} />
                          </IconButton>
                      </Tooltip>
                      )}
                      {hasPermission('dataset.delete') && (
                        <Tooltip title="Delete Dataset">
                          <IconButton
                            variant="plain"
                            color="danger"
                            onClick={() => selectedDataset && handleDeleteDataset(selectedDataset)}
                            title="Delete Dataset"
                          >
                            <Trash2 size={16} />
                          </IconButton>
                        </Tooltip>
                      )}
                    </>
                  ) : (
                    <>
                      <Tooltip title="Save">
                        <IconButton
                          variant="soft"
                          color="success"
                          onClick={saveDatasetInlineEdit}
                          loading={updateDatasetMutation.isPending}
                          title="Save Changes"
                        >
                          <Save size={16} />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Cancel">
                        <IconButton
                          variant="soft"
                          color="neutral"
                          onMouseDown={(e) => {
                            e.preventDefault(); // Prevent focus loss
                            cancelButtonClickedRef.current = true;
                          }}
                          onClick={cancelDatasetInlineEdit}
                          disabled={updateDatasetMutation.isPending}
                          title="Cancel"
                        >
                          <X size={16} />
                        </IconButton>
                      </Tooltip>
                    </>
                  )}
                  {hasPermission('dataset.annotation.start') && datasetDetails.status === 'NOT_STARTED' && (
                    <Tooltip title="Start Annotation">
                      <IconButton
                        variant="solid"
                        color="success"
                        title="Start Annotation"
                        onClick={() => setIsConfirmStartModalOpen(true)}
                      >
                        <Play size={16} />
                      </IconButton>
                    </Tooltip>
                  )}
                  {hasPermission('dataset.annotation.start') && datasetDetails.status === 'ANNOTATION_ENDED' && (
                    <Tooltip title="Re-open Annotation">
                      <IconButton
                        variant="soft"
                        color="success"
                        title="Re-open Annotation"
                        onClick={() => setIsConfirmStartModalOpen(true)}
                      >
                        <LockKeyholeOpen size={16} />
                      </IconButton>
                    </Tooltip>
                  )}
                  {hasPermission('dataset.annotation.stop') && datasetDetails.status === 'IN_PROGRESS' && (
                    <Tooltip title="Stop Annotation">
                      <IconButton
                        variant="soft"
                        color="danger"
                        title="Stop Annotation"
                        onClick={() => setIsStopConfirmModalOpen(true)}
                      >
                        <StopCircle size={18} />
                      </IconButton>
                    </Tooltip>
                  )}
                  {(hasPermission('dataset.annotators.assign') || hasPermission('dataset.annotation.qa.review') 
                    || hasPermission('dataset.download.access') || hasPermission('dataset.annotation.stop')) && (
                    <Dropdown>
                      <MenuButton
                        slots={{ root: IconButton }}
                        slotProps={{
                          root: {
                            variant: 'soft',
                            color: 'neutral',
                            'aria-label': 'More actions',
                          }
                        }}
                      >
                        <MoreVertical size={20} />
                      </MenuButton>
                      <Menu>
                        {hasPermission('dataset.annotators.assign') && datasetDetails.status !== 'ANNOTATION_ENDED' && datasetDetails.status !== 'CLOSED' && (
                          <MenuItem
                            onClick={() => setIsAssignAnnotatorsModalOpen(true)}
                          >
                            <UserPlus size={16} />
                            Assign Annotators
                          </MenuItem>
                        )}
                        {hasPermission('dataset.annotation.qa.review') && datasetDetails.status !== 'CLOSED' && (
                          <MenuItem
                            onClick={() => setIsQAReviewModalOpen(true)}
                          >
                            <CheckSquare size={16} />
                            Assign QA Reviewer
                          </MenuItem>
                        )}
                        {hasPermission('dataset.download.access') && (
                          <>
                            <MenuItem
                              onClick={() => setIsPackageQAModalOpen(true)}
                            >
                              <Package size={16} />
                              Package Data
                            </MenuItem>
                          </>
                        )}
                        {/* Close Annotation menu item */}
                        {hasPermission('dataset.annotation.stop') && datasetDetails.status !== 'CLOSED' && (
                          <MenuItem onClick={() => setIsCloseConfirmModalOpen(true)}>
                            <X size={16} />
                            Close Annotation
                          </MenuItem>
                        )}
                      </Menu>
                    </Dropdown>
                  )}
                </Stack>
              </Stack>
              <Stack sx={{ mt: -1 }}>
                <Typography level="body-xs" color="neutral">
                  <i>Uploaded by @{datasetDetails?.created_by || '-'}<br/>on {format(new Date(datasetDetails.created_at), 'MMM dd, yyyy h:mm a')}</i>
                </Typography>
              </Stack>
              {/* Dataset Info */}
              <Card variant="plain" sx={{ p: 1 }}>
                <Stack direction={{ sm: 'column' }} spacing={0.5} alignItems="flex-start">
                  <Typography level="body-sm" color="neutral">
                    <IdCardLanyard size={16} style={{ marginRight: 4, display: 'inline' }} />
                    <b>Run ID:</b>{' '}
                    <Typography component="span" level="body-xs" color="neutral" sx={{ fontFamily: 'monospace'}}>
                      {datasetDetails.run_id} 
                    </Typography>
                  </Typography>
                  <Typography level="body-sm" color="neutral">
                    <CalendarCheck size={16} style={{ marginRight: 4, display: 'inline' }} />
                    <b>Annotation Template:</b> {datasetDetails.status === 'NOT_STARTED' ? '-' : templates?.find(t => t.id === datasetDetails.template_id)?.name || '-'}
                  </Typography>
                  <Typography level="body-sm" color="neutral">
                    <CalendarCheck size={16} style={{ marginRight: 4, display: 'inline' }} />
                    <b>Annotation Start:</b> {datasetDetails?.start_at ? format(new Date(datasetDetails.start_at), 'MMM dd, yyyy h:mm a') : '-'}
                  </Typography>
                  <Typography level="body-sm" color="neutral">
                    <CalendarX size={16} style={{ marginRight: 4, display: 'inline' }} />
                    <b>Annotation End:</b> {datasetDetails?.end_at ? format(new Date(datasetDetails.end_at), 'MMM dd, yyyy h:mm a') : '-'}
                  </Typography>
                  <Typography level="body-sm" color="neutral">
                    <Bird size={16} style={{ marginRight: 4, display: 'inline' }} />
                    <b>Status:</b>{' '}<StatusChip status={datasetDetails.status} />
                  </Typography>
                </Stack>
              </Card>
              {/* Dataset Stats */}
              <Tabs value={activeTab} onChange={(_, newValue) => setActiveTab(newValue as string)}>
                <TabList
                  sx={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    width: '100%',
                    [`&& .${tabClasses.root}`]: {
                      bgcolor: 'transparent',
                      flex: 1,
                      '&:hover': {
                        bgcolor: 'transparent',
                      },
                      [`&.${tabClasses.selected}`]: {
                        color: 'primary.plainColor',
                        '&::after': {
                          bgcolor: 'primary.400',
                        },
                      },
                    },
                  }}
                >
                  <Tab
                    value="stats"
                    sx={{ zIndex: activeTab === 'stats' ? 1 : 0 }}
                  >
                    <Typography color="primary" level="title-sm">Statistics</Typography>
                  </Tab>
                  {hasPermission('dataset.details.annotatorsprogress.view') && (
                    <Tab
                      value="annotators"
                      sx={{ zIndex: activeTab === 'annotators' ? 1 : 0 }}
                    >
                      <Typography color="primary" level="title-sm">Annotators Progress</Typography>
                    </Tab>
                  )}
                  {hasPermission('dataset.details.packages.view') && (
                    <Tab
                      value="packages"
                      sx={{ zIndex: activeTab === 'packages' ? 1 : 0 }}
                    >
                      <Typography color="primary" level="title-sm">Packages</Typography>
                    </Tab>
                  )}
                </TabList>
                <TabPanel value="stats" sx={{ p: 0, pt: 2, flex: 1, overflowY: 'auto' }}>
                  {detailsLoading  ? (
                    <Stack alignItems="center" justifyContent="center" sx={{ minHeight: 200 }}>
                      <CircularProgress size="lg" />
                    </Stack>
                  ) : (renderDatasetStat(datasetDetails?.stats))}
                </TabPanel>
                {hasPermission('dataset.details.annotatorsprogress.view') && (
                  <TabPanel value="annotators" sx={{ p: 0, pt: 2, flex: 1 }}>
                    {isLoadingAnnotatorStats ? (
                      <Stack alignItems="center" justifyContent="center" sx={{ minHeight: 120 }}>
                        <CircularProgress size="md" />
                      </Stack>
                    ) : annotatorStats.length === 0 ? (
                      <Stack alignItems="center" justifyContent="center">
                        <Typography level="body-sm" color="neutral">No annotator progress data available.</Typography>
                      </Stack>
                    ) : (
                        <Box sx={{ 
                        maxHeight: 'calc(100vh - 450px)',
                        overflowY: 'auto',
                        border: '1px solid',
                        borderColor: 'divider'
                      }}>
                        <AnnotatorsProgress annotatorStats={annotatorStats} />
                      </Box>
                    )}
                  </TabPanel>
                )}
                {hasPermission('dataset.details.packages.view') && (
                  <TabPanel value="packages" sx={{ p: 0, pt: 2, flex: 1, overflowY: 'auto' }}>     
                    <Box sx={{ 
                      maxHeight: 'calc(100vh - 420px)',
                      overflowY: 'auto'
                    }}>
                      {isLoadingPackages ? (
                        <Stack alignItems="center" justifyContent="center" sx={{ minHeight: 200 }}>
                          <CircularProgress size="lg" />
                        </Stack>
                      ) : (
                        <PackageList 
                          packages={Array.isArray(packages) ? packages : []}
                          isLoading={isLoadingPackages}
                          batchId={selectedDataset  || ''}
                          onPackageDeleted={() => queryClient.invalidateQueries({ queryKey: ['dataset-packages', selectedDataset] })}
                        />
                      )}
                    </Box>
                  </TabPanel>
                )}
              </Tabs>
              </>
            )}
          </Card>
        </Grid>
      </Grid>

      {/* Upload Dataset Modal */}
      <UploadDatasetModal
        open={isUploadDatasetModalOpen}
        onClose={() => setIsUploadDatasetModalOpen(false)}
        isUploading={uploadDatasetMutation.isPending}
        onUpload={(formData) => {
          uploadDatasetMutation.mutate(formData);
        }}
      />

      {/* Delete Dataset Confirmation Modal */}
      <DeleteDatasetModal
        open={deleteDatasetConfirmation.open}
        onClose={() => setDeleteDatasetConfirmation({ open: false, datasetId: null })}
        onConfirm={confirmDeleteDataset}
        isDeleting={deleteDatasetMutation.isPending}
      />

      {/* Confirmation Modal for Start Annotation */}
      <StartAnnotationConfirmationModal
        open={isConfirmStartModalOpen}
        onClose={() => setIsConfirmStartModalOpen(false)}
        onStart={(startDate, endDate, templateId) => {
          if (!selectedDataset) {
            toast({ title: 'Error', description: 'No dataset selected' });
            return;
          }
          setIsConfirmStartModalOpen(false);
          startAnnotationMutation.mutate({
            datasetId: selectedDataset,
            startDate,
            endDate,
            templateId
          });
        }}
        assignedAnnotators={annotatorStats}
        isLoading={isLoadingAnnotatorStats || startAnnotationMutation.isPending}
        isReopen={datasetDetails?.status === 'ANNOTATION_ENDED'}
        start_at={datasetDetails?.start_at || null}
        end_at={datasetDetails?.end_at || null}
        // filter templates based on modality
        templates={templates.filter(item => item.modality === datasetDetails?.modality)}
        defaultTemplateId={datasetDetails?.template_id || null}
      />

      {/* Confirmation Modal for Stop Annotation */}
      <StopAnnotationConfirmationModal
        open={isStopConfirmModalOpen}
        onClose={() => setIsStopConfirmModalOpen(false)}
        onConfirm={() => {
          if (!selectedDataset) {
            toast({ title: 'Error', description: 'No dataset selected' });
            return;
          }
          stopAnnotationMutation.mutate({ datasetId: selectedDataset })
        }}
        isLoading={stopAnnotationMutation.isPending}
        batchName={datasetDetails?.run_name}
      />

      {/* Close Annotation Confirmation Modal */}
      <CloseAnnotationConfirmationModal
        open={isCloseConfirmModalOpen}
        datasetTitle={datasetDetails?.run_name || 'this dataset'}
        loading={closeAnnotationMutation.isPending}
        onConfirm={() => {
          if (!selectedDataset) {
            toast({ title: 'Error', description: 'No dataset selected' });
            return;
          }
          closeAnnotationMutation.mutate({ datasetId: selectedDataset })
        }}
        onCancel={() => setIsCloseConfirmModalOpen(false)}
      />

      {/* Auto Assign Annotators Modal */}
      <AssignAnnotatorsModal
        open={isAssignAnnotatorsModalOpen}
        dataCount={datasetDetails?.stats?.unassigned}
        onClose={() => setIsAssignAnnotatorsModalOpen(false)}
        onStart={(assignments) => {
          if (!selectedDataset) {
            toast({ title: 'Error', description: 'No dataset selected' });
            return;
          }
          autoAssignAnnotatorsMutation.mutate({
            datasetId: selectedDataset,
            assignments: assignments
          })
        }}
      />

      {/* QA Review Modal */}
      <QAReviewModal
        open={isQAReviewModalOpen}
        dataCount={datasetDetails?.stats?.unassigned_ready_for_qa || 0}
        onClose={() => setIsQAReviewModalOpen(false)}
        onStart={(dataCount) => {
          if (!selectedDataset) {
            toast({ title: 'Error', description: 'No dataset selected' });
            return;
          }
          assignQAReviewerMutation.mutate({
            datasetId: selectedDataset,
            dataCount: dataCount
          })
        }}
      />

      {/* Package Modal */}
      <PackageQAModal
        open={isPackageQAModalOpen}
        onClose={() => setIsPackageQAModalOpen(false)}
        batchId={selectedDataset || ''}
        title={datasetDetails?.run_name || ''}
        templateFields={templates.find(item => item.id == datasetDetails?.template_id)?.fields}
      />

    </Sheet>
  );
};

export default Dataset;