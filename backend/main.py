import asyncio
import hashlib
import hmac
import ipaddress
import json
import os
import shutil
import socket
import ssl
import subprocess
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from contextlib import asynccontextmanager
from typing import Any, Dict, List, Optional

import psutil
from fastapi import FastAPI, HTTPException, Request, WebSocket
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel

try:
    import fcntl
    import pty
    import struct
    import termios

    HAS_PTY = True
except ImportError:
    HAS_PTY = False

RUNNING_IN_DOCKER = os.getenv("RUNNING_IN_DOCKER", "false").lower() == "true"
SENTINEL_INTERNAL_TOKEN = os.getenv("SENTINEL_INTERNAL_TOKEN", "").strip()
ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "ALLOWED_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000"
    ).split(",")
    if origin.strip()
]

# Warm up psutil CPU delta baseline at import time (non-blocking reads afterwards)
psutil.cpu_percent(interval=None)

# Nginx paths - fallbacks to local directory if not running on Ubuntu with Nginx installed
NGINX_CONFIG_DIR = os.getenv("NGINX_CONFIG_DIR", "/etc/nginx/sites-available")
NGINX_AVAILABLE_DIR = NGINX_CONFIG_DIR
NGINX_ENABLED_DIR = "/etc/nginx/sites-enabled"
NGINX_BACKUP_DIR = "/tmp/sentinel-nginx-backups"

if not os.path.exists(NGINX_AVAILABLE_DIR):
    NGINX_AVAILABLE_DIR = "./nginx/sites-available"
    NGINX_ENABLED_DIR = "./nginx/sites-enabled"
    NGINX_BACKUP_DIR = "./nginx/backups"
    os.makedirs(NGINX_AVAILABLE_DIR, exist_ok=True)
    os.makedirs(NGINX_ENABLED_DIR, exist_ok=True)
    if not os.listdir(NGINX_AVAILABLE_DIR):
        with open(os.path.join(NGINX_AVAILABLE_DIR, "example.conf"), "w", encoding="utf-8") as f:
            f.write(
                "server {\n    listen 80;\n    server_name example.com;\n    location / {\n        root /var/www/html;\n    }\n}"
            )

os.makedirs(NGINX_BACKUP_DIR, exist_ok=True)

# Watcher persistence file
WATCHER_DATA_FILE = os.getenv(
    "WATCHER_DATA_FILE",
    "/app/data/watcher_sites.json" if RUNNING_IN_DOCKER else "./data/watcher_sites.json",
)
_WATCHER_LOCK = threading.Lock()

# In-memory history cache for metrics
MAX_HISTORY_LEN = 10
cpu_history: List[int] = [0] * MAX_HISTORY_LEN
ram_history: List[int] = [0] * MAX_HISTORY_LEN

# Caches for expensive host queries
_DOCKER_CACHE: Dict[str, Any] = {"ts": 0.0, "data": [], "lock": threading.Lock()}
_DOCKER_CACHE_TTL = 5.0
_SSL_CACHE: Dict[str, tuple[float, Optional[str]]] = {}
_PUBLIC_STATUS_CACHE: Dict[str, Any] = {"ts": 0.0, "data": None}


def verify_internal_request(client_host: Optional[str], token_header: Optional[str]) -> bool:
    """Validates loopback source (in production Docker) and shared internal proxy token."""
    if RUNNING_IN_DOCKER and client_host not in ("127.0.0.1", "::1", "localhost"):
        return False
    if SENTINEL_INTERNAL_TOKEN:
        if not token_header or not hmac.compare_digest(token_header, SENTINEL_INTERNAL_TOKEN):
            return False
    return True


def _fetch_containers_sync() -> List[Dict[str, Any]]:
    containers: List[Dict[str, Any]] = []
    try:
        cmd = [
            "docker",
            "ps",
            "-a",
            "--format",
            "{{.ID}}\t{{.Names}}\t{{.Image}}\t{{.State}}\t{{.Status}}\t{{.Ports}}",
        ]
        result = subprocess.run(
            cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, check=True, timeout=4
        )
        lines = result.stdout.strip().split("\n")

        stats: Dict[str, Dict[str, Any]] = {}
        try:
            stats_cmd = [
                "docker",
                "stats",
                "--no-stream",
                "--format",
                "{{.ID}}\t{{.CPUPerc}}\t{{.MemUsage}}",
            ]
            stats_result = subprocess.run(
                stats_cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, timeout=3
            )
            for s_line in stats_result.stdout.strip().split("\n"):
                if not s_line:
                    continue
                s_parts = s_line.split("\t")
                if len(s_parts) >= 3:
                    cid, cpu_p, mem_u = s_parts[0], s_parts[1], s_parts[2]
                    cpu_val = float(cpu_p.replace("%", "").strip()) if "%" in cpu_p else 0.0

                    ram_val = 0.0
                    ram_limit_val = 512.0
                    if " / " in mem_u:
                        used, limit = mem_u.split(" / ", 1)

                        def parse_bytes(s: str) -> float:
                            s = s.lower().strip()
                            if "gib" in s or "gb" in s:
                                return float(s.replace("gib", "").replace("gb", "").strip()) * 1024
                            if "mib" in s or "mb" in s:
                                return float(s.replace("mib", "").replace("mb", "").strip())
                            if "kib" in s or "kb" in s:
                                return float(s.replace("kib", "").replace("kb", "").strip()) / 1024
                            return 0.0

                        ram_val = parse_bytes(used)
                        ram_limit_val = parse_bytes(limit)

                    stats[cid] = {
                        "cpu": cpu_val,
                        "ram": round(ram_val, 1),
                        "ramLimit": round(ram_limit_val, 0),
                    }
        except Exception:
            pass

        for line in lines:
            if not line:
                continue
            parts = line.split("\t")
            if len(parts) >= 5:
                cid, name, image, state, status = (
                    parts[0],
                    parts[1],
                    parts[2],
                    parts[3],
                    parts[4],
                )
                ports = parts[5] if len(parts) > 5 else ""
                state_lower = state.lower()
                mapped_status = (
                    "Running"
                    if state_lower == "running"
                    else ("Stopped" if state_lower in ["exited", "stopped", "paused"] else "Exited")
                )
                container_stats = stats.get(
                    cid, stats.get(name, {"cpu": 0.0, "ram": 0.0, "ramLimit": 0.0})
                )
                containers.append(
                    {
                        "id": cid,
                        "name": name,
                        "image": image,
                        "status": mapped_status,
                        "cpu": container_stats["cpu"],
                        "ram": container_stats["ram"],
                        "ramLimit": container_stats["ramLimit"],
                        "uptime": status,
                        "ports": ports,
                    }
                )
    except Exception as e:
        print(f"Docker query failed: {e}")

    return containers


