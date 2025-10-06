import { apiRequest } from '@/lib/queryClient';
import type { Package } from '@shared/schema';

const API_PREFIX = import.meta.env.VITE_API_PREFIX || '/api/v1';

export interface PackageCreate {
  filename: string;
  created_by: string;
  notes?: string;
  fields?: string[];
  package_all?: boolean;
}

export interface PackageWithPipelineInfo {
  id: string;
  filename: string;
  created_at: string | null;
  notes?: string | null;
  pipeline_run_name?: string
  pipeline_run_id?: string
  created_by: string;
}

type RawPackage = PackageWithPipelineInfo & {
  created_at?: string | null;
};

export const getAllPackages = (): Promise<PackageWithPipelineInfo[]> => {
  return apiRequest('GET', `${API_PREFIX}/dataset/package`);
};

export const getPackageCount = (): Promise<number> => {
  return apiRequest('GET', `${API_PREFIX}/dataset/package/count`);
};

export const createPackage = (batchId: string, data: PackageCreate) => {
  return apiRequest('POST', `${API_PREFIX}/dataset/package/${batchId}`, data);
};

export const getPackagesForBatch = (batchId: string): Promise<Package[]> => {
  return apiRequest('GET', `${API_PREFIX}/dataset/package/${batchId}`);
};

export const deletePackage = async (pkgId: string) => {
  return apiRequest('DELETE', `${API_PREFIX}/dataset/package/${pkgId}`);
};

export async function downloadPackage(pkgId: string, filename: string) {
  const response = await apiRequest('GET', `${API_PREFIX}/dataset/package/${pkgId}/download`, undefined, true);
  
  // Extract filename from Content-Disposition header if available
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

export async function downloadRawBatchZip(batchId: string, token?: string) {
  const url = `${API_PREFIX}/dataset/package/download-raw/${batchId}`;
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

export type { Package };
