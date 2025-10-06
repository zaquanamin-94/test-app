import {
  Box,
  Card,
  CardContent,
  Typography,
  Grid,
  Avatar,
  Stack,
  CircularProgress,
} from "@mui/joy";
import { 
  Users, 
  FileText, 
  Database, 
  Activity,
  BarChart3,
} from "lucide-react";
import { useEffect, useState } from "react";
import { getBatches } from "../api/dataset";
import { getPackageCount } from "../api/package";
import { getUserCount } from "../api/user";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/components/layout/AuthProvider";

interface DashboardStats {
  totalProjects: number;
  activeAnnotations: number;
  packagedDatasets: number;
  activeUsers: number;
}

interface ActivityItem {
  id: number;
  userId: number;
  action: string;
  resourceType: string;
  resourceId: number;
  metadata: any;
  timestamp: string;
}

interface Workflow {
  id: number;
  projectId: number;
  name: string;
  description: string;
  status: string;
  createdBy: number;
  createdAt: string;
}

export default function Dashboard() {
  const { user } = useAuth();
  // Queries
  const { data: batches, isLoading: loadingBatches } = useQuery({
    queryKey: ["batches", user?.id],
    queryFn: () => getBatches(user ?? undefined),
    refetchOnMount: 'always',
    refetchOnWindowFocus: 'always',
    staleTime: 0,
  });
  const { data: packageCount, isLoading: loadingPackageCount } = useQuery({
    queryKey: ["packages-count"],
    queryFn: getPackageCount,
    refetchOnMount: 'always',
    refetchOnWindowFocus: 'always',
    staleTime: 0,
  });
  const { data: userCount, isLoading: loadingUserCount } = useQuery({
    queryKey: ["users-count"],
    queryFn: getUserCount,
    refetchOnMount: 'always',
    refetchOnWindowFocus: 'always',
    staleTime: 0,
  });

  // Stats
  const totalProjects = batches ? batches.length : 0;
  const activeAnnotations = batches ? batches.filter(b => b.status === 1).length : 0;
  const packagedDatasets = packageCount ? packageCount : 0;
  const activeUsers = userCount ? userCount : 0;

  const recentActivities: ActivityItem[] = [];
  const allWorkflows: Workflow[] = [];

  const getStatusColor = (status: string): "primary" | "success" | "warning" | "danger" | "neutral" => {
    switch (status.toLowerCase()) {
      case 'active': return 'success';
      case 'processing': return 'warning';
      case 'annotation': return 'primary';
      case 'completed': return 'neutral';
      default: return 'neutral';
    }
  };

  const getStatusProgress = (status: string) => {
    switch (status.toLowerCase()) {
      case 'active': return 75;
      case 'processing': return 45;
      case 'annotation': return 30;
      default: return 0;
    }
  };

  const StatCard = ({ title, value, icon: Icon, loading }: {
    title: string;
    value: number;
    icon: any;
    loading: boolean;
  }) => (
    <Card variant="outlined" sx={{ height: '100%' }}>
      <CardContent>
        <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
          <Box>
            <Typography level="body-sm" color="neutral">
              {title}
            </Typography>
            <Typography level="h2" sx={{ mt: 1, mb: 1 }}>
              {loading ? <CircularProgress size="sm" /> : value}
            </Typography>
          </Box>
          <Avatar
            variant="soft"
            size="lg"
          >
            <Icon size={24} />
          </Avatar>
        </Stack>
      </CardContent>
    </Card>
  );

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.surface' }}>
      <Box sx={{ p: 3 }}>
        {/* Stats Cards */}
        <Grid container spacing={3} sx={{ mb: 4 }}>
          <Grid xs={12} sm={6} md={6} lg={6}>
            <StatCard
              title="Total Projects"
              value={totalProjects}
              icon={Database}
              loading={loadingBatches}
            />
          </Grid>
          <Grid xs={12} sm={6} md={6} lg={6}>
            <StatCard
              title="Active Annotations"
              value={activeAnnotations}
              icon={BarChart3}
              loading={loadingBatches}
            />
          </Grid>
          <Grid xs={12} sm={6} md={6} lg={6}>
            <StatCard
              title="Packaged Datasets"
              value={packagedDatasets}
              icon={FileText}
              loading={loadingPackageCount}
            />
          </Grid>
          <Grid xs={12} sm={6} md={6} lg={6}>
            <StatCard
              title="Active Users"
              value={activeUsers}
              icon={Users}
              loading={loadingUserCount}
            />
          </Grid>
        </Grid>

        {/* Recent Activity
        <Card variant="outlined" sx={{ width: '100%' }}>
          <CardContent>
            <Typography level="title-md" sx={{ mb: 2 }}>
              Recent Activity
            </Typography>
            <Stack spacing={2}>
              <Stack direction="row" spacing={2} alignItems="flex-start">
                <Avatar variant="soft" color="success" size="sm">
                  <Activity size={16} />
                </Avatar>
                <Box sx={{ minWidth: 0, flex: 1 }}>
                  <Typography level="body-sm" fontWeight="md">
                    Mark Wilson added a new dataset
                  </Typography>
                  <Typography level="body-xs" color="neutral">
                    2m ago
                  </Typography>
                </Box>
              </Stack>
              <Stack direction="row" spacing={2} alignItems="flex-start">
                <Avatar variant="soft" color="warning" size="sm">
                  <Activity size={16} />
                </Avatar>
                <Box sx={{ minWidth: 0, flex: 1 }}>
                  <Typography level="body-sm" fontWeight="md">
                    Jane updated taxonomy
                  </Typography>
                  <Typography level="body-xs" color="neutral">
                    5m ago
                  </Typography>
                </Box>
              </Stack>
              <Stack direction="row" spacing={2} alignItems="flex-start">
                <Avatar variant="soft" color="danger" size="sm">
                  <Activity size={16} />
                </Avatar>
                <Box sx={{ minWidth: 0, flex: 1 }}>
                  <Typography level="body-sm" fontWeight="md">
                    Sarah Lee exported and packaged a dataset
                  </Typography>
                  <Typography level="body-xs" color="neutral">
                    10m ago
                  </Typography>
                </Box>
              </Stack>
            </Stack>
          </CardContent>
        </Card>
         */}
      </Box>
    </Box>
  );
}