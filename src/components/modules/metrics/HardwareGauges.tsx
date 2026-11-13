import React from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Cpu,
  HardDrive,
  MemoryStick,
  Wifi,
} from 'lucide-react';
import { VPSMetrics } from '../../../types';
import { Sparkline } from '../../ui/Sparkline';
import { SpotlightCard } from '../../ui/SpotlightCard';

function getThresholdTheme(percent: number) {
  if (percent > 85) {
    return {
      textClass: 'text-rose-400',
      badgeClass: 'bg-rose-500/15 text-rose-400 border border-rose-500/30',
      progressClass: 'bg-danger',
      strokeColor: '#f43f5e',
      spotlightColor: 'rgba(244, 63, 94, 0.18)',
    };
  }
  if (percent > 70) {
    return {
      textClass: 'text-amber-400',
      badgeClass: 'bg-amber-500/15 text-amber-400 border border-amber-500/30',
      progressClass: 'bg-warning',
      strokeColor: '#f59e0b',
      spotlightColor: 'rgba(245, 158, 11, 0.18)',
    };
  }
  return {
    textClass: 'text-cyan-400',
    badgeClass: 'bg-cyan-500/15 text-cyan-400 border border-cyan-500/30',
    progressClass: 'bg-info',
    strokeColor: '#06b6d4',
    spotlightColor: 'rgba(6, 182, 212, 0.18)',
  };
}

interface HardwareGaugesProps {
  metrics: VPSMetrics;
}

