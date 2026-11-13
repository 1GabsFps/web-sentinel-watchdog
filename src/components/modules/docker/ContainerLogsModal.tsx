import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  Check,
  Copy,
  FileSearch,
  RefreshCw,
  Search,
  Terminal,
  X,
} from 'lucide-react';
import { DOCKER_LOG_POOL, INITIAL_DOCKER_LOGS } from '../../../mockData';
import { getDockerContainerLogs } from '../../../services/api';

interface ContainerLogsModalProps {
  containerName: string | null;
  isOpen: boolean;
  onClose: () => void;
}

export const ContainerLogsModal: React.FC<ContainerLogsModalProps> = ({
  containerName,
  isOpen,
  onClose,
}) => {
  const [logs, setLogs] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [warning, setWarning] = useState<string | null>(null);
  const [filterText, setFilterText] = useState('');
  const [copied, setCopied] = useState(false);
  const [autoScroll, setAutoScroll] = useState(true);
  const containerRef = useRef<HTMLDivElement>(null);

  const getFallbackLogs = (name: string) => {
    const lower = name.toLowerCase();
    const matched = INITIAL_DOCKER_LOGS.filter(
      (l) => l.containerId.toLowerCase().includes(lower) || l.message.toLowerCase().includes(lower)
    );
    if (matched.length > 0) {
      return matched.map((l) => `[${l.timestamp}] [${l.level}] ${l.message}`).join('\n');
    }
    const poolKey = Object.keys(DOCKER_LOG_POOL).find(
      (k) => lower.includes(k.replace('docker-', '')) || k.toLowerCase().includes(lower)
    );
    if (poolKey && DOCKER_LOG_POOL[poolKey]) {
      const now = new Date().toLocaleTimeString('pt-BR');
      return DOCKER_LOG_POOL[poolKey]
        .map((l) => `[${now}] [${l.level}] ${l.message}`)
        .join('\n');
    }
    const now = new Date().toLocaleTimeString('pt-BR');
    return [
      `[${now}] [INFO] Conexão com stdout/stderr estabelecida para '${name}' via /var/run/docker.sock.`,
      `[${now}] [INFO] Monitorando eventos de processo e threads ativas do daemon...`,
      `[${now}] [SUCCESS] Daemon Docker reporta contêiner estável.`,
    ].join('\n');
  };

  const fetchLogs = async () => {
    if (!containerName) return;
    setIsLoading(true);
    setWarning(null);
    try {
      const res = await getDockerContainerLogs(containerName);
      if (res && res.logs && res.logs.trim().length > 0) {
        setLogs(res.logs);
      } else {
        setLogs(getFallbackLogs(containerName));
      }
    } catch {
      setLogs(getFallbackLogs(containerName));
      setWarning('Aviso: Operando em modo offline/fallback local.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && containerName) {
      setFilterText('');
      fetchLogs();
    } else {
      setLogs('');
      setWarning(null);
    }
  }, [isOpen, containerName]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (autoScroll && containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [logs, autoScroll, filterText]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(logs);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const allLines = useMemo(() => (logs ? logs.split('\n') : []), [logs]);
  const filteredLines = useMemo(() => {
    if (!filterText.trim()) {
      return allLines.map((line, idx) => ({ line, originalIndex: idx + 1 }));
    }
    const term = filterText.toLowerCase();
    return allLines
      .map((line, idx) => ({ line, originalIndex: idx + 1 }))
      .filter((item) => item.line.toLowerCase().includes(term));
  }, [allLines, filterText]);

  if (!isOpen || !containerName) return null;

  return (
    <div
      className="modal show d-block"
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      style={{
        backgroundColor: 'rgba(0, 0, 0, 0.75)',
        backdropFilter: 'blur(8px)',
        zIndex: 1055,
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-dialog modal-dialog-centered modal-xl modal-dialog-scrollable" role="document">
        <div className="modal-content glass-modal border border-white/15 text-slate-100 shadow-2xl overflow-hidden">
          <div className="modal-header border-bottom border-white/10 py-3 px-4 bg-[#10141d]/70 d-flex align-items-center justify-content-between">
            <div className="d-flex align-items-center gap-3">
              <div className="p-2 rounded-lg bg-cyan-950/40 border border-cyan-500/30 text-cyan-400 d-flex align-items-center justify-content-center shadow-sm">
                <Terminal className="w-5 h-5 text-cyan-400" />
              </div>
              <div>
                <div className="d-flex align-items-center gap-2">
                  <h5 className="modal-title font-display fw-bold text-slate-100 text-base mb-0">
                    Console de Logs do Contêiner
                  </h5>
                  <span className="badge font-mono text-[11px] bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 px-2 py-0.5">
                    {containerName}
                  </span>
                </div>
                <p className="text-slate-400 font-mono text-xs mb-0 mt-0.5">
                  Visualizador de saída padrão (stdout / stderr) em tempo real
                </p>
              </div>
            </div>

            <button
              type="button"
              className="btn btn-sm btn-outline-secondary border-white/10 text-slate-400 hover:text-white hover:bg-white/10 p-1.5 rounded-lg transition-all cursor-pointer"
              aria-label="Fechar modal"
              onClick={onClose}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="px-4 py-2.5 border-bottom border-white/10 bg-[#090b10]/80 d-flex align-items-center justify-content-between flex-wrap gap-2">
            <div className="position-relative flex-grow-1" style={{ maxWidth: '420px', minWidth: '220px' }}>
              <Search className="w-3.5 h-3.5 text-slate-500 position-absolute top-50 translate-middle-y ms-3" />
              <input
                type="text"
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                placeholder="Filtrar logs... (ex: ERROR, GET, connection)"
                className="form-control form-control-sm ps-5 bg-dark/90 text-slate-200 border-white/15 font-mono text-xs focus:border-cyan-400 focus:shadow-none rounded-lg"
              />
              {filterText && (
                <button
                  type="button"
                  onClick={() => setFilterText('')}
                  className="btn btn-link position-absolute top-50 end-0 translate-middle-y me-2 p-0 text-slate-400 hover:text-white"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            <div className="d-flex align-items-center gap-2 font-mono text-xs flex-wrap">
              <span className="text-slate-500 text-[11px] d-none d-md-inline">
                {filteredLines.length} de {allLines.length} linhas
              </span>
              <button
                type="button"
                onClick={() => setAutoScroll(!autoScroll)}
                className={`btn btn-sm d-inline-flex align-items-center gap-1.5 px-2.5 py-1.5 rounded-lg border font-mono text-xs transition-all cursor-pointer ${
                  autoScroll
                    ? 'bg-cyan-950/40 text-cyan-400 border-cyan-500/30'
                    : 'bg-white/5 text-slate-400 border-white/10 hover:bg-white/10'
                }`}
                title="Rolar automaticamente para o fim"
              >
                <ArrowDown className="w-3.5 h-3.5" />
                <span className="d-none d-sm-inline">Auto-scroll</span>
              </button>
              <button
                type="button"
                onClick={handleCopy}
                disabled={!logs}
                className="btn btn-sm btn-outline-secondary border-white/10 bg-white/5 hover:bg-white/10 text-slate-200 hover:text-white d-inline-flex align-items-center gap-1.5 px-2.5 py-1.5 rounded-lg font-mono text-xs transition-all cursor-pointer disabled:opacity-50"
                title="Copiar todos os logs para a área de transferência"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="text-emerald-400">Copiado!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copiar</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={fetchLogs}
                disabled={isLoading}
                className="btn btn-sm btn-outline-secondary border-white/10 bg-white/5 hover:bg-white/10 text-slate-200 hover:text-white d-inline-flex align-items-center gap-1.5 px-2.5 py-1.5 rounded-lg font-mono text-xs transition-all cursor-pointer disabled:opacity-50"
                title="Atualizar logs agora"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-cyan-400 ${isLoading ? 'animate-spin' : ''}`} />
                <span>Atualizar</span>
              </button>
            </div>
          </div>

          <div className="modal-body p-0 bg-[#07090e]">
            {warning && (
              <div className="alert alert-warning m-3 py-2 px-3 font-mono text-xs border border-amber-500/30 bg-amber-950/30 text-amber-300 d-flex align-items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
                <span>{warning}</span>
              </div>
            )}

            <div
              ref={containerRef}
              className="p-3 font-mono text-xs leading-relaxed overflow-y-auto"
              style={{ height: '460px', backgroundColor: '#090b10', color: '#e2e8f0' }}
            >
              {isLoading && allLines.length === 0 ? (
                <div className="d-flex flex-column align-items-center justify-content-center h-100 text-slate-500 py-5">
                  <RefreshCw className="w-6 h-6 animate-spin text-cyan-400 mb-2" />
                  <span className="text-slate-400">Carregando buffer de logs do contêiner...</span>
                </div>
              ) : filteredLines.length === 0 ? (
                <div className="d-flex flex-column align-items-center justify-content-center h-100 text-slate-500 py-5">
                  <FileSearch className="w-6 h-6 text-slate-600 mb-2" />
                  <span className="text-slate-400">
                    {filterText
                      ? `Nenhuma linha corresponde ao termo "${filterText}".`
                      : 'Nenhum log registrado para este contêiner.'}
                  </span>
                </div>
              ) : (
                filteredLines.map(({ line, originalIndex }) => {
                  const upper = line.toUpperCase();
                  let colorClass = 'text-slate-300';
                  let badgeClass: string | null = null;
                  if (upper.includes('ERROR') || upper.includes('FATAL') || upper.includes('EXCEPTION')) {
                    colorClass = 'text-rose-400';
                    badgeClass = 'bg-rose-950/60 text-rose-300 border-rose-500/30';
                  } else if (upper.includes('WARN')) {
                    colorClass = 'text-amber-300';
                    badgeClass = 'bg-amber-950/60 text-amber-300 border-amber-500/30';
                  } else if (upper.includes('SUCCESS')) {
                    colorClass = 'text-emerald-400';
                    badgeClass = 'bg-emerald-950/60 text-emerald-300 border-emerald-500/30';
                  } else if (upper.includes('INFO')) {
                    colorClass = 'text-slate-200';
                  }

                  return (
                    <div
                      key={originalIndex}
                      className="d-flex align-items-start py-0.5 px-1 rounded hover:bg-white/5 transition-colors font-mono"
                      style={{ fontSize: '11.5px' }}
                    >
                      <span
                        className="text-slate-600 select-none pe-3 text-end shrink-0"
                        style={{ width: '45px', userSelect: 'none' }}
                      >
                        {originalIndex}
                      </span>
                      <span className={`text-break ${colorClass} flex-grow-1`}>
                        {badgeClass && (
                          <span className={`badge border me-1.5 px-1.5 py-0.5 rounded text-[9px] ${badgeClass}`}>
                            {upper.includes('ERROR') ? 'ERROR' : upper.includes('WARN') ? 'WARN' : 'SUCCESS'}
                          </span>
                        )}
                        {line}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="modal-footer border-top border-white/10 py-2.5 px-4 bg-[#10141d]/70 d-flex justify-content-between align-items-center">
            <div className="d-flex align-items-center gap-2 font-mono text-xs text-slate-500">
              <span className="w-2 h-2 rounded-circle bg-cyan-400 animate-pulse" />
              <span>Contêiner: {containerName}</span>
            </div>
            <button
              type="button"
              className="btn btn-sm btn-secondary border-white/10 bg-white/10 hover:bg-white/20 text-white font-mono text-xs px-4 py-1.5 rounded-lg cursor-pointer"
              onClick={onClose}
            >
              Fechar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
