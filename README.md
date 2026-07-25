# 🛡️ Web-Sentinel Watchdog

<p align="center">
  <img src="https://img.shields.io/badge/React-19.0-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5.8-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/FastAPI-0.111-009688?style=for-the-badge&logo=fastapi&logoColor=white" alt="FastAPI" />
  <img src="https://img.shields.io/badge/Python-3.11-3776AB?style=for-the-badge&logo=python&logoColor=white" alt="Python" />
  <img src="https://img.shields.io/badge/Docker-Containerized-2496ED?style=for-the-badge&logo=docker&logoColor=white" alt="Docker" />
  <img src="https://img.shields.io/badge/Nginx-Reverse_Proxy-009639?style=for-the-badge&logo=nginx&logoColor=white" alt="Nginx" />
  <img src="https://img.shields.io/badge/TailwindCSS-v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="TailwindCSS" />
</p>

> **Web-Sentinel Watchdog** é uma plataforma full-stack de monitoramento e gestão em tempo real para servidores VPS Linux (Ubuntu), infraestrutura Docker e servidores Web Nginx. Ele une métricas de hardware ao vivo, gerenciamento de contêineres, editor visual de Virtual Hosts com validação de sintaxe e terminal web interativo direto no navegador.

---

## 🎯 Destaques do Projeto

- ⚡ **Métricas de Hardware em Tempo Real**: Telemetria direta via `psutil` (Uso de CPU %, Histórico gráfico, Temperatura do processador, Quantidade de vCPUs dinâmicas, Uso de RAM em GB, Espaço em Disco livre/utilizado e tráfego I/O de Rede).
- 🐳 **Gerenciador de Contêineres Docker**: Controle de ciclo de vida (`start`, `stop`, `restart`) diretamente via API conectada ao socket Unix do Docker (`/var/run/docker.sock`), com leitura de consumo de CPU/RAM por contêiner e visualização de logs.
- ⚙️ **Editor Visual de Nginx Virtual Hosts**:
  - Leitura e edição ao vivo dos arquivos `.conf` em diretórios customizados (ex: `/home/ubuntu/nginx-sites`).
  - **Validação com Rollback Automático**: Executa `nginx -t` antes de aplicar. Em caso de erro de sintaxe, o sistema bloqueia a recarga, restaura o backup anterior e exibe o log de erro detalhado.
  - Recarga graciosa via `systemctl reload nginx`.
- 🖥️ **Terminal Web Interativo & System Journal**:
  - Execução de comandos `bash` nativos da VPS hospedeira com isolamento de namespace via `nsenter`.
  - Visualização ao vivo dos logs de sistema (`journalctl`) da VPS.
- 🌐 **Monitoramento Ativo de Websites (Uptime & Latência)**:
  - Checagem automática via navegador de disponibilidade (HTTP Ping) de sites cadastrados com histórico visual de latência (ms) e persistência local.
- 🔒 **Camada de Segurança Nginx Basic Auth**:
  - Proteção de acesso com restrição HTTP Basic Auth criptografada em MD5 (`.htpasswd`), impedindo acesso não autorizado.

---

## 🏗️ Arquitetura do Sistema

```
 ┌─────────────────────────────────────────────────────────────┐
 │                     Navegador (Usuário)                      │
 └──────────────────────────────┬──────────────────────────────┘
                                │ HTTP / HTTPS (Basic Auth)
                                ▼
 ┌─────────────────────────────────────────────────────────────┐
 │                      Nginx Host (VPS)                       │
 │  - Serve o Frontend React estático (dist/)                  │
 │  - Proxy Reverso: /api  ───► 127.0.0.1:8001 (Backend)       │
 └──────────────────────────────┬──────────────────────────────┘
                                │
                                ▼
 ┌─────────────────────────────────────────────────────────────┐
 │           Contêiner Docker Backend (FastAPI App)            │
 │   - Execution Namespace: nsenter -t 1 -m -u -i -n -p        │
 │   - Access: /var/run/docker.sock & Host Mount Folders       │
 └──────┬───────────────────────┬───────────────────────┬──────┘
        │                       │                       │
        ▼                       ▼                       ▼
 ┌──────────────┐       ┌──────────────┐       ┌──────────────┐
 │   psutil     │       │ Docker Daemon│       │ Host Nginx / │
 │ Hardware Stats       │ CLI Container│       │ systemctl /  │
 │ (CPU,RAM,Disk)       │ Management   │       │  journalctl  │
 └──────────────┘       └──────────────┘       └──────────────┘
```

