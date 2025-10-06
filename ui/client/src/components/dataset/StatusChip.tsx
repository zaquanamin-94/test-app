import React from 'react';
import { Chip, ChipProps, Typography } from '@mui/joy';

interface StatusChipProps {
  status: string;
  size?: ChipProps['size'];
  variant?: ChipProps['variant'];
}

const StatusChip: React.FC<StatusChipProps> = ({ status, size = 'sm', variant = 'soft' }) => {
  const getChipProps = () => {
    switch (status) {
      case 'NOT_STARTED':
        return { color: 'neutral' as const, label: 'NOT STARTED' };
      case 'IN_PROGRESS':
        return { color: 'warning' as const, label: 'IN PROGRESS' };
      case 'ANNOTATION_ENDED':
        return { color: 'success' as const, label: 'ANNOTATION ENDED' };
      case 'CLOSED':
        return { color: 'purple' as const, label: 'CLOSED' };
      default:
        return { color: 'neutral' as const, label: status };
    }
  };

  const { color, label } = getChipProps();

  return (
    <Chip size={size} color={color} variant={variant}>
      <Typography level="body-xs">{label}</Typography>
    </Chip>
  );
};

export default StatusChip;