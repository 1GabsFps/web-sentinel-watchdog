import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  Search,
  Activity,
  RotateCw,
  Globe,
  Box,
  Lock,
  Cpu,
  Server,
  Clock,
  Shield,
  Play,
  RefreshCw,
  Square,
} from 'lucide-react';
import { SystemService } from '../../../types';
import { getSystemServices, postSystemServiceAction } from '../../../services/api';
import { SpotlightCard } from '../../ui/SpotlightCard';

export const SystemdServices: React.FC = () => {
  const [services, setServices] = useState<SystemService[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [actionLoading, setActionLoading] = useState<Record<string, string | null>>({});
  const [feedback, setFeedback] = useState<{ text: string; isError: boolean } | null>(null);
  const [confirmModal, setConfirmModal] = useState<{
    service: SystemService;
    action: string;
  } | null>(null);

  const loadServices = useCallback(async (silent = false) => {
    if (!silent) setIsRefreshing(true);
    try {
      const data = await getSystemServices();
      setServices(data);
    } catch (err) {
      console.error('Falha ao carregar serviços systemd:', err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadServices();
  }, [loadServices]);

  useEffect(() => {
    if (!autoRefresh) return;
    const timer = setInterval(() => {
      loadServices(true);
    }, 10000);
    return () => clearInterval(timer);
  }, [autoRefresh, loadServices]);

  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(null), 4000);
    return () => clearTimeout(timer);
  }, [feedback]);

  const executeAction = async (serviceName: string, action: string) => {
    setActionLoading((prev) => ({ ...prev, [serviceName]: action }));
    try {
      const res = await postSystemServiceAction(serviceName, action);
      setFeedback({ text: res.message, isError: false });
      await loadServices(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Falha ao executar ação no serviço.';
      setFeedback({ text: msg, isError: true });
    } finally {
      setActionLoading((prev) => ({ ...prev, [serviceName]: null }));
      setConfirmModal(null);
    }
  };

  const filteredServices = useMemo(() => {
    return services.filter((srv) => {
      const matchesSearch =
        srv.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        srv.displayName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        srv.description.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCategory = categoryFilter === 'all' || srv.category === categoryFilter;
      return matchesSearch && matchesCategory;
    });
  }, [services, searchQuery, categoryFilter]);

  const activeCount = services.filter((s) => s.status === 'active').length;
  const inactiveCount = services.filter((s) => s.status !== 'active').length;

  const renderCategoryIcon = (category: string) => {
    switch (category) {
      case 'web':
        return <Globe size={20} className="text-info" />;
      case 'container':
        return <Box size={20} className="text-primary" />;
      case 'security':
        return <Lock size={20} className="text-warning" />;
      case 'system':
        return <Cpu size={20} className="text-secondary" />;
      case 'network':
        return <Activity size={20} className="text-cyan-400" />;
      default:
        return <Server size={20} className="text-light" />;
    }
  };

  return (
    <div className="d-flex flex-column gap-3">
      <SpotlightCard className="p-3">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
          <div className="d-flex flex-wrap align-items-center gap-2">
            <span className="badge bg-success-subtle text-success border border-success-subtle py-1.5 px-2.5 d-flex align-items-center gap-1.5">
              <CheckCircle2 size={13} />
              <span>{activeCount} Ativos</span>
            </span>
            <span className="badge bg-secondary-subtle text-secondary-emphasis border border-secondary-subtle py-1.5 px-2.5 d-flex align-items-center gap-1.5">
              <AlertTriangle size={13} />
              <span>{inactiveCount} Inativos</span>
            </span>

            <div className="input-group input-group-sm ms-2" style={{ maxWidth: '240px' }}>
              <span className="input-group-text bg-dark border-secondary-subtle text-secondary">
                <Search size={13} />
              </span>
              <input
                type="text"
                className="form-control form-control-sm bg-dark text-light border-secondary-subtle"
                placeholder="Filtrar serviço..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>

          <div className="d-flex flex-wrap align-items-center gap-1 font-monospace" style={{ fontSize: '0.78rem' }}>
            {['all', 'web', 'container', 'security', 'system', 'network'].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`btn btn-sm py-1 px-2 text-capitalize rounded-pill ${
                  categoryFilter === cat
                    ? 'btn-info text-dark fw-bold'
                    : 'btn-outline-secondary text-secondary-emphasis'
                }`}
                style={{ fontSize: '0.75rem' }}
              >
                {cat === 'all' ? 'Todos' : cat}
              </button>
            ))}
          </div>

          <div className="d-flex align-items-center gap-2 ms-auto">
            <button
              type="button"
              onClick={() => setAutoRefresh(!autoRefresh)}
              className={`btn btn-sm py-1 px-2 font-monospace d-flex align-items-center gap-1.5 ${
                autoRefresh ? 'btn-outline-success' : 'btn-outline-secondary'
              }`}
              style={{ fontSize: '0.78rem' }}
              title={
                autoRefresh
                  ? 'Atualização automática a cada 10s ativa'
                  : 'Atualização automática desativada'
              }
            >
              <Activity size={12} className={autoRefresh ? 'text-success' : 'text-secondary'} />
              <span>Auto 10s: {autoRefresh ? 'ON' : 'OFF'}</span>
            </button>

            <button
              type="button"
              onClick={() => loadServices(false)}
              disabled={isRefreshing}
              className="btn btn-sm btn-outline-info py-1 px-2 d-flex align-items-center gap-1"
              title="Recarregar status dos serviços"
            >
              <RotateCw size={13} className={isRefreshing ? 'animate-spin' : ''} />
              <span className="d-none d-sm-inline" style={{ fontSize: '0.78rem' }}>
                Atualizar
              </span>
            </button>
          </div>
        </div>

        {feedback && (
          <div
            className={`alert ${
              feedback.isError ? 'alert-danger' : 'alert-success'
            } py-2 px-3 mb-0 mt-3 d-flex align-items-center gap-2`}
            style={{ fontSize: '0.85rem' }}
          >
            {feedback.isError ? <AlertTriangle size={16} /> : <CheckCircle2 size={16} />}
            <span>{feedback.text}</span>
          </div>
        )}
      </SpotlightCard>

      {isLoading ? (
        <div className="text-center py-5 text-secondary">
          <div className="spinner-border spinner-border-sm text-info mb-2" role="status" />
          <p className="font-monospace" style={{ fontSize: '0.85rem' }}>
            Consultando estado do systemctl no host...
          </p>
        </div>
      ) : filteredServices.length === 0 ? (
        <div className="text-center py-5 text-secondary font-monospace" style={{ fontSize: '0.85rem' }}>
          Nenhum serviço encontrado com os filtros atuais.
        </div>
      ) : (
        <div className="row row-cols-1 row-cols-md-2 row-cols-xl-3 g-3">
          {filteredServices.map((srv) => {
            const isActive = srv.status === 'active';
            const isFailed = srv.status === 'failed';
            const isBusy = actionLoading[srv.name] !== null && actionLoading[srv.name] !== undefined;

            return (
              <div key={srv.name} className="col">
                <SpotlightCard className="h-100 d-flex flex-column p-3">
                  <div className="d-flex align-items-start justify-content-between gap-2 mb-2">
                    <div className="d-flex align-items-center gap-2">
                      <div className="p-2 rounded-2 bg-dark border border-secondary-subtle">
                        {renderCategoryIcon(srv.category)}
                      </div>
                      <div>
                        <h6 className="mb-0 fw-bold text-light" style={{ fontSize: '0.9rem' }}>
                          {srv.displayName}
                        </h6>
                        <span className="text-secondary font-monospace" style={{ fontSize: '0.75rem' }}>
                          {srv.name}.service
                        </span>
                      </div>
                    </div>

                    <span
                      className={`badge d-flex align-items-center gap-1.5 py-1 px-2 ${
                        isActive
                          ? 'bg-success-subtle text-success border border-success-subtle'
                          : isFailed
                          ? 'bg-danger-subtle text-danger border border-danger-subtle'
                          : 'bg-secondary-subtle text-secondary-emphasis border border-secondary-subtle'
                      }`}
                      style={{ fontSize: '0.75rem' }}
                    >
                      <span
                        className="rounded-circle"
                        style={{
                          width: '6px',
                          height: '6px',
                          backgroundColor: isActive ? '#10b981' : isFailed ? '#ef4444' : '#64748b',
                        }}
                      />
                      <span>{isActive ? 'Ativo' : isFailed ? 'Falha' : 'Inativo'}</span>
                    </span>
                  </div>

                  <p
                    className="text-secondary mb-3 flex-grow-1"
                    style={{ fontSize: '0.78rem', minHeight: '2.4em' }}
                    title={srv.description}
                  >
                    {srv.description}
                  </p>

                  <div
                    className="d-flex flex-wrap align-items-center gap-1.5 mb-3 font-monospace"
                    style={{ fontSize: '0.72rem' }}
                  >
                    <span className="badge bg-dark border border-secondary-subtle text-light">
                      sub: {srv.subState || 'unknown'}
                    </span>
                    <span
                      className={`badge border ${
                        srv.enabled === 'enabled'
                          ? 'bg-info-subtle text-info border-info-subtle'
                          : 'bg-dark border-secondary-subtle text-secondary'
                      }`}
                    >
                      boot: {srv.enabled || 'n/a'}
                    </span>
                    {srv.activeSince && (
                      <span className="badge bg-dark border border-secondary-subtle text-secondary d-flex align-items-center gap-1">
                        <Clock size={10} />
                        <span
                          className="text-truncate"
                          style={{ maxWidth: '140px' }}
                          title={srv.activeSince}
                        >
                          {srv.activeSince.replace(' UTC', '')}
                        </span>
                      </span>
                    )}
                  </div>

                  {srv.isProtected && (
                    <div
                      className="alert alert-warning py-1 px-2 mb-3 d-flex align-items-center gap-1.5 font-monospace"
                      style={{ fontSize: '0.72rem' }}
                    >
                      <Shield size={12} className="text-warning flex-shrink-0" />
                      <span>Protegido contra desligamento (host do painel).</span>
                    </div>
                  )}

                  <div className="d-flex align-items-center gap-1.5 pt-2 border-top border-secondary border-opacity-25 mt-auto">
                    {!isActive && (
                      <button
                        type="button"
                        onClick={() => executeAction(srv.name, 'start')}
                        disabled={isBusy}
                        className="btn btn-sm btn-outline-success py-1 px-2.5 flex-grow-1 d-flex align-items-center justify-content-center gap-1"
                        style={{ fontSize: '0.78rem' }}
                        title="Iniciar serviço"
                      >
                        {isBusy && actionLoading[srv.name] === 'start' ? (
                          <span className="spinner-border spinner-border-sm" />
                        ) : (
                          <Play size={12} />
                        )}
                        <span>Iniciar</span>
                      </button>
                    )}

                    {isActive && (
                      <button
                        type="button"
                        onClick={() => executeAction(srv.name, 'restart')}
                        disabled={isBusy}
                        className="btn btn-sm btn-outline-info py-1 px-2.5 flex-grow-1 d-flex align-items-center justify-content-center gap-1"
                        style={{ fontSize: '0.78rem' }}
                        title="Reiniciar serviço"
                      >
                        {isBusy && actionLoading[srv.name] === 'restart' ? (
                          <span className="spinner-border spinner-border-sm" />
                        ) : (
                          <RotateCw size={12} />
                        )}
                        <span>Reiniciar</span>
                      </button>
                    )}

                    {isActive && srv.name === 'nginx' && (
                      <button
                        type="button"
                        onClick={() => executeAction(srv.name, 'reload')}
                        disabled={isBusy}
                        className="btn btn-sm btn-outline-secondary py-1 px-2 d-flex align-items-center justify-content-center gap-1"
                        style={{ fontSize: '0.78rem' }}
                        title="Recarregar configurações sem parar o serviço"
                      >
                        {isBusy && actionLoading[srv.name] === 'reload' ? (
                          <span className="spinner-border spinner-border-sm" />
                        ) : (
                          <RefreshCw size={12} />
                        )}
                        <span>Reload</span>
                      </button>
                    )}

                    {isActive && !srv.isProtected && (
                      <button
                        type="button"
                        onClick={() => setConfirmModal({ service: srv, action: 'stop' })}
                        disabled={isBusy}
                        className="btn btn-sm btn-outline-danger py-1 px-2 d-flex align-items-center justify-content-center gap-1"
                        style={{ fontSize: '0.78rem' }}
                        title="Parar serviço"
                      >
                        <Square size={12} />
                        <span>Parar</span>
                      </button>
                    )}
                  </div>
                </SpotlightCard>
              </div>
            );
          })}
        </div>
      )}

      {confirmModal && (
        <div
          className="modal fade show d-block"
          tabIndex={-1}
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.75)', backdropFilter: 'blur(6px)', zIndex: 1060 }}
        >
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content glass-panel border border-danger-subtle bg-dark text-light shadow-lg">
              <div className="modal-header border-bottom border-secondary border-opacity-25">
                <h6 className="modal-title d-flex align-items-center gap-2 text-danger fw-bold">
                  <AlertTriangle size={18} />
                  <span>Confirmar Parada de Serviço</span>
                </h6>
                <button
                  type="button"
                  className="btn-close btn-close-white"
                  onClick={() => setConfirmModal(null)}
                />
              </div>
              <div className="modal-body py-4">
                <p className="mb-2">
                  Você está prestes a parar o serviço:{' '}
                  <span className="fw-bold text-light font-monospace">
                    {confirmModal.service.name}.service
                  </span>{' '}
                  ({confirmModal.service.displayName}).
                </p>
                <div className="alert alert-warning py-2 px-3 font-monospace" style={{ fontSize: '0.8rem' }}>
                  A interrupção de serviços essenciais pode afetar a conectividade ou os sites hospedados
                  na VPS.
                </div>
              </div>
              <div className="modal-footer border-top border-secondary border-opacity-25">
                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary"
                  onClick={() => setConfirmModal(null)}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-danger d-flex align-items-center gap-1.5"
                  onClick={() => executeAction(confirmModal.service.name, confirmModal.action)}
                >
                  <Square size={13} />
                  <span>Sim, Parar Serviço</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
