import React from 'react';
import {
  Box,
  Button,
  Card,
  Grid,
  Option,
  Select,
  Stack,
  Typography,
} from '@mui/joy';
import { Database, UserX, XCircle, RefreshCw, UserCheck, Eye, ThumbsUp, RotateCcw } from 'lucide-react';
import DatasetStatCard from './DatasetStatCard';
import { DATASET_STATUS_LABELS } from '../../../../shared/constants';
import { BatchStatsData } from '../annotation/BatchStats';

interface DatasetDetailsProps {
  selectedBatch: string | null;
  selectedBatchObj: any;
  templates: any[] | undefined;
  selectedTemplateId: string | null | undefined;
  setSelectedTemplateId: (id: string | null | undefined) => void;
  isBatchOngoing: boolean;
  hasPermission: (permission: string) => boolean;
  handleUpdateBatch: () => void;
  handleArchiveBatch: () => void;
  handleDeleteBatch: () => void;
  batchStats: BatchStatsData | null;
  onStatClick?: (status: string) => void;
  selectedStatuses?: string[];
}

const DatasetDetails: React.FC<DatasetDetailsProps> = ({
  selectedBatch,
  selectedBatchObj,
  templates,
  selectedTemplateId,
  setSelectedTemplateId,
  isBatchOngoing,
  hasPermission,
  handleUpdateBatch,
  handleArchiveBatch,
  handleDeleteBatch,
  batchStats,
  onStatClick,
  selectedStatuses = [],
}) => {
  if (!selectedBatch) {
    return (
      <Stack
        alignItems="center"
        justifyContent="center"
        spacing={2}
        sx={{ py: 6 }}
      >
        <Typography level="h4">No Batch Selected</Typography>
        <Typography level="body-sm" color="neutral">Select a batch from the list to view statistics.</Typography>
      </Stack>
    );
  }

  if (!selectedBatchObj) {
    return null;
  }

  return (
    <>
      <Box
        sx={{
          display: 'flex',
          flexDirection: { xs: 'column', md: 'row' },
          flexWrap: { xs: 'wrap', md: 'nowrap' },
          alignItems: { xs: 'stretch', md: 'center' },
          gap: 1,
          mb: 2,
        }}
      >
        <Typography level="body-md">Template:</Typography>
        <Select
          size="sm"
          value={selectedTemplateId ?? selectedBatchObj?.template_id ?? ''}
          onChange={(_, value) => {
            setSelectedTemplateId(value);
          }}
          sx={{ minWidth: '180px' }}
          placeholder="Select template"
          disabled={isBatchOngoing || !hasPermission('dataset.annotation.template.edit')}
        >
          <Option value="">No Template</Option>
          {(templates || []).filter(t => t.is_active).map(t => (
            <Option key={t.id} value={t.id}>{t.name}</Option>
          ))}
        </Select>
        {
          selectedBatchObj.status !== 'CLOSED' && (
            isBatchOngoing ? (
              <Box sx={{ display: 'flex', gap: 1, ml: 'auto' }}>
                <Button
                  size="sm"
                  variant="soft"
                  color="primary"
                  onClick={handleUpdateBatch}
                  disabled={!hasPermission('dataset.batch.update')}
                >
                  Update
                </Button>
                <Button
                  size="sm"
                  variant="soft"
                  color="warning"
                  onClick={handleArchiveBatch}
                  disabled={!hasPermission('dataset.batch.archive')}
                >
                  Archive
                </Button>
              </Box>
            ) : (
              <Box sx={{ display: 'flex', gap: 1, ml: 'auto' }}>
                <Button
                  size="sm"
                  variant="soft"
                  color="danger"
                  onClick={handleDeleteBatch}
                  disabled={!hasPermission('dataset.batch.delete')}
                >
                  Delete
                </Button>
              </Box>
            )
          )
        }
      </Box>
      {batchStats && (
        <Grid container spacing={2}>
          <Grid xs={12} sm={6} md={4}>
            <DatasetStatCard
              title="Total"
              value={batchStats.total}
              icon={<Database size={20} />}
              color="primary"
              variant="grid"
            />
          </Grid>
          {hasPermission('annotation.status.unassigned.access') && (
            <Grid xs={12} sm={6} md={4}>
              <DatasetStatCard
                title="Unassigned"
                value={batchStats.unassigned}
                icon={<UserX size={20} />}
                color="primary"
                variant="grid"
              />
            </Grid>
          )}
          <Grid xs={12} sm={6} md={4}>
            <DatasetStatCard
              title={DATASET_STATUS_LABELS.not_started}
              value={batchStats.not_started}
              icon={<XCircle size={20} />}
              color="danger"
              variant="grid"
              statusKey="not_started"
              isSelected={selectedStatuses.includes('not_started')}
              onClick={onStatClick}
            />
          </Grid>
          <Grid xs={12} sm={6} md={4}>
            <DatasetStatCard
              title={DATASET_STATUS_LABELS.in_progress}
              value={batchStats.in_progress}
              icon={<RefreshCw size={20} />}
              color="warning"
              variant="grid"
              statusKey="in_progress"
              isSelected={selectedStatuses.includes('in_progress')}
              onClick={onStatClick}
            />
          </Grid>
          <Grid xs={12} sm={6} md={4}>
            <DatasetStatCard
              title={DATASET_STATUS_LABELS.annotation_complete}
              value={batchStats.annotation_complete}
              icon={<UserCheck size={20} />}
              color="success"
              variant="grid"
              statusKey="annotation_complete"
              isSelected={selectedStatuses.includes('annotation_complete')}
              onClick={onStatClick}
            />
          </Grid>
          <Grid xs={12} sm={6} md={4}>
            <DatasetStatCard
              title={DATASET_STATUS_LABELS.ready_for_qa}
              value={batchStats.ready_for_qa}
              icon={<Eye size={20} />}
              color="warning"
              variant="grid"
              statusKey="ready_for_qa"
              isSelected={selectedStatuses.includes('ready_for_qa')}
              onClick={onStatClick}
            />
          </Grid>
          <Grid xs={12} sm={6} md={4}>
            <DatasetStatCard
              title={DATASET_STATUS_LABELS.qa_approve}
              value={batchStats.qa_approve}
              icon={<ThumbsUp size={20} />}
              color="success"
              variant="grid"
              statusKey="qa_approve"
              isSelected={selectedStatuses.includes('qa_approve')}
              onClick={onStatClick}
            />
          </Grid>
          <Grid xs={12} sm={6} md={4}>
            <DatasetStatCard
              title={DATASET_STATUS_LABELS.rework}
              value={batchStats.rework}
              icon={<RotateCcw size={20} />}
              color="danger"
              variant="grid"
              statusKey="rework"
              isSelected={selectedStatuses.includes('rework')}
              onClick={onStatClick}
            />
          </Grid>
        </Grid>
      )}
    </>
  );
};

export default DatasetDetails;