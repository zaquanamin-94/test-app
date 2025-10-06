import React, { useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  Chip,
  Stack,
} from "@mui/joy";
import Divider from '@mui/joy/Divider';
import IconButton from '@mui/joy/IconButton';
import Typography from '@mui/joy/Typography';
import CircularProgress from '@mui/joy/CircularProgress';
import { Download, Trash2, Package as PackageIcon } from 'lucide-react';
import Tooltip from '@mui/joy/Tooltip';
import { downloadPackage, deletePackage } from '@/api/package';
import { Modal, ModalDialog, DialogTitle, DialogContent, DialogActions, Button } from '@mui/joy';
import { queryClient } from '@/lib/queryClient';
import { usePermissions } from '@/hooks/usePermissions';
import { PackageWithPipelineInfo } from "@/api/package";
import { formatDate } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";

interface PackageListProps {
  packages: PackageWithPipelineInfo[];
  isLoading?: boolean;
  token?: string | null;
  batchId: string;
  onPackageDeleted?: () => void;
}

const PackageList: React.FC<PackageListProps> = ({
  packages,
  isLoading,
  batchId,
  onPackageDeleted,
}) => {
  const { hasPermission } = usePermissions();
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingPkg, setDeletingPkg] = useState<PackageWithPipelineInfo | null>(
    null
  );
  const [deleting, setDeleting] = useState(false);

  const handleDownload = async (pkg: PackageWithPipelineInfo) => {
    try {
      await downloadPackage(pkg.id, pkg.filename);
      toast({
        title: 'Download successful',
        description: `"${pkg.filename}" was downloaded successfully.`,
      });
    } catch (err) {
      toast({
        title: 'Download failed',
        description: 'Failed to download package. Please try again.',
        variant: 'destructive',
      });
    }
  };

  const handleDelete = (pkg: PackageWithPipelineInfo) => {
    setDeletingPkg(pkg);
    setDeleteDialogOpen(true);
  };

  const confirmDelete = async () => {
    if (!deletingPkg) return;
    setDeleting(true);
    try {
      await deletePackage(deletingPkg.id);
      await queryClient.invalidateQueries({
        queryKey: ["packages", "batch", batchId],
      });
      onPackageDeleted?.();
      setDeleteDialogOpen(false);
      setDeletingPkg(null);
    } catch (err) {
      alert("Delete failed: " + err);
    } finally {
      setDeleting(false);
    }
  };

  if (isLoading) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (!packages || packages.length === 0) {
    return (
      <Box sx={{ textAlign: "center", py: 4 }}>
        <Typography level="body-sm" color="neutral">
          No packages found for this batch.
        </Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5, maxHeight: '67vh', overflowY: "auto", pr: 1,  }}>
      {packages.map((pkg) => (
        <Card
          key={pkg.id}
          variant="outlined"
          sx={{
            cursor: "pointer",
            "&:hover": { bgcolor: "background.level1" },
          }}
        >
          <CardContent>
            <Stack direction="row" spacing={2} alignItems="center">
              <PackageIcon size={16} />
              <Box sx={{ flex: 1 }}>
                <Typography level="title-sm">{pkg.filename}</Typography>
                <Stack
                  direction="row"
                  spacing={1}
                  alignItems="center"
                  flexWrap="wrap"
                  sx={{ mt: 0.5 }}
                >
                  <Typography level="body-xs" color="neutral">
                    {pkg.created_at
                    ? formatDate(pkg.created_at).toLocaleString()
                    : "Unknown date"}{" "}
                  • {pkg.created_by || "unknown"}
                  </Typography>
                  {pkg.pipeline_run_name && (
                    <Chip
                      size="sm"
                      variant="soft"
                      color="primary"
                      sx={{ fontWeight: 500 }}
                    >
                      {pkg.pipeline_run_name}
                    </Chip>
                  )}
                  {pkg.pipeline_run_id && (
                    <Chip
                      size="sm"
                      variant="soft"
                      color="neutral"
                      sx={{ fontFamily: "monospace" }}
                    >
                      {pkg.pipeline_run_id}
                    </Chip>
                  )}
                </Stack>
                {pkg.notes && (
                  <Typography
                    level="body-xs"
                    color="neutral"
                    sx={{ mt: 0.5 }}
                  >
                    {pkg.notes}
                  </Typography>
                )}
              </Box>
              {hasPermission("dataset.download.access") && (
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
              {hasPermission("dataset.delete") && (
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
      ))}

      {/* Delete confirmation modal */}
      <Modal
        open={deleteDialogOpen}
        onClose={() => {
          setDeleteDialogOpen(false);
          setDeletingPkg(null);
        }}
      >
        <ModalDialog
          variant="outlined"
          role="alertdialog"
          sx={{ minWidth: 400, maxWidth: 500 }}
        >
          <DialogTitle>
            <Trash2
              size={20}
              style={{ verticalAlign: "middle" }}
            />
            Delete Confirmation
          </DialogTitle>
          <DialogContent>
            <Divider sx={{ my: 1 }} />
            Are you sure you want to delete "{deletingPkg?.filename}"? This
            action cannot be undone.
          </DialogContent>
          <DialogActions>
            <Button
              variant="plain"
              color="neutral"
              onClick={() => {
                setDeleteDialogOpen(false);
                setDeletingPkg(null);
              }}
            >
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
};

export default PackageList;