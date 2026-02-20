const API_URL = 'https://kineto-backend.onrender.com/api/v1';
const BASE_URL = 'https://kineto-backend.onrender.com';
const REQUEST_TIMEOUT = 30000;

let activeRequests = 0;
const listeners: ((isActive: boolean) => void)[] = [];

const notifyListeners = () => {
  const isActive = activeRequests > 0;
  listeners.forEach(l => l(isActive));
};

export const subscribeToLoading = (listener: (isActive: boolean) => void) => {
  listeners.push(listener);
  return () => {
    const idx = listeners.indexOf(listener);
    if (idx > -1) listeners.splice(idx, 1);
  };
};

export const getAuthToken = () => localStorage.getItem('auth_token');

const request = async (url: string, options?: RequestInit) => {
  activeRequests++;
  notifyListeners();
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    clearTimeout(id);
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.message || errorData.error || `Error: ${response.status}`);
    }
    return await response.json();
  } catch (error: any) {
    clearTimeout(id);
    if (error.name === 'AbortError') {
      throw new Error('La petición ha tardado demasiado tiempo. Por favor, reintente.');
    }
    throw error;
  } finally {
    activeRequests--;
    notifyListeners();
  }
};

const headers = () => ({
  'Content-Type': 'application/json',
  'Authorization': `Bearer ${localStorage.getItem('auth_token')}`
});

