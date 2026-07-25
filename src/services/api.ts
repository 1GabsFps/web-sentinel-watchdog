import { VPSMetrics, DockerContainer, NginxConfigFile } from '../types';

// Base URL for the FastAPI backend. Dev mode points to localhost, Prod uses relative path proxied by Nginx.
const API_BASE_URL = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:8000' : '');

/**
 * Custom error class for API failures to provide clean and descriptive errors to the frontend.
 */
export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

/**
 * Helper to handle the response check and automatically throw errors.
 */
async function handleResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let errorMsg = `Erro na requisição: ${response.statusText}`;
    try {
      const errorJson = await response.json();
      if (errorJson && errorJson.detail) {
        errorMsg = typeof errorJson.detail === 'string' ? errorJson.detail : JSON.stringify(errorJson.detail);
      }
    } catch {
      // JSON parsing failed, fallback to status text
    }
    throw new ApiError(errorMsg, response.status);
  }
  return response.json() as Promise<T>;
}

// -------------------------------------------------------------
// ADAPTED INTERFACES FOR REQUESTS / RESPONSES
// -------------------------------------------------------------

/**
 * Action payload for Docker container controls.
 * Response format returned from the POST /api/docker/containers/{name}/{action} call.
 */
export interface DockerActionResponse {
  success: boolean;
  message: string;
}

/**
 * Payload interface for sending modified Nginx configurations.
 * Passed to POST /api/nginx/test-and-reload.
 */
export interface NginxReloadPayload {
  id: string;        // Unique identifier of the file (e.g., 'nginx-meusite1')
  name: string;      // Filename in sites-available (e.g., 'meusite1.conf')
  content: string;   // The updated config text contents
}

/**
 * Response structure for Nginx tests and reloads.
 * Returns the success flag and the CLI output from the Nginx server.
 */
export interface NginxReloadResponse {
  success: boolean;
  output: string;    // Output from 'nginx -t' or 'systemctl reload nginx'
}

// -------------------------------------------------------------
// API CLIENT FUNCTIONS
// -------------------------------------------------------------

/**
 * GET /api/system/stats
 * Fetches real-time VPS hardware usage metrics (CPU, RAM, Disk, Network).
 */
export async function getSystemStats(): Promise<VPSMetrics> {
  const response = await fetch(`${API_BASE_URL}/api/system/stats`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
    },
  });
  return handleResponse<VPSMetrics>(response);
}

/**
 * GET /api/docker/containers
 * Fetches the list of all containers active on the host.
 */
export async function getDockerContainers(): Promise<DockerContainer[]> {
  const response = await fetch(`${API_BASE_URL}/api/docker/containers`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
    },
  });
  return handleResponse<DockerContainer[]>(response);
}

/**
 * POST /api/docker/containers/{name}/{action}
 * Triggers start, stop, or restart operations on a Docker container.
 * 
 * @param name The name of the container (e.g., 'docker-nginx')
 * @param action The operation to run: 'start', 'stop', or 'restart'
 */
export async function postDockerContainerAction(
  name: string,
  action: 'start' | 'stop' | 'restart'
): Promise<DockerActionResponse> {
  const response = await fetch(`${API_BASE_URL}/api/docker/containers/${encodeURIComponent(name)}/${action}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
  });
  return handleResponse<DockerActionResponse>(response);
}

/**
 * GET /api/nginx/configs
 * Fetches list of all Nginx site configurations.
 */
export async function getNginxConfigs(): Promise<NginxConfigFile[]> {
  const response = await fetch(`${API_BASE_URL}/api/nginx/configs`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
    },
  });
  return handleResponse<NginxConfigFile[]>(response);
}

/**
 * POST /api/nginx/test-and-reload
 * Sends the updated content of an Nginx configuration file to be verified
 * (via `nginx -t`) and applied (via `systemctl reload nginx`).
 * 
 * @param payload The config file metadata and content to verify & apply.
 */
export async function postNginxTestAndReload(
  payload: NginxReloadPayload
): Promise<NginxReloadResponse> {
  const response = await fetch(`${API_BASE_URL}/api/nginx/test-and-reload`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  return handleResponse<NginxReloadResponse>(response);
}

/**
 * POST /api/terminal/command
 * Sends a real bash command to be executed on the VPS host system and returns standard output.
 */
export async function postTerminalCommand(command: string): Promise<{ output: string }> {
  const response = await fetch(`${API_BASE_URL}/api/terminal/command`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ command }),
  });
  return handleResponse<{ output: string }>(response);
}

/**
 * GET /api/docker/containers/{name}/logs
 * Fetches real logs from a specific Docker container or "all" containers combined.
 */
export async function getDockerContainerLogs(name: string): Promise<{ logs: string }> {
  const response = await fetch(`${API_BASE_URL}/api/docker/containers/${encodeURIComponent(name)}/logs`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
    },
  });
  return handleResponse<{ logs: string }>(response);
}

/**
 * GET /api/system/logs
 * Fetches the actual journalctl system logs from the VPS.
 */
export async function getSystemLogs(): Promise<LogEntry[]> {
  const response = await fetch(`${API_BASE_URL}/api/system/logs`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
    },
  });
  return handleResponse<LogEntry[]>(response);
}
