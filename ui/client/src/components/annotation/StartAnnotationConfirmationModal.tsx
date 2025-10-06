import React from 'react';
import Table from '@mui/joy/Table';
import Button from '@mui/joy/Button';
import Typography from '@mui/joy/Typography';
import FormControl from '@mui/joy/FormControl';
import Input from '@mui/joy/Input';
import Select from '@mui/joy/Select';
import Option from '@mui/joy/Option';
import CircularProgress from '@mui/joy/CircularProgress';
import Alert from '@mui/joy/Alert';
import Modal from '@mui/joy/Modal';
import ModalDialog from '@mui/joy/ModalDialog';
import DialogTitle from '@mui/joy/DialogTitle';
import DialogContent from '@mui/joy/DialogContent';
import DialogActions from '@mui/joy/DialogActions';
import Box from '@mui/joy/Box';
import Stack from '@mui/joy/Stack';
import type { AnnotatorStats } from '../../api/annotator';
import type { Template } from '@shared/schema';

interface StartAnnotationConfirmationModalProps {
  open: boolean;
  onClose: () => void;
  onStart: (startDate: string, endDate: string, templateId?: string) => void;
  assignedAnnotators: AnnotatorStats[];
  isLoading: boolean;
  isReopen?: boolean;
  start_at: string | null;
  end_at: string | null;
  templates: Template[];
  defaultTemplateId: string | null;
}

