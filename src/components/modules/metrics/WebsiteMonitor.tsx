import React, { useState } from 'react';
import {
  AlertTriangle,
  Clock,
  ExternalLink,
  Globe,
  Plus,
  RefreshCw,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { Site } from '../../../types';

const PingSparkline: React.FC<{ history: number[]; isOnline: boolean }> = ({
  history,
  isOnline,
}) => {
  if (!history || history.length === 0) {
    return <span className="text-slate-500 font-mono text-xs">—</span>;
  }

  const maxVal = Math.max(...history, 100);
  const minVal = Math.min(...history, 0);
  const range = maxVal - minVal || 1;

  const points = history.map((val, idx) => {
    const x = (idx / Math.max(history.length - 1, 1)) * 80;
    const y = 20 - Math.min(1, Math.max(0, (val - minVal) / range)) * 16;
    return { x, y };
  });

  const path = points.reduce(
    (acc, pt, idx) =>
      idx === 0 ? `M ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}` : `${acc} L ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`,
    ''
  );
  const stroke = isOnline ? (history[history.length - 1] > 200 ? '#f59e0b' : '#06b6d4') : '#f43f5e';

  return (
    <div className="d-flex align-items-center gap-2">
      <svg
        viewBox="0 0 80 24"
        style={{ width: '80px', height: '24px', overflow: 'visible' }}
        aria-hidden="true"
      >
        <path
          d={path}
          fill="none"
          stroke={stroke}
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {points.length > 0 && (
          <circle cx={points[points.length - 1].x} cy={points[points.length - 1].y} r="2" fill={stroke} />
        )}
      </svg>
      <span className="text-slate-400 font-mono text-[11px]">
        {isOnline ? `${history[history.length - 1]}ms` : '0ms'}
      </span>
    </div>
  );
};

interface WebsiteMonitorProps {
  sites: Site[];
  onAddSite: (site: { name: string; url: string }) => Promise<void> | void;
  onRemoveSite: (id: string) => Promise<void> | void;
  onRefreshSites?: () => void;
  isChecking?: boolean;
}

export const WebsiteMonitor: React.FC<WebsiteMonitorProps> = ({
  sites,
  onAddSite,
  onRemoveSite,
  onRefreshSites,
  isChecking = false,
}) => {
  const [showModal, setShowModal] = useState(false);
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const openModal = () => {
    setName('');
    setUrl('');
    setError(null);
    setShowModal(true);
  };

  const closeModal = () => {
    if (isSubmitting) return;
    setShowModal(false);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    let cleanUrl = url.trim();

    if (!cleanName) {
      setError('Por favor, informe o nome do website.');
      return;
    }
    if (!cleanUrl) {
      setError('Por favor, informe a URL do website.');
      return;
    }

    if (!/^https?:\/\//i.test(cleanUrl)) {
      cleanUrl = `https://${cleanUrl}`;
    }

    try {
      new URL(cleanUrl);
    } catch {
      setError('URL inválida. Exemplo: https://meusite.com');
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
      await onAddSite({ name: cleanName, url: cleanUrl });
      setShowModal(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao cadastrar website no servidor.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="glass-panel p-4 shadow-lg border border-white/10 rounded-3">
      <div className="d-flex align-items-center justify-content-between flex-wrap gap-3 mb-4">
        <div className="d-flex align-items-center gap-2.5">
          <div className="p-2 rounded-lg bg-cyan-950/40 border border-cyan-500/30 text-cyan-400 d-flex align-items-center justify-content-center">
            <Globe className="w-5 h-5 text-cyan-400" />
          </div>
          <div>
            <h3 className="h6 mb-0 font-display fw-bold text-slate-100 text-uppercase tracking-wider">
              Monitoramento de Websites (HTTP Ping)
            </h3>
            <p className="text-slate-400 text-xs mb-0 font-mono">
              Verificação contínua a partir da VPS com persistência em disco
            </p>
          </div>
        </div>

        <div className="d-flex align-items-center gap-2">
          {onRefreshSites && (
            <button
              type="button"
              onClick={onRefreshSites}
              disabled={isChecking}
              className="btn btn-sm btn-outline-secondary d-flex align-items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono text-slate-300 border-white/10 bg-white/5 hover:bg-white/10 transition-all cursor-pointer disabled:opacity-50"
              title="Testar todos os websites agora"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-cyan-400 ${isChecking ? 'animate-spin' : ''}`} />
              <span className="d-none d-sm-inline">Testar Ping</span>
            </button>
          )}
          <button
            type="button"
            onClick={openModal}
            className="btn btn-sm btn-info text-dark fw-bold font-sans d-flex align-items-center gap-1.5 px-3 py-1.5 rounded-lg shadow-sm hover:opacity-90 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Novo Website</span>
          </button>
        </div>
      </div>

      {sites.length === 0 ? (
        <div className="text-center py-5 font-mono text-slate-500 border border-dashed border-white/10 rounded-3">
          <Globe className="w-8 h-8 text-slate-600 mb-2 mx-auto d-block" />
          <p className="mb-2">Nenhum website cadastrado para monitoramento.</p>
          <button
            type="button"
            onClick={openModal}
            className="btn btn-sm btn-outline-info font-sans"
          >
            Adicionar o primeiro website
          </button>
        </div>
      ) : (
        <div className="table-responsive">
          <table className="table table-dark table-hover table-glass align-middle mb-0">
            <thead>
              <tr className="font-mono text-xs text-slate-400 border-bottom border-white/10">
                <th scope="col" className="ps-3 py-3">
                  WEBSITE & URL
                </th>
                <th scope="col" className="py-3">
                  STATUS
                </th>
                <th scope="col" className="py-3">
                  LATÊNCIA
                </th>
                <th scope="col" className="py-3">
                  UPTIME
                </th>
                <th scope="col" className="py-3">
                  HISTÓRICO (PING)
                </th>
                <th scope="col" className="py-3">
                  ÚLTIMA CHECAGEM
                </th>
                <th scope="col" className="text-end pe-3 py-3">
                  AÇÕES
                </th>
              </tr>
            </thead>
            <tbody>
              {sites.map((site) => {
                const isOnline = site.status === 'Online';
                const latency = site.responseTime;
                let latencyClass = 'text-cyan-400';
                if (isOnline) {
                  if (latency > 200) latencyClass = 'text-amber-400';
                  else if (latency < 100) latencyClass = 'text-emerald-400';
                } else {
                  latencyClass = 'text-slate-500';
                }

                return (
                  <tr key={site.id} className="transition-colors">
                    <td className="ps-3 py-3">
                      <div className="fw-semibold text-slate-100 font-sans">{site.name}</div>
                      <a
                        href={site.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-slate-400 hover:text-cyan-400 font-mono text-xs d-inline-flex align-items-center gap-1 text-decoration-none transition-colors mt-0.5"
                      >
                        <span>{site.url}</span>
                        <ExternalLink className="w-3 h-3 text-slate-500" />
                      </a>
                    </td>
                    <td className="py-3">
                      {isOnline ? (
                        <span className="badge bg-emerald-950/40 text-emerald-400 border border-emerald-500/30 font-mono text-xs d-inline-flex align-items-center gap-1.5 px-2.5 py-1">
                          <span
                            className="position-relative d-inline-flex"
                            style={{ width: '8px', height: '8px' }}
                          >
                            <span className="animate-ping position-absolute w-100 h-100 rounded-circle bg-emerald-400 opacity-75" />
                            <span
                              className="position-relative rounded-circle bg-emerald-500"
                              style={{ width: '8px', height: '8px' }}
                            />
                          </span>
                          <span>Online{site.statusCode ? ` (${site.statusCode})` : ''}</span>
                        </span>
                      ) : (
                        <span className="badge bg-rose-950/60 text-rose-400 border border-rose-500/40 font-mono text-xs d-inline-flex align-items-center gap-1.5 px-2.5 py-1">
                          <span
                            className="rounded-circle bg-rose-500"
                            style={{ width: '8px', height: '8px' }}
                          />
                          <span>Offline</span>
                        </span>
                      )}
                    </td>
                    <td className="py-3">
                      <span className={`font-mono fw-bold text-sm ${latencyClass}`}>
                        {isOnline ? `${latency} ms` : '—'}
                      </span>
                    </td>
                    <td className="py-3">
                      <div className="d-flex align-items-center gap-2">
                        <span className="badge bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-mono text-xs px-2 py-1">
                          {site.uptime.toFixed(2)}%
                        </span>
                        <TrendingUp className="w-3 h-3 text-emerald-400 d-none d-lg-inline" />
                      </div>
                    </td>
                    <td className="py-3">
                      <PingSparkline history={site.history} isOnline={isOnline} />
                    </td>
                    <td className="py-3 text-slate-400 font-mono text-xs">
                      <div className="d-flex align-items-center gap-1">
                        <Clock className="w-3 h-3 text-slate-500" />
                        <span>{site.lastChecked}</span>
                      </div>
                    </td>
                    <td className="text-end pe-3 py-3">
                      <button
                        type="button"
                        onClick={() => onRemoveSite(site.id)}
                        className="btn btn-sm btn-outline-danger border-white/10 text-rose-400 hover:bg-rose-950/50 p-1.5 rounded transition-all cursor-pointer"
                        title={`Remover ${site.name}`}
                        aria-label={`Remover ${site.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <div
          className="modal show d-block"
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.7)', backdropFilter: 'blur(6px)' }}
          onClick={(e) => {
            if (e.target === e.currentTarget) closeModal();
          }}
        >
          <div className="modal-dialog modal-dialog-centered" role="document">
            <div className="modal-content glass-modal border border-white/15 text-slate-100 shadow-2xl">
              <div className="modal-header border-bottom border-white/10 py-3 px-4">
                <h5 className="modal-title font-display fw-bold text-slate-100 d-flex align-items-center gap-2 text-base mb-0">
                  <Globe className="w-4 h-4 text-cyan-400" />
                  Novo Website para Monitoramento
                </h5>
                <button
                  type="button"
                  className="btn-close btn-close-white"
                  aria-label="Close"
                  onClick={closeModal}
                />
              </div>

              <form onSubmit={handleSubmit}>
                <div className="modal-body p-4 space-y-3">
                  {error && (
                    <div className="alert alert-danger d-flex align-items-center gap-2 font-mono text-xs py-2 px-3 mb-3 border border-danger/40 bg-danger/20 text-rose-300">
                      <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
                      <div>{error}</div>
                    </div>
                  )}

                  <div className="mb-3">
                    <label
                      htmlFor="site-name-input"
                      className="form-label font-mono text-xs text-slate-300 mb-1"
                    >
                      Nome Identificador
                    </label>
                    <input
                      id="site-name-input"
                      type="text"
                      className="form-control bg-dark/80 border-white/15 text-slate-100 font-sans text-sm focus:border-cyan-400 focus:shadow-none"
                      placeholder="ex: Meu Blog Pessoal, API de Pagamento"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      autoFocus
                    />
                  </div>

                  <div className="mb-2">
                    <label
                      htmlFor="site-url-input"
                      className="form-label font-mono text-xs text-slate-300 mb-1"
                    >
                      URL de Destino (HTTP Ping)
                    </label>
                    <input
                      id="site-url-input"
                      type="text"
                      className="form-control bg-dark/80 border-white/15 text-slate-100 font-mono text-sm focus:border-cyan-400 focus:shadow-none"
                      placeholder="https://exemplo.com"
                      value={url}
                      onChange={(e) => setUrl(e.target.value)}
                    />
                    <div className="form-text text-slate-500 font-mono text-[11px] mt-1">
                      O Watchdog da VPS salva este endpoint em disco e realiza pings HTTP a cada 30 segundos.
                    </div>
                  </div>
                </div>

                <div className="modal-footer border-top border-white/10 py-3 px-4 d-flex justify-content-end gap-2">
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-secondary font-sans text-slate-300 border-white/10 hover:bg-white/10"
                    onClick={closeModal}
                    disabled={isSubmitting}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="btn btn-sm btn-info text-dark fw-bold font-sans d-flex align-items-center gap-1.5 shadow-sm"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{isSubmitting ? 'Salvando...' : 'Adicionar Website'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
