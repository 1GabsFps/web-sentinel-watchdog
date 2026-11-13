import {
  DockerContainer,
  DockerLogEntry,
  LogEntry,
  NginxConfigFile,
  Site,
  VPSMetrics,
} from './types';

export const INITIAL_SITES: Site[] = [
  {
    id: 'site-example',
    name: 'Example Endpoint',
    url: 'https://example.com',
    status: 'Online',
    uptime: 100,
    responseTime: 45,
    history: [45, 48, 44, 46, 42, 47, 45, 43, 46, 45],
    lastChecked: 'Aguardando checagem',
  },
];

export const INITIAL_METRICS: VPSMetrics = {
  cpu: {
    usage: 24,
    history: [20, 22, 25, 24, 21, 23, 22, 26, 25, 24],
    temp: null,
    cores: 2,
  },
  ram: {
    used: 3.2,
    total: 8.0,
    history: [38, 39, 40, 40, 40, 40, 40, 40, 40, 40],
  },
  disk: {
    used: 35,
    total: 80,
    free: 45,
  },
  network: {
    download: 3.4,
    upload: 1.2,
    totalRx: 142.8,
    totalTx: 54.3,
  },
};

export const INITIAL_LOGS: LogEntry[] = [
  {
    id: 'log-1',
    timestamp: '14:52:10',
    level: 'INFO',
    service: 'system',
    message: 'Inicializando monitoramento Web-Sentinel Watchdog v2.0...',
  },
  {
    id: 'log-2',
    timestamp: '14:52:11',
    level: 'SUCCESS',
    service: 'vps-agent',
    message: 'Conexão estabelecida com sucesso com a VPS host.',
  },
  {
    id: 'log-3',
    timestamp: '14:52:12',
    level: 'INFO',
    service: 'nginx',
    message: 'Nginx proxy reverso detectado: Ativo e respondendo.',
  },
];

export const INITIAL_DOCKER_CONTAINERS: DockerContainer[] = [
  {
    id: 'docker-nginx',
    name: 'nginx-reverse-proxy',
    image: 'nginx:1.25-alpine',
    status: 'Running',
    cpu: 1.2,
    ram: 14.5,
    ramLimit: 256,
    uptime: 'Up 3 days',
    ports: '80:80, 443:443',
  },
  {
    id: 'docker-fastapi',
    name: 'fastapi-backend-api',
    image: 'python:3.11-slim',
    status: 'Running',
    cpu: 3.8,
    ram: 112.4,
    ramLimit: 512,
    uptime: 'Up 3 days',
    ports: '127.0.0.1:8001',
  },
];

export const INITIAL_DOCKER_LOGS: DockerLogEntry[] = [
  {
    id: 'dlog-1',
    timestamp: '14:52:10',
    containerId: 'docker-nginx',
    level: 'INFO',
    message: 'nginx-reverse-proxy: [Nginx] Configuration loaded successfully.',
  },
  {
    id: 'dlog-2',
    timestamp: '14:52:15',
    containerId: 'docker-fastapi',
    level: 'SUCCESS',
    message: 'fastapi-backend-api: [FastAPI] Application startup complete.',
  },
];

export const DOCKER_LOG_POOL: Record<string, Array<{ level: LogEntry['level']; message: string }>> = {
  'docker-nginx': [
    { level: 'INFO', message: 'nginx-reverse-proxy: [Nginx] GET /index.html HTTP/1.1 200' },
  ],
  'docker-fastapi': [
    { level: 'INFO', message: 'fastapi-backend-api: [FastAPI] GET /api/system/stats 200 OK' },
  ],
};

export const INITIAL_NGINX_FILES: NginxConfigFile[] = [
  {
    id: 'nginx-example',
    name: 'example.conf',
    content: `server {
    listen 80;
    server_name example.com;
    location / {
        root /var/www/html;
    }
}`,
    sslStatus: 'None',
    isEnabled: true,
  },
];
