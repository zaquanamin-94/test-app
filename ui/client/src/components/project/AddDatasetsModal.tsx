import React, { useState, useMemo } from 'react';
import {
  Modal,
  ModalDialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Input,
  Button,
  Stack,
  Box,
  Alert,
  Checkbox,
  List,
  ListItem,
  ListItemContent,
  ListDivider,
  CircularProgress,
  Typography
} from '@mui/joy';
import { Search } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import * as DATASET_API from '../../api/dataset';
import StatusChip from '../dataset/StatusChip';
// Lucide React icons
import {
  Folder as CategoryIcon,
  Type as TextFieldsIcon,
  Mic as MicIcon,
  Image as ImageIcon,
  Video as VideocamIcon,
} from 'lucide-react';

interface AddDatasetsModalProps {
  open: boolean;
  onClose: () => void;
  projectId: string | null;
  projectName?: string;
  onAddDatasets: (pipelineRunIds: string[]) => void;
  isLoading: boolean;
}

// Helper functions
const getTypeIcon = (modality: string) => {
  switch (modality) {
    case "text":
      return { icon: <TextFieldsIcon size={18} />, color: "primary" as const };
    case "audio":
      return { icon: <MicIcon size={18} />, color: "success" as const };
    case "visual":
      return { icon: <ImageIcon size={18} />, color: "warning" as const };
    case "video":
      return { icon: <VideocamIcon size={18} />, color: "danger" as const };
    default:
      return { icon: <CategoryIcon size={18} />, color: "neutral" as const };
  }
};

const AddDatasetsModal: React.FC<AddDatasetsModalProps> = ({
  open,
  onClose,
  projectId,
  projectName,
  onAddDatasets,
  isLoading
}) => {
  const [selectedDatasets, setSelectedDatasets] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');

  // Fetch available datasets (without project)
  const { data: availableDatasets, isLoading: isLoadingDatasets } = useQuery({
    queryKey: ['available-datasets'],
    queryFn: () => DATASET_API.getBatches(undefined, undefined, false),
    enabled: open,
    staleTime: 60 * 1000,
  });

  // Filter datasets based on search
  const filteredDatasets = useMemo(() => {
    if (!availableDatasets) return [];
    if (!searchQuery.trim()) return availableDatasets;
    
    const query = searchQuery.toLowerCase();
    return availableDatasets.filter(dataset => 
      dataset.run_name.toLowerCase().includes(query) ||
      dataset.run_id.toLowerCase().includes(query)
    );
  }, [availableDatasets, searchQuery]);

  const handleDatasetToggle = (datasetId: string) => {
    setSelectedDatasets(prev =>
      prev.includes(datasetId)
        ? prev.filter(id => id !== datasetId)
        : [...prev, datasetId]
    );
  };

  const handleAddDatasets = () => {
    if (selectedDatasets.length > 0) {
      onAddDatasets(selectedDatasets);
      setSelectedDatasets([]);
      setSearchQuery('');
    }
  };

  const handleClose = () => {
    setSelectedDatasets([]);
    setSearchQuery('');
    onClose();
  };

  const renderDatasetCard = (dataset: any) => {
    const { icon, color } = getTypeIcon(dataset.modality);
    return (
      <>
        <Checkbox checked={selectedDatasets.includes(dataset.id)} />
        <ListItemContent>
          <Stack direction="row" spacing={1} alignItems="center">
            <Box sx={{ flex: 1 }}>
              <Typography level="body-sm" fontWeight="md">
                {dataset.run_name}
              </Typography>
              <Typography level="body-xs" color="neutral">
                ID: {dataset.run_id}
              </Typography>
            </Box>
            <StatusChip status={dataset.status} />
            <Box sx={{ color: `${color}.500` }}>
              {icon}
            </Box>
          </Stack>
        </ListItemContent>
      </>
    );
  };

  return (
    <Modal open={open} onClose={handleClose}>
      <ModalDialog sx={{ width: 700, maxHeight: '80vh' }}>
        <DialogTitle sx={{ mb: 2 }}>
          Add Datasets to {projectName}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2}>
            <Input
              placeholder="Search datasets..."
              startDecorator={<Search size={20} />}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            
            {isLoadingDatasets ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
                <CircularProgress />
              </Box>
            ) : (
              <Box sx={{ 
                maxHeight: 400, 
                overflow: 'auto',
                border: '1px solid',
                borderColor: 'divider',
                borderRadius: 'sm'
              }}>
                <List>
                  {filteredDatasets.map((dataset, index) => (
                    <React.Fragment key={dataset.id}>
                      <ListItem 
                        sx={{
                          px: 2,
                          cursor: 'pointer',
                          '&:hover': {
                            backgroundColor: 'primary.100'
                          }
                        }}
                        onClick={() => handleDatasetToggle(dataset.id)}
                      >
                        {renderDatasetCard(dataset)}
                      </ListItem>
                      {index < filteredDatasets.length - 1 && <ListDivider />}
                    </React.Fragment>
                  ))}
                </List>
                
                {filteredDatasets.length === 0 && (
                  <Box sx={{ textAlign: 'center', py: 4 }}>
                    <Typography level="body-sm" color="neutral">
                      {searchQuery.trim() 
                        ? `No datasets match your search "${searchQuery}"`
                        : "No datasets available"
                      }
                    </Typography>
                  </Box>
                )}
              </Box>
            )}
            
            {selectedDatasets.length > 0 && (
              <Alert variant="soft">
                {selectedDatasets.length} dataset{selectedDatasets.length !== 1 ? 's' : ''} selected
              </Alert>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button
            variant="plain"
            color="neutral"
            onClick={handleClose}
            disabled={isLoading}
            sx={{ borderRadius: 'sm' }}
          >
            Cancel
          </Button>
          <Button
            variant="solid"
            color="primary"
            onClick={handleAddDatasets}
            loading={isLoading}
            disabled={selectedDatasets.length === 0 || isLoading}
            sx={{ borderRadius: 'sm' }}
          >
            Add {selectedDatasets.length} Dataset{selectedDatasets.length !== 1 ? 's' : ''}
          </Button>
        </DialogActions>
      </ModalDialog>
    </Modal>
  );
};

export default AddDatasetsModal;