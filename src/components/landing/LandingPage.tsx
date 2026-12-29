'use client';

import React, { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useScroll,
  useSpring,
  useTransform
} from 'framer-motion';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Columns2,
  Compass,
  Download,
  Eye,
  Grid2x2,
  Layers,
  Lock,
  Minus,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Share2,
  Shield,
  Sparkles,
  Sun
} from 'lucide-react';
import type { Color, PieceType } from '@/types/chess';
import { PieceSvg } from '@/components/board/PieceSvg';
import { SpotlightCard } from '@/components/landing/SpotlightCard';

interface PgnDemoMove {
  san: string;
  nag?: string;
  kind?: 'plain' | 'sky' | 'amber' | 'var';
  clk: string;
  evalLabel: string;
  meta: string;
}

const PGN_DEMO_MOVES: readonly PgnDemoMove[] = [
  { san: '1.e4', kind: 'plain', clk: '0:15:00', evalLabel: '+0.30', meta: 'Classical open center' },
  { san: '1...e5', kind: 'plain', clk: '0:14:58', evalLabel: '+0.28', meta: 'Symmetric fight for d4' },
  { san: '6.Bc4 ●', kind: 'sky', clk: '0:12:40', evalLabel: '+1.15', meta: '[%cal Gc4f7] [%csl Rf7]' },
  { san: '10.Nxb5', nag: '!!', kind: 'amber', clk: '0:09:42', evalLabel: '+4.80', meta: '[%cal Yc3b5,Rb5e8]' },
  { san: '(3...exd4 4.Nxd4)', kind: 'var', clk: '—', evalLabel: '+0.62', meta: 'Sideline RAV branch' },
  { san: '16.Qb8+', nag: '!!', kind: 'plain', clk: '0:00:52', evalLabel: '#2', meta: 'Deflects d7 → Rd8#' }
];

const FSRS_OPTIONS: ReadonlyArray<{ rating: string; interval: string; color: string; message: string }> = [
  { rating: 'AGAIN', interval: '<1m', color: '#EF4444', message: 'Re-queued in learning step (<1 min)' },
  { rating: 'HARD', interval: '1d', color: '#64748B', message: 'Scheduled carefully for tomorrow' },
  { rating: 'GOOD', interval: '2d', color: '#10B981', message: 'Optimal stability — due in 2 days' },
  { rating: 'EASY', interval: '5d', color: '#0284C7', message: 'Mastered — pushed out to 5 days' }
];

interface LegendCardData {
  key: string;
  name: string;
  subtitle: string;
  elo: string;
  image: string;
  move: string;
  evalText: string;
  sharpness: number;
  precision: number;
  tag: string;
  accentDark: string;
  accentLight: string;
}

const LEGENDS: readonly LegendCardData[] = [
  {
    key: 'tal',
    name: 'MIKHAIL TAL',
    subtitle: 'The Magician · 1960 Champion',
    elo: '2700+',
    image: '/images/legends/tal.png',
    move: 'Be1+ !!',
    evalText: '+M5',
    sharpness: 96,
    precision: 88,
    tag: 'SACRIFICE & ATTACK',
    accentDark: '#F5A623',
    accentLight: '#047857'
  },
  {
    key: 'carlsen',
    name: 'MAGNUS CARLSEN',
    subtitle: 'Endgame Grind · 5× Champion',
    elo: '2830+',
    image: '/images/legends/carlsen.png',
    move: 'Kh1',
    evalText: '+1.4',
    sharpness: 34,
    precision: 92,
    tag: 'PROPHYLAXIS & SQUEEZE',
    accentDark: '#38BDF8',
    accentLight: '#0F766E'
  },
  {
    key: 'fischer',
    name: 'BOBBY FISCHER',
    subtitle: 'Pure Exactness · 1972 Champion',
    elo: '2785+',
    image: '/images/legends/fischer.png',
    move: 'Qf7+',
    evalText: '+4.8',
    sharpness: 82,
    precision: 95,
    tag: 'FORCING PRECISION',
    accentDark: '#10B981',
    accentLight: '#059669'
  }
];

interface ClassicCardData {
  kicker: string;
  title: string;
  players: string;
  image: string;
  imageAlt: string;
  motif: string;
  phases: readonly string[];
  phaseNotes: readonly string[];
  defaultPhase: number;
  accentDark: string;
  accentLight: string;
}

const CLASSICS: readonly ClassicCardData[] = [
  {
    kicker: 'SACRIFICES · 1858',
    title: "Morphy's Opera Game",
    players: 'Paul Morphy vs Duke Karl & Count Isouard',
    image: '/images/theater/opera-game.jpg',
    imageAlt: 'Oil painting of Paul Morphy playing the Opera Game in a candlelit Paris theater box',
    motif: '10. Nxb5! → 16. Qb8+!! → 17. Rd8#',
    phases: ['Opening', 'Buildup', 'Sacrifice', 'Mate'],
    phaseNotes: [
      'Rapid piece development punishes sluggish Philidor play.',
      'Castling queenside brings the rook directly onto the d-file.',
      '10. Nxb5! and 16. Qb8+!! tear away the last defending knight.',
      '17. Rd8# seals a textbook back-rank opera finale.'
    ],
    defaultPhase: 2,
    accentDark: '#F5A623',
    accentLight: '#047857'
  },
  {
    kicker: 'ENDGAME SQUEEZES · 1497',
    title: 'The Lucena Bridge',
    players: 'Classic Rook Endgame Technique',
    image: '/images/theater/lucena-bridge.jpg',
    imageAlt: 'Oil painting of a burning ancient stone bridge with a lone ivory-and-gold chess rook standing tall at its center',
    motif: 'Lift rook to 4th rank → shield with Re4!',
    phases: ['Lift', 'Ladder', 'Bridge', 'Win'],
    phaseNotes: [
      'Rook climbs to the fourth rank before the king steps out.',
      'King escapes in front of the pawn, drawing vertical checks.',
      'Build the burning bridge — Re4! cuts off every enemy check.',
      'With checks exhausted, promotion is forced and irreversible.'
    ],
    defaultPhase: 2,
    accentDark: '#FB923C',
    accentLight: '#0F766E'
  },
  {
    kicker: 'MATING NETS · 1775',
    title: "Philidor's Legacy",
    players: 'Classic Smothered Mate Study',
    image: '/images/theater/philidor-legacy.jpg',
    imageAlt: 'Oil painting of a dramatic sunbeam illuminating a white knight smothering a black king behind its own pawns and rook',
    motif: 'Nh6+ double check → Qg8+!! Rxg8 → Nf7#',
    phases: ['Setup', 'Double+', 'Qg8+!!', 'Mate'],
    phaseNotes: [
      'Corner the king along the g8–a2 diagonal with knight & queen.',
      'Nh6+ double check forces the king strictly into the corner h8.',
      'Qg8+!! compels Rxg8, sealing every single escape square.',
      'Nf7# delivers pure smothered mate with zero counterplay.'
    ],
    defaultPhase: 2,
    accentDark: '#EAB308',
    accentLight: '#065F46'
  }
];

const HERO_PIECES: Readonly<Record<string, { color: Color; type: PieceType }>> = {
  '1-6': { color: 'w', type: 'q' },
  '2-6': { color: 'w', type: 'p' },
  '3-4': { color: 'w', type: 'p' },
  '3-7': { color: 'b', type: 'k' },
  '5-3': { color: 'b', type: 'n' },
  '5-5': { color: 'w', type: 'p' },
  '6-0': { color: 'w', type: 'q' },
  '6-3': { color: 'w', type: 'b' },
  '6-6': { color: 'w', type: 'p' },
  '7-0': { color: 'w', type: 'k' }
};

interface HeroTreeNode {
  id: string;
  san: string;
  cx: number;
  cy: number;
  evalText: string;
  note: string;
  kind: 'pv' | 'alt' | 'blunder' | 'mate';
}

const HERO_NODES: readonly HeroTreeNode[] = [
  { id: 'g4', san: '1. g4+', cx: 118, cy: 152, evalText: '+M5', note: 'Forcing pawn check drives Kh4', kind: 'pv' },
  { id: 'kh4', san: '1... Kh4', cx: 184, cy: 152, evalText: '+M5', note: 'Only practical survival attempt', kind: 'pv' },
  { id: 'fxg4', san: '1... fxg4', cx: 280, cy: 62, evalText: '+M1', note: 'Immediate deflection mate', kind: 'mate' },
  { id: 'be1', san: '2. Be1+', cx: 274, cy: 112, evalText: '+M5', note: 'Bishop sacrifice cuts escape squares', kind: 'pv' },
  { id: 'nxe1', san: '2... Nxe1', cx: 368, cy: 112, evalText: '+M4', note: 'Forced capture opens f2', kind: 'pv' },
  { id: 'qf2', san: '3. Qf2+', cx: 458, cy: 112, evalText: '+M3', note: 'Precision battery check', kind: 'pv' },
  { id: 'qxf7', san: '2... Qxf7', cx: 458, cy: 154, evalText: '-10.2', note: 'Alternative defense collapses', kind: 'alt' },
  { id: 'kxg5', san: '1... Kxg5', cx: 274, cy: 196, evalText: '-7.7', note: 'Walks straight into f4+ net', kind: 'blunder' },
  { id: 'f4', san: '2. f4+', cx: 390, cy: 196, evalText: '-7.7', note: 'Double-check threat', kind: 'blunder' },
  { id: 'qh2', san: '2... Qh2+', cx: 390, cy: 234, evalText: '+5.1', note: 'King hunt continues', kind: 'alt' },
  { id: 'rxg5', san: '1... Rxg5', cx: 280, cy: 268, evalText: '+M1', note: 'Drops mate on the spot', kind: 'mate' }
];

const WAVE_BARS: readonly number[] = Array.from({ length: 36 }, (_, i) =>
  Math.round(7 + (Math.sin(i * 0.65) + 1) * 9 + (i % 5 === 0 ? 4 : 0))
);

const COMPARE_ROWS: ReadonlyArray<{ feature: string; free: boolean | string; pro: boolean | string; coach: boolean | string }> = [
  { feature: 'Canvas2D Decision Tree & 4-Way Rotation', free: true, pro: true, coach: true },
  { feature: 'Lossless PGN Tree (RAV, NAGs, Clocks, Arrows)', free: true, pro: true, coach: true },
  { feature: 'Blindfold Calculation Trainer & FSRS Repertoires', free: true, pro: true, coach: true },
  { feature: '18 GM Classics & Pattern Explorer', free: true, pro: true, coach: true },
  { feature: 'Batch PGN Autopsy (Client-side IndexedDB)', free: true, pro: true, coach: true },
  { feature: 'Local WebM Recording & SVG / 4K PNG / A4 PDF', free: true, pro: 'Unbranded', coach: 'White-label' },
  { feature: 'Encrypted Cloud Sync & Backup Snapshots', free: false, pro: true, coach: true },
  { feature: 'Auto-import Chess.com & Lichess Games', free: false, pro: true, coach: true },
  { feature: 'Deep Cloud Stockfish (Depth 22+ Batch)', free: false, pro: true, coach: true },
  { feature: 'Curated GM Opening & Endgame Packs', free: false, pro: 'Included', coach: 'All + Assignable' },
  { feature: 'Hosted Interactive Lessons & Student Dashboards', free: false, pro: false, coach: 'Up to 50 seats' }
];

