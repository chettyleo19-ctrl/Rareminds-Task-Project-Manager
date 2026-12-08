import { create } from 'zustand';
import api from '../api/client';

const storedUser = (() => {
  try {
    const raw = localStorage.getItem('ctm_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
})();

export const useAuthStore = create((set, get) => ({
  user: storedUser,
  token: localStorage.getItem('ctm_token') || null,
  loading: false,
  error: null,

  setAuth: (user, token) => {
    localStorage.setItem('ctm_user', JSON.stringify(user));
    localStorage.setItem('ctm_token', token);
    set({ user, token, error: null });
  },

  login: async (email, password) => {
    set({ loading: true, error: null });
    try {
      const { data } = await api.post('/auth/login', { email, password });
      get().setAuth(data.user, data.token);
      set({ loading: false });
      return data;
    } catch (err) {
      const msg = err.response?.data?.message || 'Login failed';
      set({ loading: false, error: msg });
      throw new Error(msg);
    }
  },

  signup: async (payload) => {
    set({ loading: true, error: null });
    try {
      const { data } = await api.post('/auth/signup', payload);
      get().setAuth(data.user, data.token);
      set({ loading: false });
      return data;
    } catch (err) {
      const msg = err.response?.data?.message || 'Signup failed';
      set({ loading: false, error: msg });
      throw new Error(msg);
    }
  },

  refreshMe: async () => {
    const token = localStorage.getItem('ctm_token');
    if (!token) return null;
    try {
      const { data } = await api.get('/auth/me');
      localStorage.setItem('ctm_user', JSON.stringify(data.user));
      set({ user: data.user });
      return data.user;
    } catch {
      localStorage.removeItem('ctm_user');
      localStorage.removeItem('ctm_token');
      set({ user: null, token: null });
      return null;
    }
  },

  logout: async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Ignore logout network error
    }
    localStorage.removeItem('ctm_user');
    localStorage.removeItem('ctm_token');
    set({ user: null, token: null, error: null });
  },

  clearError: () => set({ error: null }),
}));
