import axios from 'axios';

const TOKEN_KEY = 'splitnest.token';

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

/** Error shape every UI component can rely on. */
export class ApiError extends Error {
  constructor({ status, code, message, details }) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details || [];
  }
}

export const api = axios.create({
  baseURL: `${import.meta.env.VITE_API_URL || ''}/api`,
  timeout: 15000,
});

// Attach the JWT to every request.
api.interceptors.request.use((config) => {
  const token = tokenStore.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Unwrap { success, data } and turn every failure into an ApiError.
api.interceptors.response.use(
  (response) => response.data?.data ?? null,
  (error) => {
    if (!error.response) {
      return Promise.reject(
        new ApiError({ status: 0, code: 'NETWORK_ERROR', message: "Couldn't reach the server. Check your connection." }),
      );
    }
    const { status, data } = error.response;
    if (status === 401 && tokenStore.get()) {
      tokenStore.clear();
      window.dispatchEvent(new Event('splitnest:logout'));
    }
    const body = data?.error || {};
    return Promise.reject(
      new ApiError({ status, code: body.code, message: body.message || 'Something went wrong', details: body.details }),
    );
  },
);
