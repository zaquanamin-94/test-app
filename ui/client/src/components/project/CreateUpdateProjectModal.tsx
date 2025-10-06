import React from 'react';
import {
  Modal,
  ModalDialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  FormControl,
  FormLabel,
  Input,
  Textarea,
  Select,
  Option,
  Button,
  Stack
} from '@mui/joy';
import * as PROJECT_API from '../../api/project';

interface CreateUpdateProjectModalProps {
  open: boolean;
  onClose: () => void;
  editingProject: PROJECT_API.ProjectDetailResponse | null;
  newProjectData: {
    name: string;
    description: string;
    status: string;
    start_at: string;
    end_at: string;
  };
  setEditingProject: (project: PROJECT_API.ProjectDetailResponse | null) => void;
  setNewProjectData: (data: {
    name: string;
    description: string;
    status: string;
    start_at: string;
    end_at: string;
  }) => void;
  onCreateProject: () => void;
  onUpdateProject: () => void;
  isCreating: boolean;
  isUpdating: boolean;
}

const CreateUpdateProjectModal: React.FC<CreateUpdateProjectModalProps> = ({
  open,
  onClose,
  editingProject,
  newProjectData,
  setEditingProject,
  setNewProjectData,
  onCreateProject,
  onUpdateProject,
  isCreating,
  isUpdating
}) => {
  const getDefaultDates = () => {
    const today = new Date();
    const endDate = new Date();
    endDate.setDate(today.getDate() + 7);
    
    // Format dates for datetime-local input
    const formatDate = (date: Date) => {
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      const hours = String(date.getHours()).padStart(2, '0');
      const minutes = String(date.getMinutes()).padStart(2, '0');
      return `${year}-${month}-${day}T${hours}:${minutes}`;
    };
    
    return {
      start_at: formatDate(today),
      end_at: formatDate(endDate)
    };
  };

  const handleClose = () => {
    onClose();
    setEditingProject(null);
    const defaults = getDefaultDates();
    setNewProjectData({ 
      name: '', 
      description: '', 
      status: 'active', 
      start_at: defaults.start_at, 
      end_at: defaults.end_at 
    });
  };

  const formatDateTimeLocal = (dateString: string | null | undefined): string => {
    if (!dateString) return '';
    try {
      const date = new Date(dateString);
      // Format: YYYY-MM-DDTHH:mm
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      const hours = String(date.getHours()).padStart(2, '0');
      const minutes = String(date.getMinutes()).padStart(2, '0');
      return `${year}-${month}-${day}T${hours}:${minutes}`;
    } catch {
      return '';
    }
  };

  return (
    <Modal open={open} onClose={handleClose}>
      <ModalDialog sx={{ width: 400, maxWidth: '90vw' }}>
        <DialogTitle sx={{ mb: 2 }}>
          {editingProject ? 'Edit Project' : 'Create New Project'}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2}>
            <FormControl required>
              <FormLabel>Project Name</FormLabel>
              <Input
                placeholder="Enter project name"
                value={editingProject?.name ?? newProjectData.name}
                onChange={(e) => {
                  if (editingProject) {
                    setEditingProject({ ...editingProject, name: e.target.value });
                  } else {
                    setNewProjectData({ ...newProjectData, name: e.target.value });
                  }
                }}
              />
            </FormControl>

            <FormControl>
              <FormLabel>Description</FormLabel>
              <Textarea
                placeholder="Enter project description (optional)"
                value={editingProject?.description ?? newProjectData.description}
                onChange={(e) => {
                  if (editingProject) {
                    setEditingProject({ ...editingProject, description: e.target.value });
                  } else {
                    setNewProjectData({ ...newProjectData, description: e.target.value });
                  }
                }}
                minRows={3}
              />
            </FormControl>

            <FormControl>
              <FormLabel>Status</FormLabel>
              <Select
                value={editingProject?.status ?? newProjectData.status}
                onChange={(_, value) => {
                  if (editingProject) {
                    setEditingProject({ ...editingProject, status: value as string });
                  } else {
                    setNewProjectData({ ...newProjectData, status: value as string });
                  }
                }}
              >
                <Option value="active">Active</Option>
                <Option value="inactive">Inactive</Option>
              </Select>
            </FormControl>

            <FormControl>
              <FormLabel>Start Date</FormLabel>
              <Input
                type="datetime-local"
                value={editingProject ? formatDateTimeLocal(editingProject.start_at) : newProjectData.start_at}
                onChange={(e) => {
                  if (editingProject) {
                    setEditingProject({ ...editingProject, start_at: e.target.value });
                  } else {
                    setNewProjectData({ ...newProjectData, start_at: e.target.value });
                  }
                }}
              />
            </FormControl>

            <FormControl>
              <FormLabel>End Date</FormLabel>
              <Input
                type="datetime-local"
                value={editingProject ? formatDateTimeLocal(editingProject.end_at) : newProjectData.end_at}
                onChange={(e) => {
                  if (editingProject) {
                    setEditingProject({ ...editingProject, end_at: e.target.value });
                  } else {
                    setNewProjectData({ ...newProjectData, end_at: e.target.value });
                  }
                }}
              />
            </FormControl>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button
            variant="plain"
            color="neutral"
            onClick={handleClose}
            disabled={isCreating || isUpdating}
            sx={{ borderRadius: 'sm' }}
          >
            Cancel
          </Button>
          <Button
            variant="solid"
            color="primary"
            onClick={editingProject ? onUpdateProject : onCreateProject}
            loading={isCreating || isUpdating}
            disabled={
              editingProject 
                ? !editingProject.name?.trim() || isUpdating
                : !newProjectData.name.trim() || isCreating
            }
            sx={{ borderRadius: 'sm' }}
          >
            {editingProject ? 'Update' : 'Create'} Project
          </Button>
        </DialogActions>
      </ModalDialog>
    </Modal>
  );
};

export default CreateUpdateProjectModal;