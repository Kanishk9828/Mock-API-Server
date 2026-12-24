import axios from 'axios';

const api = axios.create({
  baseURL: '/mockserver',
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

export default api;

// FastAPI sends a string for its own errors and a list for validation errors
export const errorText = (err, fallback) => {
  const detail = err?.response?.data?.detail;
  if (typeof detail === 'string') return detail;
  return detail?.[0]?.msg?.replace(/^Value error, /, '') || detail?.error || fallback;
};

export const mockUrl = (project, endpoint) =>
  `${window.location.origin}/mockserver/mock/${encodeURIComponent(project)}/${encodeURIComponent(endpoint)}`;
