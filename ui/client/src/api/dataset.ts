import { apiRequest } from '@/lib/queryClient';
import { DatasetBatch, User } from '../../../shared/schema';
import { DATASET_STATUS_LIST } from '../../../shared/constants';

const API_PREFIX = import.meta.env.VITE_API_PREFIX || '/api/v1';

export interface Dataset {
  id: number;
  run_id: string;
  question: string;
  answer: string;
  assignee: string;
  status: string;
  dynamicFields: Record<string, any>;
}

export interface BatchDatum {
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
  data: BatchDatum[];
}

export interface DatasetStats {
  total: number;
  assigned: number;
  unassigned: number;
  unassigned_ready_for_qa: number;
  in_progress: number;
  annotation_complete: number;
  ready_for_qa: number;
  qa_approve: number;
  rework: number;
  not_started: number;
}

export interface DatasetDetails {
  id: string;
  run_id: string;
  run_name: string;
  modality: string;
  data_type: string;
  template_id?: string;
  template_name?: string;
  template?: any; // AnnotationTemplate object from backend
  download_link: string;
  status: string;
  start_at?: string | null;
  end_at?: string | null;
  closed_at?: string;
  created_by: string;
  created_at: string;
  updated_by: string;
  updated_at: string;
  total_records: number;
  stats?: DatasetStats;
}

export const getBatches = async (user?: { id: string; permissions: any[] }, run_id?: string, has_project?: boolean): Promise<DatasetBatch[]> => {
  try {
    let url = `${API_PREFIX}/data_v2/pipeline`;
    const params = new URLSearchParams();
    if (user && Array.isArray(user.permissions)) {
      const hasViewAll = user.permissions.some((p: any) => (typeof p === 'string' ? p : p.name) === 'dataset.content.view.all');
      if (!hasViewAll) {
        params.append('user_id', user.id);
      }
    }
    if (run_id) {
      params.append('run_id', run_id);
    }
    if (has_project !== undefined) {
      params.append('has_project', has_project.toString())
    }
    if (params.toString() !== '') {
      url += `?${params.toString()}`;
    }
    const response = await apiRequest('GET', url);
    return response || [];
  } catch (error: any) {
    return [];
  }
};

export const getBatchData = async (
  batchId: string, 
  page: number = 1, 
  pageSize: number = 10,
  filters: { [key: string]: any } = {},
  currentUser?: User | null
): Promise<BatchData> => {
  try {
    // If user does not have 'dataset.content.view.all', filter by assignee
    if (currentUser && Array.isArray(currentUser.permissions)) {
      const hasViewAll = currentUser.permissions.some((p: any) => (typeof p === 'string' ? p : p.name) === 'dataset.content.view.all');
      if (!hasViewAll) {
        filters = { ...filters, assignee: [currentUser.id] };
      }
    }
    const params = new URLSearchParams({
      page: page.toString(),
      page_size: pageSize.toString(),
      filters: JSON.stringify(filters)
    });

    const url = `${API_PREFIX}/data_v2/pipeline/${batchId}/data?${params.toString()}`
    const response = await apiRequest('GET', url);

    const enrichedData: BatchDatum[] = response.data.map((item: BatchDatum) => ({
      ...item,
      dot_metadata: {
        status: "",
        assignee: "",
        ...(item.dot_metadata || {})
      }
    }));

    const final_response = {
      ...response,
      data: enrichedData
    } as BatchData;

    return final_response;

  } catch (error: any) {
    return {
      page: 1,
      page_size: 0,
      total_rows: 0,
      total_pages: 0,
      data: [],
    };
  }
};

// @TODO to cleanup
export const getBatchStats = async (
  pipeline_id: string,
  filters: { [key: string]: any } = {},
  currentUser?: User | null
): Promise<import("../components/annotation/BatchStats").BatchStatsData> => {
  try {
    // If user does not have 'dataset.content.view.all', filter by assignee
    if (currentUser && Array.isArray(currentUser.permissions)) {
      const hasViewAll = currentUser.permissions.some((p: any) => (typeof p === 'string' ? p : p.name) === 'dataset.content.view.all');
      if (!hasViewAll) {
        filters = { ...filters, assignee: [currentUser.id] };
      }
    }
    const params = new URLSearchParams({
      filters: JSON.stringify(filters)
    });
    const response = await apiRequest('GET', `${API_PREFIX}/data_v2/pipeline/${pipeline_id}/stats?${params.toString()}`);
    // Assume response is already in the correct BatchStatsData structure
    return response;
  } catch (error: any) {
    return {
      in_progress: 0,
      ready_for_qa: 0,
      annotation_complete: 0,
      qa_approve: 0,
      rework: 0,
      unassigned: 0,
      not_started: 0,
      total: 0
    };
  }
};

