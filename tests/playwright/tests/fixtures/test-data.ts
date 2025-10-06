export const testUsers = {
  admin: {
    email: 'admin@example.com',
    password: 'adminpass123',
    role: 'admin'
  },
  annotator: {
    email: 'annotator@example.com',
    password: 'annotatorpass123',
    role: 'annotator'
  },
  viewer: {
    email: 'viewer@example.com',
    password: 'viewerpass123',
    role: 'viewer'
  }
};

export const testDatasets = [
  {
    name: 'Sample Training Dataset 1',
    description: 'First sample dataset for testing',
    pipeline: 'pipeline-1',
    status: 'active'
  },
  {
    name: 'Sample Training Dataset 2',
    description: 'Second sample dataset for testing',
    pipeline: 'pipeline-2',
    status: 'completed'
  },
  {
    name: 'Test Dataset Archive',
    description: 'Archived dataset for testing',
    pipeline: 'pipeline-3',
    status: 'archived'
  }
];

export const apiEndpoints = {
  login: '/api/v1/auth/login',
  logout: '/api/v1/auth/logout',
  datasets: '/api/v1/datasets',
  datasetById: (id: string) => `/api/v1/datasets/${id}`,
  bulkUpdate: '/api/v1/datasets/bulk-update',
  export: (id: string) => `/api/v1/datasets/${id}/export`
};