export const HardwareGauges: React.FC<HardwareGaugesProps> = ({ metrics }) => {
  const cpuTheme = getThresholdTheme(metrics.cpu.usage);
  const ramPercent = Math.min(
    100,
    Math.round((metrics.ram.used / Math.max(metrics.ram.total, 0.01)) * 100)
  );
  const ramTheme = getThresholdTheme(ramPercent);
  const diskPercent = Math.min(
    100,
    Math.round((metrics.disk.used / Math.max(metrics.disk.total, 0.01)) * 100)
  );
  const diskTheme = getThresholdTheme(diskPercent);
  const netSpotlight = 'rgba(6, 182, 212, 0.18)';

  const radius = 24;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (Math.min(metrics.cpu.usage, 100) / 100) * circumference;

  return (
    <div className="row g-4">
      <div className="col-12 col-md-6 col-xl-3">
        <SpotlightCard
          className="h-100 p-4 d-flex flex-column justify-content-between shadow-lg"
          spotlightColor={cpuTheme.spotlightColor}
        >
          <div>
            <div className="d-flex align-items-center justify-content-between font-mono text-xs text-slate-400 mb-3">
              <span className="d-flex align-items-center gap-2">
                <Cpu className="w-4 h-4 text-cyan-400" />
                <span className="fw-semibold text-slate-300">PROCESSADOR</span>
              </span>
              <span className="badge bg-dark border border-white/10 text-slate-400 font-mono text-[11px] px-2 py-1">
                {metrics.cpu.cores || 2} vCPUs
              </span>
            </div>

            <div className="d-flex align-items-center justify-content-between my-2">
              <div>
                <div className="display-6 fw-bold text-slate-100 font-display">
                  {metrics.cpu.usage}%
                </div>
                <div className="d-flex align-items-center gap-1.5 mt-1 font-mono text-xs">
                  <span className="text-slate-400">Temp:</span>
                  {metrics.cpu.temp === null ? (
                    <span
                      className="badge bg-secondary/30 text-slate-400 border border-secondary/40 px-1.5 py-0.5"
                      title="Instância virtualizada Cloud (sensores térmicos físicos desativados pelo hipervisor)"
                    >
                      Cloud VM
                    </span>
                  ) : metrics.cpu.temp > 70 ? (
                    <span className="badge bg-danger/20 text-danger border border-danger/40 d-inline-flex align-items-center gap-1 px-1.5 py-0.5">
                      <AlertTriangle className="w-3 h-3" />
                      {metrics.cpu.temp}°C
                    </span>
                  ) : (
                    <span className="text-slate-300 font-semibold">{metrics.cpu.temp}°C</span>
                  )}
                </div>
              </div>

              <div className="position-relative d-flex align-items-center justify-content-center">
                <svg
                  className="w-16 h-16"
                  style={{ transform: 'rotate(-90deg)', width: '64px', height: '64px' }}
                >
                  <circle
                    cx="32"
                    cy="32"
                    r={radius}
                    stroke="rgba(255, 255, 255, 0.1)"
                    strokeWidth="5"
                    fill="transparent"
                  />
                  <circle
                    cx="32"
                    cy="32"
                    r={radius}
                    stroke={cpuTheme.strokeColor}
                    strokeWidth="5"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                    strokeLinecap="round"
                    fill="transparent"
                    style={{ transition: 'stroke-dashoffset 0.6s ease' }}
                  />
                </svg>
              </div>
            </div>
          </div>

          <div className="mt-3 pt-2 border-top border-white/10">
            <div className="d-flex align-items-center justify-content-between font-mono text-[10px] text-slate-400 mb-1">
              <span>Histórico CPU</span>
              <span className={cpuTheme.textClass}>{metrics.cpu.usage}%</span>
            </div>
            <Sparkline data={metrics.cpu.history} color={cpuTheme.strokeColor} height={32} min={0} max={100} />
          </div>
        </SpotlightCard>
      </div>

      <div className="col-12 col-md-6 col-xl-3">
        <SpotlightCard
          className="h-100 p-4 d-flex flex-column justify-content-between shadow-lg"
          spotlightColor={ramTheme.spotlightColor}
        >
          <div>
            <div className="d-flex align-items-center justify-content-between font-mono text-xs text-slate-400 mb-3">
              <span className="d-flex align-items-center gap-2">
                <MemoryStick className="w-4 h-4 text-emerald-400" />
                <span className="fw-semibold text-slate-300">MEMÓRIA RAM</span>
              </span>
              <span className={`badge font-mono text-[11px] px-2 py-1 ${ramTheme.badgeClass}`}>
                {ramPercent}% USO
              </span>
            </div>

            <div className="my-2">
              <div className="d-flex align-items-baseline justify-content-between">
                <span className="display-6 fw-bold text-slate-100 font-display">
                  {metrics.ram.used.toFixed(1)}{' '}
                  <span className="fs-6 text-slate-400 font-normal">GB</span>
                </span>
                <span className="font-mono text-xs text-slate-400">
                  / {metrics.ram.total.toFixed(1)} GB Total
                </span>
              </div>
              <div className="font-mono text-xs text-emerald-400 mt-1">
                Livre: {parseFloat((metrics.ram.total - metrics.ram.used).toFixed(1))} GB
              </div>
            </div>

            <div
              className="progress bg-dark/80 border border-white/10 my-3"
              style={{ height: '8px', borderRadius: '4px' }}
            >
              <div
                className={`progress-bar ${ramTheme.progressClass} transition-all duration-500`}
                role="progressbar"
                style={{ width: `${ramPercent}%` }}
                aria-valuenow={ramPercent}
                aria-valuemin={0}
                aria-valuemax={100}
              />
            </div>
          </div>

          <div className="mt-3 pt-2 border-top border-white/10">
            <div className="d-flex align-items-center justify-content-between font-mono text-[10px] text-slate-400 mb-1">
              <span>Histórico RAM</span>
              <span className={ramTheme.textClass}>{ramPercent}%</span>
            </div>
            <Sparkline
              data={
                metrics.ram.history && metrics.ram.history.length > 0
                  ? metrics.ram.history
                  : [ramPercent]
              }
              color={ramTheme.strokeColor}
              height={32}
              min={0}
              max={100}
            />
          </div>
        </SpotlightCard>
      </div>

      <div className="col-12 col-md-6 col-xl-3">
        <SpotlightCard
          className="h-100 p-4 d-flex flex-column justify-content-between shadow-lg"
          spotlightColor={diskTheme.spotlightColor}
        >
          <div>
            <div className="d-flex align-items-center justify-content-between font-mono text-xs text-slate-400 mb-3">
              <span className="d-flex align-items-center gap-2">
                <HardDrive className="w-4 h-4 text-indigo-400" />
                <span className="fw-semibold text-slate-300">DISCO</span>
              </span>
              <span className="badge bg-dark border border-white/10 text-slate-400 font-mono text-[11px] px-2 py-1">
                /dev/vda1
              </span>
            </div>

            <div className="my-2">
              <div className="d-flex align-items-baseline justify-content-between">
                <span className="display-6 fw-bold text-slate-100 font-display">
                  {metrics.disk.free.toFixed(1)}{' '}
                  <span className="fs-6 text-slate-400 font-normal">GB</span>
                </span>
                <span className="font-mono text-xs text-slate-400">Livres</span>
              </div>
              <div className="font-mono text-xs text-slate-400 mt-1">
                Usado:{' '}
                <span className="text-slate-200 fw-semibold">
                  {metrics.disk.used.toFixed(1)} GB
                </span>{' '}
                de {metrics.disk.total.toFixed(1)} GB
              </div>
            </div>

            <div
              className="progress bg-dark/80 border border-white/10 my-3"
              style={{ height: '8px', borderRadius: '4px' }}
            >
              <div
                className={`progress-bar ${diskTheme.progressClass} transition-all duration-500`}
                role="progressbar"
                style={{ width: `${diskPercent}%` }}
                aria-valuenow={diskPercent}
                aria-valuemin={0}
                aria-valuemax={100}
              />
            </div>
          </div>

          <div className="mt-3 pt-2 border-top border-white/10">
            <div className="d-flex justify-content-between align-items-center font-mono text-xs">
              <span className="text-slate-400">
                Ocupação: <span className={`fw-bold ${diskTheme.textClass}`}>{diskPercent}%</span>
              </span>
              <span className="badge bg-dark/60 border border-white/10 text-slate-300">
                Total: {metrics.disk.total.toFixed(0)} GB
              </span>
            </div>
          </div>
        </SpotlightCard>
      </div>

      <div className="col-12 col-md-6 col-xl-3">
        <SpotlightCard
          className="h-100 p-4 d-flex flex-column justify-content-between shadow-lg"
          spotlightColor={netSpotlight}
        >
          <div>
            <div className="d-flex align-items-center justify-content-between font-mono text-xs text-slate-400 mb-3">
              <span className="d-flex align-items-center gap-2">
                <Wifi className="w-4 h-4 text-amber-400" />
                <span className="fw-semibold text-slate-300">TRÁFEGO REDE</span>
              </span>
              <span className="badge bg-dark border border-white/10 text-slate-400 font-mono text-[11px] px-2 py-1">
                eth0
              </span>
            </div>

            <div className="row g-2 my-2 font-mono">
              <div className="col-6">
                <div className="p-2.5 rounded bg-dark/70 border border-white/10">
                  <div className="text-[10px] text-slate-400 text-uppercase d-flex align-items-center gap-1">
                    <ArrowDown className="w-3 h-3 text-cyan-400" />
                    <span>Download</span>
                  </div>
                  <div className="fs-5 fw-bold text-slate-100 mt-1">
                    {metrics.network.download.toFixed(2)}{' '}
                    <span className="fs-6 fw-normal text-slate-400">MB/s</span>
                  </div>
                </div>
              </div>
              <div className="col-6">
                <div className="p-2.5 rounded bg-dark/70 border border-white/10">
                  <div className="text-[10px] text-slate-400 text-uppercase d-flex align-items-center gap-1">
                    <ArrowUp className="w-3 h-3 text-amber-400" />
                    <span>Upload</span>
                  </div>
                  <div className="fs-5 fw-bold text-amber-400 mt-1">
                    {metrics.network.upload.toFixed(2)}{' '}
                    <span className="fs-6 fw-normal text-slate-400">MB/s</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-3 pt-2 border-top border-white/10">
            <div className="d-flex justify-content-between align-items-center font-mono text-[11px] text-slate-400">
              <span>
                RX: <strong className="text-slate-200">{metrics.network.totalRx.toFixed(1)} GB</strong>
              </span>
              <span>
                TX: <strong className="text-slate-200">{metrics.network.totalTx.toFixed(1)} GB</strong>
              </span>
            </div>
          </div>
        </SpotlightCard>
      </div>
    </div>
  );
};
