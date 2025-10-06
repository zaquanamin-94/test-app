// API configuration for direct connection to external API
export const API_CONFIG = {
  // Base URL for the external API backend
  baseUrl: import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api/v1',

  wsBaseUrl: import.meta.env.VITE_WS_BASE_URL || 'ws://localhost:8080/ws',

  // Authentication format: can be 'json' or 'form' (form-urlencoded)
  // Different backends may expect different formats
  authFormat: import.meta.env.VITE_AUTH_FORMAT || 'json',

  // Additional configuration
  // Whether to include credentials in cross-origin requests (for cookies/auth)
  withCredentials: import.meta.env.VITE_WITH_CREDENTIALS === 'true' || false,

  // Custom headers for all requests (if needed)
  // Headers specified in individual requests will override these
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  }
};