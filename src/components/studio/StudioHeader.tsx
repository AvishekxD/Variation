'use client';

import React, { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity, BookOpen, Brain, CloudDownload, Columns2, Compass, Copy, Cpu, Database, Download, Edit3, Eye,
  FileText, Film, FlaskConical, FolderKanban, GitBranch, GitMerge, GraduationCap, Image as ImageIcon, Layers, LayoutGrid,
  ListChecks, PenTool, Printer, Search, Share2, ShieldAlert, ShieldCheck, SlidersHorizontal,
  Sparkles, Square, SunMoon, Target, Upload, Video
} from 'lucide-react';
import type { LayoutMode } from '@/types/chess';

export interface StudioHeaderProps {
  layoutMode: LayoutMode;
  onLayoutMode: (m: LayoutMode) => void;
  activeGm: boolean;
  kotovMode: boolean;
  compareMode: boolean;
  compare3Mode: boolean;
  diffMode: boolean;
  xrayOn: boolean;
  heatmapOn: boolean;
  mobilityOn: boolean;
  colorComplexOn: boolean;
  threatOn: boolean;
  endgameOn: boolean;
  drawBarOpen: boolean;
  showExport: boolean;
  showSettings: boolean;
  showLab: boolean;
  dueCardsCount: number;
  depth: number;
  breadth: number;
  animSpeed: number;
  pulsesOn: boolean;
  useVintageScore: boolean;
  sfxOn: boolean;
  useImageTree: boolean;
  canUseImageTree: boolean;
  onOpenCmd: () => void;
  onOpenTheater: () => void;
  onOpenAutopsy: () => void;
  onToggleKotov: () => void;
  onToggleCompare2: () => void;
  onToggleCompare3: () => void;
  onToggleDiff: () => void;
  onToggleXray: () => void;
  onToggleHeatmap: () => void;
  onToggleMobility: () => void;
  onToggleColorComplex: () => void;
  onToggleThreat: () => void;
  onToggleEndgame: () => void;
  onToggleDrawBar: () => void;
  onOpenEditor: () => void;
  onShare: () => void;
  onToggleExport: (v: boolean) => void;
  onToggleSettings: (v: boolean) => void;
  onToggleLab: (v: boolean) => void;
  onOpenPgnStudio: () => void;
  onOpenCalcTrainer: () => void;
  onOpenRepertoire: () => void;
  onOpenBatchAutopsy: () => void;
  onOpenPatternExplorer: () => void;
  onOpenLessonRecorder: () => void;
  onOpenOpeningExplorer: () => void;
  onOpenStockfish: () => void;
  onOpenRepAudit: () => void;
  onOpenPracticality: () => void;
  onOpenDossier: () => void;
  onOpenGameFetcher: () => void;
  onOpenProHub: () => void;
  onOpenCoachHub: () => void;
  onSetDepth: (d: number) => void;
  onSetBreadth: (b: number) => void;
  onSetAnimSpeed: (s: number) => void;
  onTogglePulses: () => void;
  onToggleVintageScore: () => void;
  onToggleSfx: () => void;
  onToggleImageTree: () => void;
  onExportSvg: () => void;
  onExportPng4k: () => void;
  onExportWebm: () => void;
  onOpenPrint: () => void;
  onSaveBundle: () => void;
  onLoadBundle: () => void;
  onCopyFen: () => void;
  onToggleTheme: () => void;
}

