/**
 * REST API client with automatic cookie credentials and centralized error parsing.
 */

import { demoRequest } from './demoBackend.js';

class BackendUnavailable extends Error {}

class ApiClient {
  constructor(baseUrl = '/api/v1') {
    this.baseUrl = baseUrl;
  }

  async request(endpoint, options = {}) {
    const url = `${this.baseUrl}${endpoint}`;
    const headers = {
      'Content-Type': 'application/json',
      ...options.headers
    };

    const config = {
      ...options,
      headers,
      credentials: 'include' // Sends HTTP-only cookies automatically
    };

    if (options.body && typeof options.body === 'object') {
      config.body = JSON.stringify(options.body);
    }

    // Once the real server has failed, stay in demo mode for this page load
    if (this.demoMode) return this.demo(endpoint, options);

    try {
      const response = await fetch(url, config);
      const contentType = response.headers.get('content-type') || '';

      // Backend missing / down (404 HTML from static host, 5xx from sleeping proxy, non-JSON reply)
      if (!contentType.includes('application/json') || response.status >= 502) {
        throw new BackendUnavailable(`Backend unavailable (status ${response.status})`);
      }

      const data = await response.json();

      // 500 on auth/data routes usually means MongoDB isn't connected
      if (response.status === 500 || response.status === 503) {
        throw new BackendUnavailable(data.message || 'Backend error');
      }

      if (!response.ok) {
        throw new Error(data.message || `Request failed with status ${response.status}`);
      }

      return data;
    } catch (error) {
      const unreachable = error instanceof BackendUnavailable || error instanceof TypeError;
      if (unreachable) {
        console.warn(`[API] Backend unavailable, switching to demo mode (${error.message})`);
        this.demoMode = true;
        return this.demo(endpoint, options);
      }
      console.error(`[API Error] ${options.method || 'GET'} ${endpoint}:`, error.message);
      throw error;
    }
  }

  demo(endpoint, options = {}) {
    try {
      return Promise.resolve(demoRequest(endpoint, options.method || 'GET', options.body));
    } catch (error) {
      if (!error.isDemoError || error.status !== 401) {
        console.error(`[Demo API Error] ${options.method || 'GET'} ${endpoint}:`, error.message);
      }
      return Promise.reject(error);
    }
  }

  get(endpoint, options = {}) {
    return this.request(endpoint, { ...options, method: 'GET' });
  }

  post(endpoint, body, options = {}) {
    return this.request(endpoint, { ...options, method: 'POST', body });
  }

  put(endpoint, body, options = {}) {
    return this.request(endpoint, { ...options, method: 'PUT', body });
  }

  patch(endpoint, body, options = {}) {
    return this.request(endpoint, { ...options, method: 'PATCH', body });
  }

  delete(endpoint, options = {}) {
    return this.request(endpoint, { ...options, method: 'DELETE' });
  }
}

export const api = new ApiClient();
