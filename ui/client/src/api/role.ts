import { apiRequest } from "@/lib/queryClient";
const API_PREFIX = import.meta.env.VITE_API_PREFIX || '/api/v1';

export const getAllRoles = () => {
  return apiRequest("GET", `${API_PREFIX}/role`);
};

export const getRoleWithPermissions = (roleId: string) => {
  return apiRequest("GET", `${API_PREFIX}/role/${roleId}`);
};

export const updateRolePermissions = (roleId: string, permissionIds: string[]) => {
  return apiRequest("PUT", `${API_PREFIX}/role/${roleId}/permissions`, permissionIds);
};

export const createRole = (name: string) => {
  return apiRequest("POST", `${API_PREFIX}/role`, { name });
}; 