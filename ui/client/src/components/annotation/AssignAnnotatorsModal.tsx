import React, { useState, useEffect } from 'react';
import { Modal, Card, Typography, CircularProgress, Autocomplete, Input, Button, Stack, Table, Grid, Box, Divider, Alert } from '@mui/joy';
import IconButton from '@mui/joy/IconButton';
import { X } from 'lucide-react';
import ListItemDecorator from '@mui/joy/ListItemDecorator';
import Check from '@mui/icons-material/Check';
import { useQuery } from '@tanstack/react-query';
import * as USER_API from '@/api/user';

interface AssignAnnotatorsModalProps {
  open: boolean;
  dataCount?: number;
  onClose: () => void;
  onStart: (assignments: Record<string, number>) => void;
}

const AssignAnnotatorsModal: React.FC<AssignAnnotatorsModalProps> = ({
  open,
  dataCount,
  onClose,
  onStart,
}) => {
  const [selectedUsers, setSelectedUsers] = useState<any[]>([]);
  const [userAssignments, setUserAssignments] = useState<{[key: string]: number}>({});
  const [editedUsers, setEditedUsers] = useState<Set<string>>(new Set());

  // Fetch users using useQuery
  const { data: users, isLoading: isLoadingUsers } = useQuery({
    queryKey: ['users'],
    queryFn: USER_API.getAll,
    enabled: open,
  });

  // Reset state when modal closes
  useEffect(() => {
    if (!open) {
      setSelectedUsers([]);
      setUserAssignments({});
      setEditedUsers(new Set());
    }
  }, [open]);

  // Calculate unassigned count
  const totalAssigned = Object.values(userAssignments).reduce((sum, count) => sum + count, 0);
  const unassignedCount = Math.max((dataCount || 0) - totalAssigned, 0);
  const isOverAllocated = totalAssigned > (dataCount || 0);

  // Handler for editing assignment count
  const handleAssignmentChange = (userId: string, value: string) => {
    const count = value === '' ? 0 : Math.max(0, parseInt(value) || 0);
    
    // Mark as manually edited
    setEditedUsers(prev => new Set([...Array.from(prev), userId]));
    
    // Update user assignments
    setUserAssignments(prev => ({ ...prev, [userId]: count }));
  };

  const handleUserSelectionChange = (newSelection: any[]) => {
    const previousUsers = selectedUsers;
    setSelectedUsers(newSelection);
    
    if (newSelection.length === 0) {
      setUserAssignments({});
      setEditedUsers(new Set());
      return;
    }
    
    // Find deselected users
    const deselected = previousUsers.filter(prev => !newSelection.some(user => user.id === prev.id));
    
    // Start with current assignments
    const newAssignments = { ...userAssignments };
    const newEditedSet = new Set(Array.from(editedUsers));
    
    // Remove assignments for deselected users
    deselected.forEach(user => {
      delete newAssignments[user.id];
      newEditedSet.delete(user.id);
    });
    
    // Calculate assignments for manually edited users
    const manuallyAssigned = newSelection
      .filter(user => newEditedSet.has(user.id))
      .reduce((sum, user) => sum + (newAssignments[user.id] || 0), 0);
    
    // Calculate available for auto-distribution
    const availableForAuto = Math.max((dataCount || 0) - manuallyAssigned, 0);
    
    // Find users that should get auto-distributed amounts (not edited)
    const usersForAuto = newSelection.filter(user => !newEditedSet.has(user.id));
    
    // Distribute equally among non-edited users
    if (usersForAuto.length > 0) {
      const baseCount = Math.floor(availableForAuto / usersForAuto.length);
      const remainder = availableForAuto % usersForAuto.length;
      
      usersForAuto.forEach((user, index) => {
        newAssignments[user.id] = baseCount + (index < remainder ? 1 : 0);
      });
    }
    
    setUserAssignments(newAssignments);
    setEditedUsers(newEditedSet);
  };

  const handleStart = () => {
    const annotator_assignments: Record<string, number> = {};
    
    // Build assignments object
    selectedUsers.forEach(user => {
      const count = userAssignments[user.id] || 0;
      if (count > 0) {
        annotator_assignments[user.id] = count;
      }
    });
    
    onStart(annotator_assignments);
  };

  return (
    <Modal open={open} onClose={onClose}>
      <Card sx={{ width: '50vw', height: '80vh', mx: 'auto', my: 8, p: 3, position: 'relative', display: 'flex', flexDirection: 'column' }}>
        <IconButton
          aria-label="Close"
          onClick={onClose}
          size="sm"
          sx={{ position: 'absolute', top: 20, right: 20, borderRadius: '50%' }}
        >
          <X size={20} />
        </IconButton>
        <Typography level="h4">Assign Annotators</Typography>
        <Divider />
        <Alert variant="soft" color="primary">
          This modal helps you auto-assign unassigned data to annotators. Select annotators from the dropdown list below, 
          and the system will automatically distribute the data equally among them. You can also manually adjust the allocation 
          for individual annotators using the input fields.
        </Alert>
        <Typography level="title-md">
          Unassigned Data: {unassignedCount}
        </Typography>
        <Grid container spacing={2} sx={{ flex: 1, overflow: 'hidden' }}>
          {/* Left side: selection */}
          <Grid xs={12} md={5}>
            {isLoadingUsers ? (
              <CircularProgress size="sm" />
            ) : (
              <Autocomplete
                multiple
                options={users || []}
                getOptionLabel={(option: any) => option.name}
                value={selectedUsers}
                onChange={(_, value) => handleUserSelectionChange(value)}
                placeholder="Add annotators..."
                sx={{ mb: 3 }}
                slotProps={{ input: { placeholder: 'Add annotators...' } }}
                disableCloseOnSelect
                isOptionEqualToValue={(option, value) => option.id === value.id}
                renderOption={(props, option, { selected }) => (
                  <li
                    {...props}
                    style={{
                      minHeight: 40,
                      display: 'flex',
                      alignItems: 'center',
                      cursor: 'pointer',
                      ...props.style,
                    }}
                  >
                    <ListItemDecorator sx={{ minWidth: 24, minHeight: 24, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      {selected ? (
                        <Box sx={{ width: 50, height: 24, display: 'inline-block' }}>
                          <Check sx={{ marginLeft: 1 }} fontSize="small" color="success" />
                        </Box>
                      ) : (
                        <Box sx={{ width: 50, height: 24, display: 'inline-block' }} />
                      )}
                    </ListItemDecorator>
                    {option.name}
                  </li>
                )}
              />
            )}
          </Grid>
          {/* Right side: table */}
          <Grid xs={12} md={7}>
            <Box sx={{ height: '42vh', overflow: 'auto' }}>
              <Table>
                <thead>
                  <tr>
                    <th style={{ position: 'sticky', top: 0, backgroundColor: 'var(--joy-palette-background-surface)', zIndex: 1 }}>Annotator</th>
                    <th style={{ position: 'sticky', top: 0, backgroundColor: 'var(--joy-palette-background-surface)', zIndex: 1 }}>Data Allocation</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedUsers.length === 0 ? (
                    <tr>
                      <td colSpan={2} style={{ textAlign: 'center', color: '#888' }}>No annotators selected.</td>
                    </tr>
                  ) : (
                    selectedUsers.map((user) => (
                      <tr key={user.id}>
                        <td>{user.name}</td>
                        <td>
                          <Input
                            type="number"
                            value={userAssignments[user.id] || 0}
                            onChange={e => handleAssignmentChange(user.id, e.target.value)}
                            sx={{ width: 100 }}
                          />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </Table>
            </Box>
          </Grid>
        </Grid>
        <Stack direction="row" justifyContent={isOverAllocated ? "space-between" : "flex-end"} alignItems="center" spacing={1} sx={{ mt: 1, pt: 2, borderTop: '1px solid var(--joy-palette-divider)' }}>
          {isOverAllocated && (
            <Typography color="danger" level="body-sm">
              Total allocation ({totalAssigned}) exceeds unassigned data count ({dataCount || 0})
            </Typography>
          )}
          <Stack direction="row" spacing={1}>
            <Button
              variant="solid"
              color="primary"
              disabled={selectedUsers.length === 0 || totalAssigned === 0 || isOverAllocated}
              onClick={handleStart}
            >
              Assign
            </Button>
            <Button variant="plain" onClick={onClose}>
              Cancel
            </Button>
          </Stack>
        </Stack>
      </Card>
    </Modal>
  );
};

export default AssignAnnotatorsModal;