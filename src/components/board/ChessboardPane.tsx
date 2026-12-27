'use client';

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import { FILES, getLaneHex, KOTOV_COLORS, PIECE_MAT, RANKS } from '@/config/constants';
import {
  analyzeColorComplex,
  analyzePieceMobility,
  analyzePositionalMap,
  detectTacticalHints
} from '@/engine/analyzers';
import {
  algToRC,
  findKing,
  generateLegalMoves,
  isInCheck,
  sqAlg
} from '@/engine/chessEngine';
import { distToSegment } from '@/lib/share';
import { PieceSvg } from '@/components/board/PieceSvg';
import type {
  ArrowOverlay,
  BlindfoldMode,
  BoardMark,
  ChessState,
  Color,
  DrawTool,
  EndgameGeometry,
  KotovCandidate,
  Move,
  MoveGrade,
  PieceType,
  SquareCoord,
  ThreatInfo,
  TreeNode
} from '@/types/chess';

// Monotonic ID generator for board marks (prevents Date.now() collisions)
let boardMarkSeq = 1;
const nextBoardMarkId = (prefix = 'bm') => `${prefix}_${Date.now().toString(36)}_${boardMarkSeq++}`;

// Complete SVG marker palette covering every dark & light color returned by getLaneHex()
const ARROW_PALETTE = [
  '#F5A623', '#EF4444', '#10B981', '#38BDF8', '#FAFAFA', '#EAB308',
  '#B4781E', '#DC2626', '#059669', '#0284C7', '#CA8A04',
  '#FB7185', '#E11D48', '#F97316', '#EA580C',
  '#22D3EE', '#0891B2', '#A78BFA', '#7C3AED'
] as const;

const ARROW_SET = new Set<string>(ARROW_PALETTE);

// Contrast-safe stamp foreground (fixes white-on-white invisible #FAFAFA stamps)
const stampTextColor = (hex: string) =>
  hex.toUpperCase() === '#FAFAFA' || hex.toUpperCase() === '#FFFFFF' ? '#09090B' : '#FFFFFF';

// Single shared coordinate resolver for flipped board text marks (render + hitTest + move)
function resolveBoardTextPos(m: BoardMark, flipped: boolean, toPt: (r: number, c: number) => { x: number; y: number }) {
  const base =
    m.customX !== undefined && m.customY !== undefined
      ? { x: m.customX, y: m.customY }
      : toPt(m.r ?? 0, m.c ?? 0);
  const needsMirror = m.flippedAtDraw !== undefined && m.flippedAtDraw !== flipped;
  return { x: needsMirror ? 800 - base.x : base.x, y: needsMirror ? 800 - base.y : base.y };
}

interface LaserStroke {
  color: string;
  pts: Array<{ x: number; y: number; ts: number }>;
}

interface PendingBoardText {
  r: number;
  c: number;
  pctX: number;
  pctY: number;
  customX: number;
  customY: number;
}

interface GhostPose {
  x: number;
  y: number;
  piece: PieceType;
  color: Color;
  segColor: string;
  trail: Array<{ x: number; y: number }>;
}

export interface ChessboardPaneProps {
  state: ChessState;
  baseState: ChessState;
  lastMove: Move | null;
  flipped: boolean;
  isPreview: boolean;
  previewNode: TreeNode | null;
  useGerman: boolean;
  isDark: boolean;
  gradeBadge: { r: number; c: number; grade: MoveGrade } | null;
  xrayOn: boolean;
  heatmapOn: boolean;
  hideSpoilers: boolean;
  threatInfo?: ThreatInfo | null;
  focusedThreatIdx?: number;
  endgameGeo?: EndgameGeometry | null;
  mobilityOn?: boolean;
  mobilitySq?: SquareCoord | null;
  onSelectMobilitySq?: (sq: SquareCoord | null) => void;
  colorComplexOn?: boolean;
  kotovMode?: boolean;
  kotovRevealed?: boolean;
  kotovCandidates?: KotovCandidate[];
  onPinKotovCandidate?: (mv: Move) => void;
  overlayArrows?: ArrowOverlay[];
  onCommitMove?: (mv: Move) => void;
  drawTool?: DrawTool;
  drawColor?: string;
  drawSize?: number;
  drawStamp?: string;
  keyframeOnly?: boolean;
  currentPly?: number;
  boardMarks?: BoardMark[];
  onAddBoardMark?: (m: BoardMark) => void;
  onDeleteBoardMark?: (id: string) => void;
  onUpdateBoardMark?: (id: string, patch: Partial<BoardMark>) => void;
  pendingBoardText: PendingBoardText | null;
  onSetPendingBoardText: (p: PendingBoardText | null) => void;
  onClearDrawTool?: () => void;
  ghostPlayChain?: BoardMark[] | null;
  onGhostFinished?: () => void;
  blindfoldMode?: BlindfoldMode;
}