export const api = {
  health: { 
    check: async () => {
      try {
        const res = await fetch(`${BASE_URL}/health`, { method: 'GET' });
        return res.ok;
      } catch (e) { return false; }
    }
  },
  auth: {
    login: async (email: string, password: string) => request(`${API_URL}/users/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) }),
    logout: async () => request(`${API_URL}/users/logout`, { method: 'POST', headers: headers() }),
    forgotPassword: async (email: string) => request(`${API_URL}/users/forgot-password`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email }) }),
  },
  users: {
    list: async (search?: string) => request(`${API_URL}/users${search ? `?search=${encodeURIComponent(search)}` : ''}`, { headers: headers() }),
    create: async (data: any) => request(`${API_URL}/users`, { method: 'POST', headers: headers(), body: JSON.stringify(data) }),
    update: async (id: string, data: any) => request(`${API_URL}/users/${id}`, { method: 'PATCH', headers: headers(), body: JSON.stringify(data) }),
    delete: async (id: string) => request(`${API_URL}/users/${id}`, { method: 'DELETE', headers: headers() }),
    unlock: async (id: string) => request(`${API_URL}/users/${id}/unlock`, { method: 'POST', headers: headers() }),
    getPermissions: async (id: string) => request(`${API_URL}/users/${id}/permissions`, { headers: headers() }),
    getEffectivePermissions: async (id: string) => request(`${API_URL}/users/${id}/effective-permissions`, { headers: headers() }),
    updatePermissions: async (id: string, permission_ids: string[]) => request(`${API_URL}/users/${id}/permissions`, { method: 'PATCH', headers: headers(), body: JSON.stringify({ permission_ids }) }),
    getLogs: async (id: string) => request(`${API_URL}/users/${id}/logs`, { headers: headers() }),
    getSummary: async () => request(`${API_URL}/users/summary`, { headers: headers() }),
  },
  roles: {
    list: async (search?: string) => request(`${API_URL}/roles${search ? `?search=${encodeURIComponent(search)}` : ''}`, { headers: headers() }),
    create: async (data: any) => request(`${API_URL}/roles`, { method: 'POST', headers: headers(), body: JSON.stringify(data) }),
    update: async (id: string, data: any) => request(`${API_URL}/roles/${id}`, { method: 'PATCH', headers: headers(), body: JSON.stringify(data) }),
    delete: async (id: string) => request(`${API_URL}/roles/${id}`, { method: 'DELETE', headers: headers() }),
    getPermissions: async (id: string) => request(`${API_URL}/roles/${id}/permissions`, { headers: headers() }),
    updatePermissions: async (id: string, permission_ids: string[]) => request(`${API_URL}/roles/${id}/permissions`, { method: 'PATCH', headers: headers(), body: JSON.stringify({ permission_ids }) }),
    getUsers: async (id: string) => request(`${API_URL}/roles/${id}/users`, { headers: headers() }),
    updateUsers: async (id: string, user_ids: string[]) => request(`${API_URL}/roles/${id}/users`, { method: 'PATCH', headers: headers(), body: JSON.stringify({ user_ids }) }),
  },
  collaborators: {
    list: async () => request(`${API_URL}/collaborators`, { headers: headers() }),
    create: async (data: any) => request(`${API_URL}/collaborators`, { method: 'POST', headers: headers(), body: JSON.stringify(data) }),
    update: async (id: string, data: any) => request(`${API_URL}/collaborators/${id}`, { method: 'PATCH', headers: headers(), body: JSON.stringify(data) }),
    delete: async (id: string) => request(`${API_URL}/collaborators/${id}`, { method: 'DELETE', headers: headers() }),
    listPositions: async () => request(`${API_URL}/collaborators/positions`, { headers: headers() }),
    createPosition: async (data: any) => request(`${API_URL}/collaborators/positions`, { method: 'POST', headers: headers(), body: JSON.stringify(data) }),
    updatePosition: async (id: string, data: any) => request(`${API_URL}/collaborators/positions/${id}`, { method: 'PATCH', headers: headers(), body: JSON.stringify(data) }),
    deletePosition: async (id: string) => request(`${API_URL}/collaborators/positions/${id}`, { method: 'DELETE', headers: headers() }),
    listCostCenters: async () => request(`${API_URL}/collaborators/cost-centers`, { headers: headers() }),
    createCostCenter: async (data: any) => request(`${API_URL}/collaborators/cost-centers`, { method: 'POST', headers: headers(), body: JSON.stringify(data) }),
    updateCostCenter: async (id: string, data: any) => request(`${API_URL}/collaborators/cost-centers/${id}`, { method: 'PATCH', headers: headers(), body: JSON.stringify(data) }),
    deleteCostCenter: async (id: string) => request(`${API_URL}/collaborators/cost-centers/${id}`, { method: 'DELETE', headers: headers() }),
    listContracts: async () => request(`${API_URL}/collaborators/contracts`, { headers: headers() }),
    createContract: async (data: any) => request(`${API_URL}/collaborators/contracts`, { method: 'POST', headers: headers(), body: JSON.stringify(data) }),
    updateContract: async (id: string, data: any) => request(`${API_URL}/collaborators/contracts/${id}`, { method: 'PATCH', headers: headers(), body: JSON.stringify(data) }),
    deleteContract: async (id: string) => request(`${API_URL}/collaborators/contracts/${id}`, { method: 'DELETE', headers: headers() }),
  },
  biometrics: {
    enroll: async (collaboratorId: string, descriptor: number[]) => request(`${API_URL}/biometrics/enroll`, { method: 'POST', headers: headers(), body: JSON.stringify({ collaboratorId, descriptor }) }),
    verifyAndMark: async (data: { identification: string, descriptor: number[], lat?: number, lng?: number }) => request(`${API_URL}/biometrics/verify-and-mark`, { method: 'POST', headers: headers(), body: JSON.stringify(data) }),
    identifyAndMark: async (data: { descriptor: number[], lat?: number, lng?: number }) => request(`${API_URL}/biometrics/identify-and-mark`, { method: 'POST', headers: headers(), body: JSON.stringify(data) }),
    delete: async (collaboratorId: string) => request(`${API_URL}/biometrics/${collaboratorId}`, { method: 'DELETE', headers: headers() }),
    // Nuevas funciones de Huella Dactilar
    getFingers: async (collaboratorId: string) => request(`${API_URL}/biometrics/${collaboratorId}/fingers`, { headers: headers() }),
    enrollFinger: async (data: { collaboratorId: string, fingerName: string, template: any, deviceInfo?: any }) => request(`${API_URL}/biometrics/fingers`, { method: 'POST', headers: headers(), body: JSON.stringify(data) }),
    deleteFinger: async (id: string) => request(`${API_URL}/biometrics/fingers/${id}`, { method: 'DELETE', headers: headers() }),
  },
  companies: {
    getMe: async () => request(`${API_URL}/companies/me`, { headers: headers() }),
    updateSettings: async (settings: any) => request(`${API_URL}/companies/me/settings`, { method: 'PATCH', headers: headers(), body: JSON.stringify(settings) }),
    list: async () => request(`${API_URL}/companies`, { headers: headers() }),
    create: async (data: any) => request(`${API_URL}/companies`, { method: 'POST', headers: headers(), body: JSON.stringify(data) }),
    update: async (id: string, data: any) => request(`${API_URL}/companies/${id}`, { method: 'PATCH', headers: headers(), body: JSON.stringify(data) }),
    delete: async (id: string) => request(`${API_URL}/companies/${id}`, { method: 'DELETE', headers: headers() }),
  },
  reports: {
    getStats: async () => request(`${API_URL}/reports/stats`, { headers: headers() }),
    getAuditLogs: async () => request(`${API_URL}/reports/audit-logs`, { headers: headers() }),
  },
  shifts: {
    list: async () => request(`${API_URL}/shifts`, { headers: headers() }),
    create: async (data: any) => request(`${API_URL}/shifts`, { method: 'POST', headers: headers(), body: JSON.stringify(data) }),
    update: async (id: string, data: any) => request(`${API_URL}/shifts/${id}`, { method: 'PATCH', headers: headers(), body: JSON.stringify(data) }),
    delete: async (id: string) => request(`${API_URL}/shifts/${id}`, { method: 'DELETE', headers: headers() }),
    listZones: async () => request(`${API_URL}/shifts/zones`, { headers: headers() }),
    createZone: async (data: any) => request(`${API_URL}/shifts/zones`, { method: 'POST', headers: headers(), body: JSON.stringify(data) }),
    updateZone: async (id: string, data: any) => request(`${API_URL}/shifts/zones/${id}`, { method: 'PATCH', headers: headers(), body: JSON.stringify(data) }),
    deleteZone: async (id: string) => request(`${API_URL}/shifts/zones/${id}`, { method: 'DELETE', headers: headers() }),
  },
  scheduling: {
    getWeekly: async (start: string, end: string) => request(`${API_URL}/scheduling?startDate=${start}&endDate=${end}`, { headers: headers() }),
    assign: async (data: any) => request(`${API_URL}/scheduling`, { method: 'POST', headers: headers(), body: JSON.stringify(data) }),
    delete: async (id: string) => request(`${API_URL}/scheduling/${id}`, { method: 'DELETE', headers: headers() }),
  },
  novelties: {
    list: async () => request(`${API_URL}/novelties`, { headers: headers() }),
    create: async (data: any) => request(`${API_URL}/novelties`, { method: 'POST', headers: headers(), body: JSON.stringify(data) }),
    update: async (id: string, data: any) => request(`${API_URL}/novelties/${id}`, { method: 'PATCH', headers: headers(), body: JSON.stringify(data) }),
    updateStatus: async (id: string, status: string, reason?: string) => request(`${API_URL}/novelties/${id}/status`, { method: 'PATCH', headers: headers(), body: JSON.stringify({ status, reason }) }),
    delete: async (id: string) => request(`${API_URL}/novelties/${id}`, { method: 'DELETE', headers: headers() }),
    listTypes: async () => request(`${API_URL}/novelties/types`, { headers: headers() }),
    createType: async (data: any) => request(`${API_URL}/novelties/types`, { method: 'POST', headers: headers(), body: JSON.stringify(data) }),
    updateType: async (id: string, data: any) => request(`${API_URL}/novelties/types/${id}`, { method: 'PATCH', headers: headers(), body: JSON.stringify(data) }),
    deleteType: async (id: string) => request(`${API_URL}/novelties/types/${id}`, { method: 'DELETE', headers: headers() }),
  },
  attendance: {
    mark: async (data: any) => request(`${API_URL}/attendance/mark`, { method: 'POST', headers: headers(), body: JSON.stringify(data) }),
  },
  files: {
    upload: async (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      activeRequests++;
      notifyListeners();
      try {
        const response = await fetch(`${API_URL}/files/upload`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('auth_token')}`
          },
          body: formData
        });
        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          throw new Error(errorData.message || errorData.error || `Error: ${response.status}`);
        }
        return await response.json();
      } finally {
        activeRequests--;
        notifyListeners();
      }
    }
  }
};