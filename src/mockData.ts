import { Site, VPSMetrics, LogEntry, DockerContainer, DockerLogEntry, NginxConfigFile } from './types';

export const INITIAL_SITES: Site[] = [
  {
    id: 'site-a',
    name: 'Site A (API Gateway)',
    url: 'https://api.web-sentinel.com',
    status: 'Online',
    uptime: 99.98,
    responseTime: 120,
    history: [115, 122, 118, 130, 125, 120, 119, 121, 123, 120],
    lastChecked: 'Em tempo real'
  },
  {
    id: 'site-b',
    name: 'Site B (Frontend App)',
    url: 'https://app.web-sentinel.com',
    status: 'Online',
    uptime: 99.95,
    responseTime: 85,
    history: [82, 90, 88, 85, 87, 84, 83, 86, 89, 85],
    lastChecked: 'Em tempo real'
  }
];

export const INITIAL_METRICS: VPSMetrics = {
  cpu: {
    usage: 24,
    history: [20, 22, 25, 24, 21, 23, 22, 26, 25, 24],
    temp: 45
  },
  ram: {
    used: 3.2,
    total: 8.0,
    history: [38, 39, 40, 40, 40, 40, 40, 40, 40, 40]
  },
  disk: {
    used: 35,
    total: 80,
    free: 45
  },
  network: {
    download: 3.4,
    upload: 1.2,
    totalRx: 142.8,
    totalTx: 54.3
  }
};

export const INITIAL_LOGS: LogEntry[] = [
  {
    id: 'log-1',
    timestamp: '14:52:10',
    level: 'INFO',
    service: 'system',
    message: 'Inicializando monitoramento Web-Sentinel Watchdog v1.0.4...'
  },
  {
    id: 'log-2',
    timestamp: '14:52:11',
    level: 'SUCCESS',
    service: 'vps-agent',
    message: 'Conexão estabelecida com sucesso com a VPS (IP: 192.168.1.10)'
  },
  {
    id: 'log-3',
    timestamp: '14:52:12',
    level: 'INFO',
    service: 'nginx',
    message: 'Nginx proxy reverso detectado: Ativo e respondendo.'
  },
  {
    id: 'log-4',
    timestamp: '14:52:15',
    level: 'INFO',
    service: 'site-a',
    message: 'Site A verificado: HTTP 200 OK - 120ms - Uptime 99.98%'
  },
  {
    id: 'log-5',
    timestamp: '14:52:18',
    level: 'INFO',
    service: 'site-b',
    message: 'Site B verificado: HTTP 200 OK - 85ms - Uptime 99.95%'
  },
  {
    id: 'log-6',
    timestamp: '14:52:20',
    level: 'SUCCESS',
    service: 'cron',
    message: 'Backup automático diário enviado para S3 com sucesso.'
  }
];

export const LOG_TEMPLATES = [
  { level: 'INFO', service: 'nginx', message: 'GET /api/v1/status - 200 OK (3.2ms)' },
  { level: 'INFO', service: 'nginx', message: 'GET /assets/index-b4f8d2.js - 304 Not Modified' },
  { level: 'INFO', service: 'database', message: 'Conexão de leitura do PostgreSQL ativa. Query latency: 4.8ms' },
  { level: 'INFO', service: 'redis', message: 'Cache HIT para chave "user:session:auth_token"' },
  { level: 'INFO', service: 'vps-agent', message: 'Verificação de integridade dos arquivos do sistema: OK' },
  { level: 'INFO', service: 'nginx', message: 'POST /api/v1/telemetry - 201 Created (12.4ms)' }
];

export const WARN_LOGS = [
  { level: 'WARN', service: 'vps-agent', message: 'Uso de CPU acima de 80% temporariamente.' },
  { level: 'WARN', service: 'site-a', message: 'Tempo de resposta do Site A excedeu 300ms (345ms).' },
  { level: 'WARN', service: 'database', message: 'Pool de conexões atingiu 75% da capacidade máxima.' }
];

