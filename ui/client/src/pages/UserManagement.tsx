import { useState, useEffect } from "react";
import { z } from "zod";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { formatDate } from "@/lib/utils";
import { getAll as getAllUsers, createUser, deleteUser, bulkUploadUsers, checkUsernameAvailability } from "@/api/user";
import { getAllRoles } from "@/api/role";
import React from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { updateUserDetails } from '@/api/user';
import { useToast } from '@/hooks/use-toast';
import Papa from 'papaparse';
import { useAuth } from "@/components/layout/AuthProvider";

import {
  Box,
  Typography,
  Button,
  Input,
  Select,
  Option,
  Card,
  CardContent,
  Modal,
  ModalDialog,
  ModalClose,
  DialogTitle,
  DialogContent,
  FormControl,
  FormLabel,
  FormHelperText,
  IconButton,
  Stack,
  Avatar,
  Grid,
  Checkbox,
  Chip
} from '@mui/joy';
import { Bird, Key, Search, Plus, UserCheck, Edit, Trash2, Users, Mail, Shield, Save } from "lucide-react";

interface User {
  id: string;
  username: string;
  name: string;
  email: string;
  role: string;
  active: boolean;
  date_created: string;
  date_modified: string;
  roles?: { id: string; name: string }[];
}

interface Role {
  id: string;
  name: string;
}

