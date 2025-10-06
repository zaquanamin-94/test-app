import { useAuth } from "@/components/layout/AuthProvider";
import { useMemo } from 'react';

export const usePermissions = () => {
  const { permissions } = useAuth();

  const permissionSet = useMemo(() => new Set(permissions), [permissions]);

  const hasPermission = (requiredPermission: string) => {
    if (requiredPermission.includes('*')) {
      // Handle wildcard permissions
      const regex = new RegExp(requiredPermission.replace(/\*/g, '.*'));
      return permissions.some(p => regex.test(p));
    }
    return permissionSet.has(requiredPermission);
  };

  const hasAllPermissions = (requiredPermissions: string[]) => {
    return requiredPermissions.every(p => hasPermission(p));
  };

  const hasAnyPermission = (requiredPermissions: string[]) => {
    return requiredPermissions.some(p => hasPermission(p));
  };

  return { 
    permissions: permissionSet, 
    hasPermission,
    hasAllPermissions,
    hasAnyPermission,
  };
}; 