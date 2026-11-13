import React from 'react';
import { Activity, RefreshCw } from 'lucide-react';
import { Site, VPSMetrics } from '../../../types';
import { HardwareGauges } from './HardwareGauges';
import { WebsiteMonitor } from './WebsiteMonitor';

const MetricsSkeleton: React.FC = () => (
  <div className="row g-4" aria-busy="true" aria-label="Carregando telemetria de hardware">
    {[1, 2, 3, 4].map((idx) => (
      <div key={idx} className="col-12 col-md-6 col-xl-3">
        <div
          className="glass-panel p-4 h-100 d-flex flex-column justify-content-between rounded-3 border border-white/10"
          style={{ minHeight: '220px' }}
        >
          <div>
            <div className="d-flex justify-content-between align-items-center mb-3">
              <div className="bg-white/10 rounded animate-pulse" style={{ width: '50%', height: '16px' }} />
              <div className="bg-white/5 rounded animate-pulse" style={{ width: '25%', height: '14px' }} />
            </div>
            <div className="my-3">
              <div className="bg-white/15 rounded animate-pulse mb-2" style={{ width: '60%', height: '36px' }} />
              <div className="bg-white/10 rounded animate-pulse" style={{ width: '40%', height: '14px' }} />
            </div>
            <div className="bg-white/10 rounded animate-pulse my-3" style={{ width: '100%', height: '8px' }} />
          </div>
          <div className="mt-3 pt-2 border-top border-white/10">
            <div className="bg-white/5 rounded animate-pulse" style={{ width: '100%', height: '28px' }} />
          </div>
        </div>
      </div>
    ))}
  </div>
);

interface MetricsViewProps {
  metrics: VPSMetrics | null;
  sites: Site[];
  isLoading: boolean;
  onRefresh: () => void;
  onAddSite: (site: { name: string; url: string }) => Promise<void> | void;
  onRemoveSite: (id: string) => Promise<void> | void;
  onRefreshSites: () => void;
  isCheckingSites?: boolean;
}

export const MetricsView: React.FC<MetricsViewProps> = ({
  metrics,
  sites,
  isLoading,
  onRefresh,
  onAddSite,
  onRemoveSite,
  onRefreshSites,
  isCheckingSites,
}) => {
  return (
    <div className="container-fluid px-0 space-y-4">
      <div className="glass-panel p-4 rounded-3 border border-white/10 shadow-lg mb-4">
        <div className="d-flex align-items-center justify-content-between flex-wrap gap-3">
          <div className="d-flex align-items-center gap-3">
            <div className="p-2.5 rounded-lg bg-cyan-950/40 border border-cyan-500/30 text-cyan-400 d-flex align-items-center justify-content-center shadow-sm">
              <Activity className="w-6 h-6 text-cyan-400" />
            </div>
            <div>
              <div className="d-flex align-items-center gap-2">
                <h2 className="h5 mb-0 font-display fw-bold text-slate-100 tracking-tight">
                  Métricas & Uptime
                </h2>
                <span className="badge bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 font-mono text-[10px] px-2 py-0.5">
                  LIVE HUD
                </span>
              </div>
              <p className="text-slate-400 font-mono text-xs mb-0 mt-1">
                Telemetria de recursos de hardware em tempo real e monitoramento contínuo de endpoints HTTP
              </p>
            </div>
          </div>

          <div className="d-flex align-items-center gap-2 font-mono text-xs">
            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoading}
              className="btn btn-sm btn-outline-secondary d-flex align-items-center gap-1.5 px-3 py-2 rounded-lg text-slate-200 border-white/10 bg-white/5 hover:bg-white/10 hover:text-white transition-all cursor-pointer shadow-sm disabled:opacity-50"
              title="Atualizar métricas agora"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-cyan-400 ${isLoading ? 'animate-spin' : ''}`} />
              <span className="font-sans">Atualizar Telemetria</span>
            </button>
          </div>
        </div>
      </div>

      <section aria-label="Telemetria de Hardware da VPS" className="mb-4">
        {metrics ? <HardwareGauges metrics={metrics} /> : <MetricsSkeleton />}
      </section>

      <section aria-label="Monitoramento de Websites">
        <WebsiteMonitor
          sites={sites}
          onAddSite={onAddSite}
          onRemoveSite={onRemoveSite}
          onRefreshSites={onRefreshSites}
          isChecking={isCheckingSites ?? isLoading}
        />
      </section>
    </div>
  );
};