const StartAnnotationConfirmationModal: React.FC<StartAnnotationConfirmationModalProps> = ({
  open,
  onClose,
  onStart,
  assignedAnnotators,
  isLoading,
  isReopen = false,
  start_at,
  end_at,
  templates = [],
  defaultTemplateId
}) => {
  // Helper to format date for datetime-local input
  const formatDateForInput = (date: Date): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${year}-${month}-${day}T${hours}:${minutes}`;
  };

  // Get initial dates
  const getInitialDates = () => {
    if (start_at && end_at) {
      // Use dataset dates for reopen
      return {
        start: formatDateForInput(new Date(start_at)),
        end: formatDateForInput(new Date(end_at))
      };
    } else {
      // Default dates for new annotation
      const startDate = new Date();
      
      const endDate = new Date();
      endDate.setDate(endDate.getDate() + 3);
      
      return {
        start: formatDateForInput(startDate),
        end: formatDateForInput(endDate)
      };
    }
  };

  const [startDate, setStartDate] = React.useState(() => getInitialDates().start);
  const [endDate, setEndDate] = React.useState(() => getInitialDates().end);
  const [dateError, setDateError] = React.useState('');
  const [selectedTemplateId, setSelectedTemplateId] = React.useState<string>('');

  // Update selectedTemplateId when defaultTemplateId changes or modal opens
  React.useEffect(() => {
    if (open && defaultTemplateId) {
      setSelectedTemplateId(defaultTemplateId);
    } else if (open && !defaultTemplateId && templates.length > 0) {
      // If no default template ID but templates exist, try to find the default one
      const defaultTemplate = templates.find(t => t.is_default === true);
      if (defaultTemplate) {
        setSelectedTemplateId(defaultTemplate.id);
      }
    }
  }, [open, defaultTemplateId, templates]);

  // Validate dates
  const validateDates = (start: string, end: string): boolean => {
    if (!start || !end) {
      setDateError('Both start and end dates are required');
      return false;
    }
    
    const startDateTime = new Date(start);
    const endDateTime = new Date(end);
    
    if (endDateTime <= startDateTime) {
      setDateError('End date must be later than start date');
      return false;
    }
    
    setDateError('');
    return true;
  };

  const handleStartDateChange = (value: string) => {
    setStartDate(value);
    if (endDate) {
      validateDates(value, endDate);
    }
  };

  const handleEndDateChange = (value: string) => {
    setEndDate(value);
    if (startDate) {
      validateDates(startDate, value);
    }
  };

  const handleSubmit = () => {
    if (validateDates(startDate, endDate)) {
      onStart(startDate, endDate, selectedTemplateId || undefined);
    }
  };

  const handleClose = () => {
    // Reset to initial values on close
    const initialDates = getInitialDates();
    setStartDate(initialDates.start);
    setEndDate(initialDates.end);
    setDateError('');
    setSelectedTemplateId('');
    onClose();
  };

  return (
    <Modal open={open} onClose={handleClose}>
      <ModalDialog sx={{ maxHeight: '90vh', width: '50vw', maxWidth: '50vw', overflow: 'auto' }}>
        <DialogTitle>{isReopen ? 'Confirm Re-open Annotation' : 'Confirm Start Annotation'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <Box sx={{ mt: 1 }}>
              <FormControl>
                <Typography sx={{ mb: 1 }}>
                  Annotation Template:
                </Typography>
                <Select
                  value={selectedTemplateId}
                  onChange={(_, newValue) => {
                    setSelectedTemplateId(newValue as string);
                  }}
                  placeholder="Select a template"
                  disabled={isReopen}
                  sx={{ width: '100%' }}
                >
                  {templates.map(template => (
                    <Option key={template.id} value={template.id}>
                      {template.name}
                    </Option>
                  ))}
                </Select>
              </FormControl>
            </Box>
            <Stack direction="row" spacing={2}>
              <FormControl sx={{ flex: 1 }} error={!!dateError}>
                <Typography sx={{ mb: 1 }}>
                  Annotation Start Date: <span style={{ color: 'red' }}>*</span>
                </Typography>
                <Input
                  type="datetime-local"
                  value={startDate}
                  onChange={e => handleStartDateChange(e.target.value)}
                  required
                  slotProps={{
                    input: {
                      min: new Date().toISOString().slice(0, 16)
                    }
                  }}
                />
              </FormControl>
              <FormControl sx={{ flex: 1 }} error={!!dateError}>
                <Typography sx={{ mb: 1 }}>
                  Annotation End Date: <span style={{ color: 'red' }}>*</span>
                </Typography>
                <Input
                  type="datetime-local"
                  value={endDate}
                  onChange={e => handleEndDateChange(e.target.value)}
                  required
                  slotProps={{
                    input: {
                      min: startDate || new Date().toISOString().slice(0, 16)
                    }
                  }}
                />
              </FormControl>
            </Stack>
            {dateError && (
              <Typography color="danger" sx={{ mb: 2, mt: -1 }}>
                {dateError}
              </Typography>
            )}
            {assignedAnnotators.length === 0 && (
              <Alert color="warning" sx={{ p: 2 }}>
                <Typography>
                  <strong>Note:</strong> This dataset doesn't have any annotators assigned yet.<br/><br/>
                  You can still start the annotation process now and assign annotators later using Auto-assign or Bulk Update features in the Dataset Viewer.
                </Typography>
              </Alert>
            )}
            {assignedAnnotators.length > 0 && (
              <Stack spacing={1}>
                <Typography>The following annotators will be assigned to this dataset:</Typography>
                <Box sx={{ 
                  flex: 1, 
                  overflowY: 'auto', 
                  maxHeight: 'calc(50vh - 200px)',
                  border: '1px solid',
                  borderColor: 'neutral.outlinedBorder',
                  borderRadius: 'sm',
                  px: 1.5
                }}>
                  {isLoading ? (
                    <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '200px' }}>
                      <CircularProgress size="sm"/>
                    </Box>
                  ) : (
                    <Table size="sm" sx={{ minWidth: 320 }}>
                      <thead style={{ position: 'sticky', top: 0, backgroundColor: 'white', zIndex: 1 }}>
                        <tr>
                          <th>Annotator</th>
                          <th style={{ textAlign: 'right' }}>Assigned Questions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {assignedAnnotators.map(annotator => (
                          <tr key={annotator.id}>
                            <td>{annotator.name || annotator.id}</td>
                            <td style={{ textAlign: 'right' }}><b>{annotator.total}</b></td>
                          </tr>
                        ))}
                      </tbody>
                    </Table>
                  )}
                </Box>
              </Stack>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleClose} variant="plain">Cancel</Button>
          <Button 
            onClick={handleSubmit} 
            color="primary" 
            variant="solid" 
            disabled={isLoading || !startDate || !endDate || !!dateError}
          >
            {isReopen ? 'Re-open' : 'Start'}
          </Button>
        </DialogActions>
      </ModalDialog>
    </Modal>
  );
};

export default StartAnnotationConfirmationModal; 