import { apiRequest } from "@/lib/queryClient";
const API_PREFIX = import.meta.env.VITE_API_PREFIX || '/api/v1';

export const getAllPermissions = () => {
  return apiRequest("GET", `${API_PREFIX}/permission`);
};

export const createPermission = (name: string, description?: string) => {
  return apiRequest("POST", `${API_PREFIX}/permission`, { name, description });
}; 