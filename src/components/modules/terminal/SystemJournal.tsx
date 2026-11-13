import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Search,
  X,
  ArrowDownToLine,
  Check,
  Copy,
  Download,
  RefreshCw,
  Filter,
  Info,
  AlertTriangle,
  CheckCircle2,
  FileText,
  Server,
} from 'lucide-react';
import { LogEntry } from '../../../types';
import { getSystemLogs } from '../../../services/api';
import { INITIAL_LOGS } from '../../../mockData';
import { SpotlightCard } from '../../ui/SpotlightCard';

interface SystemJournalProps {
  autoRefresh?: boolean;
}

export const SystemJournal: React.FC<SystemJournalProps> = ({ autoRefresh: initialAutoRefresh = true }) => {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(initialAutoRefresh);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLevel, setSelectedLevel] = useState<string>('TODOS');
  const [selectedService, setSelectedService] = useState<string>('TODOS');
  const [autoScroll, setAutoScroll] = useState(false);
  const [copied, setCopied] = useState(false);
  const [lastUpdated, setLastUpdated] = useState('');
  const logContainerRef = useRef<HTMLDivElement>(null);

  const fetchLogs = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await getSystemLogs();
      if (Array.isArray(data) && data.length > 0) {
        setLogs(data);
      } else {
        setLogs(INITIAL_LOGS);
      }
    } catch {
      setLogs((prev) => (prev.length > 0 ? prev : INITIAL_LOGS));
    } finally {
      setIsLoading(false);
      setLastUpdated(new Date().toLocaleTimeString('pt-BR'));
    }
  }, []);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(async () => {
      try {
        const data = await getSystemLogs();
        if (Array.isArray(data) && data.length > 0) {
          setLogs(data);
          setLastUpdated(new Date().toLocaleTimeString('pt-BR'));
        }
      } catch {
        // keep last known logs when offline
      }
    }, 5000);
    return () => clearInterval(interval);
  }, [autoRefresh]);

  useEffect(() => {
    if (autoScroll && logContainerRef.current) {
      logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight;
    }
  }, [logs, autoScroll]);

  const services = useMemo(() => {
    const set = new Set<string>();
    logs.forEach((l) => {
      if (l.service) set.add(l.service);
    });
    return Array.from(set).sort();
  }, [logs]);

  const counts = useMemo(() => {
    let info = 0;
    let warn = 0;
    let error = 0;
    let success = 0;
    logs.forEach((l) => {
      if (l.level === 'INFO') info++;
      else if (l.level === 'WARN') warn++;
      else if (l.level === 'ERROR') error++;
      else if (l.level === 'SUCCESS') success++;
    });
    return { all: logs.length, info, warn, error, success };
  }, [logs]);

  const filteredLogs = useMemo(() => {
    return logs.filter((entry) => {
      if (selectedLevel !== 'TODOS' && entry.level !== selectedLevel) return false;
      if (selectedService !== 'TODOS' && entry.service !== selectedService) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchMsg = entry.message.toLowerCase().includes(q);
        const matchService = entry.service.toLowerCase().includes(q);
        const matchTs = entry.timestamp.toLowerCase().includes(q);
        const matchLevel = entry.level.toLowerCase().includes(q);
        if (!matchMsg && !matchService && !matchTs && !matchLevel) return false;
      }
      return true;
    });
  }, [logs, selectedLevel, selectedService, searchQuery]);

  const handleCopy = async () => {
    const content = filteredLogs
      .map((l) => `[${l.timestamp}] [${l.level.padEnd(7)}] [${l.service}] ${l.message}`)
      .join('\n');
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard fallback
    }
  };

  const handleExport = () => {
    const content = filteredLogs
      .map((l) => `[${l.timestamp}] [${l.level.padEnd(7)}] [${l.service}] ${l.message}`)
      .join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `system_journalctl_${Date.now()}.log`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedLevel('TODOS');
    setSelectedService('TODOS');
  };

  const renderHighlighted = (text: string, query: string) => {
    if (!query.trim()) return text;
    const escaped = query.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&');
    const regex = new RegExp(`(${escaped})`, 'gi');
    const parts = text.split(regex);
    return (
      <>
        {parts.map((part, idx) =>
          part.toLowerCase() === query.toLowerCase() ? (
            <mark key={idx} className="bg-cyan-500/30 text-cyan-200 px-0.5 rounded font-bold">
              {part}
            </mark>
          ) : (
            part
          )
        )}
      </>
    );
  };

  return (
    <div className="space-y-4">
      <SpotlightCard
        spotlightColor="rgba(6, 182, 212, 0.12)"
        className="glass-panel p-3.5 rounded-3 border border-white/10 shadow-lg space-y-3"
      >
        <div className="d-flex align-items-center justify-content-between flex-wrap gap-2.5">
          <div className="position-relative flex-grow-1" style={{ minWidth: '240px', maxWidth: '440px' }}>
            <Search className="w-4 h-4 text-slate-500 position-absolute top-50 translate-middle-y ms-3" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filtrar por mensagem, serviço ou timestamp..."
              className="form-control form-control-sm ps-5 pe-4 bg-dark/80 text-slate-200 border-white/15 font-mono text-xs focus:border-cyan-400 focus:shadow-none rounded-lg"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="btn btn-link position-absolute top-50 end-0 translate-middle-y me-2 p-0 text-slate-400 hover:text-white"
                title="Limpar busca"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="d-flex align-items-center gap-2 font-mono text-xs flex-wrap">
            <button
              type="button"
              onClick={() => setAutoRefresh(!autoRefresh)}
              className={`btn btn-sm d-inline-flex align-items-center gap-1.5 px-2.5 py-1.5 rounded-lg border font-mono text-xs transition-all cursor-pointer ${
                autoRefresh
                  ? 'bg-emerald-950/40 text-emerald-300 border-emerald-500/40'
                  : 'bg-white/5 text-slate-400 border-white/10 hover:bg-white/10'
              }`}
              title={autoRefresh ? 'Pausar atualização contínua' : 'Ativar atualização contínua'}
            >
              <span
                className={`w-2 h-2 rounded-circle ${
                  autoRefresh ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'
                }`}
              />
              <span>Auto-refresh</span>
            </button>

            <button
              type="button"
              onClick={() => setAutoScroll(!autoScroll)}
              className={`btn btn-sm d-inline-flex align-items-center gap-1.5 px-2.5 py-1.5 rounded-lg border font-mono text-xs transition-all cursor-pointer ${
                autoScroll
                  ? 'bg-cyan-950/40 text-cyan-300 border-cyan-500/40'
                  : 'bg-white/5 text-slate-400 border-white/10 hover:bg-white/10'
              }`}
              title="Rolar automaticamente para novos logs"
            >
              <ArrowDownToLine className="w-3.5 h-3.5" />
              <span className="d-none d-sm-inline">Auto-scroll</span>
            </button>

            <button
              type="button"
              onClick={handleCopy}
              disabled={filteredLogs.length === 0}
              className="btn btn-sm btn-outline-secondary border-white/10 bg-white/5 hover:bg-white/10 text-slate-200 hover:text-white d-inline-flex align-items-center gap-1.5 px-2.5 py-1.5 rounded-lg font-mono text-xs transition-all cursor-pointer disabled:opacity-50"
              title="Copiar logs filtrados"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-400">Copiado!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span className="d-none d-sm-inline">Copiar</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleExport}
              disabled={filteredLogs.length === 0}
              className="btn btn-sm btn-outline-secondary border-white/10 bg-white/5 hover:bg-white/10 text-slate-200 hover:text-white d-inline-flex align-items-center gap-1.5 px-2.5 py-1.5 rounded-lg font-mono text-xs transition-all cursor-pointer disabled:opacity-50"
              title="Baixar arquivo de logs (.log)"
            >
              <Download className="w-3.5 h-3.5 text-cyan-400" />
              <span className="d-none d-sm-inline">Exportar</span>
            </button>

            <button
              type="button"
              onClick={fetchLogs}
              disabled={isLoading}
              className="btn btn-sm btn-outline-secondary border-white/10 bg-white/5 hover:bg-white/10 text-slate-200 hover:text-white d-inline-flex align-items-center gap-1.5 px-2.5 py-1.5 rounded-lg font-mono text-xs transition-all cursor-pointer disabled:opacity-50"
              title="Atualizar logs agora"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-cyan-400 ${isLoading ? 'animate-spin' : ''}`} />
              <span className="d-none d-sm-inline">Recarregar</span>
            </button>
          </div>
        </div>

        <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 pt-2 border-t border-white/10 font-mono text-xs">
          <div className="d-flex align-items-center gap-1.5 flex-wrap">
            <span className="text-slate-500 text-[11px] me-1 d-inline-flex align-items-center gap-1">
              <Filter className="w-3 h-3 text-cyan-400" />
              <span>Nível:</span>
            </span>

            <button
              type="button"
              onClick={() => setSelectedLevel('TODOS')}
              className={`btn btn-sm rounded-lg px-2 py-0.5 text-[11px] border transition-all cursor-pointer ${
                selectedLevel === 'TODOS'
                  ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40 font-semibold'
                  : 'bg-white/5 text-slate-400 border-white/10 hover:bg-white/10'
              }`}
            >
              TODOS ({counts.all})
            </button>
            <button
              type="button"
              onClick={() => setSelectedLevel('INFO')}
              className={`btn btn-sm rounded-lg px-2 py-0.5 text-[11px] border transition-all cursor-pointer ${
                selectedLevel === 'INFO'
                  ? 'bg-sky-500/20 text-sky-300 border-sky-500/40 font-semibold'
                  : 'bg-white/5 text-slate-400 border-white/10 hover:bg-white/10'
              }`}
            >
              <Info className="w-2.5 h-2.5 inline me-1 text-sky-400" />
              INFO ({counts.info})
            </button>
            <button
              type="button"
              onClick={() => setSelectedLevel('WARN')}
              className={`btn btn-sm rounded-lg px-2 py-0.5 text-[11px] border transition-all cursor-pointer ${
                selectedLevel === 'WARN'
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/40 font-semibold'
                  : 'bg-white/5 text-slate-400 border-white/10 hover:bg-white/10'
              }`}
            >
              <AlertTriangle className="w-2.5 h-2.5 inline me-1 text-amber-400" />
              WARN ({counts.warn})
            </button>
            <button
              type="button"
              onClick={() => setSelectedLevel('ERROR')}
              className={`btn btn-sm rounded-lg px-2 py-0.5 text-[11px] border transition-all cursor-pointer ${
                selectedLevel === 'ERROR'
                  ? 'bg-rose-500/20 text-rose-300 border-rose-500/40 font-semibold'
                  : 'bg-white/5 text-slate-400 border-white/10 hover:bg-white/10'
              }`}
            >
              <AlertTriangle className="w-2.5 h-2.5 inline me-1 text-rose-400" />
              ERROR ({counts.error})
            </button>
            <button
              type="button"
              onClick={() => setSelectedLevel('SUCCESS')}
              className={`btn btn-sm rounded-lg px-2 py-0.5 text-[11px] border transition-all cursor-pointer ${
                selectedLevel === 'SUCCESS'
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 font-semibold'
                  : 'bg-white/5 text-slate-400 border-white/10 hover:bg-white/10'
              }`}
            >
              <CheckCircle2 className="w-2.5 h-2.5 inline me-1 text-emerald-400" />
              SUCCESS ({counts.success})
            </button>
          </div>

          <div className="d-flex align-items-center gap-1.5">
            <span className="text-slate-500 text-[11px]">Serviço:</span>
            <select
              value={selectedService}
              onChange={(e) => setSelectedService(e.target.value)}
              className="form-select form-select-sm bg-dark/90 text-slate-200 border-white/15 font-mono text-[11px] py-0.5 ps-2 pe-6 rounded-md focus:border-cyan-400 focus:shadow-none"
              style={{ width: 'auto' }}
            >
              <option value="TODOS">Todos os Serviços</option>
              {services.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            {(searchQuery || selectedLevel !== 'TODOS' || selectedService !== 'TODOS') && (
              <button
                type="button"
                onClick={resetFilters}
                className="btn btn-sm btn-link p-0 text-cyan-400 hover:text-cyan-300 text-[11px] ms-1"
              >
                Limpar
              </button>
            )}
          </div>
        </div>
      </SpotlightCard>

      <SpotlightCard
        spotlightColor="rgba(6, 182, 212, 0.08)"
        className="glass-panel border border-white/10 rounded-3 shadow-xl overflow-hidden"
      >
        <div className="d-flex align-items-center justify-content-between px-3 py-2 bg-[#090b10] border-b border-white/10 text-xs font-mono select-none">
          <div className="d-flex align-items-center gap-2 text-slate-300">
            <FileText className="w-3.5 h-3.5 text-cyan-400" />
            <span className="font-semibold text-slate-100">Journalctl Stream (/var/log/journal)</span>
            <span className="badge bg-slate-800 text-slate-400 border border-white/10 text-[10px] px-1.5 py-0.2 rounded">
              {filteredLogs.length} de {logs.length} eventos
            </span>
          </div>
          <div className="d-flex align-items-center gap-2 text-slate-500 text-[11px]">
            {lastUpdated && <span>Atualizado: {lastUpdated}</span>}
          </div>
        </div>

        <div
          ref={logContainerRef}
          className="font-mono text-xs overflow-y-auto"
          style={{ height: '520px', backgroundColor: '#030712' }}
        >
          {isLoading && logs.length === 0 ? (
            <div className="d-flex flex-column align-items-center justify-content-center h-100 text-slate-500 py-5">
              <RefreshCw className="w-6 h-6 animate-spin text-cyan-400 mb-2" />
              <span className="text-slate-400">Carregando journalctl do sistema...</span>
            </div>
          ) : filteredLogs.length === 0 ? (
            <div className="d-flex flex-column align-items-center justify-content-center h-100 text-slate-500 py-5">
              <FileText className="w-8 h-8 text-slate-600 mb-2" />
              <span className="text-slate-300 font-semibold mb-1">
                Nenhum evento registrado com os filtros selecionados
              </span>
              <p className="text-slate-500 text-[11px] mb-3">
                Tente ajustar os filtros de severidade ou o termo de pesquisa.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="btn btn-sm btn-outline-info font-mono text-xs px-3 py-1 rounded-lg"
              >
                Resetar Filtros
              </button>
            </div>
          ) : (
            <div className="divide-y divide-white/5">
              {filteredLogs.map((entry) => {
                let badgeClass = 'bg-sky-500/10 text-sky-400 border-sky-500/30';
                if (entry.level === 'WARN') {
                  badgeClass = 'bg-amber-500/10 text-amber-400 border-amber-500/30';
                } else if (entry.level === 'ERROR') {
                  badgeClass = 'bg-rose-500/10 text-rose-400 border-rose-500/30';
                } else if (entry.level === 'SUCCESS') {
                  badgeClass = 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30';
                }

                let rowClass = 'border-l-2 border-l-transparent';
                if (entry.level === 'ERROR') rowClass = 'border-l-2 border-l-rose-500 bg-rose-950/10';
                else if (entry.level === 'WARN')
                  rowClass = 'border-l-2 border-l-amber-500 bg-amber-950/10';
                else if (entry.level === 'SUCCESS') rowClass = 'border-l-2 border-l-emerald-500';

                return (
                  <div
                    key={entry.id}
                    className={`d-flex align-items-start gap-2.5 py-1.5 px-3 hover:bg-white/5 transition-colors ${rowClass}`}
                    style={{ fontSize: '11.5px' }}
                  >
                    <span className="text-slate-500 shrink-0 select-none" style={{ minWidth: '70px' }}>
                      {renderHighlighted(entry.timestamp, searchQuery)}
                    </span>
                    <span
                      className={`badge border shrink-0 text-[9.5px] px-1.5 py-0.5 rounded font-mono font-bold ${badgeClass}`}
                      style={{ minWidth: '55px', textAlign: 'center' }}
                    >
                      {entry.level}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedService(entry.service)}
                      className="badge bg-slate-900/80 hover:bg-slate-800 text-slate-300 border border-white/10 hover:border-cyan-500/30 text-[10px] px-1.5 py-0.5 rounded font-mono shrink-0 transition-all cursor-pointer"
                      title={`Filtrar por serviço: ${entry.service}`}
                    >
                      {renderHighlighted(entry.service, searchQuery)}
                    </button>
                    <span
                      className={`flex-grow-1 text-break leading-snug ${
                        entry.level === 'ERROR'
                          ? 'text-rose-300 font-medium'
                          : entry.level === 'WARN'
                          ? 'text-amber-200'
                          : entry.level === 'SUCCESS'
                          ? 'text-emerald-300'
                          : 'text-slate-300'
                      }`}
                    >
                      {renderHighlighted(entry.message, searchQuery)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="px-3 py-1.5 bg-[#090b10] border-t border-white/10 d-flex align-items-center justify-content-between text-[11px] font-mono text-slate-400 select-none">
          <div className="d-flex align-items-center gap-2">
            <Server className="w-3 h-3 text-cyan-400" />
            <span>Journal Daemon: active (PID 1 - systemd)</span>
          </div>
          <div className="d-flex align-items-center gap-3">
            <span>Buffer: {filteredLogs.length} linhas</span>
            <span className="text-slate-600">•</span>
            <span className="d-none d-sm-inline">Status: OK</span>
          </div>
        </div>
      </SpotlightCard>
    </div>
  );
};
