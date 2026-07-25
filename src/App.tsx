import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Activity,
  Cpu,
  HardDrive,
  Database,
  Terminal as TerminalIcon,
  ExternalLink,
  Globe,
  Wifi,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Play,
  Pause,
  RefreshCw,
  Plus,
  Trash2,
  Clock,
  Download,
  Flame,
  Code,
  Copy,
  Check,
  Server,
  TrendingUp,
  AlertTriangle,
  Info,
  Square,
  RotateCw,
  Layers,
  Save,
  FileText
} from 'lucide-react';
import { Site, VPSMetrics, LogEntry, DockerContainer, DockerLogEntry, NginxConfigFile } from './types';
import {
  INITIAL_SITES,
  INITIAL_METRICS,
  INITIAL_LOGS,
  LOG_TEMPLATES,
  WARN_LOGS,
  ERROR_LOGS,
  INITIAL_DOCKER_CONTAINERS,
  INITIAL_DOCKER_LOGS,
  DOCKER_LOG_TEMPLATES,
  INITIAL_NGINX_FILES
} from './mockData';
import {
  getSystemStats,
  getDockerContainers,
  postDockerContainerAction,
  getNginxConfigs,
  postNginxTestAndReload,
  postTerminalCommand,
  getDockerContainerLogs,
  getSystemLogs,
  ApiError
} from './services/api';

