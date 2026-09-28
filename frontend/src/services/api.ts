import { AuthTokens, User } from '../types';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1';

class ApiClient {
  private getAccessToken(): string | null {
    return localStorage.getItem('gymcore_access_token');
  }

  private getRefreshToken(): string | null {
    return localStorage.getItem('gymcore_refresh_token');
  }

  public setTokens(tokens: AuthTokens) {
    localStorage.setItem('gymcore_access_token', tokens.access_token);
    localStorage.setItem('gymcore_refresh_token', tokens.refresh_token);
  }

  public clearTokens() {
    localStorage.removeItem('gymcore_access_token');
    localStorage.removeItem('gymcore_refresh_token');
  }

  public async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const url = `${API_BASE_URL}${endpoint}`;
    const headers = new Headers(options.headers || {});

    const token = this.getAccessToken();
    if (token && !headers.has('Authorization')) {
      headers.set('Authorization', `Bearer ${token}`);
    }

    if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
      headers.set('Content-Type', 'application/json');
    }

    let response = await fetch(url, { ...options, headers });

    // Handle token expiration: try refresh once
    if (response.status === 401 && this.getRefreshToken() && !endpoint.includes('/auth/refresh')) {
      const refreshed = await this.refreshTokens();
      if (refreshed) {
        headers.set('Authorization', `Bearer ${this.getAccessToken()}`);
        response = await fetch(url, { ...options, headers });
      } else {
        this.clearTokens();
        window.location.href = '/login';
        throw new Error('Session expired');
      }
    }

    if (!response.ok) {
      let errorMessage = 'An error occurred';
      try {
        const errJson = await response.json();
        errorMessage = errJson.detail || errJson.message || JSON.stringify(errJson);
      } catch {
        errorMessage = response.statusText;
      }
      throw new Error(errorMessage);
    }

    // 204 No Content
    if (response.status === 204) {
      return {} as T;
    }

    return response.json();
  }

  private async refreshTokens(): Promise<boolean> {
    const refreshToken = this.getRefreshToken();
    if (!refreshToken) return false;

    try {
      const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: refreshToken }),
      });

      if (res.ok) {
        const tokens: AuthTokens = await res.json();
        this.setTokens(tokens);
        return true;
      }
    } catch {
      // refresh failed
    }
    return false;
  }

  // HTTP Helper methods
  public get<T>(endpoint: string): Promise<T> {
    return this.request<T>(endpoint, { method: 'GET' });
  }

  public post<T>(endpoint: string, data?: unknown): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'POST',
      body: data ? JSON.stringify(data) : undefined,
    });
  }

  public patch<T>(endpoint: string, data?: unknown): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'PATCH',
      body: data ? JSON.stringify(data) : undefined,
    });
  }

  public delete<T>(endpoint: string): Promise<T> {
    return this.request<T>(endpoint, { method: 'DELETE' });
  }
}

export const api = new ApiClient();
