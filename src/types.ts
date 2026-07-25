export interface Site {
  id: string;
  name: string;
  url: string;
  status: 'Online' | 'Offline';
  uptime: number; // e.g. 99.98
  responseTime: number; // in ms
  history: number[]; // response time history for tiny charts
  lastChecked: string;
}

export interface VPSMetrics {
  cpu: {
    usage: number; // percentage
    history: number[]; // last 10 points
    temp: number; // CPU temperature in °C
    cores?: number; // actual logical CPU core count from host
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
  nginxConfigDir?: string; // actual custom/standard config folder on host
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
  sslExpiryDate?: string;
  isEnabled: boolean;
}
