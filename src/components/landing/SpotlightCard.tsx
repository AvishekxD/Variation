'use client';

import React, { useRef } from 'react';
import { motion } from 'framer-motion';

export interface SpotlightCardProps {
  children: React.ReactNode;
  className?: string;
  spotColor?: string;
  beamColor?: string;
  featured?: boolean;
  style?: React.CSSProperties;
  delay?: number;
}

export function SpotlightCard({
  children,
  className = '',
  spotColor = 'rgba(245, 166, 35, 0.13)',
  beamColor,
  featured = false,
  style,
  delay = 0
}: SpotlightCardProps) {
  const ref = useRef<HTMLDivElement | null>(null);

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${e.clientX - rect.left}px`);
    el.style.setProperty('--my', `${e.clientY - rect.top}px`);
  };

  return (
    <motion.div
      ref={ref}
      onPointerMove={onPointerMove}
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.52, delay, ease: [0.22, 1, 0.36, 1] }}
      whileHover={{ y: -4 }}
      className={`ct-spotlight rounded-2xl border backdrop-blur-md ${className}`}
      style={{
        '--spot-color': spotColor,
        borderColor: featured ? (beamColor ?? 'var(--accent)') : 'var(--panel-border)',
        boxShadow: 'var(--card-shadow)',
        ...style
      } as React.CSSProperties}
    >
      {beamColor && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-1/2 h-[1.5px] w-[62%] -translate-x-1/2"
          style={{
            background: `linear-gradient(90deg, transparent 0%, ${beamColor} 50%, transparent 100%)`,
            opacity: featured ? 0.95 : 0.72
          }}
        />
      )}
      <div className="relative z-10 flex h-full flex-col">{children}</div>
    </motion.div>
  );
}
