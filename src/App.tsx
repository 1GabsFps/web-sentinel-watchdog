import React, { useState, useEffect, useCallback, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Site, VPSMetrics } from './types';
import {
  getSystemStats,
  getWatcherSites,
  addWatcherSite,
  removeWatcherSite,
  checkWatcherSites,
} from './services/api';
import { INITIAL_METRICS, INITIAL_SITES } from './mockData';
import { Navbar } from './components/layout/Navbar';
import { DockNav, TabId } from './components/layout/DockNav';
import { MetricsView } from './components/modules/metrics/MetricsView';
import { DockerView } from './components/modules/docker/DockerView';
import { NginxView } from './components/modules/nginx/NginxView';
import { TerminalView } from './components/modules/terminal/TerminalView';

const LEGACY_MOCK_HOSTS = new Set([
  'api.web-sentinel.com',
  'app.web-sentinel.com',
  'example.com',
]);

export function App() {
  const [activeTab, setActiveTab] = useState<TabId>('metrics');
  const [metrics, setMetrics] = useState<VPSMetrics | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());
  const [containerCount, setContainerCount] = useState(0);
  const [isCheckingSites, setIsCheckingSites] = useState(false);
  const [sites, setSites] = useState<Site[]>([]);
  const migratedRef = useRef(false);

  const hostName =
    import.meta.env.VITE_HOST_NAME ||
    (typeof window !== 'undefined' && window.location.hostname
      ? window.location.hostname
      : 'sentinel-vps');

  const fetchMetrics = useCallback(async (manual = false) => {
    if (manual) setIsRefreshing(true);
    try {
      const data = await getSystemStats();
      setMetrics(data);
      if (typeof data.containerCount === 'number') {
        setContainerCount(data.containerCount);
      }
      setIsConnected(true);
      setLastUpdated(new Date());
    } catch {
      setMetrics((prev) => prev ?? INITIAL_METRICS);
      setIsConnected(false);
    } finally {
      setIsLoading(false);
      if (manual) setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchMetrics();
    const interval = setInterval(() => {
      fetchMetrics();
    }, 3000);
    return () => clearInterval(interval);
  }, [fetchMetrics]);

  const loadWatcherSites = useCallback(async () => {
    try {
      let serverSites = await getWatcherSites();

      if (!migratedRef.current) {
        migratedRef.current = true;
        const legacyRaw = localStorage.getItem('sentinel_sites');
        if (legacyRaw) {
          try {
            const parsed = JSON.parse(legacyRaw);
            if (Array.isArray(parsed)) {
              const existingUrls = new Set(
                serverSites.map((s) => s.url.replace(/\/+$/, '').toLowerCase())
              );
              for (const item of parsed) {
                if (!item || typeof item.url !== 'string' || typeof item.name !== 'string') {
                  continue;
                }
                const normalized = item.url.trim().replace(/\/+$/, '');
                let hostname = '';
                try {
                  hostname = new URL(normalized).hostname.toLowerCase();
                } catch {
                  continue;
                }
                if (
                  !LEGACY_MOCK_HOSTS.has(hostname) &&
                  !existingUrls.has(normalized.toLowerCase())
                ) {
                  try {
                    const created = await addWatcherSite(item.name.trim(), normalized);
                    serverSites = [...serverSites, created];
                    existingUrls.add(normalized.toLowerCase());
                  } catch {
                    // ignore invalid/unreachable legacy entry
                  }
                }
              }
            }
          } catch {
            // ignore corrupted localStorage
          } finally {
            localStorage.removeItem('sentinel_sites');
          }
        }
      }

      setSites(serverSites);
    } catch {
      setSites((prev) => (prev.length > 0 ? prev : INITIAL_SITES));
    }
  }, []);

  const handleRefreshSites = useCallback(async () => {
    setIsCheckingSites(true);
    try {
      const updated = await checkWatcherSites();
      setSites(updated);
    } catch (err) {
      console.error('Erro ao verificar ping dos sites:', err);
    } finally {
      setIsCheckingSites(false);
    }
  }, []);

  useEffect(() => {
    loadWatcherSites();
    const interval = setInterval(() => {
      loadWatcherSites();
    }, 15000);
    return () => clearInterval(interval);
  }, [loadWatcherSites]);

  const handleAddSite = async (siteInput: { name: string; url: string }) => {
    const created = await addWatcherSite(siteInput.name, siteInput.url);
    setSites((prev) => [...prev, created]);
  };

  const handleRemoveSite = async (siteId: string) => {
    await removeWatcherSite(siteId);
    setSites((prev) => prev.filter((s) => s.id !== siteId));
  };

  return (
    <div className="min-vh-100 bg-black text-slate-100 d-flex flex-column">
      <Navbar
        hostName={hostName}
        isConnected={isConnected}
        onRefresh={() => fetchMetrics(true)}
        isRefreshing={isRefreshing}
        lastUpdated={lastUpdated}
      />

      <main className="container-fluid px-3 px-md-4 py-4 pb-5 mb-5 flex-grow-1">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
          >
            {activeTab === 'metrics' && (
              <MetricsView
                metrics={metrics}
                sites={sites}
                isLoading={isLoading}
                onRefresh={() => fetchMetrics(true)}
                onAddSite={handleAddSite}
                onRemoveSite={handleRemoveSite}
                onRefreshSites={handleRefreshSites}
                isCheckingSites={isCheckingSites}
              />
            )}
            {activeTab === 'docker' && <DockerView onContainersUpdate={setContainerCount} />}
            {activeTab === 'nginx' && (
              <NginxView configDir={metrics?.nginxConfigDir || '/etc/nginx/sites-available'} />
            )}
            {activeTab === 'terminal' && <TerminalView hostName={hostName} />}
          </motion.div>
        </AnimatePresence>
      </main>

      <DockNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        containerCount={containerCount}
        sitesCount={sites.length}
      />
    </div>
  );
}

export default App;