const userSchema = z.object({
  username: z.string().min(3, "Username must be at least 3 characters"),
  name: z.string().min(2, "Full name must be at least 2 characters"),
  email: z.string().email("Invalid email address"),
  roles: z.array(z.string()).min(1, "At least one role is required"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});


export default function UserManagement() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  // Remove users state
  // const [users, setUsers] = useState<User[]>([]);
  // Remove roles state
  // const [roles, setRoles] = useState<Role[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [searchValue, setSearchValue] = useState("");
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editPassword, setEditPassword] = useState("");
  const [editRoles, setEditRoles] = useState<string[]>([]);
  const [editActive, setEditActive] = useState(true);
  const [editLoading, setEditLoading] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [userToDelete, setUserToDelete] = useState<User | null>(null);
  const [isBulkDialogOpen, setIsBulkDialogOpen] = useState(false);
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [csvPreview, setCsvPreview] = useState<any[]>([]);
  const [csvError, setCsvError] = useState<string | null>(null);
  const [csvLoading, setCsvLoading] = useState(false);
  const [fileInputKey, setFileInputKey] = useState(0);
  const [usernameAvailability, setUsernameAvailability] = useState<boolean | null>(null);
  const [checkingUsername, setCheckingUsername] = useState(false);
  const { user: currentUser } = useAuth();

  // Simple CSV parser as fallback
  const parseCSV = (csvText: string) => {
    const lines = csvText.split('\n').filter(line => line.trim());
    if (lines.length < 2) return [];
    
    const headers = lines[0].split(',').map(h => h.trim());
    const data = [];
    
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];
      const values = line.split(',');
      const row: any = {};
      
      headers.forEach((header, index) => {
        let value = values[index] || '';
        // Remove quotes if present
        if (value.startsWith('"') && value.endsWith('"')) {
          value = value.slice(1, -1);
        }
        row[header] = value.trim();
      });
      
      data.push(row);
    }
    
    return data;
  };

  // Sync selectedUser to edit fields
  useEffect(() => {
    if (selectedUser) {
      setEditName(selectedUser.name);
      setEditEmail(selectedUser.email);
      setEditPassword("");
      setEditRoles((selectedUser.roles || []).map((r: any) => r.id));
      setEditActive(selectedUser.active);
    }
  }, [selectedUser]);

  // Fetch users with useQuery
  const {
    data: users = [],
    isLoading: isLoadingUsers,
    refetch: refetchUsers
  } = useQuery<User[]>({
    queryKey: ['users'],
    queryFn: getAllUsers,
    staleTime: 5 * 60 * 1000,
  });

  // Fetch roles with useQuery
  const {
    data: roles = [],
    isLoading: isLoadingRoles,
    refetch: refetchRoles
  } = useQuery<Role[]>({
    queryKey: ['roles'],
    queryFn: getAllRoles,
    staleTime: 5 * 60 * 1000,
  });

  // Filter users by search and sort by most recently updated
  const filteredUsers = users
    .filter(user =>
      user.name.toLowerCase().includes(searchValue.toLowerCase()) ||
      user.username.toLowerCase().includes(searchValue.toLowerCase()) ||
      user.id.toLowerCase().includes(searchValue.toLowerCase())
    )
    .sort((a, b) => {
      const aDate = a.date_modified ? new Date(a.date_modified).getTime() : 0;
      const bDate = b.date_modified ? new Date(b.date_modified).getTime() : 0;
      return bDate - aDate;
    });

  // react-hook-form setup
  const { control, handleSubmit, reset, watch, formState: { errors } } = useForm<z.infer<typeof userSchema>>({
    resolver: zodResolver(userSchema),
    defaultValues: {
      username: "",
      name: "",
      email: "",
      roles: [],
      password: "",
    },
  });

  // Watch username field for availability checking
  const watchedUsername = watch("username");

  // Check username availability
  const checkUsername = async (username: string) => {
    if (username.length < 3) {
      setUsernameAvailability(null);
      return;
    }
    
    setCheckingUsername(true);
    try {
      const response = await checkUsernameAvailability(username);
      setUsernameAvailability(response.available);
    } catch (error) {
      setUsernameAvailability(null);
    } finally {
      setCheckingUsername(false);
    }
  };

  // Debounced username check
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      if (watchedUsername && watchedUsername.length >= 3) {
        checkUsername(watchedUsername);
      } else {
        setUsernameAvailability(null);
      }
    }, 500); // 500ms delay

    return () => clearTimeout(timeoutId);
  }, [watchedUsername]);

  // Create user mutation
  const createUserMutation = useMutation({
    mutationFn: async (data: z.infer<typeof userSchema>) => {
      const role_ids = data.roles.map(roleName => {
        const role = roles.find(r => r.name.toLowerCase() === roleName.toLowerCase());
        return role ? role.id : null;
      }).filter((id): id is string => id !== null);
      const userData = {
        username: data.username,
        name: data.name,
        email: data.email,
        password: data.password,
        role_ids: role_ids,
      };
      return createUser(userData);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['users'] });
      setIsDialogOpen(false);
      reset();
    },
    onError: (err: any) => {
      let message = 'Failed to create user';
      if (err?.detail) {
        message = err.detail;
      }
      toast({
        title: 'Create failed',
        description: message,
        variant: 'destructive',
      });
    },
    onSettled: () => {
      setIsLoading(false);
    }
  });

  const onSubmit = (data: z.infer<typeof userSchema>) => {
    if (usernameAvailability === false) {
      toast({
        title: 'Username unavailable',
        description: 'Please choose a different username',
        variant: 'destructive',
      });
      return;
    }
    setIsLoading(true);
    createUserMutation.mutate(data);
  };

  // useMutation for deleting user
  const deleteUserMutation = useMutation({
    mutationFn: async (id: string) => deleteUser(id),
    onMutate: () => {
    },
    onSuccess: async () => {
      toast({
        title: 'User deleted',
        description: `The user "${userToDelete?.name}" was deleted successfully.`,
        variant: 'default',
      });
      setDeleteDialogOpen(false);
      setUserToDelete(null);
      // If the deleted user is selected, clear selection
      if (selectedUser && userToDelete && selectedUser.id === userToDelete.id) {
        setSelectedUser(null);
      }
      await queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (err: any) => {
      let message = 'Failed to delete user';
      if (err?.detail) {
        message = err.detail;
      }
      toast({
        title: 'Delete failed',
        description: message,
        variant: 'destructive',
      });
      setDeleteDialogOpen(false);
      setUserToDelete(null);
    }
  });

  const handleDeleteUserClick = (user: User) => {
    setUserToDelete(user);
    setDeleteDialogOpen(true);
  };

  const handleConfirmDelete = () => {
    if (userToDelete) {
      deleteUserMutation.mutate(userToDelete.id);
    }
  };

  const getRoleColor = (role: string): "primary" | "success" | "warning" | "danger" => {
    switch (role) {
      case 'admin': return 'danger';
      case 'validator': return 'warning';
      case 'annotator': return 'success';
      default: return 'primary';
    }
  };

  const getRoleIcon = (role: string) => {
    switch (role) {
      case 'admin': return <Shield size={16} />;
      case 'validator': return <UserCheck size={16} />;
      case 'annotator': return <Edit size={16} />;
      default: return <Users size={16} />;
    }
  };

  const updateUserMutation = useMutation({
    mutationFn: ({ userId, data }: { userId: string, data: any }) => updateUserDetails(userId, data),
    onSuccess: async () => {
      toast({
        title: 'User updated',
        description: 'User details were updated successfully.',
        variant: 'default',
      });
      await queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (err: any) => {
      toast({
        title: 'Update failed',
        description: err?.detail || 'Failed to update user',
        variant: 'destructive',
      });
    },
    onSettled: () => {
      setEditLoading(false);
    }
  });

  const handleSave = async () => {
    if (!selectedUser) return;
    setEditLoading(true);
    const updatePayload: any = {
      name: editName,
      email: editEmail,
      role_ids: editRoles,
      active: editActive,
    };
    if (editPassword) updatePayload.password = editPassword;
    updateUserMutation.mutate({ userId: selectedUser.id, data: updatePayload });
  };

  const handleBulkCreateUsers = async () => {
    if (!csvFile) {
      toast({
        title: 'No file selected',
        description: 'Please select a CSV file to upload.',
        variant: 'destructive',
      });
      return;
    }

    setCsvLoading(true);
    setCsvError(null);
    
    try {
      const result = await bulkUploadUsers(csvFile);
      
      let description = `${result.success_count} users created`;
      if (result.update_count > 0) {
        description += `, ${result.update_count} updated`;
      }
      if (result.fail_count > 0) {
        description += `, ${result.fail_count} failed`;
      }
      
      // Add details for updated and failed users
      const details = [];
      if (result.updated_users.length > 0) {
        details.push(`Updated: ${result.updated_users.map((u: any) => u.username).join(', ')}`);
      }
      if (result.failed_users.length > 0) {
        details.push(`Failed: ${result.failed_users.map((f: any) => `${f.username} (${f.error})`).join(', ')}`);
      }
      
      if (details.length > 0) {
        description += '\n' + details.join('\n');
      }
      
      await queryClient.invalidateQueries({ queryKey: ['users'] });
      setCsvFile(null);
      setCsvPreview([]);
      setIsBulkDialogOpen(false);
      setFileInputKey(prev => prev + 1);

      toast({
        title: 'Bulk user creation complete',
        description: description,
        variant: (result.fail_count > 0) ? 'destructive' : 'default',
      });
    } catch (err: any) {
      toast({
        title: 'Upload failed',
        description: err?.detail || 'Failed to upload users',
        variant: 'destructive',
      });
    } finally {
      setCsvLoading(false);
    }
  };

  return (
    <Box sx={{ height: '100vh', minHeight: 0, display: 'flex', flexDirection: 'column', bgcolor: 'background.surface', p: 0 }}>
      <Box sx={{ flex: 1, minHeight: 0, p: 3, display: 'flex', flexDirection: 'column' }}>
        <Grid container spacing={3} sx={{ flex: 1, minHeight: 0, height: '100%' }}>
          {/* Left Panel - User List */}
          <Grid sm={6} lg={5} sx={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
            <Card variant="outlined" sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, height: '100%' }}>
              <Stack spacing={2} sx={{ flex: 1, minHeight: 0 }}>
                <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 1 }}>
                  <Input
                    placeholder="Search users..."
                    startDecorator={<Search size={20} />}
                    value={searchValue}
                    onChange={e => setSearchValue(e.target.value)}
                    sx={{ flex: 1 }}
                  />
                  <IconButton
                    onClick={() => setIsDialogOpen(true)}
                    variant="soft"
                    color="primary"
                    sx={{ mb: 1 }}
                  >
                    <Plus size={20} />
                  </IconButton>
                  <IconButton
                    onClick={() => setIsBulkDialogOpen(true)}
                    variant="soft"
                    color="success"
                    sx={{ mb: 1 }}
                  >
                    <Users size={20} />
                  </IconButton>
                </Stack>
                <Stack spacing={1} sx={{ flex: 1, minHeight: 0, overflow: 'auto' }}>
                  {isLoading || isLoadingUsers || isLoadingRoles ? (
                    Array(6).fill(null).map((_, i) => (
                      <Card key={i} variant="outlined">
                        <CardContent>
                          <Stack direction="row" spacing={2} alignItems="center">
                            <Skeleton style={{ width: 32, height: 32, borderRadius: 16 }} />
                            <Box sx={{ flex: 1 }}>
                              <Skeleton style={{ width: '80%', height: 20, marginBottom: 4 }} />
                              <Skeleton style={{ width: '50%', height: 16 }} />
                            </Box>
                          </Stack>
                        </CardContent>
                      </Card>
                    ))
                  ) : filteredUsers.length === 0 ? (
                    <Box sx={{ textAlign: 'center', py: 4 }}>
                      <Typography level="body-sm" color="neutral">
                        No users found.
                      </Typography>
                    </Box>
                  ) : (
                    filteredUsers.map((user) => (
                      <Card
                        key={user.id}
                        variant={selectedUser?.id === user.id ? 'soft' : 'outlined'}
                        color={selectedUser?.id === user.id ? 'primary' : 'neutral'}
                        sx={{ cursor: 'pointer', '&:hover': { bgcolor: 'background.level1' } }}
                        onClick={() => setSelectedUser(user)}
                      >
                        <CardContent>
                          <Stack direction="row" spacing={2} alignItems="center">
                            <Avatar size="sm" variant="soft" color={getRoleColor(user.role)}>
                              {user.name.charAt(0).toUpperCase()}
                            </Avatar>
                            <Box>
                              <Typography level="title-sm">{user.name}
                                {currentUser && (currentUser.id === user.id || currentUser.username === user.username) && (
                                  <Chip size="sm" color="primary" variant="soft" sx={{ ml: 1 }}>me</Chip>
                                )}
                              </Typography>
                              <Box>
                              <Typography level="body-xs" color="neutral">
                                @{user.username}
                              </Typography>
                              </Box>
                            </Box>
                            <Box sx={{ flex: 1 }} />
                            <IconButton
                              variant="plain"
                              color="danger"
                              size="sm"
                              onClick={e => {
                                e.stopPropagation();
                                handleDeleteUserClick(user);
                              }}
                            >
                              <Trash2 size={16} />
                            </IconButton>
                          </Stack>
                        </CardContent>
                      </Card>
                    ))
                  )}
                </Stack>
              </Stack>
            </Card>
          </Grid>

          {/* Right Panel - User Details */}
          <Grid sm={6} lg={7} sx={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
            <Card variant="outlined" sx={{ flex: 1, minHeight: 0, height: '100%', position: 'relative', display: 'flex', flexDirection: 'column' }}>
              {!selectedUser ? (
                <Stack alignItems="center" justifyContent="center" spacing={2} sx={{ py: 6 }}>
                  <Typography level="h4">No User Selected</Typography>
                  <Typography level="body-sm" color="neutral">Select a user from the list to view details.</Typography>
                </Stack>
              ) : (
                <Box sx={{ width: '100%', maxWidth: 480, p: 3, flex: 1, minHeight: 0, overflow: 'auto' }}>
                  <Stack direction="row" spacing={2} alignItems="center" sx={{ mb: 2 }}>
                    <Avatar size="lg" variant="soft" color={getRoleColor(selectedUser.role)}>
                      {selectedUser.name.charAt(0).toUpperCase()}
                    </Avatar>
                    <Box>
                      <Input
                        value={editName}
                        onChange={e => setEditName(e.target.value)}
                        size="lg"
                        sx={{
                          fontWeight: 700,
                          fontSize: '1.5rem',
                          left: -12,
                          mb: 0.5,
                          px: 1.5, // Always have horizontal padding
                          py: 0,   // Default vertical padding
                          border: 'none',
                          boxShadow: 'none',
                          background: 'none',
                          transition: 'padding 0.2s, border 0.2s, background 0.2s',
                          '&:hover, &:focus-within': {
                            py: 0.38, // Only increase vertical padding on hover/focus
                            border: '1px solid',
                            borderColor: 'primary.outlinedBorder',
                            background: 'background.surface',
                          },
                        }}
                        variant="plain"
                        placeholder="Full Name"
                      />
                      <Typography level="body-md" color="neutral">@{selectedUser.username}
                        {currentUser && (currentUser.id === selectedUser.id || currentUser.username === selectedUser.username) && (
                          <Chip size="sm" color="primary" variant="soft" sx={{ ml: 1 }}>me</Chip>
                        )}
                      </Typography>
                      <Typography 
                        level="body-xs" 
                        sx={{
                          mt: 0.5,
                          pl: 0.5,
                          pr: 0.5,
                          bgcolor: 'background.level1',
                          fontFamily: 'code'
                        }}
                      >
                        ID: {selectedUser.id}
                      </Typography>
                      <Typography level="body-xs" color="neutral" sx={{ mt: 0.5 }}>
                        Last updated at: {selectedUser.date_modified ? formatDate(selectedUser.date_modified) : 'N/A'}
                      </Typography>
                    </Box>
                    {selectedUser && (
                      <Stack direction="row" spacing={1} sx={{ position: 'absolute', right: 45, top: 45, zIndex: 1 }}>
                        <Button
                          variant="outlined"
                          color="danger"
                          startDecorator={<Trash2 size={18} />}
                          onClick={() => handleDeleteUserClick(selectedUser)}
                          sx={{ mr: 1 }}
                          disabled={deleteUserMutation.isPending}
                        >
                          Delete
                        </Button>
                        <Button
                          variant="solid"
                          color="primary"
                          loading={editLoading}
                          startDecorator={<Save size={18} />}
                          onClick={handleSave}
                        >
                          Save
                        </Button>
                      </Stack>
                    )}
                  </Stack>
                  <Stack spacing={1} sx={{ mt: 4 }}>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Input
                        value={editEmail}
                        onChange={e => setEditEmail(e.target.value)}
                        sx={{
                          flex: 1,
                          minWidth: 220,
                          px: 1.5,
                          py: 0,
                          border: 'none',
                          boxShadow: 'none',
                          background: 'none',
                          transition: 'padding 0.2s, border 0.2s, background 0.2s',
                          '&:hover, &:focus-within': {
                            py: 0.4,
                            border: '1px solid',
                            borderColor: 'primary.outlinedBorder',
                            background: 'background.surface',
                          },
                        }}
                        startDecorator={<Mail size={16} style={{ marginRight: 4 }} />}
                      />
                    </Stack>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Input
                        type="password"
                        value={editPassword}
                        onChange={e => setEditPassword(e.target.value)}
                        placeholder="Set new password"
                        sx={{
                          flex: 1,
                          minWidth: 220,
                          px: 1.5,
                          py: 0,
                          border: 'none',
                          boxShadow: 'none',
                          background: 'none',
                          transition: 'padding 0.2s, border 0.2s, background 0.2s',
                          '&:hover, &:focus-within': {
                            py: 0.4,
                            border: '1px solid',
                            borderColor: 'primary.outlinedBorder',
                            background: 'background.surface',
                          },
                        }}
                        startDecorator={<Key size={16} style={{ marginRight: 4 }} />}
                      />
                    </Stack>
                    <Stack direction="row" alignItems="center" sx={{ mt: 8 }}>
                      <Box sx={{ width: 36, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
                        <Shield size={16} />
                      </Box>
                      <Typography level="body-md" sx={{ fontWeight: 600, ml: 0.5 }}>
                        Roles
                      </Typography>
                    </Stack>
                    <Stack direction="column" spacing={1} sx={{ pl: 5 }}>
                      {roles.map(role => (
                        <Checkbox
                          key={role.id}
                          label={role.name}
                          checked={editRoles.includes(role.id)}
                          onChange={e => {
                            if (e.target.checked) {
                              setEditRoles([...editRoles, role.id]);
                            } else {
                              setEditRoles(editRoles.filter(rid => rid !== role.id));
                            }
                          }}
                          size="sm"
                          sx={{ mb: 1 }}
                        />
                      ))}
                    </Stack>
                    <Stack direction="row" alignItems="center" sx={{ pt: 1.5 }}>
                      <Box sx={{ width: 36, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
                        <Bird size={16} />
                      </Box>
                      <Typography level="body-md" sx={{ fontWeight: 600, ml: 0.5 }}>
                        Status
                      </Typography>
                    </Stack>
                    <Stack direction="column" spacing={1} sx={{ pl: 5 }}>
                      <Checkbox
                        label={editActive ? "Active" : "Inactive"}
                        checked={editActive}
                        onChange={e => setEditActive(e.target.checked)}
                        size="sm"
                        sx={{ mb: 1 }}
                      />
                    </Stack>
                  </Stack>
                </Box>
              )}
            </Card>
          </Grid>
        </Grid>
      </Box>

      {/* Create User Modal */}
      <Modal open={isDialogOpen} onClose={() => setIsDialogOpen(false)}>
        <ModalDialog sx={{ minWidth: 400 }}>
          <DialogTitle>Add New User</DialogTitle>
          <ModalClose />
          <DialogContent>
            <form onSubmit={handleSubmit(onSubmit)}>
              <Stack spacing={2}>
                <Controller
                  name="username"
                  control={control}
                  render={({ field }) => (
                    <FormControl error={!!errors.username}>
                      <FormLabel>Username</FormLabel>
                      <Input 
                        {...field} 
                        placeholder="Enter username" 
                        color={
                          usernameAvailability === true ? "success" : 
                          usernameAvailability === false ? "danger" : 
                          "neutral"
                        }
                        endDecorator={
                          checkingUsername ? (
                            <Box sx={{ display: 'flex', alignItems: 'center' }}>
                              <Typography level="body-xs" color="neutral">Checking...</Typography>
                            </Box>
                          ) : usernameAvailability === true ? (
                            <Box sx={{ display: 'flex', alignItems: 'center' }}>
                              <Typography level="body-xs" color="success">Available</Typography>
                            </Box>
                          ) : usernameAvailability === false ? (
                            <Box sx={{ display: 'flex', alignItems: 'center' }}>
                              <Typography level="body-xs" color="danger">Taken</Typography>
                            </Box>
                          ) : null
                        }
                      />
                      {errors.username && (
                        <FormHelperText>{errors.username.message}</FormHelperText>
                      )}
                      {usernameAvailability === false && !errors.username && (
                        <FormHelperText color="danger">This username is already taken</FormHelperText>
                      )}
                    </FormControl>
                  )}
                />
                
                <Controller
                  name="name"
                  control={control}
                  render={({ field }) => (
                    <FormControl error={!!errors.name}>
                      <FormLabel>Full Name</FormLabel>
                      <Input {...field} placeholder="Enter full name" />
                      {errors.name && (
                        <FormHelperText>{errors.name.message}</FormHelperText>
                      )}
                    </FormControl>
                  )}
                />
                
                <Controller
                  name="email"
                  control={control}
                  render={({ field }) => (
                    <FormControl error={!!errors.email}>
                      <FormLabel>Email</FormLabel>
                      <Input {...field} type="email" placeholder="Enter email address" />
                      {errors.email && (
                        <FormHelperText>{errors.email.message}</FormHelperText>
                      )}
                    </FormControl>
                  )}
                />
                
                <Controller
                  name="roles"
                  control={control}
                  render={({ field }) => (
                    <FormControl error={!!errors.roles}>
                      <FormLabel>Roles</FormLabel>
                      <Select
                        {...field}
                        multiple
                        onChange={(_, value) => field.onChange(value)}
                        placeholder="Select roles"
                      >
                        {roles.map(r => (
                          <Option key={r.id} value={r.name.toLowerCase()}>{r.name}</Option>
                        ))}
                      </Select>
                      {errors.roles && (
                        <FormHelperText>{errors.roles.message}</FormHelperText>
                      )}
                    </FormControl>
                  )}
                />
                
                <Controller
                  name="password"
                  control={control}
                  render={({ field }) => (
                    <FormControl error={!!errors.password}>
                      <FormLabel>Password</FormLabel>
                      <Input {...field} type="password" placeholder="Enter password" />
                      {errors.password && (
                        <FormHelperText>{errors.password.message}</FormHelperText>
                      )}
                    </FormControl>
                  )}
                />
                
                <Stack direction="row" spacing={2} sx={{ mt: 2 }}>
                  <Button
                    type="submit"
                    loading={isLoading || createUserMutation.isPending}
                    variant="solid"
                    color="primary"
                    sx={{ flex: 1 }}
                  >
                    Create User
                  </Button>
                  <Button
                    type="button"
                    variant="outlined"
                    color="neutral"
                    onClick={() => setIsDialogOpen(false)}
                    sx={{ flex: 1 }}
                  >
                    Cancel
                  </Button>
                </Stack>
              </Stack>
            </form>
          </DialogContent>
        </ModalDialog>
      </Modal>

      {/* Bulk Upload Modal */}
      <Modal open={isBulkDialogOpen} onClose={() => { 
        setIsBulkDialogOpen(false); 
        setCsvFile(null); 
        setCsvPreview([]);
        setCsvError(null); 
        setFileInputKey(prev => prev + 1);
      }}>
        <ModalDialog sx={{ minWidth: 600, maxWidth: 800 }}>
          <DialogTitle>Bulk Upload Users (CSV)</DialogTitle>
          <ModalClose />
          <DialogContent>
            <Stack spacing={2}>
              <Typography level="body-xs" color="neutral" sx={{ mt: 1 }}>
                CSV columns required: <b>name, username, email, password, roles</b>.<br />
                For multiple roles, wrap them in double quotes and separate by commas (e.g., "Annotator,QA Lead")<br />
                Existing users will be updated with new information.
              </Typography>
              <input
                key={fileInputKey}
                type="file"
                accept=".csv"
                onClick={(e) => {
                  // Reset the file input value to allow selecting the same file again
                  (e.target as HTMLInputElement).value = '';
                }}
                onChange={async (e) => {
                  setCsvError(null);
                  setCsvPreview([]);
                  const file = e.target.files?.[0];
                  if (file) {
                    setCsvFile(file);
                    // Parse CSV for preview
                    try {
                      const reader = new FileReader();
                      reader.onload = (e) => {
                        const csvText = e.target?.result as string;
                        
                        // Try Papa Parse first
                        try {
                          // @ts-ignore
                          Papa.parse(csvText, {
                            header: true,
                            skipEmptyLines: true,
                            dynamicTyping: false,
                            transformHeader: (header: string) => header.trim(),
                            transform: (value: string) => value.trim(),
                            complete: (results: any) => {
                              if (results.errors && results.errors.length > 0) {
                                console.log('Papa Parse errors:', results.errors);
                                // Fallback to simple parser
                                console.log('Falling back to simple CSV parser');
                                const fallbackData = parseCSV(csvText);
                                if (fallbackData.length > 0) {
                                  setCsvPreview(fallbackData);
                                } else {
                                  setCsvError('CSV Parse Error: ' + results.errors[0].message);
                                }
                                return;
                              }
                              console.log('Parsed CSV data:', results.data);
                              setCsvPreview(results.data);
                            },
                            error: (err: any) => {
                              console.log('Papa Parse error:', err);
                              // Fallback to simple parser
                              console.log('Falling back to simple CSV parser');
                              const fallbackData = parseCSV(csvText);
                              if (fallbackData.length > 0) {
                                setCsvPreview(fallbackData);
                              } else {
                                setCsvError('CSV Parse Error: ' + err.message);
                              }
                            }
                          });
                        } catch (papaError) {
                          console.log('Papa Parse failed, using fallback:', papaError);
                          const fallbackData = parseCSV(csvText);
                          if (fallbackData.length > 0) {
                            setCsvPreview(fallbackData);
                          } else {
                            setCsvError('Failed to parse CSV file');
                          }
                        }
                      };
                      reader.onerror = () => {
                        setCsvError('Failed to read file');
                      };
                      reader.readAsText(file);
                    } catch (err: any) {
                      console.log('File reading error:', err);
                      setCsvError('CSV Parse Error: ' + err.message);
                    }
                  }
                }}
                disabled={csvLoading}
              />
              {csvError && <Typography color="danger">{csvError}</Typography>}
              {csvPreview.length > 0 && (
                <Box>
                  <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
                    <Chip 
                      size="sm" 
                      color="success" 
                      variant="soft"
                    >
                      {csvPreview.length} users ready to upload
                    </Chip>
                  </Stack>
                  <Box sx={{ 
                    maxHeight: 300, 
                    overflow: 'auto', 
                    border: '1px solid', 
                    borderColor: 'divider',
                    bgcolor: 'background.level1'
                  }}>
                    <table style={{ width: '100%', fontSize: 12 }}>
                      <thead>
                        <tr style={{ borderBottom: '1px solid #eee' }}>
                          <th style={{ textAlign: 'left', padding: '8px', fontWeight: 600 }}>Name</th>
                          <th style={{ textAlign: 'left', padding: '8px', fontWeight: 600 }}>Username</th>
                          <th style={{ textAlign: 'left', padding: '8px', fontWeight: 600 }}>Email</th>
                          <th style={{ textAlign: 'left', padding: '8px', fontWeight: 600 }}>Password</th>
                          <th style={{ textAlign: 'left', padding: '8px', fontWeight: 600 }}>Roles</th>
                        </tr>
                      </thead>
                      <tbody>
                        {csvPreview.map((user: any, i: number) => {
                          const hasRequiredFields = user.name && user.username && user.email && user.password;
                          return (
                            <tr key={i} style={{ 
                              borderBottom: '1px solid #f0f0f0',
                              backgroundColor: i % 2 === 0 ? 'transparent' : 'rgba(0,0,0,0.02)',
                              ...(hasRequiredFields ? {} : { backgroundColor: 'rgba(255, 193, 7, 0.1)' })
                            }}>
                              <td style={{ padding: '8px' }}>
                                {user.name || <span style={{ color: '#d32f2f', fontStyle: 'italic' }}>Missing</span>}
                              </td>
                              <td style={{ padding: '8px' }}>
                                {user.username || <span style={{ color: '#d32f2f', fontStyle: 'italic' }}>Missing</span>}
                              </td>
                              <td style={{ padding: '8px' }}>
                                {user.email || <span style={{ color: '#d32f2f', fontStyle: 'italic' }}>Missing</span>}
                              </td>
                              <td style={{ padding: '8px' }}>
                                {user.password ? '••••••' : <span style={{ color: '#d32f2f', fontStyle: 'italic' }}>Missing</span>}
                              </td>
                              <td style={{ padding: '8px' }}>{user.roles || '-'}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </Box>
                </Box>
              )}
              <Stack direction="row" spacing={2} sx={{ mt: 2 }}>
                <Button
                  variant="solid"
                  color="primary"
                  disabled={!csvFile || csvLoading || csvPreview.length === 0}
                  loading={csvLoading}
                  onClick={handleBulkCreateUsers}
                >
                  Upload Users
                </Button>
                <Button
                  variant="outlined"
                  color="neutral"
                  onClick={() => { 
                    setIsBulkDialogOpen(false); 
                    setCsvFile(null); 
                    setCsvPreview([]);
                    setCsvError(null); 
                    setFileInputKey(prev => prev + 1);
                  }}
                >
                  Cancel
                </Button>
              </Stack>
            </Stack>
          </DialogContent>
        </ModalDialog>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal open={deleteDialogOpen} onClose={() => { setDeleteDialogOpen(false); setUserToDelete(null); }}>
        <ModalDialog variant="outlined" role="alertdialog" sx={{ minWidth: 400, maxWidth: 500 }}>
          <DialogTitle>Delete Confirmation</DialogTitle>
          <DialogContent>
            Are you sure you want to delete user "{userToDelete?.name || ''}"? This action cannot be undone.
          </DialogContent>
          <Stack direction="row" spacing={2} justifyContent="flex-end" sx={{ mt: 2 }}>
            <Button
              variant="plain"
              color="neutral"
              onClick={() => { setDeleteDialogOpen(false); setUserToDelete(null); }}
              disabled={deleteUserMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              variant="solid"
              color="danger"
              loading={deleteUserMutation.isPending}
              onClick={handleConfirmDelete}
            >
              Delete
            </Button>
          </Stack>
        </ModalDialog>
      </Modal>
    </Box>
  );
}