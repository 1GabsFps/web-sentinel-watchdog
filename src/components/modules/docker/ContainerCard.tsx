import React from 'react';
import {
  Clock,
  Cpu,
  HardDrive,
  Layers,
  Network,
  Play,
  RotateCw,
  Server,
  Square,
  Terminal,
  Trash2,
} from 'lucide-react';
import { DockerContainer } from '../../../types';
import { SpotlightCard } from '../../ui/SpotlightCard';

interface ContainerCardProps {
  container: DockerContainer;
  onAction: (name: string, action: 'start' | 'stop' | 'restart') => void;
  onOpenLogs: (name: string) => void;
  onDelete?: (name: string) => void;
  actionLoading?: string | null;
}

export const ContainerCard: React.FC<ContainerCardProps> = ({
  container,
  onAction,
  onOpenLogs,
  onDelete,
  actionLoading = null,
}) => {
  const isRunning = container.status === 'Running';
  const isStopped = container.status === 'Stopped';
  const isExited = container.status === 'Exited';

  const ramLimit = container.ramLimit || 512;
  const ramPct = Math.min(100, Math.max(0, (container.ram / ramLimit) * 100));
  const cpuPct = Math.min(100, Math.max(0, container.cpu));

  const spotlightColor = isRunning
    ? 'rgba(16, 185, 129, 0.16)'
    : isStopped
      ? 'rgba(245, 158, 11, 0.14)'
      : 'rgba(244, 63, 94, 0.14)';

  const isBusy = !!actionLoading;
  const isProtected = container.name.includes('web-sentinel');

  return (
    <SpotlightCard
      spotlightColor={spotlightColor}
      className={`glass-card h-100 d-flex flex-column justify-content-between p-4 rounded-3 border transition-all ${
        isRunning
          ? 'border-white/10'
          : isExited
            ? 'border-rose-900/40 bg-rose-950/10'
            : 'border-slate-800/80 bg-slate-950/40 opacity-80'
      }`}
    >
      <div>
        <div className="d-flex align-items-start justify-content-between gap-3 mb-3">
          <div className="min-w-0 flex-grow-1">
            <div className="d-flex align-items-center gap-2">
              <div
                className={`p-1.5 rounded-lg border d-flex align-items-center justify-content-center shrink-0 ${
                  isRunning
                    ? 'bg-cyan-950/40 border-cyan-500/30 text-cyan-400'
                    : isExited
                      ? 'bg-rose-950/40 border-rose-500/30 text-rose-400'
                      : 'bg-slate-900 border-slate-700 text-slate-400'
                }`}
              >
                <Server className="w-4 h-4" />
              </div>
              <h3
                className="font-display fw-bold text-slate-100 text-base mb-0 text-truncate"
                title={container.name}
              >
                {container.name}
              </h3>
            </div>
            <div className="d-flex align-items-center gap-1.5 mt-1.5 text-slate-400 font-mono text-[11px] text-truncate">
              <Layers className="w-3 h-3 text-slate-500 shrink-0" />
              <span className="text-truncate select-all" title={container.image}>
                {container.image}
              </span>
            </div>
          </div>

          <div className="shrink-0">
            {isRunning && (
              <span className="badge d-inline-flex align-items-center gap-1.5 px-2.5 py-1 rounded-pill font-mono text-xs bg-emerald-950/50 text-emerald-400 border border-emerald-500/30 shadow-sm">
                <span className="position-relative d-flex" style={{ width: '8px', height: '8px' }}>
                  <span className="animate-ping position-absolute h-100 w-100 rounded-circle bg-emerald-400 opacity-75" />
                  <span className="position-relative rounded-circle h-100 w-100 bg-emerald-500" />
                </span>
                RUNNING
              </span>
            )}
            {isStopped && (
              <span className="badge d-inline-flex align-items-center gap-1.5 px-2.5 py-1 rounded-pill font-mono text-xs bg-amber-950/50 text-amber-400 border border-amber-500/30">
                <span className="rounded-circle bg-amber-400" style={{ width: '8px', height: '8px' }} />
                STOPPED
              </span>
            )}
            {isExited && (
              <span className="badge d-inline-flex align-items-center gap-1.5 px-2.5 py-1 rounded-pill font-mono text-xs bg-rose-950/50 text-rose-400 border border-rose-500/30">
                <span className="rounded-circle bg-rose-500" style={{ width: '8px', height: '8px' }} />
                EXITED
              </span>
            )}
          </div>
        </div>

        <div className="space-y-3 my-3 pt-1">
          <div>
            <div className="d-flex align-items-center justify-content-between font-mono text-xs mb-1">
              <span className="text-slate-400 d-flex align-items-center gap-1.5 text-[11px]">
                <Cpu className="w-3.5 h-3.5 text-cyan-400" />
                CPU
              </span>
              <span
                className={`fw-bold text-[11px] ${
                  isRunning
                    ? container.cpu > 80
                      ? 'text-rose-400'
                      : container.cpu > 50
                        ? 'text-amber-400'
                        : 'text-cyan-400'
                    : 'text-slate-600'
                }`}
              >
                {isRunning ? `${container.cpu}%` : '0%'}
              </span>
            </div>
            <div
              className="progress bg-dark/80 border border-white/10 rounded-pill overflow-hidden"
              style={{ height: '6px' }}
            >
              <div
                className={`progress-bar transition-all duration-500 ${
                  container.cpu > 80
                    ? 'bg-danger'
                    : container.cpu > 50
                      ? 'bg-warning'
                      : 'bg-cyan-500'
                }`}
                role="progressbar"
                style={{ width: `${isRunning ? cpuPct : 0}%` }}
                aria-valuenow={isRunning ? container.cpu : 0}
                aria-valuemin={0}
                aria-valuemax={100}
              />
            </div>
          </div>

          <div>
            <div className="d-flex align-items-center justify-content-between font-mono text-xs mb-1">
              <span className="text-slate-400 d-flex align-items-center gap-1.5 text-[11px]">
                <HardDrive className="w-3.5 h-3.5 text-emerald-400" />
                RAM
              </span>
              <span
                className={`fw-bold text-[11px] ${
                  isRunning ? (ramPct > 85 ? 'text-rose-400' : 'text-emerald-400') : 'text-slate-600'
                }`}
              >
                {isRunning ? `${container.ram} MB` : '0 MB'}{' '}
                <span className="text-slate-500 fw-normal text-[10px]">/ {ramLimit} MB</span>
              </span>
            </div>
            <div
              className="progress bg-dark/80 border border-white/10 rounded-pill overflow-hidden"
              style={{ height: '6px' }}
            >
              <div
                className={`progress-bar transition-all duration-500 ${
                  ramPct > 85 ? 'bg-danger' : 'bg-emerald-500'
                }`}
                role="progressbar"
                style={{ width: `${isRunning ? ramPct : 0}%` }}
                aria-valuenow={isRunning ? ramPct : 0}
                aria-valuemin={0}
                aria-valuemax={100}
              />
            </div>
          </div>
        </div>

        <div className="bg-[#090b10]/60 p-2.5 rounded-2 border border-white/5 font-mono text-[11px] my-3">
          <div className="row g-2">
            <div className="col-6">
              <span className="text-[10px] text-slate-500 text-uppercase d-flex align-items-center gap-1 mb-0.5">
                <Network className="w-3 h-3 text-cyan-400/80" />
                Portas
              </span>
              <span
                className="text-slate-300 text-truncate d-block fw-semibold"
                title={container.ports || 'Nenhuma porta mapeada'}
              >
                {container.ports || 'Nenhuma'}
              </span>
            </div>
            <div className="col-6">
              <span className="text-[10px] text-slate-500 text-uppercase d-flex align-items-center gap-1 mb-0.5">
                <Clock className="w-3 h-3 text-amber-400/80" />
                Uptime
              </span>
              <span
                className="text-slate-300 text-truncate d-block fw-semibold"
                title={container.uptime || 'Desconhecido'}
              >
                {container.uptime || '—'}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="border-top border-white/10 pt-3 mt-2">
        <div className="d-flex align-items-center justify-content-between gap-2 flex-wrap">
          <div className="d-flex align-items-center gap-1.5 flex-wrap">
            {!isRunning && (
              <button
                type="button"
                onClick={() => onAction(container.name, 'start')}
                disabled={isBusy}
                className="btn btn-sm btn-outline-success d-inline-flex align-items-center gap-1.5 px-3 py-1.5 rounded-2 font-mono text-xs shadow-sm transition-all cursor-pointer disabled:opacity-50"
                title="Iniciar contêiner"
              >
                {actionLoading === 'start' ? (
                  <RotateCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Play className="w-3.5 h-3.5 fill-current" />
                )}
                <span>Iniciar</span>
              </button>
            )}
            {isRunning && (
              <button
                type="button"
                onClick={() => onAction(container.name, 'stop')}
                disabled={isBusy}
                className="btn btn-sm btn-outline-warning d-inline-flex align-items-center gap-1.5 px-3 py-1.5 rounded-2 font-mono text-xs shadow-sm transition-all cursor-pointer disabled:opacity-50"
                title="Parar contêiner"
              >
                {actionLoading === 'stop' ? (
                  <RotateCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Square className="w-3.5 h-3.5 fill-current" />
                )}
                <span>Parar</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onAction(container.name, 'restart')}
              disabled={isBusy}
              className="btn btn-sm btn-outline-primary d-inline-flex align-items-center gap-1.5 px-2.5 py-1.5 rounded-2 font-mono text-xs shadow-sm transition-all cursor-pointer disabled:opacity-50"
              title="Reiniciar contêiner"
            >
              {actionLoading === 'restart' ? (
                <RotateCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RotateCw className="w-3.5 h-3.5" />
              )}
              <span>Reiniciar</span>
            </button>
          </div>

          <div className="d-flex align-items-center gap-1.5">
            <button
              type="button"
              onClick={() => onOpenLogs(container.name)}
              disabled={isBusy}
              className="btn btn-sm btn-outline-light border-white/15 bg-white/5 hover:bg-white/10 d-inline-flex align-items-center gap-1.5 px-2.5 py-1.5 rounded-2 font-mono text-xs shadow-sm transition-all cursor-pointer text-slate-200 hover:text-white"
              title={`Ver logs de ${container.name}`}
            >
              <Terminal className="w-3.5 h-3.5 text-cyan-400" />
              <span>Logs</span>
            </button>
            {onDelete && (
              <button
                type="button"
                onClick={() => onDelete(container.name)}
                disabled={isBusy || isProtected}
                className={`btn btn-sm btn-outline-danger d-inline-flex align-items-center gap-1 px-2 py-1.5 rounded-2 font-mono text-xs shadow-sm transition-all cursor-pointer ${
                  isProtected ? 'opacity-30 cursor-not-allowed' : ''
                }`}
                title={
                  isProtected
                    ? 'Contêiner protegido do painel Web-Sentinel'
                    : `Excluir contêiner ${container.name}`
                }
              >
                {actionLoading === 'delete' ? (
                  <RotateCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Trash2 className="w-3.5 h-3.5" />
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </SpotlightCard>
  );
};
