'use client';

import React, { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Copy, Download, Eraser, LayoutGrid, Link2, Printer, Search, Trash2, Upload, X } from 'lucide-react';
import { STANDARD_FEN } from '@/config/constants';
import { getGmStudyForMotif, GM_THEATER_GAMES, GM_THEMES, SAMPLE_SCANS } from '@/data/gmTheater';
import { parseFEN } from '@/engine/chessEngine';
import { PieceSvg } from '@/components/board/PieceSvg';
import type {
  AutopsyScan, BoardMatrix, CastlingRights, Color, GmStudy, PieceType, PrintBrandConfig
} from '@/types/chess';

export function TheaterModal(p: {
  open: boolean; gmTheme: string; onTheme: (t: string) => void;
  onSelect: (gm: GmStudy) => void; onClose: () => void;
}) {
  return (
    <AnimatePresence>
      {p.open && (
        <motion.div role="dialog" aria-modal="true" aria-label="Grandmaster Execution Theater" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" onClick={p.onClose}>
          <motion.div initial={{ scale: 0.96, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.97, opacity: 0 }} className="surface-card flex max-h-[82vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b px-4 py-3" style={{ borderColor: 'var(--panel-border)' }}>
              <div>
                <div className="font-mono-num text-[8.5px] uppercase tracking-[0.2em]" style={{ color: 'var(--gm-gold)' }}>18 VERIFIED GRANDMASTER CLASSICS</div>
                <h2 className="font-editorial italic text-[22px]">Execution Theater</h2>
              </div>
              <button onClick={p.onClose} className="ui-btn p-1.5" aria-label="Close"><X className="w-4 h-4" /></button>
            </div>
            <div className="flex flex-wrap gap-1 border-b px-4 py-2" style={{ borderColor: 'var(--panel-border)' }}>
              {['All', ...GM_THEMES].map(t => (
                <button key={t} onClick={() => p.onTheme(t)} className={`ui-btn font-mono-num ${p.gmTheme === t ? 'active-gold' : ''}`}>{t}</button>
              ))}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 overflow-y-auto p-3">
              {GM_THEATER_GAMES.filter(g => p.gmTheme === 'All' || g.themes.includes(p.gmTheme)).map(gm => (
                <button key={gm.id} onClick={() => p.onSelect(gm)} className="rounded-xl border p-3 text-left transition hover:border-amber-400 cursor-pointer" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)' }}>
                  <div className="font-mono-num text-[8px] font-bold uppercase mb-1" style={{ color: 'var(--gm-gold)' }}>{gm.themes[0]} · {gm.year}</div>
                  <div className="text-[12.5px] font-semibold">{gm.title}</div>
                  <div className="text-[10px] opacity-65 mt-0.5">{gm.players}</div>
                </button>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function AutopsyModal(p: {
  open: boolean; tab: 'scan' | 'autopsy'; storageKind: string;
  savedScans: AutopsyScan[]; activeScan: AutopsyScan | null;
  motifTally: [string, number][]; pgnDraft: string;
  onTab: (t: 'scan' | 'autopsy') => void; onPgnDraft: (v: string) => void;
  onRunScan: (label: string, pgn: string) => void;
  onJumpSwing: (ply: number) => void; onOpenScan: (s: AutopsyScan) => void;
  onDeleteScan: (id: string) => void; onExportBackup: () => void;
  onImportBackup: (f: File) => void; onStartGm: (gm: GmStudy) => void; onClose: () => void;
}) {
  const backupRef = useRef<HTMLInputElement | null>(null);
  return (
    <AnimatePresence>
      {p.open && (
        <motion.div role="dialog" aria-modal="true" aria-label="Grandmaster Execution Theater" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" onClick={p.onClose}>
          <motion.div initial={{ scale: 0.96, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.97, opacity: 0 }} className="surface-card flex max-h-[84vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl p-4 gap-3 shadow-2xl" onClick={e => e.stopPropagation()}>
            <input ref={backupRef} type="file" accept=".json" className="hidden" onChange={e => { if (e.target.files?.[0]) p.onImportBackup(e.target.files[0]); e.target.value = ''; }} />
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="font-mono-num text-[10.5px] font-bold uppercase tracking-widest" style={{ color: 'var(--accent)' }}>TURNING-POINT AUTOPSY</span>
                <span className="rounded-full border px-2 py-0.5 font-mono-num text-[8.5px]" style={{ borderColor: 'var(--panel-border)', color: 'var(--ink-soft)' }}>{p.storageKind}</span>
              </div>
              <button onClick={p.onClose} className="ui-btn p-1" aria-label="Close"><X className="w-3.5 h-3.5" /></button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-1.5">
                <button onClick={() => p.onTab('scan')} className={`ui-btn font-mono-num ${p.tab === 'scan' ? 'active' : ''}`}>SCANNER</button>
                <button onClick={() => p.onTab('autopsy')} className={`ui-btn font-mono-num ${p.tab === 'autopsy' ? 'active' : ''}`}>MY PATTERNS ({p.savedScans.length})</button>
              </div>
              <div className="flex gap-1">
                <button onClick={p.onExportBackup} className="ui-btn font-mono-num"><Download className="w-3 h-3" />BACKUP</button>
                <button onClick={() => backupRef.current?.click()} className="ui-btn font-mono-num"><Upload className="w-3 h-3" />RESTORE</button>
              </div>
            </div>
            {p.tab === 'scan' ? (
              <div className="flex flex-col gap-2 overflow-y-auto">
                <div className="flex flex-wrap gap-1.5">
                  {SAMPLE_SCANS.map(s => <button key={s.id} onClick={() => p.onRunScan(s.label, s.pgn)} className="ui-btn active-gold font-mono-num">▶ {s.label}</button>)}
                </div>
                <textarea rows={3} value={p.pgnDraft} onChange={e => p.onPgnDraft(e.target.value)} placeholder="Paste PGN movetext here…" className="w-full rounded-xl border bg-transparent p-2 font-mono-num text-[10.5px] outline-none" style={{ borderColor: 'var(--panel-border)' }} />
                <button onClick={() => p.onRunScan('Custom PGN Scan', p.pgnDraft)} className="ui-btn active self-end font-mono-num">SCAN PGN</button>
                {p.activeScan && (
                  <div className="rounded-xl border p-3 flex flex-col gap-2" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)' }}>
                    <div className="font-mono-num text-[9.5px] font-bold">{p.activeScan.label} — Top Swings</div>
                    <svg viewBox="0 0 400 70" className="w-full h-16">
                      <line x1="0" y1="35" x2="400" y2="35" stroke="currentColor" strokeOpacity="0.2" strokeDasharray="4,4" />
                      <polyline fill="none" stroke="#F5A623" strokeWidth="2" points={p.activeScan.points.map((pt, i) => `${(i / Math.max(1, p.activeScan!.points.length - 1)) * 400},${Math.max(4, Math.min(66, 35 - Math.tanh(pt.cp / 500) * 30))}`).join(' ')} />
                    </svg>
                    <div className="flex flex-wrap gap-1">
                      {p.activeScan.swings.map(sw => (
                        <button key={sw.ply} onClick={() => p.onJumpSwing(sw.ply)} className="ui-btn active-red font-mono-num">Ply {sw.ply}: {sw.san} ({sw.motif})</button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-2 overflow-y-auto">
                {p.motifTally.length === 0 && <div className="text-center font-mono-num text-[10px] py-4 opacity-60">Run a scan first to track recurring mistake motifs locally.</div>}
                {p.motifTally.map(([motif, cnt]) => {
                  const fixStudy = getGmStudyForMotif(motif);
                  return (
                    <div key={motif} className="flex items-center justify-between rounded-xl border px-3 py-2 font-mono-num text-[10px]" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)' }}>
                      <span><strong>{motif}</strong> — {cnt}× <span className="opacity-60">→ {fixStudy.title}</span></span>
                      <button onClick={() => p.onStartGm(fixStudy)} className="ui-btn active-gold">GM FIX →</button>
                    </div>
                  );
                })}
                {p.savedScans.length > 0 && (
                  <div className="pt-2 mt-1 border-t flex flex-col gap-1.5" style={{ borderColor: 'var(--panel-border)' }}>
                    <div className="font-mono-num text-[8.5px] font-bold uppercase opacity-60">SAVED LOCAL SCANS</div>
                    {p.savedScans.map(s => (
                      <div key={s.id} className="flex items-center justify-between rounded-lg border px-2.5 py-1.5 font-mono-num text-[9.5px]" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)' }}>
                        <button onClick={() => p.onOpenScan(s)} className="text-left flex-1 truncate hover:underline cursor-pointer">{s.label} ({s.swings.length} swings)</button>
                        <button onClick={() => p.onDeleteScan(s.id)} className="ui-btn p-1 ml-2" aria-label="Delete scan"><Trash2 className="w-3 h-3" style={{ color: 'var(--diff-yours)' }} /></button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function BoardEditorModal(p: {
  open: boolean; board: BoardMatrix; turn: Color; castling: CastlingRights;
  brush: { color: Color; type: PieceType } | 'erase'; error: string; fen: string;
  onSetBoard: React.Dispatch<React.SetStateAction<BoardMatrix>>;
  onSetTurn: (c: Color) => void;
  onSetCastling: React.Dispatch<React.SetStateAction<CastlingRights>>;
  onSetBrush: (b: { color: Color; type: PieceType } | 'erase') => void;
  onApply: () => void; onClose: () => void;
}) {
  return (
    <AnimatePresence>
      {p.open && (
        <motion.div role="dialog" aria-modal="true" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm" onClick={p.onClose}>
          <motion.div initial={{ scale: 0.96, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.97, opacity: 0 }} className="surface-card flex max-h-[90vh] w-full max-w-2xl flex-col gap-3 rounded-2xl p-4 shadow-2xl overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <div>
                <div className="font-mono-num text-[8.5px] uppercase tracking-[0.2em]" style={{ color: 'var(--accent)' }}>CUSTOM STUDY BUILDER</div>
                <h2 className="font-editorial italic text-[21px]">Interactive Board Editor</h2>
              </div>
              <button onClick={p.onClose} className="ui-btn p-1.5" aria-label="Close"><X className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-[1fr_200px] gap-4 items-start">
              <div className="aspect-square w-full max-w-[340px] mx-auto grid grid-cols-8 grid-rows-8 rounded-xl overflow-hidden border" style={{ borderColor: 'var(--panel-border)' }}>
                {Array.from({ length: 64 }).map((_, i) => {
                  const r = Math.floor(i / 8); const c = i % 8; const pc = p.board[r][c];
                  return (
                    <button key={i} onClick={() => p.onSetBoard(prev => prev.map((row, rr) => row.map((cell, cc) => (rr === r && cc === c ? (p.brush === 'erase' ? null : { ...p.brush }) : cell))))} className="flex items-center justify-center cursor-pointer" style={{ backgroundColor: (r + c) % 2 === 0 ? 'var(--sq-light)' : 'var(--sq-dark)' }}>
                      {pc && <PieceSvg color={pc.color} type={pc.type} className="w-[84%] h-[84%]" />}
                    </button>
                  );
                })}
              </div>
              <div className="flex flex-col gap-2">
                {(['w', 'b'] as Color[]).map(col => (
                  <div key={col} className="grid grid-cols-6 gap-1">
                    {(['k', 'q', 'r', 'b', 'n', 'p'] as PieceType[]).map(t => {
                      const active = p.brush !== 'erase' && p.brush.color === col && p.brush.type === t;
                      return (
                        <button key={`${col}-${t}`} onClick={() => p.onSetBrush({ color: col, type: t })} className="p-1 rounded border cursor-pointer" style={{ borderColor: active ? 'var(--accent)' : 'var(--panel-border)', background: active ? 'var(--accent-soft)' : 'transparent' }}>
                          <PieceSvg color={col} type={t} className="w-full h-full" />
                        </button>
                      );
                    })}
                  </div>
                ))}
                <button onClick={() => p.onSetBrush('erase')} className={`ui-btn font-mono-num ${p.brush === 'erase' ? 'active-red' : ''}`}><Eraser className="w-3 h-3" />ERASE BRUSH</button>
                <div className="grid grid-cols-2 gap-1">
                  <button onClick={() => p.onSetBoard(Array.from({ length: 8 }, () => Array(8).fill(null)))} className="ui-btn font-mono-num">CLEAR</button>
                  <button onClick={() => p.onSetBoard(parseFEN(STANDARD_FEN).board)} className="ui-btn font-mono-num">START</button>
                </div>
                <div className="flex items-center justify-between font-mono-num text-[10px] pt-1">
                  <span>SIDE</span>
                  <div className="flex gap-1">
                    <button onClick={() => p.onSetTurn('w')} className={`ui-btn ${p.turn === 'w' ? 'active' : ''}`}>W</button>
                    <button onClick={() => p.onSetTurn('b')} className={`ui-btn ${p.turn === 'b' ? 'active' : ''}`}>B</button>
                  </div>
                </div>
                <div className="flex items-center justify-between font-mono-num text-[10px]">
                  <span>CASTLE</span>
                  <div className="flex gap-1">
                    {([['wk', 'K'], ['wq', 'Q'], ['bk', 'k'], ['bq', 'q']] as const).map(([k, lbl]) => (
                      <button key={k} onClick={() => p.onSetCastling(cs => ({ ...cs, [k]: !cs[k] }))} className={`ui-btn px-1.5 ${p.castling[k] ? 'active' : ''}`}>{lbl}</button>
                    ))}
                  </div>
                </div>
                {p.error && <div className="font-mono-num text-[9.5px] font-semibold" style={{ color: 'var(--diff-yours)' }}>{p.error}</div>}
                <button onClick={p.onApply} className="ui-btn active-green font-mono-num py-1.5 mt-1">LOAD INTO STUDIO</button>
              </div>
            </div>
            <input readOnly value={p.fen} className="w-full rounded-lg border px-2.5 py-1.5 font-mono-num text-[10px]" style={{ background: 'var(--btn-bg)', borderColor: 'var(--panel-border)', color: 'var(--ink-soft)' }} />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function ShareLinkModal(p: { url: string; onCopy: () => void; onClose: () => void }) {
  return (
    <AnimatePresence>
      {p.url && (
        <motion.div role="dialog" aria-modal="true" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm" onClick={p.onClose}>
          <motion.div initial={{ scale: 0.96, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.97, opacity: 0 }} className="surface-card rounded-2xl p-4 w-full max-w-lg flex flex-col gap-2.5 shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between font-mono-num text-[10px] font-bold" style={{ color: 'var(--accent)' }}>
              <span className="flex items-center gap-1.5"><Link2 className="w-3.5 h-3.5" />$0 URL-HASH SHARE LINK</span>
              <button onClick={p.onClose} className="ui-btn p-1" aria-label="Close"><X className="w-3.5 h-3.5" /></button>
            </div>
            <input readOnly value={p.url} className="w-full rounded-lg border px-2.5 py-1.5 font-mono-num text-[10px]" style={{ background: 'var(--btn-bg)', borderColor: 'var(--panel-border)' }} onFocus={e => e.target.select()} />
            <div className="flex justify-end"><button onClick={p.onCopy} className="ui-btn active font-mono-num"><Copy className="w-3 h-3" />COPY LINK</button></div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export interface CmdAction { id: string; label: string; icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>; run: () => void; }
export function CommandPaletteModal(p: {
  open: boolean; query: string; idx: number; actions: CmdAction[];
  onQuery: (v: string) => void; onIdx: (i: number) => void; onRun: (fn: () => void) => void; onClose: () => void;
}) {
  return (
    <AnimatePresence>
      {p.open && (
        <motion.div role="dialog" aria-modal="true" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 px-4 pt-20 backdrop-blur-sm" onClick={p.onClose}>
          <motion.div initial={{ scale: 0.96, y: -8, opacity: 0 }} animate={{ scale: 1, y: 0, opacity: 1 }} exit={{ scale: 0.97, y: -4, opacity: 0 }} className="surface-card w-full max-w-lg overflow-hidden rounded-2xl shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className="flex items-center gap-2 border-b px-3.5 py-2.5" style={{ borderColor: 'var(--panel-border)' }}>
              <Search className="w-4 h-4 opacity-55" />
              <input
                autoFocus value={p.query} onChange={e => { p.onQuery(e.target.value); p.onIdx(0); }}
                onKeyDown={e => {
                  if (e.key === 'ArrowDown') { e.preventDefault(); p.onIdx(Math.min(p.actions.length - 1, p.idx + 1)); }
                  else if (e.key === 'ArrowUp') { e.preventDefault(); p.onIdx(Math.max(0, p.idx - 1)); }
                  else if (e.key === 'Enter' && p.actions[p.idx]) p.onRun(p.actions[p.idx].run);
                }}
                placeholder="Search 3-Way, Kotov, Board Editor, Mobility, Theater…" className="w-full bg-transparent text-xs outline-none"
              />
              <kbd className="rounded border px-1.5 py-0.5 font-mono-num text-[9px] opacity-60" style={{ borderColor: 'var(--panel-border)' }}>ESC</kbd>
            </div>
            <div className="max-h-72 overflow-y-auto p-1.5">
              {p.actions.map((a, i) => {
                const Icon = a.icon;
                return (
                  <button key={a.id} onMouseEnter={() => p.onIdx(i)} onClick={() => p.onRun(a.run)} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs cursor-pointer" style={{ background: i === p.idx ? 'var(--accent-soft)' : 'transparent' }}>
                    <Icon className="w-3.5 h-3.5" style={{ color: i === p.idx ? 'var(--accent)' : 'var(--ink-soft)' }} /><span>{a.label}</span>
                  </button>
                );
              })}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function PrintSheetModal(p: {
  open: boolean; title: string; subtitle: string; mindLabel: string; evalLabel: string;
  wdlText: string; fen: string; boardSvg: string; treeSvg: string; moveText: string;
  checklist: string[]; checklistTitle: string; coachHeadline?: string; coachSummary?: string;
  treeDirLabel: string; colorComplexOn: boolean; transpositionsOn: boolean;
  brand?: PrintBrandConfig; onBrand?: (b: PrintBrandConfig) => void;
  onSubtitle: (v: string) => void; onToggleHoles: () => void; onToggleTransp: () => void;
  onDownloadHtml: () => void; onPrint: () => void; onClose: () => void;
}) {
  const [brandOpen, setBrandOpen] = useState(false);
  if (!p.open) return null;
  const brand: PrintBrandConfig = p.brand ?? {
    studioName: 'Variation · Plygraph',
    subtitle: 'Solo Study Sheet',
    accentHex: '#B4781E',
    footerNote: ''
  };
  return (
    <div role="dialog" aria-modal="true" className="ct-print-portal fixed inset-0 z-50 flex flex-col items-center overflow-y-auto bg-black/75 p-4 backdrop-blur-sm" onClick={p.onClose}>
      <div className="ct-print-toolbar surface-card mb-3 flex w-full max-w-[794px] flex-col gap-2 rounded-xl px-3 py-2 shadow-xl" onClick={e => e.stopPropagation()}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-1 flex-wrap items-center gap-2 min-w-[200px]">
            <span className="font-mono-num text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--accent)' }}>A4 STUDY SHEET</span>
            <input value={p.subtitle} onChange={e => p.onSubtitle(e.target.value)} placeholder="Optional subtitle…" className="flex-1 min-w-[160px] rounded-lg border bg-transparent px-2.5 py-1 text-[11px] outline-none" style={{ borderColor: 'var(--panel-border)', color: 'var(--ink)' }} />
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {p.onBrand && (
              <button onClick={() => setBrandOpen(v => !v)} className={`ui-btn font-mono-num ${brandOpen ? 'active-gold' : ''}`}>BRAND</button>
            )}
            <button onClick={p.onToggleHoles} className={`ui-btn font-mono-num ${p.colorComplexOn ? 'active' : ''}`}><LayoutGrid className="w-3 h-3" />HOLES</button>
            <button onClick={p.onToggleTransp} className={`ui-btn font-mono-num ${p.transpositionsOn ? 'active-blue' : ''}`}><Link2 className="w-3 h-3" />⇄ ARCS</button>
            <button onClick={p.onDownloadHtml} className="ui-btn font-mono-num"><Download className="w-3 h-3" />.HTML</button>
            <button onClick={p.onPrint} className="ui-btn active-green font-mono-num"><Printer className="w-3 h-3" />PRINT / PDF</button>
            <button onClick={p.onClose} className="ui-btn p-1" aria-label="Close"><X className="w-3.5 h-3.5" /></button>
          </div>
        </div>
        {brandOpen && p.onBrand && (
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-1.5 border-t pt-2 font-mono-num text-[10px]" style={{ borderColor: 'var(--panel-border)' }}>
            <input value={brand.studioName} onChange={e => p.onBrand?.({ ...brand, studioName: e.target.value })} placeholder="Studio / Academy Name" className="rounded border bg-transparent px-2 py-1 outline-none" style={{ borderColor: 'var(--panel-border)' }} />
            <input value={brand.subtitle} onChange={e => p.onBrand?.({ ...brand, subtitle: e.target.value })} placeholder="Header Tagline" className="rounded border bg-transparent px-2 py-1 outline-none" style={{ borderColor: 'var(--panel-border)' }} />
            <input value={brand.footerNote} onChange={e => p.onBrand?.({ ...brand, footerNote: e.target.value })} placeholder="Footer / Coach Contact" className="rounded border bg-transparent px-2 py-1 outline-none" style={{ borderColor: 'var(--panel-border)' }} />
            <div className="flex items-center gap-1.5">
              <span className="opacity-65">ACCENT</span>
              <input type="color" value={brand.accentHex} onChange={e => p.onBrand?.({ ...brand, accentHex: e.target.value })} className="h-6 w-10 cursor-pointer rounded border border-zinc-600 bg-transparent" />
            </div>
          </div>
        )}
      </div>
      <article className="ct-print-sheet w-full max-w-[794px] rounded-xl border bg-white p-7 text-zinc-900 shadow-2xl" onClick={e => e.stopPropagation()} style={{ minHeight: '1040px' }}>
        <div className="mb-4 flex items-end justify-between border-b-2 border-zinc-900 pb-3">
          <div>
            <div className="font-mono-num text-[9px] font-bold uppercase tracking-[0.2em]" style={{ color: brand.accentHex }}>{`${brand.studioName} // ${brand.subtitle}`}</div>
            <h2 className="font-editorial italic text-[28px] leading-tight text-zinc-900">{p.title}</h2>
            {p.subtitle && <div className="mt-0.5 text-[11px] text-zinc-600">{p.subtitle}</div>}
          </div>
          <div className="text-right font-mono-num text-[9.5px] text-zinc-600">
            <div className="font-bold text-zinc-900">{p.mindLabel}</div>
            <div>{new Date().toLocaleDateString()}</div>
            <div>EVAL <strong>{p.evalLabel}</strong> · {p.wdlText}</div>
          </div>
        </div>
        <div className="mb-5 grid grid-cols-1 gap-5 sm:grid-cols-[270px_1fr] items-start">
          <div>
            <div dangerouslySetInnerHTML={{ __html: p.boardSvg }} />
            <div className="mt-1.5 break-all font-mono-num text-[8.5px] text-zinc-500">FEN: {p.fen}</div>
          </div>
          <div className="flex flex-col gap-3">
            <div className="rounded-lg border border-zinc-300 bg-stone-50 p-3 text-[11.5px] leading-relaxed">
              <div className="mb-1.5 font-mono-num text-[8.5px] font-bold uppercase tracking-widest text-zinc-500">{p.checklistTitle}</div>
              <ol className="space-y-1">{p.checklist.map((item, i) => <li key={i}><strong>{i + 1}.</strong> {item}</li>)}</ol>
            </div>
            {p.coachHeadline && (
              <div className="rounded-lg border border-zinc-300 bg-stone-50 p-3 text-[11.5px] leading-snug">
                <div className="mb-1 font-mono-num text-[8.5px] font-bold uppercase tracking-widest text-zinc-500">Offline Coach Note</div>
                <div className="font-bold text-zinc-900">{p.coachHeadline}</div>
                <div className="mt-0.5 text-zinc-700">{p.coachSummary}</div>
              </div>
            )}
            {p.moveText && (
              <div className="rounded-lg border border-zinc-300 bg-stone-50 p-3">
                <div className="mb-1 font-mono-num text-[8.5px] font-bold uppercase tracking-widest text-zinc-500">Move Chronicle</div>
                <div className="font-mono-num text-[10.5px] text-zinc-800">{p.moveText}</div>
              </div>
            )}
          </div>
        </div>
        <div className="mb-5">
          <div className="mb-1.5 font-mono-num text-[8.5px] font-bold uppercase tracking-widest text-zinc-500">Decision Tree Snapshot ({p.treeDirLabel})</div>
          <div dangerouslySetInnerHTML={{ __html: p.treeSvg }} />
        </div>
        <div>
          <div className="mb-1 font-mono-num text-[8.5px] font-bold uppercase tracking-widest text-zinc-500">Handwritten Study Notes</div>
          {Array.from({ length: 8 }).map((_, i) => <div key={i} className="h-6 border-b border-dashed border-zinc-400" />)}
        </div>
        {brand.footerNote && (
          <div className="mt-4 border-t border-zinc-300 pt-2 text-center font-mono-num text-[9px] text-zinc-500">{brand.footerNote}</div>
        )}
      </article>
    </div>
  );
}
