import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Terminal as XTerm } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import '@xterm/xterm/css/xterm.css';
import {
  Zap,
  Play,
  RotateCw,
  Trash2,
  Maximize2,
  Minimize2,
  Terminal as TerminalIcon,
  Server,
} from 'lucide-react';
import { SpotlightCard } from '../../ui/SpotlightCard';

interface InteractiveTerminalProps {
  hostName?: string;
}

const QUICK_SHORTCUTS = [
  { label: 'htop', cmd: 'htop' },
  { label: 'docker ps', cmd: 'docker ps' },
  { label: 'df -h', cmd: 'df -h' },
  { label: 'free -h', cmd: 'free -h' },
  { label: 'uptime', cmd: 'uptime' },
  { label: 'journalctl', cmd: 'journalctl -n 50 --no-pager' },
  { label: 'ufw status', cmd: 'ufw status' },
  { label: 'nginx -t', cmd: 'nginx -t' },
];

export const InteractiveTerminal: React.FC<InteractiveTerminalProps> = ({
  hostName = 'vps-host',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const termRef = useRef<XTerm | null>(null);
  const fitAddonRef = useRef<FitAddon | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  const [status, setStatus] = useState<'connecting' | 'connected' | 'disconnected'>('connecting');
  const [isExpanded, setIsExpanded] = useState(false);

  const getWsUrl = useCallback(() => {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = window.location.host;
    if (host.includes('localhost:3000') || host.includes('127.0.0.1:3000')) {
      return 'ws://127.0.0.1:8001/api/terminal/ws';
    }
    return `${proto}//${host}/api/terminal/ws`;
  }, []);

  const sendResize = useCallback((cols: number, rows: number) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'resize', cols, rows }));
    }
  }, []);

  const connect = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setStatus('connecting');
    const url = getWsUrl();
    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.onopen = () => {
      setStatus('connected');
      if (termRef.current && fitAddonRef.current) {
        fitAddonRef.current.fit();
        sendResize(termRef.current.cols, termRef.current.rows);
      }
    };

    ws.onmessage = async (event) => {
      if (!termRef.current) return;
      if (event.data instanceof Blob) {
        const text = await event.data.text();
        termRef.current.write(text);
      } else if (typeof event.data === 'string') {
        termRef.current.write(event.data);
      } else if (event.data instanceof ArrayBuffer) {
        const text = new TextDecoder().decode(event.data);
        termRef.current.write(text);
      }
    };

    ws.onerror = () => {
      setStatus('disconnected');
    };

    ws.onclose = () => {
      setStatus('disconnected');
      if (termRef.current) {
        termRef.current.write(
          '\r\n\x1b[31m[Conexão encerrada pelo servidor. Clique no botão de reconectar]\x1b[0m\r\n'
        );
      }
    };
  }, [getWsUrl, sendResize]);

  useEffect(() => {
    if (!containerRef.current) return;

    const term = new XTerm({
      cursorBlink: true,
      cursorStyle: 'block',
      fontFamily: 'Consolas, "Fira Code", "Courier New", monospace',
      fontSize: 14,
      lineHeight: 1.25,
      scrollback: 5000,
      theme: {
        background: '#0a0e17',
        foreground: '#e2e8f0',
        cursor: '#38bdf8',
        cursorAccent: '#0a0e17',
        selectionBackground: 'rgba(56, 189, 248, 0.35)',
        black: '#1e293b',
        red: '#f87171',
        green: '#34d399',
        yellow: '#fbbf24',
        blue: '#60a5fa',
        magenta: '#e879f9',
        cyan: '#22d3ee',
        white: '#f8fafc',
        brightBlack: '#64748b',
        brightRed: '#ef4444',
        brightGreen: '#10b981',
        brightYellow: '#f59e0b',
        brightBlue: '#3b82f6',
        brightMagenta: '#d946ef',
        brightCyan: '#06b6d4',
        brightWhite: '#ffffff',
      },
    });

    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);
    term.open(containerRef.current);
    fitAddon.fit();

    termRef.current = term;
    fitAddonRef.current = fitAddon;

    const dataDisposable = term.onData((data) => {
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(data);
      }
    });

    const resizeObserver = new ResizeObserver(() => {
      try {
        fitAddon.fit();
        sendResize(term.cols, term.rows);
      } catch {
        // ignore resize errors during unmount
      }
    });
    resizeObserver.observe(containerRef.current);

    connect();

    return () => {
      dataDisposable.dispose();
      resizeObserver.disconnect();
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      term.dispose();
      termRef.current = null;
      fitAddonRef.current = null;
    };
  }, [connect, sendResize]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (fitAddonRef.current && termRef.current) {
        fitAddonRef.current.fit();
        sendResize(termRef.current.cols, termRef.current.rows);
      }
    }, 150);
    return () => clearTimeout(timer);
  }, [isExpanded, sendResize]);

  const sendShortcut = (cmd: string) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(`${cmd}\r`);
    }
    termRef.current?.focus();
  };

  const handleClear = () => {
    if (termRef.current) {
      termRef.current.clear();
      termRef.current.focus();
    }
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send('\f');
    }
  };

  return (
    <div className="d-flex flex-column gap-3">
      <SpotlightCard className="p-3">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
          <div className="d-flex flex-wrap align-items-center gap-1">
            <span className="badge bg-secondary-subtle text-secondary-emphasis d-flex align-items-center gap-1 me-1">
              <Zap size={13} className="text-warning" />
              Atalhos Rápidos:
            </span>
            {QUICK_SHORTCUTS.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => sendShortcut(item.cmd)}
                disabled={status !== 'connected'}
                className="btn btn-sm btn-outline-secondary py-1 px-2 font-monospace text-nowrap d-flex align-items-center gap-1"
                style={{ fontSize: '0.78rem' }}
                title={`Executar: ${item.cmd}`}
              >
                <Play size={10} className="text-info" />
                {item.label}
              </button>
            ))}
          </div>

          <div className="d-flex align-items-center gap-2 ms-auto">
            <span
              className={`badge d-flex align-items-center gap-1 py-1 px-2 ${
                status === 'connected'
                  ? 'bg-success-subtle text-success border border-success-subtle'
                  : status === 'connecting'
                  ? 'bg-warning-subtle text-warning border border-warning-subtle'
                  : 'bg-danger-subtle text-danger border border-danger-subtle'
              }`}
              style={{ fontSize: '0.78rem' }}
            >
              <span
                className="rounded-circle"
                style={{
                  width: '7px',
                  height: '7px',
                  backgroundColor:
                    status === 'connected'
                      ? '#10b981'
                      : status === 'connecting'
                      ? '#f59e0b'
                      : '#ef4444',
                }}
              />
              {status === 'connected'
                ? 'PTY Conectado'
                : status === 'connecting'
                ? 'Conectando...'
                : 'Desconectado'}
            </span>

            <button
              type="button"
              onClick={connect}
              className="btn btn-sm btn-outline-info py-1 px-2 d-flex align-items-center gap-1"
              title="Reconectar Terminal"
            >
              <RotateCw size={14} className={status === 'connecting' ? 'animate-spin' : ''} />
              <span className="d-none d-sm-inline" style={{ fontSize: '0.78rem' }}>
                Reconectar
              </span>
            </button>

            <button
              type="button"
              onClick={handleClear}
              className="btn btn-sm btn-outline-secondary py-1 px-2 d-flex align-items-center gap-1"
              title="Limpar Tela (Ctrl+L)"
            >
              <Trash2 size={14} />
              <span className="d-none d-sm-inline" style={{ fontSize: '0.78rem' }}>
                Limpar
              </span>
            </button>

            <button
              type="button"
              onClick={() => setIsExpanded(!isExpanded)}
              className="btn btn-sm btn-outline-secondary py-1 px-2"
              title={isExpanded ? 'Restaurar Tamanho' : 'Expandir Terminal'}
            >
              {isExpanded ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            </button>
          </div>
        </div>
      </SpotlightCard>

      <div
        className={`glass-panel rounded-3 overflow-hidden border border-secondary-subtle d-flex flex-column ${
          isExpanded ? 'position-fixed top-0 start-0 w-100 h-100 z-3 m-0 rounded-0' : ''
        }`}
        style={{
          boxShadow: '0 8px 32px rgba(0, 0, 0, 0.5)',
          height: isExpanded ? '100vh' : '620px',
          background: '#0a0e17',
          transition: 'height 0.2s ease',
        }}
      >
        <div
          className="d-flex align-items-center justify-content-between px-3 py-2 border-bottom border-secondary border-opacity-25"
          style={{ background: 'rgba(15, 23, 42, 0.85)' }}
        >
          <div className="d-flex align-items-center gap-2">
            <div className="d-flex align-items-center gap-1 me-2">
              <span className="rounded-circle bg-danger opacity-75" style={{ width: '11px', height: '11px' }} />
              <span className="rounded-circle bg-warning opacity-75" style={{ width: '11px', height: '11px' }} />
              <span className="rounded-circle bg-success opacity-75" style={{ width: '11px', height: '11px' }} />
            </div>
            <TerminalIcon size={16} className="text-info" />
            <span className="font-monospace fw-semibold text-light" style={{ fontSize: '0.85rem' }}>
              Web-Sentinel Watchdog PTY Shell
            </span>
          </div>

          <div
            className="d-flex align-items-center gap-2 text-secondary font-monospace"
            style={{ fontSize: '0.78rem' }}
          >
            <Server size={13} className="text-primary" />
            <span>
              root@{hostName} (nsenter host namespace)
            </span>
          </div>
        </div>

        <div
          ref={containerRef}
          className="flex-grow-1 p-2 overflow-hidden"
          style={{ background: '#0a0e17', width: '100%', height: '100%' }}
          onClick={() => termRef.current?.focus()}
        />
      </div>
    </div>
  );
};
