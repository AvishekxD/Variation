'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig } from 'framer-motion';
import {
  Activity, ArrowUpDown, BookOpen, Brain, ChevronLeft, ChevronRight, Compass, Cpu, Download, Edit3,
  FileText, FolderKanban, GitBranch, GitMerge, Layers, LayoutGrid, Link2, ListChecks, Pause, Play,
  Printer, RotateCw, Share2, ShieldAlert, Sparkles, SunMoon, Target, Undo2, Video, X
} from 'lucide-react';
import {
  BOT_PROFILES, getBotProfile, getLaneHex, KOTOV_COLORS, PIECE_VAL, PRESETS, STANDARD_FEN, TREE_DIRS
} from '@/config/constants';
import { GM_THEATER_GAMES } from '@/data/gmTheater';
import {
  analyzeColorComplex, analyzeEndgameGeometry, analyzeNullMoveThreats, detectTacticalHints, explainMove
} from '@/engine/analyzers';
import {
  alphaBeta, applyMove, cloneState, evalPositionCP, expectedPointsFromCp,
  formatMoveNotation, formatScore, generateLegalMoves, gradeMove, isInCheck, parseFEN,
  parsePGNSequence, parseSANMove, pickBotMove, stateToFEN, wdlFromCp, wdlToPercents
} from '@/engine/chessEngine';
import {
  buildClassicImageTree, buildEngineTree, buildForcedChainRoot, collectPath,
  computeMultiLaneLayout, computeTreeLayout, spliceExpandedIntoLayout, transpositionKey
} from '@/engine/treeBuilder';
import { aggregateBatchReport, buildFsrsDeckFromTurningPoints } from '@/engine/batchAutopsy';
import { evaluateCalcLine } from '@/engine/calculation';
import { createInitialFsrsState, isCardDue, scheduleFsrs } from '@/engine/fsrs';
import { classifyPattern } from '@/engine/patternIndex';
import {
  collectPathToNode, convertHistoryToPgnGame, extractRepertoireCardsFromPgn,
  parsePgnGame, serializePgnGame, splitMultiPgn
} from '@/engine/pgnTree';
import { createIdleStockfishSnapshot, StockfishSession, uciMoveToSan } from '@/engine/stockfishBridge';
import { buildPrintableBoardSvg, buildPrintableTreeSvg, buildStandaloneStudyHtml } from '@/lib/exporters';
import { decodeShareHash, encodeShareHash, extractArrowChains } from '@/lib/share';
import { SoundEngine } from '@/lib/sound';
import {
  idbDeleteBatchReport, idbDeletePgnSummary, idbDeleteRepertoire,
  idbLoadBatchReports, idbLoadPgnLibrary, idbLoadRepertoires, idbLoadScans,
  idbSaveBatchReport, idbSavePgnSummary, idbSaveRepertoire, idbSaveScan
} from '@/lib/storage';
import { ChessboardPane } from '@/components/board/ChessboardPane';
import { DecisionTreeCanvas } from '@/components/tree/DecisionTreeCanvas';
import { StudioHeader } from '@/components/studio/StudioHeader';
import { WhiteboardBar } from '@/components/studio/WhiteboardBar';
import { Compare2Bar, Compare3Bar, KotovBar } from '@/components/studio/CompareBars';
import {
  AutopsyModal, BoardEditorModal, type CmdAction, CommandPaletteModal,
  PrintSheetModal, ShareLinkModal, TheaterModal
} from '@/components/modals/StudioModals';
import {
  BatchAutopsyModal, CalcTrainerModal, LessonRecorderModal, OpeningExplorerModal,
  PatternExplorerModal, PgnStudioModal, RepertoireModal, StockfishModal
} from '@/components/modals/LabModals';
import {
  GameFetcherModal, OpponentDossierModal, PracticalityModal, RepertoireAuditModal
} from '@/components/modals/Phase2Modals';
import { CoachHubModal, ProHubModal } from '@/components/modals/Phase3Modals';
import { createWorkspaceBackup, installCuratedPack, parseWorkspaceBackup } from '@/engine/coachTools';
import type {
  AutopsyScan, BatchAutopsyReport, BlindfoldMode, BoardMark, BoardMatrix,
  CalcLineInput, CalcLineResult, CastlingRights, ChessState, Color,
  Compare3StatRow, CuratedOpeningPack, DrawTool, ExplorerMoveStat, FsrsRating, FullScanPoint, GmStudy, HistoryItem,
  KotovCandidate, KotovGradedCandidate, LayoutMode, LessonKeyframe, Move,
  PgnGame, PgnNode, PgnSummary, PieceType, PrintBrandConfig, Repertoire,
  SquareCoord, StockfishEvalSnapshot, TreeDir, TreeExportApi, TreeLayoutResult, TreeMark, TreeNode
} from '@/types/chess';

let uidSeq = 1;
const makeUid = (p: string) => `${p}_${Date.now().toString(36)}_${uidSeq++}`;

// Copy safely even inside sandboxed iframes
function copyTextSafe(text: string): void {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
  } else {
    fallbackCopy(text);
  }
}
function fallbackCopy(text: string): void {
  if (typeof document === 'undefined') return;
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand('copy'); } catch { /* ignore */ }
  document.body.removeChild(ta);
}

// Strict legality check for Board Editor positions (Bug #2.4)
function validateEditorBoard(board: BoardMatrix, turn: Color): string {
  let wKings = 0;
  let bKings = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      if (p.type === 'k') { if (p.color === 'w') wKings++; else bKings++; }
      if (p.type === 'p' && (r === 0 || r === 7)) return 'Pawns cannot stand on rank 1 or rank 8.';
    }
  }
  if (wKings !== 1 || bKings !== 1) return 'Board must contain exactly one White King and one Black King.';
  const enemy: Color = turn === 'w' ? 'b' : 'w';
  if (isInCheck(board, enemy)) return `Side not to move (${enemy === 'w' ? 'White' : 'Black'}) cannot already be in check.`;
  return '';
}

// Self-contained IndexedDB delete helper (safe regardless of Part 1 exports)
async function deleteScanById(id: string): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  await new Promise<void>((res) => {
    try {
      const req = indexedDB.open('chronos-tree-autopsy-v1', 1);
      req.onsuccess = () => {
        try {
          const tx = req.result.transaction('scans', 'readwrite');
          tx.objectStore('scans').delete(id);
          tx.oncomplete = () => res();
          tx.onerror = () => res();
        } catch { res(); }
      };
      req.onerror = () => res();
    } catch { res(); }
  });
}

