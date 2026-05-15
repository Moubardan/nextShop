
import type { DataProvider, Identifier } from 'react-admin';
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

const getToken = () => localStorage.getItem('admin_token');

const headers = () => ({
  'Content-Type': 'application/json',
  ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
});

export const dataProvider: DataProvider = {
  getList: async (resource: string, params: any) => {
    const { filter = {}, sort, pagination } = params;
    const query = new URLSearchParams();

    if (resource === 'users') {
      if (filter.q) query.set('q', filter.q);
      if (filter.status) query.set('status', filter.status);
      if (filter.role) query.set('role', filter.role);
    } else if (resource === 'orders') {
      if (filter.paid !== undefined && filter.paid !== '') query.set('paid', String(filter.paid));
      if (filter.userId) query.set('userId', filter.userId);
    }
    if (sort?.field) query.set('sortField', sort.field);
    if (sort?.order) query.set('sortOrder', sort.order);
    if (pagination?.page) query.set('page', String(pagination.page));
    if (pagination?.perPage) query.set('perPage', String(pagination.perPage));

    const url = `${API_URL}/${resource}?${query.toString()}`;
    const res = await fetch(url, { headers: headers() });
    if (!res.ok) throw new Error(`Failed to fetch ${resource}`);
    let data: any[] = await res.json();

    // react-admin requires each record to have an `id` field
    if (resource === 'orders') {
      data = data.map(o => ({ ...o, id: o.id?.value ?? o.id }));
    }

    return { data, total: data.length };
  },

  getOne: async (resource: string, params: { id: Identifier }) => {
    const res = await fetch(`${API_URL}/${resource}/${params.id}`, { headers: headers() });
    if (!res.ok) throw new Error(`${resource} not found`);
    let data = await res.json();
    if (resource === 'orders') data = { ...data, id: data.id?.value ?? data.id };
    return { data };
  },

  getMany: async (resource: string, params: { ids: Identifier[] }) => {
    const res = await fetch(`${API_URL}/${resource}`, { headers: headers() });
    if (!res.ok) throw new Error(`Failed to fetch ${resource}`);
    let all: any[] = await res.json();
    if (resource === 'orders') all = all.map(o => ({ ...o, id: o.id?.value ?? o.id }));
    const data = all.filter((u) => params.ids.includes(u.id));
    return { data };
  },

  getManyReference: async (_resource: string, _params: any) => {
    return { data: [], total: 0 };
  },

  update: async (resource: string, params: { id: Identifier; data: any }) => {
    const { id, data } = params;

    if (resource === 'users') {
      await fetch(`${API_URL}/users/${id}`, {
        method: 'PUT',
        headers: headers(),
        body: JSON.stringify({ name: data.name, email: data.email }),
      });
      if (data.status) {
        await fetch(`${API_URL}/users/${id}/status`, {
          method: 'PATCH',
          headers: headers(),
          body: JSON.stringify({ status: data.status }),
        });
      }
      if (data.role) {
        await fetch(`${API_URL}/users/${id}/role`, {
          method: 'PATCH',
          headers: headers(),
          body: JSON.stringify({ role: data.role }),
        });
      }
    } else if (resource === 'orders') {
      await fetch(`${API_URL}/orders/${id}/pay`, {
        method: 'PATCH',
        headers: headers(),
        body: JSON.stringify({ paid: data.paid }),
      });
    }

    return { data: { ...data, id } };
  },

  updateMany: async (_resource: string, _params: any) => ({ data: [] }),

  create: async (resource: string, params: { data: any }) => {
    const res = await fetch(`${API_URL}/${resource}`, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify(params.data),
    });
    if (!res.ok) throw new Error(`Failed to create ${resource}`);
    let data = await res.json();
    if (resource === 'orders') data = { ...data, id: data.id?.value ?? data.id };
    return { data };
  },

  delete: async (resource: string, params: { id: Identifier; previousData?: any }) => {
    await fetch(`${API_URL}/${resource}/${params.id}`, {
      method: 'DELETE',
      headers: headers(),
    });
    return { data: params.previousData ?? { id: params.id } };
  },

  deleteMany: async (resource: string, params: { ids: Identifier[] }) => {
    await Promise.all(
      params.ids.map((id) =>
        fetch(`${API_URL}/${resource}/${id}`, { method: 'DELETE', headers: headers() }),
      ),
    );
    return { data: params.ids };
  },
};