def get_cached_containers(force: bool = False) -> List[Dict[str, Any]]:
    now = time.monotonic()
    if not force and (now - _DOCKER_CACHE["ts"]) < _DOCKER_CACHE_TTL:
        return _DOCKER_CACHE["data"]

    with _DOCKER_CACHE["lock"]:
        now = time.monotonic()
        if not force and (now - _DOCKER_CACHE["ts"]) < _DOCKER_CACHE_TTL:
            return _DOCKER_CACHE["data"]
        data = _fetch_containers_sync()
        _DOCKER_CACHE["data"] = data
        _DOCKER_CACHE["ts"] = time.monotonic()
        return data


def invalidate_docker_cache() -> None:
    _DOCKER_CACHE["ts"] = 0.0


# --- Watcher Persistence & Real HTTP Ping ---

DEFAULT_WATCHER_SITES: List[Dict[str, Any]] = [
    {
        "id": "site-example",
        "name": "Example Endpoint",
        "url": "https://example.com",
        "status": "Online",
        "statusCode": 200,
        "uptime": 100.0,
        "responseTime": 0,
        "history": [],
        "totalChecks": 0,
        "okChecks": 0,
        "lastChecked": "Aguardando checagem",
    }
]


def _load_watcher_sites() -> List[Dict[str, Any]]:
    with _WATCHER_LOCK:
        os.makedirs(os.path.dirname(os.path.abspath(WATCHER_DATA_FILE)), exist_ok=True)
        if not os.path.exists(WATCHER_DATA_FILE):
            _save_watcher_sites_unlocked(DEFAULT_WATCHER_SITES)
            return list(DEFAULT_WATCHER_SITES)
        try:
            with open(WATCHER_DATA_FILE, "r", encoding="utf-8") as f:
                data = json.load(f)
                return data if isinstance(data, list) else []
        except Exception:
            return []


def _save_watcher_sites_unlocked(sites: List[Dict[str, Any]]) -> None:
    os.makedirs(os.path.dirname(os.path.abspath(WATCHER_DATA_FILE)), exist_ok=True)
    tmp_path = WATCHER_DATA_FILE + ".tmp"
    with open(tmp_path, "w", encoding="utf-8") as f:
        json.dump(sites, f, ensure_ascii=False, indent=2)
    os.replace(tmp_path, WATCHER_DATA_FILE)


def _save_watcher_sites(sites: List[Dict[str, Any]]) -> None:
    with _WATCHER_LOCK:
        _save_watcher_sites_unlocked(sites)


def validate_watcher_url(raw_url: str) -> str:
    """Validates URL scheme and blocks SSRF targets (private, loopback, link-local, metadata IPs)."""
    clean = raw_url.strip()
    if not clean:
        raise HTTPException(status_code=400, detail="URL não pode ser vazia.")
    if not clean.lower().startswith(("http://", "https://")):
        clean = f"https://{clean}"

    parsed = urllib.parse.urlparse(clean)
    if parsed.scheme not in ("http", "https") or not parsed.hostname:
        raise HTTPException(status_code=400, detail="URL inválida. Use http:// ou https://.")

    hostname = parsed.hostname
    if hostname.lower() in ("localhost", "ip6-localhost"):
        raise HTTPException(status_code=400, detail="Host local não é permitido no Watcher.")

    try:
        addr_info = socket.getaddrinfo(hostname, parsed.port or (443 if parsed.scheme == "https" else 80))
    except socket.gaierror:
        raise HTTPException(status_code=400, detail=f"Não foi possível resolver o DNS de '{hostname}'.")

    for item in addr_info:
        ip_str = item[4][0]
        try:
            ip_obj = ipaddress.ip_address(ip_str)
            if (
                ip_obj.is_private
                or ip_obj.is_loopback
                or ip_obj.is_link_local
                or ip_obj.is_multicast
                or ip_obj.is_reserved
                or ip_obj.is_unspecified
            ):
                raise HTTPException(
                    status_code=400,
                    detail="URL bloqueada: endereços privados, loopback ou metadata não são permitidos.",
                )
        except ValueError:
            raise HTTPException(status_code=400, detail="Endereço IP inválido.")

    return clean


def ping_site_sync(site: Dict[str, Any]) -> Dict[str, Any]:
    """Performs a real HTTP GET ping from the VPS and updates latency/uptime history."""
    url = site["url"]
    start = time.perf_counter()
    is_online = False
    status_code = 0

    req = urllib.request.Request(
        url,
        method="GET",
        headers={"User-Agent": "Web-Sentinel-Watchdog/2.0"},
    )
    ctx = ssl.create_default_context()

    try:
        with urllib.request.urlopen(req, timeout=5, context=ctx) as resp:
            status_code = int(getattr(resp, "status", 200))
            is_online = 200 <= status_code < 500
    except urllib.error.HTTPError as e:
        # 401/403/404 mean the web server is up and responding (e.g. Basic Auth protected endpoints)
        status_code = int(e.code)
        is_online = 200 <= status_code < 500
    except Exception:
        is_online = False
        status_code = 0

    elapsed_ms = max(1, int(round((time.perf_counter() - start) * 1000))) if is_online else 0
    history = list(site.get("history") or [])
    history = (history + [elapsed_ms])[-10:]

    total_checks = int(site.get("totalChecks", 0)) + 1
    ok_checks = int(site.get("okChecks", 0)) + (1 if is_online else 0)
    uptime_pct = round((ok_checks / total_checks) * 100.0, 2) if total_checks > 0 else 100.0
    checked_at = time.strftime("%H:%M:%S")

    return {
        **site,
        "status": "Online" if is_online else "Offline",
        "statusCode": status_code,
        "responseTime": elapsed_ms,
        "history": history,
        "totalChecks": total_checks,
        "okChecks": ok_checks,
        "uptime": uptime_pct,
        "lastChecked": checked_at,
    }


def check_all_watcher_sites_sync() -> List[Dict[str, Any]]:
    sites = _load_watcher_sites()
    if not sites:
        return []
    with ThreadPoolExecutor(max_workers=min(8, len(sites))) as executor:
        updated = list(executor.map(ping_site_sync, sites))
    _save_watcher_sites(updated)
    return updated


