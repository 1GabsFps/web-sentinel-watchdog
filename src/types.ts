export interface Site {
  id: string;
  name: string;
  url: string;
  status: 'Online' | 'Offline';
  statusCode?: number;
  uptime: number; // percentage 0..100
  responseTime: number; // ms
  history: number[]; // response time history
  totalChecks?: number;
  okChecks?: number;
  lastChecked: string;
}

export interface VPSMetrics {
  cpu: {
    usage: number; // percentage
    history: number[]; // last 10 points
    temp: number | null; // CPU temperature in °C or null on Cloud VM
    cores?: number; // logical CPU core count from host
  };
  ram: {
    used: number; // GB
    total: number; // GB
    history: number[]; // percentage usage history
  };
  disk: {
    used: number; // GB
    total: number; // GB
    free: number; // GB
  };
  network: {
    download: number; // MB/s
    upload: number; // MB/s
    totalRx: number; // GB total received
    totalTx: number; // GB total transmitted
  };
  nginxConfigDir?: string;
  containerCount?: number;
}

export interface LogEntry {
  id: string;
  timestamp: string;
  level: 'INFO' | 'WARN' | 'ERROR' | 'SUCCESS';
  service: string;
  message: string;
}

export interface DockerContainer {
  id: string;
  name: string;
  image: string;
  status: 'Running' | 'Stopped' | 'Exited';
  cpu: number; // percentage
  ram: number; // MB
  ramLimit: number; // MB
  uptime: string;
  ports: string;
}

export interface DockerLogEntry {
  id: string;
  timestamp: string;
  containerId: string;
  level: 'INFO' | 'WARN' | 'ERROR' | 'SUCCESS';
  message: string;
}

export interface NginxConfigFile {
  id: string;
  name: string;
  content: string;
  sslStatus: 'Active' | 'Expiring' | 'None';
  sslExpiryDate?: string | null;
  isEnabled: boolean;
}

export interface SystemService {
  name: string;
  displayName: string;
  category: 'web' | 'container' | 'security' | 'system' | 'network' | string;
  description: string;
  status: string;
  subState: string;
  enabled: string;
  activeSince: string;
  isProtected: boolean;
}

export interface FileItem {
  name: string;
  path: string;
  isDir: boolean;
  size: number;
  modified: string;
  permissions: string;
}

export interface FileListResponse {
  currentPath: string;
  parentPath: string | null;
  basePath: string;
  items: FileItem[];
}

export interface FileContentResponse {
  name: string;
  path: string;
  content: string;
  size: number;
  extension: string;
  modified: string;
}

export interface NginxErrorLogsResponse {
  path: string;
  count: number;
  logs: string;
  lines: string[];
}
