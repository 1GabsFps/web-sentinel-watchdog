import {
  DockerContainer,
  FileContentResponse,
  FileListResponse,
  LogEntry,
  NginxConfigFile,
  NginxErrorLogsResponse,
  Site,
  SystemService,
  VPSMetrics,
} from '../types';

const API_BASE_URL =
  import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:8001' : '');

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function handleResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let errorMsg = `Erro na requisição: ${response.statusText}`;
    try {
      const errorJson = await response.json();
      if (errorJson && errorJson.detail) {
        errorMsg =
          typeof errorJson.detail === 'string'
            ? errorJson.detail
            : JSON.stringify(errorJson.detail);
      }
    } catch {
      // fallback to statusText
    }
    throw new ApiError(errorMsg, response.status);
  }
  return response.json() as Promise<T>;
}

export interface DockerActionResponse {
  success: boolean;
  message: string;
}

export interface NginxReloadPayload {
  id: string;
  name: string;
  content: string;
}

export interface NginxReloadResponse {
  success: boolean;
  output: string;
}

export async function getSystemStats(): Promise<VPSMetrics> {
  const response = await fetch(`${API_BASE_URL}/api/system/stats`, {
    method: 'GET',
    headers: { 'Content-Type': 'application/json' },
  });
  return handleResponse<VPSMetrics>(response);
}

// --- Watcher Persistence API ---

export async function getWatcherSites(): Promise<Site[]> {
  const response = await fetch(`${API_BASE_URL}/api/watcher/sites`, {
    method: 'GET',
    headers: { 'Content-Type': 'application/json' },
  });
  return handleResponse<Site[]>(response);
}

export async function addWatcherSite(name: string, url: string): Promise<Site> {
  const response = await fetch(`${API_BASE_URL}/api/watcher/sites`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, url }),
  });
  return handleResponse<Site>(response);
}

export async function removeWatcherSite(siteId: string): Promise<{ success: boolean; id: string }> {
  const response = await fetch(`${API_BASE_URL}/api/watcher/sites/${encodeURIComponent(siteId)}`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
  });
  return handleResponse<{ success: boolean; id: string }>(response);
}

export async function checkWatcherSites(): Promise<Site[]> {
  const response = await fetch(`${API_BASE_URL}/api/watcher/check`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
  return handleResponse<Site[]>(response);
}

// --- Docker API ---

export async function getDockerContainers(refresh = false): Promise<DockerContainer[]> {
  const query = refresh ? '?refresh=true' : '';
  const response = await fetch(`${API_BASE_URL}/api/docker/containers${query}`, {
    method: 'GET',
    headers: { 'Content-Type': 'application/json' },
  });
  return handleResponse<DockerContainer[]>(response);
}

export async function postDockerContainerAction(
  name: string,
  action: 'start' | 'stop' | 'restart'
): Promise<DockerActionResponse> {
  const response = await fetch(
    `${API_BASE_URL}/api/docker/containers/${encodeURIComponent(name)}/${action}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    }
  );
  return handleResponse<DockerActionResponse>(response);
}

export async function deleteDockerContainer(
  name: string,
  force = false
): Promise<DockerActionResponse> {
  const url = `${API_BASE_URL}/api/docker/containers/${encodeURIComponent(name)}${
    force ? '?force=true' : ''
  }`;
  const response = await fetch(url, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
  });
  return handleResponse<DockerActionResponse>(response);
}

export async function getDockerContainerLogs(name: string): Promise<{ logs: string }> {
  const response = await fetch(
    `${API_BASE_URL}/api/docker/containers/${encodeURIComponent(name)}/logs`,
    {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' },
    }
  );
  return handleResponse<{ logs: string }>(response);
}

// --- Nginx API ---

export async function getNginxConfigs(): Promise<NginxConfigFile[]> {
  const response = await fetch(`${API_BASE_URL}/api/nginx/configs`, {
    method: 'GET',
    headers: { 'Content-Type': 'application/json' },
  });
  return handleResponse<NginxConfigFile[]>(response);
}

export async function postNginxTestAndReload(
  payload: NginxReloadPayload
): Promise<NginxReloadResponse> {
  const response = await fetch(`${API_BASE_URL}/api/nginx/test-and-reload`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(payload),
  });
  return handleResponse<NginxReloadResponse>(response);
}

export async function getNginxErrorLogs(tail = 50): Promise<NginxErrorLogsResponse> {
  const response = await fetch(`${API_BASE_URL}/api/nginx/logs/error?tail=${tail}`, {
    method: 'GET',
    headers: { 'Content-Type': 'application/json' },
  });
  return handleResponse<NginxErrorLogsResponse>(response);
}

// --- System & Files API ---

export async function getSystemLogs(): Promise<LogEntry[]> {
  const response = await fetch(`${API_BASE_URL}/api/system/logs`, {
    method: 'GET',
    headers: { 'Content-Type': 'application/json' },
  });
  return handleResponse<LogEntry[]>(response);
}

export async function getSystemServices(): Promise<SystemService[]> {
  const response = await fetch(`${API_BASE_URL}/api/system/services`, {
    method: 'GET',
    headers: { 'Content-Type': 'application/json' },
  });
  return handleResponse<SystemService[]>(response);
}

export async function postSystemServiceAction(
  name: string,
  action: string
): Promise<{ success: boolean; message: string; service: string; action: string }> {
  const response = await fetch(
    `${API_BASE_URL}/api/system/services/${encodeURIComponent(name)}/${encodeURIComponent(action)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    }
  );
  return handleResponse<{ success: boolean; message: string; service: string; action: string }>(
    response
  );
}

export async function listFiles(path = '/home/ubuntu', showHidden = false): Promise<FileListResponse> {
  const params = new URLSearchParams({ path, show_hidden: String(showHidden) });
  const response = await fetch(`${API_BASE_URL}/api/files/list?${params.toString()}`, {
    method: 'GET',
    headers: { 'Content-Type': 'application/json' },
  });
  return handleResponse<FileListResponse>(response);
}

export async function readFileContent(path: string): Promise<FileContentResponse> {
  const params = new URLSearchParams({ path });
  const response = await fetch(`${API_BASE_URL}/api/files/read?${params.toString()}`, {
    method: 'GET',
    headers: { 'Content-Type': 'application/json' },
  });
  return handleResponse<FileContentResponse>(response);
}

export async function saveFileContent(
  path: string,
  content: string
): Promise<{ success: boolean; message: string; path: string; size: number }> {
  const response = await fetch(`${API_BASE_URL}/api/files/save`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path, content }),
  });
  return handleResponse<{ success: boolean; message: string; path: string; size: number }>(
    response
  );
}

export async function createFileOrDir(
  path: string,
  name: string,
  isDir = false
): Promise<{ success: boolean; message: string; path: string }> {
  const response = await fetch(`${API_BASE_URL}/api/files/create`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path, name, isDir }),
  });
  return handleResponse<{ success: boolean; message: string; path: string }>(response);
}

export async function deleteFileOrDir(
  path: string
): Promise<{ success: boolean; message: string }> {
  const params = new URLSearchParams({ path });
  const response = await fetch(`${API_BASE_URL}/api/files/delete?${params.toString()}`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
  });
  return handleResponse<{ success: boolean; message: string }>(response);
}
