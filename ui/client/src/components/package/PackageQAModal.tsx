import React, { useEffect, useState, useMemo } from 'react';
import { Modal, ModalDialog, Typography, Button, Stack, Checkbox, FormControl, FormLabel, Grid, Box, Link, Input } from '@mui/joy';
import { getBatchData } from '../../api/dataset';
import { createPackage } from '../../api/package';
import { toast } from '../../hooks/use-toast';
import { queryClient } from '../../lib/queryClient';
import { useMutation, useQuery } from '@tanstack/react-query';

interface PackageQAModalProps {
  open: boolean;
  onClose: () => void;
  batchId: string;
  title?: string;
  templateFields?: CsvField[];
}

const HIDDEN_BATCH_FIELDS = [
  'ann_status',
  'data_status',
  'is_drop',
  'is_annotated',
  'is_valid',
  'internal_uuid',
  'internal_pipeline_id',
  'template_id',
  '__index_level_0__',
  'corrected_question',
  'corrected_answer',
  'dot_metadata',
  'not_usable'
];

const DEFAULT_CHECKED = ['question', 'answer', 'image', 'text'];

interface CsvField {
  id: string;
  label: string;
}

function toCamelCase(str: string) {
  return str
    .replace(/[^a-zA-Z0-9 ]/g, '')
    .replace(/(?:^|\s)([a-zA-Z])/g, (match, p1, offset) => offset === 0 ? p1.toLowerCase() : p1.toUpperCase())
    .replace(/\s+/g, '');
}

function toSnakeCase(str: string) {
  return str
    .replace(/([A-Z])/g, ' $1')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_');
}