const FAQS: ReadonlyArray<{ q: string; a: string }> = [
  {
    q: 'Is Variation really free forever for solo players?',
    a: 'Yes. The entire local-first studio — decision tree, PGN Tree Studio, Calculation Trainer, FSRS repertoires, Pattern Explorer, Batch Autopsy, WebM recorder, and 4K/A4 exports — runs 100% inside your browser using IndexedDB at zero server cost.'
  },
  {
    q: 'Where are my PGN files, repertoires, and analysis stored?',
    a: 'Everything stays on your device inside browser IndexedDB, with instant .chronos.json export and compressed #chronos= share links. Zero accounts, zero tracking, and zero cloud lock-in.'
  },
  {
    q: 'Why will Pro and Coach exist later?',
    a: 'Pro and Coach are strictly optional add-ons that fund real recurring costs: encrypted multi-device sync, high-depth cloud Stockfish compute, Chess.com/Lichess auto-imports, curated GM packs, and hosted coach-to-student lesson portals.'
  },
  {
    q: 'Do I lose access to my local studies if I ever cancel Pro?',
    a: 'Never. Any local study, PGN, repertoire, or export created in Variation remains yours permanently and opens directly in Studio Core with full offline fidelity.'
  }
];

const EASE_EDITORIAL = [0.22, 1, 0.36, 1] as const;

