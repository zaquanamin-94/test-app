import React, { useState, useMemo, useRef, useEffect } from 'react';
import { 
  Sheet, 
  Typography, 
  Input, 
  Stack, 
  Card, 
  CardContent,
  Box, 
  Chip, 
  Alert,
  IconButton,
  Grid,
  Skeleton,
  Dropdown,
  Menu,
  MenuItem,
  MenuButton,
  Divider,
  Tooltip,
  Button,
  Select,
  Option,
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
  Folder,
  FolderOpen,
  Calendar,
  User,
  Database,
  Package,
  Upload,
  CalendarDays,
  Save,
  X,
  IdCardLanyard,
  Download,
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
import DeleteProjectModal from '../components/project/DeleteProjectModal';
import DeleteDatasetModal from '../components/dataset/DeleteDatasetModal';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/components/layout/AuthProvider';
import { usePermissions } from '@/hooks/usePermissions';
import type { Template } from '@shared/schema';
import * as TEMPLATE_API from '../api/annotationTemplate';
import * as PROJECT_API from '../api/project';
import * as DATASET_API from '../api/dataset';
import * as ANNOTATOR_API from '../api/annotator';
import * as PACKAGE_API from '../api/package';
import { format } from 'date-fns';
import { useToast } from '@/hooks/use-toast';
import UploadDatasetModal from '../components/annotation/UploadDatasetModal';
import CreateUpdateProjectModal from '../components/project/CreateUpdateProjectModal';
import AddDatasetsModal from '../components/project/AddDatasetsModal';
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

const Projects: React.FC = () => {
  const { user } = useAuth();
  const { hasPermission } = usePermissions();
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [selectedProject, setSelectedProject] = useState<string | null>(null);
  const [selectedDataset, setSelectedDataset] = useState<string | null>(null);
  const cancelButtonClickedRef = useRef(false);
  const [isAddDatasetsModalOpen, setIsAddDatasetsModalOpen] = useState(false);
  const [expandedProjects, setExpandedProjects] = useState<string[]>([]);
  const [isUploadDatasetModalOpen, setIsUploadDatasetModalOpen] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState<{ open: boolean; projectId: string | null; forceDelete: boolean }>({
    open: false,
    projectId: null,
    forceDelete: false
  });
  const [, setLocation] = useLocation();
  
  // Inline editing states
  const [isEditingInline, setIsEditingInline] = useState(false);
  const [inlineEditData, setInlineEditData] = useState({
    name: '',
    status: '',
    start_at: '',
    end_at: ''
  });

  // Dataset inline editing states
  const [isEditingDatasetInline, setIsEditingDatasetInline] = useState(false);
  const [datasetInlineEditData, setDatasetInlineEditData] = useState({
    run_name: ''
  });

  // Modal states
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<PROJECT_API.ProjectDetailResponse | null>(null);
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
  
  // Get default dates for new projects
  const getDefaultDates = () => {
    const today = new Date();
    const endDate = new Date();
    endDate.setDate(today.getDate() + 7);
    
    const formatDate = (date: Date) => {
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      const hours = String(date.getHours()).padStart(2, '0');
      const minutes = String(date.getMinutes()).padStart(2, '0');
      return `${year}-${month}-${day}T${hours}:${minutes}`;
    };
    
    return {
      start_at: formatDate(today),
      end_at: formatDate(endDate)
    };
  };

  const defaultDates = getDefaultDates();
  const [newProjectData, setNewProjectData] = useState({
    name: '',
    description: '',
    status: 'active',
    start_at: defaultDates.start_at,
    end_at: defaultDates.end_at
  });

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

  // Fetch projects with details
  const { data: projectsData, isLoading: projectsLoading, error: projectsError } = useQuery<PROJECT_API.ProjectListResponse>({
    queryKey: ['projects', searchQuery],
    queryFn: () => PROJECT_API.getProjects(
      1, 
      100, 
      undefined,
      searchQuery || undefined
    ),
    refetchOnMount: true,
  });

  // Fetch all available datasets (without project)
  const availableDatasetsQuery = useQuery({
    queryKey: ['all-available-datasets'],
    queryFn: () => DATASET_API.getBatches(undefined, undefined, false),
    refetchOnMount: true,
  });

  // Fetch dataset details
  const { data: datasetDetails, isLoading: detailsLoading, error: detailsError } = useQuery({
    queryKey: ['dataset-details', selectedDataset],
    queryFn: () => DATASET_API.getDatasetDetails(selectedDataset!),
    enabled: !!selectedDataset,
    refetchOnMount: true,
  });

  // Fetch per-annotator stats for the selected dataset
  const { data: annotatorStats = [], isLoading: isLoadingAnnotatorStats } = useQuery<AnnotatorStats[]>({
    queryKey: ['dataset-annotator-stats', selectedDataset],
    queryFn: () => selectedDataset ? ANNOTATOR_API.getAnnotatorStats(selectedDataset) : Promise.resolve([]),
    enabled: !!selectedDataset && hasPermission('dataset.details.annotatorsprogress.view') 
      && (activeTab === 'annotators' || isConfirmStartModalOpen === true || isAssignAnnotatorsModalOpen === true),
    refetchOnMount: true,
  });

  // Fetch packages for the selected batch when the packages tab is active
  const { data: packages, isLoading: isLoadingPackages } = useQuery<PACKAGE_API.PackageWithPipelineInfo[]>({
    queryKey: ['dataset-packages', selectedDataset],
    queryFn: () => selectedDataset ? PACKAGE_API.getPackagesForBatch(selectedDataset) : Promise.resolve([]),
    enabled: !!selectedDataset && hasPermission('dataset.details.packages.view') && activeTab === 'packages',
  });

  // Handler functions
  const handleCreateProject = () => {
    if (!newProjectData.name.trim()) return;
    
    createProjectMutation.mutate({
      name: newProjectData.name,
      description: newProjectData.description || undefined,
      status: newProjectData.status as 'active' | 'inactive',
      start_at: newProjectData.start_at || undefined,
      end_at: newProjectData.end_at || undefined,
    });
  };

  const handleUpdateProject = () => {
    if (!editingProject) return;
    
    updateProjectMutation.mutate({
      id: editingProject.id,
      data: {
        name: editingProject.name,
        description: editingProject.description || undefined,
        status: editingProject.status as 'active' | 'inactive',
        start_at: editingProject.start_at || undefined,
        end_at: editingProject.end_at || undefined,
      }
    });
  };

  const handleDeleteProject = (projectId: string) => {
    setDeleteConfirmation({ open: true, projectId, forceDelete: false });
  };

  const handleDeleteDataset = (datasetId: string) => {
    setDeleteDatasetConfirmation({ open: true, datasetId });
  };

  const confirmDeleteDataset = () => {
    if (deleteDatasetConfirmation.datasetId) {
      deleteDatasetMutation.mutate(deleteDatasetConfirmation.datasetId);
    }
  };

  const confirmDeleteProject = () => {
    if (deleteConfirmation.projectId) {
      deleteProjectMutation.mutate({ 
        projectId: deleteConfirmation.projectId, 
        forceDelete: deleteConfirmation.forceDelete 
      });
    }
  };

  // Inline editing handlers
  const startInlineEdit = () => {
    if (selectedProjectObj) {
      const formatForInput = (date: string | null | undefined) => {
        if (!date) return '';
        const d = new Date(date);
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        const hours = String(d.getHours()).padStart(2, '0');
        const minutes = String(d.getMinutes()).padStart(2, '0');
        return `${year}-${month}-${day}T${hours}:${minutes}`;
      };
      
      setInlineEditData({
        name: selectedProjectObj.name,
        status: selectedProjectObj.status,
        start_at: formatForInput(selectedProjectObj?.start_at),
        end_at: formatForInput(selectedProjectObj?.end_at)
      });
      setIsEditingInline(true);
    }
  };

  const cancelInlineEdit = () => {
    setIsEditingInline(false);
    setInlineEditData({
      name: '',
      status: '',
      start_at: '',
      end_at: ''
    });
  };

  const saveInlineEdit = () => {
    if (!selectedProject) return;
    
    updateProjectMutation.mutate({
      id: selectedProject,
      data: {
        name: inlineEditData.name,
        status: inlineEditData.status as 'active' | 'inactive' | 'closed',
        start_at: inlineEditData.start_at || undefined,
        end_at: inlineEditData.end_at || undefined,
      }
    });
    setIsEditingInline(false);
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

  // Filter projects based on search
  const filteredProjects = useMemo(() => {
    if (!projectsData?.projects) return [];
    if (!searchQuery.trim()) return projectsData.projects;
    
    const query = searchQuery.toLowerCase();
    return projectsData.projects.filter(project => 
      project.name.toLowerCase().includes(query) ||
      (project.description && project.description.toLowerCase().includes(query))
    );
  }, [projectsData, searchQuery]);

  // Filter datasets based on search
  const filteredDatasets = useMemo(() => {
    if (!availableDatasetsQuery.data) return [];
    if (!searchQuery.trim()) return availableDatasetsQuery.data;
    
    const query = searchQuery.toLowerCase();
    return availableDatasetsQuery.data.filter(dataset => 
      dataset.run_id.toLowerCase().includes(query) ||
      (dataset.run_name && dataset.run_name.toLowerCase().includes(query))
    );
  }, [availableDatasetsQuery.data, searchQuery]);

  // Find selected project object
  const selectedProjectObj = useMemo(() => 
    filteredProjects?.find(project => project.id === selectedProject), 
    [filteredProjects, selectedProject]
  );

  // Fetch detailed project data for expanded projects
  const expandedProjectsDetailQuery = useQuery({
    queryKey: ['expanded-projects-details', expandedProjects],
    queryFn: async () => {
      if (expandedProjects.length === 0) return {};
      const details = await Promise.all(
        expandedProjects.map(id => PROJECT_API.getProjectDetail(id))
      );
      return details.reduce((acc, detail) => {
        acc[detail.id] = detail;
        return acc;
      }, {} as Record<string, PROJECT_API.ProjectDetailResponse>);
    },
    enabled: expandedProjects.length > 0,
    refetchOnMount: true,
  });

  // Create project mutation
  const createProjectMutation = useMutation({
    mutationFn: PROJECT_API.createProject,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      setIsCreateModalOpen(false);
      const defaults = getDefaultDates();
      setNewProjectData({ name: '', description: '', status: 'active', start_at: defaults.start_at, end_at: defaults.end_at });
      toast({
        title: "Success",
        description: "Project created successfully",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create project",
        variant: "destructive",
      });
    },
  });

  // Update project mutation
  const updateProjectMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<PROJECT_API.ProjectCreate> }) =>
      PROJECT_API.updateProject(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      setEditingProject(null);
      toast({
        title: "Success",
        description: "Project updated successfully",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update project",
        variant: "destructive",
      });
    },
  });

  // Delete project mutation
  const deleteProjectMutation = useMutation({
    mutationFn: ({ projectId, forceDelete }: { projectId: string; forceDelete?: boolean }) => 
      PROJECT_API.deleteProject(projectId, forceDelete),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      setDeleteConfirmation({ open: false, projectId: null, forceDelete: false });
      setSelectedProject(null);
      toast({
        title: "Success",
        description: "Project deleted successfully",
      });
    },
    onError: (error: Error) => {
      setDeleteConfirmation({ open: false, projectId: null, forceDelete: false });
      toast({
        title: "Error",
        description: error.message || "Failed to delete project",
        variant: "destructive",
      });
    },
  });

  const startAnnotationMutation = useMutation({
    mutationFn: ({ datasetId, startDate, endDate, templateId }: { datasetId: string; startDate: string; endDate: string; templateId?: string }) => 
      DATASET_API.startAnnotation(datasetId, startDate, endDate, templateId),
    onSuccess: () => {
      setIsConfirmStartModalOpen(false);
      // update dataset details
      queryClient.invalidateQueries({ queryKey: ['dataset-details', selectedDataset] });
      // update dataset list within the project
      queryClient.invalidateQueries({ queryKey: ['expanded-projects-details', expandedProjects] });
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
      // update dataset list within the project
      queryClient.invalidateQueries({ queryKey: ['expanded-projects-details', expandedProjects] });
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
      // update dataset list within the project
      queryClient.invalidateQueries({ queryKey: ['expanded-projects-details', expandedProjects] });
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

  // Add datasets to project mutation
  const addDatasetsToProjectMutation = useMutation({
    mutationFn: ({ projectId, pipelineRunIds }: { projectId: string; pipelineRunIds: string[] }) =>
      PROJECT_API.addDatasetsToProject(projectId, pipelineRunIds),
    onSuccess: () => {
      // update project list
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      // update project details
      queryClient.invalidateQueries({ queryKey: ['project-detail', selectedProject] });
      // update dataset list assigned to projects
      queryClient.invalidateQueries({ queryKey: ['expanded-projects-details', expandedProjects] });
      // update dataset list without project
      queryClient.invalidateQueries({ queryKey: ['all-available-datasets'] });
      // update the list of unassigned datasets
      queryClient.invalidateQueries({ queryKey: ['available-datasets'] });
      setIsAddDatasetsModalOpen(false);
      toast({
        title: "Success",
        description: "Datasets added to project successfully",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to add datasets to project",
        variant: "destructive",
      });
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
      queryClient.invalidateQueries({ queryKey: ['expanded-projects-details', expandedProjects] });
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

  // Remove dataset from project mutation
  const removeDatasetFromProjectMutation = useMutation({
    mutationFn: ({ projectId, datasetId }: { projectId: string; datasetId: string }) =>
      PROJECT_API.removeDatasetsFromProject(projectId, [datasetId]),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      queryClient.invalidateQueries({ queryKey: ['all-available-datasets'] });
      queryClient.invalidateQueries({ queryKey: ['expanded-projects-details', expandedProjects] });
      queryClient.invalidateQueries({ queryKey: ['available-datasets'] });
      toast({
        title: "Success",
        description: "Dataset removed from project successfully",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to remove dataset from project",
        variant: "destructive",
      });
    },
  });

  // Delete dataset mutation
  const deleteDatasetMutation = useMutation({
    mutationFn: (batchId: string) => DATASET_API.deleteBatch(batchId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      queryClient.invalidateQueries({ queryKey: ['expanded-projects-details', expandedProjects] });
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

  const handleProjectSelect = (projectId: string) => {
    setSelectedProject(projectId);
    toggleProjectExpansion(projectId);
    setSelectedDataset(null);
  };

  const handleDatasetSelect = (datasetId: string) => {
    setSelectedDataset(datasetId);
    setSelectedProject(null);
  };

  const toggleProjectExpansion = (projectId: string) => {
    setExpandedProjects(prev =>
      prev.includes(projectId)
        ? prev.filter(id => id !== projectId)
        : [...prev, projectId]
    );
  };


  // Render project card component
  const renderProjectCard = (project: PROJECT_API.ProjectResponse) => {
    const isExpanded = expandedProjects.includes(project.id);
    const projectDetails = expandedProjectsDetailQuery.data?.[project.id];
    
    return (
      <Box key={project.id}>
        <Card
          variant={selectedProject === project.id ? 'soft' : 'outlined'}
          color={selectedProject === project.id ? 'primary' : 'neutral'}
          sx={{ cursor: 'pointer', '&:hover': { bgcolor: 'background.level1' } }}
          onClick={() => handleProjectSelect(project.id)}
        >
          <CardContent>
            {/* Project Header */}
            <Stack direction="row" spacing={2} alignItems="center">
              <IconButton
                size="sm"
                variant="plain"
                sx={{ color: 'neutral.500' }}
              >
                {isExpanded ? <FolderOpen size={20} /> : <Folder size={20} />}
              </IconButton>
              <Box sx={{ flex: 1 }}>
                <Typography level="title-sm">{project.name}</Typography>
                <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 0.5 }}>
                  <Chip
                    size="sm"
                    variant="soft"
                    color={project.status === 'active' ? 'success' : 'neutral'}
                  >
                    {project.status}
                  </Chip>
                  <Chip size="sm" variant="soft" color="primary">
                    {project.dataset_count} dataset{project.dataset_count !== 1 ? 's' : ''}
                  </Chip>
                </Stack>
              </Box>
              {/* Project Actions */}
              {hasPermission('project.create') && (
                <Tooltip title="Add Datasets" arrow>
                <IconButton
                  size="sm"
                  variant="soft"
                  color="primary"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedProject(project.id);
                    setSelectedDataset(null);
                    setIsAddDatasetsModalOpen(true);
                  }}
                >
                  <Plus size={14} />
                </IconButton>
              </Tooltip>
              )}
            </Stack>
          </CardContent>
        </Card>

        {/* Expanded Content - Datasets (Outside the card) */}
        {isExpanded && projectDetails?.datasets && projectDetails.datasets.length > 0 && (
          <Box sx={{ pl: 3, pt: 1, pb: 1 }}>
            <Stack spacing={1}>
              {projectDetails.datasets.map((dataset) => (
                <DatasetCard
                  key={dataset.id} 
                  dataset={dataset} 
                  hasBorder={true}
                  canRemove={true}
                  selected={selectedDataset === dataset.id}
                  onClick={() => handleDatasetSelect(dataset.id)}
                  onDoubleClick={(dataset) => {
                    setLocation(`/dataset-view/${dataset.id}`);
                  }}
                  onRemove={(dataset) => {
                    removeDatasetFromProjectMutation.mutate({ 
                      projectId: project.id, 
                      datasetId: dataset.id 
                    });
                  }}
                  onDownload={(dataset) => {
                    try {
                      DATASET_API.downloadRawDataset(dataset.id);
                    } catch (err: any) {
                      toast({ title: 'Download failed', description: err?.message || 'Could not download raw data zip.' });
                    }
                  }}
                />
              ))}
            </Stack>
          </Box>
        )}
      </Box>
    );
  };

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
      {projectsError && (
        <Alert
          color="danger"
          variant="soft"
          sx={{ mb: 3 }}
        >
          Failed to load projects: {(projectsError as Error).message}
        </Alert>
      )}
      
      <Grid container spacing={3}>
        {/* Left Panel - Project List */}
        <Grid xs={6} lg={6}>
          <Card variant="outlined" sx={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 400 }}>
            <Stack spacing={2} sx={{ flex: 1, minHeight: 0 }}>
              <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 3 }}>
                <Input
                  placeholder="Search projects or datasets..."
                  startDecorator={<Search size={20} />}
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  sx={{ flex: 1 }}
                />
                <Dropdown>
                  <MenuButton
                    variant="solid"
                    color="primary"
                    startDecorator={<Plus size={18} />}
                    disabled={createProjectMutation.isPending}
                  >
                    New
                  </MenuButton>
                  <Menu placement="bottom-end">
                    {hasPermission('project.create') && (
                    <MenuItem onClick={() => setIsCreateModalOpen(true)}>
                      <Plus size={16} style={{ marginRight: 2 }} />
                      Create Project
                    </MenuItem>
                    )}
                    {hasPermission('dataset.new.upload') && (
                    <MenuItem onClick={() => setIsUploadDatasetModalOpen(true)}>
                      <Upload size={16} style={{ marginRight: 2 }} />
                      Upload Dataset
                    </MenuItem>
                    )}
                  </Menu>
                </Dropdown>
              </Stack>
              {/* Combined Project List and Datasets List */}
              <Stack spacing={1} sx={{ maxHeight: 'calc(100vh - 200px)', overflow: 'auto' }}>
                {/* Project List as Cards */}
                {projectsLoading ? (
                  Array(3).fill(null).map((_, i) => (
                    <Card key={i} variant="outlined">
                      <CardContent>
                        <Stack direction="row" spacing={2} alignItems="center">
                          <Skeleton variant="circular" width={20} height={20} />
                          <Box sx={{ flex: 1 }}>
                            <Skeleton variant="text" width="80%" height={20} sx={{ mb: 0.5 }} />
                            <Skeleton variant="text" width="60%" height={16} />
                          </Box>
                          <Stack direction="row" spacing={1}>
                            <Skeleton variant="rectangular" width={60} height={20} />
                            <Skeleton variant="rectangular" width={60} height={20} />
                          </Stack>
                        </Stack>
                      </CardContent>
                    </Card>
                  ))
                ) : projectsError ? (
                  <Alert color="danger" variant="soft">Failed to load projects</Alert>
                ) : !filteredProjects || filteredProjects.length === 0 ? (
                  <Box sx={{ textAlign: 'center', py: 4, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                    <Package size={48} color="var(--joy-palette-neutral-400)" />
                    <Typography level="body-sm" color="neutral" sx={{ mt: 2 }}>
                      {searchQuery.trim() 
                        ? `No projects match your search "${searchQuery}"`
                        : "No projects found. Create your first project to get started."
                      }
                    </Typography>
                  </Box>
                ) : (
                  filteredProjects.map(renderProjectCard)
                )}

                {/* Divider */}
                {filteredDatasets && filteredDatasets.length > 0 && (
                  <Divider sx={{ my: 2 }}>
                    <Typography level="body-xs" color="neutral">
                      Available Datasets
                    </Typography>
                  </Divider>
                )}

                {/* All Available Datasets List */}
                {availableDatasetsQuery.isLoading ? (
                  Array(3).fill(null).map((_, i) => (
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
                ) : filteredDatasets && filteredDatasets.length > 0 
                ? filteredDatasets.map((dataset) => (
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
                : searchQuery.trim() && availableDatasetsQuery.data && availableDatasetsQuery.data.length > 0 && filteredDatasets.length === 0 ? (
                  <Box sx={{ textAlign: 'center', py: 2, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                    <Typography level="body-xs" color="neutral">
                      No datasets match your search "{searchQuery}"
                    </Typography>
                  </Box>
                ) : (<></>)}
              </Stack>
            </Stack>
          </Card>
        </Grid>

        {/* Right Panel - Selected Project Details */}
        <Grid xs={6} lg={6}>
          <Card variant="outlined" sx={{ flex: 1, height: '100%', overflowY: 'auto' }}>
            {!selectedProject && !selectedDataset && (
              <Stack
                alignItems="center"
                justifyContent="center"
                spacing={2}
                sx={{ py: 6 }}
              >
                <Package size={48} color="var(--joy-palette-neutral-400)" />
                <Typography level="h4">No Project Selected</Typography>
                <Typography level="body-sm" color="neutral">Select a project from the list to view details.</Typography>
              </Stack>
            )}
            {selectedProject && (
              <Box sx={{ p: 1 }}>
                {/* Project Header */}
                <Stack direction="row" spacing={2} alignItems="center" sx={{ mb: 2 }}>
                  <Box sx={{ flex: 1 }}>
                    <Stack direction="row" spacing={2} alignItems="center">
                      {isEditingInline ? (
                        <Input
                          value={inlineEditData.name}
                          onChange={(e) => setInlineEditData(prev => ({ ...prev, name: e.target.value }))}
                          sx={{ 
                            flex: 1,
                            minWidth: 0,
                            fontSize: 'var(--joy-fontSize-xl)',
                            fontWeight: 'var(--joy-fontWeight-lg)'
                          }}
                          variant="soft"
                        />
                      ) : (
                        <Typography level="h4">{selectedProjectObj?.name}</Typography>
                      )}
                      {isEditingInline ? (
                        <Select
                          value={inlineEditData.status}
                          onChange={(_, value) => setInlineEditData(prev => ({ ...prev, status: value as string }))}
                          size="sm"
                          variant="soft"
                        >
                          <Option value="active">Active</Option>
                          <Option value="inactive">Inactive</Option>
                          <Option value="closed">Closed</Option>
                        </Select>
                      ) : (
                        <Chip
                          size="sm"
                          variant="soft"
                          color={selectedProjectObj?.status === 'active' ? 'success' : 'neutral'}
                        >
                          {selectedProjectObj?.status}
                        </Chip>
                      )}
                    </Stack>
                  </Box>
                  {/* Project Actions */}
                  <Stack direction="row" spacing={1}>
                    {!isEditingInline ? (
                      <>
                        <IconButton
                          variant="plain"
                          color="neutral"
                          onClick={startInlineEdit}
                          title="Edit Project"
                        >
                          <Edit2 size={16} />
                        </IconButton>
                        <IconButton
                          variant="plain"
                          color="danger"
                          onClick={() => selectedProject && handleDeleteProject(selectedProject)}
                          title="Delete Project"
                        >
                          <Trash2 size={16} />
                        </IconButton>
                      </>
                    ) : (
                      <>
                        <IconButton
                          variant="soft"
                          color="success"
                          onClick={saveInlineEdit}
                          loading={updateProjectMutation.isPending}
                          title="Save Changes"
                        >
                          <Save size={16} />
                        </IconButton>
                        <IconButton
                          variant="soft"
                          color="neutral"
                          onClick={cancelInlineEdit}
                          disabled={updateProjectMutation.isPending}
                          title="Cancel"
                        >
                          <X size={16} />
                        </IconButton>
                      </>
                    )}
                  </Stack>
                </Stack>
                
                {/* Project Info */}
                <Card variant="plain" sx={{ mb: 2, p: 1 }}>
                  <Stack direction={{ sm: 'column' }} spacing={0.5} alignItems="flex-start">
                    <Typography level="body-sm" color="neutral">
                      <Calendar size={16} style={{ marginRight: 4, display: 'inline' }} />
                      <b>Created:</b> {selectedProjectObj ? format(new Date(selectedProjectObj.created_at), 'MMM dd, yyyy') : '-'}
                    </Typography>
                    <Typography level="body-sm" color="neutral">
                      <User size={16} style={{ marginRight: 4, display: 'inline' }} />
                      <b>Created by:</b> {selectedProjectObj?.created_by || '-'}
                    </Typography>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <CalendarDays size={16} />
                      <Typography level="body-sm" color="neutral"><b>Project Start Date:</b></Typography>
                      {isEditingInline ? (
                        <Input
                          type="datetime-local"
                          value={inlineEditData.start_at}
                          onChange={(e) => setInlineEditData(prev => ({ ...prev, start_at: e.target.value }))}
                          size="sm"
                          variant="soft"
                          sx={{ minWidth: 180 }}
                        />
                      ) : (
                        <Typography level="body-sm" color="neutral">
                          {selectedProjectObj?.start_at ? format(new Date(selectedProjectObj.start_at), 'MMM dd, yyyy') : '-'}
                        </Typography>
                      )}
                    </Stack>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <CalendarDays size={16} />
                      <Typography level="body-sm" color="neutral"><b>Project End Date:</b></Typography>
                      {isEditingInline ? (
                        <Input
                          type="datetime-local"
                          value={inlineEditData.end_at}
                          onChange={(e) => setInlineEditData(prev => ({ ...prev, end_at: e.target.value }))}
                          size="sm"
                          variant="soft"
                          sx={{ minWidth: 180 }}
                        />
                      ) : (
                        <Typography level="body-sm" color="neutral">
                          {selectedProjectObj?.end_at ? format(new Date(selectedProjectObj.end_at), 'MMM dd, yyyy') : '-'}
                        </Typography>
                      )}
                    </Stack>
                    <Typography level="body-sm" color="neutral">
                      <Database size={16} style={{ marginRight: 4, display: 'inline' }} />
                      <b>Datasets:</b> {selectedProjectObj?.dataset_count || 0}
                    </Typography>
                  </Stack>
                </Card>
                
                {/* Project Description */}
                {selectedProjectObj?.description && (
                  <Card variant="plain" sx={{ mb: 3, p: 1 }}>
                    <Typography level="body-sm" color="neutral">
                      {selectedProjectObj.description}
                    </Typography>
                  </Card>
                )}
                
                {/* Project Actions */}
                <Card variant="soft" sx={{ p: 3, textAlign: 'center', bgcolor: 'background.level1' }}>
                  <Typography level="body-sm" color="neutral">
                    💡 <strong>Tip:</strong> Use the + button on project cards to add datasets, or expand projects to view and manage their existing datasets.
                  </Typography>
                </Card>
              </Box>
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

      {/* Create/Edit Project Modal */}
      <CreateUpdateProjectModal
        open={isCreateModalOpen || !!editingProject}
        onClose={() => setIsCreateModalOpen(false)}
        editingProject={editingProject}
        newProjectData={newProjectData}
        setEditingProject={setEditingProject}
        setNewProjectData={setNewProjectData}
        onCreateProject={handleCreateProject}
        onUpdateProject={handleUpdateProject}
        isCreating={createProjectMutation.isPending}
        isUpdating={updateProjectMutation.isPending}
      />

      {/* Add Datasets Modal */}
      <AddDatasetsModal
        open={isAddDatasetsModalOpen}
        onClose={() => setIsAddDatasetsModalOpen(false)}
        projectId={selectedProject}
        projectName={selectedProjectObj?.name}
        onAddDatasets={(pipelineRunIds) => {
          if (selectedProject) {
            addDatasetsToProjectMutation.mutate({ projectId: selectedProject, pipelineRunIds });
          }
        }}
        isLoading={addDatasetsToProjectMutation.isPending}
      />

      {/* Upload Dataset Modal */}
      <UploadDatasetModal
        open={isUploadDatasetModalOpen}
        onClose={() => setIsUploadDatasetModalOpen(false)}
        isUploading={uploadDatasetMutation.isPending}
        onUpload={(formData) => {
          uploadDatasetMutation.mutate(formData);
        }}
      />

      {/* Delete Confirmation Modal */}
      <DeleteProjectModal
        open={deleteConfirmation.open}
        onClose={() => setDeleteConfirmation({ open: false, projectId: null, forceDelete: false })}
        projectId={deleteConfirmation.projectId}
        forceDelete={deleteConfirmation.forceDelete}
        onForceDeleteChange={(checked) => setDeleteConfirmation(prev => ({ ...prev, forceDelete: checked }))}
        onConfirm={confirmDeleteProject}
        project={selectedProjectObj}
        isDeleting={deleteProjectMutation.isPending}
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


export default Projects;