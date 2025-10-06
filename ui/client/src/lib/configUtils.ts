import { API_CONFIG } from "@/config";

// API Endpoints - Using config values
export const CONFIGS = {
  TOKEN: `${API_CONFIG.baseUrl}${API_CONFIG.endpoints.auth}`,
  BASE_URL: API_CONFIG.baseUrl,
  AI: `${API_CONFIG.baseUrl}${API_CONFIG.endpoints.ai}`,
  HEADERS: API_CONFIG.headers,
  WITH_CREDENTIALS: API_CONFIG.withCredentials,
};