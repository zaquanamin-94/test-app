import { apiRequest } from "@/lib/queryClient";

const API_PREFIX = import.meta.env.VITE_API_PREFIX || '/api/v1';

export const getAll = () => {
  return apiRequest("GET", `${API_PREFIX}/users`);
}

export const getUserCount = () => {
  return apiRequest("GET", `${API_PREFIX}/users/count`);
}

export const getUsersForAssignee = () => {
  return apiRequest("GET", `${API_PREFIX}/users`);
}

export const updateUserRoles = (userId: string, roleIds: string[]) => {
  return apiRequest("PATCH", `${API_PREFIX}/users/${userId}/roles`, { role_ids: roleIds });
};

export const updateUserDetails = (userId: string, userData: any) => {
  return apiRequest("PATCH", `${API_PREFIX}/users/${userId}`, userData);
};

export const createUser = (userData: any) => {
  return apiRequest("POST", `${API_PREFIX}/users`, userData);
}

export const deleteUser = (userId: string) => {
  return apiRequest("DELETE", `${API_PREFIX}/users/${userId}`);
};

export const bulkUploadUsers = (file: File) => {
  const formData = new FormData();
  formData.append('file', file);
  
  return apiRequest("POST", `${API_PREFIX}/users/bulk-upload`, formData);
};

export const checkUsernameAvailability = (username: string) => {
  return apiRequest("GET", `${API_PREFIX}/users/check-username/${username}`);
};

