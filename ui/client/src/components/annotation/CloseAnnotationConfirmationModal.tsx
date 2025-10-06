import { Alert, Button, DialogActions, DialogContent, DialogTitle, Modal, ModalDialog, Divider, Typography } from "@mui/joy";

interface CloseAnnotationConfirmationModalProps {
  open: boolean;
  datasetTitle?: string;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function CloseAnnotationConfirmationModal({
  open,
  datasetTitle = 'this dataset',
  loading = false,
  onConfirm,
  onCancel
}: CloseAnnotationConfirmationModalProps) {
  return (
    <Modal open={open} onClose={onCancel}>
      <ModalDialog variant="outlined" role="alertdialog" sx={{ minWidth: 400, maxWidth: 500 }}>
        <DialogTitle>Close Annotation Confirmation</DialogTitle>
        <DialogContent>
          <Divider sx={{ my: 1 }} />
          <Typography>
            Are you sure you want to close the annotation for dataset <strong>"{datasetTitle}"</strong>? 
          </Typography>
          <Typography>
            This action will prevent any further annotations from being made.
          </Typography>
          <Alert color="warning" sx={{ p: 2, mt: 2 }}>
            This will permanently end the annotation process and set the status to CLOSED.
          </Alert>
        </DialogContent>
        <DialogActions>
          <Button variant="plain" onClick={onCancel}>
            Cancel
          </Button>
          <Button
            variant="solid"
            color="danger"
            loading={loading}
            onClick={onConfirm}
          >
            Close Annotation
          </Button>
        </DialogActions>
      </ModalDialog>
    </Modal>
  );
}