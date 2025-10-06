import { Route, Redirect } from "wouter";
import { FC } from "react";
import { useAuth } from "./AuthProvider";
import { usePermissions } from "@/hooks/usePermissions";

interface PrivateRouteProps {
  component: FC<any>;
  path: string;
  requiredPermission?: string;
}

const PrivateRoute: FC<PrivateRouteProps> = ({
  component: Component,
  requiredPermission,
  ...rest
}) => {
  const { isAuthenticated, isLoading } = useAuth();
  const { hasPermission } = usePermissions();

  if (isLoading) {
    return <div>Loading...</div>; // Or a spinner component
  }

  if (!isAuthenticated) {
    return <Redirect to="/login" />;
  }

  if (requiredPermission && !hasPermission(requiredPermission)) {
    return <Redirect to="/not-authorized" />;
  }

  return <Route {...rest} component={Component} />;
};

export default PrivateRoute; 