import React from 'react';
import { Card, Stack, Typography } from '@mui/joy';

interface DatasetStatCardProps {
  title: string;
  subtitle?: string;
  value: number;
  icon: React.ReactNode;
  color: 'primary' | 'warning' | 'success' | 'danger' | 'neutral';
  statusKey?: string;
  variant: 'compact' | 'grid';
  isSelected?: boolean;
  onClick?: (statusKey: string) => void;
  cardSize?: 'sm' | 'md' | 'lg';
  valueLevel?: 'title-sm' | 'title-md' | 'title-lg' | 'h1' | 'h2' | 'h3' | 'h4';
}

const DatasetStatCard: React.FC<DatasetStatCardProps> = ({
  title,
  subtitle,
  value = 0,
  icon,
  color,
  statusKey,
  variant,
  isSelected = false,
  onClick,
  cardSize = 'md',
  valueLevel = 'title-md'
}) => {
  const handleClick = () => {
    if (onClick && statusKey) {
      onClick(statusKey);
    }
  };

  if (variant === 'compact') {
    return (
      <Card
        variant={isSelected ? 'soft' : 'outlined'}
        size="sm"
        color="primary"
        onClick={handleClick}
        sx={{
          minWidth: 150,
          px: 1.5,
          py: 1,
          mr: 1,
          mb: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-start',
          boxShadow: isSelected ? 'md' : 'none',
          cursor: onClick && statusKey ? 'pointer' : 'default',
          transform: isSelected ? 'translateY(-2px)' : 'none',
          transition: 'all 0.2s ease',
          '&:hover': onClick && statusKey ? {
            boxShadow: 'sm',
            transform: 'translateY(-1px)',
          } : {},
        }}
      >
        <Stack direction="row" spacing={0.5} alignItems="center" mb={0.5}>
          {icon}
          <Typography level="body-xs" color="neutral" sx={{ fontWeight: 500 }}>{title}</Typography>
        </Stack>
        <Typography level="title-lg" color={color} sx={{ fontWeight: 700, fontSize: '1.1rem' }}>{value}</Typography>
      </Card>
    );
  }

  // Grid variant (original StatCard)
  return (
    <Card 
      variant={isSelected ? 'soft' : 'outlined'}
      size={cardSize}
      onClick={handleClick}
      sx={{
        cursor: onClick && statusKey ? 'pointer' : 'default',
        boxShadow: isSelected ? 'md' : 'sm',
        transform: isSelected ? 'translateY(-2px)' : 'none',
        transition: 'all 0.2s ease',
        '&:hover': onClick && statusKey ? {
          boxShadow: 'md',
          transform: 'translateY(-1px)',
        } : {},
      }}
    >
      <Stack direction="row" spacing={1} alignItems="center">
        {icon}
        <Typography level="body-sm">{title}</Typography>
      </Stack>
      <Typography level={valueLevel} color={color}>{value}</Typography>
      {value > 0 && subtitle && (
        <Typography level="body-xs" sx={{ fontStyle: 'italic' }}>*{subtitle}</Typography>
      )}
    </Card>
  );
};

export default DatasetStatCard;