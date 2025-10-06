import React from 'react';
import { Card, CardContent, Stack, Box, Typography, Tooltip, IconButton } from '@mui/joy';
import StatusChip from './StatusChip';
import {
  Folder as CategoryIcon,
  Type as TextFieldsIcon,
  Mic as MicIcon,
  Image as ImageIcon,
  Video as VideocamIcon,
  Download,
  X
} from 'lucide-react';
import { usePermissions } from '@/hooks/usePermissions';

interface Dataset {
  id: string;
  run_id: string;
  run_name: string;
  modality: string;
  status: string;
  created_at: string;
}

interface DatasetCardProps {
  dataset: Dataset;
  hasBorder?: boolean;
  canRemove?: boolean;
  selected: boolean;
  onClick: (dataset: Dataset) => void;
  onDoubleClick?: (dataset: Dataset) => void;
  onRemove?: (dataset: Dataset) => void;
  onDownload?: (dataset: Dataset) => void;
}

// Helper functions
const getTypeIcon = (modality: string) => {
  switch (modality) {
    case "text":
      return { icon: <TextFieldsIcon size={16} />, color: "primary" as const };
    case "audio":
      return { icon: <MicIcon size={16} />, color: "success" as const };
    case "visual":
      return { icon: <ImageIcon size={16} />, color: "warning" as const };
    case "video":
      return { icon: <VideocamIcon size={16} />, color: "danger" as const };
    default:
      return { icon: <CategoryIcon size={16} />, color: "neutral" as const };
  }
};

export const DatasetCard: React.FC<DatasetCardProps> = ({ 
  dataset, 
  hasBorder = true,
  canRemove = false,
  selected = false,
  onClick,
  onDoubleClick,
  onRemove,
  onDownload,
}) => {
  const { hasPermission } = usePermissions();
  const { icon, color } = getTypeIcon(dataset.modality);
  return (
    <Card 
      key={dataset.id} 
      variant={selected ? 'soft' : 'outlined'}
      color={selected ? 'primary' : 'neutral'}
      size="sm"
      onClick={() => onClick?.(dataset)}
      onDoubleClick={() => onDoubleClick?.(dataset)}
      sx={{
        ...(hasBorder && {
          borderLeft: '2px solid',
          borderLeftColor: 'primary.300'
        }),
        '&:hover': { bgcolor: 'background.level1', cursor: onDoubleClick ? 'pointer' : 'default' },
        px: 2,
      }}
    >
      <CardContent>
        <Stack direction="row" spacing={2} alignItems="center">
          <Box sx={{ color: `${color}.500` }}>{icon}</Box>
          <Box sx={{ flex: 1 }}>
            <Typography level="body-xs">
              {dataset.run_name}
            </Typography>
            <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 0.5 }}>
              <Typography level="body-xs" color="neutral" sx={{ 
                fontFamily: 'monospace',
                fontSize: '10px'
              }}>
                {dataset.run_id} 
              </Typography>
              <StatusChip status={dataset.status} />
            </Stack>
          </Box>
          <Box>
            {hasPermission('dataset.download.access') && (
              <Tooltip title="Download Raw Data">
                <IconButton
                  size="sm"
                  variant="plain"
                  color="primary"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDownload?.(dataset);
                  }}
                  sx={{
                    '&:hover': { bgcolor: 'primary.200' },
                  }}
                >
                  <Download size={16} />
                </IconButton>
              </Tooltip>
            )}
            {canRemove && onRemove && (
              <Tooltip title="Remove from the project">
                <IconButton
                  size="sm"
                  variant="plain"
                  color="danger"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemove(dataset);
                  }}
                >
                  <X size={16} />
                </IconButton>
              </Tooltip>
            )}
            
          </Box>
        </Stack>
      </CardContent>
    </Card>
  );
};