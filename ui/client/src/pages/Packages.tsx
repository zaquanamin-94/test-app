import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { getAllPackages, downloadPackage, type PackageWithPipelineInfo, deletePackage } from "@/api/package";
import { formatDate } from "@/lib/utils";
import { useAuth } from "@/components/layout/AuthProvider";
import { toast } from "@/hooks/use-toast";
import { usePermissions } from '@/hooks/usePermissions';
// Joy UI imports
import {
  Box,
  Typography,
  Button,
  Input,
  Card,
  CardContent,
  CardActions,
  Chip,
  Skeleton,
  Table,
  Sheet,
  Stack,
  Grid,
  Tooltip,
  IconButton,
  Snackbar,
  Alert,
  Select,
  Option,
  Modal,
  ModalDialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Divider
} from '@mui/joy';
import { Download, RefreshCw, Search, Package, User, Info, ArrowUp, ArrowDown } from "lucide-react";
// Add Trash icon
import { Trash2 } from "lucide-react";

// Sorting helpers
const sortDirections = ["asc", "desc", null] as const;
type SortDirection = typeof sortDirections[number];
type SortColumn = keyof PackageWithPipelineInfo | null;

const columnLabels: { [K in keyof PackageWithPipelineInfo]?: string } = {
  filename: "Filename",
  created_at: "Created Date",
  notes: "Notes",
  pipeline_run_name: "Pipeline Run",
  pipeline_run_id: "Run ID",
  created_by: "Created By",
};

