import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Container,
  Filter,
  Info,
  RefreshCw,
  Search,
  Server,
  Trash2,
  X,
} from 'lucide-react';
import { INITIAL_DOCKER_CONTAINERS } from '../../../mockData';
import {
  deleteDockerContainer,
  getDockerContainers,
  postDockerContainerAction,
} from '../../../services/api';
import { DockerContainer } from '../../../types';
import { ContainerCard } from './ContainerCard';
import { ContainerLogsModal } from './ContainerLogsModal';

interface DockerViewProps {
  onContainersUpdate?: (count: number) => void;
}

export const DockerView: React.FC<DockerViewProps> = ({ onContainersUpdate }) => {
  const [containers, setContainers] = useState<DockerContainer[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'Running' | 'Stopped'>('all');
  const [actionLoading, setActionLoading] = useState<Record<string, string | null>>({});
  const [selectedLogsContainer, setSelectedLogsContainer] = useState<string | null>(null);
  const [logsOpen, setLogsOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [forceDelete, setForceDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [alertState, setAlertState] = useState<{
    type: 'success' | 'danger' | 'warning' | 'info';
    message: string;
  } | null>(null);

  const showAlert = (type: 'success' | 'danger' | 'warning' | 'info', message: string) => {
    setAlertState({ type, message });
  };

  const fetchContainers = useCallback(
    async (forceRefresh = false) => {
      setIsLoading(true);
      try {
        const res = await getDockerContainers(forceRefresh);
        if (Array.isArray(res) && res.length > 0) {
          setContainers(res);
          onContainersUpdate?.(res.length);
        } else if (Array.isArray(res)) {
          setContainers(res);
          onContainersUpdate?.(0);
        }
      } catch {
        setContainers(INITIAL_DOCKER_CONTAINERS);
        onContainersUpdate?.(INITIAL_DOCKER_CONTAINERS.length);
      } finally {
        setIsLoading(false);
      }
    },
    [onContainersUpdate]
  );

  useEffect(() => {
    fetchContainers(false);
  }, [fetchContainers]);

  useEffect(() => {
    if (!alertState) return;
    const timer = setTimeout(() => setAlertState(null), 5000);
    return () => clearTimeout(timer);
  }, [alertState]);

  const applyFallbackAction = (name: string, action: 'start' | 'stop' | 'restart') => {
    setContainers((prev) =>
      prev.map((c) => {
        if (c.name !== name) return c;
        if (action === 'start') {
          return {
            ...c,
            status: 'Running',
            cpu: 1.4,
            ram: c.ram > 0 ? c.ram : 28.5,
            uptime: 'Up Just now',
          };
        }
        if (action === 'stop') {
          return { ...c, status: 'Stopped', cpu: 0, ram: 0, uptime: 'Exited (0) Just now' };
        }
        return { ...c, status: 'Running', uptime: 'Up Just now' };
      })
    );
    showAlert(
      'info',
      `[Fallback Local] Ação "${action === 'start' ? 'iniciado' : action === 'stop' ? 'interrompido' : 'reiniciado'}" aplicada ao contêiner "${name}".`
    );
  };

  const handleAction = async (name: string, action: 'start' | 'stop' | 'restart') => {
    setActionLoading((prev) => ({ ...prev, [name]: action }));
    try {
      const res = await postDockerContainerAction(name, action);
      if (res && res.success) {
        setContainers((prev) =>
          prev.map((c) => {
            if (c.name !== name) return c;
            if (action === 'start') {
              return {
                ...c,
                status: 'Running',
                cpu: 1.5,
                ram: c.ram > 0 ? c.ram : 32.4,
                uptime: 'Up Just now',
              };
            }
            if (action === 'stop') {
              return { ...c, status: 'Stopped', cpu: 0, ram: 0, uptime: 'Exited (0) Just now' };
            }
            return { ...c, status: 'Running', uptime: 'Up Just now' };
          })
        );
        showAlert(
          'success',
          `Contêiner "${name}" ${action === 'start' ? 'iniciado' : action === 'stop' ? 'interrompido' : 'reiniciado'} com sucesso!`
        );
      } else {
        applyFallbackAction(name, action);
      }
    } catch {
      applyFallbackAction(name, action);
    } finally {
      setActionLoading((prev) => ({ ...prev, [name]: null }));
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    setActionLoading((prev) => ({ ...prev, [deleteTarget]: 'delete' }));
    try {
      const res = await deleteDockerContainer(deleteTarget, forceDelete);
      showAlert('success', res.message || `Contêiner "${deleteTarget}" removido com sucesso.`);
      setContainers((prev) => {
        const next = prev.filter((c) => c.name !== deleteTarget);
        onContainersUpdate?.(next.length);
        return next;
      });
      setDeleteTarget(null);
      setForceDelete(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : `Erro ao excluir contêiner "${deleteTarget}".`;
      showAlert('danger', msg);
    } finally {
      setIsDeleting(false);
      setActionLoading((prev) => ({ ...prev, [deleteTarget]: null }));
    }
  };

  const openLogs = (name: string) => {
    setSelectedLogsContainer(name);
    setLogsOpen(true);
  };

  const closeLogs = () => {
    setLogsOpen(false);
    setSelectedLogsContainer(null);
  };

  const totalCount = containers.length;
  const runningCount = containers.filter((c) => c.status === 'Running').length;
  const stoppedCount = containers.filter((c) => c.status !== 'Running').length;

  const filteredContainers = useMemo(() => {
    return containers.filter((c) => {
      if (statusFilter === 'Running' && c.status !== 'Running') return false;
      if (statusFilter === 'Stopped' && c.status === 'Running') return false;
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const matchName = c.name.toLowerCase().includes(q);
        const matchImg = c.image.toLowerCase().includes(q);
        const matchPorts = c.ports?.toLowerCase().includes(q);
        if (!matchName && !matchImg && !matchPorts) return false;
      }
      return true;
    });
  }, [containers, searchTerm, statusFilter]);

  return (
    <div className="container-fluid px-0 space-y-4">
      <div className="glass-panel p-4 rounded-3 border border-white/10 shadow-lg mb-4">
        <div className="d-flex align-items-center justify-content-between flex-wrap gap-3">
          <div className="d-flex align-items-center gap-3">
            <div className="p-2.5 rounded-lg bg-cyan-950/40 border border-cyan-500/30 text-cyan-400 d-flex align-items-center justify-content-center shadow-sm">
              <Container className="w-6 h-6 text-cyan-400" />
            </div>
            <div>
              <div className="d-flex align-items-center gap-2 flex-wrap">
                <h2 className="h5 mb-0 font-display fw-bold text-slate-100 tracking-tight">
                  GERENCIADOR DE CONTÊINERES DOCKER
                </h2>
                <span className="badge bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 font-mono text-[10px] px-2 py-0.5">
                  SOCKET /var/run/docker.sock
                </span>
              </div>
              <p className="text-slate-400 font-mono text-xs mb-0 mt-1">
                Controle de ciclo de vida, telemetria de CPU/RAM e inspeção de logs em tempo real
              </p>
            </div>
          </div>

          <div className="d-flex align-items-center gap-2 font-mono text-xs flex-wrap">
            <span className="badge bg-slate-900/80 text-slate-300 border border-white/10 px-2.5 py-1.5 rounded-lg d-inline-flex align-items-center gap-1.5">
              <span>Total:</span>
              <strong className="text-white">{totalCount}</strong>
            </span>
            <span className="badge bg-emerald-950/40 text-emerald-400 border border-emerald-500/30 px-2.5 py-1.5 rounded-lg d-inline-flex align-items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-circle bg-emerald-400" />
              <span>Em execução:</span>
              <strong>{runningCount}</strong>
            </span>
            <span className="badge bg-amber-950/40 text-amber-400 border border-amber-500/30 px-2.5 py-1.5 rounded-lg d-inline-flex align-items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-circle bg-amber-400" />
              <span>Parados:</span>
              <strong>{stoppedCount}</strong>
            </span>
            <button
              type="button"
              onClick={() => fetchContainers(true)}
              disabled={isLoading}
              className="btn btn-sm btn-outline-secondary d-flex align-items-center gap-1.5 px-3 py-1.5 rounded-lg text-slate-200 border-white/10 bg-white/5 hover:bg-white/10 hover:text-white transition-all cursor-pointer shadow-sm disabled:opacity-50 ms-1"
              title="Atualizar lista de contêineres"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-cyan-400 ${isLoading ? 'animate-spin' : ''}`} />
              <span className="font-sans">Atualizar</span>
            </button>
          </div>
        </div>
      </div>

      {alertState && (
        <div
          className={`alert alert-${alertState.type} alert-dismissible fade show border d-flex align-items-center justify-content-between p-3 rounded-3 shadow-lg mb-4`}
          role="alert"
          style={{
            backgroundColor:
              alertState.type === 'success'
                ? 'rgba(6, 78, 59, 0.4)'
                : alertState.type === 'danger'
                  ? 'rgba(136, 19, 55, 0.4)'
                  : alertState.type === 'warning'
                    ? 'rgba(120, 53, 15, 0.4)'
                    : 'rgba(14, 116, 144, 0.4)',
            backdropFilter: 'blur(12px)',
          }}
        >
          <div className="d-flex align-items-center gap-2.5 font-mono text-xs">
            {alertState.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
            {alertState.type === 'danger' && <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />}
            {alertState.type === 'warning' && <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />}
            {alertState.type === 'info' && <Info className="w-4 h-4 text-cyan-400 shrink-0" />}
            <span className="text-slate-100">{alertState.message}</span>
          </div>
          <button
            type="button"
            className="btn-close btn-close-white p-2"
            aria-label="Fechar alerta"
            onClick={() => setAlertState(null)}
          />
        </div>
      )}

      <div className="glass-panel p-3 rounded-3 border border-white/10 mb-4 d-flex align-items-center justify-content-between flex-wrap gap-3">
        <div className="position-relative flex-grow-1" style={{ maxWidth: '400px', minWidth: '220px' }}>
          <Search className="w-4 h-4 text-slate-500 position-absolute top-50 translate-middle-y ms-3" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Filtrar por nome, imagem ou porta..."
            className="form-control form-control-sm ps-5 bg-dark/80 text-slate-200 border-white/15 font-mono text-xs focus:border-cyan-400 focus:shadow-none rounded-lg"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="btn btn-link position-absolute top-50 end-0 translate-middle-y me-2 p-0 text-slate-400 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="d-flex align-items-center gap-1.5 font-mono text-xs">
          <span className="text-slate-500 text-[11px] me-1 d-none d-sm-inline d-flex align-items-center gap-1">
            <Filter className="w-3 h-3 text-slate-400" />
            Filtrar:
          </span>
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`btn btn-sm rounded-lg px-2.5 py-1 border transition-all cursor-pointer ${
              statusFilter === 'all'
                ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
                : 'bg-white/5 text-slate-400 border-white/10 hover:bg-white/10'
            }`}
          >
            Todos ({totalCount})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('Running')}
            className={`btn btn-sm rounded-lg px-2.5 py-1 border transition-all cursor-pointer ${
              statusFilter === 'Running'
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                : 'bg-white/5 text-slate-400 border-white/10 hover:bg-white/10'
            }`}
          >
            Em Execução ({runningCount})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('Stopped')}
            className={`btn btn-sm rounded-lg px-2.5 py-1 border transition-all cursor-pointer ${
              statusFilter === 'Stopped'
                ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                : 'bg-white/5 text-slate-400 border-white/10 hover:bg-white/10'
            }`}
          >
            Parados ({stoppedCount})
          </button>
        </div>
      </div>

      <section aria-label="Lista de Contêineres Docker">
        {filteredContainers.length === 0 ? (
          <div className="glass-panel p-5 rounded-3 border border-white/10 text-center my-4">
            <div
              className="d-inline-flex p-3 rounded-circle bg-slate-900 border border-white/10 text-slate-500 mb-3"
              style={{ width: '56px', height: '56px' }}
            >
              <Server className="w-8 h-8 m-auto text-slate-500" />
            </div>
            <h3 className="h6 font-display fw-bold text-slate-200 mb-1">
              {containers.length === 0
                ? 'Nenhum contêiner Docker detectado no host'
                : 'Nenhum contêiner encontrado com os filtros atuais'}
            </h3>
            <p
              className="text-slate-400 font-mono text-xs mb-4"
              style={{ maxWidth: '440px', margin: '0 auto' }}
            >
              {containers.length === 0
                ? 'Certifique-se de que o daemon Docker está em execução e o socket /var/run/docker.sock possui permissões.'
                : 'Tente alterar os termos de busca ou remover o filtro de status selecionado.'}
            </p>
            {containers.length === 0 ? (
              <button
                type="button"
                onClick={() => fetchContainers(true)}
                className="btn btn-sm btn-outline-info d-inline-flex align-items-center gap-2 px-3 py-2 rounded-lg font-mono text-xs cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Tentar Novamente</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm('');
                  setStatusFilter('all');
                }}
                className="btn btn-sm btn-outline-secondary border-white/15 text-slate-300 d-inline-flex align-items-center gap-1.5 px-3 py-1.5 rounded-lg font-mono text-xs cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Limpar Filtros</span>
              </button>
            )}
          </div>
        ) : (
          <div className="row g-4">
            {filteredContainers.map((c) => (
              <div key={c.id} className="col-12 col-md-6 col-xl-4">
                <ContainerCard
                  container={c}
                  onAction={handleAction}
                  onOpenLogs={openLogs}
                  onDelete={(name) => setDeleteTarget(name)}
                  actionLoading={actionLoading[c.name] || null}
                />
              </div>
            ))}
          </div>
        )}
      </section>

      <ContainerLogsModal containerName={selectedLogsContainer} isOpen={logsOpen} onClose={closeLogs} />

      {deleteTarget && (
        <div
          className="modal fade show d-block"
          style={{
            backgroundColor: 'rgba(3, 7, 18, 0.8)',
            backdropFilter: 'blur(8px)',
            zIndex: 1060,
          }}
          role="dialog"
          aria-modal="true"
        >
          <div className="modal-dialog modal-dialog-centered" style={{ maxWidth: '460px' }}>
            <div className="modal-content glass-modal border border-rose-500/30 shadow-2xl p-2 rounded-4">
              <div className="modal-header border-bottom border-white/10 px-4 py-3">
                <div className="d-flex align-items-center gap-2">
                  <div className="p-2 rounded-circle bg-rose-500/10 text-rose-400">
                    <Trash2 className="w-5 h-5" />
                  </div>
                  <h5 className="modal-title h6 font-display fw-bold text-slate-100 mb-0">
                    Excluir Contêiner Docker
                  </h5>
                </div>
                <button
                  type="button"
                  className="btn-close btn-close-white"
                  aria-label="Fechar"
                  disabled={isDeleting}
                  onClick={() => {
                    setDeleteTarget(null);
                    setForceDelete(false);
                  }}
                />
              </div>
              <div className="modal-body px-4 py-3 text-slate-300 font-mono text-sm">
                <p className="mb-3 text-slate-300">
                  Tem certeza que deseja excluir permanentemente o contêiner:
                </p>
                <div className="p-3 rounded-3 bg-slate-950/70 border border-white/10 text-cyan-400 fw-bold text-center mb-3">
                  {deleteTarget}
                </div>
                <div className="form-check p-2 bg-rose-950/20 border border-rose-500/20 rounded-3">
                  <input
                    className="form-check-input ms-0 me-2 cursor-pointer"
                    type="checkbox"
                    id="forceDeleteCheck"
                    checked={forceDelete}
                    onChange={(e) => setForceDelete(e.target.checked)}
                    disabled={isDeleting}
                  />
                  <label
                    className="form-check-label text-rose-300 text-xs cursor-pointer select-none"
                    htmlFor="forceDeleteCheck"
                  >
                    Forçar exclusão se o contêiner estiver em execução (
                    <code className="text-rose-200">docker rm -f</code>)
                  </label>
                </div>
              </div>
              <div className="modal-footer border-top border-white/10 px-4 py-3 d-flex justify-content-end gap-2">
                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary border-white/20 text-slate-300 px-3 py-2 rounded-2"
                  disabled={isDeleting}
                  onClick={() => {
                    setDeleteTarget(null);
                    setForceDelete(false);
                  }}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-danger px-3 py-2 rounded-2 d-inline-flex align-items-center gap-1.5"
                  disabled={isDeleting}
                  onClick={confirmDelete}
                >
                  {isDeleting ? (
                    <>
                      <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true" />
                      <span>Excluindo...</span>
                    </>
                  ) : (
                    <>
                      <Trash2 className="w-4 h-4" />
                      <span>Excluir Contêiner</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