async def _background_monitor_loop() -> None:
    while True:
        try:
            await asyncio.to_thread(get_cached_containers, True)
            await asyncio.to_thread(check_all_watcher_sites_sync)
        except Exception as e:
            print(f"Background monitor error: {e}")
        await asyncio.sleep(30)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    task = asyncio.create_task(_background_monitor_loop())
    try:
        yield
    finally:
        task.cancel()
        try:
            await task
        except asyncio.CancelledError:
            pass


app = FastAPI(
    title="Web-Sentinel Watchdog Backend",
    description="Real production API for monitoring Ubuntu VPS, Docker containers, and Nginx configurations.",
    lifespan=lifespan,
)


@app.middleware("http")
async def internal_security_middleware(request: Request, call_next):
    path = request.url.path
    if request.method != "OPTIONS" and path.startswith("/api") and path != "/api/public/status":
        client_host = request.client.host if request.client else None
        token_header = request.headers.get("x-sentinel-internal-token")
        if not verify_internal_request(client_host, token_header):
            return JSONResponse(status_code=403, content={"detail": "Acesso negado."})
    return await call_next(request)


app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)


class NetworkTracker:
    """Tracks network I/O stats to calculate download/upload speed in MB/s."""

    def __init__(self):
        self.last_time = time.time()
        try:
            io = psutil.net_io_counters()
            self.last_bytes_recv = io.bytes_recv
            self.last_bytes_sent = io.bytes_sent
        except Exception:
            self.last_bytes_recv = 0
            self.last_bytes_sent = 0

    def get_rates(self) -> Dict[str, float]:
        now = time.time()
        dt = now - self.last_time
        if dt <= 0:
            dt = 1.0

        try:
            io = psutil.net_io_counters()
            bytes_recv = io.bytes_recv
            bytes_sent = io.bytes_sent
        except Exception:
            return {"download": 0.0, "upload": 0.0, "totalRx": 0.0, "totalTx": 0.0}

        download_speed = ((bytes_recv - self.last_bytes_recv) / dt) / (1024 * 1024)
        upload_speed = ((bytes_sent - self.last_bytes_sent) / dt) / (1024 * 1024)

        self.last_time = now
        self.last_bytes_recv = bytes_recv
        self.last_bytes_sent = bytes_sent

        return {
            "download": round(max(0.0, download_speed), 1),
            "upload": round(max(0.0, upload_speed), 1),
            "totalRx": round(bytes_recv / (1024 * 1024 * 1024), 2),
            "totalTx": round(bytes_sent / (1024 * 1024 * 1024), 2),
        }


net_tracker = NetworkTracker()


def get_cpu_temperature() -> Optional[float]:
    """Reads VPS hardware thermal zone to obtain real temperature."""
    try:
        if os.path.exists("/sys/class/thermal/thermal_zone0/temp"):
            with open("/sys/class/thermal/thermal_zone0/temp", "r", encoding="utf-8") as f:
                temp_raw = f.read().strip()
                return round(float(temp_raw) / 1000.0, 1)
    except Exception:
        pass

    try:
        temps = psutil.sensors_temperatures()
        if "coretemp" in temps:
            return temps["coretemp"][0].current
        if len(temps) > 0:
            first_sensor = list(temps.values())[0]
            if len(first_sensor) > 0:
                return first_sensor[0].current
    except Exception:
        pass

    return None


# --- API Endpoints ---


@app.get("/api/system/stats")
def get_system_stats():
    """GET /api/system/stats - Returns real CPU, RAM, Disk, Network stats and cached container count."""
    global cpu_history, ram_history

    cpu_percent = int(psutil.cpu_percent(interval=None))
    cpu_history = cpu_history[1:] + [cpu_percent]
    cpu_temp = get_cpu_temperature()

    ram = psutil.virtual_memory()
    ram_used_gb = round(ram.used / (1024 * 1024 * 1024), 2)
    ram_total_gb = round(ram.total / (1024 * 1024 * 1024), 2)
    ram_percent = int(ram.percent)
    ram_history = ram_history[1:] + [ram_percent]

    disk = psutil.disk_usage("/")
    disk_used_gb = round(disk.used / (1024 * 1024 * 1024), 2)
    disk_total_gb = round(disk.total / (1024 * 1024 * 1024), 2)
    disk_free_gb = round(disk.free / (1024 * 1024 * 1024), 2)

    net_stats = net_tracker.get_rates()
    cached_containers = _DOCKER_CACHE.get("data") or []

    return {
        "cpu": {
            "usage": cpu_percent,
            "history": cpu_history,
            "temp": cpu_temp,
            "cores": psutil.cpu_count(logical=True),
        },
        "ram": {
            "used": ram_used_gb,
            "total": ram_total_gb,
            "history": ram_history,
        },
        "disk": {
            "used": disk_used_gb,
            "total": disk_total_gb,
            "free": disk_free_gb,
        },
        "network": net_stats,
        "nginxConfigDir": NGINX_AVAILABLE_DIR,
        "containerCount": len(cached_containers),
    }


# --- Watcher Endpoints ---


class CreateSitePayload(BaseModel):
    name: str
    url: str


@app.get("/api/watcher/sites")
def get_watcher_sites():
    """GET /api/watcher/sites - Returns persisted Watcher websites."""
    return _load_watcher_sites()


@app.post("/api/watcher/sites")
def add_watcher_site(payload: CreateSitePayload):
    """POST /api/watcher/sites - Validates, performs initial HTTP ping, and persists a new website."""
    clean_name = payload.name.strip()
    if not clean_name:
        raise HTTPException(status_code=400, detail="Nome do website é obrigatório.")

    safe_url = validate_watcher_url(payload.url)

    sites = _load_watcher_sites()
    for existing in sites:
        if existing.get("url", "").rstrip("/").lower() == safe_url.rstrip("/").lower():
            raise HTTPException(status_code=400, detail="Este endpoint já está cadastrado no Watcher.")

    new_site = {
        "id": f"site-{int(time.time() * 1000)}-{hashlib.md5(safe_url.encode()).hexdigest()[:6]}",
        "name": clean_name,
        "url": safe_url,
        "status": "Online",
        "statusCode": 0,
        "uptime": 100.0,
        "responseTime": 0,
        "history": [],
        "totalChecks": 0,
        "okChecks": 0,
        "lastChecked": "Verificando...",
    }
    checked_site = ping_site_sync(new_site)
    sites.append(checked_site)
    _save_watcher_sites(sites)
    return checked_site


@app.delete("/api/watcher/sites/{site_id}")
def delete_watcher_site(site_id: str):
    """DELETE /api/watcher/sites/{site_id} - Removes a website from the persisted Watcher list."""
    sites = _load_watcher_sites()
    remaining = [s for s in sites if s.get("id") != site_id]
    if len(remaining) == len(sites):
        raise HTTPException(status_code=404, detail="Website não encontrado no Watcher.")
    _save_watcher_sites(remaining)
    return {"success": True, "id": site_id}


