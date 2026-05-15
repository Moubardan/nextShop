import type { AuthProvider } from 'react-admin';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

export const authProvider: AuthProvider = {
  login: async ({ username, password }: { username: string; password: string }) => {
    const res = await fetch(`${API_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: username, password }),
    });

    if (!res.ok) throw new Error('Invalid email or password');

    const data = await res.json();

    if (data.role !== 'ADMIN' && data.role !== 'MODERATOR') {
      throw new Error('Access denied: admin or moderator role required');
    }

    localStorage.setItem('admin_token', data.access_token);
    localStorage.setItem('admin_user', JSON.stringify({
      id: data.id,
      fullName: data.name,
      email: data.email,
      role: data.role,
    }));
  },

  logout: async () => {
    localStorage.removeItem('admin_token');
    localStorage.removeItem('admin_user');
  },

  checkAuth: async () => {
    if (!localStorage.getItem('admin_token')) throw new Error('Not authenticated');
  },

  checkError: async (error: any) => {
    if (error?.status === 401 || error?.status === 403) {
      localStorage.removeItem('admin_token');
      localStorage.removeItem('admin_user');
      throw new Error('Session expired');
    }
  },

  getIdentity: async () => {
    const raw = localStorage.getItem('admin_user');
    if (!raw) throw new Error('Not authenticated');
    return JSON.parse(raw);
  },

  getPermissions: async () => {
    const raw = localStorage.getItem('admin_user');
    if (!raw) return null;
    return JSON.parse(raw).role;
  },
};