export const ERROR_LOGS = [
  { level: 'ERROR', service: 'auth-service', message: 'Falha na autenticação JWT de IP suspeito: 185.220.101.4' },
  { level: 'ERROR', service: 'vps-agent', message: 'Espaço em disco na partição /var/log atingindo limite de segurança.' },
  { level: 'ERROR', service: 'site-b', message: 'Timeout na resposta de Site B. Gateway Timeout (504).' }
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
    ports: '80:80, 443:443'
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
    ports: '8000:8000'
  },
  {
    id: 'docker-postgres',
    name: 'postgres-primary-db',
    image: 'postgres:15.4-alpine',
    status: 'Running',
    cpu: 2.1,
    ram: 185.2,
    ramLimit: 1024,
    uptime: 'Up 3 days',
    ports: '5432:5432'
  },
  {
    id: 'docker-redis',
    name: 'redis-cache-layer',
    image: 'redis:7.2-alpine',
    status: 'Running',
    cpu: 0.4,
    ram: 32.1,
    ramLimit: 256,
    uptime: 'Up 3 days',
    ports: '6379:6379'
  },
  {
    id: 'docker-auth',
    name: 'auth-node-service',
    image: 'node:20-alpine',
    status: 'Stopped',
    cpu: 0,
    ram: 0,
    ramLimit: 512,
    uptime: 'Exited (0) 14 hours ago',
    ports: '3001:3001'
  }
];

export const INITIAL_DOCKER_LOGS: DockerLogEntry[] = [
  {
    id: 'dlog-1',
    timestamp: '14:52:10',
    containerId: 'docker-nginx',
    level: 'INFO',
    message: 'nginx-reverse-proxy: [Nginx] Configuration loaded successfully.'
  },
  {
    id: 'dlog-2',
    timestamp: '14:52:11',
    containerId: 'docker-postgres',
    level: 'SUCCESS',
    message: 'postgres-primary-db: [PostgreSQL] Database system is ready to accept connections.'
  },
  {
    id: 'dlog-3',
    timestamp: '14:52:12',
    containerId: 'docker-redis',
    level: 'INFO',
    message: 'redis-cache-layer: [Redis] Server initialized, ready to cache keys.'
  },
  {
    id: 'dlog-4',
    timestamp: '14:52:15',
    containerId: 'docker-fastapi',
    level: 'SUCCESS',
    message: 'fastapi-backend-api: [FastAPI] Application startup complete. Listening on port 8000.'
  },
  {
    id: 'dlog-5',
    timestamp: '14:52:18',
    containerId: 'docker-nginx',
    level: 'INFO',
    message: 'nginx-reverse-proxy: [Nginx] 192.168.1.50 - "GET /api/v1/metrics HTTP/1.1" 200 456'
  },
  {
    id: 'dlog-6',
    timestamp: '14:52:21',
    containerId: 'docker-fastapi',
    level: 'INFO',
    message: 'fastapi-backend-api: [Uvicorn] INFO: 127.0.0.1:45312 - "GET /api/v1/metrics" 200 OK'
  },
  {
    id: 'dlog-7',
    timestamp: '14:52:25',
    containerId: 'docker-postgres',
    level: 'INFO',
    message: 'postgres-primary-db: [PostgreSQL] Client connected: user=postgres database=web_sentinel ip=127.0.0.1'
  }
];

export const DOCKER_LOG_TEMPLATES = {
  'docker-nginx': [
    { level: 'INFO', message: 'nginx-reverse-proxy: [Nginx] 192.168.1.15 - "GET /index.html HTTP/1.1" 200 1205' },
    { level: 'INFO', message: 'nginx-reverse-proxy: [Nginx] 192.168.1.110 - "GET /assets/main.css HTTP/1.1" 304 0' },
    { level: 'WARN', message: 'nginx-reverse-proxy: [Nginx] Warning: Connection rate limit exceeded for 198.51.100.42' },
    { level: 'INFO', message: 'nginx-reverse-proxy: [Nginx] upstream: "http://127.0.0.1:8000" response time: 14ms' }
  ],
  'docker-fastapi': [
    { level: 'INFO', message: 'fastapi-backend-api: [FastAPI] GET /api/v1/health - Status 200 OK - Latency: 2.1ms' },
    { level: 'INFO', message: 'fastapi-backend-api: [FastAPI] POST /api/v1/auth/token - Login successful for user admin' },
    { level: 'WARN', message: 'fastapi-backend-api: [FastAPI] Cache miss on redis query for: config_settings' },
    { level: 'INFO', message: 'fastapi-backend-api: [FastAPI] Completed query: SELECT * FROM sites WHERE id = 12' }
  ],
  'docker-postgres': [
    { level: 'INFO', message: 'postgres-primary-db: [PostgreSQL] autovacuum launcher started' },
    { level: 'INFO', message: 'postgres-primary-db: [PostgreSQL] checkpoint starting: time limit' },
    { level: 'SUCCESS', message: 'postgres-primary-db: [PostgreSQL] checkpoint complete: wrote 43 buffers (0.1%)' },
    { level: 'INFO', message: 'postgres-primary-db: [PostgreSQL] temporary file: path "base/16384/t13_1", size 1234000 bytes' }
  ],
  'docker-redis': [
    { level: 'INFO', message: 'redis-cache-layer: [Redis] DB saved on disk' },
    { level: 'INFO', message: 'redis-cache-layer: [Redis] 10000 keys expired in background active expire cycle' },
    { level: 'INFO', message: 'redis-cache-layer: [Redis] Client 127.0.0.1:54998 disconnected' },
    { level: 'INFO', message: 'redis-cache-layer: [Redis] Asynchronous saving thread started' }
  ],
  'docker-auth': [
    { level: 'INFO', message: 'auth-node-service: [Node] Server initialized on port 3001' },
    { level: 'INFO', message: 'auth-node-service: [Node] Listening to rabbitmq auth queue' },
    { level: 'ERROR', message: 'auth-node-service: [Node] Database connection pool failed to acquire connection.' }
  ]
};

