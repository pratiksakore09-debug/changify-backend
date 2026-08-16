/* API Client for Changify v2 */

const getApiBase = () => {
  if (localStorage.getItem('changify_v2_api_base')) {
    return localStorage.getItem('changify_v2_api_base');
  }
  
  // Detect Capacitor/mobile webview wrapper
  const isMobileApp = window.hasOwnProperty('Capacitor') || 
                      navigator.userAgent.includes('Android') || 
                      navigator.userAgent.includes('iPhone') || 
                      navigator.userAgent.includes('iPad') ||
                      window.location.origin.startsWith('file://');

  if (isMobileApp) {
    return 'https://dictionaries-monkey-fortune-winter.trycloudflare.com'; // Cloudflare Tunnel bypass
  }

  const hostname = window.location.hostname;
  if (hostname === 'localhost' || hostname === '127.0.0.1') {
    return 'http://localhost:3000';
  }
  return window.location.origin;
};

const API_BASE = getApiBase();

const API = {
  getToken: () => localStorage.getItem('changify_v2_token'),
  setToken: (token) => localStorage.setItem('changify_v2_token', token),
  clearToken: () => localStorage.removeItem('changify_v2_token'),

  headers: () => {
    const headers = { 'Content-Type': 'application/json' };
    const token = API.getToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;
    return headers;
  },

  request: async (endpoint, options = {}) => {
    const url = `${API_BASE}${endpoint}`;
    const config = {
      ...options,
      headers: {
        ...API.headers(),
        ...(options.headers || {})
      }
    };

    try {
      const response = await fetch(url, config);
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Request failed');
      }
      return data;
    } catch (err) {
      console.error(`API Error [${endpoint}]:`, err);
      throw err;
    }
  },

  // Auth routes
  register: (body) => API.request('/api/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  login: (body) => API.request('/api/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  resetPassword: (body) => API.request('/api/auth/reset-password', { method: 'POST', body: JSON.stringify(body) }),
  getMe: () => API.request('/api/auth/me'),

  // Tasks routes
  getTasks: () => API.request('/api/tasks'),
  createTask: (body) => API.request('/api/tasks', { method: 'POST', body: JSON.stringify(body) }),
  updateTask: (id, body) => API.request(`/api/tasks/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteTask: (id) => API.request(`/api/tasks/${id}`, { method: 'DELETE' }),
  completeTask: (id, body = {}) => API.request(`/api/tasks/${id}/complete`, { method: 'POST', body: JSON.stringify(body) }),
  getTaskHistory: () => API.request('/api/tasks/history'),

  // Rewards routes
  getRewards: () => API.request('/api/rewards'),
  purchaseReward: (id) => API.request(`/api/rewards/${id}/purchase`, { method: 'POST' }),
  withdrawUPI: (body) => API.request('/api/rewards/withdraw', { method: 'POST', body: JSON.stringify(body) }),
  getTransactions: () => API.request('/api/rewards/transactions'),

  // Growth routes
  getGrowthLogs: () => API.request('/api/growth'),
  createGrowthLog: (body) => API.request('/api/growth', { method: 'POST', body: JSON.stringify(body) }),
  deleteGrowthLog: (id) => API.request(`/api/growth/${id}`, { method: 'DELETE' }),

  // Notifications routes
  getNotifications: () => API.request('/api/notifications'),
  readAllNotifications: () => API.request('/api/notifications/read-all', { method: 'POST' }),
  clearNotifications: () => API.request('/api/notifications/clear', { method: 'DELETE' }),

  // Profile routes
  updateProfile: (body) => API.request('/api/profile', { method: 'PUT', body: JSON.stringify(body) }),
  updateAvatar: (avatar) => API.request('/api/profile/avatar', { method: 'PUT', body: JSON.stringify({ avatar }) }),
  changePassword: (body) => API.request('/api/profile/password', { method: 'PUT', body: JSON.stringify(body) }),
  updateTheme: (theme) => API.request('/api/profile/theme', { method: 'PUT', body: JSON.stringify({ theme }) }),
  getProfileStats: () => API.request('/api/profile/stats'),
  deleteAccount: (password) => API.request('/api/profile', { method: 'DELETE', body: JSON.stringify({ password }) }),
  exportUserData: () => API.request('/api/profile/export'),

  // Admin routes
  adminGetUsers: () => API.request('/api/admin/users'),
  adminAddCredits: (id, amount) => API.request(`/api/admin/users/${id}/credits`, { method: 'POST', body: JSON.stringify({ amount }) }),
  adminDeleteUser: (id) => API.request(`/api/admin/users/${id}`, { method: 'DELETE' }),
  adminGetPendingProofs: () => API.request('/api/admin/proofs'),
  adminApproveProof: (id) => API.request(`/api/admin/proofs/${id}/approve`, { method: 'POST' }),
  adminRejectProof: (id) => API.request(`/api/admin/proofs/${id}/reject`, { method: 'POST' }),
  adminGetStats: () => API.request('/api/admin/stats')
};