class StudioErrorBoundary extends React.Component<{ children: React.ReactNode }, { err: Error | null }> {
  constructor(p: { children: React.ReactNode }) { super(p); this.state = { err: null }; }
  static getDerivedStateFromError(err: Error) { return { err }; }
  render() {
    if (this.state.err) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-zinc-950 text-zinc-100 font-mono text-xs">
          <div className="max-w-md border border-red-500/40 rounded-xl p-5 bg-zinc-900">
            <div className="text-red-400 font-bold mb-2">VARIATION RUNTIME ERROR</div>
            <div className="opacity-80 mb-3">{this.state.err.message}</div>
            <button onClick={() => this.setState({ err: null })} className="px-3 py-1.5 rounded bg-zinc-100 text-zinc-900 font-bold">Retry</button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function ChronosStudioInner() {
  const soundRef = useRef<SoundEngine | null>(null);
  if (!soundRef.current && typeof window !== 'undefined') soundRef.current = new SoundEngine();
  const exportApiRef = useRef<TreeExportApi | null>(null);
  const treeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const bundleInputRef = useRef<HTMLInputElement | null>(null);
  const toastRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [isDark, setIsDark] = useState(true);
  const [layoutMode, setLayoutMode] = useState<LayoutMode>('split');
  const [leftW, setLeftW] = useState(392);
  const [presetKey, setPresetKey] = useState<string>('classic');
  const [studyTitle, setStudyTitle] = useState('Classic Diagram (1. g4+)');
  const [baseState, setBaseState] = useState<ChessState>(() => parseFEN(PRESETS.classic.fen));
  const [gameState, setGameState] = useState<ChessState>(() => parseFEN(PRESETS.classic.fen));
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [flipped, setFlipped] = useState(false);

  const [botId, setBotId] = useState('off');
  const [useImageTree, setUseImageTree] = useState(true);
  const [useGerman, setUseGerman] = useState(false);
  const [useVintageScore, setUseVintageScore] = useState(false);
  const [depth, setDepth] = useState(3);
  const [breadth, setBreadth] = useState(3);
  const [animSpeed, setAnimSpeed] = useState(1);
  const [pulsesOn, setPulsesOn] = useState(true);
  const [xrayOn, setXrayOn] = useState(true);
  const [heatmapOn, setHeatmapOn] = useState(false);
  const [threatOn, setThreatOn] = useState(false);
  const [focusedThreatIdx, setFocusedThreatIdx] = useState(0);
  const [endgameOn, setEndgameOn] = useState(false);
  const [mobilityOn, setMobilityOn] = useState(false);
  const [mobilitySq, setMobilitySq] = useState<SquareCoord | null>(null);
  const [colorComplexOn, setColorComplexOn] = useState(false);
  const [transpositionsOn, setTranspositionsOn] = useState(true);
  const [radarMode, setRadarMode] = useState(false);
  const [sfxOn, setSfxOn] = useState(false);
  const [treeDir, setTreeDir] = useState<TreeDir>('right');

  const [compareMode, setCompareMode] = useState(false);
  const [compare3Mode, setCompare3Mode] = useState(false);
  const [compareA, setCompareA] = useState('gm_tal');
  const [compareB, setCompareB] = useState('gm_carlsen');
  const [compareC, setCompareC] = useState('gm_fischer');
  const [diffMode, setDiffMode] = useState(false);
  const [diffIdx, setDiffIdx] = useState<number | null>(null);

  const [kotovMode, setKotovMode] = useState(false);
  const [kotovCandidates, setKotovCandidates] = useState<KotovCandidate[]>([]);
  const [kotovRevealed, setKotovRevealed] = useState(false);
  const [kotovShowBest, setKotovShowBest] = useState(true);

  const [drawBarOpen, setDrawBarOpen] = useState(false);
  const [drawTool, setDrawTool] = useState<DrawTool>('none');
  const [drawColor, setDrawColor] = useState('#F5A623');
  const [drawSize, setDrawSize] = useState(4.5);
  const [drawStamp, setDrawStamp] = useState('PIN');
  const [keyframeOnly, setKeyframeOnly] = useState(true);
  const [boardMarks, setBoardMarks] = useState<BoardMark[]>([]);
  const [treeMarks, setTreeMarks] = useState<TreeMark[]>([]);
  const markHistoryRef = useRef<Array<{ boardMarks: BoardMark[]; treeMarks: TreeMark[] }>>([]);
  const [pendingBoardText, setPendingBoardText] = useState<{ r: number; c: number; pctX: number; pctY: number; customX: number; customY: number } | null>(null);
  const [pendingTreeText, setPendingTreeText] = useState<{ wx: number; wy: number; sx: number; sy: number } | null>(null);
  const [ghostPlayChain, setGhostPlayChain] = useState<BoardMark[] | null>(null);

  const [hoveredNode, setHoveredNode] = useState<TreeNode | null>(null);
  const [expandedEntry, setExpandedEntry] = useState<{ key: string; layout: TreeLayoutResult } | null>(null);
  const [expandingNodeId, setExpandingNodeId] = useState<number | null>(null);
  const [waveKey, setWaveKey] = useState(0);
  const [fitKey, setFitKey] = useState(0);

  const [showTheater, setShowTheater] = useState(false);
  const [gmTheme, setGmTheme] = useState('All');
  const [activeGm, setActiveGm] = useState<GmStudy | null>(null);
  const [gmPly, setGmPly] = useState(0);
  const [gmPlaying, setGmPlaying] = useState(false);
  const [gmSolvedPly, setGmSolvedPly] = useState<number | null>(null);
  const [gmFeedback, setGmFeedback] = useState('');
  const [gmTripleMeta, setGmTripleMeta] = useState<TreeLayoutResult | null>(null);

  const [showAutopsy, setShowAutopsy] = useState(false);
  const [autopsyTab, setAutopsyTab] = useState<'scan' | 'autopsy'>('scan');
  const [storageKind, setStorageKind] = useState('Session');
  const [savedScans, setSavedScans] = useState<AutopsyScan[]>([]);
  const [activeScan, setActiveScan] = useState<AutopsyScan | null>(null);
  const [autopsyPgn, setAutopsyPgn] = useState('');

  const [showEditor, setShowEditor] = useState(false);
  const [editorBoard, setEditorBoard] = useState<BoardMatrix>(() => cloneState(parseFEN(PRESETS.classic.fen)).board);
  const [editorTurn, setEditorTurn] = useState<Color>('w');
  const [editorCastling, setEditorCastling] = useState<CastlingRights>({ wk: true, wq: true, bk: true, bq: true });
  const [editorBrush, setEditorBrush] = useState<{ color: Color; type: PieceType } | 'erase'>({ color: 'w', type: 'q' });
  const [editorError, setEditorError] = useState('');
  const [shareUrlBox, setShareUrlBox] = useState('');

  const [showExport, setShowExport] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showLab, setShowLab] = useState(false);
  const [showPrintSheet, setShowPrintSheet] = useState(false);
  const [printSubtitle, setPrintSubtitle] = useState('');
  const [printBrand, setPrintBrand] = useState<PrintBrandConfig>({
    studioName: 'Variation · Plygraph',
    subtitle: 'Solo Study Sheet',
    accentHex: '#B4781E',
    footerNote: ''
  });
  const [showPgnStudio, setShowPgnStudio] = useState(false);
  const [pgnDraft, setPgnDraft] = useState('');
  const [pgnGames, setPgnGames] = useState<PgnGame[]>([]);
  const [pgnActiveIdx, setPgnActiveIdx] = useState(0);
  const [pgnActiveNode, setPgnActiveNode] = useState<PgnNode | null>(null);
  const [pgnLibrary, setPgnLibrary] = useState<PgnSummary[]>([]);

  const [showCalcTrainer, setShowCalcTrainer] = useState(false);
  const [blindfoldMode, setBlindfoldMode] = useState<BlindfoldMode>('off');
  const [frozenBoardState, setFrozenBoardState] = useState<ChessState | null>(null);
  const [calcLines, setCalcLines] = useState<CalcLineInput[]>([
    { id: 'cl_1', label: 'Line 1', rawMoves: '', claimedEval: '', note: '' }
  ]);
  const [calcResults, setCalcResults] = useState<CalcLineResult[] | null>(null);

  const [showRepertoire, setShowRepertoire] = useState(false);
  const [repertoires, setRepertoires] = useState<Repertoire[]>([]);
  const [showOpeningExplorer, setShowOpeningExplorer] = useState(false);
  const [showStockfish, setShowStockfish] = useState(false);
  const [showRepAudit, setShowRepAudit] = useState(false);
  const [showPracticality, setShowPracticality] = useState(false);
  const [showDossier, setShowDossier] = useState(false);
  const [dossierSeed, setDossierSeed] = useState<{ player: string; pgn: string }>({ player: '', pgn: '' });
  const [showGameFetcher, setShowGameFetcher] = useState(false);
  const [showProHub, setShowProHub] = useState(false);
  const [showCoachHub, setShowCoachHub] = useState(false);
  const [sfWorkerUrl, setSfWorkerUrl] = useState('/stockfish/stockfish.js');
  const [sfDepth, setSfDepth] = useState(16);
  const [sfSnap, setSfSnap] = useState<StockfishEvalSnapshot>(() => createIdleStockfishSnapshot());
  const sfSessionRef = useRef<StockfishSession | null>(null);

  useEffect(() => {
    return () => {
      sfSessionRef.current?.dispose();
      sfSessionRef.current = null;
    };
  }, []);

  const [showBatchAutopsy, setShowBatchAutopsy] = useState(false);
  const [batchReports, setBatchReports] = useState<BatchAutopsyReport[]>([]);
  const [activeBatchReport, setActiveBatchReport] = useState<BatchAutopsyReport | null>(null);
  const [batchScanning, setBatchScanning] = useState(false);

  const [showPatternExplorer, setShowPatternExplorer] = useState(false);
  const [showLessonRecorder, setShowLessonRecorder] = useState(false);
  const [lessonRecording, setLessonRecording] = useState(false);

  const [showCmd, setShowCmd] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');
  const [cmdIdx, setCmdIdx] = useState(0);
  const [toast, setToast] = useState('');

  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastRef.current) clearTimeout(toastRef.current);
    toastRef.current = setTimeout(() => setToast(''), 2300);
  }, []);

  useEffect(() => () => { if (toastRef.current) clearTimeout(toastRef.current); }, []);

  const currentPly = history.length;
  const activeProfile = useMemo(() => getBotProfile(botId), [botId]);

  useEffect(() => {
    if (soundRef.current) soundRef.current.enabled = sfxOn;
  }, [sfxOn]);

  // Hydrate IndexedDB Autopsy scans & #chronos= URL share link on mount
  useEffect(() => {
    idbLoadScans().then(({ kind, items }) => { setStorageKind(kind); setSavedScans(items); });
    idbLoadRepertoires().then(({ items }) => setRepertoires(items));
    idbLoadBatchReports().then(({ items }) => {
      setBatchReports(items);
      if (items[0]) setActiveBatchReport(items[0]);
    });
    idbLoadPgnLibrary().then(({ items }) => setPgnLibrary(items));
    if (typeof window !== 'undefined' && window.location.hash.startsWith('#chronos=')) {
      try {
        const data = decodeShareHash(window.location.hash.slice('#chronos='.length));
        if (data?.fen) {
          const st = parseFEN(data.fen);
          setBaseState(cloneState(st));
          setGameState(st);
          setHistory([]);
          setUseImageTree(false);
          if (data.title) setStudyTitle(data.title);
          if (data.persona) setBotId(data.persona);
          if (data.treeDir) setTreeDir(data.treeDir as TreeDir);
          if (typeof data.isDark === 'boolean') setIsDark(data.isDark);
          if (Array.isArray(data.boardMarks)) setBoardMarks(data.boardMarks);
          if (Array.isArray(data.treeMarks)) setTreeMarks(data.treeMarks);
          notify('HYDRATED SHARED CHALK-TALK LINK');
        }
      } catch { /* ignore invalid hash */ }
    } else if (typeof window !== 'undefined' && window.location.search) {
      try {
        const sp = new URLSearchParams(window.location.search);
        const gmId = sp.get('gm');
        const mindId = sp.get('mind');
        const labKey = sp.get('lab');
        const fenParam = sp.get('fen');
        if (fenParam) {
          const st = parseFEN(fenParam);
          setBaseState(cloneState(st));
          setGameState(st);
          setHistory([]);
          setUseImageTree(false);
          setActiveGm(null);
          setStudyTitle('Imported Position');
          notify('LOADED POSITION FROM URL');
        }
        if (gmId) {
          const found = GM_THEATER_GAMES.find((g) => g.id === gmId);
          if (found) {
            const st = parseFEN(found.startFen);
            setBaseState(cloneState(st));
            setGameState(st);
            setHistory([]);
            setUseImageTree(false);
            setActiveGm(found);
            setGmPly(0);
            setGmPlaying(false);
            setGmSolvedPly(null);
            setGmFeedback('');
            setStudyTitle(found.title);
            setBoardMarks([]);
            setTreeMarks([]);
            notify(`LOADED: ${found.title.toUpperCase()}`);
          }
        }
        if (mindId && BOT_PROFILES.some((b) => b.id === mindId)) {
          setBotId(mindId);
          setUseImageTree(false);
          notify(`MIND: ${getBotProfile(mindId).label.toUpperCase()}`);
        }
        if (labKey === 'explorer') setShowOpeningExplorer(true);
        else if (labKey === 'autopsy') setShowBatchAutopsy(true);
        else if (labKey === 'dossier') setShowDossier(true);
        else if (labKey === 'rep') setShowRepertoire(true);
        else if (labKey === 'pgn') setShowPgnStudio(true);
        else if (labKey === 'calc') setShowCalcTrainer(true);
        else if (labKey === 'pattern') setShowPatternExplorer(true);
        else if (labKey === 'audit') setShowRepAudit(true);
        else if (labKey === 'practicality') setShowPracticality(true);
        else if (labKey === 'fetch') setShowGameFetcher(true);
        else if (labKey === 'pro') setShowProHub(true);
        else if (labKey === 'coach') setShowCoachHub(true);
        else if (labKey === 'stockfish') setShowStockfish(true);
      } catch { /* ignore malformed query */ }
    }
  }, [notify]);

  // Keyed expansion state prevents 1-frame stale flashes when FEN or mode changes (Bug #1.4 / #N.4)
  const layoutKey = `${stateToFEN(gameState)}|${botId}|${depth}|${breadth}|${compareMode ? 1 : 0}|${compare3Mode ? 1 : 0}|${compareA}|${compareB}|${compareC}|${diffMode ? 1 : 0}|${diffIdx ?? ''}|${kotovMode ? 1 : 0}|${kotovRevealed ? 1 : 0}|${gmTripleMeta ? 1 : 0}|${useImageTree ? 1 : 0}`;
  useEffect(() => {
    setExpandedEntry(null);
    setFocusedThreatIdx(0);
    setKotovCandidates([]);
    setKotovRevealed(false);
  }, [gameState]);

  useEffect(() => {
    if (!mobilityOn) return;
    if (mobilitySq && gameState.board[mobilitySq.r]?.[mobilitySq.c]) return;
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { if (gameState.board[r][c]?.type === 'b') { setMobilitySq({ r, c }); return; } }
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { if (gameState.board[r][c]?.type === 'n' || gameState.board[r][c]?.type === 'q') { setMobilitySq({ r, c }); return; } }
  }, [mobilityOn, mobilitySq, gameState]);

  const activeDecision = useMemo(() => (activeGm ? activeGm.decisions.find((d) => d.ply === gmPly) ?? null : null), [activeGm, gmPly]);
  const decisionPending = Boolean(activeDecision && gmSolvedPly !== activeDecision.ply);
  const hideSpoilers = radarMode || decisionPending || (kotovMode && !kotovRevealed);
  const activeArrowChains = useMemo(() => extractArrowChains(boardMarks, currentPly), [boardMarks, currentPly]);

  const addBoardMark = useCallback((m: BoardMark) => { markHistoryRef.current.push({ boardMarks, treeMarks }); setBoardMarks((prev) => [...prev, m]); }, [boardMarks, treeMarks]);
  const addTreeMark = useCallback((m: TreeMark) => { markHistoryRef.current.push({ boardMarks, treeMarks }); setTreeMarks((prev) => [...prev, m]); }, [boardMarks, treeMarks]);
  const deleteBoardMark = useCallback((id: string) => { markHistoryRef.current.push({ boardMarks, treeMarks }); setBoardMarks((prev) => prev.filter((m) => m.id !== id)); notify('DELETED MARK'); }, [boardMarks, treeMarks, notify]);
  const deleteTreeMark = useCallback((id: string) => { markHistoryRef.current.push({ boardMarks, treeMarks }); setTreeMarks((prev) => prev.filter((m) => m.id !== id)); notify('DELETED MARK'); }, [boardMarks, treeMarks, notify]);
  const updateBoardMark = useCallback((id: string, patch: Partial<BoardMark>) => { markHistoryRef.current.push({ boardMarks, treeMarks }); setBoardMarks((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m))); }, [boardMarks, treeMarks]);
  const updateTreeMark = useCallback((id: string, patch: Partial<TreeMark>) => { markHistoryRef.current.push({ boardMarks, treeMarks }); setTreeMarks((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m))); }, [boardMarks, treeMarks]);
  const undoMark = useCallback(() => {
    const last = markHistoryRef.current.pop();
    if (!last) return;
    setBoardMarks(last.boardMarks);
    setTreeMarks(last.treeMarks);
  }, []);

  // Build Tree Layout with deduplicated lane colors across 2-Way & 3-Way Compare (Bug #2.9)
  const baseTreeMeta = useMemo<TreeLayoutResult>(() => {
    if (gmTripleMeta) return gmTripleMeta;
    if (kotovMode && kotovRevealed && kotovCandidates.length > 0) {
      const cfgs = kotovCandidates.map((cand, i) => ({
        root: buildForcedChainRoot(gameState, cand.move, `kotov_${i}`, 3),
        label: `C${i + 1}: ${useGerman ? cand.sanDE : cand.sanEN}`,
        lane: `kotov_${i}`
      }));
      if (kotovShowBest) {
        const bestMv = pickBotMove(gameState, getBotProfile('elo_2600'));
        if (bestMv) {
          const sanB = formatMoveNotation(gameState, bestMv, applyMove(gameState, bestMv), useGerman);
          cfgs.push({ root: buildForcedChainRoot(gameState, bestMv, 'diff_best', 3), label: `★ ENGINE #1: ${sanB}`, lane: 'diff_best' });
        }
      }
      return computeMultiLaneLayout(cfgs);
    }
    if (diffMode && history.length > 0) {
      const idx = diffIdx !== null ? Math.min(history.length - 1, diffIdx) : history.length - 1;
      const item = history[idx];
      const bestMv = pickBotMove(item.prevState, getBotProfile('elo_2600')) || item.move;
      return computeMultiLaneLayout([
        { root: buildForcedChainRoot(item.prevState, item.move, 'diff_yours', 4), label: `▲ YOUR MOVE: ${useGerman ? item.sanDE : item.sanEN}`, lane: 'diff_yours' },
        { root: buildForcedChainRoot(item.prevState, bestMv, 'diff_best', 4), label: `▼ BEST LINE: ${formatMoveNotation(item.prevState, bestMv, applyMove(item.prevState, bestMv), useGerman)}`, lane: 'diff_best' }
      ]);
    }
    if (compare3Mode) {
      const usedHex = new Set<string>();
      const fallbackLanes = ['tal', 'carlsen', 'fischer', 'elo_2600', 'elo_1400', 'elo_800'];
      const picks = [compareA, compareB, compareC].map(getBotProfile);
      const cfgs = picks.map((pf, i) => {
        let lane = pf.lane;
        if (usedHex.has(getLaneHex(lane, isDark))) {
          lane = fallbackLanes.find((fl) => !usedHex.has(getLaneHex(fl, isDark))) ?? 'tal';
        }
        usedHex.add(getLaneHex(lane, isDark));
        return {
          root: buildEngineTree(gameState, Math.min(3, depth), Math.min(3, pf.breadth), null, null, lane, pf.bias, pf.treeNoise),
          label: `${['▲', '●', '▼'][i]} ${pf.label.toUpperCase()}`,
          lane
        };
      });
      return computeMultiLaneLayout(cfgs);
    }
    if (compareMode) {
      const pA = getBotProfile(compareA);
      const pB = getBotProfile(compareB);
      let lB = pB.lane;
      if (getLaneHex(pA.lane, isDark) === getLaneHex(lB, isDark)) lB = pA.lane === 'carlsen' ? 'tal' : 'carlsen';
      return computeMultiLaneLayout([
        { root: buildEngineTree(gameState, Math.min(3, depth), pA.breadth, null, null, pA.lane, pA.bias, pA.treeNoise), label: `▲ ${pA.label.toUpperCase()}`, lane: pA.lane },
        { root: buildEngineTree(gameState, Math.min(3, depth), pB.breadth, null, null, lB, pB.bias, pB.treeNoise), label: `▼ ${pB.label.toUpperCase()}`, lane: lB }
      ]);
    }
    if (useImageTree && presetKey === 'classic' && history.length === 0) return computeTreeLayout(buildClassicImageTree(gameState));
    const last = history[history.length - 1];
    return computeTreeLayout(buildEngineTree(gameState, depth, breadth, last?.move ?? null, last?.prevState ?? null, activeProfile.lane, activeProfile.bias, activeProfile.treeNoise));
  }, [gmTripleMeta, kotovMode, kotovRevealed, kotovCandidates, kotovShowBest, diffMode, diffIdx, history, compare3Mode, compareMode, compareA, compareB, compareC, isDark, gameState, depth, breadth, useImageTree, presetKey, activeProfile, useGerman]);

  const treeMeta = expandedEntry?.key === layoutKey ? expandedEntry.layout : baseTreeMeta;

  const compare3Stats = useMemo<Compare3StatRow[] | null>(() => {
    if (!compare3Mode || !baseTreeMeta.lanes || baseTreeMeta.lanes.length < 3) return null;
    const profiles = [compareA, compareB, compareC].map(getBotProfile);
    const rows = baseTreeMeta.lanes.map((ln, i) => {
      const pv = ln.root.children.find((c) => c.isPV) || ln.root.children[0];
      const mv = pv?.move;
      const isSac = Boolean(mv?.capture && PIECE_VAL[mv.capture] < PIECE_VAL[mv.piece]);
      const sharp = Math.round((pv?.sharpness ?? 0) * 100);
      const isChk = Boolean(pv?.isCheck);
      const aggScore = (isSac ? 3 : 0) + (isChk ? 2 : 0) + (mv?.capture ? 1 : 0) + (mv?.piece === 'q' || mv?.piece === 'n' ? 1 : 0);
      const solidScore = (mv?.castle ? 3 : 0) + (!isSac ? 2 : 0) + (mv?.piece === 'p' ? 1 : 0) + (100 - sharp) * 0.02;
      return {
        idx: i, profile: profiles[i], lane: ln.lane,
        san: pv ? (useGerman ? pv.sanDE : pv.sanEN) : '—',
        scoreCP: pv ? pv.scoreCP : ln.root.scoreCP,
        matePly: pv?.matePly ?? null,
        isSac, isChk, sharp, aggScore, solidScore, tags: [] as string[]
      };
    });
    const maxAgg = Math.max(...rows.map((r) => r.aggScore));
    const maxSolid = Math.max(...rows.map((r) => r.solidScore));
    const maxSharp = Math.max(...rows.map((r) => r.sharp));
    return rows.map((r) => ({
      ...r,
      tags: [
        r.aggScore === maxAgg && maxAgg > 0 ? 'MOST AGGRESSIVE' : null,
        r.solidScore === maxSolid ? 'MOST SOLID' : null,
        r.sharp === maxSharp && maxSharp >= 30 ? 'SHARPEST' : null
      ].filter((x): x is string => Boolean(x))
    }));
  }, [compare3Mode, baseTreeMeta, compareA, compareB, compareC, useGerman]);

  const kotovGrades = useMemo<KotovGradedCandidate[]>(() => {
    if (!kotovMode || !kotovRevealed || kotovCandidates.length === 0) return [];
    const bestMv = pickBotMove(gameState, getBotProfile('elo_2600'));
    const bestCP = bestMv ? alphaBeta(applyMove(gameState, bestMv), 2, -Infinity, Infinity, 5) : evalPositionCP(gameState);
    return kotovCandidates.map((c, i) => {
      const sc = alphaBeta(applyMove(gameState, c.move), 2, -Infinity, Infinity, 5);
      const isTop = Boolean(bestMv && bestMv.fromR === c.move.fromR && bestMv.fromC === c.move.fromC && bestMv.toR === c.move.toR && bestMv.toC === c.move.toC);
      return { ...c, label: `C${i + 1}`, scoreCP: sc, grade: gradeMove(bestCP, sc, gameState.turn, isTop) };
    });
  }, [kotovMode, kotovRevealed, kotovCandidates, gameState]);

  const threatInfo = useMemo(() => (threatOn && !hideSpoilers ? analyzeNullMoveThreats(hoveredNode?.state || gameState) : null), [threatOn, hideSpoilers, hoveredNode, gameState]);
  const endgameGeo = useMemo(() => (endgameOn && !hideSpoilers ? analyzeEndgameGeometry(hoveredNode?.state || gameState) : null), [endgameOn, hideSpoilers, hoveredNode, gameState]);
  const coach = useMemo(() => {
    if (hoveredNode?.parent?.state && hoveredNode.move) return explainMove(hoveredNode.parent.state, hoveredNode.move);
    const last = history[history.length - 1];
    if (last?.prevState && last.move) return explainMove(last.prevState, last.move);
    return null;
  }, [hoveredNode, history]);

  const selectPersonaMind = useCallback((id: string) => {
    setBotId(id);
    const pf = getBotProfile(id);
    setDepth(pf.depth);
    setBreadth(pf.breadth);
    if (useImageTree) setUseImageTree(false);
    setWaveKey((w) => w + 1);
    notify(`MIND: ${pf.label.toUpperCase()}`);
  }, [useImageTree, notify]);

  const pinKotovCandidate = useCallback((mv: Move) => {
    setKotovCandidates((prev) => {
      if (prev.some((c) => c.move.fromR === mv.fromR && c.move.fromC === mv.fromC && c.move.toR === mv.toR && c.move.toC === mv.toC)) {
        notify('CANDIDATE ALREADY PINNED');
        return prev;
      }
      if (prev.length >= 4) { notify('MAX 4 CANDIDATES'); return prev; }
      const nxt = applyMove(gameState, mv);
      const item: KotovCandidate = {
        id: makeUid('k'),
        move: mv,
        sanEN: formatMoveNotation(gameState, mv, nxt, false),
        sanDE: formatMoveNotation(gameState, mv, nxt, true),
        color: KOTOV_COLORS[prev.length % KOTOV_COLORS.length]
      };
      notify(`PINNED C${prev.length + 1}: ${item.sanEN}`);
      return [...prev, item];
    });
  }, [gameState, notify]);

  // Move commit with matching depth-2 move grading (Bug #2.12)
  const commitMove = useCallback((mv: Move) => {
    soundRef.current?.unlock();
    const prev = cloneState(gameState);
    const nxt = applyMove(prev, mv);
    const legal = generateLegalMoves(prev);
    const sanEN = formatMoveNotation(prev, mv, nxt, false, legal);
    const sanDE = formatMoveNotation(prev, mv, nxt, true, legal);

    if (activeGm && activeDecision && decisionPending) {
      const gmMv = parseSANMove(prev, activeGm.moves[gmPly]);
      const bestMv = pickBotMove(prev, getBotProfile('elo_2600')) || gmMv || mv;
      setGmSolvedPly(activeDecision.ply);
      setGmFeedback(
        gmMv && sanEN.replace(/[+#]/g, '') === formatMoveNotation(prev, gmMv, applyMove(prev, gmMv), false).replace(/[+#]/g, '')
          ? `Exact match! ${activeDecision.gmNote}`
          : `You played ${sanEN} — GM chose ${activeGm.moves[gmPly]}. ${activeDecision.gmNote}`
      );
      setGmTripleMeta(computeMultiLaneLayout([
        { root: buildForcedChainRoot(prev, mv, 'diff_yours', 3), label: `▲ YOUR MOVE: ${sanEN}`, lane: 'diff_yours' },
        ...(gmMv ? [{ root: buildForcedChainRoot(prev, gmMv, 'gm_move', 3), label: `● GM PLAYED: ${activeGm.moves[gmPly]}`, lane: 'gm_move' }] : []),
        { root: buildForcedChainRoot(prev, bestMv, 'diff_best', 3), label: `▼ ENGINE BEST: ${formatMoveNotation(prev, bestMv, applyMove(prev, bestMv), false)}`, lane: 'diff_best' }
      ]));
      setWaveKey((k) => k + 1);
      return;
    }

    const bestMv = pickBotMove(prev, getBotProfile('elo_2600')) || mv;
    const bestCP = alphaBeta(applyMove(prev, bestMv), 2, -Infinity, Infinity, 5);
    const playedCP = alphaBeta(nxt, 2, -Infinity, Infinity, 5);
    const isTop = bestMv.fromR === mv.fromR && bestMv.fromC === mv.fromC && bestMv.toR === mv.toR && bestMv.toC === mv.toC;
    const grade = gradeMove(bestCP, playedCP, prev.turn, isTop);

    setHistory((h) => [...h, { prevState: prev, state: nxt, move: mv, sanEN, sanDE, grade }]);
    setGameState(nxt);
    setUseImageTree(false);
    setHoveredNode(null);
    setDiffMode(false);
    setDiffIdx(null);
    setGmTripleMeta(null);
    soundRef.current?.playMove(Boolean(mv.capture), isInCheck(nxt.board, nxt.turn));
    setWaveKey((w) => w + 1);
  }, [gameState, activeGm, activeDecision, decisionPending, gmPly]);

  // Exits GM Theater cleanly if jumping off-script (Bug #2.10)
  const handleJumpNode = useCallback((node: TreeNode) => {
    if (!node || node.depth === 0) return;
    if (node.pseudo) { notify('Classic refutation branch — previewed on board'); return; }
    const chain = collectPath(node).slice(1);
    let cur = cloneState(gameState);
    const added: HistoryItem[] = [];
    for (const st of chain) {
      if (!st.move) break;
      const nxt = applyMove(cur, st.move);
      added.push({ prevState: cur, state: nxt, move: st.move, sanEN: st.sanEN, sanDE: st.sanDE });
      cur = nxt;
    }
    if (!added.length) return;
    const exited = Boolean(activeGm);
    if (exited) { setActiveGm(null); setGmPlaying(false); }
    setHistory((h) => [...h, ...added]);
    setGameState(cur);
    setUseImageTree(false);
    setHoveredNode(null);
    setDiffMode(false);
    setDiffIdx(null);
    setCompareMode(false);
    setCompare3Mode(false);
    setGmTripleMeta(null);
    soundRef.current?.playMove(node.isCapture, node.isCheck);
    notify(exited ? `EXITED THEATER → ${useGerman ? node.sanDE : node.sanEN}` : `LEAPT TO ${useGerman ? node.sanDE : node.sanEN}`);
  }, [gameState, activeGm, useGerman, notify]);

  const handleExpandNode = useCallback((node: TreeNode) => {
    const src = expandedEntry?.key === layoutKey ? expandedEntry.layout : baseTreeMeta;
    if (!src || node.depth === 0) return;
    setExpandingNodeId(node.id);
    setTimeout(() => {
      const next = spliceExpandedIntoLayout(src, node.id, 2, 3);
      if (next) {
        setHoveredNode(null);
        setExpandedEntry({ key: layoutKey, layout: next });
        notify(`EXPANDED ${useGerman ? node.sanDE : node.sanEN}`);
      }
      setExpandingNodeId(null);
    }, 60);
  }, [expandedEntry, layoutKey, baseTreeMeta, useGerman, notify]);

  const handleUndo = useCallback(() => {
    if (!history.length) return;
    const prev = history.slice(0, -1);
    setHistory(prev);
    setGameState(prev.length ? cloneState(prev[prev.length - 1].state) : cloneState(baseState));
    setUseImageTree(presetKey === 'classic' && prev.length === 0);
    setDiffMode(false);
    setDiffIdx(null);
    setGmTripleMeta(null);
  }, [history, baseState, presetKey]);

  const loadPreset = useCallback((key: string) => {
    const st = parseFEN(PRESETS[key].fen);
    setPresetKey(key);
    setStudyTitle(PRESETS[key].name);
    setBaseState(cloneState(st));
    setGameState(st);
    setHistory([]);
    setUseImageTree(key === 'classic');
    setActiveGm(null);
    setGmTripleMeta(null);
    setGmPlaying(false);
    setCompareMode(false);
    setCompare3Mode(false);
    setKotovMode(false);
    setDiffMode(false);
    setDiffIdx(null);
    setMobilitySq(null);
    setBlindfoldMode('off');
    setFrozenBoardState(null);
    setBoardMarks([]);
    setTreeMarks([]);
    setWaveKey((k) => k + 1);
  }, []);

  const startGmStudy = useCallback((gm: GmStudy) => {
    const st = parseFEN(gm.startFen);
    setActiveGm(gm);
    setGmPly(0);
    setGmSolvedPly(null);
    setGmFeedback('');
    setGmTripleMeta(null);
    setGmPlaying(false);
    setStudyTitle(gm.title);
    setBaseState(cloneState(st));
    setGameState(st);
    setHistory([]);
    setUseImageTree(false);
    setCompareMode(false);
    setCompare3Mode(false);
    setKotovMode(false);
    setDiffMode(false);
    setDiffIdx(null);
    setBlindfoldMode('off');
    setFrozenBoardState(null);
    setShowTheater(false);
    notify(`THEATER: ${gm.title.toUpperCase()}`);
  }, [notify]);

  const stepGmToPly = useCallback((gm: GmStudy, ply: number) => {
    const target = Math.max(0, Math.min(gm.moves.length, ply));
    let cur = parseFEN(gm.startFen);
    const h: HistoryItem[] = [];
    for (let i = 0; i < target; i++) {
      const mv = parseSANMove(cur, gm.moves[i]);
      if (!mv) break;
      const nxt = applyMove(cur, mv);
      h.push({ prevState: cloneState(cur), state: nxt, move: mv, sanEN: formatMoveNotation(cur, mv, nxt, false), sanDE: formatMoveNotation(cur, mv, nxt, true) });
      cur = nxt;
    }
    setGmPly(h.length);
    setHistory(h);
    setGameState(cur);
    setGmTripleMeta(null);
    setGmFeedback('');
  }, []);

  useEffect(() => {
    if (!gmPlaying || !activeGm || decisionPending) {
      if (decisionPending && gmPlaying) setGmPlaying(false);
      return;
    }
    const t = setInterval(() => {
      if (gmPly >= activeGm.moves.length) { setGmPlaying(false); return; }
      stepGmToPly(activeGm, gmPly + 1);
    }, 1300);
    return () => clearInterval(t);
  }, [gmPlaying, activeGm, gmPly, decisionPending, stepGmToPly]);

  const runAutopsyScan = useCallback(async (label: string, pgnStr: string) => {
    try {
      const parsed = parsePGNSequence(pgnStr);
      if (!parsed.moves.length) { notify('NO LEGAL MOVES IN PGN'); return; }
      const fullPoints: FullScanPoint[] = [];
      const swings: Array<{ ply: number; san: string; epLoss: number; motif: string }> = [];
      const motifCounts: Record<string, number> = {};
      for (let i = 0; i < parsed.moves.length; i++) {
        const m = parsed.moves[i];
        const cp = alphaBeta(m.state, 1, -Infinity, Infinity, 4);
        const prevCP = i === 0 ? evalPositionCP(m.prevState) : fullPoints[i - 1].cp;
        const moverW = m.prevState.turn === 'w';
        const epLoss = Math.max(0, moverW ? expectedPointsFromCp(prevCP) - expectedPointsFromCp(cp) : expectedPointsFromCp(cp) - expectedPointsFromCp(prevCP));
        fullPoints.push({ ply: i + 1, san: m.sanEN, sanDE: m.sanDE, cp, epLoss, state: m.state, prevState: m.prevState, move: m.mv });
        if (epLoss >= 0.08) {
          const hints = detectTacticalHints(m.state);
          const motif = hints.some((h) => h.kind === 'fork') ? 'Missed Fork' : hints.some((h) => h.kind === 'hanging') ? 'Hanging Piece' : hints.some((h) => h.kind === 'check') ? 'King Exposure' : 'Tactical Slip';
          motifCounts[motif] = (motifCounts[motif] || 0) + 1;
          swings.push({ ply: i + 1, san: m.sanEN, epLoss, motif });
        }
      }
      swings.sort((a, b) => b.epLoss - a.epLoss);
      const entry: AutopsyScan = {
        id: makeUid('scan'),
        label,
        date: new Date().toISOString(),
        pgn: pgnStr,
        points: fullPoints.map((pt) => ({ ply: pt.ply, san: pt.san, cp: pt.cp, epLoss: pt.epLoss })),
        swings: swings.slice(0, 5),
        motifCounts
      };
      await idbSaveScan(entry);
      const reloaded = await idbLoadScans();
      setStorageKind(reloaded.kind);
      setSavedScans(reloaded.items);
      setActiveScan({ ...entry, fullPoints });
      notify(`SCANNED ${parsed.moves.length} PLIES • ${swings.length} SWINGS`);
    } catch {
      notify('SCAN FAILED — CHECK PGN');
    }
  }, [notify]);

  // Complete Autopsy Jump resetting baseState, diffIdx, active modes & DE notation (Bug #1.9)
  const handleJumpSwing = useCallback((ply: number) => {
    if (!activeScan) return;
    let fp = activeScan.fullPoints?.find((x) => x.ply === ply);
    if (!fp && activeScan.pgn) {
      const parsed = parsePGNSequence(activeScan.pgn);
      const found = parsed.moves[ply - 1];
      if (found) fp = { ply, san: found.sanEN, sanDE: found.sanDE, cp: 0, epLoss: 0, state: found.state, prevState: found.prevState, move: found.mv };
    }
    if (!fp) return;
    const base = parseFEN(STANDARD_FEN);
    setBaseState(base);
    setGameState(cloneState(fp.state));
    setHistory([{ prevState: cloneState(fp.prevState), state: cloneState(fp.state), move: fp.move, sanEN: fp.san, sanDE: fp.sanDE || formatMoveNotation(fp.prevState, fp.move, fp.state, true) }]);
    setStudyTitle(activeScan.label);
    setActiveGm(null);
    setGmTripleMeta(null);
    setGmPlaying(false);
    setCompareMode(false);
    setCompare3Mode(false);
    setKotovMode(false);
    setUseImageTree(false);
    setMobilitySq(null);
    setBlindfoldMode('off');
    setFrozenBoardState(null);
    setDiffIdx(null);
    setDiffMode(true);
    setShowAutopsy(false);
    setWaveKey((k) => k + 1);
    notify(`DIFF: PLY ${ply} (${fp.san})`);
  }, [activeScan, notify]);

  const motifTally = useMemo(() => {
    const out: Record<string, number> = {};
    savedScans.forEach((s) => Object.entries(s.motifCounts || {}).forEach(([k, v]) => { out[k] = (out[k] || 0) + v; }));
    return Object.entries(out).sort((a, b) => b[1] - a[1]);
  }, [savedScans]);

  const exportAutopsyBackup = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify({ version: 1, scans: savedScans }, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'chronos-autopsy-backup.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    notify('EXPORTED AUTOPSY BACKUP');
  };

  const importAutopsyBackup = (file: File) => {
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        const list = Array.isArray(parsed.scans) ? parsed.scans : [];
        for (const item of list) { if (item?.id) await idbSaveScan(item); }
        const reloaded = await idbLoadScans();
        setStorageKind(reloaded.kind);
        setSavedScans(reloaded.items);
        notify(`RESTORED ${list.length} SCANS`);
      } catch { notify('INVALID BACKUP FILE'); }
    };
    reader.readAsText(file);
  };

  const openBoardEditor = useCallback(() => {
    setEditorBoard(gameState.board.map((row) => row.map((p) => (p ? { ...p } : null))));
    setEditorTurn(gameState.turn);
    setEditorCastling({ ...gameState.castling });
    setEditorError('');
    setShowEditor(true);
  }, [gameState]);
  const editorFen = useMemo(() => stateToFEN({ board: editorBoard, turn: editorTurn, castling: editorCastling, ep: null, halfMove: 0, fullMove: 1 }), [editorBoard, editorTurn, editorCastling]);
  const applyEditorPosition = () => {
    const err = validateEditorBoard(editorBoard, editorTurn);
    if (err) { setEditorError(err); return; }
    const next: ChessState = { board: editorBoard.map((r) => r.map((p) => (p ? { ...p } : null))), turn: editorTurn, castling: { ...editorCastling }, ep: null, halfMove: 0, fullMove: 1 };
    setBaseState(cloneState(next));
    setGameState(next);
    setHistory([]);
    setUseImageTree(false);
    setActiveGm(null);
    setGmTripleMeta(null);
    setDiffMode(false);
    setDiffIdx(null);
    setCompareMode(false);
    setCompare3Mode(false);
    setKotovMode(false);
    setMobilitySq(null);
    setStudyTitle('Custom Board Study');
    setShowEditor(false);
    setWaveKey((k) => k + 1);
    notify('LOADED CUSTOM POSITION');
  };

  const exportLessonBundle = useCallback(() => {
    const bundle = {
      version: 1, title: studyTitle, fen: stateToFEN(gameState), baseFen: stateToFEN(baseState),
      history: history.map((h) => h.sanEN), boardMarks, treeMarks,
      kotovCandidates: kotovCandidates.map((c) => c.sanEN), botId, treeDir, isDark,
      exportedAt: new Date().toISOString()
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${studyTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'chronos-study'}.chronos.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    notify('SAVED .CHRONOS.JSON BUNDLE');
  }, [studyTitle, gameState, baseState, history, boardMarks, treeMarks, kotovCandidates, botId, treeDir, isDark, notify]);

  // Full .chronos.json restore including move history, dark theme & Kotov candidates (Bug #2.5)
  const importLessonBundle = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const d = JSON.parse(String(reader.result || '{}'));
        const baseSt = parseFEN(d.baseFen || d.fen || STANDARD_FEN);
        let cur = cloneState(baseSt);
        const restoredHistory: HistoryItem[] = [];
        if (Array.isArray(d.history)) {
          for (const san of d.history) {
            const mv = parseSANMove(cur, String(san));
            if (!mv) break;
            const nxt = applyMove(cur, mv);
            restoredHistory.push({ prevState: cloneState(cur), state: nxt, move: mv, sanEN: formatMoveNotation(cur, mv, nxt, false), sanDE: formatMoveNotation(cur, mv, nxt, true) });
            cur = nxt;
          }
        }
        const finalSt = restoredHistory.length > 0 ? cur : parseFEN(d.fen || STANDARD_FEN);
        setBaseState(baseSt);
        setGameState(finalSt);
        setHistory(restoredHistory);
        setUseImageTree(false);
        setActiveGm(null);
        setGmTripleMeta(null);
        if (d.title) setStudyTitle(String(d.title));
        if (Array.isArray(d.boardMarks)) setBoardMarks(d.boardMarks);
        if (Array.isArray(d.treeMarks)) setTreeMarks(d.treeMarks);
        if (d.botId) setBotId(String(d.botId));
        if (d.treeDir) setTreeDir(d.treeDir as TreeDir);
        if (typeof d.isDark === 'boolean') setIsDark(d.isDark);
        if (Array.isArray(d.kotovCandidates) && d.kotovCandidates.length > 0) {
          const kc: KotovCandidate[] = [];
          d.kotovCandidates.slice(0, 4).forEach((san: string, i: number) => {
            const mv = parseSANMove(finalSt, san);
            if (!mv) return;
            const nxt = applyMove(finalSt, mv);
            kc.push({ id: makeUid('k'), move: mv, sanEN: formatMoveNotation(finalSt, mv, nxt, false), sanDE: formatMoveNotation(finalSt, mv, nxt, true), color: KOTOV_COLORS[i % KOTOV_COLORS.length] });
          });
          setKotovCandidates(kc);
        }
        setWaveKey((k) => k + 1);
        notify(`LOADED BUNDLE: ${d.title || 'STUDY'}`);
      } catch {
        notify('INVALID .CHRONOS.JSON FILE');
      }
    };
    reader.readAsText(file);
  };

  const buildShareLink = useCallback(() => {
    const cleanB = boardMarks.slice(0, 20).map((m) => ({ ...m, ply: null }));
    const cleanT = treeMarks.slice(0, 20).map((m) => ({ ...m, ply: null }));
    const payload = { fen: stateToFEN(gameState), title: studyTitle, persona: botId, treeDir, isDark, boardMarks: cleanB, treeMarks: cleanT };
    const hash = `chronos=${encodeShareHash(payload)}`;
    const full = `${window.location.href.split('#')[0]}#${hash}`;
    try { window.location.hash = hash; } catch { /* ignore restricted hash */ }
    copyTextSafe(full);
    setShareUrlBox(full);
    notify('URL-HASH SHARE LINK GENERATED ($0)');
  }, [boardMarks, treeMarks, gameState, studyTitle, botId, treeDir, isDark, notify]);

  // Properly guarded global hotkeys + Cmd/Ctrl+K Command Palette (Bug #1.2)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowCmd((v) => !v);
        setCmdQuery('');
        setCmdIdx(0);
        return;
      }
      if (e.key === 'Escape') {
        setShowCmd(false); setShowTheater(false); setShowAutopsy(false); setShowEditor(false);
        setShowExport(false); setShowSettings(false); setShowLab(false); setShowPrintSheet(false);
        setShowPgnStudio(false); setShowCalcTrainer(false); setShowRepertoire(false);
        setShowBatchAutopsy(false); setShowPatternExplorer(false); setShowLessonRecorder(false);
        setShowOpeningExplorer(false); setShowStockfish(false);
        setShowRepAudit(false); setShowPracticality(false); setShowDossier(false); setShowGameFetcher(false);
        setShowProHub(false); setShowCoachHub(false);
        setShareUrlBox(''); setDrawTool('none'); setGhostPlayChain(null);
        return;
      }
      const tgt = e.target as HTMLElement | null;
      if (tgt && (tgt.tagName === 'INPUT' || tgt.tagName === 'TEXTAREA' || tgt.tagName === 'SELECT' || tgt.isContentEditable)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const k = e.key.toLowerCase();
      if (k === '1') setLayoutMode('split');
      else if (k === '2') setLayoutMode('board');
      else if (k === '3') setLayoutMode('tree');
      else if (k === 't') setIsDark((d) => !d);
      else if (k === 'x') setXrayOn((v) => !v);
      else if (k === 'p') setHeatmapOn((v) => !v);
      else if (k === 'n') setThreatOn((v) => !v);
      else if (k === 'g') setEndgameOn((v) => !v);
      else if (k === 'c') setColorComplexOn((v) => { notify(v ? 'COLOR COMPLEX OFF' : 'COLOR COMPLEX HOLES ON'); return !v; });
      else if (k === 'v') setTranspositionsOn((v) => { notify(v ? 'TRANSPOSITION ARCS OFF' : 'TRANSPOSITION ARCS ON'); return !v; });
      else if (k === 'b') setMobilityOn((v) => { notify(v ? 'MOBILITY LENS OFF' : 'MOBILITY LENS ON — CLICK ANY PIECE'); return !v; });
      else if (k === 'k') setKotovMode((v) => { if (!v) { setCompareMode(false); setCompare3Mode(false); setDiffMode(false); setKotovRevealed(false); } notify(v ? 'KOTOV OFF' : 'KOTOV MODE — PIN 2–4 CANDIDATES'); return !v; });
      else if (k === 'm') setDrawBarOpen((v) => !v);
      else if (k === 'l') { setDrawBarOpen(true); setDrawTool((t) => (t === 'laser' ? 'none' : 'laser')); }
      else if (k === 'q') setTreeDir((d) => { const n = TREE_DIRS[(TREE_DIRS.indexOf(d) + 1) % 4]; notify(`TREE: ${n.toUpperCase()}`); return n; });
      else if (k === 'r') setWaveKey((w) => w + 1);
      else if (k === 'f') setFitKey((f) => f + 1);
      else if (k === 'z') handleUndo();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleUndo, notify]);

  const cmdActions = useMemo<CmdAction[]>(() => {
    const base: CmdAction[] = [
      { id: 'c3', label: 'Toggle 3-Way Compare (Tal / Carlsen / Fischer)', icon: GitBranch, run: () => { setCompareMode(false); setDiffMode(false); setKotovMode(false); setCompare3Mode((v) => !v); } },
      { id: 'kotov', label: 'Toggle Kotov Candidate Scratchpad (K)', icon: ListChecks, run: () => { setKotovMode((v) => !v); setKotovRevealed(false); } },
      { id: 'editor', label: 'Open Interactive Board Editor', icon: Edit3, run: openBoardEditor },
      { id: 'mob', label: 'Toggle Piece Mobility / Bad Bishop Lens (B)', icon: Compass, run: () => setMobilityOn((v) => !v) },
      { id: 'complex', label: 'Toggle Color-Complex Weakness Overlay (C)', icon: LayoutGrid, run: () => setColorComplexOn((v) => !v) },
      { id: 'xp', label: 'Toggle Transposition Graph Links (V)', icon: Link2, run: () => setTranspositionsOn((v) => !v) },
      { id: 'print', label: 'Open Printable A4 Study Sheet (PDF / HTML)', icon: Printer, run: () => { setPrintSubtitle(''); setShowPrintSheet(true); } },
      { id: 'pgn', label: 'Open PGN Tree Studio (Variations, NAGs, Clocks, Arrows)', icon: FileText, run: () => setShowPgnStudio(true) },
      { id: 'calc', label: 'Open Calculation & Blindfold Trainer', icon: Brain, run: () => setShowCalcTrainer(true) },
      { id: 'rep', label: 'Open Repertoire Builder & FSRS Drills', icon: FolderKanban, run: () => setShowRepertoire(true) },
      { id: 'batch', label: 'Open Multi-Game Batch PGN Autopsy', icon: Activity, run: () => setShowBatchAutopsy(true) },
      { id: 'explorer', label: 'Open Personal Opening Explorer (W/D/L)', icon: Activity, run: () => setShowOpeningExplorer(true) },
      { id: 'sf', label: 'Open Stockfish WASM Engine Worker', icon: Cpu, run: () => setShowStockfish(true) },
      { id: 'audit', label: 'Run Repertoire Conflict & Safety Audit', icon: ShieldAlert, run: () => setShowRepAudit(true) },
      { id: 'pract', label: 'Open Practicality / Human-Move Scoreboard', icon: Compass, run: () => setShowPracticality(true) },
      { id: 'dossier', label: 'Open Opponent Prep Dossier (A4 Export)', icon: Target, run: () => setShowDossier(true) },
      { id: 'fetch', label: 'Import Chess.com / Lichess Public Games', icon: Download, run: () => setShowGameFetcher(true) },
      { id: 'pro', label: 'Open Pro Hub (Curated Packs & Full Backups)', icon: Sparkles, run: () => setShowProHub(true) },
      { id: 'coach', label: 'Open Coach Hub (Quiz Builder & Student Dashboard)', icon: BookOpen, run: () => setShowCoachHub(true) },
      { id: 'pattern', label: 'Open Pawn-Structure & Endgame Pattern Explorer', icon: Layers, run: () => setShowPatternExplorer(true) },
      { id: 'rec', label: 'Open Local Narrated Lesson Recorder (WebM)', icon: Video, run: () => setShowLessonRecorder(true) },
      { id: 'share', label: 'Copy $0 URL-Hash Share Link', icon: Share2, run: buildShareLink },
      { id: 'bundle', label: 'Export .chronos.json Lesson Bundle', icon: Download, run: exportLessonBundle },
      { id: 'ghost', label: 'Play Ghost-Piece Path Along A→B Arrows', icon: Play, run: () => { if (activeArrowChains[0]) setGhostPlayChain(activeArrowChains[0]); else notify('DRAW AN A→B ARROW FIRST'); } },
      { id: 'rot', label: `Rotate Tree (${treeDir.toUpperCase()} → Next Side)`, icon: RotateCw, run: () => setTreeDir((d) => TREE_DIRS[(TREE_DIRS.indexOf(d) + 1) % 4]) },
      { id: 'heat', label: 'Toggle Positional Heatmap (P)', icon: Layers, run: () => setHeatmapOn((v) => !v) },
      { id: 'threat', label: 'Toggle Null-Move Threat Radar (N)', icon: ShieldAlert, run: () => setThreatOn((v) => !v) },
      { id: 'endgame', label: 'Toggle Endgame Geometry (G)', icon: Target, run: () => setEndgameOn((v) => !v) },
      { id: 'theme', label: 'Toggle Vercel Zinc Dark / Archival Light (T)', icon: SunMoon, run: () => setIsDark((v) => !v) },
      ...GM_THEATER_GAMES.map((g) => ({ id: `gm-${g.id}`, label: `Theater: ${g.title} (${g.year})`, icon: BookOpen, run: () => startGmStudy(g) })),
      ...BOT_PROFILES.map((b) => ({ id: `b-${b.id}`, label: `Mind → ${b.label}`, icon: Cpu, run: () => selectPersonaMind(b.id) }))
    ];
    const q = cmdQuery.trim().toLowerCase();
    return q ? base.filter((a) => a.label.toLowerCase().includes(q)) : base;
  }, [cmdQuery, treeDir, activeArrowChains, startGmStudy, selectPersonaMind, openBoardEditor, buildShareLink, exportLessonBundle, notify]);

  const rootScore = treeMeta?.root?.scoreCP ?? evalPositionCP(gameState);
  const wdl = wdlFromCp(rootScore);
  const wdlPct = wdlToPercents(wdl);
  const wdlText = `W ${wdlPct.win}% · D ${wdlPct.draw}% · B ${wdlPct.loss}%`;
  const totW = Math.max(1, wdl.win + wdl.draw + wdl.loss);
  const displayState = hoveredNode?.state || gameState;
  const displayMove = hoveredNode?.move || history[history.length - 1]?.move || null;
  const printComplexData = useMemo(() => (colorComplexOn ? analyzeColorComplex(gameState) : null), [colorComplexOn, gameState]);
  const printMoveText = useMemo(() => history.map((h, i) => `${i % 2 === 0 ? `${Math.floor(i / 2) + 1}. ` : ''}${useGerman ? h.sanDE : h.sanEN}`).join(' '), [history, useGerman]);
  const printBoardSvg = useMemo(() => (showPrintSheet ? buildPrintableBoardSvg(gameState, flipped, printComplexData, history[history.length - 1]?.move || null) : ''), [showPrintSheet, gameState, flipped, printComplexData, history]);
  const printTreeSvg = useMemo(() => (showPrintSheet ? buildPrintableTreeSvg(treeMeta, treeDir, useGerman, useVintageScore, transpositionsOn) : ''), [showPrintSheet, treeMeta, treeDir, useGerman, useVintageScore, transpositionsOn]);

  const currentPattern = useMemo(() => classifyPattern(gameState), [gameState]);
  const dueCardsCount = useMemo(
    () => repertoires.reduce((sum, r) => sum + r.cards.filter((c) => isCardDue(c)).length, 0),
    [repertoires]
  );

  const downloadTextFile = useCallback((filename: string, content: string, mime: string) => {
    const url = URL.createObjectURL(new Blob([content], { type: mime }));
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }, []);

  const handleParsePgn = useCallback((raw: string) => {
    const chunks = splitMultiPgn(raw);
    if (!chunks.length) { notify('PASTE OR IMPORT A VALID PGN'); return; }
    const parsed = chunks.slice(0, 40).map((ch, i) => parsePgnGame(ch, `pgn_${Date.now().toString(36)}_${i}`));
    setPgnGames(parsed);
    setPgnActiveIdx(0);
    setPgnActiveNode(parsed[0].root.children[0] ?? parsed[0].root);
    notify(`PARSED ${parsed.length} PGN GAME(S)`);
  }, [notify]);

  const handleLoadPgnNodeToStudio = useCallback((node: PgnNode, applyMarks: boolean) => {
    const game = pgnGames[pgnActiveIdx];
    if (!game) return;
    const path = collectPathToNode(game.root, node.id);
    const baseSt = cloneState(path[0].state);
    const hist: HistoryItem[] = [];
    const collectedMarks: BoardMark[] = [];
    if (applyMarks && path[0].marks.length) collectedMarks.push(...path[0].marks);
    for (let i = 1; i < path.length; i++) {
      const n = path[i];
      if (!n.move || !n.prevState) continue;
      hist.push({ prevState: cloneState(n.prevState), state: cloneState(n.state), move: n.move, sanEN: n.sanEN, sanDE: n.sanDE });
      if (applyMarks && n.marks.length) collectedMarks.push(...n.marks);
    }
    setBaseState(baseSt);
    setGameState(cloneState(node.state));
    setHistory(hist);
    setUseImageTree(false);
    setActiveGm(null);
    setGmTripleMeta(null);
    setDiffMode(false);
    setDiffIdx(null);
    setCompareMode(false);
    setCompare3Mode(false);
    setKotovMode(false);
    setMobilitySq(null);
    setBlindfoldMode('off');
    setFrozenBoardState(null);
    setStudyTitle(`${game.headers.White ?? 'White'} vs ${game.headers.Black ?? 'Black'}`);
    setBoardMarks(applyMarks ? collectedMarks : []);
    setTreeMarks([]);
    setShowPgnStudio(false);
    setWaveKey((k) => k + 1);
    notify(`LOADED PGN PLY ${node.ply}${applyMarks && collectedMarks.length ? ` (+${collectedMarks.length} MARKS)` : ''}`);
  }, [pgnGames, pgnActiveIdx, notify]);

  const handleSavePgnToLibrary = useCallback(async () => {
    const game = pgnGames[pgnActiveIdx];
    if (!game) return;
    const raw = serializePgnGame(game);
    let endSt = game.root.state;
    let plyCount = 0;
    let cur: PgnNode | undefined = game.root.children[0];
    while (cur) {
      endSt = cur.state;
      plyCount += 1;
      cur = cur.children[0];
    }
    const sig = classifyPattern(endSt);
    const entry: PgnSummary = {
      id: makeUid('lib'),
      title: `${game.headers.White ?? 'White'} vs ${game.headers.Black ?? 'Black'}`,
      white: game.headers.White ?? 'White',
      black: game.headers.Black ?? 'Black',
      date: game.headers.Date ?? '—',
      event: game.headers.Event ?? 'Study',
      result: game.result || '*',
      eco: game.headers.ECO ?? '',
      plyCount,
      rawPgn: raw,
      structureId: sig.structureId,
      structureLabel: sig.structureLabel,
      endgameTag: sig.endgameTag,
      savedAt: new Date().toISOString()
    };
    await idbSavePgnSummary(entry);
    setPgnLibrary((prev) => [entry, ...prev]);
    notify('SAVED TO LOCAL PGN LIBRARY');
  }, [pgnGames, pgnActiveIdx, notify]);

  const handleExtractPgnToRepertoire = useCallback(async (side: Color, repId: string | 'new') => {
    const game = pgnGames[pgnActiveIdx];
    if (!game) return;
    const now = new Date().toISOString();
    const targetId = repId === 'new' ? makeUid('rep') : repId;
    const newCards = extractRepertoireCardsFromPgn(game, side, targetId);
    if (!newCards.length) { notify('NO MOVES FOUND FOR THAT SIDE'); return; }
    let updated: Repertoire;
    if (repId === 'new') {
      updated = {
        id: targetId,
        name: `${game.headers.Event ?? 'Imported'} (${side === 'w' ? 'White' : 'Black'})`,
        side,
        description: `Extracted from ${game.headers.White ?? 'White'} vs ${game.headers.Black ?? 'Black'}`,
        createdAt: now,
        updatedAt: now,
        cards: newCards
      };
    } else {
      const existing = repertoires.find((r) => r.id === repId);
      if (!existing) return;
      const existingKeys = new Set(existing.cards.map((c) => `${c.transpKey}::${c.expectedSan}`));
      const unique = newCards.filter((c) => !existingKeys.has(`${c.transpKey}::${c.expectedSan}`));
      updated = { ...existing, updatedAt: now, cards: [...existing.cards, ...unique] };
    }
    await idbSaveRepertoire(updated);
    setRepertoires((prev) => [updated, ...prev.filter((r) => r.id !== updated.id)]);
    notify(`SAVED ${newCards.length} FSRS CARD(S)`);
  }, [pgnGames, pgnActiveIdx, repertoires, notify]);

  const handleCreateRep = useCallback(async (name: string, side: Color, description: string) => {
    const now = new Date().toISOString();
    const rep: Repertoire = { id: makeUid('rep'), name, side, description, createdAt: now, updatedAt: now, cards: [] };
    await idbSaveRepertoire(rep);
    setRepertoires((prev) => [rep, ...prev]);
    notify(`CREATED REPERTOIRE: ${name}`);
  }, [notify]);

  const handleAddCurrentCard = useCallback(async (repId: string, expectedSan: string, note: string) => {
    const rep = repertoires.find((r) => r.id === repId);
    if (!rep) return;
    if (gameState.turn !== rep.side) {
      notify(`THIS REPERTOIRE IS FOR ${rep.side === 'w' ? 'WHITE' : 'BLACK'} TO MOVE`);
      return;
    }
    const mv = parseSANMove(gameState, expectedSan);
    if (!mv) { notify(`ILLEGAL MOVE: ${expectedSan}`); return; }
    const nextSt = applyMove(gameState, mv);
    const sanEN = formatMoveNotation(gameState, mv, nextSt, false);
    const sanDE = formatMoveNotation(gameState, mv, nextSt, true);
    const card = {
      id: makeUid('rc'),
      repertoireId: rep.id,
      side: gameState.turn,
      fen: stateToFEN(gameState),
      transpKey: transpositionKey(gameState),
      promptLine: history.map((h) => h.sanEN),
      expectedSan: sanEN,
      expectedSanDE: sanDE,
      note,
      tags: [],
      fsrs: createInitialFsrsState()
    };
    const updated: Repertoire = { ...rep, updatedAt: new Date().toISOString(), cards: [...rep.cards, card] };
    await idbSaveRepertoire(updated);
    setRepertoires((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    notify(`PINNED ${sanEN} TO ${rep.name}`);
  }, [repertoires, gameState, history, notify]);

  const handleReviewCard = useCallback(async (repId: string, cardId: string, rating: FsrsRating) => {
    const rep = repertoires.find((r) => r.id === repId);
    if (!rep) return;
    const updated: Repertoire = {
      ...rep,
      updatedAt: new Date().toISOString(),
      cards: rep.cards.map((c) => (c.id === cardId ? { ...c, fsrs: scheduleFsrs(c.fsrs, rating) } : c))
    };
    await idbSaveRepertoire(updated);
    setRepertoires((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
  }, [repertoires]);

  const handleRunBatchAutopsy = useCallback((label: string, rawMultiPgn: string) => {
    setBatchScanning(true);
    window.setTimeout(async () => {
      try {
        const report = aggregateBatchReport(label, rawMultiPgn);
        if (!report.totalGames) { notify('NO VALID GAMES FOUND IN PGN'); return; }
        await idbSaveBatchReport(report);
        setBatchReports((prev) => [report, ...prev.filter((r) => r.id !== report.id)]);
        setActiveBatchReport(report);
        notify(`SCANNED ${report.totalGames} GAMES (AVG ACPL ${report.avgAcpl})`);
      } finally {
        setBatchScanning(false);
      }
    }, 30);
  }, [notify]);

  const handleLoadFenSimple = useCallback((fen: string, title: string) => {
    const st = parseFEN(fen);
    setBaseState(cloneState(st));
    setGameState(st);
    setHistory([]);
    setUseImageTree(false);
    setActiveGm(null);
    setGmTripleMeta(null);
    setDiffMode(false);
    setDiffIdx(null);
    setCompareMode(false);
    setCompare3Mode(false);
    setKotovMode(false);
    setMobilitySq(null);
    setBlindfoldMode('off');
    setFrozenBoardState(null);
    setStudyTitle(title);
    setShowRepertoire(false);
    setWaveKey((k) => k + 1);
    notify(`LOADED: ${title}`);
  }, [notify]);

  const handleSetBlindfoldMode = useCallback((mode: BlindfoldMode) => {
    setBlindfoldMode(mode);
    setFrozenBoardState(mode === 'frozen' ? cloneState(gameState) : null);
    notify(`CALC BOARD: ${mode.toUpperCase()}`);
  }, [gameState, notify]);

  const handleGradeCalc = useCallback(() => {
    const res = calcLines.map((ln) => evaluateCalcLine(gameState, ln, 2));
    setCalcResults(res);
    setBlindfoldMode('off');
    setFrozenBoardState(null);
    notify(`GRADED ${res.length} LINE(S)`);
  }, [calcLines, gameState, notify]);

  const handleJumpKeyframe = useCallback((kf: LessonKeyframe) => {
    const st = parseFEN(kf.fen);
    setBaseState(cloneState(st));
    setGameState(st);
    setHistory([]);
    setUseImageTree(false);
    setActiveGm(null);
    setGmTripleMeta(null);
    setCompareMode(false);
    setCompare3Mode(false);
    setKotovMode(false);
    setDiffMode(false);
    setDiffIdx(null);
    setMobilitySq(null);
    setBlindfoldMode('off');
    setFrozenBoardState(null);
    setBoardMarks(kf.boardMarks.map((m) => ({ ...m, ply: null })));
    setTreeMarks(kf.treeMarks.map((m) => ({ ...m, ply: null })));
    setWaveKey((k) => k + 1);
    notify(`JUMPED TO KEYFRAME PLY ${kf.ply}`);
  }, [notify]);

  const handleCreateFsrsFromBatch = useCallback(async (report: BatchAutopsyReport) => {
    const { repertoire, addedCount } = buildFsrsDeckFromTurningPoints(report);
    if (addedCount === 0) {
      notify('NO DRILLABLE TURNING POINTS IN THIS REPORT');
      return;
    }
    await idbSaveRepertoire(repertoire);
    setRepertoires((prev) => [repertoire, ...prev]);
    setShowBatchAutopsy(false);
    setShowRepertoire(true);
    notify(`CREATED ${addedCount} FSRS MISTAKE DRILLS`);
  }, [notify]);

  const handleSeedSampleExplorer = useCallback(async () => {
    const samples = [
      `[Event "Sample Blitz 1"]\n[White "You"]\n[Black "Opponent A"]\n[Date "2026.12.20"]\n[Result "1-0"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 4. Ng5 d5 5. exd5 Na5 6. Bb5+ c6 7. dxc6 bxc6 8. Be2 h6 9. Nf3 e4 10. Ne5 1-0`,
      `[Event "Sample Rapid 2"]\n[White "You"]\n[Black "Opponent B"]\n[Date "2026.12.22"]\n[Result "1/2-1/2"]\n\n1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6 6. Be2 e5 7. Nb3 Be7 8. O-O O-O 1/2-1/2`,
      `[Event "Sample Classical 3"]\n[White "Opponent C"]\n[Black "You"]\n[Date "2026.12.25"]\n[Result "0-1"]\n\n1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. Bg5 Be7 5. e3 O-O 6. Nf3 Nbd7 7. Rc1 c6 8. Bd3 dxc4 9. Bxc4 Nd5 0-1`
    ];
    const created: PgnSummary[] = [];
    for (let i = 0; i < samples.length; i++) {
      const g = parsePgnGame(samples[i], `seed_${i}`);
      const sig = classifyPattern(g.root.state);
      const summary: PgnSummary = {
        id: makeUid('pgn'),
        title: `${g.headers.White ?? 'White'} vs ${g.headers.Black ?? 'Black'}`,
        white: g.headers.White ?? 'White',
        black: g.headers.Black ?? 'Black',
        date: g.headers.Date ?? '—',
        event: g.headers.Event ?? 'Sample',
        result: g.result || '*',
        eco: g.headers.ECO ?? '—',
        plyCount: 16,
        rawPgn: samples[i],
        structureId: sig.structureId,
        structureLabel: sig.structureLabel,
        endgameTag: sig.endgameTag,
        savedAt: new Date().toISOString()
      };
      await idbSavePgnSummary(summary);
      created.push(summary);
    }
    setPgnLibrary((prev) => [...created, ...prev]);
    notify('SEEDED 3 SAMPLE GAMES INTO LIBRARY');
  }, [notify]);

  const handleAddExplorerMoveToRep = useCallback(async (fen: string, mv: ExplorerMoveStat) => {
    const st = parseFEN(fen);
    const nowIso = new Date().toISOString();
    const target = repertoires[0];
    const card = {
      id: makeUid('card'),
      repertoireId: target?.id ?? makeUid('rep'),
      side: st.turn,
      fen,
      transpKey: transpositionKey(st),
      promptLine: [`From Explorer (${mv.games} games, ${mv.scorePct}% score)`],
      expectedSan: mv.sanEN,
      expectedSanDE: mv.sanDE,
      note: `Personal Explorer move (${mv.wins}W/${mv.draws}D/${mv.losses}L)`,
      tags: ['EXPLORER'],
      fsrs: createInitialFsrsState(nowIso)
    };
    const updated: Repertoire = target
      ? { ...target, updatedAt: nowIso, cards: [card, ...target.cards] }
      : {
          id: card.repertoireId,
          name: 'Personal Explorer Lines',
          side: st.turn,
          description: 'Moves saved from your Personal Opening Explorer.',
          createdAt: nowIso,
          updatedAt: nowIso,
          cards: [card]
        };
    await idbSaveRepertoire(updated);
    setRepertoires((prev) => (target ? prev.map((r) => (r.id === updated.id ? updated : r)) : [updated, ...prev]));
    notify(`ADDED ${mv.sanEN} TO ${updated.name.toUpperCase()}`);
  }, [repertoires, notify]);

  const handleRunStockfish = useCallback(() => {
    const fen = stateToFEN(gameState);
    if (sfSessionRef.current) {
      sfSessionRef.current.dispose();
    }
    const sess = new StockfishSession((snap) => setSfSnap(snap), sfWorkerUrl.trim() || '/stockfish/stockfish.js');
    sfSessionRef.current = sess;
    sess.analyze(fen, sfDepth);
  }, [gameState, sfWorkerUrl, sfDepth]);

  const handlePlayStockfishUci = useCallback((uci: string) => {
    const res = uciMoveToSan(gameState, uci, useGerman);
    if (!res.nextState) { notify('ILLEGAL ENGINE MOVE'); return; }
    const mv = generateLegalMoves(gameState).find((m) => {
      const next = applyMove(gameState, m);
      return formatMoveNotation(gameState, m, next, useGerman) === res.san;
    });
    if (!mv) return;
    const histItem: HistoryItem = {
      prevState: cloneState(gameState),
      state: res.nextState,
      move: mv,
      sanEN: formatMoveNotation(gameState, mv, res.nextState, false),
      sanDE: formatMoveNotation(gameState, mv, res.nextState, true)
    };
    setGameState(res.nextState);
    setHistory((prev) => [...prev, histItem]);
    setUseImageTree(false);
    setWaveKey((k) => k + 1);
    notify(`PLAYED ${res.san}`);
  }, [gameState, useGerman, notify]);

  const handleSaveFetchedToLibrary = useCallback(async (username: string, rawPgn: string) => {
    const chunks = splitMultiPgn(rawPgn).slice(0, 40);
    const created: PgnSummary[] = [];
    for (let i = 0; i < chunks.length; i++) {
      const g = parsePgnGame(chunks[i], `imp_${Date.now().toString(36)}_${i}`);
      const sig = classifyPattern(g.root.state);
      const summary: PgnSummary = {
        id: makeUid('pgn'),
        title: `${g.headers.White ?? 'White'} vs ${g.headers.Black ?? 'Black'}`,
        white: g.headers.White ?? 'White',
        black: g.headers.Black ?? 'Black',
        date: g.headers.Date ?? '—',
        event: g.headers.Event ?? username,
        result: g.result || '*',
        eco: g.headers.ECO ?? '—',
        plyCount: 0,
        rawPgn: chunks[i],
        structureId: sig.structureId,
        structureLabel: sig.structureLabel,
        endgameTag: sig.endgameTag,
        savedAt: new Date().toISOString()
      };
      await idbSavePgnSummary(summary);
      created.push(summary);
    }
    setPgnLibrary((prev) => [...created, ...prev]);
    setShowOpeningExplorer(true);
    notify(`SAVED ${created.length} GAMES TO EXPLORER LIBRARY`);
  }, [notify]);

  const handleInstallCuratedPack = useCallback(async (pack: CuratedOpeningPack) => {
    const rep = installCuratedPack(pack);
    await idbSaveRepertoire(rep);
    setRepertoires((prev) => [rep, ...prev]);
    setShowProHub(false);
    setShowRepertoire(true);
    notify(`INSTALLED "${pack.title.toUpperCase()}" (${rep.cards.length} DRILLS)`);
  }, [notify]);

  const handleExportWorkspaceBackup = useCallback(() => {
    const bundle = createWorkspaceBackup({
      brand: printBrand,
      scans: savedScans,
      repertoires,
      batchReports,
      pgnLibrary
    });
    const url = URL.createObjectURL(new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `variation-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    notify('EXPORTED FULL WORKSPACE BACKUP');
  }, [printBrand, savedScans, repertoires, batchReports, pgnLibrary, notify]);

  const handleImportWorkspaceBackup = useCallback((file: File) => {
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const bundle = parseWorkspaceBackup(String(reader.result ?? ''));
        setPrintBrand(bundle.brand);
        for (const s of bundle.scans) await idbSaveScan(s);
        for (const r of bundle.repertoires) await idbSaveRepertoire(r);
        for (const b of bundle.batchReports) await idbSaveBatchReport(b);
        for (const p of bundle.pgnLibrary) await idbSavePgnSummary(p);
        setSavedScans((prev) => [...bundle.scans, ...prev.filter((x) => !bundle.scans.some((y) => y.id === x.id))]);
        setRepertoires((prev) => [...bundle.repertoires, ...prev.filter((x) => !bundle.repertoires.some((y) => y.id === x.id))]);
        setBatchReports((prev) => [...bundle.batchReports, ...prev.filter((x) => !bundle.batchReports.some((y) => y.id === x.id))]);
        setPgnLibrary((prev) => [...bundle.pgnLibrary, ...prev.filter((x) => !bundle.pgnLibrary.some((y) => y.id === x.id))]);
        notify(`RESTORED BACKUP (${bundle.repertoires.length} REP, ${bundle.pgnLibrary.length} PGN)`);
      } catch (err) {
        notify(err instanceof Error ? err.message : 'BACKUP RESTORE FAILED');
      }
    };
    reader.readAsText(file);
  }, [notify]);

  const downloadPrintableSheetHtml = () => {
    const html = buildStandaloneStudyHtml({
      title: studyTitle, subtitle: printSubtitle.trim(), fen: stateToFEN(gameState),
      dateStr: new Date().toLocaleDateString(), mindLabel: activeProfile.label,
      evalLabel: formatScore(rootScore, treeMeta?.root?.matePly ?? null, useVintageScore),
      wdlText,
      coach,
      checklist: activeGm?.checklist || ['Identify top 2–3 candidate moves before checking the tree', 'Check opponent threats if you pass (Null-Move Radar)', 'Spot weak color complexes, outposts, or endgame squares'],
      phaseLabel: activeGm ? `GM Execution Checklist (${activeGm.year})` : '3-Step Solo Study Checklist',
      boardSvg: printBoardSvg, treeSvg: printTreeSvg, moveText: printMoveText,
      brand: printBrand
    });
    downloadTextFile(`${studyTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'variation-sheet'}-a4.html`, html, 'text/html');
    notify('DOWNLOADED A4 STUDY SHEET (.HTML)');
  };

  const lastHist = history[history.length - 1];
  const lastGrade = lastHist?.grade && lastHist.move ? { r: lastHist.move.toR, c: lastHist.move.toC, grade: lastHist.grade } : null;

  return (
    <MotionConfig reducedMotion="user">
      <div className={`ct-root ${isDark ? '' : 'ct-light'} flex h-screen w-screen flex-col gap-1.5 overflow-hidden p-1.5`}>
        <input ref={bundleInputRef} type="file" accept=".json" className="hidden" onChange={(e) => { if (e.target.files?.[0]) importLessonBundle(e.target.files[0]); e.target.value = ''; }} />

        <StudioHeader
          layoutMode={layoutMode} onLayoutMode={setLayoutMode} activeGm={Boolean(activeGm)}
          kotovMode={kotovMode} compareMode={compareMode} compare3Mode={compare3Mode} diffMode={diffMode}
          xrayOn={xrayOn} heatmapOn={heatmapOn} mobilityOn={mobilityOn} colorComplexOn={colorComplexOn}
          threatOn={threatOn} endgameOn={endgameOn} drawBarOpen={drawBarOpen} showExport={showExport}
          showSettings={showSettings} depth={depth} breadth={breadth} animSpeed={animSpeed}
          pulsesOn={pulsesOn} useVintageScore={useVintageScore} sfxOn={sfxOn} useImageTree={useImageTree}
          canUseImageTree={presetKey === 'classic' && history.length === 0}
          showLab={showLab} dueCardsCount={dueCardsCount}
          onToggleLab={setShowLab}
          onOpenPgnStudio={() => setShowPgnStudio(true)}
          onOpenCalcTrainer={() => setShowCalcTrainer(true)}
          onOpenRepertoire={() => setShowRepertoire(true)}
          onOpenBatchAutopsy={() => setShowBatchAutopsy(true)}
          onOpenOpeningExplorer={() => setShowOpeningExplorer(true)}
          onOpenStockfish={() => setShowStockfish(true)}
          onOpenRepAudit={() => setShowRepAudit(true)}
          onOpenPracticality={() => setShowPracticality(true)}
          onOpenDossier={() => setShowDossier(true)}
          onOpenGameFetcher={() => setShowGameFetcher(true)}
          onOpenProHub={() => setShowProHub(true)}
          onOpenCoachHub={() => setShowCoachHub(true)}
          onOpenPatternExplorer={() => setShowPatternExplorer(true)}
          onOpenLessonRecorder={() => setShowLessonRecorder(true)}
          onOpenCmd={() => { setShowCmd(true); setCmdQuery(''); setCmdIdx(0); }}
          onOpenTheater={() => setShowTheater(true)}
          onOpenAutopsy={() => { setAutopsyTab('scan'); setShowAutopsy(true); }}
          onToggleKotov={() => setKotovMode((v) => { if (!v) { setCompareMode(false); setCompare3Mode(false); setDiffMode(false); setKotovRevealed(false); } return !v; })}
          onToggleCompare2={() => { setDiffMode(false); setDiffIdx(null); setGmTripleMeta(null); setCompare3Mode(false); setCompareMode((v) => !v); }}
          onToggleCompare3={() => { setDiffMode(false); setDiffIdx(null); setGmTripleMeta(null); setCompareMode(false); setCompare3Mode((v) => !v); }}
          onToggleDiff={() => { if (!history.length && !diffMode) { notify('PLAY A MOVE FIRST'); return; } setCompareMode(false); setCompare3Mode(false); setGmTripleMeta(null); setDiffIdx(null); setDiffMode((v) => !v); }}
          onToggleXray={() => setXrayOn((v) => !v)}
          onToggleHeatmap={() => setHeatmapOn((v) => !v)}
          onToggleMobility={() => setMobilityOn((v) => !v)}
          onToggleColorComplex={() => setColorComplexOn((v) => !v)}
          onToggleThreat={() => setThreatOn((v) => !v)}
          onToggleEndgame={() => setEndgameOn((v) => !v)}
          onToggleDrawBar={() => setDrawBarOpen((v) => !v)}
          onOpenEditor={openBoardEditor}
          onShare={buildShareLink}
          onToggleExport={setShowExport}
          onToggleSettings={setShowSettings}
          onSetDepth={(d) => { setDepth(d); setUseImageTree(false); }}
          onSetBreadth={(b) => { setBreadth(b); setUseImageTree(false); }}
          onSetAnimSpeed={setAnimSpeed}
          onTogglePulses={() => setPulsesOn((v) => !v)}
          onToggleVintageScore={() => setUseVintageScore((v) => !v)}
          onToggleSfx={() => { soundRef.current?.unlock(); setSfxOn((v) => !v); }}
          onToggleImageTree={() => setUseImageTree((v) => !v)}
          onExportSvg={() => exportApiRef.current?.exportSVG()}
          onExportPng4k={() => exportApiRef.current?.exportPNG4K(gameState)}
          onExportWebm={() => exportApiRef.current?.exportVideo10s()}
          onOpenPrint={() => { setPrintSubtitle(''); setShowPrintSheet(true); }}
          onSaveBundle={exportLessonBundle}
          onLoadBundle={() => bundleInputRef.current?.click()}
          onCopyFen={() => { copyTextSafe(stateToFEN(gameState)); notify('COPIED FEN'); }}
          onToggleTheme={() => setIsDark((v) => !v)}
        />

        <AnimatePresence>
          {drawBarOpen && (
            <WhiteboardBar
              drawTool={drawTool} drawColor={drawColor} drawSize={drawSize} drawStamp={drawStamp}
              keyframeOnly={keyframeOnly} currentPly={currentPly} chainCount={activeArrowChains[0]?.length ?? 0}
              onSelectTool={setDrawTool} onSelectColor={setDrawColor} onSelectSize={setDrawSize}
              onSelectStamp={setDrawStamp} onToggleKeyframe={() => setKeyframeOnly((v) => !v)}
              onPlayPath={() => { if (activeArrowChains[0]) { setGhostPlayChain(activeArrowChains[0]); notify(`PLAYING ${activeArrowChains[0].length}-STEP PATH`); } else notify('DRAW AN A → B ARROW FIRST'); }}
              onUndo={undoMark}
              onClearBoard={() => { markHistoryRef.current.push({ boardMarks, treeMarks }); setBoardMarks([]); }}
              onClearTree={() => { markHistoryRef.current.push({ boardMarks, treeMarks }); setTreeMarks([]); }}
            />
          )}
        </AnimatePresence>

        {compareMode && !compare3Mode && !diffMode && !gmTripleMeta && (
          <Compare2Bar compareA={compareA} compareB={compareB} onChangeA={setCompareA} onChangeB={setCompareB} onSwap={() => { setCompareA(compareB); setCompareB(compareA); }} />
        )}

        {compare3Mode && !diffMode && !gmTripleMeta && (
          <Compare3Bar compareA={compareA} compareB={compareB} compareC={compareC} isDark={isDark} useVintageScore={useVintageScore} stats={compare3Stats} onChangeA={setCompareA} onChangeB={setCompareB} onChangeC={setCompareC} />
        )}

        {kotovMode && (
          <KotovBar
            candidates={kotovCandidates} grades={kotovGrades} kotovRevealed={kotovRevealed} kotovShowBest={kotovShowBest} useGerman={useGerman}
            onRemove={(id) => setKotovCandidates((prev) => prev.filter((x) => x.id !== id))}
            onToggleShowBest={() => setKotovShowBest((v) => !v)}
            onToggleReveal={() => { if (!kotovCandidates.length) { notify('PIN AT LEAST 1 CANDIDATE'); return; } setKotovRevealed((r) => !r); setWaveKey((k) => k + 1); }}
            onClear={() => { setKotovCandidates([]); setKotovRevealed(false); }}
          />
        )}

        <div className="flex min-h-0 flex-1 gap-1.5 lg:gap-0">
          {layoutMode !== 'tree' && (
            <aside className={`surface-card flex shrink-0 flex-col gap-2 overflow-y-auto rounded-2xl p-2.5 ${layoutMode === 'board' ? 'mx-auto w-full max-w-[580px]' : ''}`} style={layoutMode === 'split' ? { width: leftW } : undefined}>
              <div className="flex items-center justify-between gap-2 px-0.5">
                <span className="truncate font-mono-num text-[9.5px] font-bold uppercase tracking-wider" style={{ color: 'var(--ink-soft)' }}>{studyTitle}</span>
                <span className="rounded-full border px-2 py-0.5 font-mono-num text-[9px] font-bold" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)' }}>
                  {displayState.turn === 'w' ? 'WHITE' : 'BLACK'}
                </span>
              </div>

              <ChessboardPane
                state={blindfoldMode === 'frozen' && frozenBoardState ? frozenBoardState : displayState}
                baseState={baseState} lastMove={displayMove} flipped={flipped}
                isPreview={Boolean(hoveredNode)} previewNode={hoveredNode}
                useGerman={useGerman} isDark={isDark} gradeBadge={lastGrade}
                xrayOn={xrayOn} heatmapOn={heatmapOn} hideSpoilers={hideSpoilers}
                threatInfo={threatInfo} focusedThreatIdx={focusedThreatIdx} endgameGeo={endgameGeo}
                mobilityOn={mobilityOn} mobilitySq={mobilitySq} onSelectMobilitySq={setMobilitySq}
                colorComplexOn={colorComplexOn}
                kotovMode={kotovMode} kotovRevealed={kotovRevealed} kotovCandidates={kotovCandidates} onPinKotovCandidate={pinKotovCandidate}
                overlayArrows={activeDecision?.arrows || []} onCommitMove={commitMove}
                drawTool={drawTool} drawColor={drawColor} drawSize={drawSize} drawStamp={drawStamp}
                keyframeOnly={keyframeOnly} currentPly={currentPly}
                boardMarks={boardMarks} onAddBoardMark={addBoardMark} onDeleteBoardMark={deleteBoardMark} onUpdateBoardMark={updateBoardMark}
                pendingBoardText={pendingBoardText} onSetPendingBoardText={setPendingBoardText}
                onClearDrawTool={() => setDrawTool('none')}
                ghostPlayChain={ghostPlayChain} onGhostFinished={() => setGhostPlayChain(null)}
                blindfoldMode={blindfoldMode}
              />

              <button
                onClick={() => setShowPatternExplorer(true)}
                className="flex items-center justify-between gap-2 rounded-lg border px-2 py-1 text-left font-mono-num text-[8.5px] transition hover:border-amber-400/70 cursor-pointer"
                style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)', color: 'var(--ink-soft)' }}
                title="Open Pawn-Structure & Endgame Pattern Explorer"
              >
                <span className="truncate"><strong style={{ color: 'var(--accent)' }}>{currentPattern.structureLabel}</strong> · {currentPattern.endgameTag}</span>
                <span className="shrink-0 opacity-70">{currentPattern.materialKey}</span>
              </button>

              <div className="flex flex-col gap-0.5">
                <div className="flex items-center justify-between font-mono-num text-[9px]">
                  <span style={{ color: 'var(--ink-soft)' }}>{wdlText}</span>
                  <span><span className="mr-1.5 opacity-60">E={expectedPointsFromCp(rootScore).toFixed(2)}</span><strong>{formatScore(rootScore, treeMeta?.root?.matePly ?? null, useVintageScore)}</strong></span>
                </div>
                <div className="flex h-2 w-full overflow-hidden rounded-full border" style={{ borderColor: 'var(--panel-border)', background: '#27272A' }}>
                  <div className="h-full bg-[#FAFAFA] transition-all duration-300" style={{ width: `${(wdl.win / totW) * 100}%` }} />
                  <div className="h-full bg-[#71717A] transition-all duration-300" style={{ width: `${(wdl.draw / totW) * 100}%` }} />
                  <div className="h-full bg-[#18181B] transition-all duration-300" style={{ width: `${(wdl.loss / totW) * 100}%` }} />
                </div>
              </div>

              {threatInfo && threatInfo.threats.length > 0 && (
                <div className="rounded-xl border p-2 font-mono-num text-[9.5px]" style={{ borderColor: 'var(--diff-yours)', background: 'var(--diff-yours-soft)' }}>
                  <div className="font-bold mb-1 flex items-center gap-1" style={{ color: 'var(--diff-yours)' }}><ShieldAlert className="w-3 h-3" />OPPONENT THREATS IF YOU PASS</div>
                  <div className="flex flex-wrap gap-1">
                    {threatInfo.threats.map((t, i) => (
                      <button key={t.san} onClick={() => setFocusedThreatIdx(i)} className={`ui-btn ${focusedThreatIdx === i ? 'active-red' : ''}`}>
                        {i + 1}. {useGerman ? (t.explanation?.headline?.split(' ')[0] ?? t.san) : t.san} ({t.swing >= 15000 ? 'MATE' : `+${(t.swing / 100).toFixed(1)}`})
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {activeGm && (
                <div className="rounded-xl border p-2.5 flex flex-col gap-1.5" style={{ borderColor: 'var(--gm-gold)', background: 'var(--gm-gold-soft)' }}>
                  <div className="flex items-center justify-between font-mono-num text-[9px] font-bold" style={{ color: 'var(--gm-gold)' }}>
                    <span>PLY {gmPly}/{activeGm.moves.length}</span>
                    <div className="flex gap-1">
                      <button onClick={() => stepGmToPly(activeGm, gmPly - 1)} className="ui-btn p-1"><ChevronLeft className="w-3 h-3" /></button>
                      <button onClick={() => setGmPlaying((pl) => !pl)} className="ui-btn p-1">{gmPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}</button>
                      <button onClick={() => stepGmToPly(activeGm, gmPly + 1)} className="ui-btn p-1"><ChevronRight className="w-3 h-3" /></button>
                      <button onClick={() => { setActiveGm(null); setGmTripleMeta(null); setGmPlaying(false); }} className="ui-btn p-1"><X className="w-3 h-3" /></button>
                    </div>
                  </div>
                  {decisionPending ? (
                    <div className="text-[10.5px] leading-snug"><strong style={{ color: 'var(--gm-gold)' }}>Read the GM&apos;s Mind:</strong> {activeDecision?.prompt}</div>
                  ) : gmFeedback ? (
                    <div className="text-[10.5px] leading-snug">{gmFeedback}</div>
                  ) : (
                    <ul className="text-[10px] space-y-0.5" style={{ color: 'var(--ink-soft)' }}>{activeGm.checklist.map((c, i) => <li key={c}>{i + 1}. {c}</li>)}</ul>
                  )}
                </div>
              )}

              {coach && !decisionPending && (
                <div className="rounded-xl border p-2" style={{ background: 'var(--btn-bg)', borderColor: 'var(--panel-border)' }}>
                  <div className="flex items-center gap-1 font-mono-num text-[9px] font-bold mb-0.5" style={{ color: 'var(--accent)' }}>
                    <Sparkles className="w-3 h-3" />{coach.headline}
                  </div>
                  <p className="text-[10.5px] leading-snug" style={{ color: 'var(--ink-soft)' }}>{coach.summary}</p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-1.5">
                <select value={presetKey} onChange={(e) => loadPreset(e.target.value)} className="ui-select font-mono-num col-span-2">
                  {Object.entries(PRESETS).map(([k, v]) => <option key={k} value={k}>Preset: {v.name}</option>)}
                </select>
                <select value={botId} onChange={(e) => selectPersonaMind(e.target.value)} className="ui-select font-mono-num col-span-2">
                  {BOT_PROFILES.map((b) => <option key={b.id} value={b.id}>Mind: {b.label}</option>)}
                </select>
                <button onClick={handleUndo} className="ui-btn font-mono-num"><Undo2 className="w-3 h-3" />UNDO</button>
                <button onClick={() => setFlipped((f) => !f)} className="ui-btn font-mono-num"><ArrowUpDown className="w-3 h-3" />FLIP</button>
                <button onClick={() => setUseGerman((v) => !v)} className="ui-btn font-mono-num">{useGerman ? 'DE: D/L/S' : 'EN: Q/B/N'}</button>
                <button onClick={() => setRadarMode((v) => !v)} className={`ui-btn font-mono-num ${radarMode ? 'active-gold' : ''}`}><Target className="w-3 h-3" />RADAR</button>
              </div>

              <div className="border-t pt-1.5" style={{ borderColor: 'var(--panel-border)' }}>
                <div className="flex justify-between font-mono-num text-[8.5px] opacity-60 mb-1"><span>CHRONICLE</span><span>PLY {currentPly}</span></div>
                <div className="flex gap-1 overflow-x-auto pb-1">
                  {history.length === 0 && <span className="font-mono-num text-[9.5px] italic opacity-55">Root anchor — play a move</span>}
                  {history.map((h, i) => {
                    const hasKey = boardMarks.some((m) => m.ply === i + 1) || treeMarks.some((m) => m.ply === i + 1);
                    return (
                      <div key={i} className="flex shrink-0 items-center rounded border overflow-hidden" style={{ borderColor: i === history.length - 1 ? 'var(--accent)' : 'var(--panel-border)', background: i === history.length - 1 ? 'var(--accent-soft)' : 'var(--btn-bg)' }}>
                        <button onClick={() => { setHistory(history.slice(0, i + 1)); setGameState(cloneState(h.state)); setDiffMode(false); setDiffIdx(null); }} className="px-1.5 py-0.5 font-mono-num text-[9.5px] font-semibold">
                          {i % 2 === 0 ? `${Math.floor(i / 2) + 1}.` : ''}{useGerman ? h.sanDE : h.sanEN}{hasKey ? ' •' : ''}
                        </button>
                        {h.grade && <span className="px-1 font-mono-num text-[8px] font-bold text-white" style={{ background: h.grade.color }}>{h.grade.badge}</span>}
                        <button onClick={() => { setDiffIdx(i); setCompareMode(false); setCompare3Mode(false); setDiffMode(true); }} className="border-l px-1 py-0.5 opacity-60 hover:opacity-100" style={{ borderColor: 'var(--panel-border)' }} title="Diff this move"><GitMerge className="w-2.5 h-2.5" /></button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </aside>
          )}

          {layoutMode === 'split' && (
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="Resize board and tree panels"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                const startX = e.clientX;
                const startW = leftW;
                const onMove = (ev: PointerEvent) => setLeftW(Math.max(300, Math.min(540, startW + (ev.clientX - startX))));
                const onUp = () => { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); };
                window.addEventListener('pointermove', onMove);
                window.addEventListener('pointerup', onUp);
              }}
              className="group hidden lg:flex w-2.5 shrink-0 cursor-col-resize items-center justify-center"
            >
              <span
                className="h-9 w-[2px] rounded-full opacity-80 transition-all duration-150 group-hover:h-14 group-hover:w-[2.5px] group-hover:opacity-100"
                style={{ background: 'var(--accent)' }}
              />
            </div>
          )}

          {layoutMode !== 'board' && (
            <main className="min-w-0 flex-1">
              <DecisionTreeCanvas
                treeMeta={treeMeta} isDark={isDark} useGerman={useGerman} useVintageScore={useVintageScore}
                animSpeed={animSpeed} pulsesOn={pulsesOn} hideSpoilers={hideSpoilers}
                maskLabel={kotovMode && !kotovRevealed ? `KOTOV MODE — Pin ${Math.max(1, 2 - kotovCandidates.length)} more candidate(s), then click COMPARE` : undefined}
                hoveredNode={hoveredNode} expandingNodeId={expandingNodeId}
                onHoverNode={setHoveredNode} onJumpNode={handleJumpNode} onExpandNode={handleExpandNode}
                waveKey={waveKey} fitKey={fitKey} titleLabel={studyTitle} activeMindLabel={activeProfile.label}
                activeLane={activeProfile.lane} soundRef={soundRef} onNotify={notify} exportApiRef={exportApiRef}
                treeDir={treeDir} onChangeTreeDir={(d) => { setTreeDir(d); notify(`TREE: ${d.toUpperCase()}`); }}
                transpositionsOn={transpositionsOn} onToggleTranspositions={() => setTranspositionsOn((v) => !v)}
                onReplayWave={() => { setExpandedEntry(null); setWaveKey((w) => w + 1); }}
                onFitView={() => setFitKey((f) => f + 1)}
                drawTool={drawTool} drawColor={drawColor} drawSize={drawSize} drawStamp={drawStamp}
                keyframeOnly={keyframeOnly} currentPly={currentPly}
                treeMarks={treeMarks} onAddTreeMark={addTreeMark} onDeleteTreeMark={deleteTreeMark} onUpdateTreeMark={updateTreeMark}
                pendingTreeText={pendingTreeText} onSetPendingTreeText={setPendingTreeText} onClearDrawTool={() => setDrawTool('none')}
                onCanvasReady={(cv) => { treeCanvasRef.current = cv; }}
              />
            </main>
          )}
        </div>

        <TheaterModal open={showTheater} gmTheme={gmTheme} onTheme={setGmTheme} onSelect={startGmStudy} onClose={() => setShowTheater(false)} />

        <AutopsyModal
          open={showAutopsy} tab={autopsyTab} storageKind={storageKind} savedScans={savedScans} activeScan={activeScan}
          motifTally={motifTally} pgnDraft={autopsyPgn} onTab={setAutopsyTab} onPgnDraft={setAutopsyPgn}
          onRunScan={runAutopsyScan} onJumpSwing={handleJumpSwing}
          onOpenScan={(s) => { setActiveScan(s); setAutopsyTab('scan'); }}
          onDeleteScan={async (id) => { await deleteScanById(id); setSavedScans((prev) => prev.filter((x) => x.id !== id)); if (activeScan?.id === id) setActiveScan(null); notify('DELETED SCAN'); }}
          onExportBackup={exportAutopsyBackup}
          onImportBackup={importAutopsyBackup}
          onStartGm={(gm) => { startGmStudy(gm); setShowAutopsy(false); }}
          onClose={() => setShowAutopsy(false)}
        />

        <BoardEditorModal
          open={showEditor} board={editorBoard} turn={editorTurn} castling={editorCastling}
          brush={editorBrush} error={editorError} fen={editorFen}
          onSetBoard={setEditorBoard} onSetTurn={setEditorTurn} onSetCastling={setEditorCastling}
          onSetBrush={setEditorBrush} onApply={applyEditorPosition} onClose={() => setShowEditor(false)}
        />

        <ShareLinkModal url={shareUrlBox} onCopy={() => { copyTextSafe(shareUrlBox); notify('COPIED SHARE LINK'); setShareUrlBox(''); }} onClose={() => setShareUrlBox('')} />

        <CommandPaletteModal
          open={showCmd} query={cmdQuery} idx={cmdIdx} actions={cmdActions}
          onQuery={setCmdQuery} onIdx={setCmdIdx}
          onRun={(fn) => { setShowCmd(false); fn(); }}
          onClose={() => setShowCmd(false)}
        />

        <PrintSheetModal
          open={showPrintSheet} title={studyTitle} subtitle={printSubtitle} mindLabel={activeProfile.label}
          evalLabel={formatScore(rootScore, treeMeta?.root?.matePly ?? null, useVintageScore)}
          wdlText={wdlText}
          fen={stateToFEN(gameState)} boardSvg={printBoardSvg} treeSvg={printTreeSvg} moveText={printMoveText}
          checklist={activeGm?.checklist || ['Identify top 2–3 candidate moves before checking the tree', 'Check opponent threats if you pass (Null-Move Radar)', 'Spot weak color complexes, outposts, or endgame squares']}
          checklistTitle={activeGm ? `GM Execution Checklist (${activeGm.year})` : '3-Step Solo Study Checklist'}
          coachHeadline={coach?.headline} coachSummary={coach?.summary}
          treeDirLabel={`${treeDir.toUpperCase()}${transpositionsOn ? ' · ⇄ Transpositions' : ''}`}
          colorComplexOn={colorComplexOn} transpositionsOn={transpositionsOn}
          brand={printBrand} onBrand={setPrintBrand}
          onSubtitle={setPrintSubtitle}
          onToggleHoles={() => setColorComplexOn((v) => !v)}
          onToggleTransp={() => setTranspositionsOn((v) => !v)}
          onDownloadHtml={downloadPrintableSheetHtml}
          onPrint={() => { try { window.print(); } catch { downloadPrintableSheetHtml(); } }}
          onClose={() => setShowPrintSheet(false)}
        />

        <PgnStudioModal
          open={showPgnStudio} pgnDraft={pgnDraft} games={pgnGames} activeGameIdx={pgnActiveIdx}
          activeNode={pgnActiveNode} useGerman={useGerman} repertoires={repertoires}
          onPgnDraft={setPgnDraft} onParse={handleParsePgn}
          onSelectGame={(idx) => { setPgnActiveIdx(idx); setPgnActiveNode(pgnGames[idx]?.root.children[0] ?? pgnGames[idx]?.root ?? null); }}
          onSelectNode={setPgnActiveNode}
          onLoadNodeToStudio={handleLoadPgnNodeToStudio}
          onExportCurrentStudy={() => {
            const game = convertHistoryToPgnGame(studyTitle, baseState, history, boardMarks);
            downloadTextFile(`${studyTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'variation'}.pgn`, game.rawPgn, 'application/x-chess-pgn');
            notify('EXPORTED STUDIO .PGN');
          }}
          onExportActiveTree={() => {
            const game = pgnGames[pgnActiveIdx];
            if (!game) return;
            downloadTextFile(`${(game.headers.Event ?? 'variation-tree').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.pgn`, serializePgnGame(game), 'application/x-chess-pgn');
            notify('EXPORTED LOSSLESS TREE .PGN');
          }}
          onSaveToLibrary={handleSavePgnToLibrary}
          onExtractToRepertoire={handleExtractPgnToRepertoire}
          onClose={() => setShowPgnStudio(false)}
        />

        <CalcTrainerModal
          open={showCalcTrainer} blindfoldMode={blindfoldMode}
          turnLabel={gameState.turn === 'w' ? 'WHITE' : 'BLACK'}
          fen={stateToFEN(gameState)} lines={calcLines} results={calcResults}
          onSetBlindfold={handleSetBlindfoldMode} onChangeLines={setCalcLines}
          onGrade={handleGradeCalc} onClearResults={() => setCalcResults(null)}
          onClose={() => setShowCalcTrainer(false)}
        />

        <RepertoireModal
          open={showRepertoire} repertoires={repertoires}
          currentFen={stateToFEN(gameState)} currentTurn={gameState.turn} useGerman={useGerman}
          onCreateRep={handleCreateRep}
          onDeleteRep={async (id) => { await idbDeleteRepertoire(id); setRepertoires((prev) => prev.filter((r) => r.id !== id)); notify('DELETED REPERTOIRE'); }}
          onAddCurrentCard={handleAddCurrentCard}
          onDeleteCard={async (repId, cardId) => {
            const rep = repertoires.find((r) => r.id === repId);
            if (!rep) return;
            const updated: Repertoire = { ...rep, updatedAt: new Date().toISOString(), cards: rep.cards.filter((c) => c.id !== cardId) };
            await idbSaveRepertoire(updated);
            setRepertoires((prev) => prev.map((r) => (r.id === repId ? updated : r)));
          }}
          onReviewCard={handleReviewCard}
          onLoadFen={handleLoadFenSimple}
          onOpenPgnStudio={() => { setShowRepertoire(false); setShowPgnStudio(true); }}
          onClose={() => setShowRepertoire(false)}
        />

        <BatchAutopsyModal
          open={showBatchAutopsy} reports={batchReports} activeReport={activeBatchReport} scanning={batchScanning}
          onRunBatch={handleRunBatchAutopsy}
          onCreateFsrsDeck={handleCreateFsrsFromBatch}
          onSelectReport={setActiveBatchReport}
          onDeleteReport={async (id) => {
            await idbDeleteBatchReport(id);
            setBatchReports((prev) => prev.filter((r) => r.id !== id));
            if (activeBatchReport?.id === id) setActiveBatchReport(null);
            notify('DELETED BATCH REPORT');
          }}
          onLoadGamePgn={(pgn) => {
            setPgnDraft(pgn);
            handleParsePgn(pgn);
            setShowBatchAutopsy(false);
            setShowPgnStudio(true);
          }}
          onStartGm={(gm) => { startGmStudy(gm); setShowBatchAutopsy(false); }}
          onClose={() => setShowBatchAutopsy(false)}
        />

        <OpeningExplorerModal
          open={showOpeningExplorer}
          currentFen={stateToFEN(gameState)}
          useGerman={useGerman}
          pgnLibrary={pgnLibrary}
          onLoadFen={(fen) => handleLoadFenSimple(fen, 'Personal Explorer Position')}
          onAddMoveToRepertoire={handleAddExplorerMoveToRep}
          onSeedSampleLibrary={handleSeedSampleExplorer}
          onClose={() => setShowOpeningExplorer(false)}
        />

        <StockfishModal
          open={showStockfish}
          snapshot={sfSnap}
          workerUrl={sfWorkerUrl}
          targetDepth={sfDepth}
          onChangeWorkerUrl={setSfWorkerUrl}
          onChangeDepth={setSfDepth}
          onAnalyze={handleRunStockfish}
          onStop={() => sfSessionRef.current?.stop()}
          onPlayUciMove={handlePlayStockfishUci}
          onClose={() => setShowStockfish(false)}
        />

        <RepertoireAuditModal
          open={showRepAudit}
          repertoires={repertoires}
          onLoadFen={(fen) => handleLoadFenSimple(fen, 'Repertoire Audit Position')}
          onClose={() => setShowRepAudit(false)}
        />

        <PracticalityModal
          open={showPracticality}
          gameState={gameState}
          useGerman={useGerman}
          onPlayUciMove={handlePlayStockfishUci}
          onClose={() => setShowPracticality(false)}
        />

        <OpponentDossierModal
          key={`${dossierSeed.player}-${dossierSeed.pgn.length}`}
          open={showDossier}
          initialPlayer={dossierSeed.player}
          initialPgn={dossierSeed.pgn}
          onNotify={notify}
          onClose={() => setShowDossier(false)}
        />

        <GameFetcherModal
          open={showGameFetcher}
          onSendToBatch={(label, pgn) => {
            setShowBatchAutopsy(true);
            handleRunBatchAutopsy(label, pgn);
          }}
          onSaveToLibrary={handleSaveFetchedToLibrary}
          onSendToDossier={(username, pgn) => {
            setDossierSeed({ player: username, pgn });
            setShowDossier(true);
          }}
          onNotify={notify}
          onClose={() => setShowGameFetcher(false)}
        />

        <ProHubModal
          open={showProHub}
          repertoireCount={repertoires.length}
          scanCount={savedScans.length}
          libraryCount={pgnLibrary.length}
          batchCount={batchReports.length}
          onInstallPack={handleInstallCuratedPack}
          onExportBackup={handleExportWorkspaceBackup}
          onImportBackupFile={handleImportWorkspaceBackup}
          onOpenWhiteLabelPrint={() => setShowPrintSheet(true)}
          onClose={() => setShowProHub(false)}
        />

        <CoachHubModal
          open={showCoachHub}
          currentFen={stateToFEN(gameState)}
          onLoadFen={handleLoadFenSimple}
          onNotify={notify}
          onClose={() => setShowCoachHub(false)}
        />

        <PatternExplorerModal
          open={showPatternExplorer} currentPattern={currentPattern} pgnLibrary={pgnLibrary}
          onStartGm={startGmStudy}
          onLoadPgnSummary={(s) => {
            setPgnDraft(s.rawPgn);
            handleParsePgn(s.rawPgn);
            setShowPgnStudio(true);
          }}
          onDeletePgnSummary={async (id) => {
            await idbDeletePgnSummary(id);
            setPgnLibrary((prev) => prev.filter((s) => s.id !== id));
            notify('REMOVED FROM LIBRARY');
          }}
          onClose={() => setShowPatternExplorer(false)}
        />

        <LessonRecorderModal
          open={showLessonRecorder} treeCanvasRef={treeCanvasRef} studyTitle={studyTitle}
          currentPly={currentPly} currentFen={stateToFEN(gameState)}
          boardMarks={boardMarks} treeMarks={treeMarks}
          onJumpKeyframe={handleJumpKeyframe} onRecordingChange={setLessonRecording} onNotify={notify}
          onClose={() => setShowLessonRecorder(false)}
        />

        {lessonRecording && !showLessonRecorder && (
          <button
            onClick={() => setShowLessonRecorder(true)}
            className="fixed top-14 right-4 z-40 inline-flex items-center gap-1.5 rounded-full border border-red-500/70 bg-red-600/90 px-3 py-1 font-mono-num text-[10px] font-bold text-white shadow-xl cursor-pointer animate-pulse"
          >
            REC — OPEN RECORDER
          </button>
        )}

        {toast && (
          <div className="pointer-events-none fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full px-4 py-1.5 font-mono-num text-[10px] font-bold tracking-wider shadow-xl" style={{ background: 'var(--ink)', color: 'var(--bg-canvas)' }}>
            {toast}
          </div>
        )}
      </div>
    </MotionConfig>
  );
}

export default function ChronosStudio() {
  return (
    <StudioErrorBoundary>
      <ChronosStudioInner />
    </StudioErrorBoundary>
  );
}