@app.post("/api/watcher/check")
def trigger_watcher_check():
    """POST /api/watcher/check - Runs parallel HTTP checks on all persisted websites."""
    return check_all_watcher_sites_sync()


# --- Docker Endpoints ---


@app.get("/api/docker/containers")
def get_containers(refresh: bool = False):
    """GET /api/docker/containers - Queries cached Docker containers and resource stats."""
    return get_cached_containers(force=refresh)


@app.post("/api/docker/containers/{name}/{action}")
def post_container_action(name: str, action: str):
    """POST /api/docker/containers/{name}/{action} - Executes start, stop, or restart on Docker container."""
    if action not in ["start", "stop", "restart"]:
        raise HTTPException(status_code=400, detail="Ação inválida. Escolha entre: start, stop, restart.")

    clean_name = os.path.basename(name).strip()
    try:
        cmd = ["docker", action, clean_name]
        result = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, check=True)
        invalidate_docker_cache()
        return {
            "success": True,
            "message": f"Comando '{action}' executado com sucesso no container '{clean_name}'.\n{result.stdout.strip()}",
        }
    except subprocess.CalledProcessError as e:
        error_msg = e.stderr.strip() or str(e)
        raise HTTPException(status_code=500, detail=f"Erro no Docker Daemon: {error_msg}")


@app.delete("/api/docker/containers/{name}")
def delete_container(name: str, force: bool = False):
    """DELETE /api/docker/containers/{name} - Removes a Docker container with optional force flag."""
    clean_name = os.path.basename(name).strip()
    if clean_name in ["web-sentinel-backend", "web-sentinel-backend-backend"]:
        raise HTTPException(
            status_code=400,
            detail="Operação bloqueada: não é permitido excluir o contêiner do próprio painel Web-Sentinel.",
        )

    try:
        cmd = ["docker", "rm"]
        if force:
            cmd.append("-f")
        cmd.append(clean_name)
        result = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, check=True)
        invalidate_docker_cache()
        return {
            "success": True,
            "message": f"Contêiner '{clean_name}' removido com sucesso.\n{result.stdout.strip()}",
        }
    except subprocess.CalledProcessError as e:
        error_msg = e.stderr.strip() or str(e)
        raise HTTPException(status_code=500, detail=f"Erro ao remover contêiner: {error_msg}")


@app.get("/api/docker/containers/{name}/logs")
def get_container_logs(name: str, tail: int = 50):
    """GET /api/docker/containers/{name}/logs - Reads logs of one or all Docker containers in parallel."""
    safe_tail = max(1, min(tail, 500))
    try:
        if name == "all":
            cmd_list = ["docker", "ps", "--format", "{{.Names}}"]
            res_list = subprocess.run(cmd_list, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, check=True)
            active_names = [n.strip() for n in res_list.stdout.strip().split("\n") if n.strip()]

            def read_single(cname: str) -> Optional[str]:
                res_log = subprocess.run(
                    ["docker", "logs", "--tail=15", cname],
                    stdout=subprocess.PIPE,
                    stderr=subprocess.PIPE,
                    text=True,
                    timeout=5,
                )
                log_out = (res_log.stdout + res_log.stderr).strip()
                if log_out:
                    return f"--- Container: {cname} ---\n{log_out}"
                return None

            aggregated_logs: List[str] = []
            if active_names:
                with ThreadPoolExecutor(max_workers=min(6, len(active_names))) as executor:
                    for item in executor.map(read_single, active_names):
                        if item:
                            aggregated_logs.append(item)

            return {"logs": "\n\n".join(aggregated_logs)}

        cname = os.path.basename(name)
        cmd = ["docker", "logs", f"--tail={safe_tail}", cname]
        result = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, timeout=5)
        output = result.stdout + result.stderr
        return {"logs": output.strip()}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erro ao ler logs do container '{name}': {str(e)}")


# --- Nginx Endpoints ---


def _get_ssl_expiry_cached(cert_path: str) -> Optional[str]:
    try:
        mtime = os.path.getmtime(cert_path)
    except OSError:
        return None

    cached = _SSL_CACHE.get(cert_path)
    if cached and cached[0] == mtime:
        return cached[1]

    expiry: Optional[str] = None
    try:
        cert_cmd = ["openssl", "x509", "-enddate", "-noout", "-in", cert_path]
        cert_result = subprocess.run(
            cert_cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, timeout=2
        )
        if cert_result.returncode == 0:
            expiry = cert_result.stdout.strip().replace("notAfter=", "")
    except Exception:
        pass

    _SSL_CACHE[cert_path] = (mtime, expiry)
    return expiry


@app.get("/api/nginx/configs")
def get_nginx_configs():
    """GET /api/nginx/configs - Reads configuration files and caches SSL certificate expiry lookups."""
    configs = []
    if not os.path.exists(NGINX_AVAILABLE_DIR):
        return configs

    try:
        files = sorted(os.listdir(NGINX_AVAILABLE_DIR))
        for fname in files:
            if fname.startswith(".") or fname.endswith((".bak", ".tmp")):
                continue
            fpath = os.path.join(NGINX_AVAILABLE_DIR, fname)
            if os.path.isdir(fpath):
                continue

            with open(fpath, "r", encoding="utf-8", errors="ignore") as f:
                content = f.read()

            if NGINX_CONFIG_DIR == "/etc/nginx/sites-available" or NGINX_CONFIG_DIR.endswith("sites-available"):
                enabled_path = os.path.join(NGINX_ENABLED_DIR, fname)
                is_enabled = os.path.islink(enabled_path) or os.path.exists(enabled_path)
            else:
                is_enabled = True

            fid = "nginx-" + hashlib.md5(fname.encode()).hexdigest()[:8]

            ssl_status = "None"
            ssl_expiry = None
            cert_path = None

            for line in content.split("\n"):
                line_strip = line.strip()
                if line_strip.startswith("ssl_certificate ") and not line_strip.startswith("#"):
                    parts = line_strip.split()
                    if len(parts) >= 2:
                        cert_path = parts[1].replace(";", "").replace('"', "").replace("'", "")
                        break

            if cert_path and os.path.exists(cert_path):
                ssl_status = "Active"
                ssl_expiry = _get_ssl_expiry_cached(cert_path)
            elif "listen 443" in content or "ssl http2" in content:
                ssl_status = "Active"

            configs.append(
                {
                    "id": fid,
                    "name": fname,
                    "content": content,
                    "sslStatus": ssl_status,
                    "sslExpiryDate": ssl_expiry,
                    "isEnabled": is_enabled,
                }
            )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erro ao ler Nginx: {str(e)}")

    return configs


