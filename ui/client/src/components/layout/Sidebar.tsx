import { useLocation, Link } from "wouter";
import { usePermissions } from "@/hooks/usePermissions";
import {
  Drawer,
  List,
  ListItem,
  ListItemButton,
  ListItemDecorator,
  Typography,
  Sheet,
  IconButton,
  Box
} from "@mui/joy";
import logo from "../../assets/logo.png";
import ailabslogo from "../../assets/ytl-ailabs.png";
import * as Icons from "lucide-react";

const iconMap: Record<string, React.ComponentType> = {
  dashboard: Icons.LayoutDashboard,
  taxonomy: Icons.Shapes,
  taxonomycombine: Icons.Combine,
  project: Icons.FolderDot,
  dataset: Icons.Database,
  package: Icons.Package,
  user: Icons.Users,
  template: Icons.BookDashed,
  rnp: Icons.ShieldCheck,
};

const navigationItems = [
  {
    title: "Main",
    items: [
      { name: "Dashboard", icon: "dashboard", path: "/", permission: "system.menu.dashboard.access" },
      { name: "Taxonomy Management", icon: "taxonomy", path: "/taxonomy-management", permission: "system.menu.taxonomy.access" },
      { name: "Taxonomy Combination", icon: "taxonomycombine", path: "/taxonomy-combination", permission: "system.menu.taxonomycombine.access" },
      { name: "Projects", icon: "project", path: "/projects", permission: "system.menu.project.access" },
      { name: "Training Dataset", icon: "dataset", path: "/dataset", permission: "system.menu.dataset.access" },
      { name: "Packages", icon: "package", path: "/packages", permission: "system.menu.packages.access" },
    ]
  },
  {
    title: "Administration",
    items: [
      /*{ name: "Audit Trail", icon: "history", path: "/audit-trail", permission: "system.menu.audittrail.access" },*/
      { name: "User Management", icon: "user", path: "/user-management", permission: "system.menu.usermanagement.access" },
      { name: "Annotation Templates", icon: "template", path: "/annotation-templates", permission: "system.menu.annotationtemplate.access" },
      { name: "Role & Permission Management", icon: "rnp", path: "/role-permission-management", permission: "system.menu.rolepermission.access" },
      /*{ name: "Settings", icon: "settings", path: "/settings", permission: "system.menu.settings.access" },*/
    ]
  }
];

export default function Sidebar({ open = false, onClose = () => {} }: { open?: boolean, onClose?: () => void }) {
  const [location] = useLocation();
  const { hasPermission } = usePermissions();
  
  const isActive = (path: string) => {
    return location === path;
  };

  const renderIcon = (iconName: string) => {
    const IconComponent = iconMap[iconName];
    return IconComponent ? <IconComponent size={18} /> : null;
  };

  const sidebarContent = (
    <Sheet
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Header with logo */}
      <Box
        sx={{
          p: 3,
          borderColor: 'divider',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <img src={logo} alt="Logo" style={{ height: '96px' }} />
      </Box>

      {/* Navigation */}
      <Box sx={{ flex: 1, overflow: 'auto', p: 1 }}>
        {navigationItems.map((group, groupIndex) => (
          <Box key={groupIndex} sx={{ mb: 2 }}>
            <Typography
              level="body-xs"
              textTransform="uppercase"
              sx={{
                color: 'neutral.400',
                fontWeight: 'bold',
                px: 2,
                mb: 1,
              }}
            >
              {group.title}
            </Typography>
            <List>
              {group.items
                .filter(item => !item.permission || hasPermission(item.permission))
                .map((item, itemIndex) => (
                  <ListItem key={itemIndex}>
                    <ListItemButton
                      component={Link}
                      href={item.path}
                      selected={isActive(item.path)}
                      onClick={onClose}
                      sx={{
                        p: 1.25,
                        borderRadius: 'sm',
                        '&:hover': {
                          boxShadow: 'sm',
                          transform: 'translateY(-1px)',
                          transition: 'all 0.15s ease-in-out',
                        },
                        transition: 'all 0.15s ease-in-out',
                      }}
                    >
                      <ListItemDecorator sx={{ ml: -2, color: 'neutral.400' }}>
                        {/* {renderIcon(item.icon)} */}
                      </ListItemDecorator>
                      <Typography level="title-sm" sx={{ color: 'neutral.700' }}>
                        {item.name}
                      </Typography>
                    </ListItemButton>
                  </ListItem>
                ))}
            </List>
          </Box>
        ))}
      </Box>

      {/* Footer */}
      <Box
        sx={{
          p: 2,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
        }}
      >
        <img src={ailabslogo} alt="AILabs Logo" style={{ width: '96px' }} />
        <Typography level="body-xs" sx={{ color: 'neutral.400', mt: 1 }}>
          © 2025
        </Typography>
      </Box>
    </Sheet>
  );

  return (
    <>
      {/* Mobile drawer */}
      <Drawer
        open={open}
        onClose={onClose}
        sx={{
          display: { xs: 'block', lg: 'none' },
        }}
      >
        {sidebarContent}
      </Drawer>

      {/* Desktop sidebar */}
      <Sheet
        sx={{
          display: { xs: 'none', lg: 'block' },
          position: 'sticky',
          top: 0,
          height: '100vh',
          width: 260,
          borderRight: '1px solid',
          borderColor: 'divider',
        }}
      >
        {sidebarContent}
      </Sheet>
    </>
  );
}