export const INITIAL_NGINX_FILES: NginxConfigFile[] = [
  {
    id: 'nginx-meusite1',
    name: 'meusite1.com.br',
    content: `server {
    listen 80;
    listen [::]:80;
    server_name meusite1.com.br www.meusite1.com.br;

    # Redirecionar HTTP para HTTPS
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name meusite1.com.br www.meusite1.com.br;

    root /var/www/meusite1;
    index index.html index.htm;

    # SSL Certificados (Let's Encrypt)
    ssl_certificate /etc/letsencrypt/live/meusite1.com.br/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/meusite1.com.br/privkey.pem;
    
    # SSL Parâmetros Recomendados
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_prefer_server_ciphers on;
    ssl_ciphers 'ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256:ECDHE-ECDSA-AES256-GCM-SHA384:ECDHE-RSA-AES256-GCM-SHA384';

    # Logs de Acesso e Erros
    access_log /var/log/nginx/meusite1.access.log;
    error_log /var/log/nginx/meusite1.error.log warn;

    location / {
        try_files $uri $uri/ =404;
        add_header X-Frame-Options "SAMEORIGIN";
        add_header X-Content-Type-Options "nosniff";
    }

    # Cache de arquivos estáticos
    location ~* \\.(jpg|jpeg|png|gif|ico|css|js)$ {
        expires 30d;
        add_header Cache-Control "public, no-transform";
    }
}`,
    sslStatus: 'Active',
    sslExpiryDate: '2026-10-12',
    isEnabled: true
  },
  {
    id: 'nginx-default',
    name: 'default',
    content: `server {
    listen 80 default_server;
    listen [::]:80 default_server;

    root /var/www/html;
    index index.html index.nginx-debian.html;

    server_name _;

    location / {
        try_files $uri $uri/ =404;
    }

    # Configuração de status do Nginx para monitoramento
    location /nginx_status {
        stub_status;
        allow 127.0.0.1;
        allow ::1;
        deny all;
    }
}`,
    sslStatus: 'None',
    isEnabled: true
  },
  {
    id: 'nginx-api',
    name: 'api.web-sentinel.com',
    content: `upstream fastapi_backend {
    server 127.0.0.1:8000 max_fails=3 fail_timeout=10s;
    keepalive 32;
}

server {
    listen 80;
    server_name api.web-sentinel.com;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name api.web-sentinel.com;

    # SSL Let's Encrypt (Expirando em breve!)
    ssl_certificate /etc/letsencrypt/live/api.web-sentinel.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/api.web-sentinel.com/privkey.pem;

    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers 'ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256';

    # Proxy para FastAPI Backend
    location / {
        proxy_pass http://fastapi_backend;
        proxy_http_version 1.1;
        
        # Headers para WebSocket e conexões persistentes
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        
        # timeouts
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;
    }
}`,
    sslStatus: 'Expiring',
    sslExpiryDate: '2026-07-22',
    isEnabled: true
  },
  {
    id: 'nginx-app',
    name: 'app.web-sentinel.com',
    content: `server {
    listen 80;
    server_name app.web-sentinel.com;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name app.web-sentinel.com;

    root /var/www/web-sentinel-app/dist;
    index index.html;

    ssl_certificate /etc/letsencrypt/live/app.web-sentinel.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/app.web-sentinel.com/privkey.pem;

    ssl_protocols TLSv1.2 TLSv1.3;

    # SPA Fallback router
    location / {
        try_files $uri $uri/ /index.html;
    }

    # Gzip compressão para performance SPA
    gzip on;
    gzip_vary on;
    gzip_min_length 10240;
    gzip_proxied expired no-cache no-store private auth;
    gzip_types text/plain text/css text/xml text/javascript application/javascript application/x-javascript application/xml;
    gzip_disable "MSIE [1-6]\\.";
}`,
    sslStatus: 'Active',
    sslExpiryDate: '2026-09-30',
    isEnabled: false
  }
];