class NginxPayload(BaseModel):
    id: str
    name: str
    content: str


@app.post("/api/nginx/test-and-reload")
def post_nginx_test_and_reload(payload: NginxPayload):
    """
    POST /api/nginx/test-and-reload
    Overwrites the Nginx config file safely, keeping backups outside nginx-sites/, runs 'nginx -t',
    and reloads Nginx on success or restores the backup on failure.
    """
    raw_name = payload.name.strip()
    fname = os.path.basename(raw_name)
    if (
        not fname
        or fname != raw_name
        or fname.startswith(".")
        or fname.endswith((".bak", ".tmp"))
        or "/" in raw_name
        or "\\" in raw_name
    ):
        raise HTTPException(status_code=400, detail="Nome de arquivo Nginx inválido.")

    target_path = os.path.join(NGINX_AVAILABLE_DIR, fname)
    os.makedirs(NGINX_BACKUP_DIR, exist_ok=True)
    backup_path = os.path.join(NGINX_BACKUP_DIR, f"{fname}.bak")
    existed = os.path.exists(target_path)
    old_content = ""

    if existed:
        try:
            with open(target_path, "r", encoding="utf-8") as f:
                old_content = f.read()
            with open(backup_path, "w", encoding="utf-8") as f:
                f.write(old_content)
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Erro ao criar backup do arquivo original: {e}")

    def restore_backup():
        if existed:
            with open(target_path, "w", encoding="utf-8") as f:
                f.write(old_content)
        elif os.path.exists(target_path):
            os.remove(target_path)

    try:
        with open(target_path, "w", encoding="utf-8") as f:
            f.write(payload.content)
    except Exception as e:
        restore_backup()
        raise HTTPException(status_code=500, detail=f"Falha de gravação no arquivo Nginx: {e}.")

    if NGINX_AVAILABLE_DIR.startswith("./"):
        if "error" in payload.content or "invalid" in payload.content:
            restore_backup()
            return {
                "success": False,
                "output": "nginx: [emerg] invalid parameter in sites-available/config:14\nnginx: configuration file test failed",
            }
        return {
            "success": True,
            "output": "nginx: [DEV] configuration syntax ok\nnginx: configuration file test successful",
        }

    try:
        test_cmd = (
            ["nsenter", "-t", "1", "-m", "-u", "-i", "-n", "-p", "nginx", "-t"]
            if RUNNING_IN_DOCKER
            else ["nginx", "-t"]
        )
        test_result = subprocess.run(test_cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, timeout=5)
        output_logs = (test_result.stdout + "\n" + test_result.stderr).strip()

        if test_result.returncode != 0:
            restore_backup()
            if os.path.exists(backup_path):
                os.remove(backup_path)
            return {"success": False, "output": f"nginx: Erro de Sintaxe!\n{output_logs}"}
    except Exception as e:
        restore_backup()
        raise HTTPException(status_code=500, detail=f"Erro ao disparar verificação 'nginx -t': {e}")

    try:
        reload_cmd = (
            ["nsenter", "-t", "1", "-m", "-u", "-i", "-n", "-p", "systemctl", "reload", "nginx"]
            if RUNNING_IN_DOCKER
            else ["sudo", "systemctl", "reload", "nginx"]
        )
        reload_result = subprocess.run(reload_cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, timeout=5)
        output_logs = (reload_result.stdout + "\n" + reload_result.stderr).strip()

        if reload_result.returncode == 0:
            if os.path.exists(backup_path):
                os.remove(backup_path)
            return {
                "success": True,
                "output": f"nginx: Sintaxe verificada com sucesso!\nServiço Nginx atualizado:\n{output_logs}",
            }

        restore_backup()
        return {
            "success": False,
            "output": f"nginx: Sintaxe OK, mas falha ao recarregar serviço:\n{output_logs}",
        }
    except Exception as e:
        restore_backup()
        return {"success": False, "output": f"Erro de permissão ou falha no reload do Nginx: {e}"}


@app.get("/api/nginx/logs/error")
def get_nginx_error_logs(tail: int = 50):
    """GET /api/nginx/logs/error - Reads real /var/log/nginx/error.log from host."""
    safe_tail = max(1, min(tail, 500))
    log_path = "/var/log/nginx/error.log"

    if RUNNING_IN_DOCKER:
        cmd = ["nsenter", "-t", "1", "-m", "-u", "-i", "-n", "-p", "tail", "-n", str(safe_tail), log_path]
    else:
        cmd = ["tail", "-n", str(safe_tail), log_path]

    try:
        res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, timeout=5)
        raw_logs = res.stdout.strip()
        lines = [line for line in raw_logs.split("\n") if line.strip()] if raw_logs else []
        return {"path": log_path, "count": len(lines), "logs": raw_logs, "lines": lines}
    except Exception as e:
        return {
            "path": log_path,
            "count": 0,
            "logs": f"Não foi possível ler o arquivo de log do Nginx: {str(e)}",
            "lines": [],
        }


# --- Interactive Terminal PTY WebSocket ---


