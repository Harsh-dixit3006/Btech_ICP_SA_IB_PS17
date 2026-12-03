import axios from 'axios';

let memoryToken = null;

export function setApiToken(token) {
  memoryToken = token || null;
}

export const api = axios.create({
  baseURL: '/api/v1',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  },
});

api.interceptors.request.use((config) => {
  if (memoryToken) {
    config.headers.Authorization = `Bearer ${memoryToken}`;
  }
  return config;
});

export function extractApiError(err, fallback = 'Request failed') {
  return (
    err?.response?.data?.error?.message ||
    err?.message ||
    fallback
  );
}