function HeroStudioPreview({ isDark }: { isDark: boolean }) {
  const [hoveredNode, setHoveredNode] = useState<HeroTreeNode>(HERO_NODES[3]);

  const boardLight = isDark ? '#3B3B42' : '#EEF2F0';
  const boardDark = isDark ? '#202026' : '#C4D1CB';
  const labelColor = isDark ? '#A1A1AA' : '#334155';
  const pvColor = isDark ? '#F5A623' : '#047857';
  const lineAlt = isDark ? '#71717A' : '#64748B';
  const lineBad = isDark ? '#EF4444' : '#B91C1C';
  const transpColor = isDark ? '#38BDF8' : '#0F766E';
  const nodeOutline = isDark ? '#09090B' : '#FFFFFF';
  const inkMain = isDark ? '#FAFAFA' : '#0F172A';
  const chipBg = isDark ? '#141418' : '#FFFFFF';

  return (
    <div
      className="mx-auto w-full max-w-[1180px] rounded-2xl border p-2.5 backdrop-blur-xl transition-shadow duration-500"
      style={{
        borderColor: isDark ? 'rgba(255,255,255,0.13)' : 'rgba(15,23,42,0.12)',
        background: isDark ? 'rgba(12,12,14,0.92)' : 'rgba(255,255,255,0.95)',
        boxShadow: isDark
          ? '0 32px 96px -28px rgba(245, 166, 35, 0.22), 0 0 0 1px rgba(255,255,255,0.03) inset'
          : '0 32px 76px -30px rgba(15, 23, 42, 0.18), 0 0 0 1px rgba(15,23,42,0.03) inset'
      }}
    >
      {/* Authentic Studio Top Header */}
      <div
        className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-1.5"
        style={{ borderColor: 'var(--panel-border)', background: 'var(--panel-bg)' }}
      >
        <div className="flex items-center gap-3">
          <div className="text-left">
            <div className="font-mono-num text-[6.5px] font-bold uppercase tracking-[0.2em]" style={{ color: 'var(--accent)' }}>
              PLYGRAPH · SOLO MASTERY STUDIO
            </div>
            <div className="font-editorial italic text-[15px] leading-none">Variation</div>
          </div>
          <div className="hidden sm:flex items-center gap-0.5 rounded-lg border p-0.5" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)' }}>
            <span className="rounded px-1.5 py-0.5" style={{ background: 'var(--ink)', color: 'var(--bg-page)' }}>
              <Columns2 className="h-2.5 w-2.5" />
            </span>
            <span className="rounded px-1.5 py-0.5 opacity-60">
              <Grid2x2 className="h-2.5 w-2.5" />
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1 font-mono-num text-[8px]">
          {(['⌘K', 'THEATER', 'AUTOPSY', 'LAB', 'KOTOV', '2-WAY', '3-WAY', 'DIFF'] as const).map((pill) => (
            <span
              key={pill}
              className="rounded-md border px-1.5 py-0.5 font-bold"
              style={
                pill === 'LAB'
                  ? { borderColor: 'var(--accent)', background: 'var(--accent-soft)', color: 'var(--accent)' }
                  : { borderColor: 'var(--panel-border)', background: 'var(--btn-bg)', color: 'var(--ink-soft)' }
              }
            >
              {pill}
            </span>
          ))}
          <span className="hidden md:inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5" style={{ borderColor: 'var(--accent)', background: 'var(--accent-soft)', color: 'var(--accent)' }}>
            <Eye className="h-2.5 w-2.5" />
          </span>
          <span className="hidden lg:inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 opacity-70" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)' }}>
            <Layers className="h-2.5 w-2.5" />
          </span>
          <span className="hidden lg:inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 opacity-70" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)' }}>
            <Compass className="h-2.5 w-2.5" />
          </span>
          <span className="hidden lg:inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 opacity-70" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)' }}>
            <Shield className="h-2.5 w-2.5" />
          </span>
          <span className="rounded-md border px-1.5 py-0.5 font-bold" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)', color: 'var(--ink-soft)' }}>DRAW</span>
          <span className="rounded-md border px-1.5 py-0.5 font-bold" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)', color: 'var(--ink-soft)' }}>TREE</span>
          <span className="hidden sm:inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 opacity-70" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)' }}>
            <Share2 className="h-2.5 w-2.5" />
          </span>
          <span className="hidden sm:inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 opacity-70" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)' }}>
            <Download className="h-2.5 w-2.5" />
          </span>
        </div>
      </div>

      {/* Split Workspace: Real Board Card | Small Orange Line | Live Animated Decision Tree */}
      <div className="grid grid-cols-1 gap-2 lg:grid-cols-[316px_10px_1fr] lg:gap-0">
        {/* Left Authentic Studio Board Pane */}
        <div
          className="flex flex-col gap-2 rounded-xl border p-2.5 text-left"
          style={{ borderColor: 'var(--panel-border)', background: 'var(--panel-bg)' }}
        >
          <div className="flex items-center justify-between font-mono-num text-[8px]">
            <span className="font-bold uppercase tracking-wider" style={{ color: 'var(--ink-soft)' }}>
              CLASSIC DIAGRAM (1. G4+)
            </span>
            <span className="rounded-full border px-2 py-0.5 font-bold" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)' }}>
              WHITE
            </span>
          </div>

          {/* Real 8x8 Grid with Actual PieceSvg Staunton Vector Pieces */}
          <div
            className="relative aspect-square w-full overflow-hidden rounded-lg border"
            style={{ borderColor: 'var(--panel-border)' }}
            role="img"
            aria-label="Authentic Variation Studio chessboard showing Classic Diagram (1. g4+) with vector Staunton pieces"
          >
            <div className="grid h-full w-full grid-cols-8 grid-rows-8">
              {Array.from({ length: 64 }).map((_, i) => {
                const r = Math.floor(i / 8);
                const c = i % 8;
                const isLight = (r + c) % 2 === 0;
                const isFrom = r === 6 && c === 6;
                const isTo = r === 4 && c === 6;
                const piece = HERO_PIECES[`${r}-${c}`];
                return (
                  <div
                    key={i}
                    className="relative flex items-center justify-center"
                    style={{ background: isLight ? boardLight : boardDark }}
                  >
                    {(isFrom || isTo) && (
                      <span
                        className="absolute inset-0"
                        style={{ background: isDark ? 'rgba(245, 166, 35, 0.25)' : 'rgba(4, 120, 87, 0.20)' }}
                      />
                    )}
                    {c === 0 && (
                      <span
                        className="pointer-events-none absolute top-[2px] left-[3px] font-mono-num text-[7px] font-bold leading-none opacity-65"
                        style={{ color: labelColor }}
                      >
                        {8 - r}
                      </span>
                    )}
                    {r === 7 && (
                      <span
                        className="pointer-events-none absolute right-[3px] bottom-[2px] font-mono-num text-[7px] font-bold leading-none opacity-65"
                        style={{ color: labelColor }}
                      >
                        {'abcdefgh'[c]}
                      </span>
                    )}
                    {piece && (
                      <motion.div
                        className="relative z-10 flex h-full w-full items-center justify-center"
                        initial={{ scale: 0.85, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ delay: 0.12 + (r + c) * 0.018, duration: 0.32, ease: EASE_EDITORIAL }}
                      >
                        <PieceSvg color={piece.color} type={piece.type} className="h-[82%] w-[82%]" />
                      </motion.div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Animated g2 -> g4 Arrow Overlay */}
            <svg viewBox="0 0 320 320" className="pointer-events-none absolute inset-0 z-20 h-full w-full">
              <defs>
                <marker id="heroArrowHead" markerWidth="6" markerHeight="6" refX="4.2" refY="3" orient="auto">
                  <path d="M 0 0.5 L 5.2 3 L 0 5.5 z" fill={pvColor} />
                </marker>
              </defs>
              <motion.line
                x1={260}
                y1={256}
                x2={260}
                y2={186}
                stroke={pvColor}
                strokeWidth={5.5}
                strokeLinecap="round"
                markerEnd="url(#heroArrowHead)"
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 0.92 }}
                transition={{ delay: 0.45, duration: 0.65, ease: EASE_EDITORIAL }}
              />
            </svg>
          </div>

          {/* Authentic Studio Structure & Material Row */}
          <div className="flex items-center justify-between font-mono-num text-[7.5px]">
            <span className="font-bold" style={{ color: 'var(--accent)' }}>Flexible / Classical · Complex Endgame</span>
            <span style={{ color: 'var(--ink-muted)' }}>1Q1B2P vs 1Q1N2P</span>
          </div>

          {/* W / D / B + Eval Bar */}
          <div className="flex flex-col gap-1 font-mono-num text-[8px]">
            <div className="flex items-center justify-between">
              <span style={{ color: 'var(--ink-soft)' }}>W 100% · D 0% · B 0%</span>
              <span>
                <span className="mr-1.5 opacity-60">E=1.00</span>
                <strong style={{ color: 'var(--ink)' }}>+M1</strong>
              </span>
            </div>
            <div className="h-[7px] w-full overflow-hidden rounded-full border" style={{ borderColor: 'var(--panel-border)', background: isDark ? '#FAFAFA' : '#0F172A' }}>
              <motion.div
                className="h-full"
                style={{ background: isDark ? '#FAFAFA' : '#047857' }}
                initial={{ width: '50%' }}
                animate={{ width: '100%' }}
                transition={{ delay: 0.35, duration: 0.8, ease: EASE_EDITORIAL }}
              />
            </div>
          </div>

          {/* Studio Dropdowns & Action Row */}
          <div className="grid grid-cols-2 gap-1 font-mono-num text-[7.5px] font-semibold">
            <div className="col-span-2 flex items-center justify-between rounded-md border px-2 py-1" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)', color: 'var(--ink-soft)' }}>
              <span>Preset: Classic Diagram (1. g4+)</span>
              <ChevronDown className="h-2.5 w-2.5 opacity-60" />
            </div>
            <div className="col-span-2 flex items-center justify-between rounded-md border px-2 py-1" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)', color: 'var(--ink-soft)' }}>
              <span>Mind: Analysis (Full)</span>
              <ChevronDown className="h-2.5 w-2.5 opacity-60" />
            </div>
            <div className="rounded-md border py-1 text-center" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)', color: 'var(--ink-soft)' }}>↩ UNDO</div>
            <div className="rounded-md border py-1 text-center" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)', color: 'var(--ink-soft)' }}>⇅ FLIP</div>
          </div>

          <div className="flex items-center justify-between border-t pt-1.5 font-mono-num text-[7px]" style={{ borderColor: 'var(--panel-border)', color: 'var(--ink-muted)' }}>
            <span className="font-bold tracking-wider">CHRONICLE</span>
            <span>PLY 0 · Root anchor</span>
          </div>
        </div>

        {/* Small Centered Vertical Orange Split Divider */}
        <div className="hidden lg:flex items-center justify-center">
          <span className="h-10 w-[2px] rounded-full" style={{ background: 'var(--accent)' }} />
        </div>

        {/* Right Live Animated Canvas2D-Mirror Decision Tree */}
        <div
          className="dot-canvas relative flex min-h-[340px] flex-col justify-between overflow-hidden rounded-xl border p-3"
          style={{ borderColor: 'var(--panel-border)', background: isDark ? '#0B0B0E' : '#F8FAFC' }}
        >
          {/* Top Right Floating Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <AnimatePresence mode="wait">
              <motion.div
                key={hoveredNode.id}
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 4 }}
                transition={{ duration: 0.18 }}
                className="inline-flex items-center gap-2 rounded-full border px-2.5 py-1 font-mono-num text-[8.5px]"
                style={{ borderColor: 'var(--panel-border)', background: chipBg }}
              >
                <span className="font-bold" style={{ color: hoveredNode.kind === 'pv' ? pvColor : hoveredNode.kind === 'blunder' ? lineBad : inkMain }}>
                  {hoveredNode.san}
                </span>
                <span className="opacity-50">|</span>
                <span className="font-bold">{hoveredNode.evalText}</span>
                <span className="hidden sm:inline" style={{ color: 'var(--ink-muted)' }}>· {hoveredNode.note}</span>
              </motion.div>
            </AnimatePresence>

            <div className="flex items-center gap-1.5 font-mono-num text-[8px] font-bold">
              <span className="rounded-full border px-2 py-0.5" style={{ borderColor: pvColor, background: chipBg, color: pvColor }}>→ ↓ ← ↑</span>
              <span className="rounded-full border px-2 py-0.5" style={{ borderColor: transpColor, background: chipBg, color: transpColor }}>⇄ 8</span>
              <span className="rounded-full border px-2 py-0.5" style={{ borderColor: 'var(--panel-border)', background: chipBg, color: 'var(--ink-soft)' }}>FIT</span>
              <span className="inline-flex items-center justify-center rounded-full border p-1" style={{ borderColor: 'var(--panel-border)', background: chipBg, color: 'var(--ink-soft)' }}>
                <Play className="h-2.5 w-2.5" />
              </span>
            </div>
          </div>

          {/* Interactive SVG Decision Tree with Animated Traveling Comet Laser */}
          <svg
            viewBox="0 0 820 300"
            className="w-full"
            role="img"
            aria-label="Interactive animated decision tree mirroring Variation Studio showing g4+ to +M5"
          >
            {/* Anchor root hatched bar */}
            <line x1={38} y1={130} x2={38} y2={174} stroke={inkMain} strokeWidth={2.2} />
            <line x1={38} y1={152} x2={60} y2={152} stroke={inkMain} strokeWidth={1.6} />
            {[136, 146, 156, 166].map((y) => (
              <line key={y} x1={29} y1={y + 4} x2={38} y2={y - 2} stroke={lineAlt} strokeWidth={1.1} />
            ))}

            {/* Transposition arc */}
            <motion.path
              d="M 368 112 Q 505 18, 622 112"
              fill="none"
              stroke={transpColor}
              strokeWidth={1.4}
              strokeDasharray="5,5"
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.72 }}
              transition={{ delay: 0.65, duration: 0.5 }}
            />

            {/* Sidelines */}
            <path d="M 184 152 C 220 152, 224 62, 280 62 L 368 62" fill="none" stroke={lineAlt} strokeWidth={1.4} strokeDasharray="4,3" opacity={0.85} />
            <path d="M 184 152 C 220 152, 224 268, 280 268 L 420 268" fill="none" stroke={lineAlt} strokeWidth={1.4} strokeDasharray="4,3" opacity={0.85} />
            <path d="M 184 152 C 226 152, 232 234, 280 234 L 585 234" fill="none" stroke={lineAlt} strokeWidth={1.4} opacity={0.8} />
            <path d="M 184 152 C 228 152, 234 196, 274 196 L 585 196" fill="none" stroke={lineBad} strokeWidth={1.85} />
            <path d="M 274 112 C 318 112, 330 154, 386 154 L 585 154" fill="none" stroke={lineAlt} strokeWidth={1.4} opacity={0.8} />

            {/* Soft golden PV halo */}
            <path
              d="M 60 152 L 184 152 C 222 152, 232 112, 274 112 L 732 112"
              fill="none"
              stroke={pvColor}
              strokeWidth={7}
              opacity={isDark ? 0.2 : 0.14}
              strokeLinecap="round"
            />
            {/* Crisp PV Beam */}
            <motion.path
              d="M 60 152 L 184 152 C 222 152, 232 112, 274 112 L 732 112"
              fill="none"
              stroke={pvColor}
              strokeWidth={2.5}
              strokeLinecap="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 1.05, ease: EASE_EDITORIAL }}
            />

            {/* Animated Traveling Comet Laser Dot along PV */}
            <motion.circle
              r={4.2}
              fill={isDark ? '#FFFBEB' : '#FFFFFF'}
              stroke={pvColor}
              strokeWidth={2}
              animate={{
                cx: [60, 184, 224, 274, 458, 622, 732],
                cy: [152, 152, 134, 112, 112, 112, 112],
                opacity: [0, 1, 1, 1, 1, 1, 0]
              }}
              transition={{
                duration: 3.8,
                repeat: Infinity,
                repeatDelay: 0.9,
                ease: 'easeInOut'
              }}
            />

            {/* Interactive Nodes */}
            {HERO_NODES.map((node) => {
              const isSelected = hoveredNode.id === node.id;
              const nodeFill =
                node.kind === 'pv' ? pvColor : node.kind === 'blunder' ? lineBad : inkMain;
              return (
                <g
                  key={node.id}
                  onMouseEnter={() => setHoveredNode(node)}
                  onClick={() => setHoveredNode(node)}
                  style={{ cursor: 'pointer' }}
                >
                  {isSelected && (
                    <circle cx={node.cx} cy={node.cy} r={10} fill={nodeFill} fillOpacity={0.22} />
                  )}
                  <circle
                    cx={node.cx}
                    cy={node.cy}
                    r={isSelected ? 6 : node.kind === 'pv' ? 5 : 4.2}
                    fill={nodeFill}
                    stroke={nodeOutline}
                    strokeWidth={1.5}
                  />
                </g>
              );
            })}

            {/* Additional leaf dots along extended PV line */}
            {[545, 622, 682].map((cx) => (
              <circle key={cx} cx={cx} cy={112} r={4} fill={pvColor} stroke={nodeOutline} strokeWidth={1.3} />
            ))}

            {/* Labels */}
            <text x={118} y={142} textAnchor="middle" fontFamily="Georgia, serif" fontStyle="italic" fontSize={13.5} fontWeight={700} fill={pvColor}>g4+</text>
            <text x={228} y={122} textAnchor="middle" fontFamily="Georgia, serif" fontStyle="italic" fontSize={11.5} fill={pvColor}>Kh4</text>
            <text x={320} y={102} textAnchor="middle" fontFamily="Georgia, serif" fontStyle="italic" fontSize={12.5} fontWeight={700} fill={pvColor}>Be1+</text>
            <text x={412} y={102} textAnchor="middle" fontFamily="Georgia, serif" fontStyle="italic" fontSize={11.5} fill={pvColor}>Nxe1</text>
            <text x={502} y={102} textAnchor="middle" fontFamily="Georgia, serif" fontStyle="italic" fontSize={11.5} fill={pvColor}>Qf2+</text>
            <text x={582} y={102} textAnchor="middle" fontFamily="Georgia, serif" fontStyle="italic" fontSize={11} fill={pvColor}>Kh3</text>
            <text x={652} y={102} textAnchor="middle" fontFamily="Georgia, serif" fontStyle="italic" fontSize={11} fill={pvColor}>Qe1+</text>

            <text x={500} y={50} textAnchor="middle" fontFamily="ui-monospace, monospace" fontSize={9.5} fontWeight={700} fill={transpColor}>⇄ TRANSPOSES</text>
            <text x={324} y={52} textAnchor="middle" fontFamily="Georgia, serif" fontStyle="italic" fontSize={11.5} fill={lineAlt}>fxg4</text>
            <text x={346} y={258} textAnchor="middle" fontFamily="Georgia, serif" fontStyle="italic" fontSize={11.5} fill={lineAlt}>Rxg5</text>
            <text x={492} y={146} textAnchor="middle" fontFamily="Georgia, serif" fontStyle="italic" fontSize={11} fill={lineAlt}>Qxf7</text>
            <text x={332} y={187} textAnchor="middle" fontFamily="Georgia, serif" fontStyle="italic" fontSize={11.5} fill={lineBad}>Kxg5</text>
            <text x={450} y={187} textAnchor="middle" fontFamily="Georgia, serif" fontStyle="italic" fontSize={11.5} fill={lineBad}>f4+</text>
            <text x={450} y={225} textAnchor="middle" fontFamily="Georgia, serif" fontStyle="italic" fontSize={11} fill={lineAlt}>Qh2+</text>

            {/* Terminal Eval Badges */}
            <rect x={368} y={52} width={42} height={20} rx={5} fill={chipBg} stroke={inkMain} strokeWidth={1} />
            <text x={389} y={65.5} textAnchor="middle" fontFamily="ui-monospace, monospace" fontSize={9.5} fontWeight={700} fill={inkMain}>+M1</text>

            <rect x={732} y={101} width={46} height={22} rx={5} fill={pvColor} />
            <text x={755} y={115.5} textAnchor="middle" fontFamily="ui-monospace, monospace" fontSize={10} fontWeight={700} fill={isDark ? '#09090B' : '#FFFFFF'}>+M5</text>

            <rect x={585} y={144} width={48} height={20} rx={5} fill={chipBg} stroke={lineAlt} strokeWidth={1} />
            <text x={609} y={157.5} textAnchor="middle" fontFamily="ui-monospace, monospace" fontSize={9.5} fontWeight={700} fill={inkMain}>-10.2</text>

            <rect x={585} y={186} width={44} height={20} rx={5} fill={chipBg} stroke={lineBad} strokeWidth={1} />
            <text x={607} y={199.5} textAnchor="middle" fontFamily="ui-monospace, monospace" fontSize={9.5} fontWeight={700} fill={lineBad}>-7.7</text>

            <rect x={585} y={224} width={44} height={20} rx={5} fill={chipBg} stroke={lineAlt} strokeWidth={1} />
            <text x={607} y={237.5} textAnchor="middle" fontFamily="ui-monospace, monospace" fontSize={9.5} fontWeight={700} fill={inkMain}>+5.1</text>

            <rect x={420} y={258} width={42} height={20} rx={5} fill={chipBg} stroke={inkMain} strokeWidth={1} />
            <text x={441} y={271.5} textAnchor="middle" fontFamily="ui-monospace, monospace" fontSize={9.5} fontWeight={700} fill={inkMain}>+M1</text>
          </svg>

          {/* Bottom Status Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono-num text-[8.5px]">
            <span className="rounded-full border px-3 py-1" style={{ borderColor: 'var(--panel-border)', background: chipBg }}>
              <strong>LIVE FLOW</strong> &nbsp;|&nbsp; <span style={{ color: 'var(--ink-muted)' }}>NODES</span> <strong>26</strong> &nbsp;<span style={{ color: 'var(--ink-muted)' }}>LEAVES</span> <strong>6</strong> &nbsp;|&nbsp; <span style={{ color: transpColor }}>⇄ 8</span>
            </span>
            <span className="hidden sm:inline-block rounded-full border px-2.5 py-1" style={{ borderColor: 'var(--panel-border)', background: chipBg, color: 'var(--ink-muted)' }}>
              Hover nodes to inspect · Click leap · Dbl-click expand · Q rotate
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LandingPage() {
  const [isDark, setIsDark] = useState(true);
  const [billing, setBilling] = useState<'monthly' | 'annual'>('monthly');
  const [activePgnIdx, setActivePgnIdx] = useState(3);
  const [calcBlindfold, setCalcBlindfold] = useState(true);
  const [calcRunning, setCalcRunning] = useState(false);
  const [calcSec, setCalcSec] = useState(168);
  const [fsrsFeedback, setFsrsFeedback] = useState('Tap any rating to preview FSRS scheduling');
  const [selectedPhases, setSelectedPhases] = useState<number[]>(CLASSICS.map((c) => c.defaultPhase));
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const heroPreviewRef = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress } = useScroll();
  const progressScaleX = useSpring(scrollYProgress, { stiffness: 260, damping: 32, restDelta: 0.001 });
  const { scrollYProgress: heroScroll } = useScroll({
    target: heroPreviewRef,
    offset: ['start end', 'end start']
  });
  const heroY = useTransform(heroScroll, [0, 0.5, 1], [24, 0, -18]);
  const heroScale = useTransform(heroScroll, [0, 0.4, 1], [0.975, 1, 0.99]);

  useEffect(() => {
    if (!calcRunning) return;
    const id = window.setInterval(() => {
      setCalcSec((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [calcRunning]);

  const activeMove = PGN_DEMO_MOVES[activePgnIdx];
  const proPrice = billing === 'annual' ? '$9.60' : '$12';
  const coachPrice = billing === 'annual' ? '$31' : '$39';
  const fmtSec = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  return (
    <MotionConfig reducedMotion="user">
      <div className={`ct-root ct-landing ${isDark ? '' : 'ct-light'} relative min-h-screen w-full overflow-x-clip`}>
        {/* Subtle Ambient Background Washes (zero solid divider lines) */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 top-0 h-[560px] -z-0"
          style={{
            background: isDark
              ? 'radial-gradient(ellipse 68% 54% at 50% 0%, rgba(245, 166, 35, 0.10), transparent 72%)'
              : 'radial-gradient(ellipse 68% 52% at 50% 0%, rgba(4, 120, 87, 0.075), transparent 72%)'
          }}
        />

        {/* Fixed Top Navbar + Scroll Reading Progress Bar */}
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

            <nav className="hidden items-center gap-7 text-[13px] font-medium md:flex" style={{ color: 'var(--ink-soft)' }}>
              {[
                ['Analysis Lab', '#lab'],
                ['Legends', '/legends'],
                ['Classics', '/classics'],
                ['Structures', '/structures'],
                ['Pricing', '#pricing']
              ].map(([label, href]) => (
                href.startsWith('#') ? (
                  <a
                    key={label}
                    href={href}
                    className="transition-colors hover:opacity-100 opacity-80"
                    style={{ color: 'var(--ink-soft)' }}
                  >
                    {label}
                  </a>
                ) : (
                  <Link
                    key={label}
                    href={href}
                    className="transition-colors hover:opacity-100 opacity-80"
                    style={{ color: 'var(--ink-soft)' }}
                  >
                    {label}
                  </Link>
                )
              ))}
            </nav>

            <div className="flex items-center gap-2">
              <motion.button
                whileTap={{ scale: 0.92 }}
                onClick={() => setIsDark((v) => !v)}
                aria-label={isDark ? 'Switch to Day Mode' : 'Switch to Dark Mode'}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-[11.5px] font-medium cursor-pointer transition-colors"
                style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)', color: 'var(--ink-soft)' }}
              >
                {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                <span className="hidden sm:inline">{isDark ? 'Day' : 'Dark'}</span>
              </motion.button>
              <motion.div whileHover={{ y: -1 }} whileTap={{ scale: 0.97 }}>
                <Link
                  href="/studio"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-[13px] font-semibold transition-opacity hover:opacity-92"
                  style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                >
                  Launch Studio <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </motion.div>
            </div>
          </div>

          {/* Scroll-linked Progress Hairline */}
          <motion.div
            className="h-[2px] w-full origin-left"
            style={{ scaleX: progressScaleX, background: 'var(--accent)' }}
          />
        </header>

        {/* Hero Section (dotted background) */}
        <section className="landing-dots relative z-10 w-full">
          <div className="mx-auto flex max-w-[1280px] flex-col items-center px-5 pt-28 pb-20 text-center md:px-10 md:pt-36">
          <motion.span
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: EASE_EDITORIAL }}
            className="mb-6 inline-flex items-center gap-2 rounded-full border px-3.5 py-1 font-mono-num text-[9.5px] font-bold uppercase tracking-[0.16em]"
            style={{ borderColor: 'var(--accent)', background: 'var(--accent-soft)', color: 'var(--accent)' }}
          >
            <Sparkles className="h-3 w-3" />
            LOCAL-FIRST · $0 BACKEND · BUILT FOR SERIOUS PLAYERS
          </motion.span>

          <motion.h1
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.06, ease: EASE_EDITORIAL }}
            className="font-editorial text-[46px] leading-[1.05] tracking-tight sm:text-[64px] md:text-[76px]"
            style={{ color: 'var(--ink)' }}
          >
            Calculate every line like a
            <br />
            <span className="italic font-semibold" style={{ color: 'var(--ink-accent-heading)' }}>Grandmaster.</span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.14, ease: EASE_EDITORIAL }}
            className="mt-5 max-w-[680px] text-[15.5px] leading-relaxed sm:text-[17.5px]"
            style={{ color: 'var(--ink-soft)' }}
          >
            An archival decision-tree studio for serious chess players — live Canvas2D variation trees, lossless PGN variations with clocks &amp; arrows, blindfold calculation drills, FSRS repertoires, and 18 verified classics.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.22, ease: EASE_EDITORIAL }}
            className="mt-8 flex flex-wrap items-center justify-center gap-3"
          >
            <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }}>
              <Link
                href="/studio"
                className="inline-flex items-center gap-2 rounded-xl px-6 py-3 text-[14px] font-semibold shadow-sm transition-opacity hover:opacity-92"
                style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                Open Variation Studio <ArrowRight className="h-4 w-4" />
              </Link>
            </motion.div>
            <motion.a
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.97 }}
              href="#lab"
              className="inline-flex items-center gap-2 rounded-xl border px-6 py-3 text-[14px] font-medium backdrop-blur-sm transition-colors"
              style={{ borderColor: 'var(--panel-border-strong)', background: 'var(--panel-bg)', color: 'var(--ink)' }}
            >
              Explore Analysis Lab <ChevronDown className="h-4 w-4 opacity-70" />
            </motion.a>
          </motion.div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.3 }}
            className="mt-7 mb-12 flex flex-wrap items-center justify-center gap-x-7 gap-y-2 font-mono-num text-[10px] font-semibold tracking-[0.14em]"
            style={{ color: 'var(--ink-muted)' }}
          >
            <span>18 GM CLASSICS</span>
            <span>7 TACTICAL LENSES</span>
            <span>6 LAB SUITES</span>
            <span>100% LOCAL INDEXEDDB</span>
          </motion.div>

          <div ref={heroPreviewRef} className="w-full">
            <motion.div style={{ y: heroY, scale: heroScale }}>
              <HeroStudioPreview isDark={isDark} />
            </motion.div>
          </div>
          </div>
        </section>

        {/* Analysis Lab — Continuous Dotted Canvas, No Section Divider Lines */}
        <section id="lab" className="relative z-10 mx-auto max-w-[1280px] px-5 py-24 md:px-10">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.52, ease: EASE_EDITORIAL }}
            className="mb-14 flex flex-col items-center text-center"
          >
            <span className="font-mono-num text-[10px] font-bold uppercase tracking-[0.18em]" style={{ color: 'var(--accent)' }}>
              SIX ZERO-DEPENDENCY LAB SUITES
            </span>
            <h2 className="mt-2 font-editorial italic text-[38px] leading-tight sm:text-[48px]" style={{ color: 'var(--ink)' }}>
              Crafted for serious preparation.
            </h2>
            <p className="mt-2.5 max-w-[620px] text-[15px]" style={{ color: 'var(--ink-soft)' }}>
              Every card mirrors the real studio — interactive local tools with IndexedDB persistence, zero accounts, and zero latency.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* 01 PGN Tree Studio (7 cols) */}
            <SpotlightCard
              delay={0.02}
              className="lg:col-span-7 p-6"
              spotColor={isDark ? 'rgba(245, 166, 35, 0.14)' : 'rgba(4, 120, 87, 0.10)'}
              beamColor={isDark ? '#F5A623' : '#047857'}
              featured
              style={{ background: 'var(--panel-bg)' }}
            >
              <span className="font-mono-num text-[9.5px] font-bold uppercase tracking-[0.16em]" style={{ color: 'var(--accent)' }}>
                PGN TREE STUDIO · 01
              </span>
              <h3 className="mt-1.5 font-editorial italic text-[28px] leading-tight" style={{ color: 'var(--ink)' }}>
                Lossless variations, clocks &amp; arrows
              </h3>
              <p className="mt-2 text-[13.5px] leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                Import multi-game `.pgn` files with nested `(...)` RAV lines, NAGs, `[%clk]`, `[%eval]`, and `[%cal]`/`[%csl]` arrows mapped directly onto the studio board.
              </p>
              <div className="mt-5 flex flex-col gap-3 rounded-xl border p-3.5" style={{ borderColor: 'var(--panel-border)', background: 'var(--panel-elevated)' }}>
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono-num text-[9px]">
                  <span className="font-bold" style={{ color: 'var(--ink-soft)' }}>Morphy vs Allies · 1-0 · ECO C41</span>
                  <span style={{ color: 'var(--compare-b)' }}>37 NODES · 1 VARIATION · 2 MARKS</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {PGN_DEMO_MOVES.map((m, i) => {
                    const active = i === activePgnIdx;
                    return (
                      <motion.button
                        key={m.san}
                        whileTap={{ scale: 0.94 }}
                        onClick={() => setActivePgnIdx(i)}
                        className="rounded-md border px-2 py-1 font-mono-num text-[10px] font-semibold cursor-pointer transition-colors"
                        style={
                          active
                            ? { background: 'var(--accent)', borderColor: 'var(--accent)', color: 'var(--accent-ink)' }
                            : m.kind === 'var'
                              ? { background: 'var(--compare-b-soft)', borderColor: 'var(--compare-b)', color: 'var(--compare-b)' }
                              : { background: 'var(--btn-bg)', borderColor: 'var(--panel-border)', color: 'var(--ink-soft)' }
                        }
                      >
                        {m.san}{m.nag ? ` ${m.nag}` : ''}
                      </motion.button>
                    );
                  })}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2.5 font-mono-num text-[9.5px]" style={{ borderColor: 'var(--panel-border)' }}>
                  <AnimatePresence mode="wait">
                    <motion.span
                      key={activePgnIdx}
                      initial={{ opacity: 0, x: -6 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 6 }}
                      transition={{ duration: 0.18 }}
                      style={{ color: 'var(--diff-best)' }}
                    >
                      CLK {activeMove.clk} · EVAL {activeMove.evalLabel} · {activeMove.meta}
                    </motion.span>
                  </AnimatePresence>
                  <Link href="/studio" className="rounded-md border px-2.5 py-0.5 text-[8.5px] font-bold transition-opacity hover:opacity-85" style={{ borderColor: 'var(--accent)', background: 'var(--accent-soft)', color: 'var(--accent)' }}>
                    LOAD + ARROWS
                  </Link>
                </div>
              </div>
            </SpotlightCard>

            {/* 02 Calculation Trainer (5 cols) */}
            <SpotlightCard
              delay={0.08}
              className="lg:col-span-5 p-6"
              spotColor={isDark ? 'rgba(56, 189, 248, 0.14)' : 'rgba(3, 105, 161, 0.10)'}
              beamColor={isDark ? '#38BDF8' : '#0369A1'}
              style={{ background: 'var(--panel-bg)' }}
            >
              <span className="font-mono-num text-[9.5px] font-bold uppercase tracking-[0.16em]" style={{ color: 'var(--compare-b)' }}>
                CALCULATION TRAINER · 02
              </span>
              <h3 className="mt-1.5 font-editorial italic text-[28px] leading-tight" style={{ color: 'var(--ink)' }}>
                Blindfold &amp; Kotov clock
              </h3>
              <p className="mt-2 text-[13.5px] leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                Freeze or blindfold the board, calculate under time pressure, and reveal exact divergence ply.
              </p>
              <div className="mt-5 flex flex-col gap-3 rounded-xl border p-3.5" style={{ borderColor: 'var(--panel-border)', background: 'var(--panel-elevated)' }}>
                <div className="flex items-center justify-between">
                  <motion.button
                    whileTap={{ scale: 0.94 }}
                    onClick={() => setCalcBlindfold((v) => !v)}
                    className="rounded-full border px-2.5 py-0.5 font-mono-num text-[8.5px] font-bold cursor-pointer"
                    style={{
                      borderColor: calcBlindfold ? 'var(--compare-b)' : 'var(--panel-border)',
                      background: calcBlindfold ? 'var(--compare-b-soft)' : 'var(--btn-bg)',
                      color: calcBlindfold ? 'var(--compare-b)' : 'var(--ink-soft)'
                    }}
                  >
                    {calcBlindfold ? 'BLINDFOLD MODE' : 'NORMAL BOARD'}
                  </motion.button>
                  <div className="flex items-center gap-1.5 font-mono-num">
                    <span className="text-[15px] font-bold" style={{ color: calcSec <= 30 ? 'var(--diff-yours)' : 'var(--accent)' }}>{fmtSec(calcSec)}</span>
                    <button onClick={() => setCalcRunning((r) => !r)} aria-label="Toggle timer" className="rounded-md border p-1 cursor-pointer" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)' }}>
                      {calcRunning ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                    </button>
                    <button onClick={() => { setCalcRunning(false); setCalcSec(168); }} aria-label="Reset timer" className="rounded-md border p-1 cursor-pointer" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)' }}>
                      <RotateCcw className="h-3 w-3" />
                    </button>
                  </div>
                </div>
                <div className="flex items-center justify-between rounded-lg border px-3 py-2 font-mono-num text-[10px]" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)' }}>
                  <AnimatePresence mode="wait">
                    <motion.span
                      key={calcBlindfold ? 'b' : 'n'}
                      initial={{ opacity: 0, y: 3 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -3 }}
                      transition={{ duration: 0.16 }}
                      className={calcBlindfold ? 'tracking-wider' : ''}
                    >
                      {calcBlindfold ? '1. g4+ Kh4 2. Be1+' : '1. g4+ Kh4 2. Be1+ Nxe1 3. Qf2+'}
                    </motion.span>
                  </AnimatePresence>
                  <strong style={{ color: 'var(--diff-best)' }}>+M5</strong>
                </div>
                <div className="flex items-center justify-between font-mono-num text-[9px]">
                  <span className="font-bold" style={{ color: 'var(--diff-best)' }}>Engine #1: g4+ · Exact PV match!</span>
                  <span style={{ color: 'var(--ink-muted)' }}>CP LOSS 0</span>
                </div>
              </div>
            </SpotlightCard>

            {/* 03 Repertoire & FSRS (5 cols) */}
            <SpotlightCard
              delay={0.05}
              className="lg:col-span-5 p-6"
              spotColor={isDark ? 'rgba(16, 185, 129, 0.14)' : 'rgba(4, 120, 87, 0.10)'}
              beamColor={isDark ? '#10B981' : '#047857'}
              style={{ background: 'var(--panel-bg)' }}
            >
              <span className="font-mono-num text-[9.5px] font-bold uppercase tracking-[0.16em]" style={{ color: 'var(--diff-best)' }}>
                REPERTOIRE &amp; FSRS · 03
              </span>
              <h3 className="mt-1.5 font-editorial italic text-[28px] leading-tight" style={{ color: 'var(--ink)' }}>
                Daily spaced repetition
              </h3>
              <p className="mt-2 text-[13.5px] leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                Local White/Black repertoires with cross-file ⇄ transposition detection and FSRS scheduling.
              </p>
              <div className="mt-5 flex flex-col gap-2.5 rounded-xl border p-3.5" style={{ borderColor: 'var(--panel-border)', background: 'var(--panel-elevated)' }}>
                <div className="flex items-center justify-between font-mono-num text-[9px]">
                  <span className="font-bold" style={{ color: 'var(--ink-soft)' }}>Najdorf vs 6.Bg5 · BLACK</span>
                  <span className="font-bold" style={{ color: 'var(--compare-b)' }}>⇄ 2 SHARED</span>
                </div>
                <div className="rounded-lg border px-3 py-1.5 text-center font-editorial italic text-[19px]" style={{ borderColor: 'var(--diff-best)', background: 'var(--diff-best-soft)', color: 'var(--diff-best)' }}>
                  6...e6! — Classic Mainline
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {FSRS_OPTIONS.map((opt) => (
                    <motion.button
                      key={opt.rating}
                      whileHover={{ y: -1 }}
                      whileTap={{ scale: 0.94 }}
                      onClick={() => setFsrsFeedback(opt.message)}
                      className="flex flex-col items-center rounded-md border px-1.5 py-1.5 font-mono-num cursor-pointer transition-colors"
                      style={{ borderColor: opt.color, color: opt.color, background: 'var(--btn-bg)' }}
                    >
                      <span className="text-[8px] font-bold">{opt.rating}</span>
                      <span className="text-[7.5px] opacity-80">{opt.interval}</span>
                    </motion.button>
                  ))}
                </div>
                <AnimatePresence mode="wait">
                  <motion.div
                    key={fsrsFeedback}
                    initial={{ opacity: 0, y: 2 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -2 }}
                    transition={{ duration: 0.16 }}
                    className="text-center font-mono-num text-[8.5px]"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    {fsrsFeedback}
                  </motion.div>
                </AnimatePresence>
              </div>
            </SpotlightCard>

            {/* 04 Batch PGN Autopsy (7 cols) */}
            <SpotlightCard
              delay={0.1}
              className="lg:col-span-7 p-6"
              spotColor={isDark ? 'rgba(239, 68, 68, 0.13)' : 'rgba(185, 28, 28, 0.09)'}
              beamColor={isDark ? '#EF4444' : '#B91C1C'}
              style={{ background: 'var(--panel-bg)' }}
            >
              <span className="font-mono-num text-[9.5px] font-bold uppercase tracking-[0.16em]" style={{ color: 'var(--diff-yours)' }}>
                BATCH PGN AUTOPSY · 04
              </span>
              <h3 className="mt-1.5 font-editorial italic text-[28px] leading-tight" style={{ color: 'var(--ink)' }}>
                Multi-game weakness radar
              </h3>
              <p className="mt-2 text-[13.5px] leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                Scan dozens of games offline to surface avg ACPL, opening/middlegame/endgame phase leaks, color-complex holes, and ≤60s clock blunders.
              </p>
              <div className="mt-5 flex flex-col gap-3 rounded-xl border p-3.5" style={{ borderColor: 'var(--panel-border)', background: 'var(--panel-elevated)' }}>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 font-mono-num">
                  {[
                    ['GAMES / PLIES', '3 / 60', 'var(--ink)'],
                    ['AVG ACPL', '25', 'var(--accent)'],
                    ['TIME TROUBLE ≤60S', '2', 'var(--diff-yours)'],
                    ['TOP FIX', 'Morphy 1858', 'var(--gm-gold)']
                  ].map(([k, v, c]) => (
                    <div key={k} className="rounded-lg border px-2.5 py-1.5" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)' }}>
                      <div className="text-[7.5px]" style={{ color: 'var(--ink-muted)' }}>{k}</div>
                      <div className="text-[11.5px] font-bold" style={{ color: c }}>{v}</div>
                    </div>
                  ))}
                </div>
                <svg viewBox="0 0 648 48" className="h-12 w-full" role="img" aria-label="Evaluation swing sparkline chart">
                  <line x1={0} y1={24} x2={648} y2={24} stroke={isDark ? '#3F3F46' : '#CBD5E1'} strokeWidth={1} strokeDasharray="4,4" />
                  <path d="M 0 24 L 45 20 L 90 16 L 135 22 L 180 12 L 225 14 L 270 38 L 315 30 L 360 19 L 405 15 L 450 26 L 495 41 L 540 28 L 585 11 L 648 8 L 648 48 L 0 48 Z" fill={isDark ? '#F5A623' : '#047857'} fillOpacity={0.12} />
                  <motion.polyline
                    fill="none"
                    stroke={isDark ? '#F5A623' : '#047857'}
                    strokeWidth={2}
                    points="0,24 45,20 90,16 135,22 180,12 225,14 270,38 315,30 360,19 405,15 450,26 495,41 540,28 585,11 648,8"
                    initial={{ pathLength: 0 }}
                    whileInView={{ pathLength: 1 }}
                    viewport={{ once: true }}
                    transition={{ duration: 1.1, ease: EASE_EDITORIAL }}
                  />
                  <circle cx={270} cy={38} r={4.5} fill={isDark ? '#EF4444' : '#B91C1C'} stroke={isDark ? '#09090B' : '#FFFFFF'} strokeWidth={1.5} />
                  <circle cx={495} cy={41} r={4.5} fill={isDark ? '#EF4444' : '#B91C1C'} stroke={isDark ? '#09090B' : '#FFFFFF'} strokeWidth={1.5} />
                  <circle cx={648} cy={8} r={4} fill={isDark ? '#10B981' : '#047857'} stroke={isDark ? '#09090B' : '#FFFFFF'} strokeWidth={1.5} />
                </svg>
              </div>
            </SpotlightCard>

            {/* 05 Pattern Explorer (6 cols) */}
            <SpotlightCard
              delay={0.06}
              className="lg:col-span-6 p-6"
              spotColor={isDark ? 'rgba(234, 179, 8, 0.12)' : 'rgba(4, 120, 87, 0.09)'}
              beamColor={isDark ? '#EAB308' : '#047857'}
              style={{ background: 'var(--panel-bg)' }}
            >
              <span className="font-mono-num text-[9.5px] font-bold uppercase tracking-[0.16em]" style={{ color: 'var(--gm-gold)' }}>
                PATTERN EXPLORER · 05
              </span>
              <h3 className="mt-1.5 font-editorial italic text-[28px] leading-tight" style={{ color: 'var(--ink)' }}>
                Pawn structures &amp; endgames
              </h3>
              <p className="mt-2 text-[13.5px] leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                Classify Carlsbad, Isolani, Hedgehog, Maróczy Bind, KID locked centers, and endgame skeletons across 18 classics &amp; your library.
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-4 rounded-xl border p-3.5" style={{ borderColor: 'var(--panel-border)', background: 'var(--panel-elevated)' }}>
                <svg viewBox="0 0 112 84" className="h-[84px] w-[112px] shrink-0" role="img" aria-label="Isolated queen pawn skeleton diagram">
                  <rect width={112} height={84} rx={6} fill={isDark ? '#18181B' : '#EEF2F0'} stroke={isDark ? '#27272A' : '#C4D1CB'} />
                  <rect x={42} y={21} width={14} height={21} fill={isDark ? '#F5A623' : '#047857'} fillOpacity={0.22} stroke={isDark ? '#F5A623' : '#047857'} strokeDasharray="3,2" />
                  <circle cx={49} cy={49} r={5} fill={isDark ? '#FAFAFA' : '#0F172A'} />
                  <circle cx={21} cy={60} r={4} fill={isDark ? '#FAFAFA' : '#0F172A'} opacity={0.62} />
                  <circle cx={77} cy={60} r={4} fill={isDark ? '#FAFAFA' : '#0F172A'} opacity={0.62} />
                  <circle cx={35} cy={24} r={4} fill="#64748B" />
                  <circle cx={49} cy={24} r={4} fill="#64748B" />
                  <circle cx={63} cy={24} r={4} fill="#64748B" />
                  <polygon points="49,26 53,31 49,36 45,31" fill={isDark ? '#38BDF8' : '#0369A1'} />
                </svg>
                <div className="flex flex-col gap-1 text-[12px]">
                  <div className="font-mono-num text-[9.5px] font-bold" style={{ color: 'var(--gm-gold)' }}>
                    Isolated Queen&apos;s Pawn (IQP) · 1Q1B2P vs 1Q1N2P
                  </div>
                  <div style={{ color: 'var(--ink-soft)' }}>• Use e5/c5 outposts, lift rooks, strike d4–d5</div>
                  <div style={{ color: 'var(--ink-soft)' }}>• Opponent: blockade d5, trade minors into endgame</div>
                  <div className="font-mono-num text-[8.5px]" style={{ color: 'var(--ink-muted)' }}>13 STRUCTURES · 18 GM STUDIES INDEXED</div>
                </div>
              </div>
            </SpotlightCard>

            {/* 06 Lesson Recorder (6 cols) */}
            <SpotlightCard
              delay={0.12}
              className="lg:col-span-6 p-6"
              spotColor={isDark ? 'rgba(250, 250, 250, 0.08)' : 'rgba(15, 23, 42, 0.07)'}
              beamColor={isDark ? '#FAFAFA' : '#334155'}
              style={{ background: 'var(--panel-bg)' }}
            >
              <span className="font-mono-num text-[9.5px] font-bold uppercase tracking-[0.16em]" style={{ color: 'var(--ink)' }}>
                LESSON RECORDER · 06
              </span>
              <h3 className="mt-1.5 font-editorial italic text-[28px] leading-tight" style={{ color: 'var(--ink)' }}>
                Local WebM &amp; white-label PDFs
              </h3>
              <p className="mt-2 text-[13.5px] leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                Record the live Canvas2D decision tree with optional mic narration, pin timestamped keyframes, and print custom-branded A4 sheets.
              </p>
              <div className="mt-5 flex flex-col gap-3 rounded-xl border p-3.5" style={{ borderColor: 'var(--panel-border)', background: 'var(--panel-elevated)' }}>
                <div className="flex items-center justify-between font-mono-num text-[9.5px]">
                  <span className="inline-flex items-center gap-1.5 font-bold" style={{ color: 'var(--diff-yours)' }}>
                    <span className="ct-rec-pulse inline-block h-2 w-2 rounded-full" style={{ background: 'var(--diff-yours)' }} />
                    REC &nbsp;01:14 &nbsp;·&nbsp; MIC ON &nbsp;·&nbsp; VP9/OPUS
                  </span>
                  <span style={{ color: 'var(--ink-muted)' }}>.WEBM + .JSON</span>
                </div>
                <svg viewBox="0 0 490 32" className="h-8 w-full" role="img" aria-label="Lesson audio waveform">
                  {WAVE_BARS.map((h, i) => (
                    <motion.rect
                      key={i}
                      x={i * 13.6}
                      width={6.2}
                      rx={3}
                      fill={i < 24 ? (isDark ? '#F5A623' : '#047857') : (isDark ? '#3F3F46' : '#CBD5E1')}
                      initial={{ height: 4, y: 14 }}
                      whileInView={{ height: h, y: (32 - h) / 2 }}
                      viewport={{ once: true }}
                      transition={{ delay: i * 0.014, duration: 0.42, ease: EASE_EDITORIAL }}
                    />
                  ))}
                </svg>
                <div className="flex flex-wrap gap-1.5 font-mono-num text-[8px] font-bold">
                  <span className="rounded-full border px-2 py-0.5" style={{ borderColor: 'var(--accent)', background: 'var(--accent-soft)', color: 'var(--accent)' }}>KF1 · 0:00 Ply 0</span>
                  <span className="rounded-full border px-2 py-0.5" style={{ borderColor: 'var(--compare-b)', background: 'var(--compare-b-soft)', color: 'var(--compare-b)' }}>KF2 · 0:28 Sacrifice</span>
                  <span className="rounded-full border px-2 py-0.5" style={{ borderColor: 'var(--diff-best)', background: 'var(--diff-best-soft)', color: 'var(--diff-best)' }}>KF3 · 0:54 Mate Net</span>
                </div>
              </div>
            </SpotlightCard>
          </div>
        </section>

        {/* Elo & Legends — Editorial Portrait Cards (dotted background) */}
        <section id="legends" className="landing-dots relative z-10 py-24">
          <div className="mx-auto max-w-[1280px] px-5 md:px-10">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.52, ease: EASE_EDITORIAL }}
              className="mb-14 flex flex-col items-center text-center"
            >
              <span className="font-mono-num text-[10px] font-bold uppercase tracking-[0.18em]" style={{ color: 'var(--accent)' }}>
                2-WAY &amp; 3-WAY MIND COMPARISON
              </span>
              <h2 className="mt-2 font-editorial italic text-[38px] leading-tight sm:text-[48px]" style={{ color: 'var(--ink)' }}>
                Think across Elo &amp; legends.
              </h2>
              <p className="mt-2.5 max-w-[630px] text-[15px]" style={{ color: 'var(--ink-soft)' }}>
                Compare candidate trees side by side — from 800 Elo instincts to 2600 GM precision, Tal sacrifices, Carlsen endgames, and Fischer exactness.
              </p>
            </motion.div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {LEGENDS.map((lg, idx) => {
                const accent = isDark ? lg.accentDark : lg.accentLight;
                return (
                  <motion.article
                    key={lg.key}
                    initial={{ opacity: 0, y: 24 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.14 }}
                    transition={{ duration: 0.54, delay: idx * 0.09, ease: EASE_EDITORIAL }}
                    whileHover={{ y: -5 }}
                    className="group overflow-hidden rounded-2xl border transition-shadow duration-300"
                    style={{
                      borderColor: 'var(--panel-border)',
                      background: isDark ? '#0F0F12' : '#FFFFFF',
                      boxShadow: 'var(--card-shadow)'
                    }}
                  >
                    <div className="relative h-[246px] w-full overflow-hidden bg-[#0E0E10]">
                      <Image
                        src={lg.image}
                        alt={`Editorial monochrome portrait representing ${lg.name}`}
                        fill
                        sizes="(max-width: 768px) 100vw, 400px"
                        className="object-cover object-right transition-transform duration-700 group-hover:scale-[1.04]"
                      />
                      <div
                        className="absolute inset-0"
                        style={{
                          background: isDark
                            ? 'linear-gradient(180deg, rgba(15,15,18,0.12) 0%, rgba(15,15,18,0.42) 60%, #0F0F12 100%)'
                            : 'linear-gradient(180deg, rgba(15,23,42,0.12) 0%, rgba(15,23,42,0.58) 72%, rgba(15,23,42,0.88) 100%)'
                        }}
                      />
                      <div
                        className="absolute inset-y-0 left-0 w-[64%]"
                        style={{
                          background: 'linear-gradient(90deg, rgba(9,9,11,0.88) 0%, rgba(9,9,11,0.28) 65%, rgba(9,9,11,0) 100%)'
                        }}
                      />
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 top-0 h-[2px]"
                        style={{ background: `linear-gradient(90deg, ${accent} 0%, transparent 72%)` }}
                      />
                      <div className="relative z-10 flex h-full flex-col justify-between p-5 text-white">
                        <div>
                          <span className="font-mono-num text-[10px] font-bold tracking-[0.14em]" style={{ color: lg.accentDark }}>
                            {lg.elo}
                          </span>
                          <h3 className="mt-1 font-mono-num text-[12px] font-bold tracking-[0.12em]">{lg.name}</h3>
                          <p className="mt-0.5 text-[11.5px] text-zinc-300">{lg.subtitle}</p>
                        </div>
                        <span className="inline-flex w-fit rounded-full border border-white/15 bg-black/45 px-2.5 py-0.5 font-mono-num text-[8px] font-bold tracking-[0.14em] text-zinc-100 backdrop-blur-sm">
                          {lg.tag}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-col gap-3.5 p-5">
                      <div className="flex items-baseline justify-between">
                        <span className="font-editorial italic text-[34px] font-semibold leading-none" style={{ color: 'var(--ink)' }}>
                          {lg.move}
                        </span>
                        <span className="font-mono-num text-[19px] font-bold" style={{ color: accent }}>
                          {lg.evalText}
                        </span>
                      </div>

                      <div className="h-px w-full" style={{ background: 'var(--panel-border)' }} />

                      <div className="flex flex-col gap-2.5 font-mono-num text-[8.5px]">
                        {([['SHARPNESS', lg.sharpness], ['PRECISION', lg.precision]] as const).map(([label, pct]) => (
                          <div key={label} className="grid grid-cols-[72px_1fr_32px] items-center gap-2.5">
                            <span style={{ color: 'var(--ink-muted)' }}>{label}</span>
                            <div className="h-[4px] w-full overflow-hidden rounded-full" style={{ background: isDark ? '#27272A' : '#E2E8F0' }}>
                              <motion.div
                                className="h-full rounded-full"
                                style={{ background: accent }}
                                initial={{ width: 0 }}
                                whileInView={{ width: `${pct}%` }}
                                viewport={{ once: true }}
                                transition={{ duration: 0.78, delay: 0.12 + idx * 0.08, ease: EASE_EDITORIAL }}
                              />
                            </div>
                            <span className="text-right font-bold" style={{ color: 'var(--ink)' }}>{pct}%</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </motion.article>
                );
              })}
            </div>
          </div>
        </section>

        {/* GM Execution Theater — Bespoke Oil Paintings incl. Burning Lucena Bridge */}
        <section id="theater" className="relative z-10 mx-auto max-w-[1280px] px-5 py-24 md:px-10">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.52, ease: EASE_EDITORIAL }}
            className="mb-14 flex flex-col items-center text-center"
          >
            <span className="font-mono-num text-[10px] font-bold uppercase tracking-[0.18em]" style={{ color: 'var(--gm-gold)' }}>
              18 VERIFIED GRANDMASTER CLASSICS
            </span>
            <h2 className="mt-2 font-editorial italic text-[38px] leading-tight sm:text-[48px]" style={{ color: 'var(--ink)' }}>
              Execution Theater.
            </h2>
            <p className="mt-2.5 max-w-[620px] text-[15px]" style={{ color: 'var(--ink-soft)' }}>
              Step interactively through timeless masterpieces with guided checkpoints, decision prompts, and phase progress timelines.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {CLASSICS.map((c, ci) => {
              const accent = isDark ? c.accentDark : c.accentLight;
              const activeIdx = selectedPhases[ci];
              return (
                <motion.article
                  key={c.title}
                  initial={{ opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.14 }}
                  transition={{ duration: 0.55, delay: ci * 0.09, ease: EASE_EDITORIAL }}
                  whileHover={{ y: -5 }}
                  className="group flex flex-col overflow-hidden rounded-2xl border backdrop-blur-md transition-shadow duration-300"
                  style={{
                    borderColor: 'var(--panel-border)',
                    background: isDark ? 'rgba(14,14,17,0.92)' : '#FFFFFF',
                    boxShadow: 'var(--card-shadow)'
                  }}
                >
                  {/* Full-bleed Chiaroscuro Artwork Header */}
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#09090B]">
                    <Image
                      src={c.image}
                      alt={c.imageAlt}
                      fill
                      sizes="(max-width: 768px) 100vw, 420px"
                      className="object-cover transition-transform duration-700 group-hover:scale-[1.06]"
                    />
                    <div
                      className="absolute inset-0"
                      style={{
                        background: isDark
                          ? 'linear-gradient(180deg, rgba(9,9,11,0.10) 0%, rgba(9,9,11,0.28) 54%, rgba(14,14,17,0.98) 100%)'
                          : 'linear-gradient(180deg, rgba(15,23,42,0.08) 0%, rgba(15,23,42,0.25) 56%, rgba(15,23,42,0.82) 100%)'
                      }}
                    />
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 top-0 h-[2px]"
                      style={{ background: `linear-gradient(90deg, transparent 0%, ${accent} 50%, transparent 100%)` }}
                    />
                    <div className="absolute inset-x-0 bottom-0 flex items-end justify-between p-4 text-white">
                      <div>
                        <span className="font-mono-num text-[9px] font-bold uppercase tracking-[0.16em]" style={{ color: c.accentDark }}>
                          {c.kicker}
                        </span>
                        <h3 className="mt-0.5 font-editorial italic text-[25px] leading-tight">{c.title}</h3>
                      </div>
                    </div>
                  </div>

                  {/* Interactive Phase Deck */}
                  <div className="flex flex-1 flex-col p-5 pt-4">
                    <p className="text-[12.5px]" style={{ color: 'var(--ink-soft)' }}>{c.players}</p>

                    <div className="mt-4 grid grid-cols-4 gap-1.5">
                      {c.phases.map((ph, pi) => {
                        const active = activeIdx === pi;
                        return (
                          <motion.button
                            key={ph}
                            whileTap={{ scale: 0.94 }}
                            onClick={() => setSelectedPhases((prev) => prev.map((v, idx) => (idx === ci ? pi : v)))}
                            className="relative rounded-full border px-1 py-1 font-mono-num text-[7.5px] font-bold uppercase cursor-pointer transition-colors"
                            style={
                              active
                                ? { borderColor: accent, background: isDark ? 'rgba(245,166,35,0.14)' : 'rgba(4,120,87,0.10)', color: accent }
                                : { borderColor: 'var(--panel-border)', background: 'var(--btn-bg)', color: 'var(--ink-muted)' }
                            }
                          >
                            {ph}
                          </motion.button>
                        );
                      })}
                    </div>

                    <div className="mt-3 min-h-[42px] text-[12px] leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                      <AnimatePresence mode="wait">
                        <motion.span
                          key={activeIdx}
                          initial={{ opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          transition={{ duration: 0.18 }}
                          className="block"
                        >
                          {c.phaseNotes[activeIdx]}
                        </motion.span>
                      </AnimatePresence>
                    </div>

                    <div
                      className="mt-auto pt-3 flex items-center justify-between border-t font-mono-num text-[9.5px]"
                      style={{ borderColor: 'var(--panel-border)' }}
                    >
                      <span className="font-semibold" style={{ color: accent }}>{c.motif}</span>
                      <Link
                        href="/studio"
                        className="ml-2 inline-flex shrink-0 items-center gap-0.5 text-[9px] font-bold uppercase tracking-wider transition-opacity hover:opacity-75"
                        style={{ color: 'var(--ink)' }}
                      >
                        Play <ArrowRight className="h-2.5 w-2.5" />
                      </Link>
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </div>
        </section>

        {/* Pricing Section — Architectural Cards + Compact Matrix + FAQ (No Section Lines) */}
        <section id="pricing" className="relative z-10 py-24">
          <div className="mx-auto max-w-[1280px] px-5 md:px-10">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.52, ease: EASE_EDITORIAL }}
              className="mb-10 flex flex-col items-center text-center"
            >
              <span className="font-mono-num text-[10px] font-bold uppercase tracking-[0.18em]" style={{ color: 'var(--accent)' }}>
                PRICING &amp; ROADMAP
              </span>
              <h2 className="mt-2 font-editorial italic text-[40px] leading-tight sm:text-[50px]" style={{ color: 'var(--ink)' }}>
                Simple, honest pricing.
              </h2>
              <p className="mt-2.5 max-w-[600px] text-[15px]" style={{ color: 'var(--ink-soft)' }}>
                The complete local studio is free forever. Optional cloud &amp; coaching plans only fund sync, compute, and curated GM content.
              </p>

              {/* Billing Toggle */}
              <div
                className="mt-7 inline-flex items-center rounded-full border p-1 backdrop-blur-md"
                style={{ borderColor: 'var(--panel-border)', background: 'var(--panel-bg)' }}
              >
                {(['monthly', 'annual'] as const).map((mode) => {
                  const active = billing === mode;
                  return (
                    <button
                      key={mode}
                      onClick={() => setBilling(mode)}
                      className="relative rounded-full px-4 py-1.5 text-[12.5px] font-semibold cursor-pointer"
                      style={{ color: active ? 'var(--bg-page)' : 'var(--ink-soft)' }}
                    >
                      {active && (
                        <motion.span
                          layoutId="landing-billing-pill"
                          transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                          className="absolute inset-0 rounded-full"
                          style={{ background: 'var(--ink)' }}
                        />
                      )}
                      <span className="relative z-10 inline-flex items-center gap-1.5">
                        {mode === 'monthly' ? 'Monthly' : 'Annual'}
                        {mode === 'annual' && (
                          <span
                            className="rounded-full px-1.5 py-0.5 font-mono-num text-[8.5px] font-bold"
                            style={
                              active
                                ? { background: 'rgba(16,185,129,0.24)', color: isDark ? '#065F46' : '#6EE7B7' }
                                : { background: 'var(--diff-best-soft)', color: 'var(--diff-best)' }
                            }
                          >
                            −20%
                          </span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </motion.div>

            {/* 3 Tier Cards */}
            <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
              {[
                {
                  name: 'Studio Core',
                  forWho: 'For solo tournament players studying locally.',
                  price: '$0',
                  cadence: 'forever',
                  badge: 'AVAILABLE NOW',
                  featured: true,
                  cta: 'Launch Free Studio',
                  href: '/studio',
                  lead: 'Everything included today:',
                  beam: isDark ? '#F5A623' : '#047857',
                  features: [
                    'Canvas2D decision tree with 4-way rotation',
                    'Lossless PGN tree (RAV, NAGs, clocks, arrows)',
                    'Blindfold & Frozen Calculation Trainer',
                    'Local FSRS Repertoires & transpositions',
                    'Batch multi-game PGN Autopsy (IndexedDB)',
                    '18 GM classics, SVG, 4K PNG & A4 PDF exports'
                  ]
                },
                {
                  name: 'Pro',
                  forWho: 'For dedicated competitors preparing online.',
                  price: proPrice,
                  cadence: billing === 'annual' ? '/ mo billed annually' : '/ month',
                  badge: 'ROADMAP',
                  featured: false,
                  cta: 'Join Pro Waitlist',
                  href: '#pricing',
                  lead: 'Everything in Studio Core, plus:',
                  beam: isDark ? '#38BDF8' : '#0F766E',
                  features: [
                    'Encrypted cross-device repertoire sync',
                    'Auto-import Chess.com & Lichess games',
                    'Cloud Stockfish deep batch analysis (d22+)',
                    'Curated Grandmaster opening & endgame packs',
                    'Unbranded exports & unlimited cloud backups'
                  ]
                },
                {
                  name: 'Coach',
                  forWho: 'For titled coaches, trainers & academies.',
                  price: coachPrice,
                  cadence: billing === 'annual' ? '/ mo billed annually' : '/ month',
                  badge: 'ROADMAP',
                  featured: false,
                  cta: 'Request Coach Access',
                  href: '#pricing',
                  lead: 'Everything in Pro, plus:',
                  beam: isDark ? '#10B981' : '#047857',
                  features: [
                    'Hosted narrated interactive lesson links',
                    'White-label academy A4 study sheets',
                    'Interactive quiz checkpoints for students',
                    'Multi-student mistake & ACPL dashboards',
                    'Priority onboarding & up to 50 student seats'
                  ]
                }
              ].map((tier, idx) => (
                <SpotlightCard
                  key={tier.name}
                  delay={idx * 0.08}
                  featured={tier.featured}
                  beamColor={tier.beam}
                  spotColor={tier.featured ? (isDark ? 'rgba(245,166,35,0.12)' : 'rgba(4,120,87,0.08)') : 'rgba(100,116,139,0.08)'}
                  className="p-8"
                  style={{
                    background: tier.featured
                      ? (isDark ? 'rgba(19, 19, 22, 0.96)' : '#FFFFFF')
                      : 'var(--panel-bg)'
                  }}
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-[19px] font-semibold" style={{ color: 'var(--ink)' }}>{tier.name}</h3>
                    <span
                      className="rounded-full px-2.5 py-0.5 font-mono-num text-[8.5px] font-bold tracking-[0.1em]"
                      style={
                        tier.featured
                          ? { background: 'var(--accent-soft)', color: 'var(--accent)' }
                          : { background: 'var(--btn-bg)', color: 'var(--ink-muted)' }
                      }
                    >
                      {tier.badge}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[13.5px]" style={{ color: 'var(--ink-soft)' }}>{tier.forWho}</p>

                  <div className="mt-6 flex items-baseline gap-2">
                    <AnimatePresence mode="wait">
                      <motion.span
                        key={tier.price}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ duration: 0.2 }}
                        className="font-mono-num text-[46px] font-bold leading-none tracking-tight"
                        style={{ color: 'var(--ink)' }}
                      >
                        {tier.price}
                      </motion.span>
                    </AnimatePresence>
                    <span className="text-[13px]" style={{ color: 'var(--ink-muted)' }}>{tier.cadence}</span>
                  </div>

                  <motion.div whileTap={{ scale: 0.98 }} className="mt-6">
                    <Link
                      href={tier.href}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border px-4 py-2.5 text-[13.5px] font-semibold transition-opacity hover:opacity-90"
                      style={
                        tier.featured
                          ? { background: 'var(--accent)', color: 'var(--accent-ink)', borderColor: 'var(--accent)' }
                          : { background: 'var(--btn-bg)', color: 'var(--ink)', borderColor: 'var(--panel-border-strong)' }
                      }
                    >
                      {tier.cta} {tier.featured && <ArrowRight className="h-3.5 w-3.5" />}
                    </Link>
                  </motion.div>

                  <div className="my-6 h-px w-full" style={{ background: 'var(--panel-border)' }} />

                  <div className="mb-3 text-[12px] font-medium" style={{ color: 'var(--ink-muted)' }}>{tier.lead}</div>
                  <ul className="flex flex-col gap-3 text-[13px]" style={{ color: 'var(--ink-soft)' }}>
                    {tier.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color: tier.featured ? 'var(--accent)' : tier.beam }} />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </SpotlightCard>
              ))}
            </div>

            {/* Compact Feature Comparison Strip */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.12 }}
              transition={{ duration: 0.5, ease: EASE_EDITORIAL }}
              className="mt-12 overflow-x-auto rounded-2xl border backdrop-blur-md"
              style={{ borderColor: 'var(--panel-border)', background: 'var(--panel-bg)', boxShadow: 'var(--card-shadow)' }}
            >
              <table className="w-full min-w-[640px] text-left text-[12.5px]">
                <thead>
                  <tr className="border-b font-mono-num text-[10px] uppercase tracking-[0.14em]" style={{ borderColor: 'var(--panel-border)', color: 'var(--ink-muted)' }}>
                    <th className="px-5 py-3.5 font-semibold">Capability</th>
                    <th className="px-4 py-3.5 text-center font-bold" style={{ color: 'var(--accent)' }}>Core ($0)</th>
                    <th className="px-4 py-3.5 text-center font-semibold">Pro</th>
                    <th className="px-4 py-3.5 text-center font-semibold">Coach</th>
                  </tr>
                </thead>
                <tbody>
                  {COMPARE_ROWS.map((row) => (
                    <tr key={row.feature} className="border-b last:border-b-0" style={{ borderColor: 'var(--panel-border)' }}>
                      <td className="px-5 py-3 font-medium" style={{ color: 'var(--ink)' }}>{row.feature}</td>
                      {([row.free, row.pro, row.coach] as const).map((val, ci) => (
                        <td key={ci} className="px-4 py-3 text-center">
                          {val === true ? (
                            <Check className="mx-auto h-3.5 w-3.5" style={{ color: ci === 0 ? 'var(--accent)' : 'var(--diff-best)' }} />
                          ) : val === false ? (
                            <Minus className="mx-auto h-3.5 w-3.5 opacity-30" />
                          ) : (
                            <span className="font-mono-num text-[10.5px] font-semibold" style={{ color: 'var(--ink-soft)' }}>{val}</span>
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </motion.div>

            {/* Compact FAQ Accordion */}
            <div className="mx-auto mt-14 max-w-[780px]">
              <h3 className="mb-5 text-center font-editorial italic text-[28px]" style={{ color: 'var(--ink)' }}>
                Common questions
              </h3>
              <div className="flex flex-col gap-2.5">
                {FAQS.map((item, idx) => {
                  const open = openFaq === idx;
                  return (
                    <div
                      key={item.q}
                      className="overflow-hidden rounded-xl border backdrop-blur-md"
                      style={{ borderColor: open ? 'var(--accent)' : 'var(--panel-border)', background: 'var(--panel-bg)' }}
                    >
                      <button
                        onClick={() => setOpenFaq(open ? null : idx)}
                        className="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left text-[14px] font-medium cursor-pointer"
                        style={{ color: 'var(--ink)' }}
                      >
                        <span>{item.q}</span>
                        <motion.span animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.2 }}>
                          <ChevronDown className="h-4 w-4 shrink-0 opacity-65" />
                        </motion.span>
                      </button>
                      <AnimatePresence initial={false}>
                        {open && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.24, ease: EASE_EDITORIAL }}
                            className="overflow-hidden"
                          >
                            <p className="px-5 pb-4 text-[13.5px] leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                              {item.a}
                            </p>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })}
              </div>
            </div>

            <p className="mt-8 text-center font-mono-num text-[10.5px]" style={{ color: 'var(--ink-muted)' }}>
              No credit card required · Local IndexedDB data stays 100% yours · Cancel any future plan anytime
            </p>
          </div>
        </section>

        {/* Elevated Editorial Closing CTA Card + 4-Column Structured Footer */}
        <section className="relative z-10 mx-auto max-w-[1280px] px-5 pt-10 pb-14 md:px-10">
          <SpotlightCard
            featured
            beamColor={isDark ? '#F5A623' : '#047857'}
            spotColor={isDark ? 'rgba(245, 166, 35, 0.16)' : 'rgba(4, 120, 87, 0.10)'}
            className="landing-dots relative overflow-hidden px-6 py-16 text-center md:px-14 md:py-20"
            style={{
              backgroundColor: isDark ? '#0E0E11' : '#FFFFFF',
              backgroundImage: isDark
                ? 'radial-gradient(ellipse 70% 80% at 50% 0%, rgba(245,166,35,0.12), transparent 68%), radial-gradient(rgba(255,255,255,0.07) 1.05px, transparent 1.05px)'
                : 'radial-gradient(ellipse 70% 80% at 50% 0%, rgba(4,120,87,0.09), transparent 68%), radial-gradient(rgba(4,120,87,0.13) 1.05px, transparent 1.05px)',
              backgroundSize: '100% 100%, 24px 24px'
            }}
          >
            <span
              className="mx-auto mb-5 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono-num text-[9px] font-bold uppercase tracking-[0.18em]"
              style={{ borderColor: 'var(--accent)', background: 'var(--accent-soft)', color: 'var(--accent)' }}
            >
              <Lock className="h-2.5 w-2.5" /> PRIVATE BY DESIGN · ZERO SIGN-UP
            </span>

            <h2 className="mx-auto max-w-[780px] font-editorial italic text-[38px] leading-[1.1] sm:text-[52px]" style={{ color: 'var(--ink)' }}>
              Every winning line starts with a disciplined variation.
            </h2>
            <p className="mx-auto mt-4 max-w-[560px] text-[15px]" style={{ color: 'var(--ink-soft)' }}>
              Open the studio directly in your browser. Import a PGN, step through a Grandmaster classic, or build your own living decision tree in seconds.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }}>
                <Link
                  href="/studio"
                  className="inline-flex items-center gap-2 rounded-xl px-7 py-3.5 text-[14.5px] font-semibold transition-opacity hover:opacity-92"
                  style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                >
                  Open Variation Studio <ArrowRight className="h-4 w-4" />
                </Link>
              </motion.div>
              <motion.a
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.97 }}
                href="#pricing"
                className="inline-flex items-center gap-2 rounded-xl border px-6 py-3.5 text-[14px] font-medium"
                style={{ borderColor: 'var(--panel-border-strong)', background: 'var(--panel-bg)', color: 'var(--ink)' }}
              >
                View Pricing Roadmap
              </motion.a>
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 font-mono-num text-[9.5px] font-semibold" style={{ color: 'var(--ink-muted)' }}>
              <span>✓ FREE FOREVER CORE</span>
              <span>✓ OFFLINE INDEXEDDB</span>
              <span>✓ 4K PNG &amp; A4 PRINT</span>
            </div>
          </SpotlightCard>

          {/* 4-Column Footer (Zero GitHub links) */}
          <footer className="mt-20 pt-10" style={{ color: 'var(--ink-soft)' }}>
            <div className="grid grid-cols-1 gap-10 pb-12 sm:grid-cols-2 lg:grid-cols-4">
              {/* Brand & Status */}
              <div className="flex flex-col gap-3">
                <div>
                  <div className="font-mono-num text-[8px] font-bold uppercase tracking-[0.22em]" style={{ color: 'var(--accent)' }}>
                    PLYGRAPH · SOLO MASTERY STUDIO
                  </div>
                  <div className="font-editorial italic text-[28px] leading-tight" style={{ color: 'var(--ink)' }}>
                    Variation
                  </div>
                </div>
                <p className="text-[13px] leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                  Precision chess decision trees, blindfold calculation training, and FSRS repertoire mastery — built to run locally on your machine.
                </p>
                <span
                  className="inline-flex w-fit items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono-num text-[9px] font-bold"
                  style={{ borderColor: 'var(--diff-best)', background: 'var(--diff-best-soft)', color: 'var(--diff-best)' }}
                >
                  <span className="h-1.5 w-1.5 rounded-full" style={{ background: 'var(--diff-best)' }} />
                  100% LOCAL · ZERO TELEMETRY
                </span>
              </div>

              {/* Studio */}
              <div className="flex flex-col gap-2.5 text-[13px]">
                <div className="font-mono-num text-[9.5px] font-bold uppercase tracking-[0.16em]" style={{ color: 'var(--ink)' }}>
                  Studio
                </div>
                <Link href="/studio" className="w-fit transition-opacity hover:opacity-100 opacity-75">Launch Studio</Link>
                <Link href="/legends" className="w-fit transition-opacity hover:opacity-100 opacity-75">Legends &amp; Strategies</Link>
                <Link href="/classics" className="w-fit transition-opacity hover:opacity-100 opacity-75">18 GM Classics</Link>
                <Link href="/structures" className="w-fit transition-opacity hover:opacity-100 opacity-75">Pawn Structures</Link>
                <a href="#pricing" className="w-fit transition-opacity hover:opacity-100 opacity-75">Pricing &amp; Roadmap</a>
              </div>

              {/* Analysis Lab */}
              <div className="flex flex-col gap-2.5 text-[13px]">
                <div className="font-mono-num text-[9.5px] font-bold uppercase tracking-[0.16em]" style={{ color: 'var(--ink)' }}>
                  Analysis Lab
                </div>
                <a href="#lab" className="w-fit transition-opacity hover:opacity-100 opacity-75">PGN Tree Studio</a>
                <a href="#lab" className="w-fit transition-opacity hover:opacity-100 opacity-75">Calculation Trainer</a>
                <a href="#lab" className="w-fit transition-opacity hover:opacity-100 opacity-75">FSRS Repertoires</a>
                <a href="#lab" className="w-fit transition-opacity hover:opacity-100 opacity-75">Batch PGN Autopsy</a>
                <a href="#lab" className="w-fit transition-opacity hover:opacity-100 opacity-75">Pattern Explorer</a>
              </div>

              {/* Preferences & Trust */}
              <div className="flex flex-col gap-2.5 text-[13px]">
                <div className="font-mono-num text-[9.5px] font-bold uppercase tracking-[0.16em]" style={{ color: 'var(--ink)' }}>
                  Resources
                </div>
                <Link href="/guides" className="w-fit transition-opacity hover:opacity-100 opacity-75">Study Guides</Link>
                <Link href="/tools/fen-viewer" className="w-fit transition-opacity hover:opacity-100 opacity-75">FEN Viewer</Link>
                <Link href="/tools/pgn-checker" className="w-fit transition-opacity hover:opacity-100 opacity-75">PGN Checker</Link>
                <Link href="/tools/opponent-scout" className="w-fit transition-opacity hover:opacity-100 opacity-75">Opponent Scout</Link>
                <Link href="/shortcuts" className="w-fit transition-opacity hover:opacity-100 opacity-75">Shortcuts &amp; Docs</Link>
                <Link href="/changelog" className="w-fit transition-opacity hover:opacity-100 opacity-75">Changelog</Link>
                <Link href="/privacy" className="w-fit transition-opacity hover:opacity-100 opacity-75">Privacy Guarantee</Link>
                <motion.button
                  whileTap={{ scale: 0.95 }}
                  onClick={() => setIsDark((v) => !v)}
                  className="mt-1 inline-flex w-fit items-center gap-2 rounded-lg border px-3 py-1.5 text-[12px] font-medium cursor-pointer"
                  style={{ borderColor: 'var(--panel-border)', background: 'var(--panel-bg)', color: 'var(--ink)' }}
                >
                  {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                  Switch to {isDark ? 'Day (White)' : 'Dark'} Mode
                </motion.button>
              </div>
            </div>

            <div
              className="flex flex-col items-center justify-between gap-2 border-t py-6 font-mono-num text-[10px] sm:flex-row"
              style={{ borderColor: 'var(--panel-border)', color: 'var(--ink-muted)' }}
            >
              <span>© 2026 Variation · Plygraph. All rights reserved.</span>
              <span>Local-first chess mastery studio · Zero ads · Zero tracking</span>
            </div>
          </footer>
        </section>
      </div>
    </MotionConfig>
  );
}
