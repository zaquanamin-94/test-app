import React, { useEffect, useState } from "react";
import { getAllRoles, getRoleWithPermissions, updateRolePermissions, createRole } from "@/api/role";
import { getAllPermissions, createPermission } from "@/api/permission";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Box,
  Card,
  Typography,
  List,
  ListItem,
  Checkbox,
  Button,
  Stack,
  Divider,
  Sheet
} from "@mui/joy";
import { useToast } from "@/hooks/use-toast";

interface Role {
  id: string;
  name: string;
  created_at: string;
  updated_at: string;
}

interface Permission {
  id: string;
  name: string;
  description?: string;
  created_at: string;
  updated_at: string;
}

const MOCK_ROLE_PERMISSIONS: Record<string, string[]> = {
  // roleId: [permissionId, ...]
  // Fill with mock data as needed
};

const fetchRoleWithPermissions = async (roleId: string) => {
  return getRoleWithPermissions(roleId);
};

// Permissions are grouped by category (first part of name) in the UI
const RolePermissionManagement: React.FC = () => {
  const [roles, setRoles] = useState<Role[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(null);
  const [assignedPermissions, setAssignedPermissions] = useState<string[]>([]);
  const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [newRoleName, setNewRoleName] = useState("");
  const [isAddingRole, setIsAddingRole] = useState(false);
  const [addRoleError, setAddRoleError] = useState<string | null>(null);
  const [newPermName, setNewPermName] = useState("");
  const [newPermDesc, setNewPermDesc] = useState("");
  const [isAddingPerm, setIsAddingPerm] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const { data: roleDetails, isFetching } = useQuery({
    queryKey: ["role", selectedRoleId],
    queryFn: () => selectedRoleId ? getRoleWithPermissions(selectedRoleId) : Promise.resolve(null),
    enabled: !!selectedRoleId,
  });

  const queryClient = useQueryClient();
  const { toast } = useToast();

  useEffect(() => {
    setIsLoading(true);
    Promise.all([
      getAllRoles().then((res: any) => setRoles(res?.data ?? res ?? [])),
      getAllPermissions().then((res: any) => setPermissions(res?.data ?? res ?? [])),
    ]).finally(() => setIsLoading(false));
  }, []);

  useEffect(() => {
    if (roles.length > 0 && !selectedRoleId) {
      setSelectedRoleId(roles[0].id);
    }
  }, [roles, selectedRoleId]);

  useEffect(() => {
    const perms = (roleDetails as { permissions?: any[] } | null)?.permissions;
    if (Array.isArray(perms)) {
      setAssignedPermissions(perms.map((p: any) => p.id));
    } else {
      setAssignedPermissions([]);
    }
  }, [roleDetails]);

  const handleRoleSelect = (roleId: string) => {
    setSelectedRoleId(roleId);
  };

  const handlePermissionToggle = (permissionId: string) => {
    // TODO: Implement real assign/unassign logic
    setAssignedPermissions((prev) =>
      prev.includes(permissionId)
        ? prev.filter((id) => id !== permissionId)
        : [...prev, permissionId]
    );
  };

  // Group permissions by category (first part of name)
  const groupedPermissions = permissions.reduce((acc, perm) => {
    const category = perm.name.split(/[._]/)[0];
    if (!acc[category]) acc[category] = [];
    acc[category].push(perm);
    return acc;
  }, {} as Record<string, Permission[]>);

  // Expand all permission categories by default when permissions are loaded
  useEffect(() => {
    const categories = Object.keys(groupedPermissions);
    if (categories.length > 0) {
      setExpandedCategories((prev) => {
        const newExpanded: Record<string, boolean> = {};
        categories.forEach((cat) => {
          newExpanded[cat] = true;
        });
        return newExpanded;
      });
    }
  }, [permissions]);

  const handleCategoryToggle = (category: string) => {
    setExpandedCategories((prev) => ({
      ...prev,
      [category]: !prev[category],
    }));
  };

  const handleSavePermissions = async () => {
    if (!selectedRoleId) return;
    setIsSaving(true);
    setSaveMessage(null);
    try {
      await updateRolePermissions(selectedRoleId, assignedPermissions);
      await queryClient.invalidateQueries({ queryKey: ["role", selectedRoleId] });
      toast({
        title: "Permissions updated successfully."
      });
    } catch {
      toast({
        title: "Failed to update permissions."
      });
    }
    setIsSaving(false);
  };

  const handleAddRole = async () => {
    if (!newRoleName.trim()) return;
    setIsAddingRole(true);
    setAddRoleError(null);
    try {
      const res = await createRole(newRoleName.trim());
      // Refetch roles and select the new one
      const updatedRoles = await getAllRoles();
      setRoles(updatedRoles?.data ?? updatedRoles ?? []);
      setSelectedRoleId(res.data?.id || res.id); // select new role
      setNewRoleName("");
    } catch (e) {
      setAddRoleError("Failed to add role.");
    }
    setIsAddingRole(false);
  };

  const handleAddPermission = async () => {
    if (!newPermName.trim()) return;
    setIsAddingPerm(true);
    try {
      await createPermission(newPermName.trim(), newPermDesc.trim() || undefined);
      setNewPermName("");
      setNewPermDesc("");
      // Refetch permissions
      getAllPermissions().then((res: any) => setPermissions(res?.data ?? res ?? []));
      toast({ title: "Permission added!" });
    } catch {
      toast({ title: "Failed to add permission." });
    }
    setIsAddingPerm(false);
  };

  return (
    isLoading ? (
      <Box sx={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Typography level="h4">Loading...</Typography>
      </Box>
    ) : (
      <Box sx={{ display: 'flex', height: '100%', width: '100%', p: 3, gap: 3 }}>
        {/* Left panel: Role Table (CRUD) */}
        <Card sx={{ width: '32%', minWidth: 220, height: '90%',maxWidth: 320, p: 2, flexShrink: 0 }}>
          <Typography level="h4" sx={{ mb: 2 }}>Roles</Typography>
          <Box sx={{ display: 'flex', gap: 1, mb: 2 }}>
            <input
              type="text"
              value={newRoleName}
              onChange={e => setNewRoleName(e.target.value)}
              placeholder="New role name"
              style={{ flex: 1, padding: 6, borderRadius: 4, border: '1px solid #ccc', fontSize: 14 }}
              onKeyDown={e => { if (e.key === 'Enter') handleAddRole(); }}
              disabled={isAddingRole}
            />
            <Button
              onClick={handleAddRole}
              loading={isAddingRole}
              disabled={!newRoleName.trim() || isAddingRole}
              size="sm"
              variant="solid"
              color="primary"
            >
              Add Role
            </Button>
          </Box>
          {addRoleError && (
            <Typography level="body-xs" color="danger" sx={{ mb: 1 }}>{addRoleError}</Typography>
          )}
          <List>
            {roles.map((role) => (
              <ListItem
                key={role.id}
                variant={selectedRoleId === role.id ? 'soft' : 'plain'}
                color={selectedRoleId === role.id ? 'primary' : 'neutral'}
                sx={{ cursor: 'pointer', borderRadius: 8, mb: 1 }}
                onClick={() => handleRoleSelect(role.id)}
              >
                <Typography level="body-md">{role.name}</Typography>
              </ListItem>
            ))}
          </List>
        </Card>
        {/* Right panel: Assign Permissions to Role */}
        <Card sx={{ width: '100%', p: 2, height: '90%', overflowY: 'auto' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
            <Typography level="h4">Permissions for Selected Role</Typography>
            <Button
              onClick={handleSavePermissions}
              loading={isSaving}
              disabled={!selectedRoleId || isSaving}
              variant="solid"
              color="primary"
            >
              Update Role Permissions
            </Button>
          </Box>
          {/* Add Permission Form */}
          <Box sx={{ display: 'flex', gap: 1, mb: 2 }}>
            <input
              type="text"
              value={newPermName}
              onChange={e => setNewPermName(e.target.value)}
              placeholder="Permission name"
              style={{ flex: 1, padding: 6, borderRadius: 4, border: '1px solid #ccc', fontSize: 14 }}
              disabled={isAddingPerm}
            />
            <input
              type="text"
              value={newPermDesc}
              onChange={e => setNewPermDesc(e.target.value)}
              placeholder="Description (optional)"
              style={{ flex: 1, padding: 6, borderRadius: 4, border: '1px solid #ccc', fontSize: 14 }}
              disabled={isAddingPerm}
            />
            <Button
              onClick={handleAddPermission}
              loading={isAddingPerm}
              disabled={!newPermName.trim() || isAddingPerm}
              size="sm"
              variant="solid"
              color="primary"
            >
              Add Permission
            </Button>
          </Box>
          {selectedRoleId ? (
            isFetching ? (
              // Skeleton loader for permissions
              <Box>
                {[...Array(3)].map((_, i) => (
                  <Box key={i} sx={{ mb: 3 }}>
                    <Box sx={{ height: 32, width: 180, bgcolor: "#eee", borderRadius: 2, mb: 1 }} />
                    <List sx={{ ml: 3 }}>
                      {[...Array(3)].map((_, j) => (
                        <ListItem key={j} sx={{ alignItems: 'center', mb: 1 }}>
                          <Box sx={{ height: 24, width: 120, bgcolor: "#f3f3f3", borderRadius: 1 }} />
                        </ListItem>
                      ))}
                    </List>
                  </Box>
                ))}
              </Box>
            ) : (
              <Box>
                {Object.entries(groupedPermissions).map(([category, perms]) => (
                  <Box key={category} sx={{ mb: 3 }}>
                    <Button
                      variant="plain"
                      color="primary"
                      size="sm"
                      sx={{ fontWeight: 600, mb: 1, pl: 0, minHeight: 0, minWidth: 0, display: 'flex', alignItems: 'center' }}
                      onClick={() => handleCategoryToggle(category)}
                      endDecorator={<span>{expandedCategories[category] ? '▼' : '▶'}</span>}
                    >
                      <Checkbox
                        checked={perms.every(perm => assignedPermissions.includes(perm.id))}
                        indeterminate={perms.some(perm => assignedPermissions.includes(perm.id)) && !perms.every(perm => assignedPermissions.includes(perm.id))}
                        onClick={e => e.stopPropagation()}
                        onChange={e => {
                          const allIds = perms.map(perm => perm.id);
                          if (e.target.checked) {
                            setAssignedPermissions(prev => Array.from(new Set([...prev, ...allIds])));
                          } else {
                            setAssignedPermissions(prev => prev.filter(id => !allIds.includes(id)));
                          }
                        }}
                        size="sm"
                        sx={{ mr: 1 }}
                      />
                      {category}
                    </Button>
                    {expandedCategories[category] && (
                      <List sx={{ ml: 3 }}>
                        {perms.map((perm) => (
                          <ListItem key={perm.id} sx={{ alignItems: 'center', mb: 1, fontSize: '0.95em' }}>
                            <Checkbox
                              checked={assignedPermissions.includes(perm.id)}
                              onChange={() => handlePermissionToggle(perm.id)}
                              size="sm"
                              sx={{ mr: 1 }}
                            />
                            <Box sx={{ display: 'flex', alignItems: 'center' }}>
                              <Typography level="body-md" color="neutral" sx={{ fontSize: 14, fontWeight: 'bold' }}>{perm.name}</Typography>
                              {perm.description && (
                                <Typography level="body-xs" color="neutral" sx={{ ml: 2, opacity: 0.6 }}>{perm.description}</Typography>
                              )}
                            </Box>
                          </ListItem>
                        ))}
                      </List>
                    )}
                  </Box>
                ))}
              </Box>
            )
          ) : (
            <Typography color="neutral" level="body-sm">Select a role to view and assign permissions.</Typography>
          )}
        </Card>
      </Box>
    )
  );
};

export default RolePermissionManagement; 