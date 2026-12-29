'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { MotionConfig, motion, useScroll, useSpring } from 'framer-motion';
import { ArrowRight, Moon, Sun } from 'lucide-react';

export interface SiteShellProps {
  activeNav?: 'home' | 'legends' | 'classics' | 'structures';
  children: React.ReactNode;
}

export function SiteShell({ activeNav, children }: SiteShellProps) {
  const [isDark, setIsDark] = useState(true);
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 260, damping: 32, restDelta: 0.001 });

  const navItems: ReadonlyArray<{ key: NonNullable<SiteShellProps['activeNav']>; label: string; href: string }> = [
    { key: 'legends', label: 'Legends', href: '/legends' },
    { key: 'classics', label: 'Classics', href: '/classics' },
    { key: 'structures', label: 'Structures', href: '/structures' },
    { key: 'home', label: 'Overview', href: '/' }
  ];

  return (
    <MotionConfig reducedMotion="user">
      <div className={`ct-root ct-landing ${isDark ? '' : 'ct-light'} relative min-h-screen w-full overflow-x-clip`}>
        <header
          className="fixed top-0 inset-x-0 z-40 border-b backdrop-blur-md"
          style={{ borderColor: 'var(--panel-border)', background: 'var(--nav-bg)' }}
        >
          <div className="mx-auto flex max-w-[1280px] items-center justify-between px-5 py-3 md:px-10">
            <Link href="/" className="group flex flex-col">
              <span className="font-mono-num text-[7.5px] font-bold uppercase tracking-[0.22em]" style={{ color: 'var(--accent)' }}>
                PLYGRAPH · SOLO MASTERY STUDIO
              </span>
              <span className="font-editorial italic text-[23px] leading-none transition-opacity group-hover:opacity-80">
                Variation
              </span>
            </Link>

            <nav className="hidden items-center gap-7 text-[13px] font-medium md:flex">
              {navItems.map((item) => {
                const active = activeNav === item.key;
                return (
                  <Link
                    key={item.key}
                    href={item.href}
                    className="transition-opacity hover:opacity-100"
                    style={{
                      color: active ? 'var(--accent)' : 'var(--ink-soft)',
                      opacity: active ? 1 : 0.82
                    }}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            <div className="flex items-center gap-2">
              <motion.button
                whileTap={{ scale: 0.92 }}
                onClick={() => setIsDark((v) => !v)}
                aria-label={isDark ? 'Switch to Day Mode' : 'Switch to Dark Mode'}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-[11.5px] font-medium cursor-pointer"
                style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)', color: 'var(--ink-soft)' }}
              >
                {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                <span className="hidden sm:inline">{isDark ? 'Day' : 'Dark'}</span>
              </motion.button>
              <Link
                href="/studio"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-[13px] font-semibold transition-opacity hover:opacity-92"
                style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                Launch Studio <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
          <motion.div className="h-[2px] w-full origin-left" style={{ scaleX, background: 'var(--accent)' }} />
        </header>

        <main className="relative z-10 pt-24 pb-16">{children}</main>

        <footer className="mx-auto max-w-[1280px] px-5 pt-10 pb-8 md:px-10" style={{ color: 'var(--ink-soft)' }}>
          <div className="grid grid-cols-1 gap-8 pb-10 sm:grid-cols-2 lg:grid-cols-4 border-t pt-10" style={{ borderColor: 'var(--panel-border)' }}>
            <div className="flex flex-col gap-2">
              <span className="font-mono-num text-[8px] font-bold uppercase tracking-[0.22em]" style={{ color: 'var(--accent)' }}>
                PLYGRAPH · SOLO MASTERY STUDIO
              </span>
              <span className="font-editorial italic text-[24px] leading-none" style={{ color: 'var(--ink)' }}>
                Variation
              </span>
              <p className="text-[12.5px] leading-relaxed">
                Local-first decision trees, blindfold calculation, and Grandmaster study blueprints.
              </p>
            </div>
            <div className="flex flex-col gap-2 text-[13px]">
              <div className="font-mono-num text-[9.5px] font-bold uppercase tracking-[0.16em]" style={{ color: 'var(--ink)' }}>Library</div>
              <Link href="/legends" className="w-fit opacity-80 hover:opacity-100">Legends &amp; Strategies</Link>
              <Link href="/classics" className="w-fit opacity-80 hover:opacity-100">18 GM Classics</Link>
              <Link href="/structures" className="w-fit opacity-80 hover:opacity-100">Pawn Structures</Link>
              <Link href="/guides" className="w-fit opacity-80 hover:opacity-100">Study Guides</Link>
              <Link href="/tools/fen-viewer" className="w-fit opacity-80 hover:opacity-100">FEN Viewer</Link>
              <Link href="/tools/pgn-checker" className="w-fit opacity-80 hover:opacity-100">PGN Checker</Link>
              <Link href="/tools/opponent-scout" className="w-fit opacity-80 hover:opacity-100">Opponent Scout</Link>
            </div>
            <div className="flex flex-col gap-2 text-[13px]">
              <div className="font-mono-num text-[9.5px] font-bold uppercase tracking-[0.16em]" style={{ color: 'var(--ink)' }}>Resources</div>
              <Link href="/studio" className="w-fit opacity-80 hover:opacity-100">Open Studio</Link>
              <Link href="/shortcuts" className="w-fit opacity-80 hover:opacity-100">Shortcuts &amp; Docs</Link>
              <Link href="/changelog" className="w-fit opacity-80 hover:opacity-100">Changelog</Link>
              <Link href="/privacy" className="w-fit opacity-80 hover:opacity-100">Privacy Guarantee</Link>
            </div>
            <div className="flex flex-col gap-2.5 text-[13px]">
              <div className="font-mono-num text-[9.5px] font-bold uppercase tracking-[0.16em]" style={{ color: 'var(--ink)' }}>Theme</div>
              <button
                onClick={() => setIsDark((v) => !v)}
                className="inline-flex w-fit items-center gap-2 rounded-lg border px-3 py-1.5 text-[12px] font-medium cursor-pointer"
                style={{ borderColor: 'var(--panel-border)', background: 'var(--panel-bg)', color: 'var(--ink)' }}
              >
                {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                Switch to {isDark ? 'Day (White + Green)' : 'Dark'} Mode
              </button>
              <span className="font-mono-num text-[9.5px]" style={{ color: 'var(--ink-muted)' }}>
                © 2026 Variation · Plygraph
              </span>
            </div>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}