export const getDatasetDetails = async (datasetId: string): Promise<DatasetDetails> => {
  try {
    const response = await apiRequest('GET', `${API_PREFIX}/data_v2/pipeline/${datasetId}`);
    return response;
  } catch (error: any) {
    console.error('Error fetching dataset details:', error);
    throw new Error(error?.message || 'Failed to fetch dataset details');
  }
};

export const updateDataset = async (id: string, data: Partial<Dataset> & { run_id: string }): Promise<Dataset> => {
  try {
    const response = await apiRequest('PUT', `${API_PREFIX}/datasets/batch/${data.run_id}/datasets/${id}`, data);
    if (!response) {
      throw new Error('Failed to update dataset');
    }
    return response;
  } catch (error: any) {
    throw error;
  }
};

export const updateBatchName = async (batchId: string, batchName: string): Promise<any> => {
  return apiRequest('PUT', `${API_PREFIX}/data_v2/pipeline/${batchId}/rename`, { run_name: batchName });
};

export const updateBatchTemplate = async (batchId: string, templateId: string | null): Promise<any> => {
  const response = await apiRequest('PUT', `${API_PREFIX}/data_v2/pipeline/${batchId}/template`, { template_id: templateId });
  return response;
};

export const annotateQA = async (
  batchId: string,
  questionId: string,
  dot_metadata: Record<string, any>
): Promise<any> => {
  try {
    const response = await apiRequest(
      'PUT',
      `${API_PREFIX}/datasets/${batchId}/${questionId}`,
      dot_metadata
    );
    return response;
  } catch (error: any) {
    throw error;
  }
};

export interface AssignQAReviewersPayload {
  qa_assignments: Record<string, number>;
}

export const assignQAReviewers = async (batchId: string, payload: AssignQAReviewersPayload): Promise<any> => {
  return apiRequest('POST', `${API_PREFIX}/data_v2/pipeline/${batchId}/qa/assign`, payload);
};

export const getQAReviewersForBatch = async (batchId: string): Promise<any[]> => {
  return apiRequest('GET', `${API_PREFIX}/datasets/${batchId}/qa`);
};

export const getQuestionEditHistory = async (
  batchId: string,
  questionId: string
): Promise<any[]> => {
  try {
    const response = await apiRequest(
      'GET',
      `${API_PREFIX}/data_v2/pipeline_run_data/${questionId}/history`
    );
    console.log(response);
    return response;
  } catch (error: any) {
    console.log(error);
    return [];
  }
};

