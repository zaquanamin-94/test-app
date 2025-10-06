import React from 'react';
import {
  Modal,
  ModalDialog,
  ModalClose,
  Typography,
  Divider,
  Stack,
  Alert,
  Box,
  Button
} from '@mui/joy';
import { Trash2 } from 'lucide-react';

interface DeleteDatasetModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  isDeleting: boolean;
}

const DeleteDatasetModal: React.FC<DeleteDatasetModalProps> = ({
  open,
  onClose,
  onConfirm,
  isDeleting
}) => {
  return (
    <Modal open={open} onClose={onClose}>
      <ModalDialog
        role="alertdialog"
        variant="outlined"
        color="danger"
        sx={{ maxWidth: 500 }}
      >
        <ModalClose />
        <Typography level="h4">
          Delete Dataset
        </Typography>
        <Divider sx={{ my: 1 }} />
        
        <Stack spacing={2}>
          <Alert color="warning" variant="soft">
            <Typography level="title-sm">
              Are you sure you want to delete this dataset? This action will completely remove the data from the system. This action cannot be undone.
            </Typography>
          </Alert>
        </Stack>

        <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end', mt: 3 }}>
          <Button
            size="sm"
            variant="solid"
            color="danger"
            onClick={onConfirm}
            loading={isDeleting}
            disabled={isDeleting}
            startDecorator={<Trash2 size={16} />}
          >
            Delete Dataset
          </Button>
          <Button
            size="sm"
            variant="plain"
            color="neutral"
            onClick={onClose}
            disabled={isDeleting}
          >
            Cancel
          </Button>
        </Box>
      </ModalDialog>
    </Modal>
  );
};

export default DeleteDatasetModal;