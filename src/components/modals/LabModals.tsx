'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity, BookOpen, Brain, CircleDot, Cpu, Database, Download, FileText, FolderKanban,
  Layers, Link2, Pause, Play, Plus, RotateCcw, Square, Trash2, Upload, Video, X
} from 'lucide-react';
import { getGmStudyForMotif } from '@/data/gmTheater';
import { formatScore } from '@/engine/chessEngine';
import {
  isCardDue,
  previewFsrsIntervals,
  buildCrossRepertoireTranspositions
} from '@/engine/fsrs';
import {
  buildExplorerIndexFromLibrary,
  buildPersonalExplorerIndex,
  queryPersonalExplorer
} from '@/engine/openingExplorer';
import { formatClock, formatNag, countPgnNodes } from '@/engine/pgnTree';
import { getAllStructureOptions, getGmPatternIndex } from '@/engine/patternIndex';
import type {
  BatchAutopsyReport,
  BlindfoldMode,
  BoardMark,
  CalcLineInput,
  CalcLineResult,
  Color,
  ExplorerMoveStat,
  FsrsRating,
  GmStudy,
  LessonKeyframe,
  PatternSignature,
  PawnStructureId,
  PgnGame,
  PgnNode,
  PgnSummary,
  Repertoire,
  RepertoireCard,
  StockfishEvalSnapshot,
  TreeMark
} from '@/types/chess';

const SAMPLE_ANNOTATED_PGN = `[Event "Annotated Demo — Opera Motif"]
[Site "Variation Local Studio"]
[Date "2026.12.27"]
[White "Morphy"]
[Black "Allies"]
[Result "1-0"]
[ECO "C41"]

1. e4 {[%clk 0:15:00] [%eval 0.30]} 1... e5 {[%clk 0:14:58]} 2. Nf3 d6 3. d4 Bg4 (3... exd4 4. Nxd4 Nf6 5. Nc3 {Solid classical setup}) 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 {[%cal Gc4f7] [%csl Rf7] Targeting f7 immediately} 6... Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 $2 10. Nxb5 $3 {[%clk 0:09:42] [%eval 4.80] [%cal Yc3b5,Rb5e8] Crashing through before Black castles} 10... cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ $3 {[%clk 0:00:52] [%eval #2] Deflecting d7} 16... Nxb8 17. Rd8# 1-0`;

const SAMPLE_BATCH_PGN = `[Event "Blitz Game 1"]
[White "You"]
[Black "ClubPlayer1"]
[Date "2026.12.20"]
[Result "0-1"]

1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 4. Ng5 d5 5. exd5 Nxd5 6. Nxf7 Kxf7 7. Qf3+ Ke6 8. Nc3 {[%clk 0:04:10]} 8... Nce7 9. d4 c6 10. O-O {[%clk 0:00:45]} 10... Kd6 11. dxe5+ Kc7 12. Rd1 Be6 0-1

[Event "Rapid Game 2"]
[White "ClubPlayer2"]
[Black "You"]
[Date "2026.12.22"]
[Result "1-0"]

1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. Bg5 Be7 5. e3 O-O 6. Nf3 Nbd7 7. Qc2 c6 8. Bd3 dxc4 9. Bxc4 Nd5 10. Bxe7 Qxe7 {[%clk 0:00:50]} 11. O-O Nxc3 12. Qxc3 1-0

[Event "Classical Study 3"]
[White "You"]
[Black "ClubPlayer3"]
[Date "2026.12.25"]
[Result "1-0"]

1. e4 c6 2. d4 d5 3. Nc3 dxe4 4. Nxe4 Nf6 5. Qd3 e5 6. dxe5 Qa5+ 7. Bd2 Qxe5 8. O-O-O Nxe4 9. Qd8+ Kxd8 10. Bg5+ Kc7 11. Bd8# 1-0`;

function renderPgnNodesFlat(
  node: PgnNode,
  activeNodeId: string | null,
  useGerman: boolean,
  onSelect: (n: PgnNode) => void,
  depth = 0
): React.ReactNode[] {
  const items: React.ReactNode[] = [];
  let cur: PgnNode | undefined = node;
  let forceBlackNum = depth > 0;

  while (cur && cur.children.length > 0) {
    const main: PgnNode = cur.children[0];
    const alts: PgnNode[] = cur.children.slice(1);
    const labelFor = (n: PgnNode, forceNum: boolean) => {
      const moveNum = n.prevState?.fullMove ?? Math.ceil(n.ply / 2);
      const isWhite = (n.prevState?.turn ?? (n.ply % 2 === 1 ? 'w' : 'b')) === 'w';
      const prefix = isWhite ? `${moveNum}.` : forceNum ? `${moveNum}...` : '';
      return `${prefix}${useGerman ? n.sanDE : n.sanEN}`;
    };

    items.push(
      <button
        key={main.id}
        onClick={() => onSelect(main)}
        className={`rounded px-1.5 py-0.5 font-mono-num text-[10.5px] cursor-pointer transition ${
          activeNodeId === main.id ? 'bg-amber-500 text-zinc-950 font-bold' : 'ct-move-btn'
        }`}
      >
        {labelFor(main, forceBlackNum)}
        {main.nags.map((ng) => (
          <span
            key={ng}
            className={`ml-0.5 font-bold ${activeNodeId === main.id ? 'text-zinc-950' : ''}`}
            style={activeNodeId === main.id ? undefined : { color: 'var(--gm-gold)' }}
          >
            {formatNag(ng)}
          </span>
        ))}
        {main.marks.length > 0 && (
          <span
            className={`ml-0.5 ${activeNodeId === main.id ? 'text-zinc-950' : ''}`}
            style={activeNodeId === main.id ? undefined : { color: 'var(--compare-b)' }}
          >
            ●
          </span>
        )}
        {main.clkSec !== null && <span className="ml-1 text-[8.5px] opacity-75">{formatClock(main.clkSec)}</span>}
      </button>
    );

    if (main.comment) {
      items.push(
        <span key={`${main.id}_c`} className="text-[9.5px] italic opacity-70 max-w-[260px] truncate" title={main.comment}>
          {main.comment}
        </span>
      );
    }

    if (alts.length > 0) {
      alts.forEach((alt) => {
        items.push(
          <span key={`${alt.id}_v`} className="inline-flex flex-wrap items-center gap-1 rounded border border-sky-500/30 bg-sky-500/10 px-1.5 py-0.5 text-[9.5px]">
            <span className="opacity-50">(</span>
            <button
              onClick={() => onSelect(alt)}
              className={`rounded px-1 py-0.5 font-mono-num cursor-pointer ${
                activeNodeId === alt.id ? 'bg-sky-400 text-zinc-950 font-bold' : 'ct-move-btn'
              }`}
            >
              {labelFor(alt, true)}
              {alt.nags.map((ng) => (
                <span
                  key={ng}
                  className={`ml-0.5 font-bold ${activeNodeId === alt.id ? 'text-zinc-950' : ''}`}
                  style={activeNodeId === alt.id ? undefined : { color: 'var(--compare-b)' }}
                >
                  {formatNag(ng)}
                </span>
              ))}
            </button>
            {renderPgnNodesFlat(alt, activeNodeId, useGerman, onSelect, depth + 1)}
            <span className="opacity-50">)</span>
          </span>
        );
      });
    }

    forceBlackNum = alts.length > 0;
    cur = main;
  }

  return items;
}

function renderPgnTree(
  node: PgnNode,
  activeNodeId: string | null,
  useGerman: boolean,
  onSelect: (n: PgnNode) => void
): React.ReactNode {
  return (
    <div className="flex flex-wrap items-center gap-x-1 gap-y-1.5 leading-snug">
      {renderPgnNodesFlat(node, activeNodeId, useGerman, onSelect, 0)}
    </div>
  );
}

