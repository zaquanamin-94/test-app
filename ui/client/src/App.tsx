import { Switch, Route, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import Dashboard from "@/pages/Dashboard";
import TaxonomyManagement from "@/pages/TaxonomyManagement";
import TaxonomyCombination from "@/pages/TaxonomyCombination";
import DataStorage from "@/pages/DataStorage";
import Preprocessing from "@/pages/Preprocessing";
import Dataset from "@/pages/Dataset";
import Projects from "@/pages/Projects";
import DatasetView from "@/pages/DatasetView";
import Validation from "@/pages/Validation";
import Packages from "@/pages/Packages";
import AuditTrail from "@/pages/AuditTrail";
import UserManagement from "@/pages/UserManagement";
import Settings from "@/pages/Settings";
import AnnotationTemplateManagement from "@/pages/AnnotationTemplateManagement";
import LoginPage from "@/pages/Login";
import PrivateRoute from "@/components/layout/PrivateRoute";
import Sidebar from "@/components/layout/Sidebar";
import Header from "@/components/layout/Header";
import { AuthProvider } from "@/components/layout/AuthProvider";
import RolePermissionManagement from "@/pages/RolePermissionManagement";
import { useState } from "react";
import NotAuthorized from "@/pages/not-authorized";

function Router() {
  const [location] = useLocation();
  const isLoginPage = location === "/login";
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="flex h-screen">
      {!isLoginPage && (
        <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      )}
      <div className="flex-1 flex flex-col overflow-hidden">
        {!isLoginPage && (
          <Header onMenuClick={() => setSidebarOpen(true)} />
        )}
        <Switch>
          <Route path="/login" component={LoginPage} />
          <PrivateRoute path="/" component={Dashboard} requiredPermission="system.menu.dashboard.access" />
          <PrivateRoute path="/taxonomy-management" component={TaxonomyManagement} requiredPermission="system.menu.taxonomy.access" />
          <PrivateRoute path="/taxonomy-combination" component={TaxonomyCombination} requiredPermission="system.menu.taxonomycombine.access" />
          <PrivateRoute path="/data-storage" component={DataStorage} requiredPermission="system"/>
          <PrivateRoute path="/preprocessing" component={Preprocessing} requiredPermission="system" />
          <PrivateRoute path="/dataset" component={Dataset} requiredPermission="system.menu.dataset.access" />
          <PrivateRoute path="/projects" component={Projects} requiredPermission="system.menu.project.access" />
          <PrivateRoute path="/dataset-view/:id" component={DatasetView} requiredPermission="dataset.view" />
          <PrivateRoute path="/validation" component={Validation} requiredPermission="system"/>
          <PrivateRoute path="/packages" component={Packages} requiredPermission="system.menu.packages.access" />
          <PrivateRoute path="/audit-trail" component={AuditTrail} requiredPermission="system.menu.audittrail.access" />
          <PrivateRoute path="/user-management" component={UserManagement} requiredPermission="system.menu.usermanagement.access" />
          <PrivateRoute path="/annotation-templates" component={AnnotationTemplateManagement} requiredPermission="system.menu.annotationtemplate.access" />
          <PrivateRoute path="/role-permission-management" component={RolePermissionManagement} requiredPermission="system.menu.rolepermission.access" />
          <PrivateRoute path="/settings" component={Settings} requiredPermission="system" />
          <Route path="/not-authorized" component={NotAuthorized} />
          <Route component={NotFound} />
        </Switch>
      </div>
    </div>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <AuthProvider>
          <Router />
        </AuthProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
