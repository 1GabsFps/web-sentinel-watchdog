import os
import subprocess
import time
import hashlib
from typing import List, Dict, Any
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import psutil

RUNNING_IN_DOCKER = os.getenv("RUNNING_IN_DOCKER", "false").lower() == "true"

app = FastAPI(
    title="Web-Sentinel Watchdog Backend",
    description="Real production API for monitoring Ubuntu VPS, Docker containers, and Nginx configurations."
)

# Enable CORS for the React frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Adjust this in production to match your domain
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Nginx paths - fallbacks to local directory if not running on Ubuntu with Nginx installed
NGINX_CONFIG_DIR = os.getenv("NGINX_CONFIG_DIR", "/etc/nginx/sites-available")
NGINX_AVAILABLE_DIR = NGINX_CONFIG_DIR
NGINX_ENABLED_DIR = "/etc/nginx/sites-enabled"

if not os.path.exists(NGINX_AVAILABLE_DIR):
    # Fallback to local files for development/testing environments
    NGINX_AVAILABLE_DIR = "./nginx/sites-available"
    NGINX_ENABLED_DIR = "./nginx/sites-enabled"
    os.makedirs(NGINX_AVAILABLE_DIR, exist_ok=True)
    os.makedirs(NGINX_ENABLED_DIR, exist_ok=True)
    # Create a mock file if folder is empty
    if not os.listdir(NGINX_AVAILABLE_DIR):
        with open(os.path.join(NGINX_AVAILABLE_DIR, "meusite1.com.br.conf"), "w") as f:
            f.write("server {\n    listen 80;\n    server_name meusite1.com.br;\n    location / {\n        root /var/www/html;\n    }\n}")

# In-memory history cache for metrics
MAX_HISTORY_LEN = 10
cpu_history: List[int] = [0] * MAX_HISTORY_LEN
ram_history: List[int] = [0] * MAX_HISTORY_LEN

# --- Helper Classes ---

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

        # Calculate speeds in MB/s
        download_speed = ((bytes_recv - self.last_bytes_recv) / dt) / (1024 * 1024)
        upload_speed = ((bytes_sent - self.last_bytes_sent) / dt) / (1024 * 1024)

        self.last_time = now
        self.last_bytes_recv = bytes_recv
        self.last_bytes_sent = bytes_sent

        return {
            "download": round(max(0.0, download_speed), 1),
            "upload": round(max(0.0, upload_speed), 1),
            "totalRx": round(bytes_recv / (1024 * 1024 * 1024), 2),  # GB
            "totalTx": round(bytes_sent / (1024 * 1024 * 1024), 2)   # GB
        }

net_tracker = NetworkTracker()

def get_cpu_temperature() -> float:
    """Reads VPS hardware thermal zone to obtain real temperature."""
    # Standard Linux thermal zone file
    try:
        if os.path.exists("/sys/class/thermal/thermal_zone0/temp"):
            with open("/sys/class/thermal/thermal_zone0/temp", "r") as f:
                temp_raw = f.read().strip()
                return round(float(temp_raw) / 1000.0, 1)
    except Exception:
        pass

    # Psutil fallback
    try:
        temps = psutil.sensors_temperatures()
        if "coretemp" in temps:
            return temps["coretemp"][0].current
        elif len(temps) > 0:
            first_sensor = list(temps.values())[0]
            if len(first_sensor) > 0:
                return first_sensor[0].current
    except Exception:
        pass

    return 45.0  # Safe static fallback for VMs that don't pass hardware temp sensors

# --- API Endpoints ---

@app.get("/api/system/stats")
def get_system_stats():
    """GET /api/system/stats - Returns real CPU, RAM, Disk, and Network stats."""
    global cpu_history, ram_history

    # CPU
    cpu_percent = int(psutil.cpu_percent(interval=None))
    if cpu_percent == 0:
        # First non-blocking read might be 0, read quickly if so
        cpu_percent = int(psutil.cpu_percent(interval=0.1))
    cpu_history = cpu_history[1:] + [cpu_percent]
    cpu_temp = get_cpu_temperature()

    # RAM
    ram = psutil.virtual_memory()
    ram_used_gb = round(ram.used / (1024 * 1024 * 1024), 2)
    ram_total_gb = round(ram.total / (1024 * 1024 * 1024), 2)
    ram_percent = int(ram.percent)
    ram_history = ram_history[1:] + [ram_percent]

    # Disk
    disk = psutil.disk_usage('/')
    disk_used_gb = round(disk.used / (1024 * 1024 * 1024), 2)
    disk_total_gb = round(disk.total / (1024 * 1024 * 1024), 2)
    disk_free_gb = round(disk.free / (1024 * 1024 * 1024), 2)

    # Network
    net_stats = net_tracker.get_rates()

    return {
        "cpu": {
            "usage": cpu_percent,
            "history": cpu_history,
            "temp": cpu_temp,
            "cores": psutil.cpu_count(logical=True)
        },
        "ram": {
            "used": ram_used_gb,
            "total": ram_total_gb,
            "history": ram_history
        },
        "disk": {
            "used": disk_used_gb,
            "total": disk_total_gb,
            "free": disk_free_gb
        },
        "network": net_stats,
        "nginxConfigDir": NGINX_AVAILABLE_DIR
    }

