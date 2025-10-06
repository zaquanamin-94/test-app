export const DATASET_STATUSES = {
  IN_PROGRESS: 'in_progress',
  ANNOTATION_COMPLETE: 'annotation_complete',
  READY_FOR_QA: 'ready_for_qa',
  QA_APPROVE: 'qa_approve',
  REWORK: 'rework',
  NOT_STARTED: 'not_started'
} as const;

/** These are statuses that will not allow the annotators to updated their question data */
export const DISABLED_ANNOTATION_STATUS = [
  DATASET_STATUSES.READY_FOR_QA,
  DATASET_STATUSES.QA_APPROVE
];

export const DATASET_STATUS_LABELS = {
  [DATASET_STATUSES.IN_PROGRESS]: 'In Progress',
  [DATASET_STATUSES.ANNOTATION_COMPLETE]: 'Annotation Complete',
  [DATASET_STATUSES.READY_FOR_QA]: 'Ready for QA',
  [DATASET_STATUSES.QA_APPROVE]: 'QA Approve',
  [DATASET_STATUSES.REWORK]: 'Rework',
  [DATASET_STATUSES.NOT_STARTED]: 'Not Started'
} as const;

export const DATASET_STATUS_LIST = Object.values(DATASET_STATUSES);

export const DATASET_STATUS_OPTIONS = DATASET_STATUS_LIST.map(status => ({
  value: status,
  label: DATASET_STATUS_LABELS[status]
}));

export type DatasetStatus = typeof DATASET_STATUSES[keyof typeof DATASET_STATUSES];

// Filterable fields for dataset viewer
export const FILTERABLE_FIELDS = ['year_level', 'subject', 'domain', 'task', 'not_usable'] as const; 