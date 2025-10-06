import { useState, useRef, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { z } from "zod";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toTitleCase, formatDate } from "@/lib/utils";
import { Taxonomy, TaxonomyCategory, User, DataModality, TaxonomyCreate, TaxonomyUpdate, TaxonomyCategoryCreate, TaxonomyCategoryUpdate } from "@shared/schema";
import { mockTaxonomies, mockCategories } from "@/fixtures/taxonomy";

// Joy UI imports
import {
  Box,
  Typography,
  Button,
  Input,
  Textarea,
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
  FormLabel,
  FormHelperText,
  IconButton,
  Skeleton,
  Stack,
  Grid,
  Divider,
  Alert,
  Dropdown,
  MenuButton,
  Menu,
  MenuItem,
  ListItemDecorator,
  Table,
  Sheet,
  Checkbox,
  Tooltip
} from '@mui/joy';

// Lucide React icons
import {
  Plus as AddIcon,
  Trash2 as DeleteIcon,
  Pencil as EditIcon,
  Folder as CategoryIcon,
  Type as TextFieldsIcon,
  Mic as MicIcon,
  Image as ImageIcon,
  Video as VideocamIcon,
  CornerDownRight as SubdirectoryArrowRightIcon,
  ChevronDown as ExpandMoreIcon,
  ChevronUp as ExpandLessIcon,
  MoreVertical as MoreVertIcon,
  Search as SearchIcon,
  Upload as UploadIcon,
  Expand,
  Trash as BulkDeleteIcon
} from 'lucide-react';

import * as TAXONOMY_API from "@/api/taxonomy";
import * as USER_API from "@/api/user";

// Define the input types that match our form data
interface TaxonomyCreateInput {
  name: string;
  description?: string;
  modality: "text" | "audio" | "image" | "video" | "other";
  created_by: string;
}

interface TaxonomyUpdateInput {
  id: string;
  name?: string;
  description?: string;
  modality?: "text" | "audio" | "image" | "video" | "other";
  updated_by: string;
}

const taxonomySchema = z.object({
  name: z.string().min(3, "Name must be at least 3 characters"),
  description: z.string().optional(),
  modality: z.enum(["text", "audio", "image", "video", "other"]) as z.ZodType<"text" | "audio" | "image" | "video" | "other">,
  created_by: z.string()
});

type TaxonomyFormData = z.infer<typeof taxonomySchema>;

const categorySchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  description: z.string().optional(),
  prompt: z.string().optional(),
  weightage: z.number().nullable().default(null),
  parent_id: z.string().nullable().optional()
});

const isValidDataModality = (value: string): value is DataModality => {
  return ['text', 'audio', 'image', 'video', 'other'].includes(value);
};