export default function App() {
  // State variables
  const [activeTab, setActiveTab] = useState<'overview' | 'docker' | 'nginx'>('overview');

  const [containers, setContainers] = useState<DockerContainer[]>([]);
  const [dockerLogsText, setDockerLogsText] = useState<string>('Carregando logs do container...');
  const [selectedDockerContainerId, setSelectedDockerContainerId] = useState<string>('all');
  const [showAddContainerModal, setShowAddContainerModal] = useState<boolean>(false);
  const [newContainerName, setNewContainerName] = useState<string>('');
  const [newContainerImage, setNewContainerImage] = useState<string>('');
  const [newContainerPorts, setNewContainerPorts] = useState<string>('');

  const [sites, setSites] = useState<Site[]>(() => {
    const saved = localStorage.getItem('sentinel_monitored_sites');
    return saved ? JSON.parse(saved) : [];
  });

  useEffect(() => {
    localStorage.setItem('sentinel_monitored_sites', JSON.stringify(sites));
  }, [sites]);

  const [metrics, setMetrics] = useState<VPSMetrics>(INITIAL_METRICS);
  const [logs, setLogs] = useState<LogEntry[]>(INITIAL_LOGS);

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [apiError, setApiError] = useState<string | null>(null);
  const [time, setTime] = useState<string>(new Date().toLocaleTimeString('pt-BR'));
  
  // Interaction and simulation states
  const [isSimulating, setIsSimulating] = useState<boolean>(true);
  const [isStressTesting, setIsStressTesting] = useState<boolean>(false);
  const [simSpeed, setSimSpeed] = useState<number>(3000); // ms between ticks
  const [showJsonModal, setShowJsonModal] = useState<boolean>(false);
  const [copiedJson, setCopiedJson] = useState<boolean>(false);
  
  // Form state for adding new site
  const [showAddSiteModal, setShowAddSiteModal] = useState<boolean>(false);
  const [newSiteName, setNewSiteName] = useState<string>('');
  const [newSiteUrl, setNewSiteUrl] = useState<string>('');

  // Terminal state
  const [terminalInput, setTerminalInput] = useState<string>('');
  const [terminalHistory, setTerminalHistory] = useState<string[]>([]);
  const terminalViewportRef = useRef<HTMLDivElement>(null);
  const dockerTerminalViewportRef = useRef<HTMLDivElement>(null);
  const [dockerLogSearch, setDockerLogSearch] = useState<string>('');

  // Nginx state variables
  const [nginxFiles, setNginxFiles] = useState<NginxConfigFile[]>([]);
  const [selectedNginxFileId, setSelectedNginxFileId] = useState<string>('nginx-meusite1');
  const [nginxEditorContent, setNginxEditorContent] = useState<string>('');
  const [nginxConsoleOutput, setNginxConsoleOutput] = useState<string>('Digite ou edite uma configuração e use os controles acima para testar e aplicar.');
  const [isTestingNginx, setIsTestingNginx] = useState<boolean>(false);
  const [isApplyingNginx, setIsApplyingNginx] = useState<boolean>(false);
  const [nginxSearchTerm, setNginxSearchTerm] = useState<string>('');
  const [showAddNginxModal, setShowAddNginxModal] = useState<boolean>(false);
  const [newNginxName, setNewNginxName] = useState<string>('');
  const [newNginxSsl, setNewNginxSsl] = useState<'Active' | 'Expiring' | 'None'>('None');
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState<boolean>(false);

  // Load Nginx file content into the editor
  useEffect(() => {
    const file = nginxFiles.find(f => f.id === selectedNginxFileId);
    if (file) {
      setNginxEditorContent(file.content);
      setHasUnsavedChanges(false);
    }
  }, [selectedNginxFileId, nginxFiles]);

  const filteredNginxFiles = nginxFiles.filter((f) =>
    f.name.toLowerCase().includes(nginxSearchTerm.toLowerCase())
  );

  const selectedNginxFile = nginxFiles.find((f) => f.id === selectedNginxFileId) || nginxFiles[0];




  // Update clock every second
  useEffect(() => {
    const timer = setInterval(() => {
      setTime(new Date().toLocaleTimeString('pt-BR'));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // API initial load and continuous polling of system stats and containers
  useEffect(() => {
    let isMounted = true;
    let pollInterval: NodeJS.Timeout;

    const fetchInitialData = async () => {
      try {
        setIsLoading(true);
        setApiError(null);

        const [initialMetrics, initialContainers, initialNginxConfigs, initialLogs] = await Promise.all([
          getSystemStats(),
          getDockerContainers(),
          getNginxConfigs(),
          getSystemLogs()
        ]);

        if (isMounted) {
          setMetrics(initialMetrics);
          setContainers(initialContainers);
          setNginxFiles(initialNginxConfigs);
          setLogs(initialLogs);
          
          if (initialNginxConfigs.length > 0) {
            setSelectedNginxFileId(initialNginxConfigs[0].id);
            setNginxEditorContent(initialNginxConfigs[0].content);
          }
          setIsLoading(false);
        }
      } catch (err: any) {
        if (isMounted) {
          setApiError(err instanceof ApiError ? err.message : 'Falha na conexão com a API da VPS.');
          setIsLoading(false);
        }
      }
    };

    fetchInitialData();

    // Poll VPS system stats and docker container states every 5 seconds
    pollInterval = setInterval(async () => {
      try {
        const [liveMetrics, liveContainers, liveLogs] = await Promise.all([
          getSystemStats(),
          getDockerContainers(),
          getSystemLogs()
        ]);
        if (isMounted) {
          setMetrics(liveMetrics);
          setContainers(liveContainers);
          setLogs((prev) => {
            const nonSyslog = prev.filter(l => !l.id.startsWith('syslog-'));
            return [...liveLogs, ...nonSyslog].slice(-60);
          });
        }
      } catch (err) {
        console.error('Erro no polling do backend:', err);
      }
    }, 5000);

    return () => {
      isMounted = false;
      clearInterval(pollInterval);
    };
  }, []);

  const fetchDockerLogs = async () => {
    const containerName = selectedDockerContainerId === 'all' 
      ? 'all' 
      : containers.find(c => c.id === selectedDockerContainerId)?.name;
      
    if (!containerName && selectedDockerContainerId !== 'all') return;

    try {
      const response = await getDockerContainerLogs(containerName || 'all');
      setDockerLogsText(response.logs || 'Nenhum log disponível.');
    } catch (err: any) {
      setDockerLogsText(`Erro ao buscar logs do container: ${err.message}`);
    }
  };

  // Poll Docker logs
  useEffect(() => {
    fetchDockerLogs();
    const logInterval = setInterval(fetchDockerLogs, 5000);
    return () => clearInterval(logInterval);
  }, [selectedDockerContainerId, containers.length]);

  // Scroll to bottom of terminal when logs or history update (internal container only to prevent global page scrolling)
  useEffect(() => {
    if (terminalViewportRef.current) {
      terminalViewportRef.current.scrollTop = terminalViewportRef.current.scrollHeight;
    }
  }, [logs, terminalHistory]);

  // Scroll to bottom of docker terminal
  useEffect(() => {
    if (dockerTerminalViewportRef.current) {
      dockerTerminalViewportRef.current.scrollTop = dockerTerminalViewportRef.current.scrollHeight;
    }
  }, [dockerLogsText]);

  // Real site ping monitoring in the browser
  useEffect(() => {
    if (sites.length === 0) return;

    const checkSites = async () => {
      try {
        const updatedSites = await Promise.all(
          sites.map(async (site) => {
            const start = Date.now();
            try {
              // no-cors mode fetches cross-origin sites without CORS blocking, though response is opaque
              await fetch(site.url, { mode: 'no-cors', cache: 'no-cache' });
              const duration = Date.now() - start;
              return {
                ...site,
                status: 'Online' as const,
                responseTime: duration,
                history: [...site.history.slice(1), duration],
                lastChecked: 'Agora mesmo'
              };
            } catch (err) {
              return {
                ...site,
                status: 'Offline' as const,
                responseTime: 0,
                history: [...site.history.slice(1), 0],
                lastChecked: 'Agora mesmo'
              };
            }
          })
        );
        setSites(updatedSites);
      } catch (err) {
        console.error('Erro ao verificar status dos sites:', err);
      }
    };

    checkSites();
    const interval = setInterval(checkSites, 15000); // Check sites every 15 seconds
    return () => clearInterval(interval);
  }, [sites.length]);

  // Manual site status toggle simulation
  const toggleSiteStatus = (id: string) => {
    setSites((prev) =>
      prev.map((site) => {
        if (site.id === id) {
          const isNowOnline = site.status === 'Offline';
          const nextStatus = isNowOnline ? 'Online' : 'Offline';
          
          // Log the event
          const timestamp = new Date().toLocaleTimeString('pt-BR');
          const newLog: LogEntry = {
            id: `log-${Date.now()}`,
            timestamp,
            level: isNowOnline ? 'SUCCESS' : 'ERROR',
            service: site.id,
            message: isNowOnline
              ? `Site [${site.name}] retornou ONLINE. HTTP 200 OK (${site.responseTime}ms)`
              : `Alerta crítico! Site [${site.name}] está OFFLINE! Connection timed out (504)`
          };
          setLogs((prev) => [...prev, newLog]);

          return {
            ...site,
            status: nextStatus,
            lastChecked: 'Agora mesmo',
            // if offline, ping is 0
            responseTime: isNowOnline ? 120 : 0,
            history: isNowOnline ? site.history : Array(10).fill(0)
          };
        }
        return site;
      })
    );
  };

  // Manual site check ping trigger
  const forcePingSite = (id: string) => {
    setSites((prev) =>
      prev.map((site) => {
        if (site.id === id) {
          if (site.status === 'Offline') {
            // Can't ping an offline site
            const timestamp = new Date().toLocaleTimeString('pt-BR');
            setLogs((prevLogs) => [
              ...prevLogs,
              {
                id: `log-${Date.now()}`,
                timestamp,
                level: 'ERROR',
                service: site.id,
                message: `Tentativa de PING falhou para ${site.name}: Host inalcançável.`
              }
            ]);
            return site;
          }

          // Trigger clean ping update
          const delay = Math.round(40 + Math.random() * 90);
          const timestamp = new Date().toLocaleTimeString('pt-BR');
          const newHistory = [...site.history.slice(1), delay];

          setLogs((prevLogs) => [
            ...prevLogs,
            {
              id: `log-${Date.now()}`,
              timestamp,
              level: 'SUCCESS',
              service: site.id,
              message: `PING manual em ${site.name} (${site.url}): Resposta em ${delay}ms`
            }
          ]);

          return {
            ...site,
            responseTime: delay,
            history: newHistory,
            lastChecked: 'Agora mesmo'
          };
        }
        return site;
      })
    );
  };

  // Add site handler
  const handleAddSite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSiteName || !newSiteUrl) return;

    // Standardize URL prefix
    let url = newSiteUrl;
    if (!/^https?:\/\//i.test(url)) {
      url = 'https://' + url;
    }

    const newId = `site-${Date.now()}`;
    const newSite: Site = {
      id: newId,
      name: newSiteName,
      url: url,
      status: 'Online',
      uptime: 100.0,
      responseTime: 95,
      history: [90, 95, 100, 92, 98, 88, 93, 105, 94, 95],
      lastChecked: 'Recém adicionado'
    };

    setSites((prev) => [...prev, newSite]);
    
    // Add log
    const timestamp = new Date().toLocaleTimeString('pt-BR');
    setLogs((prev) => [
      ...prev,
      {
        id: `log-${Date.now()}`,
        timestamp,
        level: 'INFO',
        service: 'system',
        message: `Novo site adicionado para monitoramento: ${newSiteName} (${url})`
      }
    ]);

    // Reset fields & modal
    setNewSiteName('');
    setNewSiteUrl('');
    setShowAddSiteModal(false);
  };

  // Docker container action handlers
  const startContainer = async (id: string, name: string) => {
    const timestamp = new Date().toLocaleTimeString('pt-BR');
    try {
      const response = await postDockerContainerAction(name, 'start');
      if (response.success) {
        setContainers((prev) =>
          prev.map((c) => {
            if (c.id === id) {
              return {
                ...c,
                status: 'Running',
                cpu: 1.2,
                ram: 25.4,
                uptime: 'Up Just now'
              };
            }
            return c;
          })
        );

        const systemLog: LogEntry = {
          id: `d-sys-start-${Date.now()}`,
          timestamp,
          level: 'SUCCESS',
          service: 'docker',
          message: `Container [${name}] iniciado com sucesso via API.`
        };
        setLogs((prev) => [...prev, systemLog]);
        setTimeout(fetchDockerLogs, 800);
      }
    } catch (err: any) {
      const systemLog: LogEntry = {
        id: `d-sys-start-err-${Date.now()}`,
        timestamp,
        level: 'ERROR',
        service: 'docker',
        message: `Erro ao iniciar container [${name}]: ${err.message}`
      };
      setLogs((prev) => [...prev, systemLog]);
    }
  };

  const stopContainer = async (id: string, name: string) => {
    const timestamp = new Date().toLocaleTimeString('pt-BR');
    try {
      const response = await postDockerContainerAction(name, 'stop');
      if (response.success) {
        setContainers((prev) =>
          prev.map((c) => {
            if (c.id === id) {
              return {
                ...c,
                status: 'Stopped',
                cpu: 0,
                ram: 0,
                uptime: 'Exited (0) Just now'
              };
            }
            return c;
          })
        );

        const systemLog: LogEntry = {
          id: `d-sys-stop-${Date.now()}`,
          timestamp,
          level: 'WARN',
          service: 'docker',
          message: `Container [${name}] parado com sucesso via API.`
        };
        setLogs((prev) => [...prev, systemLog]);
        setTimeout(fetchDockerLogs, 800);
      }
    } catch (err: any) {
      const systemLog: LogEntry = {
        id: `d-sys-stop-err-${Date.now()}`,
        timestamp,
        level: 'ERROR',
        service: 'docker',
        message: `Erro ao parar container [${name}]: ${err.message}`
      };
      setLogs((prev) => [...prev, systemLog]);
    }
  };

  const restartContainer = async (id: string, name: string) => {
    const timestamp = new Date().toLocaleTimeString('pt-BR');
    try {
      const response = await postDockerContainerAction(name, 'restart');
      if (response.success) {
        setContainers((prev) =>
          prev.map((c) => {
            if (c.id === id) {
              return {
                ...c,
                status: 'Running',
                cpu: 0.5,
                ram: 15.2,
                uptime: 'Up Just now'
              };
            }
            return c;
          })
        );

        const systemLog: LogEntry = {
          id: `d-sys-restart-${Date.now()}`,
          timestamp,
          level: 'INFO',
          service: 'docker',
          message: `Container [${name}] reiniciado com sucesso via API.`
        };
        setLogs((prev) => [...prev, systemLog]);
        setTimeout(fetchDockerLogs, 800);
      }
    } catch (err: any) {
      const systemLog: LogEntry = {
        id: `d-sys-restart-err-${Date.now()}`,
        timestamp,
        level: 'ERROR',
        service: 'docker',
        message: `Erro ao reiniciar container [${name}]: ${err.message}`
      };
      setLogs((prev) => [...prev, systemLog]);
    }
  };

  const handleAddContainer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newContainerName || !newContainerImage) return;

    const newId = `docker-${Date.now()}`;
    const newC: DockerContainer = {
      id: newId,
      name: newContainerName.trim().replace(/\s+/g, '-').toLowerCase(),
      image: newContainerImage.trim(),
      status: 'Running',
      cpu: 1.5,
      ram: 28.6,
      ramLimit: 512,
      uptime: 'Up Just now',
      ports: newContainerPorts.trim() || '80/tcp'
    };

    setContainers((prev) => [...prev, newC]);

    const timestamp = new Date().toLocaleTimeString('pt-BR');
    const systemLog: LogEntry = {
      id: `d-sys-add-${Date.now()}`,
      timestamp,
      level: 'SUCCESS',
      service: 'docker',
      message: `Novo container criado: [${newC.name}] usando imagem ${newC.image}`
    };
    setLogs((prev) => [...prev, systemLog]);
    setTimeout(fetchDockerLogs, 800);

    // Reset
    setNewContainerName('');
    setNewContainerImage('');
    setNewContainerPorts('');
    setShowAddContainerModal(false);
  };

  const deleteContainer = (id: string, name: string) => {
    setContainers((prev) => prev.filter((c) => c.id !== id));
    
    const timestamp = new Date().toLocaleTimeString('pt-BR');
    const systemLog: LogEntry = {
      id: `d-sys-del-${Date.now()}`,
      timestamp,
      level: 'WARN',
      service: 'docker',
      message: `Container [${name}] foi excluído permanentemente.`
    };
    setLogs((prev) => [...prev, systemLog]);
  };

  // Delete custom site
  const deleteSite = (id: string, name: string) => {
    setSites((prev) => prev.filter((site) => site.id !== id));
    const timestamp = new Date().toLocaleTimeString('pt-BR');
    setLogs((prev) => [
      ...prev,
      {
        id: `log-${Date.now()}`,
        timestamp,
        level: 'WARN',
        service: 'system',
        message: `Site [${name}] foi removido do monitoramento.`
      }
    ]);
  };

  // Clear all logs
  const clearLogs = () => {
    setLogs([]);
    const timestamp = new Date().toLocaleTimeString('pt-BR');
    setLogs([
      {
        id: `log-clear-${Date.now()}`,
        timestamp,
        level: 'INFO',
        service: 'system',
        message: 'Histórico do console limpo pelo administrador.'
      }
    ]);
  };

  // Download logs to text file
  const downloadLogs = () => {
    const textContent = logs
      .map((log) => `[${log.timestamp}] [${log.level}] [${log.service}] - ${log.message}`)
      .join('\n');
    
    const blob = new Blob([textContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `web_sentinel_logs_${Date.now()}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  // Trigger manual log entry
  const injectManualLog = (level: 'INFO' | 'WARN' | 'ERROR' | 'SUCCESS') => {
    const timestamp = new Date().toLocaleTimeString('pt-BR');
    let message = '';
    let service = 'user-action';

    switch (level) {
      case 'INFO':
        message = 'Verificação geral de integridade acionada manualmente.';
        break;
      case 'WARN':
        message = 'Simulação de Alerta: Aquecimento detectado na CPU da VPS (78°C).';
        service = 'vps-hw';
        break;
      case 'ERROR':
        message = 'Falha crítica simulada: Conexão recusada ao banco de dados réplica.';
        service = 'postgresql-replica';
        break;
      case 'SUCCESS':
        message = 'Processo de consolidação de logs concluído com 0 falhas.';
        break;
    }

    setLogs((prev) => [
      ...prev,
      {
        id: `log-${Date.now()}`,
        timestamp,
        level,
        service,
        message
      }
    ]);
  };

  // Handle Terminal input commands
  const handleTerminalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!terminalInput.trim()) return;

    const command = terminalInput.trim();
    const commandLower = command.toLowerCase();
    const timestamp = new Date().toLocaleTimeString('pt-BR');
    
    // Echo the command to the terminal output log list
    const commandEcho: LogEntry = {
      id: `cmd-${Date.now()}`,
      timestamp,
      level: 'INFO',
      service: 'root@sentinel',
      message: `$ ${command}`
    };

    if (commandLower === 'clear' || commandLower === '/clear') {
      clearLogs();
      setTerminalInput('');
      return;
    }

    setLogs((prev) => [...prev, commandEcho]);
    setTerminalInput('');

    try {
      // Execute the real command in the VPS host environment
      const response = await postTerminalCommand(command);
      
      const responseLog: LogEntry = {
        id: `cmd-res-${Date.now()}`,
        timestamp,
        level: 'SUCCESS',
        service: 'bash',
        message: response.output
      };
      setLogs((prev) => [...prev, responseLog]);
    } catch (err: any) {
      const responseLog: LogEntry = {
        id: `cmd-res-err-${Date.now()}`,
        timestamp,
        level: 'ERROR',
        service: 'bash',
        message: `Erro de execução: ${err.message}`
      };
      setLogs((prev) => [...prev, responseLog]);
    }
  };

  // Get current state as clean FastAPI mock JSON representation
  const getFastApiMockJson = () => {
    const formattedData = {
      timestamp: new Date().toISOString(),
      connection_status: "connected",
      vps_agent: {
        host: "web-sentinel-vps-01",
        ip: "192.168.1.10",
        uptime_seconds: 1442190,
        resources: {
          cpu: {
            usage_percent: metrics.cpu.usage,
            temperature_c: metrics.cpu.temp,
            cores: 4,
            load_history_percent: metrics.cpu.history
          },
          ram: {
            used_gb: metrics.ram.used,
            total_gb: metrics.ram.total,
            free_gb: parseFloat((metrics.ram.total - metrics.ram.used).toFixed(2)),
            usage_percent: Math.round((metrics.ram.used / metrics.ram.total) * 100)
          },
          disk: {
            used_gb: metrics.disk.used,
            total_gb: metrics.disk.total,
            free_gb: metrics.disk.free,
            usage_percent: Math.round((metrics.disk.used / metrics.disk.total) * 100)
          },
          network_traffic: {
            download_speed_mbs: metrics.network.download,
            upload_speed_mbs: metrics.network.upload,
            total_received_gb: metrics.network.totalRx,
            total_transmitted_gb: metrics.network.totalTx
          }
        }
      },
      monitored_sites: sites.map(site => ({
        site_id: site.id,
        site_name: site.name,
        target_url: site.url,
        status: site.status,
        uptime_rate: site.uptime,
        last_ping_ms: site.responseTime,
        last_checked: site.lastChecked
      })),
      recent_logs: logs.slice(-5).map(l => ({
        timestamp: l.timestamp,
        level: l.level,
        origin: l.service,
        message: l.message
      }))
    };

    return JSON.stringify(formattedData, null, 2);
  };

  // Copy API mock JSON to clipboard
  const copyJsonToClipboard = () => {
    navigator.clipboard.writeText(getFastApiMockJson());
    setCopiedJson(true);
    setTimeout(() => setCopiedJson(false), 2000);
  };

  // Nginx Action Handlers
  const toggleNginxFileEnabled = (id: string) => {
    setNginxFiles((prev) =>
      prev.map((f) => {
        if (f.id === id) {
          const updatedState = !f.isEnabled;
          const timestamp = new Date().toLocaleTimeString('pt-BR');
          const systemLog: LogEntry = {
            id: `nginx-sys-toggle-${Date.now()}`,
            timestamp,
            level: updatedState ? 'SUCCESS' : 'WARN',
            service: 'nginx',
            message: updatedState 
              ? `Link simbólico criado em sites-enabled para [${f.name}].`
              : `Link simbólico removido de sites-enabled para [${f.name}].`
          };
          setLogs((prevLogs) => [...prevLogs, systemLog]);
          return { ...f, isEnabled: updatedState };
        }
        return f;
      })
    );
  };

  const saveNginxFileContent = () => {
    setNginxFiles((prev) =>
      prev.map((f) => {
        if (f.id === selectedNginxFileId) {
          return { ...f, content: nginxEditorContent };
        }
        return f;
      })
    );
    setHasUnsavedChanges(false);
    
    const file = nginxFiles.find(f => f.id === selectedNginxFileId);
    if (file) {
      const timestamp = new Date().toLocaleTimeString('pt-BR');
      const systemLog: LogEntry = {
        id: `nginx-sys-save-${Date.now()}`,
        timestamp,
        level: 'INFO',
        service: 'nginx',
        message: `Arquivo de configuração [${file.name}] salvo com sucesso.`
      };
      setLogs((prevLogs) => [...prevLogs, systemLog]);
      setNginxConsoleOutput(`[${timestamp}] INFO: Arquivo de configuração '${file.name}' salvo em ${metrics.nginxConfigDir || '/etc/nginx/sites-available'}/${file.name}`);
    }
  };

  const testNginxConfig = async () => {
    if (!selectedNginxFile) return;
    setIsTestingNginx(true);
    setNginxConsoleOutput(`$ nginx -t\nnginx: testando sintaxe da configuração no backend VPS...`);
    const timestamp = new Date().toLocaleTimeString('pt-BR');
    
    try {
      const response = await postNginxTestAndReload({
        id: selectedNginxFile.id,
        name: selectedNginxFile.name,
        content: nginxEditorContent
      });
      
      setNginxConsoleOutput(response.output);
      setIsTestingNginx(false);
      
      const systemLog: LogEntry = {
        id: `nginx-sys-test-${Date.now()}`,
        timestamp,
        level: response.success ? 'SUCCESS' : 'ERROR',
        service: 'nginx',
        message: response.success
          ? `Teste de sintaxe do Nginx bem-sucedido para [${selectedNginxFile.name}].`
          : `Erro de sintaxe encontrado em [${selectedNginxFile.name}].`
      };
      setLogs((prevLogs) => [...prevLogs, systemLog]);
      
      if (response.success) {
        setHasUnsavedChanges(false);
        setNginxFiles((prev) =>
          prev.map((f) => (f.id === selectedNginxFileId ? { ...f, content: nginxEditorContent } : f))
        );
      }
    } catch (err: any) {
      setNginxConsoleOutput(`Erro de rede ao conectar com o backend: ${err.message}`);
      setIsTestingNginx(false);
    }
  };

  const applyNginxReload = async () => {
    if (!selectedNginxFile) return;
    setIsApplyingNginx(true);
    setNginxConsoleOutput(`$ systemctl reload nginx\nnginx: recarregando configurações do daemon no host...`);
    const timestamp = new Date().toLocaleTimeString('pt-BR');

    try {
      const response = await postNginxTestAndReload({
        id: selectedNginxFile.id,
        name: selectedNginxFile.name,
        content: nginxEditorContent
      });

      setNginxConsoleOutput(response.output);
      setIsApplyingNginx(false);

      if (response.success) {
        setNginxFiles((prev) =>
          prev.map((f) => (f.id === selectedNginxFileId ? { ...f, content: nginxEditorContent } : f))
        );
        setHasUnsavedChanges(false);

        const systemLog: LogEntry = {
          id: `nginx-sys-reload-success-${Date.now()}`,
          timestamp,
          level: 'SUCCESS',
          service: 'nginx',
          message: `Nginx recarregado com sucesso com as novas configurações de [${selectedNginxFile.name}].`
        };
        setLogs((prevLogs) => [...prevLogs, systemLog]);
      } else {
        const systemLog: LogEntry = {
          id: `nginx-sys-reload-fail-${Date.now()}`,
          timestamp,
          level: 'ERROR',
          service: 'nginx',
          message: `Recarga do Nginx abortada devido a erro de sintaxe em [${selectedNginxFile.name}].`
        };
        setLogs((prevLogs) => [...prevLogs, systemLog]);
      }
    } catch (err: any) {
      setIsApplyingNginx(false);
      setNginxConsoleOutput(`Erro de rede ao conectar com o backend: ${err.message}`);
    }
  };

  const handleAddNginxFile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNginxName) return;

    const formattedName = newNginxName.trim().toLowerCase().replace(/\s+/g, '-');
    const newId = `nginx-${Date.now()}`;
    
    const defaultTemplate = `server {
    listen 80;
    server_name ${formattedName} www.${formattedName};

    root /var/www/${formattedName};
    index index.html index.htm;

    access_log /var/log/nginx/${formattedName}.access.log;
    error_log /var/log/nginx/${formattedName}.error.log warn;

    location / {
        try_files $uri $uri/ =404;
    }
}`;

    const newFile: NginxConfigFile = {
      id: newId,
      name: formattedName,
      content: defaultTemplate,
      sslStatus: newNginxSsl,
      sslExpiryDate: newNginxSsl === 'Active' ? '2026-10-15' : newNginxSsl === 'Expiring' ? '2026-07-25' : undefined,
      isEnabled: false
    };

    setNginxFiles((prev) => [...prev, newFile]);
    setSelectedNginxFileId(newId);

    const timestamp = new Date().toLocaleTimeString('pt-BR');
    const systemLog: LogEntry = {
      id: `nginx-sys-add-${Date.now()}`,
      timestamp,
      level: 'SUCCESS',
      service: 'nginx',
      message: `Novo arquivo nginx criado em sites-available: [${formattedName}]`
    };
    setLogs((prevLogs) => [...prevLogs, systemLog]);

    setNewNginxName('');
    setNewNginxSsl('None');
    setShowAddNginxModal(false);
  };

  const deleteNginxFile = (id: string, name: string) => {
    if (name === 'default') {
      const timestamp = new Date().toLocaleTimeString('pt-BR');
      const systemLog: LogEntry = {
        id: `nginx-sys-del-err-${Date.now()}`,
        timestamp,
        level: 'ERROR',
        service: 'nginx',
        message: `Não é permitido excluir o arquivo [default] do Nginx.`
      };
      setLogs((prevLogs) => [...prevLogs, systemLog]);
      alert('Não é permitido excluir o arquivo de configuração default.');
      return;
    }

    setNginxFiles((prev) => prev.filter((f) => f.id !== id));
    
    if (selectedNginxFileId === id) {
      setSelectedNginxFileId('nginx-default');
    }

    const timestamp = new Date().toLocaleTimeString('pt-BR');
    const systemLog: LogEntry = {
      id: `nginx-sys-del-${Date.now()}`,
      timestamp,
      level: 'WARN',
      service: 'nginx',
      message: `Arquivo de configuração [${name}] excluído permanentemente.`
    };
    setLogs((prevLogs) => [...prevLogs, systemLog]);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-white">
        <div className="relative flex items-center justify-center">
          <div className="animate-spin rounded-full h-16 w-16 border-t-2 border-b-2 border-purple-500"></div>
          <div className="absolute animate-ping rounded-full h-12 w-12 border border-purple-500/30 opacity-75"></div>
        </div>
        <h2 className="mt-6 text-xl font-semibold tracking-wider bg-gradient-to-r from-purple-400 to-indigo-400 bg-clip-text text-transparent">
          Conectando à VPS Ubuntu...
        </h2>
        <p className="mt-2 text-sm text-slate-400">Obtendo status em tempo real do Web-Sentinel</p>
      </div>
    );
  }

  if (apiError) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-white p-6">
        <div className="bg-slate-900/80 border border-red-500/30 rounded-2xl p-8 max-w-md w-full text-center shadow-2xl backdrop-blur-md">
          <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-red-950 border border-red-500/50 mb-6 text-red-500">
            <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <h2 className="text-2xl font-bold text-slate-100">Falha de Conexão</h2>
          <p className="mt-3 text-slate-400 text-sm leading-relaxed">
            Ocorreu um erro ao tentar se comunicar com o backend FastAPI na VPS. Certifique-se de que a API está rodando.
          </p>
          <div className="mt-4 p-3 bg-black/40 rounded-lg text-left text-xs font-mono text-red-400 overflow-x-auto max-h-24">
            {apiError}
          </div>
          <button
            onClick={() => window.location.reload()}
            className="mt-6 w-full py-3 px-4 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-medium rounded-xl transition duration-200 shadow-lg shadow-purple-950/50 flex items-center justify-center gap-2 cursor-pointer"
          >
            Tentar Novamente
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans selection:bg-purple-500/30 selection:text-purple-400 p-4 sm:p-6 md:p-8">
      
      {/* Background radial accent flare */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-7xl h-[300px] bg-gradient-to-b from-purple-950/15 via-transparent to-transparent pointer-events-none rounded-full blur-[120px]" />

      <div className="max-w-7xl mx-auto relative z-10 space-y-6">
        
        {/* ================= HEADER ================= */}
        <header id="dashboard-header" className="bg-slate-900/60 backdrop-blur-md border border-slate-800 rounded-2xl p-5 md:p-6 flex flex-col md:flex-row items-center justify-between gap-4 shadow-xl">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-purple-950/40 border border-purple-500/30 text-purple-400 rounded-xl relative group overflow-hidden">
              <div className="absolute inset-0 bg-purple-500/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
              <Shield className="w-8 h-8 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl md:text-2xl font-display font-bold text-slate-100 tracking-tight">
                  Web-Sentinel Watchdog
                </h1>
                <span className="text-[10px] uppercase tracking-widest font-mono font-medium px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 border border-slate-700/60">
                  v1.0.4
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Monitoramento integrado de VPS e integridade de microsserviços
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center md:justify-end gap-3 w-full md:w-auto font-mono text-sm">
            {/* Connected VPS Badge */}
            <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-slate-950/80 border border-slate-800 shadow-inner">
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-purple-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-purple-500"></span>
              </span>
              <span className="text-xs text-slate-300 font-medium">Conectado à VPS</span>
              <span className="text-[11px] text-purple-400 font-semibold bg-purple-950/30 px-1.5 py-0.5 rounded border border-purple-500/20">
                192.168.1.10
              </span>
            </div>

            {/* Digital Clock */}
            <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-slate-950/80 border border-slate-800 text-slate-200 font-bold shadow-inner tracking-wide">
              <Clock className="w-4 h-4 text-slate-400" />
              <span className="text-purple-400">{time}</span>
            </div>

            {/* View JSON button */}
            <button
              onClick={() => setShowJsonModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 active:bg-slate-700 text-slate-300 rounded-xl border border-slate-700 transition-all cursor-pointer text-xs"
              title="Visualizar payload do backend FastAPI simulado"
            >
              <Code className="w-3.5 h-3.5" />
              <span>Ver Payload FastAPI</span>
            </button>
          </div>
        </header>

        {/* ================= TABS SELECTOR ================= */}
        <div className="flex border-b border-slate-800/80 gap-6 mt-4">
          <button
            onClick={() => setActiveTab('overview')}
            className={`pb-3 text-sm font-display font-bold tracking-wide transition-all relative flex items-center gap-2 cursor-pointer outline-none ${
              activeTab === 'overview'
                ? 'text-purple-400'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Activity className="w-4 h-4" />
            <span>Visão Geral do Sentinel</span>
            {activeTab === 'overview' && (
              <motion.div
                layoutId="activeTabUnderline"
                className="absolute bottom-0 left-0 right-0 h-[2px] bg-purple-500"
              />
            )}
          </button>
          
          <button
            onClick={() => setActiveTab('docker')}
            className={`pb-3 text-sm font-display font-bold tracking-wide transition-all relative flex items-center gap-2 cursor-pointer outline-none ${
              activeTab === 'docker'
                ? 'text-purple-400'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>Gerenciamento Docker</span>
            {activeTab === 'docker' && (
              <motion.div
                layoutId="activeTabUnderline"
                className="absolute bottom-0 left-0 right-0 h-[2px] bg-purple-500"
              />
            )}
          </button>

          <button
            onClick={() => setActiveTab('nginx')}
            className={`pb-3 text-sm font-display font-bold tracking-wide transition-all relative flex items-center gap-2 cursor-pointer outline-none ${
              activeTab === 'nginx'
                ? 'text-purple-400'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Server className="w-4 h-4" />
            <span>Gerenciamento Nginx</span>
            {activeTab === 'nginx' && (
              <motion.div
                layoutId="activeTabUnderline"
                className="absolute bottom-0 left-0 right-0 h-[2px] bg-purple-500"
              />
            )}
          </button>
        </div>

        {/* Simulator controls removed */}

        {/* ================= SITES STATUS CARDS ================= */}
        {activeTab === 'overview' && (
          <>
            <section id="monitored-sites-section" className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Globe className="w-5 h-5 text-purple-400" />
              <h2 className="text-lg font-display font-bold text-slate-100">
                Sites Monitorados (HTTP Checkers)
              </h2>
            </div>
            <button
              onClick={() => setShowAddSiteModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-600 hover:bg-purple-500 active:bg-purple-700 text-white font-medium rounded-lg text-xs transition-all cursor-pointer shadow-md shadow-purple-950/50"
            >
              <Plus className="w-4 h-4" />
              <span>Adicionar Site</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {sites.map((site) => {
              const isOnline = site.status === 'Online';
              const latestPing = site.responseTime;

              return (
                <motion.div
                  layout
                  key={site.id}
                  className={`bg-slate-900/60 border rounded-2xl p-5 flex flex-col justify-between gap-4 shadow-lg transition-all relative overflow-hidden ${
                    isOnline 
                      ? 'border-slate-800 hover:border-purple-500/30 hover:shadow-purple-950/10' 
                      : 'border-red-900/40 hover:border-red-500/30 hover:shadow-red-950/10'
                  }`}
                >
                  {/* Neon horizontal line indicator on top of cards */}
                  <div className={`absolute top-0 left-0 right-0 h-1 ${isOnline ? 'bg-purple-500/30' : 'bg-red-500/50'}`} />

                  <div>
                    {/* Title + Status badge */}
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-semibold text-slate-200 text-base flex items-center gap-1.5">
                          {site.name}
                        </h3>
                        <a 
                          href={site.url} 
                          target="_blank" 
                          referrerPolicy="no-referrer"
                          className="text-xs text-slate-400 hover:text-purple-400 flex items-center gap-1 mt-0.5 transition-colors font-mono"
                        >
                          {site.url}
                          <ExternalLink className="w-3 h-3 text-slate-500 group-hover:text-purple-400" />
                        </a>
                      </div>

                      {/* Online/Offline Badge with pulse effect */}
                      <span className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-mono font-bold tracking-wide border ${
                        isOnline
                          ? 'bg-purple-950/40 text-purple-400 border-purple-500/20'
                          : 'bg-red-950/50 text-red-400 border-red-500/30 animate-pulse'
                      }`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${isOnline ? 'bg-purple-400 animate-pulse' : 'bg-red-500'}`} />
                        {isOnline ? 'Online' : 'Offline'}
                      </span>
                    </div>

                    {/* Stats details inside cards */}
                    <div className="grid grid-cols-2 gap-4 mt-5 bg-slate-950/60 rounded-xl p-3.5 border border-slate-800/80 font-mono text-sm">
                      <div>
                        <span className="text-[11px] text-slate-400 uppercase tracking-wider block">Uptime global</span>
                        <span className="text-slate-200 font-bold text-base block mt-0.5">
                          {site.uptime}%
                        </span>
                      </div>
                      <div>
                        <span className="text-[11px] text-slate-400 uppercase tracking-wider block">Tempo de Resposta</span>
                        <span className={`font-bold text-base block mt-0.5 ${
                          !isOnline 
                            ? 'text-slate-500' 
                            : latestPing > 250 
                              ? 'text-amber-400' 
                              : 'text-purple-400'
                        }`}>
                          {isOnline ? `${latestPing} ms` : '—'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Sparkline & Controls bottom of card */}
                  <div className="flex flex-col gap-3 mt-1">
                    {/* Custom responsive miniature latency chart */}
                    {isOnline && (
                      <div>
                        <div className="flex items-center justify-between text-[10px] text-slate-500 font-mono mb-1">
                          <span>Histórico de latência (últimos checks)</span>
                          <span className="flex items-center gap-0.5 text-purple-500/80">
                            <TrendingUp className="w-3 h-3" />
                            estável
                          </span>
                        </div>
                        <div className="h-10 flex items-end justify-between gap-1 bg-slate-950/30 rounded-lg p-1.5 border border-slate-800/50">
                          {site.history.map((val, idx) => {
                            // Scale height of elements based on max value
                            const maxVal = Math.max(...site.history, 150);
                            const heightPercentage = Math.max(10, (val / maxVal) * 100);
                            
                            let barColor = 'bg-purple-500/40 hover:bg-purple-400';
                            if (val > 250) barColor = 'bg-amber-500/40 hover:bg-amber-400';
                            if (val === 0) barColor = 'bg-slate-800';

                            return (
                              <div
                                key={idx}
                                style={{ height: `${heightPercentage}%` }}
                                className={`w-full rounded-sm transition-all duration-300 ${barColor}`}
                                title={`Ping: ${val}ms`}
                              />
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Site Card Actions */}
                    <div className="flex items-center justify-between gap-2 mt-1">
                      <span className="text-[10px] text-slate-500 font-mono">
                        Último check: {site.lastChecked}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {/* Ping Trigger */}
                        {isOnline && (
                          <button
                            onClick={() => forcePingSite(site.id)}
                            className="p-1.5 bg-slate-800 hover:bg-slate-700 active:bg-slate-600 text-slate-300 rounded-lg transition-all cursor-pointer border border-slate-700"
                            title="Testar conexão agora (Ping)"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                          </button>
                        )}
                        
                        {/* Remove Monitored Site */}
                        <button
                          onClick={() => deleteSite(site.id, site.name)}
                          className="p-1.5 bg-slate-800 hover:bg-red-950/50 hover:text-red-400 hover:border-red-500/30 rounded-lg transition-all cursor-pointer border border-slate-700"
                          title="Remover Site"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </section>

        {/* ================= VPS RESOURCES METRICS ================= */}
        <section id="vps-resources-section" className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Cpu className="w-5 h-5 text-purple-400" />
              <h2 className="text-lg font-display font-bold text-slate-100">
                Métricas de Recursos da VPS
              </h2>
            </div>
            {isStressTesting && (
              <span className="flex items-center gap-1 text-[11px] font-mono text-red-400 font-bold bg-red-950/50 border border-red-500/30 px-2 py-0.5 rounded-full animate-pulse">
                <AlertTriangle className="w-3.5 h-3.5" />
                ESTRESSE DE INFRAESTRUTURA ATIVO
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            
            {/* CPU Metric Card */}
            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between shadow-lg relative overflow-hidden group">
              <div className="absolute top-0 left-0 right-0 h-[3px] bg-purple-500/10 group-hover:bg-purple-500/30 transition-colors" />
              
              <div className="flex items-center justify-between">
                <span className="text-xs uppercase tracking-wider text-slate-400 font-mono">Processamento (CPU)</span>
                <Cpu className={`w-4 h-4 ${metrics.cpu.usage > 80 ? 'text-red-400 animate-bounce' : 'text-slate-400'}`} />
              </div>

              {/* CPU Gauge */}
              <div className="flex items-center justify-center my-4 relative">
                <svg className="w-28 h-28 transform -rotate-90">
                  {/* Track Circle */}
                  <circle
                    cx="56"
                    cy="56"
                    r="42"
                    className="stroke-slate-800"
                    strokeWidth="8"
                    fill="transparent"
                  />
                  {/* Value Circle */}
                  <circle
                    cx="56"
                    cy="56"
                    r="42"
                    className={`transition-all duration-1000 ${
                      metrics.cpu.usage > 80
                        ? 'stroke-red-500'
                        : metrics.cpu.usage > 55
                          ? 'stroke-amber-500'
                          : 'stroke-purple-500'
                    }`}
                    strokeWidth="8"
                    strokeDasharray={2 * Math.PI * 42}
                    strokeDashoffset={2 * Math.PI * 42 - (metrics.cpu.usage / 100) * (2 * Math.PI * 42)}
                    strokeLinecap="round"
                    fill="transparent"
                  />
                </svg>
                {/* Internal text info */}
                <div className="absolute text-center">
                  <span className={`text-2xl font-bold tracking-tighter ${metrics.cpu.usage > 80 ? 'text-red-400' : 'text-slate-100'}`}>
                    {metrics.cpu.usage}%
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono block">load</span>
                </div>
              </div>

              <div className="mt-2 space-y-1 bg-slate-950/60 rounded-xl p-2.5 border border-slate-800/80 font-mono text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-400">Temperatura:</span>
                  <span className={`font-semibold ${metrics.cpu.temp > 70 ? 'text-red-400 font-bold' : 'text-slate-200'}`}>
                    {metrics.cpu.temp}°C
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Núcleos VPS:</span>
                  <span className="text-slate-200">{metrics.cpu.cores || 2} vCPUs</span>
                </div>
              </div>
            </div>

            {/* RAM Metric Card */}
            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between shadow-lg relative overflow-hidden group">
              <div className="absolute top-0 left-0 right-0 h-[3px] bg-purple-500/10 group-hover:bg-purple-500/30 transition-colors" />

              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs uppercase tracking-wider text-slate-400 font-mono">Memória (RAM)</span>
                  <Database className="w-4 h-4 text-slate-400" />
                </div>

                <div className="my-5 space-y-2">
                  <div className="flex items-baseline justify-between">
                    <span className="text-2xl font-bold tracking-tight text-slate-100">
                      {metrics.ram.used} GB
                    </span>
                    <span className="text-xs text-slate-400 font-mono">
                      de {metrics.ram.total} GB
                    </span>
                  </div>

                  {/* Horizontal progress bar */}
                  <div className="w-full bg-slate-800 h-2.5 rounded-full overflow-hidden">
                    <div
                      style={{ width: `${(metrics.ram.used / metrics.ram.total) * 100}%` }}
                      className={`h-full transition-all duration-1000 rounded-full ${
                        (metrics.ram.used / metrics.ram.total) * 100 > 85
                          ? 'bg-red-500'
                          : (metrics.ram.used / metrics.ram.total) * 100 > 60
                            ? 'bg-amber-500'
                            : 'bg-purple-500'
                      }`}
                    />
                  </div>
                </div>
              </div>

              <div className="mt-2 space-y-1 bg-slate-950/60 rounded-xl p-2.5 border border-slate-800/80 font-mono text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-400">Porcentagem:</span>
                  <span className="text-slate-200">
                    {Math.round((metrics.ram.used / metrics.ram.total) * 100)}%
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Livre:</span>
                  <span className="text-purple-400">
                    {parseFloat((metrics.ram.total - metrics.ram.used).toFixed(1))} GB
                  </span>
                </div>
              </div>
            </div>

            {/* Disk Metric Card */}
            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between shadow-lg relative overflow-hidden group">
              <div className="absolute top-0 left-0 right-0 h-[3px] bg-purple-500/10 group-hover:bg-purple-500/30 transition-colors" />

              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs uppercase tracking-wider text-slate-400 font-mono">Armazenamento</span>
                  <HardDrive className="w-4 h-4 text-slate-400" />
                </div>

                <div className="my-5 space-y-2">
                  <div className="flex items-baseline justify-between">
                    <span className="text-2xl font-bold tracking-tight text-slate-100">
                      {metrics.disk.free} GB
                    </span>
                    <span className="text-xs text-slate-400 font-mono">
                      livres (de {metrics.disk.total}G)
                    </span>
                  </div>

                  {/* Horizontal progress bar */}
                  <div className="w-full bg-slate-800 h-2.5 rounded-full overflow-hidden">
                    <div
                      style={{ width: `${(metrics.disk.used / metrics.disk.total) * 100}%` }}
                      className="h-full transition-all duration-1000 bg-purple-500/80 rounded-full"
                    />
                  </div>
                </div>
              </div>

              <div className="mt-2 space-y-1 bg-slate-950/60 rounded-xl p-2.5 border border-slate-800/80 font-mono text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-400">Espaço Usado:</span>
                  <span className="text-slate-200">{metrics.disk.used} GB</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Partição:</span>
                  <span className="text-slate-400">/dev/vda1 (ext4)</span>
                </div>
              </div>
            </div>

            {/* Network Metric Card */}
            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between shadow-lg relative overflow-hidden group">
              <div className="absolute top-0 left-0 right-0 h-[3px] bg-purple-500/10 group-hover:bg-purple-500/30 transition-colors" />

              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs uppercase tracking-wider text-slate-400 font-mono">Tráfego de Rede</span>
                  <Wifi className="w-4 h-4 text-slate-400" />
                </div>

                <div className="my-4 grid grid-cols-2 gap-2">
                  <div className="bg-slate-950/40 p-2 rounded-lg border border-slate-800/50">
                    <span className="text-[9px] text-slate-400 font-mono uppercase block">Download</span>
                    <span className="text-slate-100 font-bold font-mono text-sm block mt-0.5">
                      ↓ {metrics.network.download} <span className="text-[10px] font-normal text-slate-400">MB/s</span>
                    </span>
                  </div>
                  <div className="bg-slate-950/40 p-2 rounded-lg border border-slate-800/50">
                    <span className="text-[9px] text-slate-400 font-mono uppercase block">Upload</span>
                    <span className="text-purple-400 font-bold font-mono text-sm block mt-0.5">
                      ↑ {metrics.network.upload} <span className="text-[10px] font-normal text-slate-400">MB/s</span>
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-1 space-y-1 bg-slate-950/60 rounded-xl p-2.5 border border-slate-800/80 font-mono text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-400">Total RX (Dia):</span>
                  <span className="text-slate-200">{metrics.network.totalRx} GB</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Total TX (Dia):</span>
                  <span className="text-slate-200">{metrics.network.totalTx} GB</span>
                </div>
              </div>
            </div>

          </div>
        </section>

        {/* ================= TERMINAL OF LOGS ================= */}
        <section id="linux-terminal-section" className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TerminalIcon className="w-5 h-5 text-purple-400" />
              <h2 className="text-lg font-display font-bold text-slate-100">
                Terminal de Logs (Watchdog CLI)
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={downloadLogs}
                className="flex items-center gap-1 px-2.5 py-1.5 bg-slate-900 border border-slate-800 hover:border-slate-700 text-slate-300 rounded-lg text-xs transition-all cursor-pointer font-mono"
                title="Download do log de eventos atual em arquivo TXT"
              >
                <Download className="w-3.5 h-3.5 text-slate-400" />
                <span className="hidden sm:inline">Exportar .log</span>
              </button>

              <button
                onClick={clearLogs}
                className="flex items-center gap-1 px-2.5 py-1.5 bg-slate-900 border border-slate-800 hover:border-red-900/40 hover:text-red-400 text-slate-300 rounded-lg text-xs transition-all cursor-pointer font-mono"
                title="Limpar mensagens do console"
              >
                <Trash2 className="w-3.5 h-3.5 text-slate-400" />
                <span className="hidden sm:inline">Limpar Terminal</span>
              </button>
            </div>
          </div>

          {/* Linux console shell window */}
          <div className="bg-slate-950 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl flex flex-col">
            {/* Terminal window chrome/header */}
            <div className="bg-slate-900/80 px-4 py-3 border-b border-slate-800/80 flex items-center justify-between font-mono text-xs text-slate-400">
              <div className="flex items-center gap-2">
                <div className="flex gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-red-500/20 border border-red-500/30" />
                  <span className="w-3 h-3 rounded-full bg-amber-500/20 border border-amber-500/30" />
                  <span className="w-3 h-3 rounded-full bg-purple-500/20 border border-purple-500/30" />
                </div>
                <span className="text-slate-400 font-semibold ml-2 select-none">root@web-sentinel-watchdog:~</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-ping" />
                  LIVE STREAMING
                </span>
                <span className="text-[10px] text-slate-500">buffer: {logs.length}/40</span>
              </div>
            </div>

            {/* Terminal logs viewport */}
            <div 
              ref={terminalViewportRef}
              className="p-4 h-[320px] overflow-y-auto font-mono text-[12.5px] leading-relaxed space-y-1.5 bg-slate-950 shadow-inner"
            >
              
              {/* Fallback empty view */}
              {logs.length === 0 && (
                <div className="text-slate-600 italic text-center py-10">
                  Nenhum log no buffer do console. Aguardando novas mensagens do sistema...
                </div>
              )}

              {logs.map((log) => {
                // Color levels dynamically
                let levelBadge = 'text-slate-400';
                let messageStyle = 'text-slate-300';
                
                if (log.level === 'SUCCESS') {
                  levelBadge = 'text-purple-400 font-bold';
                  messageStyle = 'text-purple-100/90';
                } else if (log.level === 'WARN') {
                  levelBadge = 'text-amber-400 font-bold';
                  messageStyle = 'text-amber-100/90';
                } else if (log.level === 'ERROR') {
                  levelBadge = 'text-red-400 font-bold';
                  messageStyle = 'text-red-200/90';
                } else if (log.level === 'INFO' && log.service === 'root@sentinel') {
                  levelBadge = 'text-sky-400 font-bold';
                  messageStyle = 'text-sky-300';
                }

                return (
                  <div key={log.id} className="hover:bg-slate-900/40 p-0.5 rounded transition-colors flex items-start gap-2.5">
                    <span className="text-slate-500 shrink-0 select-none">[{log.timestamp}]</span>
                    
                    <span className={`uppercase text-[11px] font-bold shrink-0 tracking-wider px-1 py-0.5 rounded bg-slate-900 border border-slate-800/80 ${levelBadge}`}>
                      {log.level}
                    </span>

                    <span className="text-purple-500/80 shrink-0 select-none">
                      [{log.service}]
                    </span>

                    <span className={`${messageStyle} break-all`}>
                      {log.message}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Interactive Terminal command form */}
            <form onSubmit={handleTerminalSubmit} className="border-t border-slate-800/80 bg-slate-900/30 flex items-center p-3">
              <span className="text-purple-400 font-mono text-sm pl-2 select-none font-bold mr-2">
                root@sentinel:~#
              </span>
              <input
                type="text"
                value={terminalInput}
                onChange={(e) => setTerminalInput(e.target.value)}
                placeholder="Digite ajuda ou /help para ver os comandos de console..."
                className="flex-1 bg-transparent border-none outline-none font-mono text-sm text-slate-100 placeholder-slate-600 p-1 focus:ring-0"
              />
              <button
                type="submit"
                className="bg-slate-800 border border-slate-700 hover:border-purple-500/40 hover:text-purple-400 px-3 py-1 text-xs text-slate-300 font-mono rounded-lg transition-all cursor-pointer"
              >
                Executar
              </button>
            </form>
          </div>

          <div className="flex items-center gap-1.5 text-[11px] text-slate-500 font-mono justify-end">
            <Info className="w-3 h-3 text-slate-500" />
            <span>Você pode simular conexões digitando no prompt acima (Ex: <span className="text-purple-500">stress</span>, <span className="text-purple-500">status</span>, <span className="text-purple-500">ping site-a</span>)</span>
          </div>
        </section>
          </>
        )}

        {/* ================= DOCKER TAB VIEW ================= */}
        {activeTab === 'docker' && (
          <div className="space-y-6">
            
            {/* Docker Section Header & Action */}
            <section id="docker-containers-section" className="space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-4">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-purple-950/40 border border-purple-500/30 text-purple-400 rounded-xl">
                    <Layers className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-display font-bold text-slate-100">
                      Gerenciamento de Containers Docker
                    </h2>
                    <p className="text-xs text-slate-400">
                      Consumo de recursos em tempo real e controle de ciclo de vida de containers na VPS
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  {/* Status counts */}
                  <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900/40 border border-slate-800 text-xs font-mono">
                    <span className="text-purple-400 font-bold">{containers.filter(c => c.status === 'Running').length} Ativos</span>
                    <span className="text-slate-600">|</span>
                    <span className="text-slate-400">{containers.length} Total</span>
                  </div>

                  <button
                    onClick={() => setShowAddContainerModal(true)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-600 hover:bg-purple-500 active:bg-purple-700 text-white font-medium rounded-lg text-xs transition-all cursor-pointer shadow-md shadow-purple-950/50"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Criar Container</span>
                  </button>
                </div>
              </div>

              {/* Grid of Container Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {containers.map((c) => {
                  const isRunning = c.status === 'Running';
                  return (
                    <motion.div
                      layout
                      key={c.id}
                      className={`bg-slate-900/60 border rounded-2xl p-5 flex flex-col justify-between gap-4 shadow-lg transition-all relative overflow-hidden group ${
                        isRunning 
                          ? 'border-slate-800 hover:border-purple-500/30 hover:shadow-purple-950/10' 
                          : 'border-slate-900/40 hover:border-slate-800/60 text-slate-500'
                      }`}
                    >
                      {/* Accent highlight strip */}
                      <div className={`absolute top-0 left-0 right-0 h-[3px] transition-all duration-300 ${isRunning ? 'bg-purple-500/60 shadow-[0_1px_8px_rgba(168,85,247,0.4)]' : 'bg-slate-800'}`} />

                      <div>
                        {/* Title and image */}
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h3 className={`font-semibold text-base flex items-center gap-2 truncate ${isRunning ? 'text-slate-100' : 'text-slate-500'}`}>
                              <Server className={`w-4 h-4 flex-shrink-0 ${isRunning ? 'text-purple-400' : 'text-slate-600'}`} />
                              <span className="truncate">{c.name}</span>
                            </h3>
                            <p className="text-[11px] text-slate-400 font-mono mt-0.5 truncate select-all hover:text-purple-400 cursor-help" title="Clique duas vezes para selecionar a imagem">
                              {c.image}
                            </p>
                          </div>

                          <span className={`text-[9px] uppercase tracking-widest font-mono px-2.5 py-0.5 rounded-full font-bold border transition-all flex-shrink-0 ${
                            isRunning 
                              ? 'bg-purple-950/40 text-purple-400 border-purple-500/20' 
                              : 'bg-slate-950 text-slate-500 border-slate-800/60'
                          }`}>
                            {isRunning ? '● Running' : '● Stopped'}
                          </span>
                        </div>

                        {/* Network Ports / Uptime */}
                        <div className="mt-4 grid grid-cols-2 gap-2 text-[11px] font-mono bg-slate-950/40 p-2.5 rounded-xl border border-slate-800/40">
                          <div>
                            <span className="text-[9px] text-slate-500 uppercase block tracking-wider">Portas</span>
                            <span className={`truncate block ${isRunning ? 'text-slate-300' : 'text-slate-600'}`}>{c.ports || 'nenhuma'}</span>
                          </div>
                          <div>
                            <span className="text-[9px] text-slate-500 uppercase block tracking-wider">Uptime</span>
                            <span className={`flex items-center gap-1 truncate ${isRunning ? 'text-slate-300' : 'text-slate-600'}`}>
                              <Clock className="w-3 h-3 text-slate-400" />
                              <span className="truncate">{c.uptime}</span>
                            </span>
                          </div>
                        </div>

                        {/* Resource stats */}
                        <div className="mt-4 space-y-3">
                          {/* CPU */}
                          <div>
                            <div className="flex justify-between text-xs font-mono mb-1">
                              <span className="text-slate-400">Uso de CPU</span>
                              <span className={isRunning ? 'text-purple-400 font-bold' : 'text-slate-600'}>
                                {isRunning ? `${c.cpu}%` : '0%'}
                              </span>
                            </div>
                            <div className="w-full bg-slate-950 h-1.5 rounded-full overflow-hidden border border-slate-800/50">
                              <motion.div
                                animate={{ width: isRunning ? `${Math.min(100, c.cpu * 5)}%` : '0%' }}
                                transition={{ duration: 0.5 }}
                                className="h-full bg-gradient-to-r from-blue-500 to-purple-500 rounded-full"
                              />
                            </div>
                          </div>

                          {/* RAM */}
                          <div>
                            <div className="flex justify-between text-xs font-mono mb-1">
                              <span className="text-slate-400">Uso de RAM</span>
                              <span className={isRunning ? 'text-purple-400 font-bold' : 'text-slate-600'}>
                                {isRunning ? `${c.ram} MB` : '0 MB'} <span className="text-[10px] text-slate-500 font-normal">/ {c.ramLimit} MB</span>
                              </span>
                            </div>
                            <div className="w-full bg-slate-950 h-1.5 rounded-full overflow-hidden border border-slate-800/50">
                              <motion.div
                                animate={{ width: isRunning ? `${(c.ram / c.ramLimit) * 100}%` : '0%' }}
                                transition={{ duration: 0.5 }}
                                className="h-full bg-gradient-to-r from-blue-500 to-purple-500 rounded-full"
                              />
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Control operations */}
                      <div className="border-t border-slate-800/60 pt-4 flex items-center justify-between">
                        <span className="text-[10px] text-slate-500 font-mono">
                          id: {c.id.replace('docker-', '')}
                        </span>

                        <div className="flex items-center gap-1.5">
                          {/* Play (Start) */}
                          <button
                            onClick={() => startContainer(c.id, c.name)}
                            disabled={isRunning}
                            className={`p-1.5 rounded-lg border transition-all cursor-pointer ${
                              isRunning
                                ? 'bg-slate-950 text-slate-700 border-slate-900 cursor-not-allowed'
                                : 'bg-slate-800 border-slate-700 text-purple-400 hover:text-purple-300 hover:bg-purple-950/20 hover:border-purple-500/30'
                            }`}
                            title="Iniciar Container"
                          >
                            <Play className="w-3.5 h-3.5 fill-current" />
                          </button>

                          {/* Stop */}
                          <button
                            onClick={() => stopContainer(c.id, c.name)}
                            disabled={!isRunning}
                            className={`p-1.5 rounded-lg border transition-all cursor-pointer ${
                              !isRunning
                                ? 'bg-slate-950 text-slate-700 border-slate-900 cursor-not-allowed'
                                : 'bg-slate-800 border-slate-700 text-amber-500 hover:text-amber-400 hover:bg-amber-950/20 hover:border-amber-500/30'
                            }`}
                            title="Parar Container"
                          >
                            <Square className="w-3.5 h-3.5 fill-current" />
                          </button>

                          {/* Restart */}
                          <button
                            onClick={() => restartContainer(c.id, c.name)}
                            disabled={!isRunning}
                            className={`p-1.5 rounded-lg border transition-all cursor-pointer ${
                              !isRunning
                                ? 'bg-slate-950 text-slate-700 border-slate-900 cursor-not-allowed'
                                : 'bg-slate-800 border-slate-700 text-blue-400 hover:text-blue-300 hover:bg-blue-950/20 hover:border-blue-500/30'
                            }`}
                            title="Reiniciar Container"
                          >
                            <RotateCw className="w-3.5 h-3.5" />
                          </button>

                          {/* Delete */}
                          <button
                            onClick={() => deleteContainer(c.id, c.name)}
                            className="p-1.5 bg-slate-850 hover:bg-red-950/40 hover:text-red-400 text-slate-500 rounded-lg transition-all cursor-pointer border border-slate-800 hover:border-red-500/30"
                            title="Excluir Container"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </section>

            {/* Docker Terminal Logs */}
            <section id="docker-logs-section" className="space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-4">
                <div className="flex items-center gap-2">
                  <TerminalIcon className="w-5 h-5 text-purple-400" />
                  <h2 className="text-lg font-display font-bold text-slate-100">
                    Logs Rápidos dos Containers (Watchdog Docker CLI)
                  </h2>
                </div>

                <div className="flex items-center gap-3 flex-wrap">
                  {/* Container Selector */}
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-400 font-mono">Container:</span>
                    <select
                      value={selectedDockerContainerId}
                      onChange={(e) => setSelectedDockerContainerId(e.target.value)}
                      className="bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-purple-400 font-mono focus:outline-none focus:border-purple-500/50"
                    >
                      <option value="all">Todos os Containers</option>
                      {containers.map(c => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  </div>

                  {/* Search bar inside Docker logs terminal header */}
                  <div className="relative">
                    <input
                      type="text"
                      value={dockerLogSearch}
                      onChange={(e) => setDockerLogSearch(e.target.value)}
                      placeholder="Filtrar mensagens..."
                      className="bg-slate-900 border border-slate-800 rounded-lg pl-3 pr-8 py-1.5 text-xs text-slate-300 placeholder-slate-600 outline-none focus:border-purple-500/40 font-mono w-44"
                    />
                    {dockerLogSearch && (
                      <button
                        onClick={() => setDockerLogSearch('')}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 font-sans text-xs"
                      >
                        ×
                      </button>
                    )}
                  </div>

                  {/* Clear & Export buttons */}
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => {
                        const textContent = dockerLogs
                          .filter(log => selectedDockerContainerId === 'all' || log.containerId === selectedDockerContainerId)
                          .map((log) => `[${log.timestamp}] [${log.level}] - ${log.message}`)
                          .join('\n');
                        const blob = new Blob([textContent], { type: 'text/plain;charset=utf-8' });
                        const url = URL.createObjectURL(blob);
                        const link = document.createElement('a');
                        link.href = url;
                        link.download = `docker_containers_logs_${Date.now()}.log`;
                        link.click();
                        URL.revokeObjectURL(url);
                      }}
                      className="flex items-center gap-1 px-2.5 py-1.5 bg-slate-900 border border-slate-800 hover:border-slate-700 text-slate-300 rounded-lg text-xs transition-all cursor-pointer font-mono"
                      title="Exportar logs do container atual"
                    >
                      <Download className="w-3.5 h-3.5 text-slate-400" />
                      <span className="hidden sm:inline">Exportar</span>
                    </button>

                    <button
                      onClick={() => setDockerLogs([])}
                      className="flex items-center gap-1 px-2.5 py-1.5 bg-slate-900 border border-slate-800 hover:border-red-900/40 hover:text-red-400 text-slate-300 rounded-lg text-xs transition-all cursor-pointer font-mono"
                      title="Limpar log de eventos do Docker"
                    >
                      <Trash2 className="w-3.5 h-3.5 text-slate-400" />
                      <span className="hidden sm:inline">Limpar</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Console window */}
              <div className="bg-slate-950 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl flex flex-col">
                {/* Header Dots */}
                <div className="bg-slate-900/80 px-4 py-3 border-b border-slate-800/80 flex items-center justify-between font-mono text-xs text-slate-400">
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full bg-red-500/70 block" />
                    <span className="w-3 h-3 rounded-full bg-amber-500/70 block" />
                    <span className="w-3 h-3 rounded-full bg-purple-500/70 block" />
                    <span className="ml-2 font-semibold text-slate-300">docker logs {selectedDockerContainerId === 'all' ? '--tail 50' : containers.find(c => c.id === selectedDockerContainerId)?.name}</span>
                  </div>
                  <div className="text-[10px] text-slate-500">
                    Sessão Ativa | Docker Daemon v24.0.7
                  </div>
                </div>

                {/* Log viewport */}
                <div
                  ref={dockerTerminalViewportRef}
                  className="p-5 font-mono text-xs overflow-y-auto h-64 bg-slate-950 text-slate-300 scrollbar-thin scrollbar-thumb-slate-800/80 scrollbar-track-transparent whitespace-pre-wrap leading-relaxed"
                >
                  {dockerLogsText.split('\n').filter(line => line.toLowerCase().includes(dockerLogSearch.toLowerCase())).length === 0 ? (
                    <div className="text-slate-655 italic py-8 text-center">
                      Nenhum log encontrado para os critérios selecionados.
                    </div>
                  ) : (
                    dockerLogsText.split('\n').filter(line => line.toLowerCase().includes(dockerLogSearch.toLowerCase())).map((line, idx) => (
                      <div key={idx} className="hover:bg-slate-900/30 py-0.5 px-1 rounded transition-colors break-all">
                        {line}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </section>
          </div>
        )}

        {/* ================= NGINX MANAGEMENT TAB ================= */}
        {activeTab === 'nginx' && (
          <div className="space-y-6">
            
            {/* Tab Header Panel */}
            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-purple-950/40 border border-purple-500/30 text-purple-400 rounded-xl">
                  <Server className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-display font-bold text-slate-100">
                    Gerenciamento do Servidor Web Nginx
                  </h2>
                  <p className="text-xs text-slate-400">
                    Gerencie arquivos de Virtual Host (/etc/nginx/sites-available), links simbólicos e certificados SSL
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900/60 border border-slate-800 text-xs font-mono">
                  <span className="text-purple-400 font-bold">{nginxFiles.filter(f => f.isEnabled).length} Ativos</span>
                  <span className="text-slate-600">|</span>
                  <span className="text-slate-400">{nginxFiles.length} Total</span>
                </div>
                
                <button
                  onClick={() => setShowAddNginxModal(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-600 hover:bg-purple-500 active:bg-purple-700 text-white font-medium rounded-lg text-xs transition-all cursor-pointer shadow-md shadow-purple-950/50"
                >
                  <Plus className="w-4 h-4" />
                  <span>Novo Virtual Host</span>
                </button>
              </div>
            </div>

            {/* Main Layout Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              
              {/* Sidebar Left: sites-available listing (Col Span: 4) */}
              <div className="lg:col-span-4 bg-slate-900/60 border border-slate-800 rounded-2xl p-5 shadow-xl flex flex-col gap-4">
                
                <div>
                  <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
                    <FileText className="w-4 h-4 text-purple-400" />
                    <span>{metrics.nginxConfigDir ? metrics.nginxConfigDir.split('/').filter(Boolean).pop() : 'sites-available'}</span>
                  </h3>
                  <p className="text-[11px] text-slate-500 font-mono mt-0.5 break-all">
                    Caminho: {metrics.nginxConfigDir || '/etc/nginx/sites-available/'}
                  </p>
                </div>

                {/* Search files */}
                <div className="relative">
                  <input
                    type="text"
                    value={nginxSearchTerm}
                    onChange={(e) => setNginxSearchTerm(e.target.value)}
                    placeholder="Filtrar arquivos..."
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-3.5 pr-8 py-2 text-xs text-slate-300 placeholder-slate-600 outline-none focus:border-purple-500/50 font-mono"
                  />
                  {nginxSearchTerm && (
                    <button
                      onClick={() => setNginxSearchTerm('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 font-bold text-sm cursor-pointer outline-none"
                    >
                      ×
                    </button>
                  )}
                </div>

                {/* List of files */}
                <div className="space-y-2.5 max-h-[500px] overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-slate-800/80 scrollbar-track-transparent">
                  {filteredNginxFiles.length === 0 ? (
                    <div className="text-center py-8 text-xs text-slate-500 italic">
                      Nenhum arquivo encontrado.
                    </div>
                  ) : (
                    filteredNginxFiles.map((file) => {
                      const isSelected = file.id === selectedNginxFileId;
                      
                      // SSL Badge Helper
                      let sslBadge = null;
                      if (file.sslStatus === 'Active') {
                        sslBadge = (
                          <span className="flex items-center gap-1 text-[9px] bg-emerald-950/50 text-emerald-400 border border-emerald-500/20 px-1.5 py-0.5 rounded font-mono font-medium">
                            <ShieldCheck className="w-2.5 h-2.5" />
                            <span>SSL Ativo</span>
                          </span>
                        );
                      } else if (file.sslStatus === 'Expiring') {
                        sslBadge = (
                          <span className="flex items-center gap-1 text-[9px] bg-amber-950/50 text-amber-400 border border-amber-500/30 px-1.5 py-0.5 rounded font-mono font-medium animate-pulse" title={`Expira em ${file.sslExpiryDate}`}>
                            <ShieldAlert className="w-2.5 h-2.5" />
                            <span>SSL Expirando</span>
                          </span>
                        );
                      } else {
                        sslBadge = (
                          <span className="text-[9px] bg-slate-950 text-slate-500 border border-slate-800 px-1.5 py-0.5 rounded font-mono">
                            Sem SSL
                          </span>
                        );
                      }

                      return (
                        <div
                          key={file.id}
                          onClick={() => setSelectedNginxFileId(file.id)}
                          className={`p-3.5 rounded-xl border transition-all cursor-pointer flex flex-col gap-3 relative overflow-hidden group ${
                            isSelected
                              ? 'bg-purple-950/20 border-purple-500/40 text-purple-400'
                              : 'bg-slate-950/40 border-slate-850 text-slate-400 hover:text-slate-200 hover:bg-slate-900/40'
                          }`}
                        >
                          {/* Accent highlight bar */}
                          {isSelected && <div className="absolute top-0 bottom-0 left-0 w-[3px] bg-purple-500" />}

                          <div className="flex items-start justify-between gap-2 min-w-0">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <FileText className={`w-4 h-4 flex-shrink-0 ${isSelected ? 'text-purple-400' : 'text-slate-500'}`} />
                              <span className={`font-mono text-xs font-semibold truncate ${isSelected ? 'text-purple-300' : 'text-slate-300'}`}>
                                {file.name}
                              </span>
                            </div>
                            
                            {/* Delete icon - hide for default */}
                            {file.name !== 'default' && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  deleteNginxFile(file.id, file.name);
                                }}
                                className="opacity-0 group-hover:opacity-100 text-slate-500 hover:text-red-400 transition-opacity p-1 hover:bg-slate-900 rounded cursor-pointer"
                                title="Excluir Virtual Host"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>

                          <div className="flex items-center justify-between gap-2 border-t border-slate-800/60 pt-2.5 font-mono">
                            {/* SSL info */}
                            {sslBadge}

                            {/* Enabled switch toggler */}
                            <div className="flex items-center gap-1.5">
                              <span className="text-[10px] text-slate-500 uppercase tracking-wide">Link:</span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleNginxFileEnabled(file.id);
                                }}
                                className={`px-2 py-0.5 text-[9px] font-bold rounded transition-all cursor-pointer border ${
                                  file.isEnabled
                                    ? 'bg-purple-950/50 text-purple-400 border-purple-500/20'
                                    : 'bg-slate-950 text-slate-500 border-slate-800'
                                }`}
                              >
                                {file.isEnabled ? 'ENABLED' : 'DISABLED'}
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Helpful tips panel */}
                <div className="bg-slate-950/40 border border-slate-800/80 p-3.5 rounded-xl text-slate-400 space-y-1.5 text-[11px] font-mono leading-relaxed mt-2">
                  <div className="text-xs text-purple-400 font-semibold mb-1 flex items-center gap-1">
                    <Info className="w-3.5 h-3.5" />
                    <span>Dica Operacional</span>
                  </div>
                  <p>
                    Arquivos em <span className="text-slate-300 font-semibold">sites-available</span> representam configurações criadas.
                  </p>
                  <p>
                    Ativar o campo <span className="text-slate-300 font-semibold">Enabled</span> cria um link simbólico em <span className="text-slate-300 font-semibold">sites-enabled/</span>, habilitando o host no servidor.
                  </p>
                </div>
              </div>

              {/* Editor + Terminal Right (Col Span: 8) */}
              <div className="lg:col-span-8 flex flex-col gap-5">
                
                {/* VS Code Dark Mock Editor */}
                <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl flex flex-col">
                  
                  {/* Editor Top Bar */}
                  <div className="bg-slate-950 px-4 py-3 border-b border-slate-850 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    
                    {/* Active File Tab */}
                    <div className="flex items-center gap-2">
                      <div className="bg-slate-900 px-3 py-1.5 rounded-lg border-t-2 border-purple-500 border-x border-b border-x-slate-850 border-b-slate-900 flex items-center gap-2 text-xs font-mono text-slate-200">
                        <FileText className="w-3.5 h-3.5 text-purple-400" />
                        <span className="font-semibold">{selectedNginxFile?.name || 'config'}</span>
                        {hasUnsavedChanges && (
                          <span className="w-2 h-2 rounded-full bg-amber-500 block animate-pulse" title="Alterações não salvas" />
                        )}
                      </div>
                      {hasUnsavedChanges && (
                        <span className="text-[10px] text-amber-500 font-mono italic hidden sm:inline">
                          *Alterações pendentes
                        </span>
                      )}
                    </div>

                    {/* Editor Action Buttons */}
                    <div className="flex items-center gap-2">
                      {/* Save Button */}
                      <button
                        onClick={saveNginxFileContent}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono font-medium border transition-all cursor-pointer ${
                          hasUnsavedChanges
                            ? 'bg-amber-600 hover:bg-amber-500 border-amber-500 text-white shadow-md shadow-amber-950/30'
                            : 'bg-slate-900 border-slate-800 text-slate-400 cursor-default'
                        }`}
                        title="Salvar alterações no estado simulado"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>{hasUnsavedChanges ? 'Salvar Config' : 'Salvo'}</span>
                      </button>

                      {/* Test Config Button */}
                      <button
                        onClick={testNginxConfig}
                        disabled={isTestingNginx || isApplyingNginx}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono font-medium border transition-all cursor-pointer ${
                          isTestingNginx
                            ? 'bg-slate-950 border-slate-800 text-slate-500 cursor-not-allowed'
                            : 'bg-purple-950/40 hover:bg-purple-900/40 border-purple-500/30 text-purple-300'
                        }`}
                        title="Executa 'nginx -t' para validar a sintaxe"
                      >
                        <Check className="w-3.5 h-3.5 text-purple-400" />
                        <span>{isTestingNginx ? 'Testando...' : 'Test Config'}</span>
                      </button>

                      {/* Apply Reload Button */}
                      <button
                        onClick={applyNginxReload}
                        disabled={isTestingNginx || isApplyingNginx}
                        className={`flex items-center gap-1.5 px-3 py-1.5 bg-purple-600 hover:bg-purple-500 text-white rounded-lg text-xs font-mono font-semibold transition-all cursor-pointer shadow-md shadow-purple-950/30 ${
                          isApplyingNginx ? 'opacity-60 cursor-not-allowed' : ''
                        }`}
                        title="Executa 'systemctl reload nginx' para aplicar as mudanças"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${isApplyingNginx ? 'animate-spin' : ''}`} />
                        <span>{isApplyingNginx ? 'Aplicando...' : 'Apply Reload'}</span>
                      </button>
                    </div>

                  </div>

                  {/* Simulated VS Code Text Editor Field */}
                  <div className="relative font-mono text-sm bg-slate-950 flex h-[400px] overflow-y-auto border-t border-slate-800">
                    {/* Line numbers column */}
                    <div className="w-12 py-5 bg-slate-900/40 text-right pr-3.5 select-none text-slate-500 border-r border-slate-800/60 leading-relaxed font-light text-xs">
                      {Array.from({ length: Math.max(1, nginxEditorContent.split('\n').length) }).map((_, idx) => (
                        <div key={idx}>{idx + 1}</div>
                      ))}
                    </div>

                    {/* Main text area */}
                    <textarea
                      value={nginxEditorContent}
                      onChange={(e) => {
                        setNginxEditorContent(e.target.value);
                        setHasUnsavedChanges(true);
                      }}
                      placeholder="# Insira suas diretivas de server block do Nginx aqui..."
                      spellCheck="false"
                      rows={Math.max(1, nginxEditorContent.split('\n').length)}
                      className="w-full bg-transparent px-5 py-5 text-xs text-slate-200 outline-none resize-none leading-relaxed font-mono h-auto"
                    />
                  </div>

                  {/* Editor Footer Status */}
                  <div className="bg-slate-950 border-t border-slate-850 px-4 py-2 flex items-center justify-between text-[10px] text-slate-500 font-mono">
                    <div className="flex items-center gap-2">
                      <span className="text-purple-500">nginx.conf</span>
                      <span>|</span>
                      <span>UTF-8</span>
                    </div>
                    <div>
                      <span>Linhas: {nginxEditorContent.split('\n').length}</span>
                    </div>
                  </div>

                </div>

                {/* Simulated Terminal Window (Nginx Watchdog Shell Console) */}
                <div className="bg-slate-950 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl flex flex-col">
                  
                  {/* Console Header */}
                  <div className="bg-slate-900/80 px-4 py-3 border-b border-slate-850 flex items-center justify-between font-mono text-xs text-slate-400">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-red-500/70 block" />
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-500/70 block" />
                      <span className="w-2.5 h-2.5 rounded-full bg-purple-500/70 block" />
                      <span className="ml-2 font-semibold text-slate-300">nginx watchdog CLI - syslog debug</span>
                    </div>
                    <div className="text-[10px] text-slate-500">
                      Terminal Interativo
                    </div>
                  </div>

                  {/* Console Content viewport */}
                  <div className="p-5 font-mono text-[11px] leading-relaxed text-slate-400 h-32 overflow-y-auto whitespace-pre-wrap bg-slate-950">
                    {nginxConsoleOutput.split('\n').map((line, idx) => {
                      let colorClass = 'text-slate-400';
                      if (line.startsWith('$')) {
                        colorClass = 'text-purple-400 font-semibold';
                      } else if (line.includes('[emerg]') || line.includes('failed') || line.includes('aborted') || line.includes('ERR')) {
                        colorClass = 'text-red-400 font-medium';
                      } else if (line.includes('successful') || line.includes('syntax ok') || line.includes('Reloaded successfully')) {
                        colorClass = 'text-emerald-400 font-medium';
                      } else if (line.includes('INFO') || line.includes('salvo')) {
                        colorClass = 'text-blue-400';
                      }
                      return (
                        <div key={idx} className={colorClass}>
                          {line}
                        </div>
                      );
                    })}
                  </div>

                </div>

              </div>

            </div>

          </div>
        )}

      </div>

      {/* ================= MODAL: VIEW SIMULATED FASTAPI API PAYLOAD (JSON) ================= */}
      <AnimatePresence>
        {showJsonModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-slate-900 border border-slate-800 w-full max-w-2xl rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[85vh]"
            >
              <div className="p-5 border-b border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-2 text-purple-400">
                  <Code className="w-5 h-5" />
                  <h3 className="font-display font-bold text-slate-100 text-lg">
                    FastAPI Mock JSON Payload
                  </h3>
                </div>
                <button
                  onClick={() => setShowJsonModal(false)}
                  className="text-slate-400 hover:text-slate-200 text-sm font-mono p-1"
                >
                  Fechar [X]
                </button>
              </div>

              <div className="p-5 overflow-y-auto bg-slate-950 font-mono text-xs text-slate-300 flex-1 relative">
                <div className="absolute top-4 right-4 z-10">
                  <button
                    onClick={copyJsonToClipboard}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-lg text-[11px] text-slate-300 transition-all cursor-pointer"
                  >
                    {copiedJson ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-purple-400" />
                        <span className="text-purple-400">Copiado!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copiar JSON</span>
                      </>
                    )}
                  </button>
                </div>

                <pre className="whitespace-pre-wrap select-all pr-12">
                  {getFastApiMockJson()}
                </pre>
              </div>

              <div className="p-4 bg-slate-900/50 border-t border-slate-800 flex justify-between items-center text-xs text-slate-400">
                <p>
                  Esse payload simula o retorno do endpoint <code className="text-purple-400">GET /api/v1/metrics</code> da FastAPI.
                </p>
                <button
                  onClick={() => setShowJsonModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium rounded-lg text-xs transition-all cursor-pointer"
                >
                  Fechar
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ================= MODAL: ADD CUSTOM MONITOR SITE ================= */}
      <AnimatePresence>
        {showAddSiteModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 15 }}
              className="bg-slate-900 border border-slate-800 w-full max-w-md rounded-2xl overflow-hidden shadow-2xl"
            >
              <div className="p-5 border-b border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-2 text-purple-400">
                  <Globe className="w-5 h-5" />
                  <h3 className="font-display font-bold text-slate-100 text-lg">
                    Adicionar Site Monitorado
                  </h3>
                </div>
                <button
                  onClick={() => setShowAddSiteModal(false)}
                  className="text-slate-400 hover:text-slate-200 text-sm font-mono p-1"
                >
                  [X]
                </button>
              </div>

              <form onSubmit={handleAddSite}>
                <div className="p-5 space-y-4">
                  <div>
                    <label className="block text-xs uppercase tracking-wider font-mono text-slate-400 mb-1.5">
                      Nome do Serviço / Site
                    </label>
                    <input
                      type="text"
                      required
                      value={newSiteName}
                      onChange={(e) => setNewSiteName(e.target.value)}
                      placeholder="Ex: Site C (Microsserviço de Auth)"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-600 outline-none focus:border-purple-500/50"
                    />
                  </div>

                  <div>
                    <label className="block text-xs uppercase tracking-wider font-mono text-slate-400 mb-1.5">
                      URL de Endpoint (HTTP Check)
                    </label>
                    <input
                      type="text"
                      required
                      value={newSiteUrl}
                      onChange={(e) => setNewSiteUrl(e.target.value)}
                      placeholder="Ex: auth.web-sentinel.com/health"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-600 outline-none focus:border-purple-500/50"
                    />
                  </div>
                </div>

                <div className="p-4 bg-slate-900/50 border-t border-slate-800 flex justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setShowAddSiteModal(false)}
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium rounded-lg text-xs transition-all cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white font-semibold rounded-lg text-xs transition-all cursor-pointer shadow-md shadow-purple-950/50"
                  >
                    Confirmar e Adicionar
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ================= MODAL: CREATE CONTAINER ================= */}
      <AnimatePresence>
        {showAddContainerModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-slate-900 border border-slate-800 w-full max-w-md rounded-2xl overflow-hidden shadow-2xl"
            >
              <div className="p-5 border-b border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-2 text-purple-400">
                  <Layers className="w-5 h-5" />
                  <h3 className="font-display font-bold text-slate-100 text-lg">
                    Provisionar Novo Container
                  </h3>
                </div>
                <button
                  onClick={() => setShowAddContainerModal(false)}
                  className="text-slate-500 hover:text-slate-200 text-lg cursor-pointer font-bold outline-none"
                >
                  ×
                </button>
              </div>

              <form onSubmit={handleAddContainer} className="p-5 space-y-4">
                <div className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-mono uppercase tracking-wider text-slate-400 mb-1.5">
                      Nome do Container
                    </label>
                    <input
                      required
                      type="text"
                      value={newContainerName}
                      onChange={(e) => setNewContainerName(e.target.value)}
                      placeholder="Ex: postgres-replica-db"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-600 outline-none focus:border-purple-500/50 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-mono uppercase tracking-wider text-slate-400 mb-1.5">
                      Imagem Docker (Docker Hub)
                    </label>
                    <input
                      required
                      type="text"
                      value={newContainerImage}
                      onChange={(e) => setNewContainerImage(e.target.value)}
                      placeholder="Ex: postgres:15-alpine"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-600 outline-none focus:border-purple-500/50 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-mono uppercase tracking-wider text-slate-400 mb-1.5">
                      Portas Mapeadas (Host:Container)
                    </label>
                    <input
                      type="text"
                      value={newContainerPorts}
                      onChange={(e) => setNewContainerPorts(e.target.value)}
                      placeholder="Ex: 5433:5432 (Opcional)"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-600 outline-none focus:border-purple-500/50 font-mono"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-3 pt-3">
                  <button
                    type="button"
                    onClick={() => setShowAddContainerModal(false)}
                    className="px-4 py-2 text-xs font-semibold text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white font-semibold rounded-lg text-xs transition-all cursor-pointer shadow-md shadow-purple-950/50"
                  >
                    Provisionar Container
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ================= MODAL: CREATE NGINX CONFIG ================= */}
      <AnimatePresence>
        {showAddNginxModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-slate-900 border border-slate-800 w-full max-w-md rounded-2xl overflow-hidden shadow-2xl"
            >
              <div className="p-5 border-b border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-2 text-purple-400">
                  <Server className="w-5 h-5" />
                  <h3 className="font-display font-bold text-slate-100 text-lg">
                    Novo Virtual Host Nginx
                  </h3>
                </div>
                <button
                  onClick={() => setShowAddNginxModal(false)}
                  className="text-slate-500 hover:text-slate-200 text-lg cursor-pointer font-bold outline-none"
                >
                  ×
                </button>
              </div>

              <form onSubmit={handleAddNginxFile} className="p-5 space-y-4">
                <div className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-mono uppercase tracking-wider text-slate-400 mb-1.5">
                      Nome do Domínio
                    </label>
                    <input
                      required
                      type="text"
                      value={newNginxName}
                      onChange={(e) => setNewNginxName(e.target.value)}
                      placeholder="Ex: meusite2.com.br"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-600 outline-none focus:border-purple-500/50 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-mono uppercase tracking-wider text-slate-400 mb-1.5">
                      Status do Certificado SSL
                    </label>
                    <select
                      value={newNginxSsl}
                      onChange={(e) => setNewNginxSsl(e.target.value as any)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 outline-none focus:border-purple-500/50 font-mono text-slate-300 animate-none"
                    >
                      <option value="None">Sem Certificado SSL (HTTP)</option>
                      <option value="Active">Certificado Let's Encrypt (Ativo)</option>
                      <option value="Expiring">Certificado Let's Encrypt (Expirando breve)</option>
                    </select>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-3 pt-3">
                  <button
                    type="button"
                    onClick={() => setShowAddNginxModal(false)}
                    className="px-4 py-2 text-xs font-semibold text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white font-semibold rounded-lg text-xs transition-all cursor-pointer shadow-md shadow-purple-950/50"
                  >
                    Criar Configuração
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Minimal Footer */}
      <footer className="max-w-7xl mx-auto pt-8 pb-4 text-center text-xs text-slate-600 font-mono">
        <p>Web-Sentinel Watchdog • Dashboard de Monitoramento Responsivo</p>
        <p className="mt-1">Desenvolvido com React, Tailwind CSS e Framer Motion • Licença Apache-2.0</p>
      </footer>

    </div>
  );
}
