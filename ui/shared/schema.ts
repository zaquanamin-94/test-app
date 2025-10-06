import { z } from 'zod';

export interface User {
  id: string;
  username: string;
  name: string;
  email: string;
  age?: number;
  height?: number;
  weight?: number;
  date_created: string;
  date_modified: string;
  preferences: unknown[]; // Define properly if needed
  roles: unknown[]; // Define properly if needed
  permissions: { id: string; name: string }[];
}

export type DataModality = 'text' | 'audio' | 'image' | 'video' | 'other' | 'visual';

export interface Taxonomy {
    id: string;
    name: string;
    modality: DataModality;
    description?: string;
    created_at: Date;
    updated_at: Date;
    created_by: string;
    updated_by: string;
}

export interface TaxonomyCreate {
  name: string;
  modality: DataModality;
  description?: string;
  created_by: string;
}

export interface TaxonomyUpdate {
  name?: string;
  modality?: DataModality;
  description?: string;
  updated_by: string;
}

export interface TaxonomyCategory {
  id: string;
  taxonomy_id: string;
  parent_id: string | null | undefined;
  name: string;
  description?: string | null;
  prompt?: string | null;
  weightage?: number | null;
  created_at: Date;
  updated_at: Date;
  created_by: string;
  updated_by: string;
}

export interface TaxonomyCategoryCreate {
  taxonomy_id: string;
  parent_id: string | null | undefined;
  name: string;
  description?: string | null;
  prompt?: string | null;
  weightage?: number | null;
  created_by: string;
}

export interface TaxonomyCategoryUpdate {
  id: string;
  name?: string | null;
  description?: string | null;
  prompt?: string | null;
  weightage?: number | null;
  updated_by: string;
}

export const DatasetBatchSchema = z.object({
  id: z.string(),
  run_id: z.string(),
  run_name: z.string(),
  download_link: z.string(),
  modality: z.enum(['text', 'audio', 'visual']),
  created_by: z.string(),
  created_at: z.string(),
  updated_by: z.string(),
  updated_at: z.string(),
  template_id: z.string().nullable().optional(),
  completion_date: z.string().nullable().optional(),
  status: z.string(),
  start_at: z.string().nullable().optional(),
  end_at: z.string().nullable().optional(),
  closed_at: z.string().nullable().optional(),
});
export type DatasetBatch = z.infer<typeof DatasetBatchSchema>;

export const PackageSchema = z.object({
  id: z.string(),
  filename: z.string(),
  created_by: z.string(),
  created_at: z.string(),
  notes: z.string().nullable().optional(),
});
export type Package = z.infer<typeof PackageSchema>;

export interface TemplateField {
  id: string;
  label: string;
  type: 'text' | 'checkbox' | 'select';
  defaultValue?: string | boolean;
  options?: string[];
}

export interface Template {
  id: string;
  name: string;
  description?: string;
  fields: TemplateField[];
  is_active: boolean;
  modality?: DataModality | null;
  is_default?: boolean;
  created_at: string;
  updated_at: string;
}

export interface CreateTemplateData {
  name: string;
  description?: string;
  fields: TemplateField[];
  modality?: DataModality | null;
  is_default?: boolean;
  created_by: string;
  updated_by: string;
}

export interface UpdateTemplateData {
  name?: string;
  description?: string;
  fields?: TemplateField[];
  is_active?: boolean;
  modality?: DataModality | null;
  is_default?: boolean;
  updated_by?: string;
}
