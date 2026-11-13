import React, { useMemo } from 'react';
import { Activity, Container, Globe, Terminal } from 'lucide-react';
import { Dock, DockItemData } from '../ui/Dock';

export type TabId = 'metrics' | 'docker' | 'nginx' | 'terminal';

interface DockNavProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  containerCount?: number;
  sitesCount?: number;
}

export const DockNav: React.FC<DockNavProps> = ({
  activeTab,
  onSelectTab,
  containerCount,
  sitesCount,
}) => {
  const items: DockItemData[] = useMemo(
    () => [
      {
        id: 'metrics',
        label: 'Métricas & Uptime',
        icon: <Activity className="w-5 h-5" />,
        badge: sitesCount !== undefined && sitesCount > 0 ? sitesCount : undefined,
      },
      {
        id: 'docker',
        label: 'Docker Manager',
        icon: <Container className="w-5 h-5" />,
        badge: containerCount !== undefined && containerCount > 0 ? containerCount : undefined,
      },
      {
        id: 'nginx',
        label: 'Nginx VHosts',
        icon: <Globe className="w-5 h-5" />,
      },
      {
        id: 'terminal',
        label: 'Terminal & Journal',
        icon: <Terminal className="w-5 h-5" />,
      },
    ],
    [containerCount, sitesCount]
  );

  return (
    <div
      className="dock-nav-container pointer-events-auto"
      style={{
        position: 'fixed',
        bottom: '20px',
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 1050,
      }}
    >
      <Dock items={items} activeId={activeTab} onSelect={(id) => onSelectTab(id as TabId)} />
    </div>
  );
};