export function PgnStudioModal(p: {
  open: boolean;
  pgnDraft: string;
  games: PgnGame[];
  activeGameIdx: number;
  activeNode: PgnNode | null;
  useGerman: boolean;
  repertoires: Repertoire[];
  onPgnDraft: (v: string) => void;
  onParse: (raw: string) => void;
  onSelectGame: (idx: number) => void;
  onSelectNode: (n: PgnNode) => void;
  onLoadNodeToStudio: (n: PgnNode, applyMarks: boolean) => void;
  onExportCurrentStudy: () => void;
  onExportActiveTree: () => void;
  onSaveToLibrary: () => void;
  onExtractToRepertoire: (side: Color, repId: string | 'new') => void;
  onClose: () => void;
}) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [extSide, setExtSide] = useState<Color>('w');
  const [extRepId, setExtRepId] = useState<string>('new');
  const game = p.games[p.activeGameIdx] ?? null;
  const counts = useMemo(() => (game ? countPgnNodes(game.root) : { total: 0, variations: 0 }), [game]);

  return (
    <AnimatePresence>
      {p.open && (
        <motion.div role="dialog" aria-modal="true" aria-label="PGN Tree Studio" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm" onClick={p.onClose}>
          <motion.div initial={{ scale: 0.96, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.97, opacity: 0 }} className="surface-card flex max-h-[88vh] w-full max-w-4xl flex-col gap-3 overflow-hidden rounded-2xl p-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <input
              ref={fileRef}
              type="file"
              accept=".pgn,.txt"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                const r = new FileReader();
                r.onload = () => {
                  const text = String(r.result || '');
                  p.onPgnDraft(text);
                  p.onParse(text);
                };
                r.readAsText(f);
                e.target.value = '';
              }}
            />
            <div className="flex items-center justify-between border-b pb-2.5" style={{ borderColor: 'var(--panel-border)' }}>
              <div>
                <div className="font-mono-num text-[8.5px] font-bold uppercase tracking-[0.2em]" style={{ color: 'var(--accent)' }}>LOSSLESS RAV · NAGS · [%CLK] · [%EVAL] · [%CAL]/[%CSL]</div>
                <h2 className="font-editorial italic text-[22px] leading-tight">PGN Tree Studio</h2>
              </div>
              <button onClick={p.onClose} className="ui-btn p-1.5" aria-label="Close"><X className="w-4 h-4" /></button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button onClick={() => { p.onPgnDraft(SAMPLE_ANNOTATED_PGN); p.onParse(SAMPLE_ANNOTATED_PGN); }} className="ui-btn active-gold font-mono-num"><FileText className="w-3 h-3" />LOAD DEMO PGN</button>
              <button onClick={() => fileRef.current?.click()} className="ui-btn font-mono-num"><Upload className="w-3 h-3" />IMPORT .PGN</button>
              <button onClick={p.onExportCurrentStudy} className="ui-btn font-mono-num"><Download className="w-3 h-3" />EXPORT STUDIO .PGN</button>
              {game && (
                <>
                  <button onClick={p.onExportActiveTree} className="ui-btn active-green font-mono-num"><Download className="w-3 h-3" />EXPORT TREE .PGN</button>
                  <button onClick={p.onSaveToLibrary} className="ui-btn font-mono-num"><Plus className="w-3 h-3" />SAVE TO LIBRARY</button>
                </>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <textarea
                rows={4}
                value={p.pgnDraft}
                onChange={(e) => p.onPgnDraft(e.target.value)}
                placeholder="Paste single or multi-game PGN with (variations), $1/$3 NAGs, {[%clk 0:05:00] [%eval 0.45] [%cal Ge2e4] [%csl Re5]}…"
                className="w-full rounded-xl border bg-transparent p-2.5 font-mono-num text-[10.5px] outline-none"
                style={{ borderColor: 'var(--panel-border)' }}
              />
              <button onClick={() => p.onParse(p.pgnDraft)} className="ui-btn active self-end font-mono-num">PARSE PGN TREE</button>
            </div>

            {p.games.length > 0 && (
              <div className="flex flex-wrap gap-1 border-t pt-2" style={{ borderColor: 'var(--panel-border)' }}>
                {p.games.map((g, i) => (
                  <button key={g.id} onClick={() => p.onSelectGame(i)} className={`ui-btn font-mono-num ${i === p.activeGameIdx ? 'active' : ''}`}>
                    #{i + 1} {g.headers.White ?? 'White'} vs {g.headers.Black ?? 'Black'} ({g.result})
                  </button>
                ))}
              </div>
            )}

            {game && (
              <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto rounded-xl border p-3" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)' }}>
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono-num text-[9.5px]">
                  <span style={{ color: 'var(--ink-soft)' }}>
                    <strong>{game.headers.Event ?? 'Untitled'}</strong> · {counts.total} nodes · {counts.variations} variation branches
                    {game.headers.ECO ? ` · ECO ${game.headers.ECO}` : ''}
                  </span>
                  <div className="flex flex-wrap items-center gap-1">
                    <select value={extSide} onChange={(e) => setExtSide(e.target.value as Color)} className="ui-select font-mono-num">
                      <option value="w">Extract White</option>
                      <option value="b">Extract Black</option>
                    </select>
                    <select value={extRepId} onChange={(e) => setExtRepId(e.target.value)} className="ui-select font-mono-num">
                      <option value="new">New Repertoire</option>
                      {p.repertoires.filter((r) => r.side === extSide).map((r) => (
                        <option key={r.id} value={r.id}>{r.name}</option>
                      ))}
                    </select>
                    <button onClick={() => p.onExtractToRepertoire(extSide, extRepId)} className="ui-btn active-blue font-mono-num">→ FSRS CARDS</button>
                  </div>
                </div>
                <div className="leading-7">{renderPgnTree(game.root, p.activeNode?.id ?? null, p.useGerman, p.onSelectNode)}</div>
                {p.activeNode && (
                  <div className="mt-1 flex flex-wrap items-center justify-between gap-2 rounded-lg border p-2.5 font-mono-num text-[10px]" style={{ borderColor: 'var(--panel-border)', background: 'var(--panel-bg)' }}>
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <div>
                        <strong>Ply {p.activeNode.ply}: {p.useGerman ? p.activeNode.sanDE : p.activeNode.sanEN}</strong>
                        {p.activeNode.nags.map((n) => <span key={n} className="ml-1 font-bold" style={{ color: 'var(--gm-gold)' }}>{formatNag(n)}</span>)}
                        {p.activeNode.clkSec !== null && <span className="ml-2 opacity-80">CLK {formatClock(p.activeNode.clkSec)}</span>}
                        {p.activeNode.evalCp !== null && (
                          <span className="ml-2 font-semibold" style={{ color: 'var(--diff-best)' }}>
                            EVAL {p.activeNode.evalMate !== null ? `#${p.activeNode.evalMate}` : `${p.activeNode.evalCp >= 0 ? '+' : ''}${(p.activeNode.evalCp / 100).toFixed(2)}`}
                          </span>
                        )}
                        {p.activeNode.marks.length > 0 && <span className="ml-2 font-semibold" style={{ color: 'var(--compare-b)' }}>{p.activeNode.marks.length} PGN mark(s)</span>}
                      </div>
                      {p.activeNode.comment && <div className="opacity-75 italic">{p.activeNode.comment}</div>}
                    </div>
                    <div className="flex gap-1.5">
                      <button onClick={() => p.onLoadNodeToStudio(p.activeNode!, true)} className="ui-btn active-gold">LOAD + ARROWS</button>
                      <button onClick={() => p.onLoadNodeToStudio(p.activeNode!, false)} className="ui-btn">LOAD POS</button>
                    </div>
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

let labSeq = 1;
const nextLabId = (prefix: string) => `${prefix}_${Date.now().toString(36)}_${labSeq++}`;

export function CalcTrainerModal(p: {
  open: boolean;
  blindfoldMode: BlindfoldMode;
  turnLabel: string;
  fen: string;
  lines: CalcLineInput[];
  results: CalcLineResult[] | null;
  onSetBlindfold: (m: BlindfoldMode) => void;
  onChangeLines: (lines: CalcLineInput[]) => void;
  onGrade: () => void;
  onClearResults: () => void;
  onClose: () => void;
}) {
  const [limitSec, setLimitSec] = useState(180);
  const [remaining, setRemaining] = useState(180);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running || !p.open) return;
    const t = window.setInterval(() => {
      setRemaining((r) => {
        if (r <= 1) {
          setRunning(false);
          return 0;
        }
        return r - 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [running, p.open]);

  const fmtTimer = (sec: number) => `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;

  return (
    <AnimatePresence>
      {p.open && (
        <motion.div role="dialog" aria-modal="true" aria-label="PGN Tree Studio" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm" onClick={p.onClose}>
          <motion.div initial={{ scale: 0.96, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.97, opacity: 0 }} className="surface-card flex max-h-[88vh] w-full max-w-3xl flex-col gap-3 overflow-y-auto rounded-2xl p-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b pb-2.5" style={{ borderColor: 'var(--panel-border)' }}>
              <div>
                <div className="font-mono-num text-[8.5px] font-bold uppercase tracking-[0.2em]" style={{ color: 'var(--compare-b)' }}>KOTOV VISUALIZATION · BLINDFOLD · DIVERGENCE REVEAL</div>
                <h2 className="font-editorial italic text-[22px] leading-tight">Calculation Trainer</h2>
              </div>
              <button onClick={p.onClose} className="ui-btn p-1.5" aria-label="Close"><X className="w-4 h-4" /></button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-2.5 font-mono-num text-[10px]" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)' }}>
              <div className="flex flex-wrap items-center gap-1">
                <span className="mr-1 opacity-65">BOARD:</span>
                {(['off', 'frozen', 'blindfold'] as BlindfoldMode[]).map((m) => (
                  <button key={m} onClick={() => p.onSetBlindfold(m)} className={`ui-btn ${p.blindfoldMode === m ? 'active-blue' : ''}`}>
                    {m.toUpperCase()}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {([60, 180, 300, 600] as const).map((s) => (
                  <button key={s} onClick={() => { setLimitSec(s); setRemaining(s); setRunning(false); }} className={`ui-btn ${limitSec === s ? 'active' : ''}`}>{s / 60}m</button>
                ))}
                <span className="px-2 py-0.5 rounded font-bold text-[12px]" style={remaining <= 30 ? { color: 'var(--diff-yours)' } : undefined}>{fmtTimer(remaining)}</span>
                <button onClick={() => setRunning((r) => !r)} className="ui-btn active-green">{running ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}</button>
                <button onClick={() => { setRunning(false); setRemaining(limitSec); }} className="ui-btn"><RotateCcw className="w-3 h-3" /></button>
              </div>
            </div>

            <div className="font-mono-num text-[9.5px] opacity-70">
              Side to move: <strong>{p.turnLabel}</strong> · Enter forced SAN lines you visualize mentally (e.g. <code>1. Nxb5 cxb5 2. Bxb5+</code>), your mental eval (<code>+1.8</code> or <code>#2</code>), then grade against the engine.
            </div>

            <div className="flex flex-col gap-2">
              {p.lines.map((ln, idx) => (
                <div key={ln.id} className="grid grid-cols-1 sm:grid-cols-[1fr_92px_auto] gap-1.5 items-center rounded-xl border p-2" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)' }}>
                  <input
                    value={ln.rawMoves}
                    onChange={(e) => p.onChangeLines(p.lines.map((x) => (x.id === ln.id ? { ...x, rawMoves: e.target.value } : x)))}
                    placeholder={`Line ${idx + 1} SAN moves…`}
                    className="rounded border bg-transparent px-2 py-1 font-mono-num text-[10.5px] outline-none"
                    style={{ borderColor: 'var(--panel-border)' }}
                  />
                  <input
                    value={ln.claimedEval}
                    onChange={(e) => p.onChangeLines(p.lines.map((x) => (x.id === ln.id ? { ...x, claimedEval: e.target.value } : x)))}
                    placeholder="Eval (+1.2)"
                    className="rounded border bg-transparent px-2 py-1 font-mono-num text-[10.5px] outline-none"
                    style={{ borderColor: 'var(--panel-border)' }}
                  />
                  <button
                    onClick={() => p.onChangeLines(p.lines.filter((x) => x.id !== ln.id))}
                    disabled={p.lines.length <= 1}
                    className="ui-btn p-1.5"
                    aria-label="Remove line"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                  <input
                    value={ln.note}
                    onChange={(e) => p.onChangeLines(p.lines.map((x) => (x.id === ln.id ? { ...x, note: e.target.value } : x)))}
                    placeholder="Mental assessment / key tactical idea (optional)"
                    className="sm:col-span-3 rounded border bg-transparent px-2 py-1 text-[10px] outline-none opacity-85"
                    style={{ borderColor: 'var(--panel-border)' }}
                  />
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                onClick={() => p.lines.length < 4 && p.onChangeLines([...p.lines, { id: nextLabId('cl'), label: `Line ${p.lines.length + 1}`, rawMoves: '', claimedEval: '', note: '' }])}
                disabled={p.lines.length >= 4}
                className="ui-btn font-mono-num"
              >
                <Plus className="w-3 h-3" />ADD LINE
              </button>
              <div className="flex gap-1.5">
                {p.results && <button onClick={p.onClearResults} className="ui-btn font-mono-num">HIDE RESULTS</button>}
                <button onClick={() => { setRunning(false); p.onGrade(); }} className="ui-btn active-gold font-mono-num"><Brain className="w-3 h-3" />REVEAL &amp; GRADE</button>
              </div>
            </div>

            {p.results && (
              <div className="flex flex-col gap-2 border-t pt-3" style={{ borderColor: 'var(--panel-border)' }}>
                {p.results.map((r) => (
                  <div key={r.id} className="rounded-xl border p-3 font-mono-num text-[10px]" style={{ borderColor: r.legal ? r.grade.color : '#EF4444', background: 'var(--btn-bg)' }}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold">
                        {r.label}: {r.legal ? r.movesSan.join(' ') : r.illegalAtPly !== null ? `ILLEGAL at ply ${r.illegalAtPly} (${r.illegalSan})` : 'Enter at least 1 SAN move'}
                      </span>
                      <span className="rounded px-1.5 py-0.5 text-[9px] font-bold text-white" style={{ background: r.grade.color }}>{r.grade.badge} {r.grade.label}</span>
                    </div>
                    <div className="mt-1 flex flex-wrap gap-3 opacity-80">
                      <span>Engine #1: <strong>{r.bestEngineSan}</strong></span>
                      <span>Divergence: <strong>{r.divergencePly ? `Ply ${r.divergencePly}` : 'Exact PV match!'}</strong></span>
                      {r.legal && <span>CP Loss: <strong>{r.cpLoss}</strong></span>}
                      {r.actualCp !== null && <span>Line Eval: <strong>{formatScore(r.actualCp, null)}</strong></span>}
                      {r.evalErrorCp !== null && r.actualCp !== null && Math.abs(r.actualCp) < 15000 && <span>Your Eval Error: <strong>{(r.evalErrorCp / 100).toFixed(2)}</strong></span>}
                    </div>
                  </div>
                ))}
              </div>
            )}
            <div className="font-mono-num text-[8.5px] opacity-45 truncate">FEN: {p.fen}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function RepertoireModal(p: {
  open: boolean;
  repertoires: Repertoire[];
  currentFen: string;
  currentTurn: Color;
  useGerman: boolean;
  onCreateRep: (name: string, side: Color, desc: string) => void;
  onDeleteRep: (id: string) => void;
  onAddCurrentCard: (repId: string, expectedSan: string, note: string) => void;
  onDeleteCard: (repId: string, cardId: string) => void;
  onReviewCard: (repId: string, cardId: string, rating: FsrsRating) => void;
  onLoadFen: (fen: string, title: string) => void;
  onOpenPgnStudio: () => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<'reps' | 'drill' | 'xp'>('reps');
  const [newName, setNewName] = useState('');
  const [newSide, setNewSide] = useState<Color>('w');
  const [cardSan, setCardSan] = useState('');
  const [cardNote, setCardNote] = useState('');
  const [selectedRepId, setSelectedRepId] = useState<string>('');
  const [revealed, setRevealed] = useState(false);

  const dueCards = useMemo<Array<{ rep: Repertoire; card: RepertoireCard }>>(() => {
    const out: Array<{ rep: Repertoire; card: RepertoireCard }> = [];
    const now = new Date().toISOString();
    p.repertoires.forEach((rep) => {
      rep.cards.forEach((card) => {
        if (isCardDue(card, now)) out.push({ rep, card });
      });
    });
    return out;
  }, [p.repertoires]);

  const crossXp = useMemo(() => buildCrossRepertoireTranspositions(p.repertoires), [p.repertoires]);
  const activeDrill = dueCards[0] ?? null;
  const intervals = activeDrill ? previewFsrsIntervals(activeDrill.card.fsrs) : null;
  const targetRepId = p.repertoires.some((r) => r.id === selectedRepId) ? selectedRepId : p.repertoires[0]?.id ?? '';
  useEffect(() => { setRevealed(false); }, [activeDrill?.card.id]);

  return (
    <AnimatePresence>
      {p.open && (
        <motion.div role="dialog" aria-modal="true" aria-label="PGN Tree Studio" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm" onClick={p.onClose}>
          <motion.div initial={{ scale: 0.96, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.97, opacity: 0 }} className="surface-card flex max-h-[88vh] w-full max-w-3xl flex-col gap-3 overflow-hidden rounded-2xl p-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b pb-2.5" style={{ borderColor: 'var(--panel-border)' }}>
              <div>
                <div className="font-mono-num text-[8.5px] font-bold uppercase tracking-[0.2em]" style={{ color: 'var(--diff-best)' }}>INDEXEDDB · FSRS SPACED REPETITION · CROSS-FILE ⇄</div>
                <h2 className="font-editorial italic text-[22px] leading-tight">Repertoire Builder</h2>
              </div>
              <button onClick={p.onClose} className="ui-btn p-1.5" aria-label="Close"><X className="w-4 h-4" /></button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-1.5">
                <button onClick={() => setTab('reps')} className={`ui-btn font-mono-num ${tab === 'reps' ? 'active' : ''}`}><FolderKanban className="w-3 h-3" />REPERTOIRES ({p.repertoires.length})</button>
                <button onClick={() => { setTab('drill'); setRevealed(false); }} className={`ui-btn font-mono-num ${tab === 'drill' ? 'active-green' : ''}`}><Play className="w-3 h-3" />DUE DRILLS ({dueCards.length})</button>
                <button onClick={() => setTab('xp')} className={`ui-btn font-mono-num ${tab === 'xp' ? 'active-blue' : ''}`}><Link2 className="w-3 h-3" />⇄ TRANSP ({crossXp.length})</button>
              </div>
              <button onClick={p.onOpenPgnStudio} className="ui-btn active-gold font-mono-num"><Upload className="w-3 h-3" />IMPORT FROM PGN</button>
            </div>

            <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto">
              {tab === 'reps' && (
                <>
                  <div className="flex flex-wrap items-center gap-1.5 rounded-xl border p-2.5 font-mono-num text-[10px]" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)' }}>
                    <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="New repertoire name (e.g. Najdorf vs 6.Bg5)" className="flex-1 min-w-[180px] rounded border bg-transparent px-2 py-1 outline-none" style={{ borderColor: 'var(--panel-border)' }} />
                    <select value={newSide} onChange={(e) => setNewSide(e.target.value as Color)} className="ui-select">
                      <option value="w">White</option>
                      <option value="b">Black</option>
                    </select>
                    <button onClick={() => { if (!newName.trim()) return; p.onCreateRep(newName.trim(), newSide, ''); setNewName(''); }} className="ui-btn active-green"><Plus className="w-3 h-3" />CREATE</button>
                  </div>

                  {p.repertoires.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 rounded-xl border p-2.5 font-mono-num text-[10px]" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)' }}>
                      <span className="opacity-65">PIN CURRENT BOARD:</span>
                      <select value={targetRepId} onChange={(e) => setSelectedRepId(e.target.value)} className="ui-select">
                        {p.repertoires.map((r) => <option key={r.id} value={r.id}>{r.name} ({r.side === 'w' ? 'W' : 'B'})</option>)}
                      </select>
                      <input value={cardSan} onChange={(e) => setCardSan(e.target.value)} placeholder="Move SAN (e.g. Nf3)" className="w-32 rounded border bg-transparent px-2 py-1 outline-none" style={{ borderColor: 'var(--panel-border)' }} />
                      <input value={cardNote} onChange={(e) => setCardNote(e.target.value)} placeholder="Note (optional)" className="flex-1 min-w-[120px] rounded border bg-transparent px-2 py-1 outline-none" style={{ borderColor: 'var(--panel-border)' }} />
                      <button onClick={() => { if (!targetRepId || !cardSan.trim()) return; p.onAddCurrentCard(targetRepId, cardSan.trim(), cardNote.trim()); setCardSan(''); setCardNote(''); }} className="ui-btn active-gold">ADD CARD</button>
                    </div>
                  )}

                  {p.repertoires.length === 0 && <div className="py-8 text-center font-mono-num text-[10.5px] opacity-60">No repertoires yet. Create one above or extract cards directly from PGN Tree Studio.</div>}
                  {p.repertoires.map((rep) => {
                    const repDue = rep.cards.filter((c) => isCardDue(c)).length;
                    return (
                      <div key={rep.id} className="rounded-xl border p-3 flex flex-col gap-2" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)' }}>
                        <div className="flex items-center justify-between font-mono-num text-[10.5px]">
                          <span><strong>{rep.name}</strong> · {rep.side === 'w' ? 'WHITE' : 'BLACK'} · {rep.cards.length} cards · <span className="font-semibold" style={{ color: 'var(--gm-gold)' }}>{repDue} due</span></span>
                          <button onClick={() => p.onDeleteRep(rep.id)} className="ui-btn p-1" aria-label="Delete repertoire"><Trash2 className="w-3 h-3" style={{ color: 'var(--diff-yours)' }} /></button>
                        </div>
                        <div className="flex flex-col gap-1 max-h-40 overflow-y-auto">
                          {rep.cards.slice(0, 30).map((c) => (
                            <div key={c.id} className="flex items-center justify-between gap-2 rounded border px-2 py-1 font-mono-num text-[9.5px]" style={{ borderColor: 'var(--panel-border)' }}>
                              <button onClick={() => p.onLoadFen(c.fen, `${rep.name} — ${c.expectedSan}`)} className="flex-1 text-left truncate hover:underline cursor-pointer">
                                {c.promptLine.slice(-4).join(' ') || 'Start'} → <strong>{p.useGerman ? c.expectedSanDE : c.expectedSan}</strong>
                                {c.note && <span className="ml-2 opacity-60 italic">{c.note}</span>}
                              </button>
                              <span className="opacity-55">{c.fsrs.state.toUpperCase()}</span>
                              <button onClick={() => p.onDeleteCard(rep.id, c.id)} className="opacity-60 hover:opacity-100 cursor-pointer" aria-label="Delete card"><X className="w-3 h-3" /></button>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </>
              )}

              {tab === 'drill' && (
                activeDrill && intervals ? (
                  <div className="rounded-xl border p-4 flex flex-col gap-3 font-mono-num text-[11px]" style={{ borderColor: 'var(--diff-best)', background: 'var(--btn-bg)' }}>
                    <div className="flex items-center justify-between">
                      <span><strong>{activeDrill.rep.name}</strong> ({activeDrill.card.side === 'w' ? 'WHITE' : 'BLACK'}) · {dueCards.length} remaining</span>
                      <button onClick={() => p.onLoadFen(activeDrill.card.fen, `Drill: ${activeDrill.rep.name}`)} className="ui-btn active-blue">LOAD ON BOARD</button>
                    </div>
                    <div className="rounded-lg border p-2.5 text-[10.5px]" style={{ borderColor: 'var(--panel-border)', background: 'var(--panel-bg)' }}>
                      <div className="opacity-60 mb-1">Line so far:</div>
                      <div>{activeDrill.card.promptLine.join(' ') || 'Starting position'}</div>
                      <div className="mt-1.5 text-[8.5px] opacity-50 break-all">FEN: {activeDrill.card.fen}</div>
                    </div>
                    {!revealed ? (
                      <button onClick={() => setRevealed(true)} className="ui-btn active-gold py-2 self-center px-6">REVEAL EXPECTED MOVE</button>
                    ) : (
                      <div className="flex flex-col gap-3">
                        <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-center">
                          <div className="text-[9px] uppercase opacity-70">Expected Move</div>
                          <div className="font-editorial italic text-[28px] leading-tight" style={{ color: 'var(--diff-best)' }}>
                            {p.useGerman ? activeDrill.card.expectedSanDE : activeDrill.card.expectedSan}
                          </div>
                          {activeDrill.card.note && <div className="mt-1 text-[10px] opacity-80">{activeDrill.card.note}</div>}
                        </div>
                        <div className="grid grid-cols-4 gap-1.5">
                          {([[1, 'AGAIN', 'active-red'], [2, 'HARD', ''], [3, 'GOOD', 'active-green'], [4, 'EASY', 'active-blue']] as const).map(([rating, lbl, cls]) => (
                            <button key={rating} onClick={() => { p.onReviewCard(activeDrill.rep.id, activeDrill.card.id, rating); setRevealed(false); }} className={`ui-btn flex-col py-2 ${cls}`}>
                              <span className="font-bold">{lbl}</span>
                              <span className="text-[8.5px] opacity-70">{intervals[rating]}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="py-10 text-center font-mono-num text-[11px] opacity-65">All caught up! Zero repertoire cards are due right now.</div>
                )
              )}

              {tab === 'xp' && (
                crossXp.length === 0 ? (
                  <div className="py-8 text-center font-mono-num text-[10.5px] opacity-60">No shared transpositions across multiple repertoires yet.</div>
                ) : (
                  crossXp.map((x) => (
                    <div key={x.transpKey} className="rounded-xl border p-2.5 font-mono-num text-[10px]" style={{ borderColor: 'var(--compare-b)', background: 'var(--btn-bg)' }}>
                      <div className="text-[9px] opacity-60 break-all mb-1">⇄ {x.transpKey}</div>
                      <div className="flex flex-wrap gap-1.5">
                        {x.occurrences.map((o) => (
                          <span key={o.cardId} className="rounded border px-2 py-0.5" style={{ borderColor: 'var(--panel-border)' }}>
                            {o.repertoireName}: <strong>{o.expectedSan}</strong>
                          </span>
                        ))}
                      </div>
                    </div>
                  ))
                )
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function BatchAutopsyModal(p: {
  open: boolean;
  reports: BatchAutopsyReport[];
  activeReport: BatchAutopsyReport | null;
  scanning: boolean;
  onRunBatch: (label: string, rawMultiPgn: string) => void;
  onCreateFsrsDeck: (report: BatchAutopsyReport) => void;
  onSelectReport: (r: BatchAutopsyReport) => void;
  onDeleteReport: (id: string) => void;
  onLoadGamePgn: (pgn: string) => void;
  onStartGm: (gm: GmStudy) => void;
  onClose: () => void;
}) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [label, setLabel] = useState('Local PGN Pack');
  const [draft, setDraft] = useState('');
  const motifRows = useMemo(
    () => (p.activeReport ? Object.entries(p.activeReport.motifTotals).sort((a, b) => b[1] - a[1]) : []),
    [p.activeReport]
  );

  return (
    <AnimatePresence>
      {p.open && (
        <motion.div role="dialog" aria-modal="true" aria-label="PGN Tree Studio" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm" onClick={p.onClose}>
          <motion.div initial={{ scale: 0.96, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.97, opacity: 0 }} className="surface-card flex max-h-[88vh] w-full max-w-4xl flex-col gap-3 overflow-hidden rounded-2xl p-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <input
              ref={fileRef}
              type="file"
              accept=".pgn,.txt"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                setLabel(f.name.replace(/\.pgn$/i, ''));
                const r = new FileReader();
                r.onload = () => setDraft(String(r.result || ''));
                r.readAsText(f);
                e.target.value = '';
              }}
            />
            <div className="flex items-center justify-between border-b pb-2.5" style={{ borderColor: 'var(--panel-border)' }}>
              <div>
                <div className="font-mono-num text-[8.5px] font-bold uppercase tracking-[0.2em]" style={{ color: 'var(--diff-yours)' }}>OFFLINE MULTI-GAME .PGN SCANNER · ACPL · TIME TROUBLE</div>
                <h2 className="font-editorial italic text-[22px] leading-tight">Batch PGN Autopsy</h2>
              </div>
              <button onClick={p.onClose} className="ui-btn p-1.5" aria-label="Close"><X className="w-4 h-4" /></button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button onClick={() => { setLabel('Sample 3-Game Pack'); setDraft(SAMPLE_BATCH_PGN); p.onRunBatch('Sample 3-Game Pack', SAMPLE_BATCH_PGN); }} disabled={p.scanning} className="ui-btn active-gold font-mono-num"><Activity className="w-3 h-3" />RUN SAMPLE 3-GAME PACK</button>
              <button onClick={() => fileRef.current?.click()} className="ui-btn font-mono-num"><Upload className="w-3 h-3" />LOAD MULTI-GAME .PGN</button>
              <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Report name" className="rounded border bg-transparent px-2 py-1 font-mono-num text-[10px] outline-none" style={{ borderColor: 'var(--panel-border)' }} />
              <button onClick={() => p.onRunBatch(label, draft)} disabled={p.scanning || !draft.trim()} className="ui-btn active-red font-mono-num">{p.scanning ? 'SCANNING…' : 'SCAN ALL GAMES'}</button>
            </div>

            <textarea rows={3} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Paste multiple PGN games (separated by [Event ...] headers)…" className="w-full rounded-xl border bg-transparent p-2 font-mono-num text-[10px] outline-none" style={{ borderColor: 'var(--panel-border)' }} />

            <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto">
              {p.activeReport && (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono-num text-[10px]">
                    <div className="rounded-xl border p-2.5" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)' }}><div className="opacity-55 text-[8.5px]">GAMES / PLIES</div><div className="text-[16px] font-bold">{p.activeReport.totalGames} / {p.activeReport.totalPlies}</div></div>
                    <div className="rounded-xl border p-2.5" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)' }}><div className="opacity-65 text-[8.5px]">AVG ACPL</div><div className="text-[16px] font-bold" style={{ color: 'var(--accent)' }}>{p.activeReport.avgAcpl}</div></div>
                    <div className="rounded-xl border p-2.5" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)' }}><div className="opacity-65 text-[8.5px]">TIME TROUBLE (≤60s)</div><div className="text-[16px] font-bold" style={{ color: 'var(--diff-yours)' }}>{p.activeReport.timeTroubleBlunders}</div></div>
                    <div className="rounded-xl border p-2.5" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)' }}><div className="opacity-55 text-[8.5px]">OPEN / MID / END</div><div className="text-[13px] font-bold">{p.activeReport.phaseTotals.opening} / {p.activeReport.phaseTotals.middlegame} / {p.activeReport.phaseTotals.endgame}</div></div>
                  </div>
                  {motifRows.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(p.activeReport.turningPoints?.length ?? 0) > 0 && (
                        <button
                          onClick={() => p.activeReport && p.onCreateFsrsDeck(p.activeReport)}
                          className="ui-btn active-green font-mono-num"
                        >
                          <FolderKanban className="w-3 h-3" />CREATE FSRS DRILL DECK ({p.activeReport.turningPoints?.length ?? 0})
                        </button>
                      )}
                      {motifRows.map(([motif, cnt]) => {
                        const fix = getGmStudyForMotif(motif);
                        return (
                          <button key={motif} onClick={() => p.onStartGm(fix)} className="ui-btn active-gold font-mono-num">
                            {motif}: {cnt}× → FIX ({fix.title})
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Phase 1: Clock vs Eval Buckets + Tilt Diagnostics */}
                  {((p.activeReport.clockBuckets?.some((b) => b.moves > 0)) || p.activeReport.tilt) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono-num text-[9.5px]">
                      {p.activeReport.clockBuckets && p.activeReport.clockBuckets.some((b) => b.moves > 0) && (
                        <div className="rounded-xl border p-2.5" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)' }}>
                          <div className="text-[8.5px] font-bold uppercase opacity-65 mb-1.5">CLOCK VS ACCURACY BUCKETS</div>
                          <div className="flex flex-col gap-1">
                            {p.activeReport.clockBuckets.map((b) => (
                              <div key={b.id} className="grid grid-cols-[95px_1fr_72px] items-center gap-2">
                                <span className="font-semibold">{b.label}</span>
                                <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--panel-border)' }}>
                                  <div
                                    className="h-full rounded-full"
                                    style={{
                                      width: `${Math.min(100, b.blunderRate)}%`,
                                      background: b.id === 'fast' ? 'var(--diff-yours)' : b.id === 'normal' ? 'var(--accent)' : 'var(--diff-best)'
                                    }}
                                  />
                                </div>
                                <span className="text-right opacity-80">{b.moves}m · {b.avgCpLoss}cp</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                      {p.activeReport.tilt && (
                        <div
                          className="rounded-xl border p-2.5 flex flex-col justify-between"
                          style={{
                            borderColor: p.activeReport.tilt.flagged ? 'var(--diff-yours)' : 'var(--panel-border)',
                            background: p.activeReport.tilt.flagged ? 'var(--diff-yours-soft)' : 'var(--btn-bg)'
                          }}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-[8.5px] font-bold uppercase opacity-75">SESSION / TILT RADAR</span>
                            <span className="font-bold" style={{ color: p.activeReport.tilt.flagged ? 'var(--diff-yours)' : 'var(--diff-best)' }}>
                              {p.activeReport.tilt.flagged ? `TILT +${p.activeReport.tilt.tiltSpikeCp} CP` : 'STABLE'}
                            </span>
                          </div>
                          <div className="grid grid-cols-3 gap-1.5 mt-1.5 text-center">
                            <div className="rounded border py-1" style={{ borderColor: 'var(--panel-border)' }}>
                              <div className="text-[7.5px] opacity-60">AFTER WIN</div>
                              <div className="font-bold">{p.activeReport.tilt.afterWinAcpl ?? '—'}</div>
                            </div>
                            <div className="rounded border py-1" style={{ borderColor: 'var(--panel-border)' }}>
                              <div className="text-[7.5px] opacity-60">AFTER DRAW</div>
                              <div className="font-bold">{p.activeReport.tilt.afterDrawAcpl ?? '—'}</div>
                            </div>
                            <div className="rounded border py-1" style={{ borderColor: 'var(--panel-border)' }}>
                              <div className="text-[7.5px] opacity-60">AFTER LOSS</div>
                              <div className="font-bold" style={{ color: p.activeReport.tilt.flagged ? 'var(--diff-yours)' : undefined }}>
                                {p.activeReport.tilt.afterLossAcpl ?? '—'}
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {p.activeReport.criticalBlitz && p.activeReport.criticalBlitz.length > 0 && (
                    <div className="rounded-xl border p-2.5 font-mono-num text-[9.5px]" style={{ borderColor: 'var(--diff-yours)', background: 'var(--diff-yours-soft)' }}>
                      <div className="text-[8.5px] font-bold uppercase mb-1" style={{ color: 'var(--diff-yours)' }}>
                        CRITICAL-MOMENT BLITZING (&lt;5s ON KEY MOVES)
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {p.activeReport.criticalBlitz.map((cb, idx) => (
                          <span key={idx} className="rounded border px-2 py-0.5" style={{ borderColor: 'var(--panel-border)', background: 'var(--panel-bg)' }}>
                            {cb.gameTitle} p{cb.ply}: <strong>{cb.san}</strong> ({cb.timeSpentSec}s) → best <strong>{cb.bestSan}</strong> (−{cb.cpLoss}cp)
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                  <div className="flex flex-col gap-1">
                    {p.activeReport.games.map((g) => (
                      <div key={g.gameIndex} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 font-mono-num text-[9.5px]" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)' }}>
                        <span className="min-w-0 flex-1 truncate">
                          <strong>#{g.gameIndex} {g.title}</strong> ({g.result}) · {g.structureLabel} · {g.endgameTag} · ACPL <strong>{g.acpl}</strong>
                          {g.timeTroubleBlunders > 0 && <span className="ml-1.5 font-semibold" style={{ color: 'var(--diff-yours)' }}>⏱ {g.timeTroubleBlunders}</span>}
                          {g.worstSwing && <span className="ml-1.5 opacity-70">Worst: ply {g.worstSwing.ply} {g.worstSwing.san} ({g.worstSwing.motif})</span>}
                        </span>
                        <button onClick={() => p.onLoadGamePgn(g.pgn)} className="ui-btn active-blue">OPEN IN PGN STUDIO</button>
                      </div>
                    ))}
                  </div>
                </>
              )}
              {p.reports.length > 0 && (
                <div className="border-t pt-2 flex flex-col gap-1" style={{ borderColor: 'var(--panel-border)' }}>
                  <div className="font-mono-num text-[8.5px] opacity-60 uppercase">Saved Batch Reports</div>
                  {p.reports.map((r) => (
                    <div key={r.id} className="flex items-center justify-between rounded border px-2 py-1 font-mono-num text-[9.5px]" style={{ borderColor: 'var(--panel-border)' }}>
                      <button onClick={() => p.onSelectReport(r)} className="flex-1 text-left cursor-pointer hover:underline">{r.label} ({r.totalGames} games, avg ACPL {r.avgAcpl})</button>
                      <button onClick={() => p.onDeleteReport(r.id)} className="ui-btn p-1" aria-label="Delete report"><Trash2 className="w-3 h-3" style={{ color: 'var(--diff-yours)' }} /></button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function PatternExplorerModal(p: {
  open: boolean;
  currentPattern: PatternSignature;
  pgnLibrary: PgnSummary[];
  onStartGm: (gm: GmStudy) => void;
  onLoadPgnSummary: (s: PgnSummary) => void;
  onDeletePgnSummary: (id: string) => void;
  onClose: () => void;
}) {
  const [structFilter, setStructFilter] = useState<'all' | PawnStructureId>('all');
  const [endgameFilter, setEndgameFilter] = useState('all');
  const gmIndex = useMemo(() => getGmPatternIndex(), []);
  const options = useMemo(() => getAllStructureOptions(), []);

  const filteredGm = useMemo(
    () =>
      gmIndex.filter(
        (e) =>
          (structFilter === 'all' || e.structures.includes(structFilter)) &&
          (endgameFilter === 'all' || e.endgameTag === endgameFilter)
      ),
    [gmIndex, structFilter, endgameFilter]
  );

  const filteredLib = useMemo(
    () =>
      p.pgnLibrary.filter(
        (s) =>
          (structFilter === 'all' || s.structureId === structFilter) &&
          (endgameFilter === 'all' || s.endgameTag === endgameFilter)
      ),
    [p.pgnLibrary, structFilter, endgameFilter]
  );

  const endgameTags = useMemo(() => {
    const set = new Set<string>();
    gmIndex.forEach((e) => set.add(e.endgameTag));
    p.pgnLibrary.forEach((s) => set.add(s.endgameTag));
    return Array.from(set).sort();
  }, [gmIndex, p.pgnLibrary]);

  return (
    <AnimatePresence>
      {p.open && (
        <motion.div role="dialog" aria-modal="true" aria-label="PGN Tree Studio" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm" onClick={p.onClose}>
          <motion.div initial={{ scale: 0.96, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.97, opacity: 0 }} className="surface-card flex max-h-[86vh] w-full max-w-4xl flex-col gap-3 overflow-hidden rounded-2xl p-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b pb-2.5" style={{ borderColor: 'var(--panel-border)' }}>
              <div>
                <div className="font-mono-num text-[8.5px] font-bold uppercase tracking-[0.2em]" style={{ color: 'var(--accent)' }}>PAWN-STRUCTURE &amp; ENDGAME MATERIAL INDEX</div>
                <h2 className="font-editorial italic text-[22px] leading-tight">Pattern Explorer</h2>
              </div>
              <button onClick={p.onClose} className="ui-btn p-1.5" aria-label="Close"><X className="w-4 h-4" /></button>
            </div>

            <div className="rounded-xl border p-3 font-mono-num text-[10px]" style={{ borderColor: 'var(--accent)', background: 'var(--accent-soft)' }}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span><strong>LIVE BOARD:</strong> {p.currentPattern.structureLabel} · {p.currentPattern.endgameTag} ({p.currentPattern.materialKey})</span>
                <button onClick={() => setStructFilter(p.currentPattern.structureId)} className="ui-btn active">MATCH THIS STRUCTURE</button>
              </div>
              <ul className="mt-1.5 space-y-0.5 text-[10px] opacity-85">
                {p.currentPattern.structurePlans.map((pl) => <li key={pl}>• {pl}</li>)}
              </ul>
              <div className="mt-1 text-[8.5px] opacity-60 break-all">{p.currentPattern.pawnHash}</div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 font-mono-num text-[9.5px]">
              <select value={structFilter} onChange={(e) => setStructFilter(e.target.value as 'all' | PawnStructureId)} className="ui-select">
                <option value="all">All Pawn Structures</option>
                {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
              </select>
              <select value={endgameFilter} onChange={(e) => setEndgameFilter(e.target.value)} className="ui-select">
                <option value="all">All Endgame Signatures</option>
                {endgameTags.map((tg) => <option key={tg} value={tg}>{tg}</option>)}
              </select>
              <span className="opacity-65">{filteredGm.length} GM studies · {filteredLib.length} saved PGNs</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 overflow-y-auto pr-1">
              {filteredGm.map((e) => (
                <button key={e.study.id} onClick={() => { p.onStartGm(e.study); p.onClose(); }} className="rounded-xl border p-2.5 text-left transition hover:border-amber-400 cursor-pointer" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)' }}>
                  <div className="flex items-center gap-1 font-mono-num text-[8px] font-bold uppercase" style={{ color: 'var(--gm-gold)' }}><BookOpen className="w-2.5 h-2.5" />{e.primaryLabel}</div>
                  <div className="mt-0.5 text-[12px] font-semibold">{e.study.title}</div>
                  <div className="text-[9.5px] opacity-65">{e.endgameTag} · {e.study.year}</div>
                </button>
              ))}
              {filteredLib.map((s) => (
                <div key={s.id} className="rounded-xl border p-2.5 flex flex-col justify-between gap-1" style={{ borderColor: 'var(--compare-b)', background: 'var(--btn-bg)' }}>
                  <button onClick={() => { p.onLoadPgnSummary(s); p.onClose(); }} className="text-left cursor-pointer">
                    <div className="flex items-center gap-1 font-mono-num text-[8px] font-bold uppercase" style={{ color: 'var(--compare-b)' }}><Layers className="w-2.5 h-2.5" />{s.structureLabel}</div>
                    <div className="mt-0.5 text-[12px] font-semibold">{s.title}</div>
                    <div className="text-[9.5px] opacity-65">{s.endgameTag} · {s.plyCount} plies</div>
                  </button>
                  <button onClick={() => p.onDeletePgnSummary(s.id)} className="ui-btn self-end p-1" aria-label="Remove from library"><Trash2 className="w-2.5 h-2.5" style={{ color: 'var(--diff-yours)' }} /></button>
                </div>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function LessonRecorderModal(p: {
  open: boolean;
  treeCanvasRef: React.MutableRefObject<HTMLCanvasElement | null>;
  studyTitle: string;
  currentPly: number;
  currentFen: string;
  boardMarks: BoardMark[];
  treeMarks: TreeMark[];
  onJumpKeyframe: (kf: LessonKeyframe) => void;
  onRecordingChange?: (rec: boolean) => void;
  onNotify: (msg: string) => void;
  onClose: () => void;
}) {
  const [micOn, setMicOn] = useState(true);
  const [recording, setRecording] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [noteDraft, setNoteDraft] = useState('');
  const [keyframes, setKeyframes] = useState<LessonKeyframe[]>([]);
  const mrRef = useRef<MediaRecorder | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startTsRef = useRef(0);

  useEffect(() => {
    if (!recording) return;
    const t = window.setInterval(() => setElapsedMs(Date.now() - startTsRef.current), 250);
    return () => window.clearInterval(t);
  }, [recording]);

  useEffect(() => {
    return () => {
      if (mrRef.current && mrRef.current.state !== 'inactive') {
        try { mrRef.current.stop(); } catch { /* ignore */ }
      }
      micStreamRef.current?.getTracks().forEach((tr) => tr.stop());
    };
  }, []);

  const pinKeyframe = () => {
    const kf: LessonKeyframe = {
      id: nextLabId('kf'),
      atMs: recording ? Date.now() - startTsRef.current : 0,
      ply: p.currentPly,
      fen: p.currentFen,
      note: noteDraft.trim() || `Ply ${p.currentPly}`,
      boardMarks: [...p.boardMarks],
      treeMarks: [...p.treeMarks]
    };
    setKeyframes((prev) => [...prev, kf]);
    setNoteDraft('');
    p.onNotify('PINNED LESSON KEYFRAME');
  };

  const startRec = async () => {
    const cv = p.treeCanvasRef.current;
    if (!cv || typeof MediaRecorder === 'undefined') {
      p.onNotify('SWITCH TO SPLIT OR TREE VIEW TO RECORD');
      return;
    }
    const videoStream = cv.captureStream(30);
    let combined = videoStream;
    if (micOn && typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
      try {
        const mic = await navigator.mediaDevices.getUserMedia({ audio: true });
        micStreamRef.current = mic;
        combined = new MediaStream([...videoStream.getVideoTracks(), ...mic.getAudioTracks()]);
      } catch {
        p.onNotify('MIC DENIED — RECORDING VIDEO ONLY');
      }
    }
    const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
      ? 'video/webm;codecs=vp9,opus'
      : MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : MediaRecorder.isTypeSupported('video/webm')
          ? 'video/webm'
          : '';
    chunksRef.current = [];
    const mr = new MediaRecorder(
      combined,
      mime ? { mimeType: mime, videoBitsPerSecond: 6000000 } : { videoBitsPerSecond: 6000000 }
    );
    mr.ondataavailable = (ev) => { if (ev.data.size > 0) chunksRef.current.push(ev.data); };
    mr.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: mime || 'video/webm' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${p.studyTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'variation-lesson'}.webm`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      micStreamRef.current?.getTracks().forEach((tr) => tr.stop());
      micStreamRef.current = null;
      mrRef.current = null;
      setRecording(false);
      p.onRecordingChange?.(false);
      p.onNotify('SAVED LOCAL LESSON .WEBM');
    };
    mrRef.current = mr;
    startTsRef.current = Date.now();
    setElapsedMs(0);
    mr.start(250);
    setRecording(true);
    p.onRecordingChange?.(true);
    p.onNotify('RECORDING LESSON (LOCAL)');
  };

  const stopRec = () => {
    if (mrRef.current && mrRef.current.state !== 'inactive') mrRef.current.stop();
  };

  const exportTimeline = () => {
    const payload = { version: 1, title: p.studyTitle, durationMs: elapsedMs, createdAt: new Date().toISOString(), keyframes };
    const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${p.studyTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'variation-lesson'}.chronos-lesson.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    p.onNotify('EXPORTED LESSON TIMELINE JSON');
  };

  return (
    <AnimatePresence>
      {p.open && (
        <motion.div role="dialog" aria-modal="true" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" onClick={p.onClose}>
          <motion.div initial={{ scale: 0.96, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.97, opacity: 0 }} className="surface-card flex max-h-[84vh] w-full max-w-2xl flex-col gap-3 rounded-2xl p-4 shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b pb-2.5" style={{ borderColor: 'var(--panel-border)' }}>
              <div>
                <div className="font-mono-num text-[8.5px] font-bold uppercase tracking-[0.2em]" style={{ color: 'var(--diff-yours)' }}>100% LOCAL MEDIARECORDER · MIC + CANVAS2D · SYNCED KEYFRAMES</div>
                <h2 className="font-editorial italic text-[22px] leading-tight">Narrated Lesson Recorder</h2>
              </div>
              <button onClick={p.onClose} className="ui-btn p-1.5" aria-label="Close"><X className="w-4 h-4" /></button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 font-mono-num text-[10px]" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)' }}>
              <div className="flex items-center gap-2">
                <button onClick={() => setMicOn((v) => !v)} className={`ui-btn ${micOn ? 'active-green' : ''}`}>{micOn ? 'MIC ON' : 'VIDEO ONLY'}</button>
                <span className="font-bold text-[12px]">{formatClock(elapsedMs / 1000)}</span>
                {recording && <span className="inline-flex items-center gap-1 font-bold" style={{ color: 'var(--diff-yours)' }}><CircleDot className="w-3 h-3 animate-pulse" />REC</span>}
              </div>
              <div className="flex gap-1.5">
                {!recording ? (
                  <button onClick={startRec} className="ui-btn active-red"><Video className="w-3 h-3" />START RECORDING</button>
                ) : (
                  <button onClick={stopRec} className="ui-btn active-gold"><Square className="w-3 h-3" />STOP &amp; SAVE .WEBM</button>
                )}
              </div>
            </div>

            <div className="flex gap-1.5 font-mono-num text-[10px]">
              <input value={noteDraft} onChange={(e) => setNoteDraft(e.target.value)} placeholder="Keyframe caption (e.g. Key sacrifice idea)…" className="flex-1 rounded border bg-transparent px-2.5 py-1.5 outline-none" style={{ borderColor: 'var(--panel-border)' }} />
              <button onClick={pinKeyframe} className="ui-btn active-blue"><Plus className="w-3 h-3" />PIN KEYFRAME</button>
              <button onClick={exportTimeline} disabled={keyframes.length === 0} className="ui-btn"><Download className="w-3 h-3" />.JSON</button>
            </div>

            <div className="flex flex-col gap-1.5 overflow-y-auto max-h-60">
              {keyframes.length === 0 && <div className="py-6 text-center font-mono-num text-[10px] opacity-60">Pin keyframes at any ply to capture board + tree drawings and jump straight back during review or narration.</div>}
              {keyframes.map((kf) => (
                <div key={kf.id} className="flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 font-mono-num text-[9.5px]" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)' }}>
                  <button onClick={() => { p.onJumpKeyframe(kf); p.onClose(); }} className="flex-1 text-left cursor-pointer hover:underline">
                    <strong>[{formatClock(kf.atMs / 1000)}]</strong> Ply {kf.ply} — {kf.note} ({kf.boardMarks.length}B / {kf.treeMarks.length}T marks)
                  </button>
                  <button onClick={() => setKeyframes((prev) => prev.filter((x) => x.id !== kf.id))} className="ui-btn p-1" aria-label="Delete keyframe"><Trash2 className="w-3 h-3" style={{ color: 'var(--diff-yours)' }} /></button>
                </div>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function OpeningExplorerModal(p: {
  open: boolean;
  currentFen: string;
  useGerman: boolean;
  pgnLibrary: PgnSummary[];
  onLoadFen: (fen: string) => void;
  onAddMoveToRepertoire: (fen: string, mv: ExplorerMoveStat) => void;
  onSeedSampleLibrary: () => void;
  onClose: () => void;
}) {
  const [cursorFen, setCursorFen] = useState(p.currentFen);
  const [historyFens, setHistoryFens] = useState<string[]>([]);
  const [customPgn, setCustomPgn] = useState('');

  useEffect(() => {
    if (p.open) {
      setCursorFen(p.currentFen);
      setHistoryFens([]);
    }
  }, [p.open, p.currentFen]);

  const index = useMemo(() => {
    if (customPgn.trim()) return buildPersonalExplorerIndex([customPgn]);
    return buildExplorerIndexFromLibrary(p.pgnLibrary);
  }, [p.pgnLibrary, customPgn]);

  const stats = useMemo(() => queryPersonalExplorer(index, cursorFen), [index, cursorFen]);
  const startStats = useMemo(
    () => queryPersonalExplorer(index, 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'),
    [index]
  );

  const stepInto = (mv: ExplorerMoveStat) => {
    setHistoryFens((prev) => [...prev, cursorFen]);
    setCursorFen(mv.nextFen);
  };

  const stepBack = () => {
    setHistoryFens((prev) => {
      if (!prev.length) return prev;
      setCursorFen(prev[prev.length - 1]);
      return prev.slice(0, -1);
    });
  };

  return (
    <AnimatePresence>
      {p.open && (
        <motion.div role="dialog" aria-modal="true" aria-label="Personal Opening Explorer" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm" onClick={p.onClose}>
          <motion.div initial={{ scale: 0.96, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.97, opacity: 0 }} className="surface-card flex max-h-[86vh] w-full max-w-4xl flex-col gap-3 overflow-hidden rounded-2xl p-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b pb-2.5" style={{ borderColor: 'var(--panel-border)' }}>
              <div>
                <div className="font-mono-num text-[8.5px] font-bold uppercase tracking-[0.2em]" style={{ color: 'var(--compare-b)' }}>
                  PERSONAL W/D/L STATS · INDEXEDDB PGN LIBRARY · O(1) TREE LOOKUP
                </div>
                <h2 className="font-editorial italic text-[22px] leading-tight">Personal Opening Explorer</h2>
              </div>
              <button onClick={p.onClose} className="ui-btn p-1.5" aria-label="Close"><X className="w-4 h-4" /></button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 font-mono-num text-[9.5px]">
              <button onClick={() => { setHistoryFens([]); setCursorFen('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'); }} className="ui-btn active-blue">START POS ({startStats.totalGames})</button>
              <button onClick={() => { setHistoryFens([]); setCursorFen(p.currentFen); }} className="ui-btn">LIVE BOARD</button>
              <button onClick={stepBack} disabled={!historyFens.length} className="ui-btn">← BACK</button>
              <button onClick={() => { p.onLoadFen(cursorFen); p.onClose(); }} className="ui-btn active-gold">LOAD ON BOARD</button>
              {p.pgnLibrary.length === 0 && (
                <button onClick={p.onSeedSampleLibrary} className="ui-btn active-green"><Database className="w-3 h-3" />SEED SAMPLE 3 GAMES</button>
              )}
            </div>

            <textarea
              rows={2}
              value={customPgn}
              onChange={(e) => setCustomPgn(e.target.value)}
              placeholder={`Optional: paste multi-game PGN to explore ad-hoc (leave blank to query your ${p.pgnLibrary.length} saved library games)…`}
              className="w-full rounded-xl border bg-transparent p-2 font-mono-num text-[9.5px] outline-none"
              style={{ borderColor: 'var(--panel-border)' }}
            />

            <div className="rounded-xl border px-3 py-2 font-mono-num text-[9.5px] flex flex-wrap items-center justify-between gap-2" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)' }}>
              <span className="truncate max-w-[60%] opacity-75">{cursorFen}</span>
              <span>
                <strong>{stats.totalGames}</strong> games ·{' '}
                <span style={{ color: 'var(--diff-best)' }}>W {stats.wins}</span> · D {stats.draws} ·{' '}
                <span style={{ color: 'var(--diff-yours)' }}>L {stats.losses}</span>
              </span>
            </div>

            <div className="flex flex-col gap-1.5 overflow-y-auto flex-1 pr-1">
              {stats.moves.length === 0 ? (
                <div className="py-10 text-center font-mono-num text-[10.5px] opacity-65">
                  No games in your {customPgn.trim() ? 'pasted PGN' : 'IndexedDB library'} reach this exact FEN yet.
                  <br />Try <strong>START POS</strong> or <strong>SEED SAMPLE 3 GAMES</strong>.
                </div>
              ) : (
                stats.moves.map((mv) => {
                  const wPct = Math.round((mv.wins / Math.max(1, mv.games)) * 100);
                  const dPct = Math.round((mv.draws / Math.max(1, mv.games)) * 100);
                  const lPct = Math.max(0, 100 - wPct - dPct);
                  return (
                    <div key={mv.sanEN} className="grid grid-cols-[74px_60px_1fr_58px_68px_auto] items-center gap-2 rounded-xl border px-3 py-2 font-mono-num text-[10px]" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)' }}>
                      <button onClick={() => stepInto(mv)} className="text-left font-bold hover:underline cursor-pointer" style={{ color: 'var(--accent)' }}>
                        {p.useGerman ? mv.sanDE : mv.sanEN}
                      </button>
                      <span className="opacity-75">{mv.games}×</span>
                      <div className="flex h-2.5 w-full overflow-hidden rounded-full border" style={{ borderColor: 'var(--panel-border)' }} title={`W ${wPct}% · D ${dPct}% · L ${lPct}%`}>
                        <div style={{ width: `${wPct}%`, background: 'var(--diff-best)' }} />
                        <div style={{ width: `${dPct}%`, background: '#94A3B8' }} />
                        <div style={{ width: `${lPct}%`, background: 'var(--diff-yours)' }} />
                      </div>
                      <span className="text-right font-bold">{mv.scorePct}%</span>
                      <span className="text-right text-[9px] opacity-65">{mv.avgTimeSec !== null ? `${mv.avgTimeSec}s` : '—'}</span>
                      <button onClick={() => p.onAddMoveToRepertoire(cursorFen, mv)} className="ui-btn active-green px-2 py-0.5 text-[8.5px]">+ REP</button>
                    </div>
                  );
                })
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function StockfishModal(p: {
  open: boolean;
  snapshot: StockfishEvalSnapshot;
  workerUrl: string;
  targetDepth: number;
  onChangeWorkerUrl: (url: string) => void;
  onChangeDepth: (d: number) => void;
  onAnalyze: () => void;
  onStop: () => void;
  onPlayUciMove: (uci: string) => void;
  onClose: () => void;
}) {
  return (
    <AnimatePresence>
      {p.open && (
        <motion.div role="dialog" aria-modal="true" aria-label="Stockfish WASM Engine" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm" onClick={p.onClose}>
          <motion.div initial={{ scale: 0.96, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.97, opacity: 0 }} className="surface-card flex max-h-[84vh] w-full max-w-2xl flex-col gap-3 rounded-2xl p-4 shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b pb-2.5" style={{ borderColor: 'var(--panel-border)' }}>
              <div>
                <div className="font-mono-num text-[8.5px] font-bold uppercase tracking-[0.2em]" style={{ color: 'var(--accent)' }}>
                  OPTIONAL LOCAL UCI WEB WORKER · MULTI-PV 3 · $0 OFFLINE
                </div>
                <h2 className="font-editorial italic text-[22px] leading-tight">Stockfish WASM Engine</h2>
              </div>
              <button onClick={p.onClose} className="ui-btn p-1.5" aria-label="Close"><X className="w-4 h-4" /></button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 font-mono-num text-[9.5px]">
              <input
                value={p.workerUrl}
                onChange={(e) => p.onChangeWorkerUrl(e.target.value)}
                placeholder="/stockfish/stockfish.js"
                className="flex-1 rounded border bg-transparent px-2.5 py-1.5 outline-none"
                style={{ borderColor: 'var(--panel-border)' }}
              />
              <select value={p.targetDepth} onChange={(e) => p.onChangeDepth(Number(e.target.value))} className="ui-select">
                {[12, 16, 18, 20, 22].map((d) => <option key={d} value={d}>Depth {d}</option>)}
              </select>
              {p.snapshot.status === 'analyzing' ? (
                <button onClick={p.onStop} className="ui-btn active-red"><Square className="w-3 h-3" />STOP</button>
              ) : (
                <button onClick={p.onAnalyze} className="ui-btn active-gold"><Cpu className="w-3 h-3" />ANALYZE</button>
              )}
            </div>

            <div className="rounded-xl border px-3 py-2 font-mono-num text-[9.5px] flex items-center justify-between" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)' }}>
              <span>
                STATUS: <strong style={{ color: p.snapshot.status === 'unavailable' ? 'var(--diff-yours)' : p.snapshot.status === 'analyzing' ? 'var(--accent)' : 'var(--diff-best)' }}>{p.snapshot.status.toUpperCase()}</strong> · {p.snapshot.sourceLabel}
              </span>
              <span>Depth {p.snapshot.depth}</span>
            </div>

            {p.snapshot.error && (
              <div className="rounded-xl border p-3 font-mono-num text-[9.5px] leading-relaxed" style={{ borderColor: 'var(--gm-gold)', background: 'var(--gm-gold-soft)' }}>
                <strong>{p.snapshot.error}</strong>
                <div className="mt-1 opacity-80">
                  To enable deep Stockfish WASM locally, place <code>stockfish.js</code> + <code>stockfish.wasm</code> inside <code>public/stockfish/</code> and click <strong>ANALYZE</strong>. Otherwise the studio seamlessly stays on its zero-latency built-in Alpha-Beta engine.
                </div>
              </div>
            )}

            <div className="flex flex-col gap-1.5 overflow-y-auto max-h-60">
              {p.snapshot.lines.map((ln) => {
                const scoreTxt = ln.scoreMate !== null ? `${ln.scoreMate > 0 ? '+' : ''}M${ln.scoreMate}` : `${((ln.scoreCp ?? 0) / 100).toFixed(2)}`;
                return (
                  <div key={ln.multipv} className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2 font-mono-num text-[10px]" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)' }}>
                    <div className="min-w-0 flex-1">
                      <span className="mr-2 font-bold" style={{ color: 'var(--accent)' }}>#{ln.multipv} ({scoreTxt})</span>
                      <span className="opacity-85">{ln.pvSan.join(' ') || ln.pvUci.slice(0, 6).join(' ')}</span>
                    </div>
                    {ln.pvUci[0] && (
                      <button onClick={() => { p.onPlayUciMove(ln.pvUci[0]); p.onClose(); }} className="ui-btn active-blue px-2 py-0.5 text-[8.5px]">PLAY</button>
                    )}
                  </div>
                );
              })}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
