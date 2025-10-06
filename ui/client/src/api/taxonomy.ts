import { apiRequest } from "@/lib/queryClient";
import { Taxonomy, TaxonomyCategory, TaxonomyUpdate, TaxonomyCreate, TaxonomyCategoryCreate, TaxonomyCategoryUpdate } from "@shared/schema";

const API_PREFIX = import.meta.env.VITE_API_PREFIX || '/api/v1';

export const getAll = () => {
  return apiRequest("GET", `${API_PREFIX}/taxonomies`);
}

export const getById = (id: string) => {
  return apiRequest("GET", `${API_PREFIX}/taxonomies/${id}`);
}

export const createTaxonomy = (taxonomy: TaxonomyCreate) => {
  return apiRequest("POST", `${API_PREFIX}/taxonomies`, taxonomy);
}

export const updateTaxonomy = (id: string, taxonomy: TaxonomyUpdate) => {
  return apiRequest("PUT", `${API_PREFIX}/taxonomies/${id}`, taxonomy);
}

export const deleteTaxonomy = (id: string) => {
  return apiRequest("DELETE", `${API_PREFIX}/taxonomies/${id}`);
}

export const getCategories = (id: string) => {
  return apiRequest("GET", `${API_PREFIX}/taxonomies/${id}/categories`);
}

export const createCategory = (id: string, category: TaxonomyCategoryCreate) => {
  return apiRequest("POST", `${API_PREFIX}/taxonomies/${id}/categories`, category);
}

export const updateCategory = (id: string, category: TaxonomyCategoryUpdate) => {
  return apiRequest("PUT", `${API_PREFIX}/taxonomies/categories/${id}`, category);
}

export const deleteCategory = (id: string) => {
  return apiRequest("DELETE", `${API_PREFIX}/taxonomies/categories/${id}`);
}

export const bulkDeleteCategories = (categoryIds: string[]) => {
  return apiRequest("DELETE", `${API_PREFIX}/taxonomies/categories/bulk`, categoryIds);
}

export const uploadTaxonomyCombinations = (file: File) => {
  const formData = new FormData();
  formData.append('file', file);
  return apiRequest("POST", `${API_PREFIX}/taxonomies/combinations/upload`, formData);
}

export const getCombinations = (type?: string) => {
  const params = type ? `?type=${type}` : '';
  return apiRequest("GET", `${API_PREFIX}/taxonomies/combinations${params}`);
}

export const generateCombinations = (
  taxonomyIds: string[],
  excludedCategories?: Record<string, string[]>
) => {
  return apiRequest("POST", `${API_PREFIX}/taxonomies/combinations/generate`, {
    taxonomy_ids: taxonomyIds,
    excluded_categories: excludedCategories
  });
};

export const deleteCombination = (filename: string, type: string) => {
  return apiRequest("DELETE", `${API_PREFIX}/taxonomies/combinations`, {
    filename,
    type
  });
}

export const uploadCategories = (taxonomyId: string, formData: FormData) => {
  return apiRequest("POST", `${API_PREFIX}/taxonomies/${taxonomyId}/categories/upload`, formData);
}

export const getDownloadCombinationURL = (combo: any) => {
  let url = `${API_PREFIX}/taxonomies/combinations/download/${combo.type}/${combo.filename}`;
  if (combo.download_url) {
    url = combo.download_url;
  }
  return url;
}