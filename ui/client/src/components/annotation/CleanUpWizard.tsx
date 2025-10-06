import React, { useState } from 'react';
import {
  Modal,
  ModalDialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Stack,
  Alert,
  Box,
  Typography,
  Sheet,
  Table,
  CircularProgress,
  Tooltip,
} from '@mui/joy';
import { AlertTriangle, UserX, RefreshCw, RotateCcw, XCircle, CheckCircle, ShieldCheck } from 'lucide-react';
import { DATASET_STATUS_LABELS } from '../../../../shared/constants';
import type { DatasetBatch as Dataset, User } from '../../../../shared/schema';

interface CleanUpWizardProps {
  open: boolean;
  onClose: () => void;
  batchId: string;
  modality: 'text' | 'audio' | 'visual';
  users?: User[];
  modalityColumns: Array<{ label: string; field: string; width: number }>;
  getUserNameById: (userId: string) => string;
  truncateText: (text: string | null | undefined, maxLength: number) => string;
  onBulkCleanup: (batchId: string, statuses?: string[], hasUnassigned?: boolean) => Promise<{ success: boolean; deleted_count: number; message?: string }>;
  getBatchData: (batchId: string, page: number, pageSize: number, filters: any) => Promise<any>;
}

const CleanUpWizard: React.FC<CleanUpWizardProps> = ({
  open,
  onClose,
  batchId,
  modality,
  users,
  modalityColumns,
  getUserNameById,
  truncateText,
  onBulkCleanup,
  getBatchData,
}) => {
  // Clean up wizard state
  const [cleanUpPage, setCleanUpPage] = useState(1);
  const [selectedCleanUpStatuses, setSelectedCleanUpStatuses] = useState<string[]>([]);
  const [isCleaningUp, setIsCleaningUp] = useState(false);
  const [cleanUpError, setCleanUpError] = useState<string | null>(null);
  const [cleanUpDataCount, setCleanUpDataCount] = useState<number>(0);
  const [isLoadingCleanUpData, setIsLoadingCleanUpData] = useState(false);
  const [cleanUpRecords, setCleanUpRecords] = useState<Dataset[]>([]);
  const [cleanUpCurrentPage, setCleanUpCurrentPage] = useState(1);
  const [cleanUpTotalPages, setCleanUpTotalPages] = useState(0);
  const [cleanUpSuccess, setCleanUpSuccess] = useState(false);
  const [deletedCount, setDeletedCount] = useState(0);

  // Function to fetch clean up data with pagination
  const fetchCleanUpData = async (page: number = 1) => {
    setIsLoadingCleanUpData(true);
    try {
      const allRecords: Dataset[] = [];
      const recordIds = new Set<string>(); // Track IDs to avoid duplicates
      let totalCount = 0;
      
      const hasUnassigned = selectedCleanUpStatuses.includes('unassigned');
      const regularStatuses = selectedCleanUpStatuses.filter(s => s !== 'unassigned');
      
      // Calculate page size per API call when we have both types
      const pageSize = hasUnassigned && regularStatuses.length > 0 ? 25 : 50;
      
      // Fetch regular status records
      if (regularStatuses.length > 0) {
        const statusFilters = { status: regularStatuses };
        const statusResult = await getBatchData(batchId, page, pageSize, statusFilters);
        if (statusResult.data) {
          statusResult.data.forEach((record: Dataset) => {
            if (!recordIds.has(record.id)) {
              recordIds.add(record.id);
              allRecords.push(record);
            }
          });
        }
        totalCount += statusResult.total_rows;
      }
      
      // Fetch unassigned records
      if (hasUnassigned) {
        const unassignedFilters = { assignee: ['None'] };
        const unassignedResult = await getBatchData(batchId, page, pageSize, unassignedFilters);
        if (unassignedResult.data) {
          unassignedResult.data.forEach((record: Dataset) => {
            if (!recordIds.has(record.id)) {
              recordIds.add(record.id);
              allRecords.push(record);
            }
          });
        }
        totalCount += unassignedResult.total_rows;
      }
      
      // Sort records by ID for consistent ordering
      allRecords.sort((a, b) => a.id.localeCompare(b.id));
      
      setCleanUpRecords(allRecords);
      setCleanUpDataCount(totalCount);
      setCleanUpTotalPages(Math.ceil(totalCount / (hasUnassigned && regularStatuses.length > 0 ? 50 : 50)));
      setCleanUpCurrentPage(page);
    } catch (error) {
      console.error('Error fetching clean up data:', error);
      setCleanUpError('Failed to fetch data. Please try again.');
    } finally {
      setIsLoadingCleanUpData(false);
    }
  };

  const handleClose = () => {
    onClose();
    setCleanUpPage(1);
    setSelectedCleanUpStatuses([]);
    setCleanUpDataCount(0);
    setCleanUpError(null);
    setCleanUpRecords([]);
    setCleanUpCurrentPage(1);
    setCleanUpTotalPages(0);
    setCleanUpSuccess(false);
    setDeletedCount(0);
  };

  const handleBack = () => {
    setCleanUpPage(1);
    setCleanUpDataCount(0);
    setCleanUpRecords([]);
    setCleanUpCurrentPage(1);
    setCleanUpTotalPages(0);
    setCleanUpSuccess(false);
    setDeletedCount(0);
  };

  const handleNext = async () => {
    await fetchCleanUpData(1);
    if (!cleanUpError) {
      setCleanUpPage(2);
    }
  };

  return (
    <Modal open={open} onClose={handleClose}>
      <ModalDialog
        sx={{
          minWidth: '70vw',
          minHeight: '80vh',
          gap: 4,
        }}
      >
        <DialogTitle>Clean Up Wizard</DialogTitle>
        <DialogContent
          sx={{
            overflow: 'hidden',
            position: 'relative',
            height: '60vh',
          }}
        >
          <Box
            sx={{
              position: 'absolute',
              width: '100%',
              height: '100%',
              transition: 'all 0.4s cubic-bezier(0.4, 0, 0.2, 1)',
              transform: `translateX(${(1 - cleanUpPage) * 100}%)`,
              opacity: cleanUpPage === 1 ? 1 : 0,
            }}
          >
            <Stack spacing={8}
            sx={{
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
            }}
            >
              <Alert 
                color="danger" 
                variant="soft"
                startDecorator={<AlertTriangle />}
              >
                You are about to delete all records associated with the selected category. Once confirmed, this action cannot be undone, and the records will no longer be available. Please verify that this is the intended category before proceeding.
              </Alert>
              
              <Box sx={{ 
                display: 'grid', 
                gridTemplateColumns: 'repeat(2, 1fr)', 
                gap: 3,
                mt: 3,
                width: '60%',
                
              }}>
                {/* Status Cards */}
                {[
                  { key: 'unassigned', label: 'Unassigned', icon: UserX, color: 'primary' as const, desc: 'Records with no assignee' },
                  { key: 'in_progress', label: 'In Progress', icon: RefreshCw, color: 'warning' as const, desc: 'Being worked on' },
                  { key: 'rework', label: 'Rework', icon: RotateCcw, color: 'danger' as const, desc: 'Needs revision' },
                  { key: 'not_started', label: 'Not Started', icon: XCircle, color: 'neutral' as const, desc: 'Not yet begun' },
                ].map(({ key, label, icon: Icon, color, desc }) => (
                  <Sheet
                    key={key}
                    variant="outlined"
                    sx={{
                      p: 3,
                      borderRadius: 'lg',
                      cursor: 'pointer',
                      position: 'relative',
                      overflow: 'hidden',
                      transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                      border: selectedCleanUpStatuses.includes(key) ? '2px solid' : '1px solid',
                      borderColor: selectedCleanUpStatuses.includes(key) ? `${color}.500` : 'neutral.200',
                      bgcolor: selectedCleanUpStatuses.includes(key) ? `${color}.50` : 'background.surface',
                      '&:hover': {
                        transform: 'translateY(-4px)',
                        boxShadow: 'lg',
                        borderColor: `${color}.300`,
                      },
                    }}
                    onClick={() => {
                      if (selectedCleanUpStatuses.includes(key)) {
                        setSelectedCleanUpStatuses(selectedCleanUpStatuses.filter((s) => s !== key));
                      } else {
                        setSelectedCleanUpStatuses([...selectedCleanUpStatuses, key]);
                      }
                    }}
                  >
                    {selectedCleanUpStatuses.includes(key) && (
                      <Box
                        sx={{
                          position: 'absolute',
                          top: 0,
                          right: 0,
                          width: 24,
                          height: 24,
                          bgcolor: `${color}.500`,
                          borderBottomLeftRadius: '12px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <CheckCircle size={14} color="white" />
                      </Box>
                    )}
                    <Stack spacing={2} alignItems="center">
                      <Box
                        sx={{
                          width: 48,
                          height: 48,
                          borderRadius: '50%',
                          bgcolor: selectedCleanUpStatuses.includes(key) ? `${color}.200` : 'neutral.100',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          transition: 'all 0.3s',
                        }}
                      >
                        <Icon size={24} color={selectedCleanUpStatuses.includes(key) ? 
                          (color === 'primary' ? '#0B6BCB' : 
                           color === 'warning' ? '#F09000' : 
                           color === 'danger' ? '#C41E3A' : '#32383E') : '#636B74'} />
                      </Box>
                      <Stack spacing={0.5} alignItems="center">
                        <Typography level="title-md" fontWeight="lg">{label}</Typography>
                        <Typography level="body-sm" sx={{ color: 'neutral.600' }}>
                          {desc}
                        </Typography>
                      </Stack>
                    </Stack>
                  </Sheet>
                ))}
              </Box>
              
              {cleanUpError && (
                <Alert color="danger" variant="soft">
                  {cleanUpError}
                </Alert>
              )}
            </Stack>
          </Box>
          
          <Box
            sx={{
              position: 'absolute',
              width: '100%',
              height: '100%',
              transition: 'all 0.4s cubic-bezier(0.4, 0, 0.2, 1)',
              transform: `translateX(${(2 - cleanUpPage) * 100}%)`,
              opacity: cleanUpPage === 2 ? 1 : 0,
            }}
          >
            <Stack spacing={2} sx={{ height: '100%' }}>
              {!isLoadingCleanUpData && cleanUpRecords.length > 0 && (
                <Stack direction="row" justifyContent="space-between" alignItems="center">
                  <Typography level="h5" fontWeight="lg" color="primary">
                    Review Records ({cleanUpDataCount.toLocaleString()} total)
                  </Typography>
                  <Alert 
                    color="danger" 
                    variant="soft"
                    sx={{ py: 0.5, px: 2 }}
                  >
                    <Typography level="body-sm">
                      These records will be permanently deleted
                    </Typography>
                  </Alert>
                </Stack>
              )}
              
              {!isLoadingCleanUpData && cleanUpRecords.length === 0 && (
                <Typography level="h5" fontWeight="lg" color="success" sx={{ textAlign: 'center' }}>
                  All Clear!
                </Typography>
              )}

              {/* Table */}
              <Sheet
                variant="outlined"
                sx={{
                  flex: 1,
                  overflow: 'auto',
                  borderRadius: 'md',
                  '--Table-headerBackground': 'var(--joy-palette-background-level1)',
                }}
              >
                {isLoadingCleanUpData ? (
                  <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }}>
                    <CircularProgress />
                  </Box>
                ) : cleanUpRecords.length === 0 ? (
                  <Stack 
                    spacing={3} 
                    sx={{ 
                      height: '100%', 
                      justifyContent: 'center', 
                      alignItems: 'center',
                      textAlign: 'center',
                      py: 8
                    }}
                  >
                    <Box
                      sx={{
                        width: 80,
                        height: 80,
                        borderRadius: '50%',
                        bgcolor: 'success.100',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <ShieldCheck size={48} color="#16A34A" />
                    </Box>
                    <Stack spacing={1} alignItems="center">
                      <Typography level="title-lg" color="success">
                        No Records Found
                      </Typography>
                      <Typography level="body-md" sx={{ color: 'neutral.600', maxWidth: '300px' }}>
                        No records match the selected criteria. Your data is already clean!
                      </Typography>
                    </Stack>
                  </Stack>
                ) : (
                  <Table
                    borderAxis="both"
                    stickyHeader
                    hoverRow
                    sx={{
                      '& tr > *:first-child': { pl: 2 },
                      '& tr > *:last-child': { pr: 2 },
                      '& th': {
                        backgroundColor: 'var(--Table-headerBackground)',
                        py: 1,
                      },
                    }}
                  >
                    <thead>
                      <tr>
                        {modalityColumns.map((col) => (
                          <th key={col.field} style={{ width: col.width }}>
                            {col.label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {cleanUpRecords.map((record) => (
                        <tr key={record.id}>
                          {modalityColumns.map((col) => {
                            const fullText = record[col.field] || '';
                            const displayText = truncateText(fullText, 50);
                            return (
                              <td key={col.field}>
                                <Tooltip 
                                  title={
                                    <Box sx={{ maxWidth: '400px', wordWrap: 'break-word' }}>
                                      {fullText}
                                    </Box>
                                  } 
                                  variant="soft" 
                                  placement="top"
                                >
                                  <Typography 
                                    level="body-sm" 
                                    sx={{ 
                                      fontFamily: col.field === 'id' ? 'monospace' : 'inherit',
                                      cursor: 'help',
                                      overflow: 'hidden',
                                      textOverflow: 'ellipsis',
                                      whiteSpace: 'nowrap',
                                      maxWidth: '200px'
                                    }}
                                  >
                                    {col.field === 'status' ? 
                                      ((DATASET_STATUS_LABELS as Record<string, string>)[fullText] || fullText) :
                                      col.field === 'assignee' ? 
                                        (fullText ? getUserNameById(fullText) : 'Unassigned') :
                                      col.field === 'reviewer' ?
                                        (fullText ? getUserNameById(fullText) : '-') :
                                      displayText
                                    }
                                  </Typography>
                                </Tooltip>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                )}
              </Sheet>

              {/* Pagination */}
              {cleanUpTotalPages > 1 && (
                <Stack direction="row" spacing={2} justifyContent="center" alignItems="center">
                  <Button
                    size="sm"
                    variant="outlined"
                    disabled={cleanUpCurrentPage === 1 || isLoadingCleanUpData}
                    onClick={() => fetchCleanUpData(cleanUpCurrentPage - 1)}
                  >
                    Previous
                  </Button>
                  <Typography level="body-sm">
                    Page {cleanUpCurrentPage} of {cleanUpTotalPages}
                  </Typography>
                  <Button
                    size="sm"
                    variant="outlined"
                    disabled={cleanUpCurrentPage === cleanUpTotalPages || isLoadingCleanUpData}
                    onClick={() => fetchCleanUpData(cleanUpCurrentPage + 1)}
                  >
                    Next
                  </Button>
                </Stack>
              )}
            </Stack>
          </Box>
          
          {/* Success Page */}
          <Box
            sx={{
              position: 'absolute',
              width: '100%',
              height: '100%',
              transition: 'all 0.4s cubic-bezier(0.4, 0, 0.2, 1)',
              transform: `translateX(${(3 - cleanUpPage) * 100}%)`,
              opacity: cleanUpPage === 3 ? 1 : 0,
            }}
          >
            <Stack 
              spacing={4} 
              sx={{ 
                height: '100%', 
                justifyContent: 'center', 
                alignItems: 'center',
                textAlign: 'center'
              }}
            >
              {/* Big Success Circle */}
              <Box
                sx={{
                  width: 120,
                  height: 120,
                  borderRadius: '50%',
                  bgcolor: 'success.500',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  animation: 'scaleIn 0.5s ease-out',
                  '@keyframes scaleIn': {
                    '0%': { transform: 'scale(0)', opacity: 0 },
                    '100%': { transform: 'scale(1)', opacity: 1 },
                  },
                }}
              >
                <CheckCircle size={60} color="white" />
              </Box>
              
              {/* Success Message */}
              <Stack spacing={2} alignItems="center">
                <Typography level="h3" fontWeight="lg" color="success">
                  Cleanup Complete!
                </Typography>
                <Typography level="title-lg" sx={{ color: 'neutral.700' }}>
                  {deletedCount.toLocaleString()} records were successfully deleted
                </Typography>
                <Typography level="body-md" sx={{ color: 'neutral.600', maxWidth: '400px' }}>
                  The selected records have been permanently removed from the database. 
                  The cleanup operation completed successfully.
                </Typography>
              </Stack>
            </Stack>
          </Box>
        </DialogContent>
        <DialogActions>
          {cleanUpPage === 1 ? (
            <>
              <Button
                variant="plain"
                onClick={handleClose}
              >
                Cancel
              </Button>
              <Button
                variant="solid"
                color="primary"
                disabled={selectedCleanUpStatuses.length === 0 || isLoadingCleanUpData}
                loading={isLoadingCleanUpData}
                onClick={handleNext}
              >
                Next
              </Button>
            </>
          ) : cleanUpPage === 2 ? (
            cleanUpRecords.length === 0 && !isLoadingCleanUpData ? (
              // No data - only show close button
              <Button
                variant="solid"
                color="primary"
                onClick={handleClose}
                sx={{ minWidth: '120px' }}
              >
                Close
              </Button>
            ) : (
              // Has data - show back and clean up buttons
              <>
                <Button
                  variant="plain"
                  onClick={handleBack}
                  disabled={isCleaningUp}
                >
                  Back
                </Button>
                <Button
                  variant="solid"
                  color="danger"
                  loading={isCleaningUp}
                  onClick={async () => {
                    setIsCleaningUp(true);
                    setCleanUpError(null);
                    try {
                      // Prepare the filter criteria
                      const hasUnassigned = selectedCleanUpStatuses.includes('unassigned');
                      const regularStatuses = selectedCleanUpStatuses.filter(s => s !== 'unassigned');
                      
                      // Call the bulk cleanup function
                      const result = await onBulkCleanup(
                        batchId,
                        regularStatuses.length > 0 ? regularStatuses : undefined,
                        hasUnassigned ? true : undefined
                      );
                      
                      if (result.success) {
                        setCleanUpSuccess(true);
                        setDeletedCount(result.deleted_count);
                        setCleanUpPage(3); // Move to success page
                        // You might want to refresh the parent component data here
                      } else {
                        setCleanUpError(result.message || 'Failed to clean up records');
                      }
                    } catch (error: any) {
                      console.error('Cleanup error:', error);
                      setCleanUpError(error?.message || 'Failed to clean up records');
                    } finally {
                      setIsCleaningUp(false);
                    }
                  }}
                >
                  Clean Up
                </Button>
              </>
            )
          ) : (
            // Success page (page 3) - only show Close button
            <>
              <Button
                variant="solid"
                color="primary"
                onClick={handleClose}
                sx={{ minWidth: '120px' }}
              >
                Close
              </Button>
            </>
          )}
        </DialogActions>
      </ModalDialog>
    </Modal>
  );
};

export default CleanUpWizard;