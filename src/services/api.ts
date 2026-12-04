import axios, { type AxiosRequestConfig } from 'axios';
import { handleLocalApiRequest } from './localEngine';

const http = axios.create({
  baseURL: '/api',
  timeout: 15000,
});

function toReadableErrorMessage(raw: unknown): string {
  if (typeof raw === 'string' && raw.trim()) {
    return raw;
  }
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    if (typeof obj.message === 'string' && obj.message.trim()) {
      return obj.message;
    }
    if (typeof obj.error === 'string' && obj.error.trim()) {
      return obj.error;
    }
    if (obj.error && typeof obj.error === 'object') {
      const nested = obj.error as Record<string, unknown>;
      if (typeof nested.message === 'string' && nested.message.trim()) {
        return nested.message;
      }
    }
    try {
      return JSON.stringify(raw);
    } catch {
      return 'Terjadi kesalahan pada aplikasi.';
    }
  }
  return 'Terjadi kesalahan saat memproses permintaan.';
}

let backendStatus: 'unknown' | 'express' | 'local' = 'unknown';
let healthCheckPromise: Promise<'express' | 'local'> | null = null;

async function resolveBackendMode(): Promise<'express' | 'local'> {
  if (backendStatus !== 'unknown') return backendStatus;
  if (!healthCheckPromise) {
    healthCheckPromise = (async () => {
      try {
        const res = await http.get('/health', { timeout: 2500 });
        if (
          res.status === 200 &&
          res.data &&
          typeof res.data === 'object' &&
          (res.data as Record<string, unknown>).service === 'smart-academic-ai'
        ) {
          backendStatus = 'express';
          return 'express';
        }
      } catch {
        // Static hosting (e.g., Vercel) without Express API server
      }
      backendStatus = 'local';
      return 'local';
    })();
  }
  return healthCheckPromise;
}

function isStaticHostingFallbackError(err: unknown): boolean {
  if (!axios.isAxiosError(err)) return false;
  if (!err.response) return true; // Network error / server unreachable
  const status = err.response.status;
  if (status === 404 || status === 405 || status === 502 || status === 503) {
    const data = err.response.data;
    // Express JSON domain errors always use string `data.error` for 400/409; Vercel 404 returns HTML or `{ error: { code: "NOT_FOUND" } }`
    if (typeof data === 'string') return true;
    if (data && typeof data === 'object' && typeof (data as Record<string, unknown>).error === 'object') {
      return true;
    }
    if (status === 404 && !(data && typeof (data as Record<string, unknown>).error === 'string')) {
      return true;
    }
  }
  return false;
}

async function request<T>(
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  url: string,
  body?: unknown,
  config?: AxiosRequestConfig
): Promise<{ data: T }> {
  const mode = await resolveBackendMode();

  if (mode === 'local') {
    const data = (await handleLocalApiRequest(
      method,
      url,
      (body as Record<string, unknown>) || undefined,
      (config?.params as Record<string, unknown>) || undefined
    )) as T;
    return { data };
  }

  try {
    const res = await http.request<T>({
      method,
      url,
      data: body,
      ...config,
    });

    // Guard against static SPA rewrite returning HTML with HTTP 200
    const contentType = String(res.headers?.['content-type'] || '').toLowerCase();
    if (typeof res.data === 'string' || contentType.includes('text/html')) {
      backendStatus = 'local';
      const localData = (await handleLocalApiRequest(
        method,
        url,
        (body as Record<string, unknown>) || undefined,
        (config?.params as Record<string, unknown>) || undefined
      )) as T;
      return { data: localData };
    }

    return { data: res.data };
  } catch (err: unknown) {
    if (isStaticHostingFallbackError(err)) {
      backendStatus = 'local';
      const localData = (await handleLocalApiRequest(
        method,
        url,
        (body as Record<string, unknown>) || undefined,
        (config?.params as Record<string, unknown>) || undefined
      )) as T;
      return { data: localData };
    }

    if (axios.isAxiosError(err)) {
      const serverPayload = err.response?.data as Record<string, unknown> | undefined;
      const msg = toReadableErrorMessage(
        serverPayload?.error ?? serverPayload?.message ?? serverPayload ?? err.message
      );
      throw new Error(msg);
    }

    throw new Error(toReadableErrorMessage(err));
  }
}

export const api = {
  get<T = unknown>(url: string, config?: AxiosRequestConfig) {
    return request<T>('GET', url, undefined, config);
  },
  post<T = unknown>(url: string, data?: unknown, config?: AxiosRequestConfig) {
    return request<T>('POST', url, data, config);
  },
  put<T = unknown>(url: string, data?: unknown, config?: AxiosRequestConfig) {
    return request<T>('PUT', url, data, config);
  },
  patch<T = unknown>(url: string, data?: unknown, config?: AxiosRequestConfig) {
    return request<T>('PATCH', url, data, config);
  },
  delete<T = unknown>(url: string, config?: AxiosRequestConfig) {
    return request<T>('DELETE', url, undefined, config);
  },
};
