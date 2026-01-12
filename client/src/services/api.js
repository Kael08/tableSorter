import axios from 'axios';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

export const getItems = async (page = 1, limit = 20, search = '', excludeSelected = false) => {
  const response = await api.get('/items', {
    params: { page, limit, search, excludeSelected },
  });
  return response.data;
};

export const getSelectedItems = async (page = 1, limit = 20, search = '') => {
  const response = await api.get('/selected', {
    params: { page, limit, search },
  });
  return response.data;
};

export const addItem = async (id) => {
  const response = await api.post('/items', { id });
  return response.data;
};

export const selectItem = async (itemId) => {
  const response = await api.post('/select', { itemId });
  return response.data;
};

export const deselectItem = async (itemId) => {
  const response = await api.post('/deselect', { itemId });
  return response.data;
};

export const reorderItems = async (order) => {
  const response = await api.post('/reorder', { order });
  return response.data;
};

export const getState = async () => {
  const response = await api.get('/state');
  return response.data;
};