@app.websocket("/api/terminal/ws")
async def terminal_websocket(websocket: WebSocket):
    """
    Real interactive PTY Terminal bridge via WebSocket.
    Validates loopback client, internal proxy token, and Origin header before accepting.
    """
    client_host = websocket.client.host if websocket.client else None
    token_header = websocket.headers.get("x-sentinel-internal-token")
    if not verify_internal_request(client_host, token_header):
        await websocket.close(code=1008)
        return

    origin = websocket.headers.get("origin")
    if origin and ALLOWED_ORIGINS and "*" not in ALLOWED_ORIGINS and origin not in ALLOWED_ORIGINS:
        await websocket.close(code=1008)
        return

    await websocket.accept()

    if not HAS_PTY:
        await websocket.send_text("\r\n\x1b[33m[Aviso] PTY Linux não disponível neste ambiente local.\x1b[0m\r\n")
        await websocket.send_text("\x1b[36mO terminal PTY interativo roda nativamente no servidor Ubuntu VPS.\x1b[0m\r\n\r\n")
        try:
            while True:
                msg = await websocket.receive()
                if "text" in msg and msg["text"]:
                    t = msg["text"]
                    if not (t.startswith("{") and "resize" in t):
                        await websocket.send_text(f"{t}")
        except Exception:
            return

    master_fd, slave_fd = pty.openpty()

    if RUNNING_IN_DOCKER:
        cmd = ["nsenter", "-t", "1", "-m", "-u", "-i", "-n", "-p", "/bin/bash", "-l"]
    else:
        cmd = ["/bin/bash", "-l"]

    env = os.environ.copy()
    env["TERM"] = "xterm-256color"
    env["COLORTERM"] = "truecolor"
    env["LANG"] = "C.UTF-8"
    env["LC_ALL"] = "C.UTF-8"
    env["HOME"] = "/root"

    def preexec():
        os.setsid()
        try:
            fcntl.ioctl(slave_fd, termios.TIOCSCTTY, 0)
        except Exception:
            pass

    try:
        proc = subprocess.Popen(
            cmd,
            stdin=slave_fd,
            stdout=slave_fd,
            stderr=slave_fd,
            preexec_fn=preexec,
            close_fds=True,
            env=env,
        )
    except Exception as e:
        os.close(slave_fd)
        os.close(master_fd)
        await websocket.send_text(f"\r\n\x1b[31mErro ao iniciar shell interativo: {e}\x1b[0m\r\n")
        await websocket.close()
        return

    os.close(slave_fd)

    fl = fcntl.fcntl(master_fd, fcntl.F_GETFL)
    fcntl.fcntl(master_fd, fcntl.F_SETFL, fl | os.O_NONBLOCK)

    loop = asyncio.get_running_loop()
    out_queue: asyncio.Queue[bytes] = asyncio.Queue()

    def on_master_readable():
        try:
            chunk = os.read(master_fd, 4096)
            out_queue.put_nowait(chunk if chunk else b"")
        except Exception:
            out_queue.put_nowait(b"")

    try:
        loop.add_reader(master_fd, on_master_readable)
    except Exception:
        pass

    async def pty_to_ws():
        try:
            while proc.poll() is None:
                data = await out_queue.get()
                if not data:
                    break
                await websocket.send_bytes(data)
        except Exception:
            pass

    async def ws_to_pty():
        try:
            while True:
                msg = await websocket.receive()
                if "text" in msg and msg["text"] is not None:
                    text_data = msg["text"]
                    if text_data.startswith("{") and "resize" in text_data:
                        try:
                            payload = json.loads(text_data)
                            if payload.get("type") == "resize":
                                cols = int(payload.get("cols", 80))
                                rows = int(payload.get("rows", 24))
                                winsize = struct.pack("HHHH", rows, cols, 0, 0)
                                fcntl.ioctl(master_fd, termios.TIOCSWINSZ, winsize)
                                continue
                        except Exception:
                            pass
                    os.write(master_fd, text_data.encode("utf-8", errors="ignore"))
                elif "bytes" in msg and msg["bytes"] is not None:
                    os.write(master_fd, msg["bytes"])
        except Exception:
            pass

    try:
        await asyncio.gather(pty_to_ws(), ws_to_pty(), return_exceptions=True)
    finally:
        try:
            loop.remove_reader(master_fd)
        except Exception:
            pass
        try:
            os.close(master_fd)
        except Exception:
            pass
        if proc.poll() is None:
            try:
                proc.terminate()
                proc.wait(timeout=1)
            except Exception:
                proc.kill()


# --- System Logs & Services ---


@app.get("/api/system/logs")
def get_system_logs():
    """GET /api/system/logs - Returns the last 40 system journal logs from the VPS host."""
    try:
        if RUNNING_IN_DOCKER:
            cmd = ["nsenter", "-t", "1", "-m", "-u", "-i", "-n", "-p", "journalctl", "-n", "40", "--no-pager"]
        else:
            cmd = ["journalctl", "-n", "40", "--no-pager"]

        result = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, timeout=5)
        output = result.stdout + result.stderr

        log_entries = []
        lines = output.strip().split("\n")

        for idx, line in enumerate(lines):
            if not line.strip():
                continue
            timestamp = line[:15].strip()
            rest = line[16:].strip() if len(line) > 16 else line

            service = "system"
            message = rest

            if ": " in rest:
                prefix, body = rest.split(": ", 1)
                message = body
                prefix_parts = prefix.split()
                if len(prefix_parts) >= 2:
                    service_candidate = prefix_parts[1]
                elif len(prefix_parts) == 1:
                    service_candidate = prefix_parts[0]
                else:
                    service_candidate = "system"
                service = service_candidate.split("[")[0].split("(")[0].strip()

            msg_lower = message.lower()
            if any(k in msg_lower for k in ["error", "failed", "failure", "fatal", "emerg", "crit", "exception"]):
                level = "ERROR"
            elif any(k in msg_lower for k in ["warn", "warning"]):
                level = "WARN"
            elif any(k in msg_lower for k in ["accepted", "success", "successfully", "started", "active (running)"]):
                level = "SUCCESS"
            else:
                level = "INFO"

            log_entries.append(
                {
                    "id": f"syslog-{idx}-{time.time()}",
                    "timestamp": timestamp,
                    "level": level,
                    "service": service or "journald",
                    "message": message,
                }
            )
        return log_entries
    except Exception as e:
        return [
            {
                "id": f"fallback-{time.time()}",
                "timestamp": time.strftime("%b %d %H:%M:%S"),
                "level": "ERROR",
                "service": "syslog-fallback",
                "message": f"Não foi possível obter logs do sistema: {str(e)}",
            }
        ]


SYSTEMD_SERVICES_LIST = [
    {"name": "nginx", "displayName": "Nginx Web Server", "category": "web"},
    {"name": "docker", "displayName": "Docker Engine", "category": "container"},
    {"name": "ssh", "displayName": "OpenSSH Daemon", "category": "security"},
    {"name": "ufw", "displayName": "UFW Firewall", "category": "security"},
    {"name": "fail2ban", "displayName": "Fail2ban Intrusion Prevention", "category": "security"},
    {"name": "cron", "displayName": "Cron Scheduled Tasks", "category": "system"},
    {"name": "systemd-resolved", "displayName": "Systemd DNS Resolver", "category": "network"},
]


