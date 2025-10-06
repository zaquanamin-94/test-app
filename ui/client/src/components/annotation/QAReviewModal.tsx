import React from 'react';
import { Modal, Card, Typography, Button, Stack, Slider, Box, IconButton, Divider, Alert } from '@mui/joy';
import CloseIcon from '@mui/icons-material/Close';

interface QAReviewModalProps {
  open: boolean;
  datasetId?: string;
  dataCount?: number;
  onClose: () => void;
  onStart: (selectedCount: number) => void;
}

const QAReviewModal: React.FC<QAReviewModalProps> = ({
  open,
  dataCount = 0,
  onClose,
  onStart,
}) => {
  const [percentage, setPercentage] = React.useState(0);
  const [selectedCount, setSelectedCount] = React.useState(0);
  const [isSaving, setIsSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    setSelectedCount(Math.round((percentage / 100) * dataCount));
  }, [percentage, dataCount]);

  React.useEffect(() => {
    setPercentage(0);
    setSelectedCount(0);
  }, [open]);

  const handleStart = async () => {
    setIsSaving(true);
    setError(null);
    try {
      onStart(selectedCount);
    } catch (e: any) {
      setError('Failed to start QA review.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose}>
      <Card sx={{ 
        width: '50vw', 
        maxWidth: 500,
        minWidth: 400,
        mx: 'auto', 
        my: 8, 
        p: 3, 
        position: 'relative', 
        display: 'flex', 
        flexDirection: 'column'
      }}>
        <IconButton
          aria-label="Close"
          onClick={onClose}
          size="sm"
          sx={{ position: 'absolute', top: 20, right: 20 }}
        >
          <CloseIcon fontSize="small" />
        </IconButton>
        <Typography level="h4">Assign QA Reviewer</Typography>
        <Divider />
        <Alert variant="soft" color="primary">
          Select the percentage of annotations marked as "Annotation Complete" or "Ready for QA" that you want to review for quality assurance.
        </Alert>
        <Box sx={{ mt: 1, mb: 3 }}>
          {dataCount === 0 ? (
            <Typography level="body-sm" sx={{ mb: 3 }} color="danger">
              No data ready for review
            </Typography>
          ) : (
            <Typography level="title-md" sx={{ mb: 3 }}>
              Ready for review (unassigned): {dataCount}
            </Typography>
          )}
          <Slider
            value={percentage}
            onChange={(_, value) => setPercentage(typeof value === 'number' ? value : value[0])}
            min={0}
            max={100}
            step={1}
            valueLabelDisplay="on"
            valueLabelFormat={(value) => `${value}%`}
            sx={{ width: '100%' }}
            disabled={dataCount === 0}
          />
          <Typography level="title-md" sx={{ textAlign: 'right' }}>
            {selectedCount} question{selectedCount <= 1 ? '' : 's'}
          </Typography>
        </Box>
        <Stack direction="row" justifyContent="flex-end" spacing={1} sx={{ mt: 4 }}> 
          <Button
            variant="solid"
            color="primary"
            disabled={dataCount === 0 || isSaving || selectedCount === 0}
            onClick={handleStart}
          >
            {isSaving ? 'Assigning...' : 'Assign'}
          </Button>
          <Button variant="plain" onClick={onClose}>
            Cancel
          </Button>
        </Stack>
        {error && <Typography color="danger" sx={{ mt: 2 }}>{error}</Typography>}
      </Card>
    </Modal>
  );
};

export default QAReviewModal; 