---

## 🛠️ Tecnologias Utilizadas

### **Frontend**
- **React 19** com **TypeScript**
- **Vite 6** (Build tool e Dev Server)
- **TailwindCSS v4** (Design Responsivo e Estilização Dark Theme)
- **Lucide React** (Ícones da Interface)

### **Backend & Infraestrutura**
- **Python 3.11** + **FastAPI**
- **Uvicorn** (ASGI Web Server)
- **psutil** (Extração de métricas de Hardware)
- **Pydantic** (Validação de Dados)
- **Docker** & **Docker Compose**
- **Nginx** (Reverse Proxy & HTTP Basic Authentication)
- **nsenter** (Execução de comandos no Namespace do Host Ubuntu)

---

## 📁 Estrutura do Repositório

```text
web-sentinel-watchdog/
├── backend/
│   ├── Dockerfile             # Containerização do serviço FastAPI (Python 3.11)
│   ├── docker-compose.yml     # Compose configurado com privileged: true e network: host
│   ├── main.py                # Endpoints REST (Stats, Docker CLI, Nginx Editor, Terminal)
│   └── requirements.txt       # Dependências Python (fastapi, uvicorn, psutil, pydantic)
├── src/
│   ├── services/
│   │   └── api.ts             # Cliente HTTP em Fetch API tipado
│   ├── App.tsx                # Componente principal e estado global da aplicação
│   ├── mockData.ts            # Estruturas de dados e fallbacks
│   └── types.ts               # Interfaces TypeScript (VPSMetrics, DockerContainer, etc)
├── index.html                 # Ponto de entrada do Frontend React
├── package.json               # Dependências do Node.js
├── vite.config.ts             # Configurações do Vite
├── Dockerfile                 # Multi-stage Dockerfile para build do frontend
└── README.md                  # Documentação do Projeto
```

---

## 🚀 Como Rodar o Projeto

### Pró-requisitos
- **Node.js** (v18+)
- **Python** (v3.11+)
- **Docker** & **Docker Compose** (para ambiente de produção na VPS)

---

### 1️⃣ Desenvolvimento Local (Frontend)

Para testar a interface do usuário em ambiente de desenvolvimento:

```bash
# Clone o repositório
git clone https://github.com/SEU_USUARIO/web-sentinel-watchdog.git
cd web-sentinel-watchdog

# Instale as dependências do Node
npm install

# Inicie o servidor de desenvolvimento Vite
npm run dev
```

Acesse a interface em `http://localhost:3000`.

---

### 2️⃣ Executando o Backend (FastAPI)

```bash
# Entre na pasta do backend
cd backend

# Crie e ative um ambiente virtual Python
python -m venv venv
# No Linux/macOS:
source venv/bin/activate
# No Windows (PowerShell):
.\venv\Scripts\Activate.ps1

# Instale as dependências
pip install -r requirements.txt

# Inicie o servidor Uvicorn na porta 8001
uvicorn main:app --host 0.0.0.0 --port 8001 --reload
```

A documentação interativa da API ficará disponível em `http://localhost:8001/docs`.

---

### 3️⃣ Deploy em Produção na VPS (Docker Compose)

No seu servidor VPS Linux (Ubuntu):

1. **Compilar os arquivos do Frontend**:
   ```bash
   npm run build
   ```
   *Os arquivos estáticos serão gerados na pasta `dist/`.*

2. **Subir o Backend via Docker Compose**:
   ```bash
   cd backend
   docker compose up -d --build
   ```

3. **Configuração do Nginx Host (`/etc/nginx/sites-available/vps.conf`)**:
   ```nginx
   server {
       listen 80;
       server_name seu-dominio-vps.com;

       # Proteção por Senha (Basic Auth)
       auth_basic "Área Restrita - Web Sentinel";
       auth_basic_user_file /home/ubuntu/nginx-sites/.htpasswd;

       # Frontend estático
       location / {
           root /var/www/web-sentinel;
           index index.html;
           try_files $uri $uri/ /index.html;
       }

       # Proxy reverso para a API FastAPI
       location /api {
           proxy_pass http://127.0.0.1:8001;
           proxy_set_header Host $host;
           proxy_set_header X-Real-IP $remote_addr;
       }
   }
   ```

---

## 📄 Licença

Este projeto é disponibilizado sob a licença **MIT**. Veja o arquivo `LICENSE` para mais detalhes.