export default function TaxonomyManagement() {
  const [selectedTaxonomy, setSelectedTaxonomy] = useState<Taxonomy | null>(null);
  const [isTaxonomyDialogOpen, setIsTaxonomyDialogOpen] = useState(false);
  const [editingTaxonomy, setEditingTaxonomy] = useState<Taxonomy | null>(null);
  const [isCategoryDialogOpen, setIsCategoryDialogOpen] = useState(false);
  const [isHierarchyModalOpen, setIsHierarchyModalOpen] = useState(false);
  const [hierarchyTaxonomy, setHierarchyTaxonomy] = useState<Taxonomy | null>(null);
  const [expandedCategories, setExpandedCategories] = useState<string[]>([]);
  const [editingCategory, setEditingCategory] = useState<TaxonomyCategory | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [categorySearchQuery, setCategorySearchQuery] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [debug, setDebug] = useState(false);
  
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  // Update the query hooks with proper types
  const { data: taxonomiesData, isLoading: isLoadingTaxonomies, error: taxonomiesError } = useQuery<Taxonomy[]>({
    queryKey: ['taxonomies'],
    queryFn: TAXONOMY_API.getAll,
    staleTime: 60 * 1000, // 1 minute
  });

  const { data: usersData } = useQuery<User[]>({
    queryKey: ['users'],
    queryFn: USER_API.getAll,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
  
  const { data: categoriesData, isLoading: isLoadingCategories, error: categoriesError } = useQuery<TaxonomyCategory[]>({
    queryKey: ['taxonomies', selectedTaxonomy?.id, 'categories'],
    queryFn: () => selectedTaxonomy ? TAXONOMY_API.getCategories(selectedTaxonomy.id) : Promise.resolve([]),
    enabled: !!selectedTaxonomy,
    staleTime: 60 * 1000,
  });
  
  const { data: hierarchyData, isLoading: isLoadingHierarchy, error: hierarchyError } = useQuery<TaxonomyCategory[]>({
    queryKey: ['taxonomies', hierarchyTaxonomy?.id, 'categories'],
    queryFn: () => TAXONOMY_API.getCategories(hierarchyTaxonomy?.id || '') as Promise<TaxonomyCategory[]>,
    enabled: !!hierarchyTaxonomy,
    staleTime: 60 * 1000,
  });
  
  // Update the form hooks with proper types
  const { 
    control: taxonomyControl, 
    handleSubmit: handleTaxonomySubmit, 
    formState: { errors: taxonomyErrors },
    setValue: setTaxonomyValue
  } = useForm<TaxonomyFormData>({
    resolver: zodResolver(taxonomySchema),
    defaultValues: {
      name: "",
      description: "",
      modality: "text",
      created_by: usersData?.[0]?.id ?? "1"
    },
  });
  
  const { 
    control: categoryControl, 
    handleSubmit: handleCategorySubmit, 
    formState: { errors: categoryErrors },
    setValue: setCategoryValue
  } = useForm<z.infer<typeof categorySchema>>({
    resolver: zodResolver(categorySchema),
    defaultValues: {
      name: "",
      description: "",
      prompt: "",
      weightage: null,
      parent_id: null
    },
  });
  
  // Mutations for creating taxonomies and categories
  const createTaxonomyMutation = useMutation({
    mutationFn: (data: TaxonomyCreateInput) => TAXONOMY_API.createTaxonomy(data as TaxonomyCreate),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['taxonomies'] });
      setIsTaxonomyDialogOpen(false);
      setTaxonomyValue('name', '');
      setTaxonomyValue('description', '');
      setTaxonomyValue('modality', 'text');
      setTaxonomyValue('created_by', usersData?.[0]?.id ?? "1");
      toast({
        title: "Success",
        description: "Taxonomy created successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create taxonomy",
        variant: "destructive",
      });
    }
  });
  
  const updateTaxonomyMutation = useMutation({
    mutationFn: (data: TaxonomyUpdateInput & { id: string }) => 
      TAXONOMY_API.updateTaxonomy(data.id, {
        name: data.name,
        description: data.description,
        modality: data.modality,
        updated_by: data.updated_by
      } as TaxonomyUpdate),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['taxonomies'] });
      setIsTaxonomyDialogOpen(false);
      setEditingTaxonomy(null);
      toast({
        title: "Success",
        description: "Taxonomy updated successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update taxonomy",
        variant: "destructive",
      });
    }
  });

  const deleteTaxonomyMutation = useMutation({
    mutationFn: (id: string) => TAXONOMY_API.deleteTaxonomy(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['taxonomies'] });
      if (selectedTaxonomy) setSelectedTaxonomy(null);
      toast({
        title: "Success",
        description: "Taxonomy deleted successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete taxonomy",
        variant: "destructive",
      });
    }
  });

  const createCategoryMutation = useMutation({
    mutationFn: (data: z.infer<typeof categorySchema>) => 
      selectedTaxonomy ? TAXONOMY_API.createCategory(selectedTaxonomy.id, {
        ...data,
        taxonomy_id: selectedTaxonomy.id,
        created_by: selectedTaxonomy.created_by
      } as TaxonomyCategoryCreate) : Promise.reject("No taxonomy selected"),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['taxonomies', selectedTaxonomy?.id, 'categories'] });
      setIsCategoryDialogOpen(false);
      setCategoryValue('name', '');
      setCategoryValue('description', '');
      setCategoryValue('prompt', '');
      setCategoryValue('weightage', null);
      setCategoryValue('parent_id', null);
      toast({
        title: "Success",
        description: "Category created successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create category",
        variant: "destructive",
      });
    }
  });

  const updateCategoryMutation = useMutation({
    mutationFn: (data: z.infer<typeof categorySchema> & { id: string }) => 
      selectedTaxonomy ? TAXONOMY_API.updateCategory(data.id, {
        id: data.id,
        name: data.name,
        description: data.description,
        prompt: data.prompt,
        weightage: data.weightage,
        updated_by: selectedTaxonomy.created_by
      } as TaxonomyCategoryUpdate) : Promise.reject("No taxonomy selected"),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['taxonomies', selectedTaxonomy?.id, 'categories'] });
      setIsCategoryDialogOpen(false);
      setCategoryValue('name', '');
      setCategoryValue('description', '');
      setCategoryValue('prompt', '');
      setCategoryValue('weightage', null);
      setCategoryValue('parent_id', null);
      toast({
        title: "Success",
        description: "Category updated successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update category",
        variant: "destructive",
      });
    }
  });

  const deleteCategoryMutation = useMutation({
    mutationFn: (id: string) => 
      selectedTaxonomy ? TAXONOMY_API.deleteCategory(id) : Promise.reject("No taxonomy selected"),
    onSuccess: () => {
      queryClient.invalidateQueries({ 
        queryKey: ['taxonomies', selectedTaxonomy?.id, 'categories'] 
      });
      toast({
        title: "Success",
        description: "Category deleted successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete category",
        variant: "destructive",
      });
    }
  });
  
  const taxonomies: Taxonomy[] = taxonomiesData || [];
  const users: User[] = usersData || [];
  const categories: TaxonomyCategory[] = categoriesData || [];

  // Handle error and fallback to mock data if needed
  if (taxonomiesError) {
    queryClient.setQueryData(['taxonomies'], mockTaxonomies);
  }

  if (categoriesError) {
    queryClient.setQueryData(
      ['/api/taxonomies', selectedTaxonomy?.id, 'categories'],
      mockCategories.filter(c => c.taxonomy_id === selectedTaxonomy?.id)
    );
  }

  if (hierarchyError) {
    queryClient.setQueryData(
      ['/api/taxonomies', hierarchyTaxonomy?.id, 'categories'],
      mockCategories.filter(c => c.taxonomy_id === hierarchyTaxonomy?.id)
    );
  }
  
  // Form submission handlers
  const onSubmitTaxonomy = (data: z.infer<typeof taxonomySchema>) => {
    if (editingTaxonomy) {
      updateTaxonomyMutation.mutate({
        id: editingTaxonomy.id,
        name: data.name,
        description: data.description,
        modality: data.modality,
        updated_by: data.created_by,
      } as TaxonomyUpdateInput);
    } else {
      createTaxonomyMutation.mutate(data as TaxonomyCreateInput);
    }
  };
  
  const onSubmitCategory = (data: z.infer<typeof categorySchema>) => {
    createCategoryMutation.mutate(data);
  };
  
  const onDeleteTaxonomy = (id: string) => {
    if (window.confirm("Are you sure you want to delete this taxonomy? This action cannot be undone.")) {
      deleteTaxonomyMutation.mutate(id);
    }
  };
  
  const handleEditTaxonomy = (taxonomy: Taxonomy) => {
    setEditingTaxonomy(taxonomy);
    setTaxonomyValue('name', taxonomy.name);
    setTaxonomyValue('description', taxonomy.description || '');
    setTaxonomyValue('modality', taxonomy.modality as TaxonomyFormData['modality']);
    setTaxonomyValue('created_by', taxonomy.created_by);
    setIsTaxonomyDialogOpen(true);
  };
  
  // Helper functions
  const getTypeIcon = (modality: string) => {
    switch (modality) {
      case "text":
        return { icon: <TextFieldsIcon size={16} />, color: "primary" as const };
      case "audio":
        return { icon: <MicIcon size={16} />, color: "success" as const };
      case "image":
        return { icon: <ImageIcon size={16} />, color: "warning" as const };
      case "video":
        return { icon: <VideocamIcon size={16} />, color: "danger" as const };
      default:
        return { icon: <CategoryIcon size={16} />, color: "neutral" as const };
    }
  };

  const toggleExpand = (categoryId: string) => {
    setExpandedCategories(prev => 
      prev.includes(categoryId) 
        ? prev.filter(id => id !== categoryId)
        : [...prev, categoryId]
    );
  };

  const isExpanded = (categoryId: string) => expandedCategories.includes(categoryId);

  const handleAddCategory = () => {
    setCategoryValue('name', '');
    setCategoryValue('description', '');
    setCategoryValue('prompt', '');
    setCategoryValue('weightage', null);
    setCategoryValue('parent_id', null);
    setIsCategoryDialogOpen(true);
  };

  const handleAddSubcategory = (parentId: string) => {
    setCategoryValue('name', '');
    setCategoryValue('description', '');
    setCategoryValue('prompt', '');
    setCategoryValue('weightage', null);
    setCategoryValue('parent_id', parentId);
    setIsCategoryDialogOpen(true);
  };

  const handleEditCategory = (category: TaxonomyCategory) => {
    setCategoryValue('name', category.name);
    setCategoryValue('description', category.description || '');
    setCategoryValue('prompt', category.prompt || '');
    setCategoryValue('weightage', category.weightage || null);
    setCategoryValue('parent_id', category.parent_id || null);
    setEditingCategory(category);
    setIsCategoryDialogOpen(true);
  };

  const handleViewHierarchy = (taxonomy: Taxonomy) => {
    setHierarchyTaxonomy(taxonomy);
    setIsHierarchyModalOpen(true);
  };

  const handleDeleteCategory = (category: TaxonomyCategory) => {
    if (window.confirm("Are you sure you want to delete this category and all its subcategories? This action cannot be undone.")) {
      deleteCategoryMutation.mutate(category.id);
    }
  };

  const renderHierarchyNode = (category: TaxonomyCategory, level: number = 0) => {
    const hierarchyCategories = hierarchyData || [];
    const hierarchyChildren = hierarchyCategories.filter((c: TaxonomyCategory) => c.parent_id === category.id);
  
    return (
      <Box key={category.id} sx={{ ml: level * 3, mb: 1 }}>
        <Stack direction="row" spacing={1} alignItems="center">
          <Box sx={{ 
            visibility: level === 0 ? 'hidden' : 'visible',
            fontSize: 16, 
            color: 'text.tertiary' 
          }}>
            <SubdirectoryArrowRightIcon size={16} />
          </Box>
          <Typography level="body-sm">
            {category.name}
            {category.weightage && category.weightage !== null && (
              <Chip 
                size="sm" 
                variant="soft"
                sx={{ ml: 1 }}
              >
                {category.weightage}
              </Chip>
            )}
          </Typography>
        </Stack>
        {hierarchyChildren.map((child: TaxonomyCategory) => renderHierarchyNode(child, level + 1))}
      </Box>
    );
  };

  // Helper function to get all parent category IDs
  const getParentCategoryIds = (categoryId: string, allCategories: TaxonomyCategory[]): string[] => {
    const category = allCategories.find(c => c.id === categoryId);
    if (!category || !category.parent_id) return [];
    return [...getParentCategoryIds(category.parent_id, allCategories), category.parent_id];
  };

  // Helper function to check if a category or any of its descendants match the search query
  const categoryMatchesSearch = (category: TaxonomyCategory, searchLower: string, allCategories: TaxonomyCategory[]): boolean => {
    // Check if the current category matches
    const directMatch = 
      category.name.toLowerCase().includes(searchLower) ||
      category.description?.toLowerCase().includes(searchLower) ||
      category.prompt?.toLowerCase().includes(searchLower) ||
      (category.weightage?.toString() || "").includes(searchLower);

    if (directMatch) return true;

    // Check if any descendants match
    const children = allCategories.filter(c => c.parent_id === category.id);
    return children.some(child => categoryMatchesSearch(child, searchLower, allCategories));
  };

  // Update the useEffect for search to work with the new expandedCategories type
  useEffect(() => {
    // Skip the effect if categories aren't loaded yet
    if (!categories?.length) return;

    if (!categorySearchQuery) {
      // Only update if there are expanded categories to clear
      if (expandedCategories.length > 0) {
        setExpandedCategories([]);
      }
      return;
    }

    const searchLower = categorySearchQuery.toLowerCase();
    const newExpandedCategories = new Set<string>();

    // Helper function to collect all parent IDs for a category
    const collectParentIds = (categoryId: string, visited = new Set<string>()) => {
      if (visited.has(categoryId)) return; // Prevent infinite recursion
      visited.add(categoryId);
      
      const category = categories.find(c => c.id === categoryId);
      if (!category?.parent_id) return;
      
      newExpandedCategories.add(category.parent_id);
      collectParentIds(category.parent_id, visited);
    };

    // Find all categories that match the search and collect their parent IDs
    categories.forEach(category => {
      const matches = 
        category.name.toLowerCase().includes(searchLower) ||
        category.description?.toLowerCase().includes(searchLower) ||
        category.prompt?.toLowerCase().includes(searchLower);

      if (matches) {
        collectParentIds(category.id);
      }
    });

    // Convert Set to array and compare with current state
    const newExpandedArray = Array.from(newExpandedCategories);
    const hasChanges = 
      expandedCategories.length !== newExpandedArray.length ||
      expandedCategories.some(id => !newExpandedCategories.has(id)) ||
      newExpandedArray.some(id => !expandedCategories.includes(id));

    // Only update state if there are actual changes
    if (hasChanges) {
      setExpandedCategories(newExpandedArray);
    }
  }, [categorySearchQuery, categories]); // Remove expandedCategories from dependencies

  const renderCategory = (category: TaxonomyCategory, level: number = 0) => {
    const categoryChildren = categories.filter(c => c.parent_id === category.id);
    const hasChildren = categoryChildren.length > 0;

    return (
      <Box key={category.id}>
        <Card 
          variant="outlined"
          sx={{ 
            mb: 1,
            ml: level * 3,
            '&:hover': { bgcolor: 'background.level1' }
          }}
        >
          <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
            <Stack direction="row" spacing={1} alignItems="flex-start">
              {hasChildren && (
                <IconButton 
                  size="sm" 
                  variant="plain"
                  color="neutral"
                  onClick={() => toggleExpand(category.id)}
                >
                  {isExpanded(category.id) ? <ExpandLessIcon size={16} /> : <ExpandMoreIcon size={16} />}
                </IconButton>
              )}
              <Box sx={{ flex: 1 }}>
                <Stack direction="row" spacing={1} alignItems="center">
                  <Typography level="title-sm">
                    {category.name}
                  </Typography>
                  {category.weightage && category.weightage !== null && (
                    <Chip 
                      size="sm" 
                      variant="soft"
                    >
                      {category.weightage}
                    </Chip>
                  )}
                </Stack>
                {category.description && (
                  <Typography level="body-xs" color="neutral" sx={{ mt: 0.5 }}>
                    {category.description}
                  </Typography>
                )}
                {category.prompt && (
                  <Typography 
                    level="body-xs" 
                    sx={{ 
                      mt: 1,
                      p: 1,
                      bgcolor: 'background.level1',
                      borderRadius: 'sm',
                      fontFamily: 'code'
                    }}
                  >
                    {category.prompt}
                  </Typography>
                )}
              </Box>
              <Dropdown>
                <MenuButton
                  slots={{ root: IconButton }}
                  slotProps={{ root: { variant: 'plain', size: 'sm', color: 'neutral' } }}
                >
                  <MoreVertIcon size={16} />
                </MenuButton>
                <Menu placement="bottom-end">
                  <MenuItem onClick={() => handleAddSubcategory(category.id)}>
                    <ListItemDecorator>
                      <AddIcon size={16} />
                    </ListItemDecorator>
                    Add Subcategory
                  </MenuItem>
                  <MenuItem onClick={() => handleEditCategory(category)}>
                    <ListItemDecorator>
                      <EditIcon size={16} />
                    </ListItemDecorator>
                    Edit
                  </MenuItem>
                  <MenuItem 
                    color="danger" 
                    onClick={() => handleDeleteCategory(category)}
                  >
                    <ListItemDecorator>
                      <DeleteIcon size={16} />
                    </ListItemDecorator>
                    Delete
                  </MenuItem>
                </Menu>
              </Dropdown>
            </Stack>
          </CardContent>
        </Card>
        {isExpanded(category.id) && hasChildren && categoryChildren.map(child => renderCategory(child, level + 1))}
      </Box>
    );
  };

  // Update the categories filtering in the categoriesSection
  const categoriesSection = (
    <Box>
      <Stack direction="row" spacing={2} alignItems="center" sx={{ mb: 2 }}>
        <Typography level="title-sm" color="neutral">
          Categories
        </Typography>
        <Input 
          size="sm"
          placeholder="Search categories..."
          value={categorySearchQuery}
          onChange={(e) => setCategorySearchQuery(e.target.value)}
          sx={{ flex: 1 }}
          startDecorator={<SearchIcon />}
        />
      </Stack>
      
      {isLoadingCategories ? (
        <Stack spacing={1}>
          <Skeleton variant="rectangular" height={40} />
          <Skeleton variant="rectangular" height={40} />
          <Skeleton variant="rectangular" height={40} />
        </Stack>
      ) : categories.length === 0 ? (
        <Alert color="neutral" variant="soft">
          No categories found. Add your first category to get started.
        </Alert>
      ) : (
        <Box>
          {categories
            .filter(category => !category.parent_id)
            .filter(category => {
              if (!categorySearchQuery) return true;
              return category.name.toLowerCase().includes(categorySearchQuery.toLowerCase()) ||
                     category.description?.toLowerCase().includes(categorySearchQuery.toLowerCase()) ||
                     category.prompt?.toLowerCase().includes(categorySearchQuery.toLowerCase());
            })
            .map(category => renderCategory(category, 0))}
        </Box>
      )}
      {debug && (
        <Box sx={{ mt: 2, p: 2, bgcolor: 'background.level1' }}>
          <Typography level="body-sm">Debug Info:</Typography>
          <pre>{JSON.stringify({ expandedCategories }, null, 2)}</pre>
        </Box>
      )}
    </Box>
  );

  // Update the taxonomy cards section
  const taxonomyCards = (
          <Card>
            <CardContent>
              <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 2 }}>
                <Typography level="h4">
                  Taxonomies
                </Typography>
                <Tooltip title="Create New Taxonomy" variant="soft" color="primary">
                  <IconButton
                    color="primary"
                    variant="soft"
                    onClick={() => setIsTaxonomyDialogOpen(true)}
                    aria-label="Add New Taxonomy"
                  >
                    <AddIcon size={20} />
                  </IconButton>
                </Tooltip>
              </Stack>
              
              <Input 
                placeholder="Search taxonomies..." 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                sx={{ mb: 2 }}
              />
              
              <Stack spacing={1} sx={{ maxHeight: 'calc(100vh - 300px)', overflow: 'auto' }}>
                {isLoadingTaxonomies ? (
                  <>
                    <Skeleton variant="rectangular" height={60} />
                    <Skeleton variant="rectangular" height={60} />
                    <Skeleton variant="rectangular" height={60} />
                  </>
                ) : taxonomies.length === 0 ? (
                  <Box sx={{ textAlign: 'center', py: 4 }}>
                    <Typography level="body-sm" color="neutral">
                      No taxonomies found. Create your first taxonomy to get started.
                    </Typography>
                  </Box>
                ) : (
                  taxonomies
                    .filter(taxonomy => 
                      taxonomy.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                      taxonomy.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                      taxonomy.modality.toLowerCase().includes(searchQuery.toLowerCase())
                    )
                    .map(taxonomy => {
                      const { icon, color } = getTypeIcon(taxonomy.modality);
                      const isSelected = selectedTaxonomy?.id === taxonomy.id;
                      
                      return (
                        <Card 
                          key={taxonomy.id}
                          variant={isSelected ? "soft" : "outlined"}
                          color={isSelected ? "primary" : "neutral"}
                          sx={{ 
                            cursor: 'pointer',
                            '&:hover': { bgcolor: 'background.level1' }
                          }}
                        >
                          <CardContent>
                            <Stack direction="row" spacing={2} alignItems="center">
                              <Box 
                                sx={{ color: `${color}.500` }}
                                onClick={() => setSelectedTaxonomy(taxonomy)}
                              >
                                {icon}
                              </Box>
                              <Box 
                                sx={{ flex: 1 }}
                                onClick={() => setSelectedTaxonomy(taxonomy)}
                              >
                                <Typography level="title-sm">{taxonomy.name}</Typography>
                                <Typography level="body-xs" color="neutral">
                                  {toTitleCase(taxonomy.modality)} • {formatDate(taxonomy.updated_at)}
                                </Typography>
                              </Box>
                              <Stack direction="row" spacing={1}>
                                <IconButton
                                  size="sm"
                                  variant="plain"
                                  color="neutral"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleViewHierarchy(taxonomy);
                                  }}
                                >
                                  <Expand size={16} />
                                </IconButton>
                              </Stack>
                            </Stack>
                          </CardContent>
                        </Card>
                      );
                    })
                )}
              </Stack>
            </CardContent>
          </Card>
  );

  // Add this helper function before the hierarchyModal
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

  // Add this new mutation for bulk delete
  const bulkDeleteCategoriesMutation = useMutation({
    mutationFn: (categoryIds: string[]) => 
      TAXONOMY_API.bulkDeleteCategories(categoryIds),
    onSuccess: () => {
      queryClient.invalidateQueries({ 
        queryKey: ['taxonomies', hierarchyTaxonomy?.id, 'categories'] 
      });
      setSelectedCategories([]);
      toast({
        title: "Success",
        description: "Selected categories deleted successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete selected categories",
        variant: "destructive",
      });
    }
  });

  const handleBulkDelete = () => {
    if (window.confirm(`Are you sure you want to delete ${selectedCategories.length} selected categories? This action cannot be undone.`)) {
      bulkDeleteCategoriesMutation.mutate(selectedCategories);
    }
  };

  // Add these helper functions for hierarchical selection
  const getAllChildrenIds = (categoryId: string, categories: TaxonomyCategory[]): string[] => {
    const children = categories.filter(c => c.parent_id === categoryId);
    return [
      ...children.map(child => child.id),
      ...children.flatMap(child => getAllChildrenIds(child.id, categories))
    ];
  };

  const handleSelectCategory = (categoryId: string, checked: boolean) => {
    if (!hierarchyData) return;

    const childrenIds = getAllChildrenIds(categoryId, hierarchyData);
    const idsToUpdate = [categoryId, ...childrenIds];

    if (checked) {
      setSelectedCategories(prev => Array.from(new Set([...prev, ...idsToUpdate])));
    } else {
      setSelectedCategories(prev => prev.filter(id => !idsToUpdate.includes(id)));
    }
  };

  // Update handleSelectAllCategories to use the same helper function
  const handleSelectAllCategories = (checked: boolean) => {
    if (checked) {
      const allCategoryIds = (hierarchyData || []).map(category => category.id);
      setSelectedCategories(allCategoryIds);
    } else {
      setSelectedCategories([]);
    }
  };

  // Update the hierarchyModal to include bulk delete functionality
  const hierarchyModal = (
    <Modal 
      open={isHierarchyModalOpen} 
      onClose={() => {
        setIsHierarchyModalOpen(false);
        setHierarchyTaxonomy(null);
        setSelectedCategories([]);
      }}
    >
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
            <ModalClose 
              size="lg" 
              variant="plain" 
              sx={{ p: 2, borderRadius: '50%' }}
              onClick={() => {
                setIsHierarchyModalOpen(false);
                setHierarchyTaxonomy(null);
                setSelectedCategories([]);
              }}
            />
            <Stack 
              direction="row" 
              spacing={1} 
              alignItems="center" 
              sx={{ flex: 1, mr: 8 }}
            >
              <Box sx={{ color: `${getTypeIcon(hierarchyTaxonomy?.modality || 'text').color}.500` }}>
                {getTypeIcon(hierarchyTaxonomy?.modality || 'text').icon}
              </Box>
              <DialogTitle>
                {hierarchyTaxonomy?.name} - Categories
              </DialogTitle>
              {hierarchyTaxonomy?.description && (
                <Typography level="body-sm" color="neutral">
                  {hierarchyTaxonomy.description}
                </Typography>
              )}
            </Stack>
            {selectedCategories.length > 0 && (
              <Stack direction="row" spacing={2} alignItems="center" sx={{ mr: 4 }}>
                <Typography level="body-sm">
                  {selectedCategories.length} selected
                </Typography>
                <Button
                  size="sm"
                  variant="outlined"
                  color="danger"
                  startDecorator={<BulkDeleteIcon size={16} />}
                  onClick={handleBulkDelete}
                  loading={bulkDeleteCategoriesMutation.isPending}
                >
                  Delete Selected
                </Button>
              </Stack>
            )}
          </Box>
          
          <DialogContent sx={{ 
            flex: 1, 
            overflowY: 'auto',
            p: 4
          }}>
            {isLoadingHierarchy ? (
              <Stack spacing={1}>
                <Skeleton variant="rectangular" height={40} />
                <Skeleton variant="rectangular" height={40} />
                <Skeleton variant="rectangular" height={40} />
              </Stack>
            ) : (hierarchyData || []).length === 0 ? (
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
                    '& tr > *:first-of-type': { 
                      position: 'sticky', 
                      left: 0, 
                      bgcolor: 'background.surface' 
                    },
                    '& tr:hover > *:first-of-type': {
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
                      <th style={{ width: '50px' }}>
                        <Checkbox
                          size="sm"
                          checked={selectedCategories.length === (hierarchyData || []).length}
                          indeterminate={selectedCategories.length > 0 && selectedCategories.length < (hierarchyData || []).length}
                          onChange={(event) => handleSelectAllCategories(event.target.checked)}
                        />
                      </th>
                      <th style={{ width: '30%' }}>Category Name</th>
                      <th style={{ width: '40%' }}>Description</th>
                      <th style={{ width: '20%' }}>Prompt</th>
                      <th style={{ width: '10%' }}>Weightage</th>
                    </tr>
                  </thead>
                  <tbody>
                    {organizeHierarchicalCategories(hierarchyData || []).map((category: TaxonomyCategory & { level: number }) => (
                      <tr key={category.id}>
                        <td>
                          <Checkbox
                            size="sm"
                            checked={selectedCategories.includes(category.id)}
                            onChange={(event) => handleSelectCategory(category.id, event.target.checked)}
                          />
                        </td>
                        <td>
                          <Stack direction="row" spacing={1} alignItems="center">
                            <Box sx={{ width: category.level * 24 }} />
                            {category.level > 0 && (
                              <Box sx={{ color: 'text.tertiary', width: 20 }}>
                                <SubdirectoryArrowRightIcon size={16} />
                              </Box>
                            )}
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
                    ))}
                  </tbody>
                </Table>
              </Sheet>
            )}
          </DialogContent>
        </Box>
      </ModalDialog>
    </Modal>
  );

  // Update the category form content
  const categoryFormContent = (
    <form onSubmit={handleCategorySubmit((data) => {
      if (editingCategory) {
        updateCategoryMutation.mutate({ ...data, id: editingCategory.id });
      } else {
        createCategoryMutation.mutate(data);
      }
    })}>
      <Stack spacing={2}>
        <Controller
          name="name"
          control={categoryControl}
          render={({ field }) => (
            <FormControl error={!!categoryErrors.name}>
              <FormLabel>Name</FormLabel>
              <Input placeholder="e.g., Support, Query, Positive" {...field} />
              {categoryErrors.name && (
                <FormHelperText>{categoryErrors.name.message}</FormHelperText>
              )}
            </FormControl>
          )}
        />
        
        <Controller
          name="description"
          control={categoryControl}
          render={({ field }) => (
            <FormControl>
              <FormLabel>Description</FormLabel>
              <Textarea 
                placeholder="Describe this category..." 
                minRows={2}
                {...field}
                value={field.value || ""}
              />
            </FormControl>
          )}
        />

        <Controller
          name="prompt"
          control={categoryControl}
          render={({ field }) => (
            <FormControl>
              <FormLabel>Prompt</FormLabel>
              <Textarea 
                placeholder="Enter the prompt for this category..."
                minRows={3}
                {...field}
                value={field.value || ""}
              />
              <FormHelperText>
                Define the prompt that will be used to identify this category
              </FormHelperText>
            </FormControl>
          )}
        />

        <Controller
          name="weightage"
          control={categoryControl}
          render={({ field: { onChange, value, ...field } }) => (
            <FormControl error={!!categoryErrors.weightage}>
              <FormLabel>Weightage (Optional)</FormLabel>
              <Input
                {...field}
                value={value === null ? '' : value}
                slotProps={{
                  input: {
                    type: 'number',
                    step: '0.1',
                    min: '0'
                  }
                }}
                onChange={(e) => {
                  const value = e.target.value;
                  onChange(value === '' ? null : parseFloat(value));
                }}
              />
              <FormHelperText>
                Optional weightage for this category
              </FormHelperText>
              {categoryErrors.weightage && (
                <FormHelperText>{categoryErrors.weightage.message}</FormHelperText>
              )}
            </FormControl>
          )}
        />
        
        <Controller
          name="parent_id"
          control={categoryControl}
          render={({ field }) => (
            <FormControl>
              <FormLabel>Parent Category (Optional)</FormLabel>
              <Select
                value={field.value?.toString() || ""}
                onChange={(_, value) => field.onChange(value ? value : null)}
              >
                <Option value="">None (Top-level category)</Option>
                {categories.map(category => (
                  <Option key={category.id} value={category.id}>
                    {category.name}
                  </Option>
                ))}
              </Select>
              <FormHelperText>
                Select a parent category to create a hierarchy
              </FormHelperText>
            </FormControl>
          )}
        />
        
        <Stack direction="row" spacing={1} justifyContent="flex-end" sx={{ mt: 2 }}>
          <Button 
            variant="outlined" 
            onClick={() => {
              setIsCategoryDialogOpen(false);
              setEditingCategory(null);
            }}
          >
            Cancel
          </Button>
          <Button 
            type="submit" 
            loading={createCategoryMutation.isPending || updateCategoryMutation.isPending}
          >
            {editingCategory ? 'Update' : 'Add'} Category
          </Button>
        </Stack>
      </Stack>
    </form>
  );

  // Replace the existing category dialog content with the new form
  const categoryDialog = (
    <Modal open={isCategoryDialogOpen} onClose={() => setIsCategoryDialogOpen(false)}>
      <ModalDialog>
        <ModalClose />
        <DialogTitle>Add Category to {selectedTaxonomy?.name}</DialogTitle>
        <DialogContent>
          Add a new category to organize and classify data within this taxonomy.
        </DialogContent>
        {categoryFormContent}
      </ModalDialog>
    </Modal>
  );

  // Update the taxonomy dialog content
  const taxonomyDialog = (
    <Modal open={isTaxonomyDialogOpen} onClose={() => {
      setIsTaxonomyDialogOpen(false);
      setEditingTaxonomy(null);
      setTaxonomyValue('name', '');
      setTaxonomyValue('description', '');
      setTaxonomyValue('modality', 'text');
      setTaxonomyValue('created_by', usersData?.[0]?.id ?? "1");
    }}>
      <ModalDialog 
        variant="outlined"
        size="lg"
        sx={{ 
          maxWidth: '600px',
          width: '100%'
        }}
      >
        <ModalClose />
        <DialogTitle>{editingTaxonomy ? 'Edit Taxonomy' : 'Create New Taxonomy'}</DialogTitle>
        <DialogContent>
          {editingTaxonomy 
            ? 'Update the taxonomy details below.'
            : 'Create a new taxonomy to organize and categorize your data.'
          }
        </DialogContent>
        
        <form onSubmit={handleTaxonomySubmit(onSubmitTaxonomy)}>
          <Stack spacing={2}>
            <Controller
              name="name"
              control={taxonomyControl}
              render={({ field }) => (
                <FormControl error={!!taxonomyErrors.name}>
                  <FormLabel>Name</FormLabel>
                  <Input placeholder="e.g., Intent Classification" {...field} />
                  {taxonomyErrors.name && (
                    <FormHelperText>{taxonomyErrors.name.message}</FormHelperText>
                  )}
                </FormControl>
              )}
            />
            
            <Controller
              name="description"
              control={taxonomyControl}
              render={({ field }) => (
                <FormControl>
                  <FormLabel>Description</FormLabel>
                  <Textarea 
                    placeholder="Describe the purpose of this taxonomy..." 
                    {...field}
                    value={field.value || ""}
                  />
                </FormControl>
              )}
            />
            
            <Controller
              name="modality"
              control={taxonomyControl}
              render={({ field }) => (
                <FormControl error={!!taxonomyErrors.modality}>
                  <FormLabel>Modality</FormLabel>
                  <Select
                    {...field}
                    onChange={(_, value) => field.onChange(value || 'text')}
                  >
                    <Option value="text">Text</Option>
                    <Option value="audio">Audio</Option>
                    <Option value="image">Image</Option>
                    <Option value="video">Video</Option>
                    <Option value="other">Other</Option>
                  </Select>
                  <FormHelperText>
                    The type of data this taxonomy will be used for
                  </FormHelperText>
                  {taxonomyErrors.modality && (
                    <FormHelperText>{taxonomyErrors.modality.message}</FormHelperText>
                  )}
                </FormControl>
              )}
            />
            
            <Controller
              name="created_by"
              control={taxonomyControl}
              render={({ field }) => (
                <FormControl error={!!taxonomyErrors.created_by}>
                  <FormLabel>Created By</FormLabel>
                  <Select 
                    {...field}
                    onChange={(_, value) => field.onChange(value ? value : "1")}
                  >
                    {users.map(user => (
                      <Option key={user.id} value={user.id}>
                        {user.name}
                      </Option>
                    ))}
                  </Select>
                  {taxonomyErrors.created_by && (
                    <FormHelperText>{taxonomyErrors.created_by.message}</FormHelperText>
                  )}
                </FormControl>
              )}
            />
            
            <Stack direction="row" spacing={1} justifyContent="flex-end" sx={{ mt: 2 }}>
              <Button 
                variant="outlined" 
                onClick={() => {
                  setIsTaxonomyDialogOpen(false);
                  setEditingTaxonomy(null);
                }}
              >
                Cancel
              </Button>
              <Button 
                type="submit" 
                loading={createTaxonomyMutation.isPending || updateTaxonomyMutation.isPending}
              >
                {editingTaxonomy ? 'Update' : 'Create'} Taxonomy
              </Button>
            </Stack>
          </Stack>
        </form>
      </ModalDialog>
    </Modal>
  );

  // Add upload mutation
  const uploadCategoriesMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      return TAXONOMY_API.uploadCategories(selectedTaxonomy!.id, formData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ 
        queryKey: ['taxonomies', selectedTaxonomy?.id, 'categories'] 
      });
      toast({
        title: "Success",
        description: "Categories uploaded successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to upload categories",
        variant: "destructive",
      });
    }
  });

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file && selectedTaxonomy) {
      uploadCategoriesMutation.mutate(file);
    }
    // Reset the input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <Box sx={{ flex: 1, overflow: 'auto', p: 3, bgcolor: 'background.surface' }}>
      {/* Removed the old New Taxonomy button from the top */}
      <Grid container spacing={3}>
        {/* Taxonomies List */}
        <Grid xs={12} lg={4}>
          {taxonomyCards}
        </Grid>
        
        {/* Taxonomy Details */}
        <Grid xs={12} lg={8}>
          <Card>
            {!selectedTaxonomy ? (
              <CardContent>
                <Box sx={{ 
                  display: 'flex', 
                  flexDirection: 'column', 
                  alignItems: 'center', 
                  justifyContent: 'center', 
                  minHeight: 400,
                  textAlign: 'center'
                }}>
                  <Box sx={{ fontSize: 48, color: 'text.tertiary', mb: 2 }}>
                    <CategoryIcon size={48} />
                  </Box>
                  <Typography level="h4" sx={{ mb: 1 }}>
                    No Taxonomy Selected
                  </Typography>
                  <Typography level="body-sm" color="neutral" sx={{ maxWidth: 400, mb: 3 }}>
                    Select a taxonomy from the list or create a new one to view its details and manage categories.
                  </Typography>
                  <Button 
                    variant="outlined"
                    onClick={() => setIsTaxonomyDialogOpen(true)}
                  >
                    Create New Taxonomy
                  </Button>
                </Box>
              </CardContent>
            ) : (
              <>
                <CardContent>
                  <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
                    <Stack direction="row" spacing={2} alignItems="center">
                      <Box sx={{ color: `${getTypeIcon(selectedTaxonomy.modality).color}.500` }}>
                        {getTypeIcon(selectedTaxonomy.modality).icon}
                      </Box>
                      <Box>
                        <Typography level="h4">{selectedTaxonomy.name}</Typography>
                        <Typography level="body-sm" color="neutral">
                          {toTitleCase(selectedTaxonomy.modality)} • Last updated {formatDate(selectedTaxonomy.updated_at)}
                        </Typography>
                      </Box>
                    </Stack>
                    <Stack direction="row" spacing={1}>
                      <IconButton
                        variant="outlined"
                        color="primary"
                        size="sm"
                        onClick={() => handleEditTaxonomy(selectedTaxonomy)}
                      >
                        <EditIcon size={16} />
                      </IconButton>
                      <IconButton
                        variant="outlined"
                        color="danger"
                        size="sm"
                        onClick={() => onDeleteTaxonomy(selectedTaxonomy.id)}
                      >
                        <DeleteIcon size={16} />
                      </IconButton>
                      <input
                        type="file"
                        accept=".csv"
                        style={{ display: 'none' }}
                        ref={fileInputRef}
                        onChange={handleFileUpload}
                      />
                      <Button
                        size="sm"
                        startDecorator={<AddIcon size={16} />}
                        onClick={() => handleAddCategory()}
                      >
                        Add Category
                      </Button>
                      <Button
                        size="sm"
                        variant="outlined"
                        color="neutral"
                        startDecorator={<UploadIcon size={16} />}
                        onClick={() => fileInputRef.current?.click()}
                        loading={uploadCategoriesMutation.isPending}
                      >
                        Upload Categories
                      </Button>
                    </Stack>
                  </Stack>
                  
                  <Divider sx={{ my: 2 }} />
                  
                  {selectedTaxonomy.description && (
                    <Box sx={{ mb: 3 }}>
                      <Typography level="title-sm" color="neutral" sx={{ mb: 1 }}>
                        Description
                      </Typography>
                      <Typography level="body-sm">{selectedTaxonomy.description}</Typography>
                    </Box>
                  )}
                  
                  {categoriesSection}
                </CardContent>
              </>
            )}
          </Card>
        </Grid>
      </Grid>
      
      {/* Create Taxonomy Modal */}
      {taxonomyDialog}
      {categoryDialog}
      {hierarchyModal}
    </Box>
  );
}
