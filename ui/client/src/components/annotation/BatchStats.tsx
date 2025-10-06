import React from 'react';
import { Grid, Card, Typography, Stack, Chip } from '@mui/joy';
import { Clock, CheckCircle, XCircle, RefreshCw, Database, Eye, UserCheck, ThumbsUp, RotateCcw, UserX } from 'lucide-react';
import { DATASET_STATUS_LABELS } from '../../../../shared/constants';
import { usePermissions } from '../../hooks/usePermissions';

export interface BatchStatsData {
  total: number;
  in_progress: number;
  annotation_complete: number;
  ready_for_qa: number;
  qa_approve: number;
  rework: number;
  unassigned: number;
  not_started: number;
}

interface BatchStatsProps {
  batchId?: string;
  createdAt?: string;
  stats: BatchStatsData;
  size?: 'sm' | 'md' | 'lg';
  showHeader?: boolean;
  title?: string;
  onStatClick?: (status: string) => void;
  selectedStatuses?: string[];
  templateName?: string;
}

const BatchStats: React.FC<BatchStatsProps> = ({
  batchId,
  createdAt,
  stats,
  size = 'md',
  showHeader = true,
  title,
  onStatClick,
  selectedStatuses = [],
  templateName,
}) => {
  const { hasPermission } = usePermissions();

  // Define sizes for different components based on the size prop
  const cardSize = size === 'sm' ? 'sm' : size === 'lg' ? 'lg' : 'md';
  const titleLevel = size === 'sm' ? 'title-sm' : size === 'lg' ? 'h4' : 'title-lg';
  const valueLevel = size === 'sm' ? 'h4' : size === 'lg' ? 'h2' : 'h3';
  const spacing = size === 'sm' ? 1 : size === 'lg' ? 3 : 2;
  const iconSize = size === 'sm' ? 16 : size === 'lg' ? 24 : 20;

  const handleStatClick = (status?: string) => {
    if (onStatClick && status) {
      onStatClick(status);
    }
  };

  // Compact stat card for single row layout (as small cards, not chips)
  const CompactStatCard = ({ title, value, icon, color, statusKey }: { title: string; value: number; icon: React.ReactNode; color: 'primary' | 'warning' | 'success' | 'danger' | 'neutral', statusKey?: string }) => {
    const isSelected = statusKey ? selectedStatuses.includes(statusKey) : false;
    return (
      <Card
        variant={isSelected ? 'soft' : 'outlined'}
        size="sm"
        onClick={() => handleStatClick(statusKey)}
        sx={{
          minWidth: 150,
          px: 1.5,
          py: 1,
          mr: 1,
          mb: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-start',
          boxShadow: 'none',
          cursor: onStatClick && statusKey ? 'pointer' : 'default',
        }}
      >
        <Stack direction="row" spacing={0.5} alignItems="center" mb={0.5}>
          {icon}
          <Typography level="body-xs" color="neutral" sx={{ fontWeight: 500 }}>{title}</Typography>
        </Stack>
        <Typography level="title-lg" color={color} sx={{ fontWeight: 700, fontSize: '1.1rem' }}>{value}</Typography>
      </Card>
    );
  };

  // Original stat card for larger layouts
  const StatCard = ({ title, value, icon, color, statusKey }: { title: string; value: number; icon: React.ReactNode; color: 'primary' | 'warning' | 'success' | 'danger' | 'neutral', statusKey?: string }) => {
    const isSelected = statusKey ? selectedStatuses.includes(statusKey) : false;
    return (
      <Card 
        variant={isSelected ? 'soft' : 'outlined'}
        size={cardSize}
        onClick={() => handleStatClick(statusKey)}
        sx={{
          cursor: onStatClick && statusKey ? 'pointer' : 'default',
        }}
      >
        <Stack direction="row" spacing={1} alignItems="center" mb={1}>
          {icon}
          <Typography level="body-sm">{title}</Typography>
        </Stack>
        <Typography level={valueLevel} color={color}>{value}</Typography>
      </Card>
    );
  };

  // Use compact layout for small size
  if (size === 'sm') {
    return (
      <Stack spacing={1}>
        {title && (
          <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1 }}>
            <Typography level="h4">
              {title} Dataset
            </Typography>
            {templateName && (
              <Chip variant="soft" color="primary" size="sm">Template: {templateName}</Chip>
            )}
          </Stack>
        )}
        <Stack direction="row" spacing={0} useFlexGap sx={{ overflowX: 'auto', whiteSpace: 'nowrap', width: '100%', pb: 1 }}>
          <CompactStatCard
            title="Total"
            value={stats.total}
            icon={<Database size={16} />}
            color="primary"
          />
          {hasPermission('annotation.status.unassigned.access') && (
            <CompactStatCard
              title="Unassigned"
              value={stats.unassigned}
              icon={<UserX size={16} />}
              color="primary"
            />
          )}
          <CompactStatCard
            title={DATASET_STATUS_LABELS.not_started}
            value={stats.not_started}
            icon={<XCircle size={16} />}
            color="danger"
            statusKey="not_started"
          />
          <CompactStatCard
            title={DATASET_STATUS_LABELS.in_progress}
            value={stats.in_progress}
            icon={<RefreshCw size={16}/>}
            color="warning"
            statusKey="in_progress"
          />
          <CompactStatCard
            title={DATASET_STATUS_LABELS.annotation_complete}
            value={stats.annotation_complete}
            icon={<UserCheck size={16} />}
            color="success"
            statusKey="annotation_complete"
          />
          <CompactStatCard
            title={DATASET_STATUS_LABELS.ready_for_qa}
            value={stats.ready_for_qa}
            icon={<Eye size={16} />}
            color="warning"
            statusKey="ready_for_qa"
          />
          <CompactStatCard
            title={DATASET_STATUS_LABELS.qa_approve}
            value={stats.qa_approve}
            icon={<ThumbsUp size={16} />}
            color="success"
            statusKey="qa_approve"
          />
          <CompactStatCard
            title={DATASET_STATUS_LABELS.rework}
            value={stats.rework}
            icon={<RotateCcw size={16} />}
            color="danger"
            statusKey="rework"
          />
        </Stack>
      </Stack>
    );
  }

  // Original layout for medium and large sizes
  return (
    <Stack spacing={spacing}>
      {showHeader && batchId && (
        <Card variant="soft" size={cardSize}>
          <Stack spacing={1}>
            <Typography level={titleLevel} fontWeight="lg">{batchId}</Typography>
            {createdAt && (
              <Typography level="body-sm" color="neutral">
                Created at: {new Date(createdAt).toLocaleString()}
              </Typography>
            )}
          </Stack>
        </Card>
      )}
      <Grid container spacing={spacing}>
        <Grid xs={12} sm={6} md={4}>
          <StatCard
            title="Total"
            value={stats.total}
            icon={<Database size={iconSize} />}
            color="primary"
          />
        </Grid>
        {hasPermission('annotation.status.unassigned.access') && (
          <Grid xs={12} sm={6} md={4}>
            <StatCard
              title="Unassigned"
              value={stats.unassigned}
              icon={<UserX size={iconSize} />}
              color="primary"
            />
          </Grid>
        )}
        <Grid xs={12} sm={6} md={4}>
          <StatCard
            title={DATASET_STATUS_LABELS.not_started}
            value={stats.not_started}
            icon={<XCircle size={iconSize} />}
            color="danger"
            statusKey="not_started"
          />
        </Grid>
        <Grid xs={12} sm={6} md={4}>
          <StatCard
            title={DATASET_STATUS_LABELS.in_progress}
            value={stats.in_progress}
            icon={<RefreshCw size={iconSize} />}
            color="warning"
            statusKey="in_progress"
          />
        </Grid>
        <Grid xs={12} sm={6} md={4}>
           <StatCard
            title={DATASET_STATUS_LABELS.annotation_complete}
            value={stats.annotation_complete}
            icon={<UserCheck size={iconSize} />}
            color="success"
            statusKey="annotation_complete"
          />
        </Grid>
        <Grid xs={12} sm={6} md={4}>
          <StatCard
            title={DATASET_STATUS_LABELS.ready_for_qa}
            value={stats.ready_for_qa}
            icon={<Eye size={iconSize} />}
            color="warning"
            statusKey="ready_for_qa"
          />
        </Grid>
        <Grid xs={12} sm={6} md={4}>
          <StatCard
            title={DATASET_STATUS_LABELS.qa_approve}
            value={stats.qa_approve}
            icon={<ThumbsUp size={iconSize} />}
            color="success"
            statusKey="qa_approve"
          />
        </Grid>
        <Grid xs={12} sm={6} md={4}>
          <StatCard
            title={DATASET_STATUS_LABELS.rework}
            value={stats.rework}
            icon={<RotateCcw size={iconSize} />}
            color="danger"
            statusKey="rework"
          />
        </Grid>
      </Grid>
    </Stack>
  );
};

export default BatchStats; 