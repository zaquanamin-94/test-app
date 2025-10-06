import { usePermissions } from './usePermissions';
import { DATASET_STATUSES } from '@shared/constants';

type DatasetStatusKey = keyof typeof DATASET_STATUSES;

// Mapping between dataset statuses and their required permissions
const STATUS_PERMISSION_MAP: Record<typeof DATASET_STATUSES[DatasetStatusKey], string> = {
  [DATASET_STATUSES.NOT_STARTED]: 'annotation.status.not_started.access',
  [DATASET_STATUSES.IN_PROGRESS]: 'annotation.status.in_progress.access',
  [DATASET_STATUSES.ANNOTATION_COMPLETE]: 'annotation.status.annotation_complete.access',
  [DATASET_STATUSES.READY_FOR_QA]: 'annotation.status.ready_for_qa.access',
  [DATASET_STATUSES.REWORK]: 'annotation.status.rework.access',
  [DATASET_STATUSES.QA_APPROVE]: 'annotation.status.qa_approved.access',
};

export const usePermittedDatasetStatuses = () => {
  const { hasPermission } = usePermissions();

  const permittedStatuses = Object.entries(STATUS_PERMISSION_MAP).filter(
    ([, permission]) => hasPermission(permission)
  ).map(([statusKey]) => statusKey as typeof DATASET_STATUSES[DatasetStatusKey]);

  return permittedStatuses;
}; 