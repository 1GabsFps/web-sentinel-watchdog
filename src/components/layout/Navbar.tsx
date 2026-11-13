import React, { useEffect, useMemo, useState } from 'react';
import { Clock, RefreshCw, Server, Shield } from 'lucide-react';
import { DecryptedText } from '../ui/DecryptedText';
import { ShinyText } from '../ui/ShinyText';

interface NavbarProps {
  hostName?: string;
  isConnected: boolean;
  onRefresh?: () => void;
  isRefreshing?: boolean;
  lastUpdated?: Date | string | null;
}

export const Navbar: React.FC<NavbarProps> = ({
  hostName = 'sentinel-vps',
  isConnected,
  onRefresh,
  isRefreshing = false,
  lastUpdated,
}) => {
  const [clock, setClock] = useState(() => {
    const d = new Date();
    const pad = (n: number) => n.toString().padStart(2, '0');
    return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  });

  useEffect(() => {
    const timer = setInterval(() => {
      const d = new Date();
      const pad = (n: number) => n.toString().padStart(2, '0');
      setClock(`${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const syncLabel = useMemo(() => {
    if (!lastUpdated) return null;
    if (lastUpdated instanceof Date) {
      return lastUpdated.toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      });
    }
    if (typeof lastUpdated === 'string') {
      const parsed = new Date(lastUpdated);
      if (!isNaN(parsed.getTime()) && lastUpdated.includes('T')) {
        return parsed.toLocaleTimeString('pt-BR', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
        });
      }
      return lastUpdated;
    }
    return String(lastUpdated);
  }, [lastUpdated]);

  return (
    <header
      className="navbar navbar-expand navbar-dark glass-panel px-4 py-2 sticky-top border-bottom border-light-subtle shadow-lg"
      role="banner"
    >
      <div className="container-fluid px-0 d-flex align-items-center justify-content-between flex-wrap gap-3">
        <div className="d-flex align-items-center flex-wrap gap-3">
          <div className="d-flex align-items-center gap-2.5">
            <div className="p-2 rounded-lg bg-cyan-950/40 border border-cyan-500/30 text-cyan-400 d-flex align-items-center justify-content-center shadow-sm">
              <Shield className="w-5 h-5 text-cyan-400 animate-pulse" />
            </div>
            <div className="d-flex align-items-center gap-2">
              <span className="navbar-brand mb-0 p-0 m-0 d-flex align-items-center">
                <ShinyText
                  text="Web-Sentinel"
                  speed={4}
                  className="font-display font-bold text-slate-100 text-lg tracking-tight"
                />
              </span>
              <span className="badge bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 text-[10px] fw-medium d-none d-sm-inline-block">
                Watchdog
              </span>
            </div>
          </div>

          <div className="d-inline-flex align-items-center gap-2 px-2.5 py-1 rounded-pill bg-dark/60 border border-white/10 font-mono text-xs shadow-inner">
            <span className="d-flex align-items-center gap-1.5 text-slate-300">
              <Server className="w-3 h-3 text-slate-400" />
              <span className="text-cyan-400 fw-semibold">
                <DecryptedText text={hostName} speed={40} maxIterations={8} />
              </span>
            </span>
            <span className="text-white/20">|</span>
            <span className="d-flex align-items-center gap-1.5 font-sans">
              {isConnected ? (
                <>
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                  </span>
                  <span className="text-emerald-400 text-[11px] fw-semibold tracking-wide">
                    ONLINE
                  </span>
                </>
              ) : (
                <>
                  <span className="inline-flex rounded-full h-2 w-2 bg-rose-500" />
                  <span className="text-rose-400 text-[11px] fw-semibold tracking-wide">
                    OFFLINE
                  </span>
                </>
              )}
            </span>
          </div>
        </div>

        <div className="d-flex align-items-center gap-2.5 font-mono text-xs ms-auto">
          <div className="d-flex align-items-center gap-2 px-3 py-1.5 rounded-lg bg-dark/60 border border-white/10 text-slate-300 shadow-inner">
            <Clock className="w-3.5 h-3.5 text-slate-400" />
            <span className="fw-semibold text-slate-200">{clock}</span>
            {syncLabel && (
              <span className="text-slate-500 text-[11px] ms-1 d-none d-md-inline font-sans">
                (Sync: {syncLabel})
              </span>
            )}
          </div>

          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing}
              className="btn btn-sm btn-outline-secondary d-flex align-items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-slate-200 border-white/10 bg-white/5 hover:bg-white/10 hover:text-white transition-all shadow-sm cursor-pointer disabled:opacity-50"
              title="Atualizar telemetria"
              aria-label="Atualizar telemetria"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-cyan-400 ${isRefreshing ? 'animate-spin' : ''}`}
              />
              <span className="d-none d-sm-inline font-sans">Atualizar</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