function getTodayYYYYMMDDHHIISS() {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const ii = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${yyyy}${mm}${dd}${hh}${ii}${ss}`;
}

const PackageQAModal: React.FC<PackageQAModalProps> = ({ open, onClose, batchId, title, templateFields }) => {
  const [selectedFields, setSelectedFields] = useState<string[]>([]);
  const [allSelected, setAllSelected] = useState(false);
  const [filename, setFilename] = useState('');
  const [userEditedFilename, setUserEditedFilename] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [packageAll, setPackageAll] = useState(false);

  // get a sample batch data to populate the batch fields
  const { 
    data: batchSampleData,
    isLoading: isBatchLoading,
    isError: isBatchError,
   } = useQuery({
    queryKey: ['batch-sample-data', batchId],
    queryFn: () => getBatchData(batchId, 1, 1),
    enabled: open && !!batchId,
    staleTime: Infinity,
  });

  const allAvailableFields: CsvField[] = useMemo(() => {
    const formatLabel = (label: string) =>
      label
        .split('_')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ');

    const mergedFields: { [key: string]: CsvField } = {};

    const sampleData = batchSampleData?.data?.[0];
    if (sampleData) {
      for (const key of Object.keys(sampleData)) {
        mergedFields[key] = { id: key, label: key };
      }
    }

    if (templateFields) {
      for (const field of templateFields) {
        mergedFields[field.id] = field;
      }
    }

    return Object.values(mergedFields)
      .filter(field => !HIDDEN_BATCH_FIELDS.includes(field.id))
      .map(field => ({
        ...field,
        label: formatLabel(field.label),
      }));
  }, [batchSampleData, templateFields]);

  useEffect(() => {
    if (allAvailableFields.length > 0) {
      const defaultChecked = allAvailableFields
        .filter(field => DEFAULT_CHECKED.includes(field.id))
        .map(field => field.id);
      setSelectedFields(defaultChecked);
      setAllSelected(defaultChecked.length === allAvailableFields.length);
    } else {
      setSelectedFields([]);
      setAllSelected(false);
    }
  }, [allAvailableFields]);

  // Set default filename when modal opens or title changes, only if user hasn't edited filename
  useEffect(() => {
    if (open && title && !userEditedFilename) {
      const snakeTitle = toSnakeCase(title);
      setFilename(`${getTodayYYYYMMDDHHIISS()}_${snakeTitle}`);
    }
  }, [open, title, userEditedFilename]);

  // Reset userEditedFilename when modal closes
  useEffect(() => {
    if (!open) setUserEditedFilename(false);
  }, [open]);

  const handleFieldToggle = (fieldId: string) => {
    setSelectedFields((prev) => {
      const next = prev.includes(fieldId) ? prev.filter((f) => f !== fieldId) : [...prev, fieldId];
      setAllSelected(next.length === allAvailableFields.length);
      return next;
    });
  };

  const handleToggleAll = () => {
    if (allSelected) {
      setSelectedFields([]);
    } else {
      setSelectedFields(allAvailableFields.map(f => f.id));
    }
    setAllSelected(!allSelected);
  };

  const handleFilenameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFilename(e.target.value);
    setUserEditedFilename(true);
  };

  // Generate JSON preview for selected fields with empty values
  const jsonFieldListSnippet = useMemo(() => {
    if (selectedFields.length === 0) return '{}';
    const obj: Record<string, any> = {};
    selectedFields.forEach((field) => {
      obj[field] = '';
    });
    return JSON.stringify(obj, null, 2);
  }, [selectedFields]);

  const resetState = () => {
    setSelectedFields([]);
    setAllSelected(false);
    setFilename('');
    setUserEditedFilename(false);
    setSuccess(null);
    setNotes('');
    setPackageAll(false);
  };

  // useMutation for createPackage
  const {
    mutate: packageMutate,
    status: packageStatus,
    error: packageError,
  } = useMutation({
    mutationFn: async () => {
      let safeFilename = filename.trim();
      if (safeFilename.toLowerCase().endsWith('.zip')) {
        safeFilename = safeFilename.slice(0, -4);
      }
      safeFilename = safeFilename + '.zip';
      // TODO: Replace 'testuser' with actual user info
      return createPackage(batchId, {
        filename: safeFilename,
        created_by: 'testuser',
        notes,
        fields: selectedFields,
        package_all: packageAll,
      });
    },
    onSuccess: (data) => {
      toast({
        title: 'Package created',
        description: `Successfully packaged as ${filename.trim().endsWith('.zip') ? filename.trim() : filename.trim() + '.zip'}`,
      });
      queryClient.invalidateQueries();
      resetState();
      onClose();
    },
  });

  const handlePackage = () => {
    setSuccess(null);
    packageMutate();
  };

  return (
    <Modal open={open} onClose={onClose}>
      <ModalDialog variant="outlined" sx={{ width: '50%', p: 3, height: '80%', display: 'flex', flexDirection: 'column' }}>
        <Typography level="h4">Data Packaging</Typography>
        <Box sx={{ display: 'flex', flexDirection: 'row', flex: 1, minHeight: 0 }}>
          {/* Left: All form fields and field selection */}
          <Box sx={{ flex: 2, pr: 3, overflowY: 'auto', maxHeight: 'calc(80vh - 120px)' }}>
            {/* 2-column grid for Title, Filename, Notes */}
            <Stack spacing={2} sx={{ mb: 3, maxWidth: 500 }}>
              <div>
                <FormLabel>Title</FormLabel>
                <Typography sx={{ fontWeight: 'bold', fontSize: 16 }}>{title}</Typography>
              </div>
              <div>
                <FormLabel>Filename</FormLabel>
                <Box sx={{ display: 'flex', alignItems: 'center' }}>
                  <Input
                    value={filename}
                    onChange={handleFilenameChange}
                    placeholder="Enter filename"
                    sx={{ width: '100%' }}
                  />
                  <Typography sx={{ ml: 1 }}>.zip</Typography>
                </Box>
              </div>
              <div>
                <FormLabel>Notes</FormLabel>
                <Input
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  placeholder="Enter notes (optional)"
                  sx={{ width: '100%' }}
                />
              </div>
            </Stack>

            {isBatchLoading && <Typography>Loading fields from sample data and merging to template fields...</Typography>}
            {isBatchError && <Typography color="danger">Failed to load fields form sample data...</Typography>}
            
            {!isBatchLoading && (allAvailableFields.length > 0) && (
              <>
                <FormLabel sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span>Select fields to include in the package file</span>
                  <Link component="button" onClick={handleToggleAll} sx={{ fontSize: 13, ml: 2 }}>
                    {allSelected ? 'Unselect all' : 'Select all'}
                  </Link>
                </FormLabel>
                <Stack spacing={1} sx={{ mt: 1 }}>
                  {allAvailableFields.map((field) => (
                    <Checkbox
                      key={field.id}
                      label={field.label}
                      checked={selectedFields.includes(field.id)}
                      onChange={() => handleFieldToggle(field.id)}
                      sx={{ width: '100%' }}
                    />
                  ))}
                </Stack>
              </>
            )}

            <Box sx={{ mt: 4, backgroundColor: 'warning.softBg', borderRadius: 2, p: 2 }}>
              <Box sx={{ display: 'flex', alignItems: 'center'}}>
                <Checkbox
                  checked={packageAll}
                  onChange={e => setPackageAll(e.target.checked)}
                  sx={{ mr: 1 }}
                />
                <Typography level="body-sm">
                  Package all data (ignore QA approval filter)
                </Typography>
              </Box>
              <Typography level="body-sm" sx={{ mt: 1, color: 'text.secondary' }}>
                {packageAll
                  ? 'All data will be included in the package (including unusable rows).'
                  : 'Only the QA approved data will be included in the package.'}
              </Typography>
            </Box>
          </Box>
          {/* Right: JSON preview, aligned with the whole left panel */}
          <Box sx={{ flex: 1, minWidth: 200, borderLeft: '1px solid #eee', pl: 3, overflowY: 'auto', maxHeight: 'calc(80vh - 120px)', display: 'flex', flexDirection: 'column' }}>
            <Typography level="body-sm" sx={{ mb: 1 }}>Field List Preview:</Typography>
            <pre style={{ fontSize: 12, background: '#f6f6f6', padding: 8, borderRadius: 4, maxHeight: 400, overflow: 'auto' }}>
              {jsonFieldListSnippet}
            </pre>
          </Box>
        </Box>
        {/* Error/Success and Buttons at bottom right */}
        {(packageStatus === 'error' || success) && (
          <Box sx={{ mt: 2 }}>
            {packageStatus === 'error' && <Typography color="danger">{packageError instanceof Error ? packageError.message : 'Failed to create package'}</Typography>}
            {success && <Typography color="success">{success}</Typography>}
          </Box>
        )}
        <Stack direction="row" spacing={2} justifyContent="flex-end" sx={{ mt: 3 }}>
          <Button variant="solid" onClick={handlePackage} loading={packageStatus === 'pending'}>Package</Button>
          <Button variant="plain" onClick={onClose}>Close</Button>
        </Stack>
      </ModalDialog>
    </Modal>
  );
};

export default PackageQAModal; 