@app.get("/api/system/services")
def get_system_services():
    """GET /api/system/services - Queries all managed systemd services in a single batched call."""
    service_names = [s["name"] for s in SYSTEMD_SERVICES_LIST]
    props_arg = "--property=Id,Description,LoadState,ActiveState,SubState,UnitFileState,ActiveEnterTimestamp"

    if RUNNING_IN_DOCKER:
        cmd = ["nsenter", "-t", "1", "-m", "-u", "-i", "-n", "-p", "systemctl", "show", *service_names, props_arg]
    else:
        cmd = ["systemctl", "show", *service_names, props_arg]

    parsed_by_name: Dict[str, Dict[str, str]] = {}
    try:
        res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, timeout=6)
        if res.stdout:
            blocks = res.stdout.strip().split("\n\n")
            for idx, block in enumerate(blocks):
                props: Dict[str, str] = {}
                for line in block.strip().split("\n"):
                    if "=" in line:
                        k, v = line.split("=", 1)
                        props[k.strip()] = v.strip()
                unit_id = props.get("Id", "")
                unit_base = unit_id[:-8] if unit_id.endswith(".service") else unit_id
                key = unit_base if unit_base in service_names else (
                    service_names[idx] if idx < len(service_names) else unit_base
                )
                if key:
                    parsed_by_name[key] = props
    except Exception:
        pass

    results = []
    for svc in SYSTEMD_SERVICES_LIST:
        name = svc["name"]
        props = parsed_by_name.get(name, {})
        results.append(
            {
                "name": name,
                "displayName": svc["displayName"],
                "category": svc["category"],
                "description": props.get("Description") or svc["displayName"],
                "status": props.get("ActiveState", "unknown") if props else "inactive",
                "subState": props.get("SubState", "unknown"),
                "enabled": props.get("UnitFileState", "unknown"),
                "activeSince": props.get("ActiveEnterTimestamp", ""),
                "isProtected": name == "docker",
            }
        )

    return results


@app.post("/api/system/services/{name}/{action}")
def manage_system_service(name: str, action: str):
    """POST /api/system/services/{name}/{action} - Executes systemctl action on a managed service."""
    valid_actions = ["start", "stop", "restart", "reload", "enable", "disable"]
    if action not in valid_actions:
        raise HTTPException(status_code=400, detail=f"Ação inválida: '{action}'. Ações permitidas: {valid_actions}")

    allowed_names = [s["name"] for s in SYSTEMD_SERVICES_LIST]
    if name not in allowed_names:
        raise HTTPException(status_code=400, detail=f"Serviço '{name}' não está na lista de serviços gerenciados.")

    if name == "docker" and action in ["stop", "disable"]:
        raise HTTPException(
            status_code=400,
            detail="Operação bloqueada: parar ou desabilitar o serviço Docker derrubaria o contêiner do Web-Sentinel.",
        )

    if RUNNING_IN_DOCKER:
        cmd = ["nsenter", "-t", "1", "-m", "-u", "-i", "-n", "-p", "systemctl", action, name]
    else:
        cmd = ["systemctl", action, name]

    try:
        res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, timeout=15)
        if res.returncode != 0:
            err_msg = res.stderr.strip() or res.stdout.strip() or f"Código de saída: {res.returncode}"
            raise HTTPException(status_code=500, detail=f"Falha ao executar '{action}' em '{name}': {err_msg}")
        return {
            "success": True,
            "message": f"Serviço '{name}' ({action}) executado com sucesso.",
            "service": name,
            "action": action,
        }
    except HTTPException:
        raise
    except subprocess.TimeoutExpired:
        raise HTTPException(status_code=504, detail=f"Tempo limite excedido ao tentar executar '{action}' em '{name}'.")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erro interno: {str(e)}")


# --- Safe File Manager for /home/ubuntu ---

BASE_FILES_DIR = os.path.realpath("/home/ubuntu")
if not os.path.exists(BASE_FILES_DIR):
    BASE_FILES_DIR = os.path.realpath("./dev_workspace")
    os.makedirs(BASE_FILES_DIR, exist_ok=True)

PROTECTED_PATHS = [
    os.path.realpath(os.path.join(BASE_FILES_DIR, ".ssh")),
    os.path.realpath(os.path.join(BASE_FILES_DIR, "nginx-sites", ".htpasswd")),
    os.path.realpath(os.path.join(BASE_FILES_DIR, "web-sentinel-backend", ".env")),
]

HIDDEN_SENSITIVE_NAMES = {".ssh", ".htpasswd"}

CRITICAL_DELETE_PROTECTED = [
    BASE_FILES_DIR,
    os.path.realpath(os.path.join(BASE_FILES_DIR, "nginx-sites")),
    os.path.realpath(os.path.join(BASE_FILES_DIR, "watchdog-web")),
    os.path.realpath(os.path.join(BASE_FILES_DIR, "web-sentinel-backend")),
]


def resolve_safe_path(target_path: str) -> str:
    """
    Resolves target_path safely against BASE_FILES_DIR (/home/ubuntu).
    Throws 403 Forbidden on path traversal or access to protected secret files/dirs.
    """
    if not target_path or target_path.strip() in ["", "/", "."]:
        resolved = BASE_FILES_DIR
    else:
        clean = target_path.strip()
        if clean.startswith("/"):
            resolved = os.path.realpath(clean)
        else:
            resolved = os.path.realpath(os.path.join(BASE_FILES_DIR, clean))

    if not (resolved == BASE_FILES_DIR or resolved.startswith(BASE_FILES_DIR + os.sep)):
        raise HTTPException(
            status_code=403,
            detail="Acesso negado: Tentativa de path traversal fora do diretório permitido (/home/ubuntu).",
        )

    for p in PROTECTED_PATHS:
        if resolved == p or resolved.startswith(p + os.sep):
            raise HTTPException(
                status_code=403,
                detail="Acesso bloqueado: Políticas de segurança impedem o acesso a arquivos de credenciais.",
            )

    return resolved


@app.get("/api/files/list")
def list_files(path: str = "/home/ubuntu", show_hidden: bool = False):
    """GET /api/files/list - Lists directories and files safely within /home/ubuntu."""
    safe_path = resolve_safe_path(path)

    if not os.path.exists(safe_path):
        raise HTTPException(status_code=404, detail=f"Diretório '{path}' não encontrado.")
    if not os.path.isdir(safe_path):
        raise HTTPException(status_code=400, detail=f"O caminho '{path}' não é um diretório.")

    parent_path = None if safe_path == BASE_FILES_DIR else os.path.dirname(safe_path)

    items = []
    try:
        with os.scandir(safe_path) as entries:
            for entry in entries:
                name = entry.name
                if name in HIDDEN_SENSITIVE_NAMES or name.endswith(".tmp_sentinel"):
                    continue
                if not show_hidden and name.startswith("."):
                    continue
                if safe_path == os.path.realpath(os.path.join(BASE_FILES_DIR, "web-sentinel-backend")) and name == ".env":
                    continue

                full_path = entry.path
                try:
                    stat_info = entry.stat(follow_symlinks=False)
                    is_dir = entry.is_dir(follow_symlinks=False)
                    size = stat_info.st_size
                    mtime = time.strftime("%Y-%m-%d %H:%M:%S", time.localtime(stat_info.st_mtime))
                    mode_octal = oct(stat_info.st_mode)[-3:]
                except Exception:
                    is_dir = False
                    size = 0
                    mtime = ""
                    mode_octal = "644"

                items.append(
                    {
                        "name": name,
                        "path": full_path,
                        "isDir": is_dir,
                        "size": size,
                        "modified": mtime,
                        "permissions": mode_octal,
                    }
                )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erro ao listar diretório: {str(e)}")

    items.sort(key=lambda x: (not x["isDir"], x["name"].lower()))

    return {
        "currentPath": safe_path,
        "parentPath": parent_path,
        "basePath": BASE_FILES_DIR,
        "items": items,
    }


