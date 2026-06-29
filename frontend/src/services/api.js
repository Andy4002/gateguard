import AsyncStorage from '@react-native-async-storage/async-storage';

let _serverUrl = 'http://localhost:5000';

export function configureApi(serverUrl) {
  _serverUrl = serverUrl.replace(/\/+$/, '');
}

export function getServerUrl() {
  return _serverUrl;
}

export function getApiBaseUrl() {
  return `${_serverUrl}/api`;
}

async function request(method, path, data) {
  let url = `${_serverUrl}/api${path}`;
  const headers = { 'Content-Type': 'application/json' };

  const token = await AsyncStorage.getItem('token');
  if (token) headers.Authorization = `Bearer ${token}`;

  const opts = { method, headers };

  if (data !== undefined) {
    if (method === 'GET' || method === 'DELETE') {
      const qs = Object.entries(data).map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`).join('&');
      if (qs) url += '?' + qs;
    } else {
      opts.body = JSON.stringify(data);
    }
  }

  const res = await fetch(url, opts);
  const text = await res.text();
  let json;
  try { json = JSON.parse(text); } catch (_) { json = { success: false, message: text }; }

  if (!res.ok) {
    const err = new Error(json?.message || `Request failed (${res.status})`);
    err.response = { status: res.status, data: json };
    err.code = `ERR_${res.status}`;
    throw err;
  }

  return { data: json, status: res.status };
}

export const authAPI = {
  register: (data) => request('POST', '/auth/register', data),
  login:    (data) => request('POST', '/auth/login', data),
  getMe:    ()     => request('GET',  '/auth/me'),
};

export const adminAPI = {
  getPending:       ()                          => request('GET',    '/admin/pending'),
  approveUser:      (id)                        => request('PUT',    `/admin/approve/${id}`),
  rejectUser:       (id)                        => request('PUT',    `/admin/reject/${id}`),
  getMembers:       ()                          => request('GET',    '/admin/members'),
  getGuards:        ()                          => request('GET',    '/admin/guards'),
  assignFlat:       (id, flat)                  => request('PUT',    `/admin/assign-flat/${id}`, { flatNumber: flat }),
  getStats:         ()                          => request('GET',    '/admin/stats'),
  getStorageStats:  ()                          => request('GET',    '/admin/storage-stats'),
  getKnownPersons:  ()                          => request('GET',    '/admin/known-persons'),
  addKnownPerson:   (data)                      => request('POST',   '/admin/known-persons', data),
  updateKnownPerson:(id, data)                  => request('PUT',    `/admin/known-persons/${id}`, data),
  deleteKnownPerson:(id)                        => request('DELETE', `/admin/known-persons/${id}`),
};

export const visitorAPI = {
  createRequest:  (data)     => request('POST',   '/visitors/request', data),
  decide:         (id, data) => request('PUT',    `/visitors/decide/${id}`, data),
  getLogs:        (params)   => request('GET',    '/visitors/logs', params),
  getPending:     ()         => request('GET',    '/visitors/pending'),
  getGuardActive: ()         => request('GET',    '/visitors/guard-active'),
  getStats:       ()         => request('GET',    '/visitors/stats'),
  matchFace:      (data)     => request('POST',   '/visitors/match-face', data),
};

export const societyAPI = {
  getInfo:      ()     => request('GET',  '/society/info'),
  validateCode: (code) => request('GET',  `/society/validate-code/${code}`),
};

export const notificationAPI = {
  registerToken: (pushToken) => request('PUT',  '/notifications/register-token', { pushToken }),
  removeToken:   ()          => request('DELETE','/notifications/remove-token'),
};