export async function uploadDataset({ file, data_type, run_id, run_name, modality, token }: {
  file: File,
  data_type: string,
  run_id: string,
  run_name: string,
  modality: string,
  token: string
}) {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('data_type', data_type);
  formData.append('run_id', run_id);
  formData.append('run_name', run_name);
  formData.append('modality', modality);

  const response = await fetch(`${API_PREFIX}/data_v2/upload`, {
    method: 'POST',
    body: formData,
    credentials: 'include',
    headers: {
      'Authorization': `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.detail || 'Failed to upload dataset');
  }
  return response.json();
}

export const startAnnotation = async (batchId: string, startDate: string, endDate: string, templateId?: string): Promise<any> => {
  const body: any = { 
    start_at: startDate,
    end_at: endDate
  };
  if (templateId) {
    body.template_id = templateId;
  }
  return apiRequest('PUT', `${API_PREFIX}/data_v2/pipeline/${batchId}/annotation/status`, body);
}; 

export const stopAnnotation = async (batchId: string): Promise<any> => {
  // Convert to GMT+8 timezone
  const now = new Date();
  const gmt8Time = new Date(now.getTime() + (8 * 60 * 60 * 1000));
  console.log(gmt8Time.toISOString());
  return apiRequest('PUT', `${API_PREFIX}/data_v2/pipeline/${batchId}/annotation/status`, { 
    end_at: gmt8Time.toISOString() 
  });
};

export const closeDataset = async (batchId: string): Promise<any> => {
  // Convert to GMT+8 timezone
  const now = new Date();
  const gmt8Time = new Date(now.getTime() + (8 * 60 * 60 * 1000));
  return apiRequest('PUT', `${API_PREFIX}/data_v2/pipeline/${batchId}/annotation/status`, { 
    close_at: gmt8Time.toISOString() 
  });
};

export async function fetchPreviewImageBlob(batchId: string, file: string): Promise<Blob> {
  if (!file) throw new Error('No file specified');
  // Remove leading './' if present
  const cleanFile = file.replace(/^\.\//, '');
  const url = `${API_PREFIX}/data_v2/pipeline/${batchId}/preview-image?file=./${cleanFile}`;
  const token = localStorage.getItem('token');
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  if (!res.ok) throw new Error('Image fetch failed');
  return await res.blob();
} 

export const deleteBatch = async (batchId: string): Promise<void> => {
  await apiRequest('DELETE', `${API_PREFIX}/data_v2/pipeline/${batchId}`);
}; 

export interface BulkAnnotateRequest {
  pipeline_run_id: string;
  id: string;
  updated_data: Record<string, any>;
  updated_fields?: string[];
}

export const bulkAnnotateData = async (
  pipelineRunId: string,
  annotations: BulkAnnotateRequest[]
): Promise<any> => {
  return apiRequest('POST', `${API_PREFIX}/data/pipeline/${pipelineRunId}/bulk-assign-annotators`, {
    annotations,
  });
};


export const bulkUpdate = async (
  pipelineRunId: string,
  internalUuids: string[],
  updates: {
    new_assignee?: string;
    new_reviewer?: string;
    new_status?: string;
  }
): Promise<any> => {
  const payload: any = {
    questions: internalUuids,
    ...updates
  };
  
  return apiRequest('POST', `${API_PREFIX}/data_v2/pipeline/${pipelineRunId}/bulk-update`, payload);
};

export const annotateData = async (
  pipelineRunId: string,
  internalUuid: string,
  updatedData: Record<string, any>,
  updatedFields?: string[]
): Promise<any> => {
  try {
    const response = await apiRequest(
      'POST',
      `${API_PREFIX}/data_v2/annotate`,
      {
        question_id: internalUuid,
        annotated_data: updatedData
      }
    );
    return response;
  } catch (error: any) {
    throw error;
  }
};

export interface SyncStatus {
  merged_uuids: string[];
  pending_uuids: string[];
  error_uuids: string[];
  total_merged: number;
  total_pending: number;
  total_errors: number;
}

export async function downloadRawBatchZip(batchId: string, token?: string) {
  const url = `${API_PREFIX}/data_v2/pipeline/${batchId}/download`;
  const res = await fetch(url, {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  if (!res.ok) {
    throw new Error('Failed to download raw batch zip');
  }
  const blob = await res.blob();
  // Try to get filename from Content-Disposition header
  let filename = `batch_${batchId}_raw.zip`;
  const disposition = res.headers.get('Content-Disposition');
  if (disposition) {
    const match = disposition.match(/filename="?([^";]+)"?/);
    if (match) filename = match[1];
  }
  // Trigger browser download
  const link = document.createElement('a');
  link.href = window.URL.createObjectURL(blob);
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export interface BulkDeleteResponse {
  success: boolean;
  message: string;
  deleted_count: number;
}

export const bulkDeleteQuestions = async (
  pipelineRunId: string,
  questionIds: string[]
): Promise<BulkDeleteResponse> => {
  return apiRequest('DELETE', `${API_PREFIX}/data_v2/pipeline/${pipelineRunId}/bulk-delete`, {
    question_ids: questionIds
  });
};

export const bulkCleanupRecords = async (
  pipelineRunId: string,
  statusFilter?: string[],
  unassigned?: boolean
): Promise<BulkDeleteResponse> => {
  const params = new URLSearchParams();
  
  if (statusFilter && statusFilter.length > 0) {
    statusFilter.forEach(status => params.append('status', status));
  }
  
  if (unassigned !== undefined) {
    params.append('unassigned', unassigned.toString());
  }
  
  const url = `${API_PREFIX}/data_v2/pipeline/${pipelineRunId}/bulk-cleanup`;
  const fullUrl = params.toString() ? `${url}?${params.toString()}` : url;
  
  return apiRequest('DELETE', fullUrl);
};

export async function downloadRawDataset(datasetId: string) {
  const url = `${API_PREFIX}/data_v2/pipeline/${datasetId}/download`;
  const response = await apiRequest('GET', url, undefined, true);
  
  // Extract filename from Content-Disposition header if available
  let filename = `batch_${datasetId}_raw.zip`;
  if (response.contentDisposition) {
    const filenameMatch = response.contentDisposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
    if (filenameMatch && filenameMatch[1]) {
      filename = filenameMatch[1].replace(/['"]/g, '');
    }
  }
  
  // Trigger browser download
  const link = document.createElement('a');
  link.href = window.URL.createObjectURL(response.blob);
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
