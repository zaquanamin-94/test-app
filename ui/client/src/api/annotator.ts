import { apiRequest } from '@/lib/queryClient';

const API_PREFIX = import.meta.env.VITE_API_PREFIX || '/api/v1';

export interface AssignAnnotatorsPayload {
  annotator_assignments: Record<string, number>;
}
export interface AnnotatorStats {
  id: string;
  name: string;
  not_started: number;
  in_progress: number;
  annotation_complete: number;
  ready_for_qa: number;
  qa_approve: number;
  rework: number;
  unassigned: number;
  total: number;
  completion_rate: number;
}

export const getAnnotatorStats = async (pipeline_run_id: string): Promise<AnnotatorStats[]> => {
  try {
    const response = await apiRequest('GET', `${API_PREFIX}/data_v2/pipeline/${pipeline_run_id}/annotator-stats`);
    return response || [];
  } catch (error: any) {
    return [];
  }
}; 

export const assignAnnotators = async (pipeline_run_id: string, annotator_assignments: Record<string, number>): Promise<any> => {
  return apiRequest('POST', `${API_PREFIX}/data_v2/pipeline/${pipeline_run_id}/assign-annotators`, { annotator_assignments });
};

export const refreshAnnotatorsCount = async(batchId: string): Promise<any> => {
  return apiRequest('PUT', `${API_PREFIX}/dataset/annotators/${batchId}/refresh`);
};