@app.get("/api/docker/containers")
def get_containers():
    """GET /api/docker/containers - Queries Docker daemon to list containers and resource stats."""
    containers = []
    
    # Check if docker CLI is available on host
    try:
        # Query container details in tab-separated format
        cmd = ["docker", "ps", "-a", "--format", "{{.ID}}\t{{.Names}}\t{{.Image}}\t{{.State}}\t{{.Status}}\t{{.Ports}}"]
        result = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, check=True)
        lines = result.stdout.strip().split("\n")
        
        # Scrape RAM/CPU usage stats from docker stats
        stats = {}
        try:
            stats_cmd = ["docker", "stats", "--no-stream", "--format", "{{.ID}}\t{{.CPUPerc}}\t{{.MemUsage}}"]
            stats_result = subprocess.run(stats_cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, timeout=3)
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
                        used, limit = mem_u.split(" / ")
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
                    
                    stats[cid] = {"cpu": cpu_val, "ram": round(ram_val, 1), "ramLimit": round(ram_limit_val, 0)}
        except Exception:
            # Fallback if docker stats times out or runs into group errors
            pass

        for line in lines:
            if not line:
                continue
            parts = line.split("\t")
            if len(parts) >= 5:
                cid, name, image, state, status = parts[0], parts[1], parts[2], parts[3], parts[4]
                ports = parts[5] if len(parts) > 5 else ""
                
                # Normalize state to match React interfaces: 'Running' | 'Stopped' | 'Exited'
                mapped_status = "Running" if state.lower() == "running" else ("Stopped" if state.lower() in ["exited", "stopped", "paused"] else "Exited")
                
                container_stats = stats.get(cid, stats.get(name, {"cpu": 0.0, "ram": 0.0, "ramLimit": 512.0}))
                
                containers.append({
                    "id": cid,
                    "name": name,
                    "image": image,
                    "status": mapped_status,
                    "cpu": container_stats["cpu"],
                    "ram": container_stats["ram"],
                    "ramLimit": container_stats["ramLimit"],
                    "uptime": status,
                    "ports": ports
                })
    except Exception as e:
        # If docker isn't running or script lacks permission, output a logged error but don't crash HTTP thread
        print(f"Docker query failed: {e}")
        
    return containers

@app.post("/api/docker/containers/{name}/{action}")
def post_container_action(name: str, action: str):
    """POST /api/docker/containers/{name}/{action} - Executes start, stop, or restart on Docker container."""
    if action not in ["start", "stop", "restart"]:
        raise HTTPException(status_code=400, detail="Ação inválida. Escolha entre: start, stop, restart.")
    
    try:
        cmd = ["docker", action, name]
        result = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, check=True)
        return {
            "success": True, 
            "message": f"Comando '{action}' executado com sucesso no container '{name}'.\n{result.stdout.strip()}"
        }
    except subprocess.CalledProcessError as e:
        error_msg = e.stderr.strip() or str(e)
        raise HTTPException(status_code=500, detail=f"Erro no Docker Daemon: {error_msg}")

