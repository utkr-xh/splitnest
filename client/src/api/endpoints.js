import { api } from './client';

export const authApi = {
  register: (body) => api.post('/auth/register', body),
  login: (body) => api.post('/auth/login', body),
  me: () => api.get('/auth/me'),
};

export const groupApi = {
  list: () => api.get('/groups'),
  create: (body) => api.post('/groups', body),
  join: (joinCode) => api.post('/groups/join', { joinCode }),
  get: (id) => api.get(`/groups/${id}`),
  update: (id, body) => api.patch(`/groups/${id}`, body),
  leave: (id) => api.delete(`/groups/${id}/leave`),
  balances: (id) => api.get(`/groups/${id}/balances`),
  activity: (id) => api.get(`/groups/${id}/activity`),
  expenses: (id, params) => api.get(`/groups/${id}/expenses`, { params }),
  suggestSettlements: (id) => api.get(`/groups/${id}/settlements/suggest`),
  createSettlement: (id, body) => api.post(`/groups/${id}/settlements`, body),
};

export const expenseApi = {
  create: (groupId, body) => api.post(`/groups/${groupId}/expenses`, body),
  update: (id, body) => api.patch(`/expenses/${id}`, body),
  remove: (id) => api.delete(`/expenses/${id}`),
};