export function ChessboardPane({
  state,
  baseState,
  lastMove,
  flipped,
  isPreview,
  previewNode,
  useGerman,
  isDark,
  gradeBadge,
  xrayOn,
  heatmapOn,
  hideSpoilers,
  threatInfo = null,
  focusedThreatIdx = 0,
  endgameGeo = null,
  mobilityOn = false,
  mobilitySq = null,
  onSelectMobilitySq,
  colorComplexOn = false,
  kotovMode = false,
  kotovRevealed = false,
  kotovCandidates = [],
  onPinKotovCandidate,
  overlayArrows = [],
  onCommitMove,
  drawTool = 'none',
  drawColor = '#F5A623',
  drawSize = 4.5,
  drawStamp = 'PIN',
  keyframeOnly = true,
  currentPly = 0,
  boardMarks = [],
  onAddBoardMark,
  onDeleteBoardMark,
  onUpdateBoardMark,
  pendingBoardText,
  onSetPendingBoardText,
  onClearDrawTool,
  ghostPlayChain = null,
  onGhostFinished,
  blindfoldMode = 'off'
}: ChessboardPaneProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const laserCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const boardLasersRef = useRef<LaserStroke[]>([]);
  const activeBoardLaserRef = useRef<LaserStroke | null>(null);
  const boardLaserCursorRef = useRef<{ x: number; y: number } | null>(null);
  const drawCfgRef = useRef({ drawTool, drawColor });
  drawCfgRef.current = { drawTool, drawColor };

  // Keep latest callback & board snapshot in refs so Ghost-Piece playback never restarts on hover/toast
  const onGhostFinishedRef = useRef(onGhostFinished);
  onGhostFinishedRef.current = onGhostFinished;
  const stateRef = useRef(state);
  stateRef.current = state;

  const markerPrefix = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const [selectedSq, setSelectedSq] = useState<SquareCoord | null>(null);
  const [dragState, setDragState] = useState<{ from: SquareCoord; piece: PieceType; color: Color; x: number; y: number } | null>(null);
  const [pendingPromo, setPendingPromo] = useState<{ from: SquareCoord; to: SquareCoord; color: Color } | null>(null);
  const [userArrows, setUserArrows] = useState<Array<{ fromR: number; fromC: number; toR: number; toC: number; color: string }>>([]);
  const [userRings, setUserRings] = useState<Array<{ r: number; c: number; color: string }>>([]);
  const [rDrag, setRDrag] = useState<{ fromR: number; fromC: number; toR: number; toC: number; color: string } | null>(null);
  const [activeStroke, setActiveStroke] = useState<{ color: string; size: number; pts: Array<{ r: number; c: number }> } | null>(null);
  const [activeConn, setActiveConn] = useState<{ fromR: number; fromC: number; toR: number; toC: number } | null>(null);
  const [activeRing, setActiveRing] = useState<{ r: number; c: number; cx: number; cy: number; radius: number; dragged: boolean } | null>(null);
  const [hoveredMarkId, setHoveredMarkId] = useState<string | null>(null);
  const [movingMark, setMovingMark] = useState<{ id: string; orig: BoardMark; startX: number; startY: number; dx: number; dy: number } | null>(null);
  const [textDraft, setTextDraft] = useState('');
  const [ghostPose, setGhostPose] = useState<GhostPose | null>(null);

  useEffect(() => {
    setSelectedSq(null);
    setUserArrows([]);
    setUserRings([]);
  }, [state, isPreview]);

  const toPt = useCallback(
    (r: number, c: number) => {
      const vr = flipped ? 7 - r : r;
      const vc = flipped ? 7 - c : c;
      return { x: vc * 100 + 50, y: vr * 100 + 50 };
    },
    [flipped]
  );
  const toPtRef = useRef(toPt);
  toPtRef.current = toPt;

  const sqFromClient = useCallback(
    (cx: number, cy: number, clamp = false) => {
      const rect = wrapRef.current?.getBoundingClientRect();
      if (!rect || rect.width === 0 || rect.height === 0) return null;
      const rx = clamp ? Math.max(0, Math.min(rect.width, cx - rect.left)) : cx - rect.left;
      const ry = clamp ? Math.max(0, Math.min(rect.height, cy - rect.top)) : cy - rect.top;
      let vc = Math.floor((rx / rect.width) * 8);
      let vr = Math.floor((ry / rect.height) * 8);
      if (!clamp && (vc < 0 || vc > 7 || vr < 0 || vr > 7)) return null;
      vc = Math.max(0, Math.min(7, vc));
      vr = Math.max(0, Math.min(7, vr));
      return {
        r: flipped ? 7 - vr : vr,
        c: flipped ? 7 - vc : vc,
        rx,
        ry,
        normX: (rx / rect.width) * 800,
        normY: (ry / rect.height) * 800
      };
    },
    [flipped]
  );

  const hitTestBoardMark = useCallback(
    (nx: number, ny: number): BoardMark | null => {
      const active = boardMarks.filter((m) => m.ply === null || m.ply === undefined || m.ply === currentPly);
      for (let i = active.length - 1; i >= 0; i--) {
        const m = active[i];
        if (m.kind === 'stamp') {
          const pt = toPt(m.r ?? 0, m.c ?? 0);
          if (Math.abs(nx - pt.x) < 58 && Math.abs(ny - pt.y) < 28) return m;
        } else if (m.kind === 'text') {
          const pos = resolveBoardTextPos(m, flipped, toPt);
          if (Math.abs(nx - pos.x) < 62 && Math.abs(ny - pos.y) < 28) return m;
        } else if (m.kind === 'ring') {
          const cPt = m.custom
            ? {
                x: m.flippedAtDraw === flipped ? (m.cx ?? 400) : 800 - (m.cx ?? 400),
                y: m.flippedAtDraw === flipped ? (m.cy ?? 400) : 800 - (m.cy ?? 400)
              }
            : toPt(m.r ?? 0, m.c ?? 0);
          const rad = m.radius ?? 42;
          const d = Math.hypot(nx - cPt.x, ny - cPt.y);
          if (Math.abs(d - rad) < 28 || d < 34) return m;
        } else if (m.kind === 'connector') {
          const a = toPt(m.fromR ?? 0, m.fromC ?? 0);
          const b = toPt(m.toR ?? 0, m.toC ?? 0);
          if (distToSegment(nx, ny, a.x, a.y, b.x, b.y) < 26) return m;
        } else if (m.kind === 'free' && m.pts && m.pts.length >= 2) {
          const flMatch = m.flippedAtDraw === flipped;
          for (let k = 1; k < m.pts.length; k++) {
            const p0 = m.pts[k - 1];
            const p1 = m.pts[k];
            const ax = flMatch ? (p0.c + 0.5) * 100 : 800 - (p0.c + 0.5) * 100;
            const ay = flMatch ? (p0.r + 0.5) * 100 : 800 - (p0.r + 0.5) * 100;
            const bx = flMatch ? (p1.c + 0.5) * 100 : 800 - (p1.c + 0.5) * 100;
            const by = flMatch ? (p1.r + 0.5) * 100 : 800 - (p1.r + 0.5) * 100;
            if (distToSegment(nx, ny, ax, ay, bx, by) < 26) return m;
          }
        }
      }
      return null;
    },
    [boardMarks, currentPly, flipped, toPt]
  );

  // Ref-guarded Ghost-Piece slide along A → B connector chains
  useEffect(() => {
    if (!ghostPlayChain || ghostPlayChain.length === 0) {
      setGhostPose(null);
      return;
    }
    let raf = 0;
    const first = ghostPlayChain[0];
    const pStart = stateRef.current.board[first.fromR ?? 0]?.[first.fromC ?? 0];
    const piece: PieceType = pStart?.type ?? 'n';
    const color: Color = pStart?.color ?? 'w';
    const SEG_MS = 640;
    const HOLD_MS = 220;
    const totalMs = ghostPlayChain.length * SEG_MS + HOLD_MS;
    const t0 = performance.now();

    const tick = (now: number) => {
      const elapsed = now - t0;
      if (elapsed >= totalMs) {
        setGhostPose(null);
        onGhostFinishedRef.current?.();
        return;
      }
      const segIdx = Math.min(ghostPlayChain.length - 1, Math.floor(elapsed / SEG_MS));
      const localT = Math.min(1, (elapsed - segIdx * SEG_MS) / SEG_MS);
      const ease = localT < 0.5 ? 4 * localT * localT * localT : 1 - Math.pow(-2 * localT + 2, 3) / 2;
      const seg = ghostPlayChain[segIdx];
      const ptFn = toPtRef.current;
      const a = ptFn(seg.fromR ?? 0, seg.fromC ?? 0);
      const b = ptFn(seg.toR ?? 0, seg.toC ?? 0);
      const trail: Array<{ x: number; y: number }> = [];
      for (let i = 0; i < segIdx; i++) {
        trail.push(
          ptFn(ghostPlayChain[i].fromR ?? 0, ghostPlayChain[i].fromC ?? 0),
          ptFn(ghostPlayChain[i].toR ?? 0, ghostPlayChain[i].toC ?? 0)
        );
      }
      trail.push(a, { x: a.x + (b.x - a.x) * ease, y: a.y + (b.y - a.y) * ease });
      setGhostPose({
        x: a.x + (b.x - a.x) * ease,
        y: a.y + (b.y - a.y) * ease,
        piece,
        color,
        segColor: seg.color || '#F5A623',
        trail
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [ghostPlayChain]);

  // Dedicated 60fps Board Laser Canvas
  useEffect(() => {
    let raf = 0;
    const renderLaser = () => {
      raf = requestAnimationFrame(renderLaser);
      const cv = laserCanvasRef.current;
      if (!cv) return;
      const ctx = cv.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, 800, 800);
      const now = Date.now();
      const FADE_MS = 1100;
      boardLasersRef.current = boardLasersRef.current.filter((s) => {
        s.pts = s.pts.filter((p) => now - p.ts < FADE_MS);
        return s.pts.length > 0;
      });
      for (const stroke of boardLasersRef.current) {
        const pts = stroke.pts;
        if (pts.length >= 2) {
          ctx.save();
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          for (let i = 1; i < pts.length; i++) {
            const life = Math.max(0, 1 - (now - pts[i].ts) / FADE_MS);
            if (life <= 0.01) continue;
            ctx.globalAlpha = life * 0.55;
            ctx.strokeStyle = stroke.color;
            ctx.lineWidth = 6 + life * 18;
            ctx.beginPath();
            ctx.moveTo(pts[i - 1].x, pts[i - 1].y);
            ctx.lineTo(pts[i].x, pts[i].y);
            ctx.stroke();
            ctx.globalAlpha = life * 0.95;
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 2 + life * 6;
            ctx.beginPath();
            ctx.moveTo(pts[i - 1].x, pts[i - 1].y);
            ctx.lineTo(pts[i].x, pts[i].y);
            ctx.stroke();
          }
          const tip = pts[pts.length - 1];
          const tl = Math.max(0, 1 - (now - tip.ts) / FADE_MS);
          if (tl > 0.04) {
            ctx.globalAlpha = tl;
            ctx.fillStyle = stroke.color;
            ctx.beginPath();
            ctx.arc(tip.x, tip.y, 17 * tl, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.arc(tip.x, tip.y, 8.5 * tl, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      }
      const cfg = drawCfgRef.current;
      const cur = boardLaserCursorRef.current;
      if (cfg.drawTool === 'laser' && cur) {
        ctx.save();
        const g = ctx.createRadialGradient(cur.x, cur.y, 2, cur.x, cur.y, 28);
        g.addColorStop(0, cfg.drawColor);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cur.x, cur.y, 28, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = cfg.drawColor;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(cur.x, cur.y, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    };
    raf = requestAnimationFrame(renderLaser);
    return () => cancelAnimationFrame(raf);
  }, []);

  const legalForSrc = useMemo(() => {
    const src = dragState?.from || selectedSq;
    if (isPreview || !src) return [];
    return generateLegalMoves(state).filter((m) => m.fromR === src.r && m.fromC === src.c);
  }, [dragState, selectedSq, isPreview, state]);

  const checkKing = useMemo(() => (isInCheck(state.board, state.turn) ? findKing(state.board, state.turn) : null), [state]);
  const tacHints = useMemo(() => (xrayOn && !hideSpoilers ? detectTacticalHints(state) : []), [state, xrayOn, hideSpoilers]);
  const posMap = useMemo(() => (heatmapOn && !hideSpoilers ? analyzePositionalMap(state) : null), [state, heatmapOn, hideSpoilers]);
  const mobData = useMemo(
    () => (mobilityOn && mobilitySq && !hideSpoilers ? analyzePieceMobility(state, mobilitySq.r, mobilitySq.c) : null),
    [mobilityOn, mobilitySq, state, hideSpoilers]
  );
  const complexData = useMemo(() => (colorComplexOn && !hideSpoilers ? analyzeColorComplex(state) : null), [colorComplexOn, state, hideSpoilers]);

  const captured = useMemo(() => {
    const count = (s: ChessState) => {
      const m: Record<Color, Record<Exclude<PieceType, 'k'>, number>> = {
        w: { p: 0, n: 0, b: 0, r: 0, q: 0 },
        b: { p: 0, n: 0, b: 0, r: 0, q: 0 }
      };
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = s.board[r][c];
          if (p && p.type !== 'k') m[p.color][p.type]++;
        }
      }
      return m;
    };
    const a = count(baseState || state);
    const b = count(state);
    const ord: Array<Exclude<PieceType, 'k'>> = ['q', 'r', 'b', 'n', 'p'];
    const byW: PieceType[] = [];
    const byB: PieceType[] = [];
    ord.forEach((t) => {
      for (let i = 0; i < Math.max(0, a.b[t] - b.b[t]); i++) byW.push(t);
      for (let i = 0; i < Math.max(0, a.w[t] - b.w[t]); i++) byB.push(t);
    });
    const adv = ord.reduce((s, t) => s + (b.w[t] - b.b[t]) * PIECE_MAT[t], 0);
    return { byW, byB, adv };
  }, [baseState, state]);

  const tryMove = useCallback(
    (from: SquareCoord, to: SquareCoord) => {
      const matches = generateLegalMoves(state).filter(
        (m) => m.fromR === from.r && m.fromC === from.c && m.toR === to.r && m.toC === to.c
      );
      if (matches.length === 0) return false;
      if (kotovMode && !kotovRevealed) {
        onPinKotovCandidate?.(matches[0]);
        setSelectedSq(null);
        return true;
      }
      if (matches.some((m) => m.promo)) {
        setPendingPromo({ from, to, color: state.turn });
        setSelectedSq(null);
        return true;
      }
      onCommitMove?.(matches[0]);
      setSelectedSq(null);
      return true;
    },
    [state, kotovMode, kotovRevealed, onPinKotovCandidate, onCommitMove]
  );

  const commitBoardText = useCallback(() => {
    if (!pendingBoardText) return;
    const trimmed = textDraft.trim();
    if (trimmed) {
      onAddBoardMark?.({
        id: nextBoardMarkId('bm'),
        kind: 'text',
        r: pendingBoardText.r,
        c: pendingBoardText.c,
        customX: pendingBoardText.customX,
        customY: pendingBoardText.customY,
        pctX: pendingBoardText.pctX,
        pctY: pendingBoardText.pctY,
        flippedAtDraw: flipped,
        text: trimmed,
        color: drawColor,
        ply: keyframeOnly ? currentPly : null
      });
    }
    setTextDraft('');
    onSetPendingBoardText(null);
    onClearDrawTool?.();
  }, [pendingBoardText, textDraft, flipped, drawColor, keyframeOnly, currentPly, onAddBoardMark, onSetPendingBoardText, onClearDrawTool]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const hit = sqFromClient(e.clientX, e.clientY, true);
    if (!hit) return;

    if (drawTool !== 'none' && e.button === 0) {
      e.stopPropagation();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture failures on synthetic events
      }
      const plyVal = keyframeOnly ? currentPly : null;
      if (drawTool === 'erase') {
        const mk = hitTestBoardMark(hit.normX, hit.normY);
        if (mk) onDeleteBoardMark?.(mk.id);
      } else if (drawTool === 'move') {
        const mk = hitTestBoardMark(hit.normX, hit.normY);
        if (mk) setMovingMark({ id: mk.id, orig: mk, startX: hit.normX, startY: hit.normY, dx: 0, dy: 0 });
      } else if (drawTool === 'free') {
        setActiveStroke({ color: drawColor, size: drawSize, pts: [{ r: hit.normY / 100 - 0.5, c: hit.normX / 100 - 0.5 }] });
      } else if (drawTool === 'laser') {
        const s: LaserStroke = { color: drawColor, pts: [{ x: hit.normX, y: hit.normY, ts: Date.now() }] };
        activeBoardLaserRef.current = s;
        boardLasersRef.current.push(s);
        boardLaserCursorRef.current = { x: hit.normX, y: hit.normY };
      } else if (drawTool === 'connector') {
        setActiveConn({ fromR: hit.r, fromC: hit.c, toR: hit.r, toC: hit.c });
      } else if (drawTool === 'ring') {
        setActiveRing({ r: hit.r, c: hit.c, cx: hit.normX, cy: hit.normY, radius: 0, dragged: false });
      } else if (drawTool === 'stamp') {
        onAddBoardMark?.({ id: nextBoardMarkId('bm'), kind: 'stamp', r: hit.r, c: hit.c, text: drawStamp, color: drawColor, ply: plyVal });
      } else if (drawTool === 'text') {
        setTextDraft('');
        onSetPendingBoardText({ r: hit.r, c: hit.c, pctX: (hit.normX / 800) * 100, pctY: (hit.normY / 800) * 100, customX: hit.normX, customY: hit.normY });
      }
      return;
    }

    if (e.button === 2 && !isPreview) {
      e.preventDefault();
      setRDrag({ fromR: hit.r, fromC: hit.c, toR: hit.r, toC: hit.c, color: e.shiftKey ? '#EF4444' : e.altKey ? '#10B981' : '#F5A623' });
      return;
    }

    if (mobilityOn && e.button === 0 && !selectedSq && state.board[hit.r]?.[hit.c]) {
      onSelectMobilitySq?.({ r: hit.r, c: hit.c });
    }

    if (isPreview || pendingPromo || e.button !== 0) return;
    setUserArrows([]);
    setUserRings([]);
    if (selectedSq && tryMove(selectedSq, hit)) return;
    const p = state.board[hit.r]?.[hit.c];
    if (p && p.color === state.turn) {
      setSelectedSq({ r: hit.r, c: hit.c });
      setDragState({ from: { r: hit.r, c: hit.c }, piece: p.type, color: p.color, x: hit.rx, y: hit.ry });
      if (mobilityOn) onSelectMobilitySq?.({ r: hit.r, c: hit.c });
    } else {
      setSelectedSq(null);
    }
  };

  useEffect(() => {
    if (!dragState && !rDrag && !activeStroke && !activeConn && !activeRing && !movingMark) return;
    const onMove = (e: PointerEvent) => {
      const hit = sqFromClient(e.clientX, e.clientY, true);
      if (movingMark && hit) {
        setMovingMark((mm) => (mm ? { ...mm, dx: hit.normX - mm.startX, dy: hit.normY - mm.startY } : null));
      }
      if (activeStroke && hit) {
        setActiveStroke((s) => (s ? { ...s, pts: [...s.pts, { r: hit.normY / 100 - 0.5, c: hit.normX / 100 - 0.5 }] } : null));
      }
      if (activeConn && hit) setActiveConn((c) => (c ? { ...c, toR: hit.r, toC: hit.c } : null));
      if (activeRing && hit) {
        const d = Math.hypot(hit.normX - activeRing.cx, hit.normY - activeRing.cy);
        setActiveRing((rg) => (rg ? { ...rg, radius: d, dragged: d > 18 } : null));
      }
      if (dragState && wrapRef.current) {
        const rect = wrapRef.current.getBoundingClientRect();
        setDragState((d) => (d ? { ...d, x: e.clientX - rect.left, y: e.clientY - rect.top } : null));
      }
      if (rDrag && hit) setRDrag((rd) => (rd ? { ...rd, toR: hit.r, toC: hit.c } : null));
    };

    const onUp = (e: PointerEvent) => {
      const hit = sqFromClient(e.clientX, e.clientY, true);
      const plyVal = keyframeOnly ? currentPly : null;
      if (movingMark && hit) {
        const { orig, dx, dy } = movingMark;
        if (Math.hypot(dx, dy) > 4) {
          if (orig.kind === 'stamp') {
            onUpdateBoardMark?.(orig.id, { r: hit.r, c: hit.c });
          } else if (orig.kind === 'text') {
            // Use unified flipped position so dragged text never teleports across the board
            const visPos = resolveBoardTextPos(orig, flipped, toPt);
            const nx = visPos.x + dx;
            const ny = visPos.y + dy;
            onUpdateBoardMark?.(orig.id, {
              customX: nx,
              customY: ny,
              pctX: (nx / 800) * 100,
              pctY: (ny / 800) * 100,
              flippedAtDraw: flipped
            });
          } else if (orig.kind === 'ring') {
            if (orig.custom) {
              const bx = orig.flippedAtDraw === flipped ? (orig.cx ?? 400) : 800 - (orig.cx ?? 400);
              const by = orig.flippedAtDraw === flipped ? (orig.cy ?? 400) : 800 - (orig.cy ?? 400);
              onUpdateBoardMark?.(orig.id, { cx: bx + dx, cy: by + dy, flippedAtDraw: flipped });
            } else {
              onUpdateBoardMark?.(orig.id, { r: hit.r, c: hit.c });
            }
          } else if (orig.kind === 'connector') {
            const dr = Math.round((flipped ? -dy : dy) / 100);
            const dc = Math.round((flipped ? -dx : dx) / 100);
            onUpdateBoardMark?.(orig.id, {
              fromR: Math.max(0, Math.min(7, (orig.fromR ?? 0) + dr)),
              fromC: Math.max(0, Math.min(7, (orig.fromC ?? 0) + dc)),
              toR: Math.max(0, Math.min(7, (orig.toR ?? 0) + dr)),
              toC: Math.max(0, Math.min(7, (orig.toC ?? 0) + dc))
            });
          } else if (orig.kind === 'free' && orig.pts) {
            const dr = dy / 100;
            const dc = dx / 100;
            const sgn = orig.flippedAtDraw === flipped ? 1 : -1;
            onUpdateBoardMark?.(orig.id, { pts: orig.pts.map((pt) => ({ r: pt.r + dr * sgn, c: pt.c + dc * sgn })) });
          }
        }
        setMovingMark(null);
      }
      if (activeStroke) {
        if (activeStroke.pts.length >= 2) {
          onAddBoardMark?.({
            id: nextBoardMarkId('bm'),
            kind: 'free',
            color: activeStroke.color,
            size: activeStroke.size,
            pts: activeStroke.pts,
            flippedAtDraw: flipped,
            ply: plyVal
          });
        }
        setActiveStroke(null);
      }
      if (activeConn) {
        if (activeConn.fromR !== activeConn.toR || activeConn.fromC !== activeConn.toC) {
          onAddBoardMark?.({
            id: nextBoardMarkId('bm'),
            kind: 'connector',
            ...activeConn,
            color: drawColor,
            size: drawSize,
            ply: plyVal
          });
        }
        setActiveConn(null);
      }
      if (activeRing) {
        if (activeRing.dragged && activeRing.radius > 18) {
          onAddBoardMark?.({
            id: nextBoardMarkId('bm'),
            kind: 'ring',
            custom: true,
            cx: activeRing.cx,
            cy: activeRing.cy,
            radius: activeRing.radius,
            flippedAtDraw: flipped,
            color: drawColor,
            size: drawSize,
            ply: plyVal
          });
        } else {
          onAddBoardMark?.({
            id: nextBoardMarkId('bm'),
            kind: 'ring',
            r: activeRing.r,
            c: activeRing.c,
            radius: 42,
            color: drawColor,
            size: drawSize,
            ply: plyVal
          });
        }
        setActiveRing(null);
      }
      if (dragState) {
        const drop = sqFromClient(e.clientX, e.clientY, false);
        if (drop && (drop.r !== dragState.from.r || drop.c !== dragState.from.c)) tryMove(dragState.from, drop);
        setDragState(null);
      }
      if (rDrag) {
        const drop = sqFromClient(e.clientX, e.clientY, false);
        if (drop && rDrag.fromR === drop.r && rDrag.fromC === drop.c) {
          setUserRings((prev) =>
            prev.some((x) => x.r === drop.r && x.c === drop.c)
              ? prev.filter((x) => !(x.r === drop.r && x.c === drop.c))
              : [...prev, { r: drop.r, c: drop.c, color: rDrag.color }]
          );
        } else if (drop) {
          setUserArrows((prev) => {
            const idx = prev.findIndex((x) => x.fromR === rDrag.fromR && x.fromC === rDrag.fromC && x.toR === drop.r && x.toC === drop.c);
            return idx >= 0 ? prev.filter((_, i) => i !== idx) : [...prev, { fromR: rDrag.fromR, fromC: rDrag.fromC, toR: drop.r, toC: drop.c, color: rDrag.color }];
          });
        }
        setRDrag(null);
      }
    };

    const onCancel = () => {
      setDragState(null);
      setRDrag(null);
      setActiveStroke(null);
      setActiveConn(null);
      setActiveRing(null);
      setMovingMark(null);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
    };
  }, [dragState, rDrag, activeStroke, activeConn, activeRing, movingMark, sqFromClient, tryMove, toPt, drawColor, drawSize, keyframeOnly, currentPly, flipped, onAddBoardMark, onUpdateBoardMark]);

  const previewArrow = useMemo(() => {
    if (!isPreview || !lastMove) return null;
    const a = toPt(lastMove.fromR, lastMove.fromC);
    const b = toPt(lastMove.toR, lastMove.toC);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.max(1, Math.hypot(dx, dy));
    const color = previewNode?.isCheck ? '#EF4444' : getLaneHex(previewNode?.lane || 'default', isDark);
    return { x1: a.x, y1: a.y, x2: b.x - (dx / len) * 18, y2: b.y - (dy / len) * 18, color };
  }, [isPreview, lastMove, previewNode, isDark, toPt]);

  const activeThreat = threatInfo && !hideSpoilers ? threatInfo.threats[focusedThreatIdx] || threatInfo.threats[0] : null;
  const markerIdFor = (hex: string) => `${markerPrefix}-ah-${(ARROW_SET.has(hex) ? hex : '#F5A623').replace('#', '')}`;

  const renderTray = (list: PieceType[], color: Color, adv: number) => (
    <div className="flex min-h-[18px] items-center justify-between px-1">
      <div className="flex flex-wrap gap-0.5">
        {list.map((t, i) => (
          <div key={`${color}-${t}-${i}`} className="w-3.5 h-3.5">
            <PieceSvg color={color} type={t} className="w-full h-full" />
          </div>
        ))}
      </div>
      {adv > 0 && (
        <span className="font-mono-num text-[9px] font-bold px-1 rounded" style={{ background: 'var(--btn-bg)', color: 'var(--ink-soft)' }}>
          +{adv}
        </span>
      )}
    </div>
  );

  const previewBg = previewNode ? getLaneHex(previewNode.lane, isDark) : 'var(--accent)';
  const previewFg = stampTextColor(previewBg);

  return (
    <div className="flex w-full flex-col gap-1 select-none">
      {renderTray(flipped ? captured.byW : captured.byB, flipped ? 'b' : 'w', flipped ? Math.max(0, captured.adv) : Math.max(0, -captured.adv))}

      <div
        ref={wrapRef}
        onPointerDown={handlePointerDown}
        onPointerMove={(e) => {
          const hit = sqFromClient(e.clientX, e.clientY, true);
          if (!hit) return;
          if (drawTool === 'erase' || drawTool === 'move') {
            const mk = hitTestBoardMark(hit.normX, hit.normY);
            setHoveredMarkId(mk ? mk.id : null);
          } else if (hoveredMarkId) {
            setHoveredMarkId(null);
          }
          if (drawTool !== 'laser') return;
          boardLaserCursorRef.current = { x: hit.normX, y: hit.normY };
          if (activeBoardLaserRef.current) {
            if (e.buttons === 0) {
              activeBoardLaserRef.current = null;
              return;
            }
            activeBoardLaserRef.current.pts.push({ x: hit.normX, y: hit.normY, ts: Date.now() });
          }
        }}
        onPointerUp={() => { activeBoardLaserRef.current = null; }}
        onPointerCancel={() => { activeBoardLaserRef.current = null; boardLaserCursorRef.current = null; }}
        onLostPointerCapture={() => { activeBoardLaserRef.current = null; }}
        onPointerLeave={() => { setHoveredMarkId(null); if (!activeBoardLaserRef.current) boardLaserCursorRef.current = null; }}
        onContextMenu={(e) => e.preventDefault()}
        className={`relative aspect-square w-full overflow-hidden rounded-xl border shadow-lg touch-none ${
          drawTool === 'laser'
            ? 'cursor-none'
            : drawTool === 'move'
              ? 'cursor-move'
              : drawTool !== 'none'
                ? 'cursor-crosshair'
                : 'cursor-pointer'
        }`}
        style={{ borderColor: drawTool !== 'none' ? 'var(--accent)' : kotovMode && !kotovRevealed ? 'var(--compare-b)' : 'var(--panel-border)' }}
      >
        {blindfoldMode !== 'off' && (
          <div className="pointer-events-none absolute top-2 left-1/2 z-30 -translate-x-1/2 rounded-full border border-sky-400/70 bg-zinc-950/90 px-2.5 py-0.5 font-mono-num text-[8.5px] font-bold tracking-wider text-sky-300 shadow">
            {blindfoldMode === 'blindfold' ? 'BLINDFOLD — VISUALIZE' : 'FROZEN CALC VIEW'}
          </div>
        )}
        {/* 8x8 Chessboard Grid */}
        <div className="grid h-full w-full grid-cols-8 grid-rows-8">
          {Array.from({ length: 64 }).map((_, i) => {
            const vr = Math.floor(i / 8);
            const vc = i % 8;
            const r = flipped ? 7 - vr : vr;
            const c = flipped ? 7 - vc : vc;
            const sq = sqAlg(r, c);
            const p = state.board[r][c];
            const isLight = (r + c) % 2 === 0;
            const isLast = Boolean(lastMove && ((lastMove.fromR === r && lastMove.fromC === c) || (lastMove.toR === r && lastMove.toC === c)));
            const isSel = Boolean(!isPreview && selectedSq && selectedSq.r === r && selectedSq.c === c);
            const isChk = Boolean(checkKing && checkKing.r === r && checkKing.c === c);
            const mvHint = !isPreview ? legalForSrc.find((m) => m.toR === r && m.toC === c) : null;
            const ring = userRings.find((x) => x.r === r && x.c === c);
            const ctrl = posMap?.control[sq];
            const heatCol = ctrl && ctrl.net > 0 ? `rgba(56,189,248,${Math.min(0.42, 0.12 + ctrl.net * 0.1)})` : ctrl && ctrl.net < 0 ? `rgba(245,166,35,${Math.min(0.42, 0.12 + Math.abs(ctrl.net) * 0.1)})` : undefined;
            const isOutpost = posMap?.outposts.find((o) => o.sq === sq);
            const isPassed = posMap?.passedPawns.some((pp) => pp.sq === sq);
            const isIso = posMap?.isolatedPawns.some((ip) => ip.sq === sq);
            const isMobOpen = mobData?.openSquares.some((s) => s.r === r && s.c === c);
            const isMobCap = mobData?.captureSquares.some((s) => s.r === r && s.c === c);
            const isMobBlk = mobData?.blockedSquares.find((s) => s.r === r && s.c === c);
            const isMobSrc = Boolean(mobData && mobData.r === r && mobData.c === c);
            const isEndgameKey = endgameGeo?.keySquares.some((k) => k.r === r && k.c === c);
            const isWrongCorner = endgameGeo?.wrongColorRookPawn?.corner === sq;
            const hole = complexData?.weakSquares.find((w) => w.r === r && w.c === c);

            return (
              <div key={sq} className="relative flex items-center justify-center" style={{ backgroundColor: isLight ? 'var(--sq-light)' : 'var(--sq-dark)' }}>
                {heatCol && <div className="absolute inset-0 pointer-events-none" style={{ backgroundColor: heatCol }} />}
                {hole && (
                  <div
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      backgroundImage: hole.isDarkSq
                        ? 'repeating-linear-gradient(-45deg, rgba(168,85,247,0.28) 0 4px, rgba(168,85,247,0.06) 4px 10px)'
                        : 'repeating-linear-gradient(45deg, rgba(244,63,94,0.28) 0 4px, rgba(244,63,94,0.06) 4px 10px)',
                      boxShadow: `inset 0 0 0 1.5px ${hole.isDarkSq ? 'rgba(168,85,247,0.68)' : 'rgba(244,63,94,0.68)'}`
                    }}
                  />
                )}
                {isLast && <div className="absolute inset-0 pointer-events-none" style={{ backgroundColor: 'var(--sq-last)' }} />}
                {isSel && <div className="absolute inset-0 pointer-events-none" style={{ backgroundColor: 'var(--sq-sel)', boxShadow: 'inset 0 0 0 2px var(--accent)' }} />}
                {isMobSrc && <div className="absolute inset-0 pointer-events-none" style={{ boxShadow: `inset 0 0 0 3px ${mobData?.isBadBishop ? '#EF4444' : '#10B981'}` }} />}
                {isMobOpen && <div className="absolute inset-0 pointer-events-none" style={{ backgroundColor: 'rgba(16,185,129,0.22)' }} />}
                {isMobCap && <div className="absolute inset-0 pointer-events-none" style={{ backgroundColor: 'rgba(56,189,248,0.25)', boxShadow: 'inset 0 0 0 2px #38BDF8' }} />}
                {isMobBlk && <div className="absolute inset-0 pointer-events-none" style={{ backgroundColor: isMobBlk.isOwnPawn ? 'rgba(245,166,35,0.34)' : 'rgba(161,161,170,0.2)' }} />}
                {isChk && <div className="absolute inset-0 pointer-events-none opacity-80" style={{ background: 'radial-gradient(circle, var(--check) 0%, transparent 72%)' }} />}
                {isEndgameKey && <div className="absolute inset-0 pointer-events-none flex items-center justify-center"><span className="w-2.5 h-2.5 rounded-full bg-emerald-400/80 shadow" /></div>}
                {isWrongCorner && <div className="absolute inset-0 pointer-events-none flex items-center justify-center text-red-500 font-bold text-lg">✕</div>}
                {ring && <div className="absolute inset-[6%] rounded-full pointer-events-none" style={{ border: `3px solid ${ring.color}` }} />}
                {vc === 0 && <span className="absolute top-0.5 left-1 font-mono-num text-[8px] font-bold opacity-55 pointer-events-none">{RANKS[r]}</span>}
                {vr === 7 && <span className="absolute bottom-0.5 right-1 font-mono-num text-[8px] font-bold opacity-55 pointer-events-none">{FILES[c]}</span>}
                {isOutpost && <span className="absolute top-0.5 right-0.5 z-10 w-3 h-3 rounded-sm text-[7px] font-bold flex items-center justify-center text-white" style={{ background: isOutpost.color === 'w' ? '#0284C7' : '#B4781E' }}>◆</span>}
                {!isOutpost && isPassed && <span className="absolute top-0.5 right-0.5 z-10 px-0.5 rounded text-[7px] font-bold text-white bg-emerald-500">▲</span>}
                {hole && !isOutpost && !isPassed && (
                  <span className="absolute top-0.5 right-0.5 z-10 px-0.5 rounded font-mono-num text-[7px] font-bold text-white shadow" style={{ background: hole.isDarkSq ? '#9333EA' : '#E11D48' }}>
                    {hole.side.toUpperCase()}{hole.isDarkSq ? 'D' : 'L'}
                  </span>
                )}
                {isIso && <span className="absolute bottom-0.5 left-1 z-10 w-2 h-2 rounded-full border border-orange-400 bg-orange-500/35" />}
                {isMobOpen && !p && <span className="w-[22%] h-[22%] rounded-full bg-emerald-400/80 pointer-events-none" />}
                {isMobBlk && <span className="absolute top-0.5 right-0.5 z-20 px-0.5 rounded text-[7px] font-bold text-white bg-amber-500">{isMobBlk.isOwnPawn ? '✕' : '•'}</span>}
                {p && !(dragState?.from.r === r && dragState?.from.c === c) && (
                  blindfoldMode === 'blindfold' ? (
                    <span
                      className="relative z-10 w-[34%] h-[34%] rounded-full border-2 pointer-events-none opacity-65"
                      style={{
                        background: p.color === 'w' ? 'var(--piece-w-fill)' : 'var(--piece-b-fill)',
                        borderColor: p.color === 'w' ? 'var(--piece-w-stroke)' : 'var(--piece-b-stroke)'
                      }}
                    />
                  ) : (
                    <PieceSvg color={p.color} type={p.type} className="w-[84%] h-[84%] relative z-10 pointer-events-none" />
                  )
                )}
                {gradeBadge && gradeBadge.r === r && gradeBadge.c === c && !isPreview && (
                  <span className="ct-pop absolute top-0.5 right-0.5 z-20 px-1 rounded-full font-mono-num text-[9px] font-bold text-white shadow" style={{ background: gradeBadge.grade.color }}>
                    {gradeBadge.grade.badge}
                  </span>
                )}
                {mvHint && (
                  mvHint.capture || mvHint.isEp ? (
                    <span className="absolute inset-[7%] z-20 rounded-full border-[3px] opacity-80 pointer-events-none" style={{ borderColor: 'var(--check)' }} />
                  ) : (
                    <span className="absolute z-20 w-[26%] h-[26%] rounded-full opacity-75 pointer-events-none" style={{ background: kotovMode && !kotovRevealed ? 'var(--compare-b)' : 'var(--accent)' }} />
                  )
                )}
              </div>
            );
          })}
        </div>

        {/* SVG Vector Layer */}
        <svg className="absolute inset-0 z-20 w-full h-full pointer-events-none" viewBox="0 0 800 800" preserveAspectRatio="none">
          <defs>
            {ARROW_PALETTE.map((hex) => (
              <marker key={hex} id={markerIdFor(hex)} markerWidth="5" markerHeight="5" refX="3.6" refY="2.5" orient="auto">
                <polygon points="0 0, 5 2.5, 0 5" fill={hex} />
              </marker>
            ))}
          </defs>

          {endgameGeo?.squares.map((sq, i) => {
            const c0 = flipped ? 7 - sq.cMax : sq.cMin;
            const c1 = flipped ? 7 - sq.cMin : sq.cMax;
            const r0 = flipped ? 7 - sq.rMax : sq.rMin;
            const r1 = flipped ? 7 - sq.rMin : sq.rMax;
            const col = sq.caught ? '#EF4444' : '#10B981';
            return (
              <g key={`es-${i}`} opacity="0.74">
                <rect x={c0 * 100 + 4} y={r0 * 100 + 4} width={(c1 - c0 + 1) * 100 - 8} height={(r1 - r0 + 1) * 100 - 8} fill={col} fillOpacity="0.1" stroke={col} strokeWidth="6" strokeDasharray="16,10" rx="10" />
                <text x={c0 * 100 + 16} y={r0 * 100 + 32} fill={col} fontSize="22" fontWeight="700" fontFamily="ui-monospace, monospace">{sq.caught ? 'CAUGHT' : 'PROMOTES!'}</text>
              </g>
            );
          })}

          {endgameGeo?.opposition && (() => {
            const f = algToRC(endgameGeo.opposition.from);
            const t = algToRC(endgameGeo.opposition.to);
            const a = toPt(f.r, f.c);
            const b = toPt(t.r, t.c);
            const mx = (a.x + b.x) * 0.5;
            const my = (a.y + b.y) * 0.5;
            return (
              <g opacity="0.9">
                <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#38BDF8" strokeWidth="7" strokeDasharray="14,10" />
                <rect x={mx - 58} y={my - 15} width="116" height="30" rx="8" fill="#09090B" fillOpacity="0.88" stroke="#38BDF8" strokeWidth="3" />
                <text x={mx} y={my + 6} textAnchor="middle" fill="#38BDF8" fontSize="17" fontWeight="700" fontFamily="ui-monospace, monospace">{endgameGeo.opposition.kind}</text>
              </g>
            );
          })()}

          {posMap?.pawnBreaks.map((pb, i) => {
            const fr = algToRC(pb.from);
            const tr = algToRC(pb.to);
            const a = toPt(fr.r, fr.c);
            const b = toPt(tr.r, tr.c);
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const len = Math.max(1, Math.hypot(dx, dy));
            const col = pb.color === 'w' ? '#38BDF8' : '#F5A623';
            return <line key={`pb-${i}`} x1={a.x} y1={a.y} x2={b.x - (dx / len) * 18} y2={b.y - (dy / len) * 18} stroke={col} strokeWidth="8" strokeDasharray="12,10" strokeLinecap="round" opacity="0.72" markerEnd={`url(#${markerIdFor(col)})`} />;
          })}

          {overlayArrows.map((oa, i) => {
            const fr = algToRC(oa.from);
            const tr = algToRC(oa.to);
            const a = toPt(fr.r, fr.c);
            const b = toPt(tr.r, tr.c);
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const len = Math.max(1, Math.hypot(dx, dy));
            return <line key={`oa-${i}`} x1={a.x} y1={a.y} x2={b.x - (dx / len) * 20} y2={b.y - (dy / len) * 20} stroke={oa.color} strokeWidth="9" strokeDasharray={oa.dashed ? '18,14' : undefined} strokeLinecap="round" opacity="0.82" markerEnd={`url(#${markerIdFor(oa.color)})`} />;
          })}

          {kotovMode && kotovCandidates.map((cand, i) => {
            const a = toPt(cand.move.fromR, cand.move.fromC);
            const b = toPt(cand.move.toR, cand.move.toC);
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const len = Math.max(1, Math.hypot(dx, dy));
            const col = cand.color || KOTOV_COLORS[i % KOTOV_COLORS.length];
            return (
              <g key={cand.id} opacity="0.9">
                <line x1={a.x} y1={a.y} x2={b.x - (dx / len) * 18} y2={b.y - (dy / len) * 18} stroke={col} strokeWidth="10" strokeLinecap="round" markerEnd={`url(#${markerIdFor(col)})`} />
                <circle cx={a.x} cy={a.y} r="18" fill={col} />
                <text x={a.x} y={a.y + 7} textAnchor="middle" fill="#09090B" fontSize="20" fontWeight="700" fontFamily="ui-monospace, monospace">C{i + 1}</text>
              </g>
            );
          })}

          {activeThreat && threatInfo?.threats.map((th, i) => {
            const fr = algToRC(th.from);
            const tr = algToRC(th.to);
            const a = toPt(fr.r, fr.c);
            const b = toPt(tr.r, tr.c);
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const len = Math.max(1, Math.hypot(dx, dy));
            const isF = i === focusedThreatIdx;
            const col = i === 0 ? '#EF4444' : '#F97316';
            return (
              <g key={`th-${i}`} opacity={isF ? 0.92 : 0.35}>
                <line x1={a.x} y1={a.y} x2={b.x - (dx / len) * 20} y2={b.y - (dy / len) * 20} stroke={col} strokeWidth={isF ? 11 : 7} strokeDasharray="16,10" strokeLinecap="round" markerEnd={`url(#${markerIdFor(col)})`} />
                <circle cx={b.x} cy={b.y} r="36" fill="none" stroke={col} strokeWidth="6" />
              </g>
            );
          })}

          {tacHints.map((h, i) => {
            if (h.kind === 'hanging') {
              const rc = algToRC(h.from);
              const c = toPt(rc.r, rc.c);
              return <circle key={`tx-${i}`} cx={c.x} cy={c.y} r="41" fill="none" stroke={h.color} strokeWidth="6" strokeDasharray="11,7" opacity="0.82" />;
            }
            const f = algToRC(h.from);
            const t = algToRC(h.kind === 'pin' && h.kingSq ? h.kingSq : h.to);
            const a = toPt(f.r, f.c);
            const b = toPt(t.r, t.c);
            const mid = h.kind === 'pin' ? (() => { const m = algToRC(h.to); return toPt(m.r, m.c); })() : null;
            return (
              <g key={`tx-${i}`} opacity={h.kind === 'check' ? 0.88 : 0.72}>
                <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={h.color} strokeWidth={h.kind === 'check' ? 9 : 6.5} strokeDasharray={h.kind === 'pin' ? '14,10' : h.kind === 'fork' ? '9,9' : undefined} strokeLinecap="round" />
                {mid ? (
                  <rect x={mid.x - 16} y={mid.y - 16} width="32" height="32" rx="6" transform={`rotate(45 ${mid.x} ${mid.y})`} fill="none" stroke={h.color} strokeWidth="6" />
                ) : (
                  <circle cx={b.x} cy={b.y} r={h.kind === 'check' ? 39 : 16} fill="none" stroke={h.color} strokeWidth={h.kind === 'check' ? 7 : 5} />
                )}
              </g>
            );
          })}

          {(rDrag && (rDrag.fromR !== rDrag.toR || rDrag.fromC !== rDrag.toC) ? [...userArrows, rDrag] : userArrows).map((ua, i) => {
            const a = toPt(ua.fromR, ua.fromC);
            const b = toPt(ua.toR, ua.toC);
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const len = Math.max(1, Math.hypot(dx, dy));
            return <line key={`ua-${i}`} x1={a.x} y1={a.y} x2={b.x - (dx / len) * 18} y2={b.y - (dy / len) * 18} stroke={ua.color} strokeWidth="10" strokeLinecap="round" opacity="0.78" markerEnd={`url(#${markerIdFor(ua.color)})`} />;
          })}

          {boardMarks.map((m) => {
            const vis = m.ply === null || m.ply === undefined || m.ply === currentPly;
            const isHE = drawTool === 'erase' && hoveredMarkId === m.id;
            const isHM = drawTool === 'move' && hoveredMarkId === m.id;
            const off = movingMark && movingMark.id === m.id ? { x: movingMark.dx, y: movingMark.dy } : { x: 0, y: 0 };
            const style: React.CSSProperties = {
              opacity: vis ? 0.94 : 0,
              transition: movingMark?.id === m.id ? 'none' : 'opacity 0.24s ease',
              transform: `translate(${off.x}px, ${off.y}px)`
            };
            const col = isHE ? '#EF4444' : m.color;
            const sz = m.size ?? 4.5;
            if (m.kind === 'connector') {
              const a = toPt(m.fromR ?? 0, m.fromC ?? 0);
              const b = toPt(m.toR ?? 0, m.toC ?? 0);
              const dx = b.x - a.x;
              const dy = b.y - a.y;
              const len = Math.max(1, Math.hypot(dx, dy));
              return (
                <g key={m.id} style={style}>
                  {(isHE || isHM) && <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={isHE ? '#EF4444' : '#38BDF8'} strokeWidth="22" strokeLinecap="round" opacity="0.32" />}
                  <line x1={a.x} y1={a.y} x2={b.x - (dx / len) * 18} y2={b.y - (dy / len) * 18} stroke={col} strokeWidth={sz * 2.1} strokeLinecap="round" markerEnd={`url(#${markerIdFor(col)})`} />
                  <circle cx={a.x} cy={a.y} r={sz * 2.3} fill={col} />
                </g>
              );
            }
            if (m.kind === 'ring') {
              const cPt = m.custom
                ? {
                    x: m.flippedAtDraw === flipped ? (m.cx ?? 400) : 800 - (m.cx ?? 400),
                    y: m.flippedAtDraw === flipped ? (m.cy ?? 400) : 800 - (m.cy ?? 400)
                  }
                : toPt(m.r ?? 0, m.c ?? 0);
              return <circle key={m.id} cx={cPt.x} cy={cPt.y} r={m.radius ?? 42} fill={col} fillOpacity={isHE ? 0.16 : 0.06} stroke={col} strokeWidth={sz * 1.9 + (isHE || isHM ? 5 : 0)} style={style} />;
            }
            if (m.kind === 'free' && m.pts && m.pts.length >= 2) {
              const flMatch = m.flippedAtDraw === flipped;
              const d = m.pts
                .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${(flMatch ? (pt.c + 0.5) * 100 : 800 - (pt.c + 0.5) * 100).toFixed(1)} ${(flMatch ? (pt.r + 0.5) * 100 : 800 - (pt.r + 0.5) * 100).toFixed(1)}`)
                .join(' ');
              return <path key={m.id} d={d} fill="none" stroke={col} strokeWidth={sz * 2.1 + (isHE || isHM ? 5 : 0)} strokeLinecap="round" strokeLinejoin="round" style={style} />;
            }
            if (m.kind === 'stamp' && m.text) {
              const c = toPt(m.r ?? 0, m.c ?? 0);
              const w = Math.max(76, m.text.length * 16 + 22);
              return (
                <g key={m.id} style={style}>
                  <rect x={c.x - w / 2} y={c.y - 20} width={w} height="40" rx="10" fill={col} stroke={isHE || isHM ? '#FFFFFF' : 'rgba(0,0,0,0.32)'} strokeWidth={isHE || isHM ? 5 : 2} />
                  <text x={c.x} y={c.y + 7} textAnchor="middle" fill={stampTextColor(col)} fontSize="20" fontWeight="700" fontFamily="ui-monospace, monospace">{m.text}</text>
                </g>
              );
            }
            if (m.kind === 'text' && m.text) {
              const pos = resolveBoardTextPos(m, flipped, toPt);
              const w = Math.max(82, m.text.length * 15 + 28);
              return (
                <g key={m.id} style={style}>
                  <rect x={pos.x - w / 2} y={pos.y - 21} width={w} height="42" rx="10" fill="rgba(9,9,11,0.9)" stroke={col} strokeWidth={isHE || isHM ? 6 : 3} />
                  <text x={pos.x} y={pos.y + 7} textAnchor="middle" fill={col} fontSize="22" fontWeight="700" fontFamily="ui-monospace, monospace">{m.text}</text>
                </g>
              );
            }
            return null;
          })}

          {activeStroke && activeStroke.pts.length >= 2 && (
            <path d={activeStroke.pts.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${((pt.c + 0.5) * 100).toFixed(1)} ${((pt.r + 0.5) * 100).toFixed(1)}`).join(' ')} fill="none" stroke={activeStroke.color} strokeWidth={activeStroke.size * 2.1} strokeLinecap="round" strokeLinejoin="round" opacity="0.9" />
          )}
          {activeConn && (() => {
            const a = toPt(activeConn.fromR, activeConn.fromC);
            const b = toPt(activeConn.toR, activeConn.toC);
            return <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={drawColor} strokeWidth={drawSize * 2} strokeDasharray="16,12" strokeLinecap="round" opacity="0.9" />;
          })()}
          {activeRing && (
            <circle cx={activeRing.cx} cy={activeRing.cy} r={activeRing.dragged ? activeRing.radius : 42} fill={drawColor} fillOpacity="0.08" stroke={drawColor} strokeWidth={drawSize * 1.9} strokeDasharray={activeRing.dragged ? '14,10' : undefined} />
          )}

          {ghostPose && ghostPose.trail.length >= 2 && (
            <polyline points={ghostPose.trail.map((pt) => `${pt.x},${pt.y}`).join(' ')} fill="none" stroke={ghostPose.segColor} strokeWidth="14" strokeLinecap="round" strokeLinejoin="round" opacity="0.45" />
          )}

          {previewArrow && (
            <>
              <line x1={previewArrow.x1} y1={previewArrow.y1} x2={previewArrow.x2} y2={previewArrow.y2} stroke={previewArrow.color} strokeWidth="11" strokeLinecap="round" opacity="0.86" markerEnd={`url(#${markerIdFor(previewArrow.color)})`} />
              <circle cx={previewArrow.x1} cy={previewArrow.y1} r="10" fill={previewArrow.color} opacity="0.65" />
            </>
          )}
        </svg>

        {ghostPose && (
          <div className="pointer-events-none absolute z-30 flex items-center justify-center w-[13%] h-[13%] rounded-full" style={{ left: `${(ghostPose.x / 800) * 100}%`, top: `${(ghostPose.y / 800) * 100}%`, transform: 'translate(-50%, -50%)', boxShadow: `0 0 28px ${ghostPose.segColor}`, background: 'rgba(255,255,255,0.18)', border: `2px solid ${ghostPose.segColor}` }}>
            <PieceSvg color={ghostPose.color} type={ghostPose.piece} className="w-[88%] h-[88%] opacity-90" />
          </div>
        )}

        <canvas ref={laserCanvasRef} width={800} height={800} className="absolute inset-0 z-30 w-full h-full pointer-events-none" />

        {dragState && (
          <div className="pointer-events-none absolute z-30 w-[14%] h-[14%]" style={{ left: dragState.x, top: dragState.y, transform: 'translate(-50%, -50%)' }}>
            <PieceSvg color={dragState.color} type={dragState.piece} className="w-full h-full" />
          </div>
        )}

        {isPreview && previewNode && (
          <div className="pointer-events-none absolute top-2 left-1/2 z-30 -translate-x-1/2 rounded-full px-3 py-1 font-mono-num text-[9.5px] font-bold uppercase tracking-wider shadow-lg whitespace-nowrap" style={{ background: previewBg, color: previewFg }}>
            {previewNode.lane.replace(/_/g, ' ').toUpperCase()} • {useGerman ? previewNode.sanDE : previewNode.sanEN}
          </div>
        )}

        {/* Inline Board Text Input with propagation guards & touch confirm button */}
        {pendingBoardText && (
          <div
            className="absolute z-40 flex items-center gap-1 rounded-lg border p-1 shadow-xl"
            style={{ left: `${Math.min(82, Math.max(18, pendingBoardText.pctX))}%`, top: `${Math.min(88, Math.max(12, pendingBoardText.pctY))}%`, transform: 'translate(-50%, -50%)', background: 'var(--panel-bg)', borderColor: drawColor }}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
          >
            <input
              autoFocus
              value={textDraft}
              onChange={(e) => setTextDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitBoardText();
                else if (e.key === 'Escape') { setTextDraft(''); onSetPendingBoardText(null); }
              }}
              placeholder="Note + Enter"
              className="w-28 bg-transparent px-1.5 py-0.5 font-mono-num text-[11px] outline-none"
              style={{ color: 'var(--ink)' }}
            />
            <button onClick={commitBoardText} className="ui-btn p-1 active-green" aria-label="Save note"><Check className="w-3 h-3" /></button>
            <button onClick={() => { setTextDraft(''); onSetPendingBoardText(null); }} className="ui-btn p-1" aria-label="Cancel note"><X className="w-3 h-3" /></button>
          </div>
        )}

        {pendingPromo && (
          <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/55 backdrop-blur-sm">
            <div className="surface-card rounded-2xl p-3 flex flex-col items-center gap-2 shadow-2xl">
              <span className="font-mono-num text-[10px] font-bold uppercase tracking-widest" style={{ color: 'var(--accent)' }}>Promote Pawn</span>
              <div className="flex gap-1.5">
                {(['q', 'r', 'b', 'n'] as const).map((pt) => (
                  <button
                    key={pt}
                    onClick={() => {
                      const mv = generateLegalMoves(state).find(
                        (m) => m.fromR === pendingPromo.from.r && m.fromC === pendingPromo.from.c && m.toR === pendingPromo.to.r && m.toC === pendingPromo.to.c && m.promo === pt
                      );
                      setPendingPromo(null);
                      if (mv) onCommitMove?.(mv);
                    }}
                    className="ui-btn w-11 h-11 p-1"
                  >
                    <PieceSvg color={pendingPromo.color} type={pt} className="w-full h-full" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {mobData && (
        <div className="flex flex-wrap items-center gap-1.5 px-1 font-mono-num text-[8.5px]">
          <span className="rounded px-1.5 py-0.5 font-bold border" style={{ borderColor: mobData.isBadBishop ? '#EF4444' : '#10B981', color: mobData.isBadBishop ? '#EF4444' : '#10B981', background: 'var(--btn-bg)' }}>
            {mobData.name} {mobData.sq} • OPEN {mobData.openCount} / BLK {mobData.blockedCount}
          </span>
          {mobData.isBadBishop && (
            <span className="rounded px-1.5 py-0.5 font-bold bg-red-500/20 text-red-400 border border-red-500/40">
              BAD BISHOP ({mobData.sameColorOwnPawns} own pawns)
            </span>
          )}
        </div>
      )}

      {posMap && (
        <div className="flex flex-wrap items-center gap-1 px-1 font-mono-num text-[8px]">
          <span className="font-bold opacity-60">POS</span>
          <span className="rounded border px-1 py-0.5" style={{ borderColor: '#38BDF8', color: '#38BDF8' }}>CTR W:{posMap.whiteCenter} B:{posMap.blackCenter}</span>
          {posMap.outposts.length > 0 && <span className="rounded border px-1 py-0.5" style={{ borderColor: '#0284C7', color: '#38BDF8' }}>◆ {posMap.outposts.length}</span>}
          {posMap.passedPawns.length > 0 && <span className="rounded border px-1 py-0.5 border-emerald-500 text-emerald-400">▲ {posMap.passedPawns.length}</span>}
          {posMap.isolatedPawns.length > 0 && <span className="rounded border px-1 py-0.5 border-orange-500 text-orange-400">○ {posMap.isolatedPawns.length}</span>}
        </div>
      )}

      {complexData && (
        <div className="flex flex-wrap items-center gap-1 px-1 font-mono-num text-[8px]">
          <span className="font-bold opacity-60">COMPLEX</span>
          <span className="rounded border px-1 py-0.5 font-bold" style={{ borderColor: '#A855F7', color: isDark ? '#C084FC' : '#7E22CE' }}>DARK {complexData.darkCount}</span>
          <span className="rounded border px-1 py-0.5 font-bold" style={{ borderColor: '#F43F5E', color: isDark ? '#FB7185' : '#BE123C' }}>LIGHT {complexData.lightCount}</span>
          {complexData.whiteMissing.dark && <span className="rounded px-1 py-0.5 bg-purple-500/20 text-purple-400 font-bold">W: NO DSB</span>}
          {complexData.whiteMissing.light && <span className="rounded px-1 py-0.5 bg-rose-500/20 text-rose-400 font-bold">W: NO LSB</span>}
          {complexData.blackMissing.dark && <span className="rounded px-1 py-0.5 bg-purple-500/20 text-purple-400 font-bold">B: NO DSB</span>}
          {complexData.blackMissing.light && <span className="rounded px-1 py-0.5 bg-rose-500/20 text-rose-400 font-bold">B: NO LSB</span>}
        </div>
      )}

      {renderTray(flipped ? captured.byB : captured.byW, flipped ? 'w' : 'b', flipped ? Math.max(0, -captured.adv) : Math.max(0, captured.adv))}
    </div>
  );
}