export function StudioHeader(p: StudioHeaderProps) {
  const exportRef = useRef<HTMLDivElement | null>(null);
  const settingsRef = useRef<HTMLDivElement | null>(null);
  const labRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (p.showExport && exportRef.current && !exportRef.current.contains(t)) p.onToggleExport(false);
      if (p.showSettings && settingsRef.current && !settingsRef.current.contains(t)) p.onToggleSettings(false);
      if (p.showLab && labRef.current && !labRef.current.contains(t)) p.onToggleLab(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [p]);

  const layouts: [LayoutMode, typeof Columns2, string][] = [
    ['split', Columns2, '1'],
    ['board', Square, '2'],
    ['tree', GitBranch, '3']
  ];

  return (
    <header className="surface-card flex shrink-0 flex-wrap items-center justify-between gap-1.5 rounded-2xl px-2.5 py-1.5">
      <div className="flex items-center gap-2">
        <div>
          <div className="font-mono-num text-[7.5px] font-bold uppercase tracking-[0.2em]" style={{ color: 'var(--accent)' }}>
            PLYGRAPH · SOLO MASTERY STUDIO
          </div>
          <h1 className="font-editorial italic text-[19px] leading-none">Variation</h1>
        </div>
        <div className="relative flex rounded-lg border p-0.5" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)' }}>
          {layouts.map(([m, Icon, keyHint]) => {
            const active = p.layoutMode === m;
            return (
              <button
                key={m}
                onClick={() => p.onLayoutMode(m)}
                title={`Layout: ${m.toUpperCase()} (${keyHint})`}
                aria-label={`Layout: ${m.toUpperCase()}`}
                aria-pressed={active}
                className="relative rounded px-1.5 py-1 cursor-pointer"
                style={{ color: active ? 'var(--bg-canvas)' : 'var(--ink-soft)' }}
              >
                {active && (
                  <motion.span
                    layoutId="ct-layout-pill"
                    transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                    className="absolute inset-0 rounded"
                    style={{ background: 'var(--ink)' }}
                  />
                )}
                <Icon className="relative z-10 w-3 h-3" />
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1">
        <button onClick={p.onOpenCmd} className="ui-btn font-mono-num"><Search className="w-3 h-3" />⌘K</button>
        <button onClick={p.onOpenTheater} className={`ui-btn font-mono-num ${p.activeGm ? 'active-gold' : ''}`}><BookOpen className="w-3 h-3" />THEATER</button>
        <button onClick={p.onOpenAutopsy} className="ui-btn font-mono-num"><Activity className="w-3 h-3" />AUTOPSY</button>
        <div className="relative" ref={labRef}>
          <button
            onClick={() => { p.onToggleExport(false); p.onToggleSettings(false); p.onToggleLab(!p.showLab); }}
            className={`ui-btn font-mono-num ${p.showLab || p.dueCardsCount > 0 ? 'active-gold' : ''}`}
            title="Local Training, PGN & Recording Lab"
            aria-expanded={p.showLab}
          >
            <FlaskConical className="w-3 h-3" />LAB{p.dueCardsCount > 0 ? ` (${p.dueCardsCount})` : ''}
          </button>
          <AnimatePresence>
            {p.showLab && (
              <motion.div
                initial={{ opacity: 0, y: -4, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -4, scale: 0.98 }}
                transition={{ duration: 0.14 }}
                className="surface-card absolute right-0 top-full z-50 mt-1.5 flex w-56 flex-col gap-1 rounded-xl p-1.5 shadow-2xl font-mono-num text-[10px]"
              >
                <button className="ui-btn justify-start border-none" onClick={() => { p.onToggleLab(false); p.onOpenPgnStudio(); }}><FileText className="w-3.5 h-3.5" />PGN Tree Studio</button>
                <button className="ui-btn justify-start border-none" onClick={() => { p.onToggleLab(false); p.onOpenCalcTrainer(); }}><Brain className="w-3.5 h-3.5" />Calc Trainer</button>
                <button className="ui-btn justify-between border-none" onClick={() => { p.onToggleLab(false); p.onOpenRepertoire(); }}>
                  <span className="inline-flex items-center gap-1.5"><FolderKanban className="w-3.5 h-3.5" />Repertoire & FSRS</span>
                  {p.dueCardsCount > 0 && <span className="rounded-full bg-amber-500 px-1.5 text-[8.5px] font-bold text-zinc-950">{p.dueCardsCount}</span>}
                </button>
                <button className="ui-btn justify-start border-none" onClick={() => { p.onToggleLab(false); p.onOpenBatchAutopsy(); }}><Activity className="w-3.5 h-3.5" />Batch PGN Autopsy</button>
                <button className="ui-btn justify-start border-none" onClick={() => { p.onToggleLab(false); p.onOpenOpeningExplorer(); }}><Database className="w-3.5 h-3.5" />Personal Explorer</button>
                <button className="ui-btn justify-start border-none" onClick={() => { p.onToggleLab(false); p.onOpenPatternExplorer(); }}><Layers className="w-3.5 h-3.5" />Pattern Explorer</button>
                <button className="ui-btn justify-start border-none" onClick={() => { p.onToggleLab(false); p.onOpenStockfish(); }}><Cpu className="w-3.5 h-3.5" />Stockfish WASM</button>
                <div className="my-0.5 h-px w-full" style={{ background: 'var(--panel-border)' }} />
                <button className="ui-btn justify-start border-none" onClick={() => { p.onToggleLab(false); p.onOpenRepAudit(); }}><ShieldCheck className="w-3.5 h-3.5" />Repertoire Audit</button>
                <button className="ui-btn justify-start border-none" onClick={() => { p.onToggleLab(false); p.onOpenPracticality(); }}><Compass className="w-3.5 h-3.5" />Practicality Score</button>
                <button className="ui-btn justify-start border-none" onClick={() => { p.onToggleLab(false); p.onOpenDossier(); }}><Target className="w-3.5 h-3.5" />Opponent Dossier</button>
                <button className="ui-btn justify-start border-none" onClick={() => { p.onToggleLab(false); p.onOpenGameFetcher(); }}><CloudDownload className="w-3.5 h-3.5" />Import Online Games</button>
                <div className="my-0.5 h-px w-full" style={{ background: 'var(--panel-border)' }} />
                <button className="ui-btn justify-start border-none" onClick={() => { p.onToggleLab(false); p.onOpenProHub(); }}><Sparkles className="w-3.5 h-3.5" />Pro Hub &amp; Packs</button>
                <button className="ui-btn justify-start border-none" onClick={() => { p.onToggleLab(false); p.onOpenCoachHub(); }}><GraduationCap className="w-3.5 h-3.5" />Coach Hub</button>
                <button className="ui-btn justify-start border-none" onClick={() => { p.onToggleLab(false); p.onOpenLessonRecorder(); }}><Video className="w-3.5 h-3.5" />Lesson Recorder</button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <button onClick={p.onToggleKotov} className={`ui-btn font-mono-num ${p.kotovMode ? 'active-blue' : ''}`} title="Kotov Scratchpad (K)" aria-pressed={p.kotovMode}><ListChecks className="w-3 h-3" />KOTOV</button>
        <button onClick={p.onToggleCompare2} className={`ui-btn font-mono-num ${p.compareMode ? 'active-blue' : ''}`} aria-pressed={p.compareMode}><GitBranch className="w-3 h-3" />2-WAY</button>
        <button onClick={p.onToggleCompare3} className={`ui-btn font-mono-num ${p.compare3Mode ? 'active' : ''}`} aria-pressed={p.compare3Mode}><Layers className="w-3 h-3" />3-WAY</button>
        <button onClick={p.onToggleDiff} className={`ui-btn font-mono-num ${p.diffMode ? 'active-red' : ''}`} aria-pressed={p.diffMode}><GitMerge className="w-3 h-3" />DIFF</button>
        <button onClick={p.onToggleXray} className={`ui-btn font-mono-num ${p.xrayOn ? 'active' : ''}`} title="Tactical X-Ray (X)" aria-label="Tactical X-Ray" aria-pressed={p.xrayOn}><Eye className="w-3 h-3" /></button>
        <button onClick={p.onToggleHeatmap} className={`ui-btn font-mono-num ${p.heatmapOn ? 'active-blue' : ''}`} title="Positional Heatmap (P)" aria-label="Positional Heatmap" aria-pressed={p.heatmapOn}><Layers className="w-3 h-3" /></button>
        <button onClick={p.onToggleMobility} className={`ui-btn font-mono-num ${p.mobilityOn ? 'active-green' : ''}`} title="Piece Mobility Lens (B)" aria-label="Piece Mobility Lens" aria-pressed={p.mobilityOn}><Compass className="w-3 h-3" /></button>
        <button onClick={p.onToggleColorComplex} className={`ui-btn font-mono-num ${p.colorComplexOn ? 'active' : ''}`} title="Color-Complex Holes (C)" aria-label="Color-Complex Holes" aria-pressed={p.colorComplexOn}><LayoutGrid className="w-3 h-3" /></button>
        <button onClick={p.onToggleThreat} className={`ui-btn font-mono-num ${p.threatOn ? 'active-red' : ''}`} title="Null-Move Threat Radar (N)" aria-label="Null-Move Threat Radar" aria-pressed={p.threatOn}><ShieldAlert className="w-3 h-3" /></button>
        <button onClick={p.onToggleEndgame} className={`ui-btn font-mono-num ${p.endgameOn ? 'active-green' : ''}`} title="Endgame Geometry (G)" aria-label="Endgame Geometry" aria-pressed={p.endgameOn}><Target className="w-3 h-3" /></button>
        <button onClick={p.onToggleDrawBar} className={`ui-btn font-mono-num ${p.drawBarOpen ? 'active' : ''}`} title="Whiteboard Toolkit (M)" aria-pressed={p.drawBarOpen}><PenTool className="w-3 h-3" />DRAW</button>
        <button onClick={p.onOpenEditor} className="ui-btn font-mono-num"><Edit3 className="w-3 h-3" />EDIT</button>
        <button onClick={p.onShare} className="ui-btn font-mono-num" title="Copy Share Link (local URL hash)" aria-label="Copy Share Link"><Share2 className="w-3 h-3" /></button>

        <div className="relative" ref={settingsRef}>
          <button onClick={() => { p.onToggleExport(false); p.onToggleSettings(!p.showSettings); }} className={`ui-btn font-mono-num ${p.showSettings ? 'active' : ''}`} aria-expanded={p.showSettings}>
            <SlidersHorizontal className="w-3 h-3" />TREE
          </button>
          <AnimatePresence>
            {p.showSettings && (
              <motion.div
                initial={{ opacity: 0, y: -4, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -4, scale: 0.98 }}
                transition={{ duration: 0.14 }}
                className="surface-card absolute right-0 top-full z-50 mt-1.5 flex w-56 flex-col gap-2 rounded-xl p-2.5 shadow-2xl font-mono-num text-[10px]"
              >
                <div className="flex items-center justify-between">
                  <span style={{ color: 'var(--ink-soft)' }}>DEPTH</span>
                  <div className="flex gap-1">{[2, 3, 4].map(d => <button key={d} onClick={() => p.onSetDepth(d)} className={`ui-btn px-2 ${p.depth === d ? 'active' : ''}`}>{d}</button>)}</div>
                </div>
                <div className="flex items-center justify-between">
                  <span style={{ color: 'var(--ink-soft)' }}>FAN</span>
                  <div className="flex gap-1">{[2, 3, 4, 5].map(b => <button key={b} onClick={() => p.onSetBreadth(b)} className={`ui-btn px-1.5 ${p.breadth === b ? 'active' : ''}`}>{b}</button>)}</div>
                </div>
                <div className="flex items-center justify-between">
                  <span style={{ color: 'var(--ink-soft)' }}>SPEED</span>
                  <div className="flex gap-1">{[0.5, 1, 2, 4].map(sp => <button key={sp} onClick={() => p.onSetAnimSpeed(sp)} className={`ui-btn px-1.5 ${p.animSpeed === sp ? 'active' : ''}`}>{sp}×</button>)}</div>
                </div>
                <div className="grid grid-cols-2 gap-1 pt-1 border-t" style={{ borderColor: 'var(--panel-border)' }}>
                  <button onClick={p.onTogglePulses} className={`ui-btn ${p.pulsesOn ? 'active' : ''}`}>PULSES</button>
                  <button onClick={p.onToggleVintageScore} className={`ui-btn ${p.useVintageScore ? 'active' : ''}`}>{p.useVintageScore ? '±200' : 'EVAL'}</button>
                  <button onClick={p.onToggleSfx} className={`ui-btn ${p.sfxOn ? 'active-green' : ''}`}>{p.sfxOn ? 'SFX ON' : 'SFX OFF'}</button>
                  <button onClick={p.onToggleImageTree} disabled={!p.canUseImageTree} className={`ui-btn ${p.useImageTree && p.canUseImageTree ? 'active-gold' : ''}`}>IMG TREE</button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="relative" ref={exportRef}>
          <button onClick={() => { p.onToggleSettings(false); p.onToggleExport(!p.showExport); }} className={`ui-btn font-mono-num ${p.showExport ? 'active' : ''}`} title="Export & Save Options" aria-label="Export and Save Options" aria-expanded={p.showExport}>
            <Download className="w-3 h-3" />
          </button>
          <AnimatePresence>
            {p.showExport && (
              <motion.div
                initial={{ opacity: 0, y: -4, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -4, scale: 0.98 }}
                transition={{ duration: 0.14 }}
                className="surface-card absolute right-0 top-full z-50 mt-1.5 flex w-48 flex-col gap-1 rounded-xl p-1.5 shadow-2xl font-mono-num text-[10px]"
              >
                <button className="ui-btn justify-start border-none" onClick={() => { p.onToggleExport(false); p.onExportSvg(); }}><FileText className="w-3.5 h-3.5" />SVG Print</button>
                <button className="ui-btn justify-start border-none" onClick={() => { p.onToggleExport(false); p.onExportPng4k(); }}><ImageIcon className="w-3.5 h-3.5" />4K PNG Poster</button>
                <button className="ui-btn justify-start border-none" onClick={() => { p.onToggleExport(false); p.onExportWebm(); }}><Film className="w-3.5 h-3.5" />10s WebM Video</button>
                <button className="ui-btn justify-start border-none" onClick={() => { p.onToggleExport(false); p.onOpenPrint(); }}><Printer className="w-3.5 h-3.5" />A4 Study Sheet (PDF)</button>
                <button className="ui-btn justify-start border-none" onClick={() => { p.onToggleExport(false); p.onSaveBundle(); }}><Database className="w-3.5 h-3.5" />Save .chronos.json</button>
                <button className="ui-btn justify-start border-none" onClick={() => { p.onToggleExport(false); p.onLoadBundle(); }}><Upload className="w-3.5 h-3.5" />Load .chronos.json</button>
                <button className="ui-btn justify-start border-none" onClick={() => { p.onToggleExport(false); p.onCopyFen(); }}><Copy className="w-3.5 h-3.5" />Copy FEN</button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <button onClick={p.onToggleTheme} className="ui-btn" title="Toggle Theme (T)" aria-label="Toggle Light/Dark Theme"><SunMoon className="w-3 h-3" /></button>
      </div>
    </header>
  );
}
