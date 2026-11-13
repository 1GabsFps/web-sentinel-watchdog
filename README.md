# Web-Sentinel Watchdog (v2.0)

<p align="center">
  <img src="https://img.shields.io/badge/React-19.0-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5.8-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/FastAPI-0.115-009688?style=for-the-badge&logo=fastapi&logoColor=white" alt="FastAPI" />
  <img src="https://img.shields.io/badge/Python-3.11-3776AB?style=for-the-badge&logo=python&logoColor=white" alt="Python" />
  <img src="https://img.shields.io/badge/Docker-Containerized-2496ED?style=for-the-badge&logo=docker&logoColor=white" alt="Docker" />
  <img src="https://img.shields.io/badge/Nginx-Reverse_Proxy-009639?style=for-the-badge&logo=nginx&logoColor=white" alt="Nginx" />
  <img src="https://img.shields.io/badge/TailwindCSS-v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="TailwindCSS" />
</p>

> **Web-Sentinel Watchdog** é uma estação de controle e telemetria full-stack em tempo real para servidores VPS Linux (Ubuntu), contêineres Docker, serviços Systemd e proxy reverso Nginx. Combina painel de métricas de hardware, monitoramento ativo de endpoints com persistência em disco, editor visual de Virtual Hosts com validação e rollback, console PTY via WebSocket (`xterm.js`) e gerenciador de arquivos seguro.

---

## 🎯 Funcionalidades Principais

- ⚡ **Métricas de Hardware em Tempo Real**: Telemetria via `psutil` não-bloqueante (CPU %, histórico com sparklines, vCPUs, RAM em GB, uso de disco e I/O de rede RX/TX) mais contagem otimizada de contêineres.
- 🌐 **Watcher Persistente (HTTP Ping Server-Side)**:
  - Monitoramento paralelo em background (`asyncio` / threadpool) dos endpoints cadastrados com histórico de latência (ms) e percentual de uptime real.
  - Persistência atômica em arquivo JSON montado em volume Docker (`/app/data/watcher_sites.json`), evitando perda ao limpar cache/navegador.
  - Proteção anti-SSRF que bloqueia alvos loopback/privados/link-local no cadastro de URLs.
- 🐳 **Docker Manager**: Controle de ciclo de vida (`start`, `stop`, `restart`, `delete`) via `/var/run/docker.sock`, com cache curto de telemetria e console de logs em tempo real.
- ⚙️ **Nginx VHosts Editor**:
  - Editor com destaque de sintaxe, visualização dividida (`split`) e leitura do `/var/log/nginx/error.log`.
  - Validação atômica via `nginx -t` antes do `systemctl reload nginx`, salvando backups temporários fora da pasta monitorada pelo Nginx para nunca quebrar o servidor.
- 🖥️ **Terminal PTY Interativo (`xterm.js`), Systemd, Journal & Arquivos**:
  - Shell Bash PTY interativo sobre WebSocket (`/api/terminal/ws`) com redimensionamento dinâmico.
  - Visualizador filtrável do `journalctl` e gerenciador de serviços `systemd` com consulta em lote (`systemctl show`) e proteção contra desligamento do Nginx.
  - Gerenciador e editor de arquivos restrito ao diretório home, com bloqueio explícito de credenciais, chaves SSH, arquivos `.htpasswd` e `.env`.

---

## 🔒 Arquitetura & Blindagem de Segurança

```text
  Navegador (HTTPS + Basic Auth + Headers de Segurança)
           │
           ▼
  Nginx Host (Rate Limit + Proxy Reverso + X-Sentinel-Internal-Token)
           │  proxy_pass http://127.0.0.1:8001
           ▼
  Backend FastAPI (uvicorn --host 127.0.0.1 --port 8001)
   ├── Middleware Loopback + Token Interno obrigatório em /api/*
   ├── Validação estrita de CORS e Origin em WebSocket
   ├── Bloqueio de SSRF no Watcher & Traversal/Segredos no File Manager
   └── Integração Host via Docker Socket + nsenter controlado
```

