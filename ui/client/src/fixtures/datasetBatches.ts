import { DatasetBatch } from "@shared/schema";

export const mockDatasetBatches: DatasetBatch[] = [
  {
    id: "1",
    run_id: "batch-001",
    run_name: "SFT - R1",
    download_link: "https://example.com/downloads/batch-001.zip",
    created_by: "user-1",
    created_at: "2024-03-15T10:00:00Z",
    updated_by: "user-1",
    updated_at: "2024-03-15T10:00:00Z"
  },
  {
    id: "2",
    run_id: "batch-002",
    run_name: "Voice Training - R1",
    download_link: "https://example.com/downloads/batch-002.zip",
    created_by: "user-1",
    created_at: "2024-03-16T14:30:00Z",
    updated_by: "user-1",
    updated_at: "2024-03-16T14:30:00Z"
  },
  {
    id: "3",
    run_id: "batch-003",
    run_name: "CPT - R1",
    download_link: "https://example.com/downloads/batch-003.zip",
    created_by: "user-2",
    created_at: "2024-03-17T09:15:00Z",
    updated_by: "user-2",
    updated_at: "2024-03-17T09:15:00Z"
  }
]; 