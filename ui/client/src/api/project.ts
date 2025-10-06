import { apiRequest } from '@/lib/queryClient';

const API_PREFIX = import.meta.env.VITE_API_PREFIX || '/api/v1';

export interface ProjectCreate {
  name: string;
  description?: string;
  status: 'active' | 'inactive' | 'closed';
  start_at?: string;
  end_at?: string;
}

export interface ProjectResponse {
  id: string;
  name: string;
  description: string | null;
  status: string;
  created_at: string;
  created_by: string;
  updated_at: string;
  updated_by: string;
  dataset_count: number;
  start_at?: string | null;
  end_at?: string | null;
}

export interface ProjectListResponse {
  projects: ProjectResponse[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export const createProject = async (projectData: ProjectCreate): Promise<ProjectResponse> => {
  return apiRequest("POST", `${API_PREFIX}/projects`, projectData);
};

export const getProjects = async (
  page: number = 1,
  pageSize: number = 20,
  status?: string,
  search?: string
): Promise<ProjectListResponse> => {
  const params = new URLSearchParams({
    page: page.toString(),
    page_size: pageSize.toString(),
  });

  if (status) params.append('status', status);
  if (search) params.append('search', search);

  return apiRequest("GET", `${API_PREFIX}/projects?${params.toString()}`);
};

export interface PipelineRunSummary {
  id: string;
  run_id: string;
  run_name: string;
  modality: string;
  status: string;
  created_at: string;
}

export interface ProjectDetailResponse extends ProjectResponse {
  datasets: PipelineRunSummary[];
}

export const getProjectDetail = async (projectId: string): Promise<ProjectDetailResponse> => {
  return apiRequest("GET", `${API_PREFIX}/projects/${projectId}`);
};

export const updateProject = async (projectId: string, projectData: Partial<ProjectCreate>): Promise<ProjectResponse> => {
  return apiRequest("PUT", `${API_PREFIX}/projects/${projectId}`, projectData);
};

export const deleteProject = async (projectId: string, forceDelete?: boolean): Promise<void> => {
  const params = forceDelete ? '?force=true' : '';
  return apiRequest("DELETE", `${API_PREFIX}/projects/${projectId}${params}`);
};

export const addDatasetsToProject = async (projectId: string, pipelineRunIds: string[]): Promise<ProjectDetailResponse> => {
  return apiRequest("POST", `${API_PREFIX}/projects/${projectId}/datasets`, { pipeline_run_ids: pipelineRunIds });
};

export const removeDatasetsFromProject = async (projectId: string, pipelineRunIds: string[]): Promise<ProjectDetailResponse> => {
  return apiRequest("DELETE", `${API_PREFIX}/projects/${projectId}/datasets`, { pipeline_run_ids: pipelineRunIds });
};