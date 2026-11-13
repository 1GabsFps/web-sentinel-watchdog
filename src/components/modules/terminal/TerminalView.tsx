import React, { useState } from 'react';
import { Terminal as TerminalIcon, Activity, FileText, Server, Folder } from 'lucide-react';
import { InteractiveTerminal } from './InteractiveTerminal';
import { SystemJournal } from './SystemJournal';
import { SystemdServices } from './SystemdServices';
import { FileManager } from './FileManager';

interface TerminalViewProps {
  defaultTab?: 'terminal' | 'journal' | 'services' | 'files';
  hostName?: string;
}

export const TerminalView: React.FC<TerminalViewProps> = ({
  defaultTab = 'terminal',
  hostName = 'vps-host',
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'terminal' | 'journal' | 'services' | 'files'>(
    defaultTab
  );

  return (
    <div className="container-fluid px-0 space-y-4">
      <div className="glass-panel p-4 rounded-3 border border-white/10 shadow-lg mb-4">
        <div className="d-flex align-items-center justify-content-between flex-wrap gap-3">
          <div className="d-flex align-items-center gap-3">
            <div className="p-2.5 rounded-lg bg-cyan-950/40 border border-cyan-500/30 text-cyan-400 d-flex align-items-center justify-content-center shadow-sm">
              <TerminalIcon className="w-6 h-6 text-cyan-400" />
            </div>
            <div>
              <div className="d-flex align-items-center gap-2 flex-wrap">
                <h2 className="h5 mb-0 font-display fw-bold text-slate-100 tracking-tight">
                  TERMINAL WEB &amp; SYSTEM JOURNAL
                </h2>
                <span className="badge bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 font-mono text-[10px] px-2 py-0.5 d-inline-flex align-items-center gap-1">
                  <Activity className="w-3 h-3 text-cyan-400 animate-pulse" />
                  <span>PTY BRIDGE ATIVO</span>
                </span>
              </div>
              <p className="text-slate-400 font-mono text-xs mb-0 mt-1">
                Console interativo em tempo real e visualizador de logs journalctl do sistema operacional
              </p>
            </div>
          </div>

          <div className="d-flex align-items-center gap-2 font-mono text-xs flex-wrap">
            <button
              type="button"
              onClick={() => setActiveSubTab('terminal')}
              className={`btn btn-sm d-flex align-items-center gap-2 px-3 py-1.5 rounded-lg border transition-all cursor-pointer ${
                activeSubTab === 'terminal'
                  ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/50 shadow-[0_0_12px_rgba(6,182,212,0.2)] font-semibold'
                  : 'bg-white/5 text-slate-400 border-white/10 hover:bg-white/10 hover:text-white'
              }`}
              title="Abrir Terminal Bash Interativo"
            >
              <TerminalIcon className="w-4 h-4" />
              <span>Terminal Interativo</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveSubTab('journal')}
              className={`btn btn-sm d-flex align-items-center gap-2 px-3 py-1.5 rounded-lg border transition-all cursor-pointer ${
                activeSubTab === 'journal'
                  ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/50 shadow-[0_0_12px_rgba(6,182,212,0.2)] font-semibold'
                  : 'bg-white/5 text-slate-400 border-white/10 hover:bg-white/10 hover:text-white'
              }`}
              title="Abrir Visualizador de Logs do Sistema"
            >
              <FileText className="w-4 h-4" />
              <span>System Journalctl</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveSubTab('services')}
              className={`btn btn-sm d-flex align-items-center gap-2 px-3 py-1.5 rounded-lg border transition-all cursor-pointer ${
                activeSubTab === 'services'
                  ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/50 shadow-[0_0_12px_rgba(6,182,212,0.2)] font-semibold'
                  : 'bg-white/5 text-slate-400 border-white/10 hover:bg-white/10 hover:text-white'
              }`}
              title="Gerenciar Serviços do Host (systemctl)"
            >
              <Server className="w-4 h-4" />
              <span>Serviços Systemd</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveSubTab('files')}
              className={`btn btn-sm d-flex align-items-center gap-2 px-3 py-1.5 rounded-lg border transition-all cursor-pointer ${
                activeSubTab === 'files'
                  ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/50 shadow-[0_0_12px_rgba(6,182,212,0.2)] font-semibold'
                  : 'bg-white/5 text-slate-400 border-white/10 hover:bg-white/10 hover:text-white'
              }`}
              title="Gerenciador e Editor de Arquivos (/home/ubuntu)"
            >
              <Folder className="w-4 h-4" />
              <span>Gerenciador de Arquivos</span>
            </button>
          </div>
        </div>
      </div>

      <div className="transition-opacity duration-200">
        {activeSubTab === 'terminal' && <InteractiveTerminal hostName={hostName} />}
        {activeSubTab === 'journal' && <SystemJournal autoRefresh={true} />}
        {activeSubTab === 'services' && <SystemdServices />}
        {activeSubTab === 'files' && <FileManager />}
      </div>
    </div>
  );
};
