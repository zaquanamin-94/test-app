import React from 'react';
import { Modal, ModalDialog, DialogTitle, DialogContent, DialogActions, Button, Alert, Divider, Typography, List, ListItem } from '@mui/joy';
import { AlertTriangle } from 'lucide-react';

interface StopAnnotationConfirmationModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  isLoading: boolean;
  batchName?: string;
}

const StopAnnotationConfirmationModal: React.FC<StopAnnotationConfirmationModalProps> = ({
  open,
  onClose,
  onConfirm,
  isLoading,
  batchName,
}) => {
  return (
    <Modal open={open} onClose={onClose}>
      <ModalDialog variant="outlined" role="alertdialog" sx={{ minWidth: 400, maxWidth: 500 }}>
        <DialogTitle>Stop Annotation Confirmation</DialogTitle>
        <DialogContent>
          <Divider sx={{ my: 1 }} />
          <Typography>
            Are you sure you want to stop the annotation process for{' '}
            {batchName ? <strong>"{batchName}"</strong> : 'this dataset'}?
          </Typography>
          <Typography sx={{ mt: 1.5 }}>
            This action will:
          </Typography>
          <List marker="disc">
            <ListItem>Set the end date to the current time</ListItem>
            <ListItem>Prevent annotators from editing data in the dataset</ListItem>
            <ListItem>Keep all existing annotations intact</ListItem>
          </List>
          <Typography>
            You still can re-open the annotation later if needed.
          </Typography>
          <Alert color="warning" sx={{ p: 2, mt: 2 }}>
            Stopping annotation will immediately prevent all annotators from continuing their work on this dataset.
          </Alert>
        </DialogContent>
        <DialogActions>
          <Button variant="plain" onClick={onClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button
            variant="solid"
            color="danger"
            onClick={onConfirm}
            loading={isLoading}
          >
            Stop Annotation
          </Button>
        </DialogActions>
      </ModalDialog>
    </Modal>
  );
};

export default StopAnnotationConfirmationModal;