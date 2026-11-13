import React, { useRef, useState } from 'react';
import { AnimatePresence, MotionValue, motion, useMotionValue, useSpring, useTransform } from 'motion/react';

export interface DockItemData {
  id: string;
  label: string;
  icon: React.ReactNode;
  badge?: number | string;
}

interface DockItemProps {
  item: DockItemData;
  isActive: boolean;
  mouseX: MotionValue<number>;
  onClick: () => void;
}

const DockItem: React.FC<DockItemProps> = ({ item, isActive, mouseX, onClick }) => {
  const ref = useRef<HTMLButtonElement>(null);
  const [isHovered, setIsHovered] = useState(false);

  const distance = useTransform(mouseX, (val: number) => {
    const bounds = ref.current?.getBoundingClientRect() ?? { x: 0, width: 0 };
    return val - bounds.x - bounds.width / 2;
  });

  const sizeTransform = useTransform(distance, [-150, 0, 150], [44, 62, 44], { clamp: true });
  const size = useSpring(sizeTransform, { mass: 0.1, stiffness: 150, damping: 12 });

  return (
    <motion.button
      ref={ref}
      type="button"
      onClick={onClick}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      style={{ width: size, height: size }}
      className={`relative flex items-center justify-center rounded-xl transition-colors duration-200 outline-none focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
        isActive
          ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-[0_0_15px_rgba(6,182,212,0.25)]'
          : 'bg-white/5 text-slate-400 hover:text-slate-100 hover:bg-white/10 border border-white/10'
      }`}
      aria-label={item.label}
    >
      <AnimatePresence>
        {isHovered && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.95 }}
            animate={{ opacity: 1, y: -8, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.95 }}
            transition={{ duration: 0.15 }}
            className="pointer-events-none absolute -top-9 px-2.5 py-1 text-xs font-medium rounded-md bg-gray-900/95 text-slate-200 border border-white/10 shadow-xl whitespace-nowrap backdrop-blur-md z-30"
          >
            {item.label}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex items-center justify-center pointer-events-none text-xl">
        {item.icon}
      </div>

      {isActive && (
        <motion.span
          layoutId="dock-active-indicator"
          className="absolute -bottom-1.5 h-1.5 w-1.5 rounded-full bg-cyan-400 shadow-[0_0_8px_#38bdf8]"
          transition={{ type: 'spring', stiffness: 350, damping: 25 }}
        />
      )}

      {item.badge !== undefined && item.badge !== '' && (
        <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white shadow-sm ring-1 ring-gray-900">
          {item.badge}
        </span>
      )}
    </motion.button>
  );
};

interface DockProps {
  items: DockItemData[];
  activeId: string;
  onSelect: (id: string) => void;
  className?: string;
}

export const Dock: React.FC<DockProps> = ({ items, activeId, onSelect, className = '' }) => {
  const mouseX = useMotionValue(Infinity);

  return (
    <motion.nav
      onMouseMove={(e) => mouseX.set(e.clientX)}
      onMouseLeave={() => mouseX.set(Infinity)}
      aria-label="Application Dock Navigation"
      className={`relative mx-auto flex h-16 items-center gap-3 rounded-2xl border border-white/10 bg-gray-900/80 px-4 py-2 backdrop-blur-xl shadow-2xl ${className}`.trim()}
    >
      {items.map((item) => (
        <DockItem
          key={item.id}
          item={item}
          isActive={item.id === activeId}
          mouseX={mouseX}
          onClick={() => onSelect(item.id)}
        />
      ))}
    </motion.nav>
  );
};
