import React from 'react';
import {
  Modal,
  ModalDialog,
  ModalClose,
  Typography,
  Divider,
  Stack,
  Alert,
  Card,
  FormControl,
  Checkbox,
  Box,
  Button
} from '@mui/joy';
import { Trash2 } from 'lucide-react';

interface DeleteProjectModalProps {
  open: boolean;
  onClose: () => void;
  projectId: string | null;
  forceDelete: boolean;
  onForceDeleteChange: (checked: boolean) => void;
  onConfirm: () => void;
  project: any;
  isDeleting: boolean;
}

const DeleteProjectModal: React.FC<DeleteProjectModalProps> = ({
  open,
  onClose,
  projectId,
  forceDelete,
  onForceDeleteChange,
  onConfirm,
  project,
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
          Delete Project
        </Typography>
        <Divider sx={{ my: 1 }} />
        
        <Stack spacing={2}>
          <Alert color="warning" variant="soft">
            <Typography level="title-sm">
              Are you sure you want to delete this project? This action cannot be undone.
            </Typography>
          </Alert>

          {project?.dataset_count != null && project.dataset_count > 0 && (
            <Card variant="soft" color="danger" sx={{ p: 2 }}>
              <Stack spacing={2}>
                <Typography level="title-sm" color="danger">
                  ⚠️ Danger Zone
                </Typography>
                <Typography level="body-sm">
                  This project has {project.dataset_count} associated dataset{project.dataset_count !== 1 ? 's' : ''}.
                </Typography>
                <FormControl>
                  <Checkbox
                    color="danger"
                    size="sm"
                    checked={forceDelete}
                    onChange={(e) => onForceDeleteChange(e.target.checked)}
                    label="Force delete project and remove all dataset associations"
                    sx={{ 
                      '& .MuiCheckbox-label': { 
                        color: 'danger.plainColor',
                        fontWeight: 'md'
                      } 
                    }}
                  />
                </FormControl>
              </Stack>
            </Card>
          )}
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
            {forceDelete ? 'Force Delete' : 'Delete Project only'}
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

export default DeleteProjectModal;