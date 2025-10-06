import { apiRequest } from '../lib/queryClient';
import { Template, CreateTemplateData, UpdateTemplateData } from '@shared/schema';

const API_PREFIX = import.meta.env.VITE_API_PREFIX || '/api/v1';

export interface TemplateField {
  id: string;
  label: string;
  type: 'text' | 'checkbox' | 'select';
  defaultValue?: string | boolean;
  options?: string[];
}

export const getTemplates = (modality?: string) => {
  let url = `${API_PREFIX}/annotation-templates`;
  if (modality) {
    url += `?modality=${encodeURIComponent(modality)}`;
  }
  return apiRequest('GET', url);
};

export const getTemplate = (id: string) => {
  return apiRequest('GET', `${API_PREFIX}/annotation-templates/${id}`);
};

export const createTemplate = (data: CreateTemplateData) => {
  return apiRequest('POST', `${API_PREFIX}/annotation-templates`, data);
};

export const updateTemplate = (id: string, data: UpdateTemplateData) => {
  return apiRequest('PUT', `${API_PREFIX}/annotation-templates/${id}`, data);
};

export const deleteTemplate = (id: string) => {
  return apiRequest('DELETE', `${API_PREFIX}/annotation-templates/${id}`);
};

export const getTemplateByPipelineOutput = (pipelineOutputId: string) => {
  return apiRequest('GET', `${API_PREFIX}/annotation-templates/pipeline-output/${pipelineOutputId}`);
};

export const duplicateTemplate = (id: string, created_by: string, updated_by: string) => {
  return apiRequest('POST', `${API_PREFIX}/annotation-templates/${id}/duplicate`, {
    created_by,
    updated_by,
  });
}; 