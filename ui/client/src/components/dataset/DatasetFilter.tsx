import React, { useState, useMemo } from 'react';
import {
  IconButton,
  Sheet,
  Typography,
  Box,
  Button,
  Input,
  Chip,
  Link,
} from '@mui/joy';
import { Popper, ClickAwayListener } from '@mui/base';
import { Filter, Check } from 'lucide-react';

interface FilterOption {
  id: string;
  label: string;
  sublabel?: string;
  [key: string]: any;
}

interface DatasetFilterProps<T extends FilterOption> {
  options: T[];
  selected: string[];
  onChange: (selectedIds: string[]) => void;
  placeholder?: string;
  title?: string;
  icon?: React.ReactNode;
  getOptionLabel?: (option: T) => string;
  showClearButton?: boolean;
  showApplyCancel?: boolean;
  width?: number;
}

function DatasetFilter<T extends FilterOption>({
  options,
  selected,
  onChange,
  placeholder = "Search...",
  title = "Filter",
  icon = <Filter size={16} />,
  getOptionLabel,
  showClearButton = true,
  showApplyCancel = true,
  width = 320,
}: DatasetFilterProps<T>) {
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [pendingValue, setPendingValue] = useState<T[]>([]);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const open = Boolean(anchorEl);
  const id = open ? 'dataset-filter-popper' : undefined;

  // Get selected option objects
  const selectedOptions = useMemo(
    () => options.filter(option => selected.includes(option.id)),
    [options, selected]
  );

  const handleClick = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(anchorEl ? null : event.currentTarget);
    setPendingValue(selectedOptions);
    setSearchTerm(''); // Reset search term when opening
  };

  const handleClose = () => {
    if (anchorEl) {
      anchorEl.focus();
    }
    setAnchorEl(null);
    if (showApplyCancel) {
      // Apply the pending changes when closing via click away or other methods
      onChange(pendingValue.map(option => option.id));
    }
  };

  const handleCancel = () => {
    setPendingValue(selectedOptions);
    setAnchorEl(null);
  };

  const handleApply = () => {
    onChange(pendingValue.map(option => option.id));
    setAnchorEl(null);
  };

  const defaultGetOptionLabel = (option: T) => option.label;

  const actualFilterOptions = (opts: T[], searchTerm: string) => {
    const lowerSearch = searchTerm.toLowerCase();
    return opts.filter(option => 
      option.label.toLowerCase().includes(lowerSearch) ||
      (option.sublabel && option.sublabel.toLowerCase().includes(lowerSearch))
    );
  };

  // Get filtered options based on search term
  const filteredOptions = useMemo(
    () => actualFilterOptions(options, searchTerm),
    [options, searchTerm, actualFilterOptions]
  );

  const actualRenderOption = (option: T, isSelected: boolean) => (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, width: '100%' }}>
      <Check
        size={16}
        style={{
          visibility: isSelected ? 'visible' : 'hidden',
        }}
      />
      <Box sx={{ flex: 1 }}>
        <Typography level="body-sm">{option.label}</Typography>
      </Box>
    </Box>
  );

  return (
    <>
      <IconButton
        variant="plain"
        color="neutral"
        size="sm"
        aria-describedby={id}
        onClick={handleClick}
        sx={{ position: 'relative' }}
      >
        {icon}
        {selected.length > 0 && (
          <Chip
            size="sm"
            variant="solid"
            color="primary"
            sx={{
              position: 'absolute',
              top: -4,
              right: -4,
              minHeight: 16,
              fontSize: '0.625rem',
              paddingInline: '4px',
            }}
          >
            {selected.length}
          </Chip>
        )}
      </IconButton>

      <Popper
        id={id}
        open={open}
        anchorEl={anchorEl}
        placement="bottom-start"
        modifiers={[
          {
            name: 'offset',
            options: {
              offset: [0, 4],
            },
          },
        ]}
        style={{ zIndex: 1300 }}
      >
        <ClickAwayListener onClickAway={handleClose}>
          <Sheet
            variant="outlined"
            sx={(theme) => ({
              width,
              boxShadow: 'lg',
              borderRadius: '8px',
              overflow: 'hidden',
              backgroundColor: 'background.surface',
              border: '1px solid',
              borderColor: 'divider',
              '--joy-palette-neutral-plainBg': '#fff',
              '--joy-palette-background-surface': '#fff',
              [theme.getColorSchemeSelector('dark')]: {
                '--joy-palette-neutral-plainBg': '#000',
                '--joy-palette-background-surface': '#000',
              },
            })}
          >
            {title && (
              <Typography
                sx={{
                  fontSize: 'sm',
                  fontWeight: 600,
                  padding: '12px 16px',
                  borderBottom: '1px solid',
                  borderColor: 'divider',
                }}
              >
                {title}
              </Typography>
            )}

            {showClearButton && (
              <Box sx={{ px: 2, pt: 1 }}>
                <Link
                  component="button"
                  underline="none"
                  level="body-sm"
                  onClick={() => setPendingValue([])}
                  sx={{
                    color: 'primary.400',
                    '&:hover': {
                      color: 'primary.plainColor',
                    },
                  }}
                >
                  Clear all filters
                </Link>
              </Box>
            )}

            <Box sx={{ p: 1, m: 1, mt: 0 }}>
              <Input
                autoFocus
                size="sm"
                placeholder={placeholder}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    if (showApplyCancel) {
                      handleCancel();
                    } else {
                      handleClose();
                    }
                  }
                }}
                sx={{
                  '--Input-radius': '4px',
                  minHeight: '32px',
                  mb: 1,
                }}
              />
              
              <Box
                sx={{
                  maxHeight: 300,
                  overflow: 'auto',
                }}
              >
                {filteredOptions.length === 0 ? (
                  <Box sx={{ p: 2, textAlign: 'center' }}>
                    <Typography level="body-sm" sx={{ color: 'neutral.500' }}>
                      No options found
                    </Typography>
                  </Box>
                ) : (
                  filteredOptions.map((option, index) => {
                    const isSelected = pendingValue.some(selected => selected.id === option.id);
                    return (
                      <Box
                        key={option.id}
                        onClick={() => {
                          const newValue = isSelected
                            ? pendingValue.filter(selected => selected.id !== option.id)
                            : [...pendingValue, option];
                          
                          if (showApplyCancel) {
                            setPendingValue(newValue);
                          } else {
                            onChange(newValue.map(opt => opt.id));
                            setPendingValue(newValue);
                          }
                        }}
                        sx={(theme) => ({
                          p: 1,
                          cursor: 'pointer',
                          borderBottom: index < filteredOptions.length - 1 ? '1px solid' : 'none',
                          borderColor: 'divider',
                          '&:hover': {
                            backgroundColor: 'rgba(0, 0, 0, 0.03)',
                            [theme.getColorSchemeSelector('dark')]: {
                              backgroundColor: 'rgba(255, 255, 255, 0.08)',
                            },
                          },
                        })}
                      >
                        {actualRenderOption(option, isSelected)}
                      </Box>
                    );
                  })
                )}
              </Box>
            </Box>

            {showApplyCancel && (
              <Box
                sx={{
                  display: 'flex',
                  gap: 1,
                  p: 2,
                  borderTop: '1px solid',
                  borderColor: 'divider',
                }}
              >
                <Button
                  size="sm"
                  variant="plain"
                  color="neutral"
                  onClick={handleCancel}
                  sx={{ flex: 1 }}
                >
                  Cancel
                </Button>
                <Button
                  size="sm"
                  variant="solid"
                  color="primary"
                  onClick={handleApply}
                  sx={{ flex: 1 }}
                >
                  Apply ({pendingValue.length})
                </Button>
              </Box>
            )}
          </Sheet>
        </ClickAwayListener>
      </Popper>
    </>
  );
}

export default DatasetFilter;