@app.get("/api/nginx/configs")
def get_nginx_configs():
    """GET /api/nginx/configs - Reads configuration files inside sites-available and reviews symlinks."""
    configs = []
    
    if not os.path.exists(NGINX_AVAILABLE_DIR):
        return configs
        
    try:
        files = os.listdir(NGINX_AVAILABLE_DIR)
        for fname in files:
            fpath = os.path.join(NGINX_AVAILABLE_DIR, fname)
            
            # Skip subdirectories
            if os.path.isdir(fpath):
                continue
                
            # Read config file content
            with open(fpath, "r", encoding="utf-8", errors="ignore") as f:
                content = f.read()
                
            # Check if file is symlinked in sites-enabled
            if NGINX_CONFIG_DIR == "/etc/nginx/sites-available" or NGINX_CONFIG_DIR.endswith("sites-available"):
                enabled_path = os.path.join(NGINX_ENABLED_DIR, fname)
                is_enabled = os.path.islink(enabled_path) or os.path.exists(enabled_path)
            else:
                # Custom Nginx config dir - files are loaded directly
                is_enabled = True
            
            # Form clean ID based on MD5 of name
            fid = "nginx-" + hashlib.md5(fname.encode()).hexdigest()[:8]
            
            # Determine SSL configuration status
            ssl_status = "None"
            ssl_expiry = None
            cert_path = None
            
            for line in content.split("\n"):
                line_strip = line.strip()
                if line_strip.startswith("ssl_certificate ") and not line_strip.startswith("#"):
                    parts = line_strip.split()
                    if len(parts) >= 2:
                        cert_path = parts[1].replace(";", "").replace('"', '').replace("'", "")
                        break
            
            if cert_path and os.path.exists(cert_path):
                ssl_status = "Active"
                try:
                    # Query actual certificate expiry date using openssl CLI tool
                    cert_cmd = ["openssl", "x509", "-enddate", "-noout", "-in", cert_path]
                    cert_result = subprocess.run(cert_cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, timeout=2)
                    if cert_result.returncode == 0:
                        # Parse: 'notAfter=Oct 15 12:00:00 2026 GMT'
                        raw_date = cert_result.stdout.strip().replace("notAfter=", "")
                        ssl_expiry = raw_date
                except Exception:
                    pass
            elif "listen 443" in content or "ssl http2" in content:
                ssl_status = "Active"
                
            configs.append({
                "id": fid,
                "name": fname,
                "content": content,
                "sslStatus": ssl_status,
                "sslExpiryDate": ssl_expiry,
                "isEnabled": is_enabled
            })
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
    Overwrites the Nginx config file, runs 'nginx -t', and if successful, triggers systemctl reload.
    Restores the original backup file if test fails to ensure no server disruption.
    """
    # Sanitize file name to block directory traversal attacks
    fname = os.path.basename(payload.name)
    target_path = os.path.join(NGINX_AVAILABLE_DIR, fname)
    
    # 1. Back up existing configuration file if present
    backup_path = target_path + ".bak"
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
            
    # 2. Write proposed configuration content
    try:
        with open(target_path, "w", encoding="utf-8") as f:
            f.write(payload.content)
    except Exception as e:
        # Fallback restoration of old file
        if existed:
            with open(target_path, "w", encoding="utf-8") as f:
                f.write(old_content)
        raise HTTPException(status_code=500, detail=f"Falha de gravação no arquivo Nginx: {e}. Verifique permissões.")

    # 3. Test the syntax using system 'nginx -t' command
    # Skip actual shell command if running inside mock dev fallback directory
    if NGINX_AVAILABLE_DIR.startswith("./"):
        if "error" in payload.content or "invalid" in payload.content:
            if existed:
                with open(target_path, "w", encoding="utf-8") as f:
                    f.write(old_content)
            else:
                os.remove(target_path)
            return {
                "success": False,
                "output": "nginx: [emerg] invalid parameter in sites-available/config:14\nnginx: configuration file test failed"
            }
        return {
            "success": True,
            "output": "nginx: [DEV] configuration syntax ok\nnginx: configuration file test successful"
        }

    try:
        test_cmd = ["nsenter", "-t", "1", "-m", "-u", "-i", "-n", "-p", "nginx", "-t"] if RUNNING_IN_DOCKER else ["nginx", "-t"]
        test_result = subprocess.run(test_cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, timeout=5)
        output_logs = (test_result.stdout + "\n" + test_result.stderr).strip()
        
        if test_result.returncode != 0:
            # Syntax check failed! Restore original backup
            if existed:
                with open(target_path, "w", encoding="utf-8") as f:
                    f.write(old_content)
            else:
                if os.path.exists(target_path):
                    os.remove(target_path)
                    
            if os.path.exists(backup_path):
                os.remove(backup_path)
                
            return {
                "success": False,
                "output": f"nginx: Erro de Sintaxe!\n{output_logs}"
            }
    except Exception as e:
        # CLI command execution failed (e.g. systemctl or nginx path not found)
        if existed:
            with open(target_path, "w", encoding="utf-8") as f:
                f.write(old_content)
        raise HTTPException(status_code=500, detail=f"Erro ao disparar verificação 'nginx -t': {e}")
        
    # 4. Syntax test passed! Safely trigger daemon reload
    try:
        reload_cmd = ["nsenter", "-t", "1", "-m", "-u", "-i", "-n", "-p", "systemctl", "reload", "nginx"] if RUNNING_IN_DOCKER else ["sudo", "systemctl", "reload", "nginx"]
        reload_result = subprocess.run(reload_cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, timeout=5)
        output_logs = (reload_result.stdout + "\n" + reload_result.stderr).strip()
        
        if reload_result.returncode == 0:
            # Success: clean backup
            if os.path.exists(backup_path):
                os.remove(backup_path)
            return {
                "success": True,
                "output": f"nginx: Sintaxe verificada com sucesso!\nServiço Nginx atualizado:\n{output_logs}"
            }
        else:
            # Reload failed. Restore backup
            if existed:
                with open(target_path, "w", encoding="utf-8") as f:
                    f.write(old_content)
            return {
                "success": False,
                "output": f"nginx: Sintaxe OK, mas falha ao recarregar serviço:\n{output_logs}"
            }
    except Exception as e:
        return {
            "success": False,
            "output": f"Erro de permissão ou falha no reload do Nginx: {e}"
        }

class CommandPayload(BaseModel):
    command: str

@app.post("/api/terminal/command")
def run_terminal_command(payload: CommandPayload):
    """Executes a real bash command in the VPS host namespace and returns stdout/stderr."""
    # Build nsenter shell call if in Docker to run it directly on the host VPS system
    if RUNNING_IN_DOCKER:
        cmd_parts = ["nsenter", "-t", "1", "-m", "-u", "-i", "-n", "-p", "bash", "-c", payload.command]
    else:
        cmd_parts = ["bash", "-c", payload.command]
        
    try:
        result = subprocess.run(cmd_parts, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, timeout=10)
        output = result.stdout + result.stderr
        return {"output": output.strip() if output.strip() else "[Comando executado sem retorno de texto]"}
    except subprocess.TimeoutExpired:
        return {"output": "Erro: O comando excedeu o limite de tempo de 10 segundos."}
    except Exception as e:
        return {"output": f"Erro ao executar comando: {str(e)}"}

@app.get("/api/docker/containers/{name}/logs")
def get_container_logs(name: str, tail: int = 50):
    """GET /api/docker/containers/{name}/logs - Reads logs of a Docker container."""
    try:
        if name == "all":
            # Get list of running container names
            cmd_list = ["docker", "ps", "--format", "{{.Names}}"]
            res_list = subprocess.run(cmd_list, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, check=True)
            active_names = res_list.stdout.strip().split("\n")
            
            aggregated_logs = []
            for cname in active_names:
                if not cname: continue
                cmd_log = ["docker", "logs", f"--tail={15}", cname]
                res_log = subprocess.run(cmd_log, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
                log_out = res_log.stdout + res_log.stderr
                if log_out.strip():
                    aggregated_logs.append(f"--- Container: {cname} ---")
                    aggregated_logs.append(log_out.strip())
            
            return {"logs": "\n\n".join(aggregated_logs)}
        else:
            cname = os.path.basename(name)
            cmd = ["docker", "logs", f"--tail={tail}", cname]
            result = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, timeout=5)
            output = result.stdout + result.stderr
            return {"logs": output.strip()}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erro ao ler logs do container '{name}': {str(e)}")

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
        
        # Parse lines into LogEntry structure
        log_entries = []
        lines = output.strip().split("\n")
        
        for idx, line in enumerate(lines):
            if not line: continue
            # Format: "Jul 16 05:48:47 hostname service[pid]: message"
            # Return as a structured log
            log_entries.append({
                "id": f"syslog-{idx}-{time.time()}",
                "timestamp": line[:15],  # Date and time
                "level": "INFO",
                "service": "journald",
                "message": line[16:]     # Content
            })
        return log_entries
    except Exception as e:
        # Fallback to a structured error log if journalctl fails
        return [
            {
                "id": f"fallback-{time.time()}",
                "timestamp": time.strftime("%b %d %H:%M:%S"),
                "level": "ERROR",
                "service": "syslog-fallback",
                "message": f"Não foi possível obter logs do sistema: {str(e)}"
            }
        ]
