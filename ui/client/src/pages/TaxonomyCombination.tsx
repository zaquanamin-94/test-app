import { useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { formatDate } from "@/lib/utils";
import * as TAXONOMY_API from "@/api/taxonomy";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { mockTaxonomies, mockCategories } from "@/fixtures/taxonomy";
import { Taxonomy, TaxonomyCategory } from "@shared/schema";

import {
  Box,
  Typography,
  Button,
  Input,
  Select,
  Option,
  Card,
  CardContent,
  Chip,
  Modal,
  ModalDialog,
  ModalClose,
  DialogTitle,
  DialogContent,
  FormControl,
  FormHelperText,
  IconButton,
  Stack,
  Avatar,
  Grid,
  Alert,
  Skeleton,
  Sheet,
  Table,
  Checkbox,
  Snackbar,
  Tooltip,
} from '@mui/joy';
import { 
  Upload, 
  File, 
  FileText,
  Expand, 
  Download,
  Wand2,
  Search,
  Brush,
  Trash2,
  CornerDownRight as SubdirectoryArrowRightIcon,
  Copy,
} from "lucide-react";

interface CombinationListItem {
  filename: string;
  download_url: string | null;
  uploaded_at: string;
  type: 'generated' | 'uploaded';
  taxonomyOrder?: string[];
}

interface FileUploadForm {
  file: FileList;
}

const MODALITIES = ['text', 'audio', 'video', 'image', 'other'] as const;
type Modality = typeof MODALITIES[number];

// Add helper functions
const getTypeIcon = (modality: string) => {
  switch (modality) {
    case "text":
      return { icon: <FileText size={16} />, color: "primary" as const };
    case "audio":
      return { icon: <File size={16} />, color: "success" as const };
    case "image":
      return { icon: <File size={16} />, color: "warning" as const };
    case "video":
      return { icon: <File size={16} />, color: "danger" as const };
    default:
      return { icon: <File size={16} />, color: "neutral" as const };
  }
};

const organizeHierarchicalCategories = (categories: TaxonomyCategory[]): (TaxonomyCategory & { level: number })[] => {
  const categoryMap = new Map<string, TaxonomyCategory & { level: number }>();
  const rootCategories: (TaxonomyCategory & { level: number })[] = [];
  
  // First pass: Create a map of all categories with their levels
  categories.forEach(category => {
    categoryMap.set(category.id, { ...category, level: 0 });
  });
  
  // Second pass: Calculate levels and organize into hierarchy
  categories.forEach(category => {
    if (!category.parent_id) {
      rootCategories.push(categoryMap.get(category.id)!);
    }
  });
  
  // Function to recursively process a category and its children
  const processCategory = (categoryId: string, level: number): (TaxonomyCategory & { level: number })[] => {
    const result: (TaxonomyCategory & { level: number })[] = [];
    const category = categoryMap.get(categoryId);
    
    if (category) {
      category.level = level;
      result.push(category);
      
      // Find and process all children
      categories
        .filter(c => c.parent_id === categoryId)
        .forEach(child => {
          result.push(...processCategory(child.id, level + 1));
        });
    }
    
    return result;
  };
  
  // Process all root categories and their children
  const organizedCategories = rootCategories.reduce<(TaxonomyCategory & { level: number })[]>(
    (acc, category) => [...acc, ...processCategory(category.id, 0)],
    []
  );
  
  return organizedCategories;
};

export default function TaxonomyCombination() {
  const { toast } = useToast();
  const [selectedModality, setSelectedModality] = useState<Modality | 'all'>('all');
  const [selectedTaxonomies, setSelectedTaxonomies] = useState<string[]>([]);
  const [isFileDialogOpen, setIsFileDialogOpen] = useState(false);
  const [selectedTaxonomyForCategories, setSelectedTaxonomyForCategories] = useState<Taxonomy | null>(null);
  const [isCategoriesModalOpen, setIsCategoriesModalOpen] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCombination, setSelectedCombination] = useState<CombinationListItem | null>(null);
  const [excludedCategories, setExcludedCategories] = useState<Record<string, Set<string>>>({});
  const [selectedType, setSelectedType] = useState<'all' | 'uploaded' | 'generated'>('all');
  const [snackbarOpen, setSnackbarOpen] = useState(false);
  const [snackbarMessage, setSnackbarMessage] = useState("");
  
  const { control, handleSubmit, reset, formState: { errors } } = useForm<FileUploadForm>();

  const queryClient = useQueryClient();

  const { data: taxonomiesData, isLoading: isLoadingTaxonomies, error: taxonomiesError } = useQuery<Taxonomy[]>({
    queryKey: ['taxonomies'],
    queryFn: () => TAXONOMY_API.getAll() as Promise<Taxonomy[]>,
    staleTime: 60 * 1000, // 1 minute
  });

  if (taxonomiesError) {
    queryClient.setQueryData(['taxonomies'], mockTaxonomies);
  }

  const { data: combinationsData = [], isLoading: isLoadingCombinations, error: combinationsError } = useQuery<CombinationListItem[]>({
    queryKey: ['combinations', selectedType],
    queryFn: async () => {
      const response = await TAXONOMY_API.getCombinations(selectedType === 'all' ? undefined : selectedType);
      return response || []; // Ensure we always return an array
    },
    staleTime: 60 * 1000, // 1 minute
  });

  if (combinationsError) {
    queryClient.setQueryData(['combinations'], []);
  }

  const { data: categoriesData, isLoading: isLoadingCategories, error: categoriesError } = useQuery<TaxonomyCategory[]>({
    queryKey: ['taxonomies', selectedTaxonomyForCategories?.id, 'categories'],
    queryFn: () => selectedTaxonomyForCategories ? TAXONOMY_API.getCategories(selectedTaxonomyForCategories.id) : Promise.resolve([]),
    enabled: !!selectedTaxonomyForCategories,
    staleTime: 60 * 1000,
  });

  const taxonomies: Taxonomy[] = taxonomiesData || [];
  const categories: TaxonomyCategory[] = categoriesData || [];

  const uploadMutation = useMutation({
    mutationFn: (file: File) => TAXONOMY_API.uploadTaxonomyCombinations(file),
    onSuccess: (response, file) => {
      // Close modal and reset form
      setIsFileDialogOpen(false);
      reset();
      
      // Add the new combination to the React Query cache
      queryClient.setQueryData<CombinationListItem[]>(['combinations', selectedType], (oldData = []) => [{
        filename: response.filename,
        download_url: TAXONOMY_API.getDownloadCombinationURL(response),
        uploaded_at: response.uploaded_at,
        type: response.type
      }, ...oldData]);

      toast({
        title: "Success",
        description: "File uploaded successfully",
      });
    },
    onError: (error: any) => {
      console.error('Upload error:', error);
      setUploadError(error.message || 'Failed to upload file');
    }
  });

  const onSubmit = async (data: FileUploadForm) => {
    setUploadError(null);

    try {
      const file = data.file[0];
      
      // Validate file type
      if (!file.name.endsWith('.csv')) {
        throw new Error('Only CSV files are supported');
      }

      // Upload using mutation
      await uploadMutation.mutateAsync(file);
    } catch (error) {
      console.error('Upload error:', error);
      setUploadError(error instanceof Error ? error.message : 'Failed to upload file');
    }
  };

  const handleTaxonomySelect = (taxonomyId: string) => {
    setSelectedTaxonomies(prev => {
      if (prev.includes(taxonomyId)) {
        return prev.filter(id => id !== taxonomyId);
      } else {
        return [...prev, taxonomyId];
      }
    });
  };

  const getSelectionNumber = (taxonomyId: string): number => {
    return selectedTaxonomies.indexOf(taxonomyId) + 1;
  };

  const handleViewCategories = (event: React.MouseEvent, taxonomy: Taxonomy) => {
    event.stopPropagation(); // Prevent card selection when clicking view button
    setSelectedTaxonomyForCategories(taxonomy);
    setIsCategoriesModalOpen(true);
  };

  const getTaxonomyCategories = (taxonomyId: string) => {
    return categories.filter(category => category.taxonomy_id === taxonomyId);
  };

  const generateMutation = useMutation({
    mutationFn: (taxonomyIds: string[]) => TAXONOMY_API.generateCombinations(
      taxonomyIds,
      Object.fromEntries(
        Object.entries(excludedCategories).map(([taxonomyId, categoryIds]) => [
          taxonomyId,
          Array.from(categoryIds)
        ])
      )
    ),
    onSuccess: (response) => {
      // Add the new combination to the list
      queryClient.setQueryData<CombinationListItem[]>(['combinations', selectedType], (oldData = []) => [{
        filename: response.filename,
        download_url: TAXONOMY_API.getDownloadCombinationURL(response),
        uploaded_at: response.uploaded_at,
        type: response.type
      }, ...oldData]);

      toast({
        title: "Success",
        description: "Combinations generated successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to generate combinations",
        variant: "destructive"
      });
    }
  });

  const handleCategoryToggle = (taxonomyId: string, categoryId: string, categories: TaxonomyCategory[]) => {
    setExcludedCategories(prev => {
      const newExcluded = { ...prev };
      if (!newExcluded[taxonomyId]) {
        newExcluded[taxonomyId] = new Set();
      }
      
      // Find the current category and its children
      const getChildCategories = (parentId: string): string[] => {
        const children = categories.filter(cat => cat.parent_id === parentId);
        return children.reduce((acc: string[], child) => {
          return [...acc, child.id, ...getChildCategories(child.id)];
        }, []);
      };

      const isExcluding = !newExcluded[taxonomyId].has(categoryId);
      const childCategories = getChildCategories(categoryId);

      if (isExcluding) {
        // If we're excluding (unchecking), add this category and all its children
        newExcluded[taxonomyId].add(categoryId);
        childCategories.forEach(childId => {
          newExcluded[taxonomyId].add(childId);
        });
      } else {
        // If we're including (checking), remove this category and all its children
        newExcluded[taxonomyId].delete(categoryId);
        childCategories.forEach(childId => {
          newExcluded[taxonomyId].delete(childId);
        });
      }
      
      // Clean up if no exclusions remain
      if (newExcluded[taxonomyId].size === 0) {
        delete newExcluded[taxonomyId];
      }
      
      return newExcluded;
    });
  };

  const isCategoryExcluded = (taxonomyId: string, categoryId: string): boolean => {
    return excludedCategories[taxonomyId]?.has(categoryId) || false;
  };

  const isParentExcluded = (taxonomyId: string, category: TaxonomyCategory): boolean => {
    if (!category.parent_id) return false;
    return isCategoryExcluded(taxonomyId, category.parent_id);
  };

  const deleteMutation = useMutation({
    mutationFn: (combo: CombinationListItem) => TAXONOMY_API.deleteCombination(combo.filename, combo.type),
    onMutate: async (combo: CombinationListItem) => {
      // Cancel any outgoing refetches (so they don't overwrite our optimistic update)
      await queryClient.cancelQueries({ queryKey: ['combinations', selectedType] });

      // Snapshot the previous value
      const previousCombinations = queryClient.getQueryData<CombinationListItem[]>(['combinations', selectedType]);

      // Optimistically update to remove the combination
      queryClient.setQueryData<CombinationListItem[]>(['combinations', selectedType], (old = []) =>
        old.filter(c => c.filename !== combo.filename)
      );

      // Return context with the previous data for rollback
      return { previousCombinations };
    },
    onError: (err, combo, context) => {
      // Rollback to previous data if the mutation fails
      if (context?.previousCombinations) {
        queryClient.setQueryData(['combinations', selectedType], context.previousCombinations);
      }
      toast({
        title: 'Error',
        description: err.message || "Failed to delete combination",
        variant: 'destructive'
      });
    },
    onSuccess: () => {
      toast({
        title: 'Success',
        description: 'Combination deleted successfully',
        variant: 'default'
      });
    }
  });

  const handleGenerateCombinations = async () => {
    if (selectedTaxonomies.length === 0) return;
    
    try {
      await generateMutation.mutateAsync(selectedTaxonomies);
    } catch (error) {
      // Error is handled in mutation
    }
  };

  const handleDownload = async (combo: CombinationListItem) => {
    const download_url = TAXONOMY_API.getDownloadCombinationURL(combo);
    window.open(download_url, '_blank');
  };

  const handleCopyDownloadUrl = (e: React.MouseEvent, combo: CombinationListItem) => {
    e.stopPropagation();
    if (combo.download_url) {
      navigator.clipboard.writeText(combo.download_url);
      setSnackbarMessage("Download URL copied!");
      setSnackbarOpen(true);
    } else {
      setSnackbarMessage("No download URL available");
      setSnackbarOpen(true);
    }
  };

  const handleDelete = async (combo: CombinationListItem) => {
    try {
      await deleteMutation.mutateAsync(combo);
    } catch (error) {
      // Error is handled in mutation
    }
  };

  // Filter taxonomies by modality
  const filteredTaxonomies = taxonomies.filter(taxonomy => 
    selectedModality === 'all' || taxonomy.modality === selectedModality
  );

  const renderTypeFilter = () => (
    <FormControl size="sm" sx={{ minWidth: { xs: '100%', sm: '140px' } }}>
      <Select
        value={selectedType}
        onChange={(_, value) => setSelectedType(value as typeof selectedType)}
        placeholder="Filter by type"
        size="md"
      >
        <Option value="all">All Types</Option>
        <Option value="uploaded">Uploaded</Option>
        <Option value="generated">Generated</Option>
      </Select>
    </FormControl>
  );

  return (
    <Box sx={{ flex: 1, overflow: 'auto', p: 3, bgcolor: 'background.surface' }}>
      <Grid container spacing={3}>
        {/* Left Panel - Combinations List */}
        <Grid xs={12} lg={5}>
          <Card>
            <CardContent>
              <Typography level="h4" sx={{ mb: 2 }}>
                Combinations
              </Typography>
              
              <Stack spacing={2} sx={{ mb: 2 }}>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} width="100%">
                  <Input
                    startDecorator={<Search />}
                    placeholder="Search combinations..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    sx={{ flex: 1 }}
                  />
                  <Stack direction="row" spacing={1}>
                    {renderTypeFilter()}
                    <IconButton
                      onClick={() => setIsFileDialogOpen(true)}
                      variant="soft"
                      color="primary"
                    >
                      <Upload size={16} />
                    </IconButton>
                  </Stack>
                </Stack>
              </Stack>

              <Stack spacing={1} sx={{ maxHeight: 'calc(100vh - 300px)', overflow: 'auto' }}>
                {isLoadingCombinations ? (
                  <>
                    {[1, 2, 3].map((i) => (
                      <Card key={i} variant="outlined">
                        <CardContent>
                          <Stack direction="row" spacing={2} alignItems="center">
                            <Skeleton variant="circular" width={16} height={16} />
                            <Box sx={{ flex: 1 }}>
                              <Skeleton variant="text" width="80%" height={20} sx={{ mb: 0.5 }} />
                              <Skeleton variant="text" width="50%" height={16} />
                            </Box>
                            <Stack direction="row" spacing={1}>
                              <Skeleton variant="rectangular" width={32} height={32} />
                              <Skeleton variant="rectangular" width={32} height={32} />
                            </Stack>
                          </Stack>
                        </CardContent>
                      </Card>
                    ))}
                  </>
                ) : !combinationsData?.length ? (
                  <Box sx={{ textAlign: 'center', py: 4 }}>
                    <Typography level="body-sm" color="neutral">
                      No combinations found. Generate or upload combinations to get started.
                    </Typography>
                  </Box>
                ) : (
                  combinationsData
                    .filter(combo => 
                      combo?.filename?.toLowerCase().includes(searchQuery.toLowerCase())
                    )
                    .map(combo => (
                      <Card
                        key={combo.filename}
                        variant={selectedCombination?.filename === combo.filename ? "soft" : "outlined"}
                        color={selectedCombination?.filename === combo.filename ? "primary" : "neutral"}
                        sx={{ 
                          cursor: 'pointer',
                          '&:hover': { bgcolor: 'background.level1' }
                        }}
                        onClick={() => setSelectedCombination(combo)}
                      >
                        <CardContent>
                          <Stack direction="row" spacing={2} alignItems="center">
                            <Box sx={{ color: combo.type === 'generated' ? 'success.500' : 'primary.500' }}>
                              {combo.type === 'generated' ? <Wand2 size={16} /> : <FileText size={16} />}
                            </Box>
                            <Box sx={{ flex: 1 }}>
                              <Typography level="title-sm">{combo.filename}</Typography>
                              <Typography level="body-xs" color="neutral">
                                  {combo.type.charAt(0).toUpperCase() + combo.type.slice(1)} • {formatDate(combo.uploaded_at)}
                              </Typography>
                            </Box>
                            <Box sx={{ display: 'flex', gap: 1 }}>
                              <Tooltip title="Delete">
                                <IconButton
                                  size="sm"
                                  variant="plain"
                                  color="danger"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleDelete(combo);
                                  }}
                                >
                                  <Trash2 size={16} />
                                </IconButton>
                              </Tooltip>
                              <Tooltip title="Download">
                                <IconButton
                                  size="sm"
                                  variant="plain"
                                  color="primary"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleDownload(combo);
                                  }}
                                >
                                  <Download size={16} />
                                </IconButton>
                              </Tooltip>
                              <Tooltip title="Copy Download URL">
                                <IconButton
                                  size="sm"
                                  variant="plain"
                                  color="success"
                                  onClick={(e) => handleCopyDownloadUrl(e, combo)}
                                >
                                  <Copy size={16} />
                                </IconButton>
                              </Tooltip>
                            </Box>
                          </Stack>
                        </CardContent>
                      </Card>
                    ))
                )}
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        {/* Right Panel - Main Content */}
        <Grid xs={12} lg={7}>
          <Card>
            <CardContent>
              <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 3 }}>
                <Stack direction="row" spacing={2} alignItems="center">
                  <Select
                    placeholder="Filter by Data Modality"
                    value={selectedModality}
                    onChange={(_, value) => value && setSelectedModality(value as Modality | 'all')}
                    sx={{ minWidth: 200 }}
                  >
                    <Option value={'all'}>
                      All
                    </Option>
                    {MODALITIES.map((modality) => (
                      <Option key={modality} value={modality}>
                        {modality.charAt(0).toUpperCase() + modality.slice(1)}
                      </Option>
                    ))}
                  </Select>
                  <Button
                    variant="outlined"
                    color="neutral"
                    onClick={() => setSelectedTaxonomies([])}
                    disabled={selectedTaxonomies.length === 0}
                    startDecorator={<Brush size={16} />}
                  >
                    Clear Selection
                  </Button>
                </Stack>
                {selectedTaxonomies.length === 0 ? (
                  <Tooltip title="Select at least one taxonomy to generate combinations">
                    <span>
                      <Button
                        variant="solid"
                        color="primary"
                        startDecorator={<Wand2 />}
                        disabled
                        loading={generateMutation.isPending}
                        onClick={handleGenerateCombinations}
                      >
                        Generate Combinations
                      </Button>
                    </span>
                  </Tooltip>
                ) : (
                  <Button
                    variant="solid"
                    color="primary"
                    startDecorator={<Wand2 />}
                    disabled={selectedTaxonomies.length === 0}
                    loading={generateMutation.isPending}
                    onClick={handleGenerateCombinations}
                  >
                    Generate Combinations
                  </Button>
                )}
              </Stack>

              {/* Taxonomies Grid */}
              <Grid container spacing={2}>
                {isLoadingTaxonomies ? (
                  // Loading skeletons
                  Array(8).fill(null).map((_, index) => (
                    <Grid key={`skeleton-${index}`} xs={12} sm={6} md={4} lg={3}>
                      <Card key={`skeleton-card-${index}`} variant="outlined">
                        <CardContent>
                          <Stack spacing={1}>
                            <Stack direction="row" spacing={1}>
                              <Skeleton variant="rectangular" width={80} height={24} />
                            </Stack>
                            <Skeleton variant="text" width="90%" height={20} />
                            <Skeleton variant="rectangular" width={32} height={32} />
                          </Stack>
                        </CardContent>
                      </Card>
                    </Grid>
                  ))
                ) : (
                  filteredTaxonomies.map((taxonomy) => (
                    <Grid key={taxonomy.id} xs={12} sm={6} md={4} lg={3}>
                      <Card
                        variant="outlined"
                        sx={{
                          cursor: 'pointer',
                          position: 'relative',
                          transition: 'all 0.2s',
                          ...(selectedTaxonomies.includes(taxonomy.id) && {
                            borderColor: 'primary.500',
                            bgcolor: 'primary.50',
                          }),
                        }}
                        onClick={() => handleTaxonomySelect(taxonomy.id)}
                      >
                        <CardContent>
                          <Stack spacing={1}>
                            <Stack direction="row" alignItems="center" justifyContent="space-between">
                              <Typography level="title-lg">{taxonomy.name}</Typography>
                              {selectedTaxonomies.includes(taxonomy.id) && (
                                <Avatar
                                  size="sm"
                                  color="primary"
                                  sx={{
                                    position: 'absolute',
                                    top: 8,
                                    right: 8,
                                  }}
                                >
                                  {getSelectionNumber(taxonomy.id)}
                                </Avatar>
                              )}
                            </Stack>
                            <Stack direction="row" spacing={1}>
                              <Chip
                                size="sm"
                                variant="soft"
                                color="primary"
                              >
                                {taxonomy.modality}
                              </Chip>
                            </Stack>
                            <IconButton
                              size="sm"
                              color="neutral"
                              onClick={(e) => handleViewCategories(e, taxonomy)}
                              sx={{ alignSelf: 'flex-start', mt: 1 }}
                            >
                              <Expand size={16} />
                            </IconButton>
                          </Stack>
                        </CardContent>
                      </Card>
                    </Grid>
                  ))
                )}
              </Grid>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Upload File Modal */}
      <Modal open={isFileDialogOpen} onClose={() => setIsFileDialogOpen(false)}>
        <ModalDialog sx={{ minWidth: 500 }}>
          <DialogTitle>Upload Taxonomy Combinations</DialogTitle>
          <ModalClose />
          <DialogContent>
            <form onSubmit={handleSubmit(onSubmit)}>
              <Stack spacing={3}>
                <Typography level="body-sm" color="neutral">
                  Upload the CSV file containing the taxonomy combinations one at a time
                </Typography>
                {uploadError && (
                  <Alert color="danger" variant="soft">
                    {uploadError}
                  </Alert>
                )}
                
                <Controller
                  name="file"
                  control={control}
                  rules={{ required: 'Please select a file' }}
                  render={({ field: { onChange, value, ...field } }) => (
                    <FormControl error={!!errors.file}>
                      <Box
                        sx={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 1,
                          alignItems: 'start',
                        }}
                      >
                        <Button
                          component="label"
                          role={undefined}
                          tabIndex={-1}
                          variant="outlined"
                          color="neutral"
                          startDecorator={<Upload />}
                        >
                          Browse CSV
                          <input
                            {...field}
                            type="file"
                            accept=".csv"
                            onChange={(e) => {
                              onChange(e.target.files);
                              setUploadError(null);
                            }}
                            style={{ display: 'none' }}
                          />
                        </Button>
                        {value?.[0] && (
                          <Chip
                            variant="soft"
                            color="primary"
                            startDecorator={<FileText size={16} />}
                          >
                            {value[0].name}
                          </Chip>
                        )}
                      </Box>
                      {errors.file && (
                        <FormHelperText>{errors.file.message}</FormHelperText>
                      )}
                    </FormControl>
                  )}
                />
                
                <Stack direction="row" spacing={2}>
                  <Button
                    type="button"
                    variant="outlined"
                    color="neutral"
                    onClick={() => {
                      setIsFileDialogOpen(false);
                      reset();
                      setUploadError(null);
                    }}
                    sx={{ flex: 1 }}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    loading={isUploading}
                    variant="solid"
                    color="primary"
                    sx={{ flex: 1 }}
                  >
                    {isUploading ? 'Uploading...' : 'Upload'}
                  </Button>
                </Stack>
              </Stack>
            </form>
          </DialogContent>
        </ModalDialog>
      </Modal>

      {/* Categories Modal */}
      <Modal open={isCategoriesModalOpen} onClose={() => setIsCategoriesModalOpen(false)}>
        <ModalDialog 
          variant="plain"
          layout="fullscreen"
        >
          <Box sx={{ 
            display: 'flex', 
            flexDirection: 'column', 
            height: '100vh'
          }}>
            <Box sx={{ 
              p: 2, 
              display: 'flex', 
              alignItems: 'center', 
              gap: 1,
              borderBottom: '1px solid',
              borderColor: 'divider'
            }}>
              <ModalClose size="lg" variant="plain" sx={{ p: 2, borderRadius: '50%' }} />
              <Stack direction="row" spacing={1} alignItems="center">
                <Box sx={{ color: `${getTypeIcon(selectedTaxonomyForCategories?.modality || 'text').color}.500` }}>
                  {getTypeIcon(selectedTaxonomyForCategories?.modality || 'text').icon}
                </Box>
                <DialogTitle>
                  {selectedTaxonomyForCategories?.name} - Categories
                </DialogTitle>
                {selectedTaxonomyForCategories?.description && (
                <Box>
                  <Typography level="body-sm" color="neutral">
                    {selectedTaxonomyForCategories.description}
                  </Typography>
                </Box>
              )}
              </Stack>
            </Box>
            
            <DialogContent sx={{ 
              flex: 1, 
              overflowY: 'auto',
              p: 4
            }}>
              {isLoadingCategories ? (
                <Stack spacing={1}>
                  <Skeleton variant="rectangular" height={40} />
                  <Skeleton variant="rectangular" height={40} />
                  <Skeleton variant="rectangular" height={40} />
                </Stack>
              ) : !categories?.length ? (
                <Alert color="neutral" variant="soft">
                  No categories found in this taxonomy.
                </Alert>
              ) : (
                <Sheet 
                  variant="outlined" 
                  sx={{ 
                    borderRadius: 'md', 
                    overflow: 'auto',
                    p: 2,
                    mb: 2,
                    bgcolor: 'background.level1'
                  }}
                >
                  <Table 
                    variant="soft" 
                    borderAxis="both"
                    stickyHeader
                    hoverRow
                    sx={{ 
                      '& tr > *:first-child': { 
                        position: 'sticky', 
                        left: 0, 
                        bgcolor: 'background.surface' 
                      },
                      '& tr:hover > *:first-child': {
                        bgcolor: 'background.level1'
                      },
                      '& th': { 
                        py: 1.5,
                        px: 2
                      },
                      '& td': { 
                        py: 1,
                        px: 2
                      }
                    }}
                  >
                    <thead>
                      <tr>
                        <th style={{ width: '30%' }}>Category Name</th>
                        <th style={{ width: '40%' }}>Description</th>
                        <th style={{ width: '20%' }}>Prompt</th>
                        <th style={{ width: '10%' }}>Weightage</th>
                      </tr>
                    </thead>
                    <tbody>
                      {organizeHierarchicalCategories(categories).map((category: TaxonomyCategory & { level: number }) => {
                        const isParentExcludedValue = category.parent_id ? isCategoryExcluded(selectedTaxonomyForCategories?.id || '', category.parent_id) : false;
                        return (
                          <tr key={category.id}>
                            <td>
                              <Stack direction="row" spacing={1} alignItems="center">
                                <Box sx={{ width: category.level * 24 }} />
                                {category.level > 0 && (
                                  <Box sx={{ color: 'text.tertiary', width: 20 }}>
                                    <SubdirectoryArrowRightIcon size={16} />
                                  </Box>
                                )}
                                <Checkbox
                                  checked={!isCategoryExcluded(selectedTaxonomyForCategories?.id || '', category.id)}
                                  onChange={() => handleCategoryToggle(selectedTaxonomyForCategories?.id || '', category.id, categories)}
                                  disabled={isParentExcludedValue}
                                  sx={{ mr: 1 }}
                                />
                                <Typography>
                                  {category.name}
                                </Typography>
                              </Stack>
                            </td>
                            <td>
                              <Typography level="body-sm" noWrap>
                                {category.description || '-'}
                              </Typography>
                            </td>
                            <td>
                              <Typography level="body-sm" noWrap>
                                {category.prompt || '-'}
                              </Typography>
                            </td>
                            <td>
                              {category.weightage !== null ? (
                                <Chip 
                                  size="sm" 
                                  variant="soft"
                                >
                                  {category.weightage}
                                </Chip>
                              ) : (
                                '-'
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </Table>
                </Sheet>
              )}
            </DialogContent>
          </Box>
        </ModalDialog>
      </Modal>
      <Snackbar
        open={snackbarOpen}
        autoHideDuration={3000}
        onClose={() => setSnackbarOpen(false)}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
        color="success"
        variant="soft"
      >
        <Box sx={{ mr: 1, display: 'flex', alignItems: 'center' }}>
          <Copy size={16} />
        </Box>
        {snackbarMessage}
      </Snackbar>
    </Box>
  );
}