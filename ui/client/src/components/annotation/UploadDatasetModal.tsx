import React, { useState, useRef } from 'react';
import { Modal, ModalDialog, Typography, Input, Button, Stack, FormControl, FormLabel, Select, Option, Box } from '@mui/joy';
import { getBatches } from '../../api/dataset';

interface UploadDatasetModalProps {
  open: boolean;
  onClose: () => void;
  onUpload: (data: { file: File, data_type: string, run_id: string, run_name: string, modality: string }) => void;
  isUploading?: boolean;
}

const UploadDatasetModal: React.FC<UploadDatasetModalProps> = ({ open, onClose, onUpload, isUploading }) => {
  const [dataType, setDataType] = useState('sft');
  const [runId, setRunId] = useState('');
  const [runName, setRunName] = useState('');
  const [modality, setModality] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (file && dataType && runId && runName && modality) {
      // Check if run_id exists
      try {
        const batches = await getBatches(undefined, runId);
        if (batches && batches.length > 0) {
          setError('Run ID already exists. It must be unique.');
          return;
        }
        onUpload({ file, data_type: dataType, run_id: runId, run_name: runName, modality });
      } catch (err) {
        setError('Failed to check Run ID. Please try again.');
      }
    }
  };

  const handleFileButtonClick = () => {
    fileInputRef.current?.click();
  };

  return (
    <Modal open={open} onClose={onClose}>
      <ModalDialog>
        <Typography level="h4" sx={{ mb: 2 }}>Upload Dataset</Typography>
        <form onSubmit={handleSubmit}>
          <Stack spacing={2}>
            <FormControl required>
              <FormLabel>Data Type</FormLabel>
              <Input
                placeholder="sft"
                value={dataType}
                readOnly
              />
            </FormControl>
            <FormControl required>
              <FormLabel>Run ID</FormLabel>
              <Input
                placeholder="e.g. v2.0.0"
                value={runId}
                onChange={e => setRunId(e.target.value)}
              />
            </FormControl>
            <FormControl required>
              <FormLabel>Run Name</FormLabel>
              <Input
                placeholder="e.g. Voice round 2"
                value={runName}
                onChange={e => setRunName(e.target.value)}
              />
            </FormControl>
            <FormControl required>
              <FormLabel>Modality</FormLabel>
              <Select
                placeholder="Select modality"
                value={modality}
                onChange={(_, value) => setModality(value || '')}
              >
                <Option value="text">text</Option>
                <Option value="audio">audio</Option>
                <Option value="visual">visual</Option>
              </Select>
            </FormControl>
            <FormControl required>
              <FormLabel>File</FormLabel>
              <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                <Button
                  variant="outlined"
                  onClick={handleFileButtonClick}
                  disabled={isUploading}
                  sx={{ minWidth: 120 }}
                >
                  Choose File
                </Button>
                <Typography level="body-sm" sx={{ flex: 1, color: file ? 'text.primary' : 'neutral.500', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {file ? file.name : 'No file chosen'}
                </Typography>
                <input
                  type="file"
                  ref={fileInputRef}
                  style={{ display: 'none' }}
                  onChange={e => setFile(e.target.files?.[0] || null)}
                />
              </Box>
            </FormControl>
            {error && (
              <Typography color="danger" level="body-sm">{error}</Typography>
            )}
            <Stack direction="row" spacing={2} justifyContent="flex-end">
              <Button variant="plain" onClick={onClose} disabled={isUploading}>Cancel</Button>
              <Button type="submit" variant="solid" color="primary" loading={isUploading} disabled={!file || !dataType || !runId || !runName || !modality}>Upload</Button>
            </Stack>
          </Stack>
        </form>
      </ModalDialog>
    </Modal>
  );
};

export default UploadDatasetModal; 