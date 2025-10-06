import { useLocation } from "wouter";
import { useTheme } from "@/components/ui/theme-provider";
import { useAuth } from "@/components/layout/AuthProvider";
import {
  Box,
  Typography,
  IconButton,
  Avatar,
  Dropdown,
  Menu,
  MenuButton,
  MenuItem,
  ListDivider,
  Sheet
} from "@mui/joy";
import { LogOut, Menu as MenuIcon } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

const getPageTitle = (path: string): string => {
  switch (path) {
    case "/":
      return "Dashboard";
    case "/taxonomy-management":
      return "Taxonomy Management";
    case "/taxonomy-combination":
      return "Taxonomy Combination";
    case "/projects":
      return "Projects";
    case "/dataset":
      return "Training Datasets";
    case "/packages":
      return "Data Packages";
    case "/audit-trail":
      return "Audit Trail";
    case "/user-management":
      return "User Management";
    case "/annotation-templates":
      return "Annotation Template Management";
    case "/role-permission-management":
      return "Roles and Permission Management"
    case "/settings":
      return "Settings";
    default:
      return "Dashboard";
  }
};

export default function Header({ onMenuClick }: { onMenuClick?: () => void } = {}) {
  const [location, navigate] = useLocation();
  const { theme, setTheme } = useTheme();
  const pageTitle = getPageTitle(location);
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const handleLogout = () => {
    localStorage.removeItem("token");
    queryClient.clear();
    window.location.href = "/login";
  };

  const toggleTheme = () => {
    setTheme(theme === "dark" ? "light" : "dark");
  };

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("");
  };

  return (
    <Sheet
      component="header"
      sx={{
        position: 'sticky',
        top: 0,
        zIndex: 10,
      }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          p: 2,
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <IconButton
            variant="plain"
            onClick={onMenuClick}
            sx={{ display: { lg: 'none' } }}
            aria-label="Open sidebar"
          >
            <MenuIcon size={20} />
          </IconButton>
          <Typography level="h3">{pageTitle}</Typography>
        </Box>
        
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          {user && (
            <Dropdown>
              <MenuButton
                slots={{ root: IconButton }}
                slotProps={{
                  root: {
                    variant: 'plain',
                    sx: { borderRadius: '50%' }
                  }
                }}
              >
                <Avatar
                  src="/avatars/01.png"
                  size="sm"
                  alt={user.name}
                >
                  {getInitials(user.name)}
                </Avatar>
              </MenuButton>
              <Menu sx={{ minWidth: 200 }}>
                <Box sx={{ p: 2 }}>
                  <Typography level="body-sm" fontWeight="md">
                    {user.name}
                  </Typography>
                  <Typography level="body-xs" sx={{ color: 'neutral.500' }}>
                    {user.email}
                  </Typography>
                </Box>
                <ListDivider />
                <MenuItem onClick={handleLogout}>
                  <LogOut size={16} style={{ marginRight: '8px' }} />
                  Log out
                </MenuItem>
              </Menu>
            </Dropdown>
          )}
        </Box>
      </Box>
    </Sheet>
  );
}