@app.get("/api/files/read")
def read_file(path: str):
    """GET /api/files/read - Reads text content of a file within /home/ubuntu."""
    safe_path = resolve_safe_path(path)

    if not os.path.exists(safe_path):
        raise HTTPException(status_code=404, detail="Arquivo não encontrado.")
    if os.path.isdir(safe_path):
        raise HTTPException(status_code=400, detail="O caminho especificado é um diretório, não um arquivo.")

    file_size = os.path.getsize(safe_path)
    MAX_FILE_SIZE = 5 * 1024 * 1024
    if file_size > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=400,
            detail=f"Arquivo muito grande ({round(file_size / (1024 * 1024), 2)} MB). Limite para edição web é de 5 MB.",
        )

    try:
        with open(safe_path, "r", encoding="utf-8", errors="replace") as f:
            content = f.read()
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erro ao ler arquivo: {str(e)}")

    name = os.path.basename(safe_path)
    ext = name.split(".")[-1].lower() if "." in name else ""

    return {
        "name": name,
        "path": safe_path,
        "content": content,
        "size": file_size,
        "extension": ext,
        "modified": time.strftime("%Y-%m-%d %H:%M:%S", time.localtime(os.path.getmtime(safe_path))),
    }


class SaveFilePayload(BaseModel):
    path: str
    content: str


@app.post("/api/files/save")
def save_file(payload: SaveFilePayload):
    """POST /api/files/save - Saves file content safely and preserves 1001:1001 ownership."""
    safe_path = resolve_safe_path(payload.path)

    if os.path.isdir(safe_path):
        raise HTTPException(status_code=400, detail="Não é possível salvar conteúdo em um diretório.")

    parent_dir = os.path.dirname(safe_path)
    if not os.path.exists(parent_dir):
        os.makedirs(parent_dir, exist_ok=True)

    temp_file = safe_path + ".tmp_sentinel"
    try:
        with open(temp_file, "w", encoding="utf-8") as f:
            f.write(payload.content)

        try:
            os.chown(temp_file, 1001, 1001)
        except Exception:
            pass

        os.replace(temp_file, safe_path)

        return {
            "success": True,
            "message": f"Arquivo '{os.path.basename(safe_path)}' salvo com sucesso.",
            "path": safe_path,
            "size": len(payload.content.encode("utf-8")),
        }
    except Exception as e:
        if os.path.exists(temp_file):
            try:
                os.remove(temp_file)
            except Exception:
                pass
        raise HTTPException(status_code=500, detail=f"Erro ao salvar arquivo: {str(e)}")


class CreateFilePayload(BaseModel):
    path: str
    name: str
    isDir: bool = False


@app.post("/api/files/create")
def create_file_or_dir(payload: CreateFilePayload):
    """POST /api/files/create - Creates a new file or directory inside /home/ubuntu."""
    parent_path = resolve_safe_path(payload.path)
    clean_name = payload.name.strip()
    if not clean_name or "/" in clean_name or "\\" in clean_name:
        raise HTTPException(status_code=400, detail="Nome de arquivo ou diretório inválido.")

    target_path = resolve_safe_path(os.path.join(parent_path, clean_name))

    if os.path.exists(target_path):
        raise HTTPException(status_code=400, detail=f"Já existe um item chamado '{clean_name}'.")

    try:
        if payload.isDir:
            os.makedirs(target_path, exist_ok=True)
            try:
                os.chown(target_path, 1001, 1001)
            except Exception:
                pass
            return {"success": True, "message": f"Diretório '{clean_name}' criado com sucesso.", "path": target_path}

        with open(target_path, "w", encoding="utf-8") as f:
            f.write("")
        try:
            os.chown(target_path, 1001, 1001)
        except Exception:
            pass
        return {"success": True, "message": f"Arquivo '{clean_name}' criado com sucesso.", "path": target_path}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erro ao criar item: {str(e)}")


@app.delete("/api/files/delete")
def delete_file_or_dir(path: str):
    """DELETE /api/files/delete - Deletes a file or directory with critical safeguards."""
    safe_path = resolve_safe_path(path)

    for cp in CRITICAL_DELETE_PROTECTED:
        if safe_path == cp:
            raise HTTPException(
                status_code=400,
                detail=f"Operação proibida: '{os.path.basename(safe_path)}' é um diretório essencial do sistema e não pode ser excluído.",
            )

    if not os.path.exists(safe_path):
        raise HTTPException(status_code=404, detail="Arquivo ou diretório não encontrado.")

    try:
        if os.path.isdir(safe_path):
            shutil.rmtree(safe_path)
            return {"success": True, "message": f"Diretório '{os.path.basename(safe_path)}' excluído com sucesso."}
        os.remove(safe_path)
        return {"success": True, "message": f"Arquivo '{os.path.basename(safe_path)}' excluído com sucesso."}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erro ao excluir: {str(e)}")


# --- Public Anonymous Status Endpoint (for portfolio widget) ---


@app.get("/api/public/status")
async def public_status():
    now = time.monotonic()
    cached = _PUBLIC_STATUS_CACHE["data"]
    if cached is not None and (now - _PUBLIC_STATUS_CACHE["ts"]) < 5.0:
        return cached

    uptime_seconds = int(max(0, time.time() - psutil.boot_time()))
    cpu_percent = round(float(psutil.cpu_percent(interval=None)), 1)
    ram_percent = round(float(psutil.virtual_memory().percent), 1)
    payload = {
        "status": "online",
        "region": "sa-saopaulo-1",
        "os": "Ubuntu Linux",
        "uptimeSeconds": uptime_seconds,
        "cpuPercent": cpu_percent,
        "ramPercent": ram_percent,
        "tls": True,
    }
    _PUBLIC_STATUS_CACHE["ts"] = now
    _PUBLIC_STATUS_CACHE["data"] = payload
    return payload
