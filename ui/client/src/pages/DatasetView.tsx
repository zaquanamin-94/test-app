import React, { useState } from 'react';
import { useRoute } from 'wouter';
import { 
  Sheet, 
  Alert,
  CircularProgress,
  Box,
  Button,
  Typography
} from '@mui/joy';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import DatasetItemsViewer from '../components/dataset/DatasetItemsViewer';
import DatasetViewerFocus from '../components/annotation/DatasetViewerFocus';
import * as DATASET_API from '../api/dataset';
import { usePermittedDatasetStatuses } from '../hooks/usePermittedDatasetStatuses';
import { usePermissions } from '../hooks/usePermissions';
import { getUsersForAssignee } from '../api/user';
import type { User } from '../../../shared/schema';

interface DatasetViewProps {
  onClose?: () => void;
}

const DatasetView: React.FC<DatasetViewProps> = ({ onClose }) => {
  const [, params] = useRoute('/dataset-view/:id');
  const datasetId = params?.id;
  const [filters, setFilters] = useState({});
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const statusOptions = usePermittedDatasetStatuses();
  const { hasPermission } = usePermissions();
  const queryClient = useQueryClient();
  
  // Modal state for DatasetViewerFocus
  const [modalIndex, setModalIndex] = useState<number>(0);
  const [modalPage, setModalPage] = useState<number>(1);
  const [modalOpen, setModalOpen] = useState<boolean>(true);
  const [focusModalOpen, setFocusModalOpen] = useState<boolean>(false);
  const [loadingNextPage, setLoadingNextPage] = useState(false);
  const [modalNavDirection, setModalNavDirection] = useState<'next' | 'prev' | null>(null);
  
  // Get current user
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  // Fetch dataset details from the new API
  const { data: datasetDetails, isLoading: detailsLoading, error: detailsError } = useQuery({
    queryKey: ['dataset-details', datasetId],
    queryFn: () => DATASET_API.getDatasetDetails(datasetId!),
    enabled: !!datasetId,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
    staleTime: 0,
  });

  // Fetch users for assignee selection
  const { data: users, isLoading: isLoadingUsers } = useQuery({
    queryKey: ['users', 'assignee'],
    queryFn: getUsersForAssignee,
    enabled: !!datasetId,
  });

  // Fetch dataset items
  const { data: datasetItems, isLoading: itemsLoading, error: itemsError, refetch: refetchItems } = useQuery({
    queryKey: ['dataset-items', datasetId, currentPage, pageSize, filters],
    queryFn: async () => {
      if (!datasetId) throw new Error('No dataset ID provided');
      const response = await DATASET_API.getBatchData(
        datasetId,
        currentPage,
        pageSize,
        filters
      );
      return response;
    },
    enabled: !!datasetId,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
    staleTime: 0,
  });

  const handleSave = async (record: any) => {
    try {
      await DATASET_API.updateDataset(record.id, record);
      refetchItems();
    } catch (error) {
      console.error('Failed to save dataset:', error);
    }
  };

  const handleUpdate = (record: any, field: string, value: any) => {
    // Handle field updates
    console.log('Update:', record, field, value);

    // Update the cached datasetItems to reflect the changes immediately
    if (datasetItems && record) {
      queryClient.setQueryData(
        ['dataset-items', datasetId, currentPage, pageSize, filters],
        (oldData: any) => {
          if (!oldData) return oldData;

          const updatedData = oldData.data.map((item: any) => {
            if (item.id === record.id) {
              return { ...item, [field]: value };
            }
            return item;
          });

          return { ...oldData, data: updatedData };
        }
      );
    }
  };

  const handleBack = () => {
    // When closing the modal, navigate back
    if (onClose) {
      onClose();
    } else {
      window.history.back();
    }
  };
  
  // Handler for when a record is clicked - opens the DatasetViewerFocus modal
  const handleRecordClick = (record: any) => {
    if (!datasetItems) return;
    const idx = datasetItems.data.findIndex((a: any) => a.id === record.id);
    setModalPage(datasetItems.page);
    setModalIndex(idx);
    setFocusModalOpen(true);
  };

  // Close modal
  const handleQuestionModalClose = () => {
    setFocusModalOpen(false);
    // Invalidate queries after annotation changes
    queryClient.invalidateQueries({
      queryKey: ['dataset-details', datasetId]
    });
    queryClient.invalidateQueries({
      queryKey: ['dataset-items', datasetId]
    });
  };

  // Modal navigation logic
  const handleModalNext = () => {
    if (!datasetItems) return;
    if (modalIndex < datasetItems.data.length - 1) {
      setModalIndex(modalIndex + 1);
    } else if (datasetItems.page < datasetItems.total_pages) {
      setModalPage(datasetItems.page + 1);
      setLoadingNextPage(true);
      setModalNavDirection('next');
      setCurrentPage(datasetItems.page + 1);
    }
  };

  const handleModalPrevious = () => {
    if (!datasetItems) return;
    if (modalIndex > 0) {
      setModalIndex(modalIndex - 1);
    } else if (datasetItems.page > 1) {
      setModalPage(datasetItems.page - 1);
      setLoadingNextPage(true);
      setModalNavDirection('prev');
      setCurrentPage(datasetItems.page - 1);
    }
  };

  // When new data arrives after page change, set modalIndex based on navigation direction
  React.useEffect(() => {
    if (
      loadingNextPage &&
      datasetItems &&
      datasetItems.data.length > 0 &&
      datasetItems.page === modalPage
    ) {
      if (modalNavDirection === 'next') {
        setModalIndex(0);
      } else if (modalNavDirection === 'prev') {
        setModalIndex(datasetItems.data.length - 1);
      } else {
        setModalIndex(0);
      }
      setLoadingNextPage(false);
      setModalNavDirection(null);
    }
  }, [datasetItems, loadingNextPage, modalNavDirection, modalPage]);

  // Bulk operation mutations
  const bulkUpdateMutation = useMutation({
    mutationFn: ({ batchId, questionIds, updates }: { batchId: string; questionIds: string[]; updates: any }) =>
      DATASET_API.bulkUpdate(batchId, questionIds, updates),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dataset-items', datasetId] });
      queryClient.invalidateQueries({ queryKey: ['dataset-details', datasetId] });
    },
  });

  const bulkDeleteMutation = useMutation({
    mutationFn: ({ batchId, questionIds }: { batchId: string; questionIds: string[] }) =>
      DATASET_API.bulkDeleteQuestions(batchId, questionIds),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dataset-items', datasetId] });
      queryClient.invalidateQueries({ queryKey: ['dataset-details', datasetId] });
    },
  });

  const bulkCleanupMutation = useMutation({
    mutationFn: ({ batchId, statuses, hasUnassigned }: { batchId: string; statuses?: string[]; hasUnassigned?: boolean }) =>
      DATASET_API.bulkCleanupRecords(batchId, statuses, hasUnassigned),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dataset-items', datasetId] });
      queryClient.invalidateQueries({ queryKey: ['dataset-details', datasetId] });
    },
  });

  // Bulk operation handlers
  const handleBulkUpdate = async (batchId: string, questionIds: string[], updates: any) => {
    await bulkUpdateMutation.mutateAsync({ batchId, questionIds, updates });
  };

  const handleBulkDelete = async (batchId: string, questionIds: string[]) => {
    return await bulkDeleteMutation.mutateAsync({ batchId, questionIds });
  };

  const handleBulkCleanup = async (batchId: string, statuses?: string[], hasUnassigned?: boolean) => {
    return await bulkCleanupMutation.mutateAsync({ batchId, statuses, hasUnassigned });
  };

  // Function to fetch batch data using React Query
  const getDataByStatusForCleanup = async (batchId: string, page: number, pageSize: number, filters: any) => {
    return await queryClient.fetchQuery({
      queryKey: ['batch-data-cleanup', batchId, page, pageSize, filters, currentUser?.id],
      queryFn: () => DATASET_API.getBatchData(batchId, page, pageSize, filters, currentUser),
      staleTime: 30000, // Cache for 30 seconds
    });
  };

  if (!datasetId) {
    return (
      <Sheet sx={{ p: 3 }}>
        <Alert color="danger">No dataset ID provided</Alert>
      </Sheet>
    );
  }

  const loading = detailsLoading || itemsLoading;
  const error = detailsError || itemsError;

  return (
    <Sheet sx={{ height: '100vh', display: 'flex', flexDirection: 'column' }}>
      {error && (
        <Alert color="danger" sx={{ m: 2 }}>
          Failed to load dataset: {(error as Error).message}
        </Alert>
      )}

      {/* DatasetItemsViewer modal */}
      <DatasetItemsViewer
        open={modalOpen}
        onClose={handleBack}
        details={datasetDetails}
        stats={datasetDetails?.stats}
        template={datasetDetails?.template}
        data={datasetItems || null}
        loading={itemsLoading}
        statusOptions={statusOptions}
        onUpdate={handleUpdate}
        onPageChange={setCurrentPage}
        onPageSizeChange={setPageSize}
        onFilterChange={setFilters}
        filters={filters}
        refreshListAndStats={refetchItems}
        users={users}
        hasPermission={hasPermission}
        onRecordClick={handleRecordClick}
        permittedStatuses={statusOptions}
        onBulkUpdate={handleBulkUpdate}
        onBulkDelete={handleBulkDelete}
        onBulkCleanup={handleBulkCleanup}
        getDataByStatusForCleanup={getDataByStatusForCleanup}
      />
      
      {/* DatasetViewerFocus modal */}
      {datasetItems && (
        <DatasetViewerFocus
          open={focusModalOpen}
          onClose={handleQuestionModalClose}
          onUpdate={handleUpdate}
          onNext={handleModalNext}
          onPrevious={handleModalPrevious}
          selectedQuestion={datasetItems.data[modalIndex] || null}
          template={datasetDetails?.template}
          isLastQuestion={datasetItems.page === datasetItems.total_pages && modalIndex === datasetItems.data.length - 1}
          isFirstQuestion={modalIndex === 0 && datasetItems.page === 1}
          totalQuestions={datasetItems.total_rows || 0}
          currentQuestionIndex={((datasetItems.page || 1) - 1) * (datasetItems.page_size || 1) + modalIndex + 1}
          users={users}
          isLoadingUsers={isLoadingUsers}
          statusOptions={statusOptions}
          isLoading={itemsLoading}
          batchId={datasetDetails?.id || ''}
          batchStatus={datasetDetails?.status}
          isPageLoading={loadingNextPage || itemsLoading}
          modalNavDirection={modalNavDirection}
          modality={(datasetDetails?.modality || 'text') as 'text' | 'audio' | 'visual'}
        />
      )}
    </Sheet>
  );
};

export default DatasetView;