### Controles de Segurança Aplicados
1. **Bind Estrito em Loopback**: O servidor Uvicorn escuta exclusivamente em `127.0.0.1:8001`, inacessível diretamente pela rede externa.
2. **Token Interno (`SENTINEL_INTERNAL_TOKEN`)**: Middleware exige o cabeçalho `X-Sentinel-Internal-Token` (injetado pelo Nginx após a autenticação `auth_basic`) em todas as rotas administrativas e WebSockets.
3. **CORS e WebSocket Origin Restritos**: Lista explícita via `ALLOWED_ORIGINS` sem wildcard `*`.
4. **Higienização do File Manager & Nginx Backups**: Caminhos contendo `.ssh`, `.htpasswd`, `.env`, chaves privadas e arquivos do próprio diretório de tokens são bloqueados com HTTP `403`, e backups do editor Nginx são gravados apenas em `/tmp`.
5. **Endpoint Público Controlado**: `/api/public/status` expõe somente resumo sanitizado (CPU %, RAM %, uptime e flag TLS) para widgets externos.

---

## 📁 Estrutura do Repositório

```text
web-sentinel-watchdog/
├── backend/
│   ├── Dockerfile             # Imagem Python 3.11 com bind estrito em 127.0.0.1:8001
│   ├── docker-compose.yml     # Serviço backend com volume persistente ./data:/app/data
│   ├── main.py                # API FastAPI modular + Watcher + PTY WebSocket + Segurança
│   └── requirements.txt       # Dependências Python
├── src/
│   ├── components/
│   │   ├── layout/            # Navbar, DockNav
│   │   ├── modules/
│   │   │   ├── docker/        # DockerView, ContainerCard, ContainerLogsModal
│   │   │   ├── metrics/       # MetricsView, HardwareGauges, WebsiteMonitor
│   │   │   ├── nginx/         # NginxView, NginxEditor, NginxErrorLogsModal
│   │   │   └── terminal/      # TerminalView, InteractiveTerminal, SystemJournal, SystemdServices, FileManager
│   │   └── ui/                # SpotlightCard, ShinyText, DecryptedText, Dock, Sparkline
│   ├── services/api.ts        # Cliente HTTP tipado
│   ├── App.tsx                # Estado global, polling e integração Watcher
│   ├── mockData.ts            # Fallbacks para desenvolvimento offline
│   └── types.ts               # Interfaces TypeScript
├── .env.example               # Template de variáveis de ambiente
├── docker-compose.yml         # Stack completa para ambiente containerizado
├── nginx.conf                 # Configuração Nginx para build containerizado
└── package.json               # Dependências React 19, Vite 6, TailwindCSS v4 e xterm.js
```

---

## 🚀 Como Executar

### Pré-requisitos
- **Node.js** (v20+)
- **Python** (v3.11+)
- **Docker** e **Docker Compose** (recomendado em produção)

### 1️⃣ Desenvolvimento Local (Frontend)

```bash
git clone https://github.com/1GabsFps/web-sentinel-watchdog.git
cd web-sentinel-watchdog
npm install
npm run dev
```

Interface disponível em `http://localhost:3000`.

### 2️⃣ Backend em Desenvolvimento Local

```bash
cd backend
python -m venv venv
source venv/bin/activate  # Linux/macOS
# .\venv\Scripts\Activate.ps1  # Windows PowerShell
pip install -r requirements.txt
uvicorn main:app --host 127.0.0.1 --port 8001 --reload
```

### 3️⃣ Deploy em Produção (VPS)

1. Copie `.env.example` para `backend/.env` e defina um segredo forte em `SENTINEL_INTERNAL_TOKEN` (ex: `openssl rand -hex 32`) e os domínios permitidos em `ALLOWED_ORIGINS`.
2. Compile o frontend (`npm run build`) e publique os arquivos estáticos de `dist/` via releases atômicas.
3. Suba o backend em `backend/`:
   ```bash
   docker compose up -d --build
   ```
4. No Virtual Host HTTPS do Nginx na VPS, configure `auth_basic`, headers de segurança (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`), `limit_req_zone` e injete o cabeçalho `X-Sentinel-Internal-Token` apenas dentro do bloco `location /api`:
   ```nginx
   location /api {
       limit_req zone=sentinel_limit burst=30 nodelay;
       proxy_pass http://127.0.0.1:8001;
       proxy_http_version 1.1;
       proxy_set_header Upgrade $http_upgrade;
       proxy_set_header Connection "upgrade";
       proxy_set_header Host $host;
       proxy_set_header X-Real-IP $remote_addr;
       proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
       proxy_set_header X-Forwarded-Proto $scheme;
       proxy_set_header X-Sentinel-Internal-Token "SEU_TOKEN_SECRETO_AQUI";
   }
   ```

---

## 📄 Licença

Este projeto é disponibilizado sob a licença **MIT**.