export default function Packages() {
  const [searchTerm, setSearchTerm] = useState("");
  const token = localStorage.getItem("token");
  const [sortColumn, setSortColumn] = useState<SortColumn>("created_at");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");
  // Remove snackbar state
  // const [snackbarOpen, setSnackbarOpen] = useState(false);
  // const [snackbarMessage, setSnackbarMessage] = useState("");
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingPkg, setDeletingPkg] = useState<PackageWithPipelineInfo | null>(null);
  const [deleting, setDeleting] = useState(false);

  const { hasPermission } = usePermissions();

  const {
    data: packages = [],
    isLoading,
    error,
    refetch
  } = useQuery({
    queryKey: ["packages"],
    queryFn: getAllPackages,
  });

  // Filter packages based on search term
  const filteredPackages = useMemo(() => packages.filter((pkg) =>
    pkg.filename.toLowerCase().includes(searchTerm.toLowerCase()) ||
    pkg.pipeline_run_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    pkg.created_by.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (pkg.notes && pkg.notes.toLowerCase().includes(searchTerm.toLowerCase())) ||
    (pkg.pipeline_run_id && pkg.pipeline_run_id.toLowerCase().includes(searchTerm.toLowerCase()))
  ), [packages, searchTerm]);

  // Sort packages based on sortColumn and sortDirection
  const sortedPackages = useMemo(() => {
    if (!sortColumn || !sortDirection) return filteredPackages;
    return [...filteredPackages].sort((a, b) => {
      let aValue = a[sortColumn];
      let bValue = b[sortColumn];
      // Handle null/undefined
      if (aValue == null) aValue = "";
      if (bValue == null) bValue = "";
      // For created_at, sort as date (number)
      if (sortColumn === "created_at") {
        const aTime = aValue ? new Date(aValue as string).getTime() : 0;
        const bTime = bValue ? new Date(bValue as string).getTime() : 0;
        if (aTime < bTime) return sortDirection === "asc" ? -1 : 1;
        if (aTime > bTime) return sortDirection === "asc" ? 1 : -1;
        return 0;
      } else {
        const aStr = String(aValue).toLowerCase();
        const bStr = String(bValue).toLowerCase();
        if (aStr < bStr) return sortDirection === "asc" ? -1 : 1;
        if (aStr > bStr) return sortDirection === "asc" ? 1 : -1;
        return 0;
      }
    });
  }, [filteredPackages, sortColumn, sortDirection]);

  const handleSort = (column: SortColumn) => {
    if (sortColumn !== column) {
      setSortColumn(column);
      setSortDirection("asc");
    } else {
      const nextDir = sortDirections[(sortDirections.indexOf(sortDirection) + 1) % sortDirections.length];
      setSortDirection(nextDir);
    }
  };

  const getSortIcon = (column: SortColumn) => {
    const isActive = sortColumn === column && sortDirection;
    if (isActive) {
      return sortDirection === "asc" ? (
        <ArrowUp size={16} style={{ marginLeft: 4, color: '#1976d2' }} />
      ) : (
        <ArrowDown size={16} style={{ marginLeft: 4, color: '#1976d2' }} />
      );
    }
    // Always show faded sort icon for inactive columns
    return <ArrowUp size={16} style={{ marginLeft: 4, color: '#cfd8dc', opacity: 0.5 }} />;
  };

  const handleDownload = async (pkg: PackageWithPipelineInfo) => {
    try {
      await downloadPackage(pkg.id, pkg.filename);
      toast({
        title: 'Download successful',
        description: `"${pkg.filename}" was downloaded successfully.`,
      });
    } catch (error) {
      toast({
        title: 'Download failed',
        description: 'Failed to download package. Please try again.',
        variant: 'destructive',
      });
    }
  };

  const handleDelete = async (pkg: PackageWithPipelineInfo) => {
    setDeletingPkg(pkg);
    setDeleteDialogOpen(true);
  };
  const confirmDelete = async () => {
    if (!deletingPkg) return;
    setDeleting(true);
    try {
      await deletePackage(deletingPkg.id);
      toast({
        title: 'Package deleted',
        description: `"${deletingPkg.filename}" was deleted successfully.`,
      });
      setDeleteDialogOpen(false);
      setDeletingPkg(null);
      refetch();
    } catch (err) {
      toast({
        title: 'Delete failed',
        description: 'Failed to delete package. Please try again.',
        variant: 'destructive',
      });
      setDeleteDialogOpen(false);
      setDeletingPkg(null);
    } finally {
      setDeleting(false);
    }
  };

  if (error) {
    return (
      <Box sx={{ flex: 1, p: 5, bgcolor: 'background.level1', display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '60vh' }}>
        <Card variant="soft" sx={{ p: 4, minWidth: 360, textAlign: 'center' }}>
          <Typography level="h4" sx={{ mb: 1 }}>
            Error Loading Packages
          </Typography>
          <Typography level="body-md" color="neutral" sx={{ mb: 2 }}>
            Failed to load packages. Please try again.
          </Typography>
          <Button startDecorator={<RefreshCw size={18} />} onClick={() => refetch()}>
            Retry
          </Button>
        </Card>
      </Box>
    );
  }

  return (
    <Box sx={{ flex: 1, overflow: 'auto', p: 3, bgcolor: 'background.surface' }}>
      <Grid container spacing={3} sx={{ mb: 3 }} alignItems="center">
        <Grid xs={12} md={6}>
          <Typography level="h4" sx={{ mb: 0.5 }}>
            Packages
          </Typography>
          <Typography level="body-sm" color="neutral">
            View and manage all data packages
          </Typography>
        </Grid>
        <Grid xs={12} md={6} sx={{ display: 'flex', justifyContent: { xs: 'flex-start', md: 'flex-end' }, alignItems: 'center', mt: { xs: 2, md: 0 } }}>
          <Button startDecorator={<RefreshCw size={18} />} onClick={() => refetch()} disabled={isLoading} variant="outlined">
            Refresh
          </Button>
        </Grid>
      </Grid>
      <Card variant="outlined">
        <CardContent>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems="center" sx={{ mb: 2 }}>
            <Input
              startDecorator={<Search size={16} />}
              placeholder="Search packages..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              sx={{ flex: 1, minWidth: 220 }}
            />
            <Select
              value={sortColumn + ':' + sortDirection}
              onChange={(_, value) => {
                if (!value) return;
                const [col, dir] = value.split(':');
                setSortColumn(col as SortColumn);
                setSortDirection(dir as SortDirection);
              }}
              size="sm"
              sx={{ minWidth: 180 }}
            >
              <Option value="created_at:desc">Newest First</Option>
              <Option value="created_at:asc">Oldest First</Option>
              <Option value="filename:asc">Filename A-Z</Option>
              <Option value="filename:desc">Filename Z-A</Option>
              <Option value="pipeline_run_name:asc">Run Name A-Z</Option>
              <Option value="pipeline_run_name:desc">Run Name Z-A</Option>
            </Select>
          </Stack>
          <Stack spacing={1} sx={{ maxHeight: 'calc(100vh - 300px)', overflow: 'auto' }}>
            {isLoading ? (
              [1,2,3].map(i => (
                <Card key={i} variant="outlined">
                  <CardContent>
                    <Stack direction="row" spacing={2} alignItems="center">
                      <Skeleton variant="circular" width={16} height={16} />
                      <Box sx={{ flex: 1 }}>
                        <Skeleton variant="text" width="80%" height={20} sx={{ mb: 0.5 }} />
                        <Skeleton variant="text" width="50%" height={16} />
                      </Box>
                      <Skeleton variant="rectangular" width={32} height={32} />
                    </Stack>
                  </CardContent>
                </Card>
              ))
            ) : sortedPackages.length === 0 ? (
              <Box sx={{ textAlign: 'center', py: 4 }}>
                <Typography level="body-sm" color="neutral">
                  No packages found.
                </Typography>
              </Box>
            ) : (
              sortedPackages.map(pkg => (
                <Card key={pkg.id} variant="outlined" sx={{ cursor: 'pointer', '&:hover': { bgcolor: 'background.level1' } }}>
                  <CardContent>
                    <Stack direction="row" spacing={2} alignItems="center">
                      <Package size={16} />
                      <Box sx={{ flex: 1 }}>
                        <Typography level="title-sm">{pkg.filename}</Typography>
                        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" sx={{ mt: 0.5 }}>
                          <Typography level="body-xs" color="neutral">
                            {pkg.created_at ? formatDate(pkg.created_at) : "N/A"} • {pkg.created_by}
                          </Typography>
                          {pkg.pipeline_run_name && (
                            <Chip size="sm" variant="soft" color="primary" sx={{ fontWeight: 500 }}>
                              {pkg.pipeline_run_name}
                            </Chip>
                          )}
                          {pkg.pipeline_run_id && (
                            <Chip size="sm" variant="soft" color="neutral" sx={{ fontFamily: 'monospace' }}>
                              {pkg.pipeline_run_id}
                            </Chip>
                          )}
                        </Stack>
                        {pkg.notes && (
                          <Typography level="body-xs" color="neutral" sx={{ mt: 0.5 }}>
                            {pkg.notes}
                          </Typography>
                        )}
                      </Box>
                      {hasPermission('dataset.download.access') && (
                      <Tooltip title="Download">
                        <IconButton
                          size="sm"
                          variant="plain"
                          color="primary"
                          onClick={() => handleDownload(pkg)}
                        >
                          <Download size={16} />
                        </IconButton>
                      </Tooltip>
                      )}
                      {hasPermission('dataset.delete') && (
                      <Tooltip title="Delete">
                        <IconButton
                          size="sm"
                          variant="plain"
                          color="danger"
                          onClick={() => handleDelete(pkg)}
                        >
                          <Trash2 size={16} />
                        </IconButton>
                      </Tooltip>
                      )}
                    </Stack>
                  </CardContent>
                </Card>
              ))
            )}
          </Stack>
        </CardContent>
      </Card>
      {/* Delete confirmation modal patterned after PackageList */}
      <Modal open={deleteDialogOpen} onClose={() => { setDeleteDialogOpen(false); setDeletingPkg(null); }}>
        <ModalDialog variant="outlined" role="alertdialog" sx={{ minWidth: 400, maxWidth: 500 }}>
          <DialogTitle><Trash2 size={20} style={{ verticalAlign: 'middle' }} />Delete Confirmation</DialogTitle>
          <DialogContent>
            <Divider sx={{ my: 1 }} />
            Are you sure you want to delete "{deletingPkg?.filename || ''}"? This action cannot be undone.
          </DialogContent>
          <DialogActions>
            <Button variant="plain" color="neutral" onClick={() => { setDeleteDialogOpen(false); setDeletingPkg(null); }}>
              Cancel
            </Button>
            <Button
              variant="solid"
              color="danger"
              loading={deleting}
              onClick={confirmDelete}
            >
              Delete
            </Button>
          </DialogActions>
        </ModalDialog>
      </Modal>
    </Box>
  );
} 