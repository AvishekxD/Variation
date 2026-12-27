'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, Link2, Maximize2, Play, X } from 'lucide-react';
import { getLaneHex, getLaneTag } from '@/config/constants';
import { formatScore } from '@/engine/chessEngine';
import {
  buildTranspositionLinks,
  collectPath,
  evalCubic,
  evalTan,
  getBranchStrokeWidth,
  getEdgePts,
  getTranspositionArcPts,
  inverseOrientPoint,
  orientPoint,
  orientTreeLayout
} from '@/engine/treeBuilder';
import { escapeXml } from '@/lib/exporters';
import { distToSegment } from '@/lib/share';
import type { SoundEngine } from '@/lib/sound';
import type {
  ChessState,
  DrawTool,
  TreeDir,
  TreeExportApi,
  TreeLayoutResult,
  TreeMark,
  TreeNode
} from '@/types/chess';

let treeMarkSeq = 1;
const nextTreeMarkId = () => `tm_${Date.now().toString(36)}_${treeMarkSeq++}`;

const stampTextColor = (hex: string) =>
  hex.toUpperCase() === '#FAFAFA' || hex.toUpperCase() === '#FFFFFF' ? '#09090B' : '#FFFFFF';

function drawRoundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawRootWall(ctx: CanvasRenderingContext2D, rx: number, ry: number, dir: TreeDir, colInk: string) {
  ctx.save();
  ctx.strokeStyle = colInk;
  ctx.lineWidth = 2.0;
  if (dir === 'right') {
    const wx = rx - 26;
    ctx.beginPath(); ctx.moveTo(wx, ry - 24); ctx.lineTo(wx, ry + 24); ctx.stroke();
    ctx.lineWidth = 1;
    for (let hy = -22; hy <= 22; hy += 6) { ctx.beginPath(); ctx.moveTo(wx, ry + hy); ctx.lineTo(wx - 9, ry + hy + 5); ctx.stroke(); }
    ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(wx, ry); ctx.lineTo(rx, ry); ctx.stroke();
  } else if (dir === 'left') {
    const wx = rx + 26;
    ctx.beginPath(); ctx.moveTo(wx, ry - 24); ctx.lineTo(wx, ry + 24); ctx.stroke();
    ctx.lineWidth = 1;
    for (let hy = -22; hy <= 22; hy += 6) { ctx.beginPath(); ctx.moveTo(wx, ry + hy); ctx.lineTo(wx + 9, ry + hy - 5); ctx.stroke(); }
    ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(wx, ry); ctx.lineTo(rx, ry); ctx.stroke();
  } else if (dir === 'down') {
    const wy = ry - 26;
    ctx.beginPath(); ctx.moveTo(rx - 24, wy); ctx.lineTo(rx + 24, wy); ctx.stroke();
    ctx.lineWidth = 1;
    for (let hx = -22; hx <= 22; hx += 6) { ctx.beginPath(); ctx.moveTo(rx + hx, wy); ctx.lineTo(rx + hx - 5, wy - 9); ctx.stroke(); }
    ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(rx, wy); ctx.lineTo(rx, ry); ctx.stroke();
  } else {
    const wy = ry + 26;
    ctx.beginPath(); ctx.moveTo(rx - 24, wy); ctx.lineTo(rx + 24, wy); ctx.stroke();
    ctx.lineWidth = 1;
    for (let hx = -22; hx <= 22; hx += 6) { ctx.beginPath(); ctx.moveTo(rx + hx, wy); ctx.lineTo(rx + hx + 5, wy + 9); ctx.stroke(); }
    ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(rx, wy); ctx.lineTo(rx, ry); ctx.stroke();
  }
  ctx.restore();
}

interface PendingTreeText { wx: number; wy: number; sx: number; sy: number; }
interface Pulse { parent: TreeNode; node: TreeNode; t: number; sp: number; lane: string; isPV: boolean; isCheck: boolean; }
interface Ripple { x: number; y: number; r: number; alpha: number; color: string; }
interface LaserStroke { color: string; pts: Array<{ x: number; y: number; ts: number }>; }

export interface DecisionTreeCanvasProps {
  treeMeta: TreeLayoutResult | null;
  isDark: boolean;
  useGerman: boolean;
  useVintageScore: boolean;
  animSpeed: number;
  pulsesOn: boolean;
  hideSpoilers: boolean;
  maskLabel?: string;
  hoveredNode: TreeNode | null;
  expandingNodeId: number | null;
  onHoverNode: (n: TreeNode | null) => void;
  onJumpNode: (n: TreeNode) => void;
  onExpandNode: (n: TreeNode) => void;
  waveKey: number;
  fitKey: number;
  titleLabel: string;
  activeMindLabel: string;
  activeLane: string;
  soundRef: React.MutableRefObject<SoundEngine | null>;
  onNotify: (msg: string) => void;
  exportApiRef: React.MutableRefObject<TreeExportApi | null>;
  treeDir: TreeDir;
  onChangeTreeDir: (dir: TreeDir) => void;
  transpositionsOn: boolean;
  onToggleTranspositions: () => void;
  onReplayWave: () => void;
  onFitView: () => void;
  drawTool: DrawTool;
  drawColor: string;
  drawSize: number;
  drawStamp: string;
  keyframeOnly: boolean;
  currentPly: number;
  treeMarks: TreeMark[];
  onAddTreeMark: (m: TreeMark) => void;
  onDeleteTreeMark: (id: string) => void;
  onUpdateTreeMark: (id: string, patch: Partial<TreeMark>) => void;
  pendingTreeText: PendingTreeText | null;
  onSetPendingTreeText: (p: PendingTreeText | null) => void;
  onClearDrawTool: () => void;
  onCanvasReady?: (canvas: HTMLCanvasElement | null) => void;
}

export function DecisionTreeCanvas(p: DecisionTreeCanvasProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onCanvasReadyRef = useRef(p.onCanvasReady);
  onCanvasReadyRef.current = p.onCanvasReady;
  useEffect(() => {
    onCanvasReadyRef.current?.(canvasRef.current);
    return () => onCanvasReadyRef.current?.(null);
  }, []);
  const orientedMeta = useMemo(() => orientTreeLayout(p.treeMeta, p.treeDir), [p.treeMeta, p.treeDir]);
  const transLinks = useMemo(() => (orientedMeta ? buildTranspositionLinks(orientedMeta) : []), [orientedMeta]);

  const transLinksRef = useRef(transLinks);
  const metaRef = useRef(orientedMeta);
  const hoveredRef = useRef(p.hoveredNode);
  const expandingRef = useRef(p.expandingNodeId);
  const pathRef = useRef<Set<number>>(new Set());
  // Local fade opacity Map keeps TreeMark objects pure (zero _op pollution in JSON/URL exports)
  const markOpacityRef = useRef<Map<string, number>>(new Map());
  const optsRef = useRef(p);

  const animRef = useRef({
    waveTime: 0, waveActive: true, waveDone: false,
    graftTime: 0, graftActive: false, graftBaseDepth: 0,
    pulses: [] as Pulse[], ripples: [] as Ripple[], lasers: [] as LaserStroke[],
    cam: { x: 0, y: 0, zoom: 1, tx: 0, ty: 0, tzoom: 1 }, pulseTimer: 0
  });
  const drawStateRef = useRef<{
    free: { color: string; size: number; pts: Array<{ x: number; y: number }> } | null;
    conn: { x1: number; y1: number; x2: number; y2: number } | null;
    ring: { x: number; y: number; r: number; dragged: boolean } | null;
    laser: LaserStroke | null;
    laserCursor: { x: number; y: number } | null;
    hoveredMarkId: string | null;
    moving: { id: string; orig: TreeMark; sx: number; sy: number; dx: number; dy: number } | null;
  }>({ free: null, conn: null, ring: null, laser: null, laserCursor: null, hoveredMarkId: null, moving: null });

  const dragRef = useRef<{ dragging: boolean; moved: number; sx: number; sy: number; cx: number; cy: number; ptrs: Map<number, { x: number; y: number }>; pinch: number | null }>({
    dragging: false, moved: 0, sx: 0, sy: 0, cx: 0, cy: 0, ptrs: new Map(), pinch: null
  });
  const clickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const recorderRef = useRef<{ mr: MediaRecorder; timer: ReturnType<typeof setTimeout> } | null>(null);
  const lastWaveRef = useRef(p.waveKey);
  const lastDirRef = useRef(p.treeDir);

  const [tooltip, setTooltip] = useState<{ node: TreeNode; left: number; top: number } | null>(null);
  const [wavePct, setWavePct] = useState(0);
  const [textDraft, setTextDraft] = useState('');

  metaRef.current = orientedMeta;
  transLinksRef.current = transLinks;
  hoveredRef.current = p.hoveredNode;
  expandingRef.current = p.expandingNodeId;
  optsRef.current = p;

  // Rebuild hovered focus path Set cleanly whenever hoveredNode changes
  useEffect(() => {
    const next = new Set<number>();
    if (p.hoveredNode) {
      collectPath(p.hoveredNode).forEach((nd) => next.add(nd.id));
    }
    pathRef.current = next;
  }, [p.hoveredNode]);

  // Clear stale tooltip whenever entering a draw/erase/move tool
  useEffect(() => {
    if (p.drawTool !== 'none') {
      setTooltip(null);
      p.onHoverNode(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.drawTool]);

  // Unmount cleanup: stop pending click jumps and active WebM recordings cleanly
  useEffect(() => {
    return () => {
      if (clickTimerRef.current) { clearTimeout(clickTimerRef.current); clickTimerRef.current = null; }
      if (recorderRef.current) {
        clearTimeout(recorderRef.current.timer);
        if (recorderRef.current.mr.state !== 'inactive') {
          try { recorderRef.current.mr.stop(); } catch { /* ignore */ }
        }
        recorderRef.current = null;
      }
    };
  }, []);

  const fitView = useCallback((instant = false) => {
    const rect = wrapRef.current?.getBoundingClientRect();
    const cur = metaRef.current;
    if (!rect || !cur || rect.width < 20 || rect.height < 20) return;
    const b = cur.bounds;
    const zoom = Math.max(0.24, Math.min((rect.width - 72) / Math.max(120, b.maxX - b.minX), (rect.height - 108) / Math.max(140, b.maxY - b.minY), 1.32));
    const cam = animRef.current.cam;
    cam.tx = rect.width * 0.5 - (b.minX + b.maxX) * 0.5 * zoom;
    cam.ty = rect.height * 0.5 - (b.minY + b.maxY) * 0.5 * zoom;
    cam.tzoom = zoom;
    if (instant) { cam.x = cam.tx; cam.y = cam.ty; cam.zoom = cam.tzoom; }
  }, []);

  const resetWave = useCallback(() => {
    const st = animRef.current;
    const cur = metaRef.current;
    st.waveTime = 0; st.waveActive = Boolean(cur); st.waveDone = false; st.graftActive = false;
    st.pulses = []; st.ripples = [];
    if (cur) cur.nodes.forEach((n) => { n.newlyGrafted = false; n.animProgress = n.depth === 0 ? 1 : 0; n.nodePop = n.depth === 0 ? 1 : 0; });
    setWavePct(0);
  }, []);

  useEffect(() => {
    if (!orientedMeta) return;
    const dirOnly = p.treeDir !== lastDirRef.current && p.waveKey === lastWaveRef.current;
    const manualReplay = p.waveKey !== lastWaveRef.current;
    lastWaveRef.current = p.waveKey;
    lastDirRef.current = p.treeDir;
    if (dirOnly) {
      const st = animRef.current;
      st.waveActive = false; st.waveDone = true; st.pulses = []; st.ripples = [];
      orientedMeta.nodes.forEach((n) => { n.animProgress = 1; n.nodePop = 1; });
      setWavePct(100);
      fitView(false);
      return;
    }
    const grafted = !manualReplay ? orientedMeta.nodes.filter((n) => n.newlyGrafted) : [];
    if (grafted.length > 0) {
      const st = animRef.current;
      st.graftBaseDepth = Math.min(...grafted.map((n) => n.depth));
      st.graftTime = 0; st.graftActive = true; st.waveActive = false; st.waveDone = true;
      grafted.forEach((n) => { n.animProgress = 0; n.nodePop = 0; });
      fitView(false);
      return;
    }
    fitView(true);
    resetWave();
  }, [orientedMeta, p.treeDir, p.waveKey, fitView, resetWave]);

  useEffect(() => { if (p.fitKey > 0) fitView(false); }, [p.fitKey, fitView]);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const sync = () => {
      const r = el.getBoundingClientRect();
      const cv = canvasRef.current;
      if (!cv || !r.width || !r.height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.max(1, Math.floor(r.width * dpr));
      cv.height = Math.max(1, Math.floor(r.height * dpr));
      cv.getContext('2d')?.setTransform(dpr, 0, 0, dpr, 0, 0);
      fitView(true);
    };
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    sync();
    return () => ro.disconnect();
  }, [fitView]);

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = cv.getBoundingClientRect();
      const sx = e.clientX - r.left;
      const sy = e.clientY - r.top;
      const cam = animRef.current.cam;
      const nz = Math.max(0.24, Math.min(2.8, cam.tzoom * (e.deltaY < 0 ? 1.12 : 0.89)));
      const ratio = nz / cam.tzoom;
      cam.tx = sx - (sx - cam.tx) * ratio;
      cam.ty = sy - (sy - cam.ty) * ratio;
      cam.tzoom = nz;
    };
    cv.addEventListener('wheel', onWheel, { passive: false });
    return () => cv.removeEventListener('wheel', onWheel);
  }, []);

  const toWorld = (cx: number, cy: number) => {
    const r = canvasRef.current!.getBoundingClientRect();
    const sx = cx - r.left;
    const sy = cy - r.top;
    const cam = animRef.current.cam;
    return { sx, sy, wx: (sx - cam.x) / cam.zoom, wy: (sy - cam.y) / cam.zoom, rect: r };
  };

  const snapNode = (wx: number, wy: number): TreeNode | null => {
    const cur = metaRef.current;
    if (!cur) return null;
    let best: TreeNode | null = null;
    let bestD = 22 / Math.max(0.42, animRef.current.cam.zoom);
    cur.nodes.forEach((n) => {
      if (n.depth === 0 || n.animProgress < 0.4) return;
      const d = Math.hypot(wx - n.x, wy - n.y);
      if (d < bestD) { bestD = d; best = n; }
    });
    return best;
  };

  const hitTestTreeMark = (wx: number, wy: number): TreeMark | null => {
    const o = optsRef.current;
    const thr = 18 / Math.max(0.42, animRef.current.cam.zoom);
    const active = o.treeMarks.filter((m) => m.ply === null || m.ply === undefined || m.ply === o.currentPly);
    for (let i = active.length - 1; i >= 0; i--) {
      const m = active[i];
      if (m.kind === 'stamp' || m.kind === 'text') {
        const pt = orientPoint(m.x ?? 0, m.y ?? 0, o.treeDir);
        const hw = Math.max(24, (m.text?.length || 4) * 3.8 + 8);
        if (Math.abs(wx - pt.x) < hw && Math.abs(wy - pt.y) < 14 + thr * 0.4) return m;
      } else if (m.kind === 'ring') {
        const pt = orientPoint(m.x ?? 0, m.y ?? 0, o.treeDir);
        const rad = m.r ?? 20;
        if (Math.abs(Math.hypot(wx - pt.x, wy - pt.y) - rad) < thr || Math.hypot(wx - pt.x, wy - pt.y) < 16) return m;
      } else if (m.kind === 'connector') {
        const a = orientPoint(m.x1 ?? 0, m.y1 ?? 0, o.treeDir);
        const b = orientPoint(m.x2 ?? 0, m.y2 ?? 0, o.treeDir);
        if (distToSegment(wx, wy, a.x, a.y, b.x, b.y) < thr) return m;
      } else if (m.kind === 'free' && m.pts && m.pts.length >= 2) {
        for (let k = 1; k < m.pts.length; k++) {
          const a = orientPoint(m.pts[k - 1].x, m.pts[k - 1].y, o.treeDir);
          const b = orientPoint(m.pts[k].x, m.pts[k].y, o.treeDir);
          if (distToSegment(wx, wy, a.x, a.y, b.x, b.y) < thr) return m;
        }
      }
    }
    return null;
  };

  // Full-Parity Exports: SVG, 4K PNG Poster, 10s WebM Video
  useEffect(() => {
    const drawMini = (ctx: CanvasRenderingContext2D, st: ChessState, bx: number, by: number, sq: number, dark: boolean) => {
      const glyphs: Record<string, string> = { wk: '♔', wq: '♕', wr: '♖', wb: '♗', wn: '♘', wp: '♙', bk: '♚', bq: '♛', br: '♜', bb: '♝', bn: '♞', bp: '♟' };
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          ctx.fillStyle = (r + c) % 2 === 0 ? (dark ? '#3F3F46' : '#EFE8D8') : (dark ? '#222226' : '#AFA48E');
          ctx.fillRect(bx + c * sq, by + r * sq, sq, sq);
          const pc = st.board[r][c];
          if (pc) {
            ctx.fillStyle = pc.color === 'w' ? '#FAFAFA' : '#09090B';
            ctx.font = `${Math.round(sq * 0.72)}px sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(glyphs[pc.color + pc.type] ?? '', bx + c * sq + sq * 0.5, by + r * sq + sq * 0.53);
          }
        }
      }
      ctx.strokeStyle = dark ? '#A1A1AA' : '#52525B';
      ctx.lineWidth = 4;
      ctx.strokeRect(bx, by, sq * 8, sq * 8);
    };

    p.exportApiRef.current = {
      exportSVG: () => {
        const meta = metaRef.current;
        if (!meta) return;
        const o = optsRef.current;
        const bg = o.isDark ? '#0A0A0A' : '#F6F3EC';
        const ink = o.isDark ? '#FAFAFA' : '#18181B';
        const b = meta.bounds;
        const pad = 72;
        const vw = Math.max(900, Math.round(b.maxX - b.minX + pad * 2));
        const vh = Math.max(580, Math.round(b.maxY - b.minY + pad * 2 + 84));
        const roots = meta.lanes?.length ? meta.lanes.map((l) => l.root) : [meta.root];
        const parts: string[] = [
          `<svg xmlns="http://www.w3.org/2000/svg" width="${vw}" height="${vh}" viewBox="0 0 ${vw} ${vh}">`,
          `<rect width="${vw}" height="${vh}" fill="${bg}"/>`,
          `<text x="48" y="54" font-family="Georgia,serif" font-style="italic" font-size="30" fill="${ink}">Variation (Plygraph) — ${escapeXml(o.titleLabel)}</text>`,
          `<text x="${vw - 48}" y="54" text-anchor="end" font-family="ui-monospace,monospace" font-size="11" fill="${getLaneHex(o.activeLane, o.isDark)}">${escapeXml(o.activeMindLabel)} • ${o.treeDir.toUpperCase()}</text>`,
          `<g transform="translate(${pad - b.minX},${pad + 60 - b.minY})">`
        ];
        if (meta.isDual && meta.dividers?.length) {
          meta.dividers.forEach((dv) => {
            parts.push(
              meta.isVertical
                ? `<line x1="${dv}" y1="${meta.bounds.minY - 24}" x2="${dv}" y2="${meta.bounds.maxY + 24}" stroke="${o.isDark ? '#3F3F46' : '#A1A1AA'}" stroke-width="1.2" stroke-dasharray="7,6"/>`
                : `<line x1="${meta.bounds.minX - 24}" y1="${dv}" x2="${meta.bounds.maxX + 24}" y2="${dv}" stroke="${o.isDark ? '#3F3F46' : '#A1A1AA'}" stroke-width="1.2" stroke-dasharray="7,6"/>`
            );
          });
          meta.lanes?.forEach((ln) => {
            const col = getLaneHex(ln.lane, o.isDark);
            parts.push(
              meta.isVertical
                ? `<text x="${(ln.labelCoord ?? 0) + 4}" y="${o.treeDir === 'up' ? meta.bounds.maxY - 10 : meta.bounds.minY + 18}" font-family="ui-monospace,monospace" font-size="10.5" font-weight="700" fill="${col}">${escapeXml(ln.label)}</text>`
                : `<text x="${o.treeDir === 'left' ? meta.bounds.maxX - 14 : meta.bounds.minX + 10}" y="${(ln.labelCoord ?? 0) + 4}" text-anchor="${o.treeDir === 'left' ? 'end' : 'start'}" font-family="ui-monospace,monospace" font-size="10.5" font-weight="700" fill="${col}">${escapeXml(ln.label)}</text>`
            );
          });
        }
        roots.forEach((rt) => {
          if (o.treeDir === 'right') parts.push(`<line x1="${rt.x - 26}" y1="${rt.y - 24}" x2="${rt.x - 26}" y2="${rt.y + 24}" stroke="${ink}" stroke-width="2"/><line x1="${rt.x - 26}" y1="${rt.y}" x2="${rt.x}" y2="${rt.y}" stroke="${ink}" stroke-width="1.5"/>`);
          else if (o.treeDir === 'left') parts.push(`<line x1="${rt.x + 26}" y1="${rt.y - 24}" x2="${rt.x + 26}" y2="${rt.y + 24}" stroke="${ink}" stroke-width="2"/><line x1="${rt.x + 26}" y1="${rt.y}" x2="${rt.x}" y2="${rt.y}" stroke="${ink}" stroke-width="1.5"/>`);
          else if (o.treeDir === 'down') parts.push(`<line x1="${rt.x - 24}" y1="${rt.y - 26}" x2="${rt.x + 24}" y2="${rt.y - 26}" stroke="${ink}" stroke-width="2"/><line x1="${rt.x}" y1="${rt.y - 26}" x2="${rt.x}" y2="${rt.y}" stroke="${ink}" stroke-width="1.5"/>`);
          else parts.push(`<line x1="${rt.x - 24}" y1="${rt.y + 26}" x2="${rt.x + 24}" y2="${rt.y + 26}" stroke="${ink}" stroke-width="2"/><line x1="${rt.x}" y1="${rt.y + 26}" x2="${rt.x}" y2="${rt.y}" stroke="${ink}" stroke-width="1.5"/>`);
        });
        if (o.transpositionsOn) {
          const xpCol = o.isDark ? '#22D3EE' : '#0891B2';
          transLinksRef.current.forEach((lk, idx) => {
            const arc = getTranspositionArcPts(lk.a, lk.b, idx);
            const mx = 0.25 * arc.x1 + 0.5 * arc.cx + 0.25 * arc.x2;
            const my = 0.25 * arc.y1 + 0.5 * arc.cy + 0.25 * arc.y2;
            parts.push(`<path d="M ${arc.x1} ${arc.y1} Q ${arc.cx} ${arc.cy}, ${arc.x2} ${arc.y2}" fill="none" stroke="${xpCol}" stroke-width="1.3" stroke-dasharray="4,4" opacity="0.65"/>`);
            parts.push(`<circle cx="${mx}" cy="${my}" r="7" fill="${bg}" stroke="${xpCol}" stroke-width="1"/><text x="${mx}" y="${my + 3}" text-anchor="middle" font-size="8" font-family="ui-monospace,monospace" fill="${xpCol}">⇄</text>`);
          });
        }
        meta.nodes.forEach((n) => {
          if (!n.parent) return;
          const pts = getEdgePts(n.parent, n, n.sharpness ?? 0, o.treeDir);
          const col = n.isPV ? getLaneHex(n.lane, o.isDark) : n.isCheck ? '#EF4444' : ink;
          parts.push(`<path d="M ${pts.p0.x} ${pts.p0.y} C ${pts.p1.x} ${pts.p1.y}, ${pts.p2.x} ${pts.p2.y}, ${pts.p3.x} ${pts.p3.y}" fill="none" stroke="${col}" stroke-width="${getBranchStrokeWidth(n, false, false).toFixed(2)}"/>`);
          const mid = evalCubic(pts, 0.52);
          parts.push(`<text x="${mid.x}" y="${mid.y - 4}" text-anchor="middle" font-family="Georgia,serif" font-style="italic" font-size="11" fill="${col}">${escapeXml(o.useGerman ? n.sanDE : n.sanEN)}</text>`);
        });
        meta.nodes.forEach((n) => {
          if (!n.children.length && n.depth > 0) {
            const rw = meta.isVertical ? 14 : 7;
            const rh = meta.isVertical ? 7 : 14;
            const lbl = escapeXml(formatScore(n.scoreCP, n.matePly, o.useVintageScore));
            parts.push(`<rect x="${n.x - rw / 2}" y="${n.y - rh / 2}" width="${rw}" height="${rh}" fill="${n.scoreCP >= 0 ? ink : bg}" stroke="${ink}" stroke-width="1.3"/>`);
            if (o.treeDir === 'left') parts.push(`<text x="${n.x - 10}" y="${n.y + 4}" text-anchor="end" font-family="ui-monospace,monospace" font-size="10.5" fill="${ink}">${lbl}</text>`);
            else if (o.treeDir === 'down') parts.push(`<text x="${n.x}" y="${n.y + 16}" text-anchor="middle" font-family="ui-monospace,monospace" font-size="10.5" fill="${ink}">${lbl}</text>`);
            else if (o.treeDir === 'up') parts.push(`<text x="${n.x}" y="${n.y - 10}" text-anchor="middle" font-family="ui-monospace,monospace" font-size="10.5" fill="${ink}">${lbl}</text>`);
            else {
              parts.push(`<text x="${n.x + 10}" y="${n.y - 1}" text-anchor="start" font-family="ui-monospace,monospace" font-size="10.5" fill="${ink}">${lbl}</text>`);
              if (n.engineWdl) {
                const tot = Math.max(1, n.engineWdl.win + n.engineWdl.draw + n.engineWdl.loss);
                const wf = (n.engineWdl.win / tot) * 36;
                const df = (n.engineWdl.draw / tot) * 36;
                parts.push(`<rect x="${n.x + 10}" y="${n.y + 3}" width="${wf}" height="3" fill="#FAFAFA"/><rect x="${n.x + 10 + wf}" y="${n.y + 3}" width="${df}" height="3" fill="#71717A"/><rect x="${n.x + 10 + wf + df}" y="${n.y + 3}" width="${Math.max(0, 36 - wf - df)}" height="3" fill="#27272A"/>`);
              }
            }
          } else {
            parts.push(`<circle cx="${n.x}" cy="${n.y}" r="4.5" fill="${n.state.turn === 'w' ? bg : ink}" stroke="${ink}" stroke-width="1.5"/>`);
          }
        });
        o.treeMarks
          .filter((m) => m.ply === null || m.ply === undefined || m.ply === o.currentPly)
          .forEach((m) => {
            if (m.kind === 'connector') {
              const a = orientPoint(m.x1 ?? 0, m.y1 ?? 0, o.treeDir);
              const b2 = orientPoint(m.x2 ?? 0, m.y2 ?? 0, o.treeDir);
              const ang = Math.atan2(b2.y - a.y, b2.x - a.x);
              const ax1 = b2.x - Math.cos(ang - 0.45) * 11;
              const ay1 = b2.y - Math.sin(ang - 0.45) * 11;
              const ax2 = b2.x - Math.cos(ang + 0.45) * 11;
              const ay2 = b2.y - Math.sin(ang + 0.45) * 11;
              parts.push(`<line x1="${a.x}" y1="${a.y}" x2="${b2.x}" y2="${b2.y}" stroke="${m.color}" stroke-width="${m.size ?? 4}" stroke-linecap="round"/><circle cx="${a.x}" cy="${a.y}" r="${(m.size ?? 4) * 1.1}" fill="${m.color}"/><polygon points="${b2.x},${b2.y} ${ax1},${ay1} ${ax2},${ay2}" fill="${m.color}"/>`);
            } else if (m.kind === 'ring') {
              const pt = orientPoint(m.x ?? 0, m.y ?? 0, o.treeDir);
              parts.push(`<circle cx="${pt.x}" cy="${pt.y}" r="${m.r ?? 20}" fill="${m.color}" fill-opacity="0.06" stroke="${m.color}" stroke-width="${m.size ?? 4}"/>`);
            } else if ((m.kind === 'stamp' || m.kind === 'text') && m.text) {
              const pt = orientPoint(m.x ?? 0, m.y ?? 0, o.treeDir);
              const tw = Math.max(36, m.text.length * 7.4 + 12);
              const fill = m.kind === 'stamp' ? m.color : bg;
              const tf = m.kind === 'stamp' ? stampTextColor(m.color) : m.color;
              parts.push(`<rect x="${pt.x - tw / 2}" y="${pt.y - 10}" width="${tw}" height="20" rx="5" fill="${fill}" stroke="${m.color}" stroke-width="1.4"/><text x="${pt.x}" y="${pt.y + 3.5}" text-anchor="middle" font-family="ui-monospace,monospace" font-weight="700" font-size="10" fill="${tf}">${escapeXml(m.text)}</text>`);
            } else if (m.kind === 'free' && m.pts && m.pts.length >= 2) {
              parts.push(`<path d="${m.pts.map((pt, i) => { const q = orientPoint(pt.x, pt.y, o.treeDir); return `${i === 0 ? 'M' : 'L'} ${q.x} ${q.y}`; }).join(' ')}" fill="none" stroke="${m.color}" stroke-width="${m.size ?? 4}" stroke-linecap="round"/>`);
            }
          });
        parts.push('</g></svg>');
        const url = URL.createObjectURL(new Blob([parts.join('\n')], { type: 'image/svg+xml' }));
        const a = document.createElement('a');
        a.href = url;
        a.download = `chronos-tree-${o.treeDir}.svg`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        o.onNotify('EXPORTED ARCHIVAL SVG');
      },
      exportPNG4K: (boardState?: ChessState) => {
        const meta = metaRef.current;
        if (!meta) return;
        const o = optsRef.current;
        const W = 3840;
        const H = 2160;
        const off = document.createElement('canvas');
        off.width = W;
        off.height = H;
        const c = off.getContext('2d');
        if (!c) return;
        const bg = o.isDark ? '#0A0A0A' : '#F6F3EC';
        const ink = o.isDark ? '#FAFAFA' : '#18181B';
        c.fillStyle = bg;
        c.fillRect(0, 0, W, H);
        c.fillStyle = ink;
        c.font = 'italic 600 92px Georgia, serif';
        c.fillText('Variation', 160, 210);
        c.fillStyle = o.isDark ? '#A1A1AA' : '#52525B';
        c.font = '600 32px ui-monospace, monospace';
        c.fillText(`PLYGRAPH  •  ${o.titleLabel.toUpperCase()}  •  ${meta.nodes.length} NODES  •  ${o.treeDir.toUpperCase()}`, 160, 280);
        if (boardState) drawMini(c, boardState, W - 160 - 44 * 8, 120, 44, o.isDark);
        const b = meta.bounds;
        const sc = Math.min((W - 320) / Math.max(120, b.maxX - b.minX), (H - 640) / Math.max(140, b.maxY - b.minY));
        c.save();
        c.translate(W * 0.5 - (b.minX + b.maxX) * 0.5 * sc, 540 + (H - 640) * 0.5 - (b.minY + b.maxY) * 0.5 * sc);
        c.scale(sc, sc);
        if (meta.isDual && meta.dividers?.length) {
          c.save();
          c.strokeStyle = o.isDark ? 'rgba(255,255,255,0.2)' : 'rgba(24,24,27,0.2)';
          c.lineWidth = 1.2;
          c.setLineDash([7, 6]);
          meta.dividers.forEach((dv) => {
            c.beginPath();
            if (meta.isVertical) { c.moveTo(dv, meta.bounds.minY - 24); c.lineTo(dv, meta.bounds.maxY + 24); }
            else { c.moveTo(meta.bounds.minX - 24, dv); c.lineTo(meta.bounds.maxX + 24, dv); }
            c.stroke();
          });
          c.setLineDash([]);
          c.font = '700 10.5px ui-monospace, monospace';
          meta.lanes?.forEach((ln) => {
            c.fillStyle = getLaneHex(ln.lane, o.isDark);
            if (meta.isVertical) { c.textAlign = 'left'; c.fillText(ln.label, (ln.labelCoord ?? 0) + 4, o.treeDir === 'up' ? meta.bounds.maxY - 10 : meta.bounds.minY + 18); }
            else { c.textAlign = o.treeDir === 'left' ? 'right' : 'left'; c.fillText(ln.label, o.treeDir === 'left' ? meta.bounds.maxX - 14 : meta.bounds.minX + 10, (ln.labelCoord ?? 0) + 4); }
          });
          c.restore();
        }
        const roots = meta.lanes?.length ? meta.lanes.map((l) => l.root) : [meta.root];
        roots.forEach((rt) => drawRootWall(c, rt.x, rt.y, o.treeDir, ink));
        if (o.transpositionsOn) {
          const xpCol = o.isDark ? '#22D3EE' : '#0891B2';
          c.save(); c.strokeStyle = xpCol; c.lineWidth = 1.4; c.setLineDash([4, 4]); c.globalAlpha = 0.65;
          transLinksRef.current.forEach((lk, idx) => {
            const arc = getTranspositionArcPts(lk.a, lk.b, idx);
            c.beginPath(); c.moveTo(arc.x1, arc.y1); c.quadraticCurveTo(arc.cx, arc.cy, arc.x2, arc.y2); c.stroke();
          });
          c.restore();
        }
        meta.nodes.forEach((n) => {
          if (!n.parent) return;
          const pts = getEdgePts(n.parent, n, n.sharpness ?? 0, o.treeDir);
          const col = n.isPV ? getLaneHex(n.lane, o.isDark) : n.isCheck ? '#EF4444' : ink;
          c.strokeStyle = col; c.lineWidth = getBranchStrokeWidth(n, false, false);
          c.beginPath(); c.moveTo(pts.p0.x, pts.p0.y); c.bezierCurveTo(pts.p1.x, pts.p1.y, pts.p2.x, pts.p2.y, pts.p3.x, pts.p3.y); c.stroke();
          const mid = evalCubic(pts, 0.52);
          c.fillStyle = col; c.font = 'italic 11.5px Georgia, serif'; c.textAlign = 'center';
          c.fillText(o.useGerman ? n.sanDE : n.sanEN, mid.x, mid.y - 4);
        });
        meta.nodes.forEach((n) => {
          if (!n.children.length && n.depth > 0) {
            const rw = meta.isVertical ? 14 : 7;
            const rh = meta.isVertical ? 7 : 14;
            const lbl = formatScore(n.scoreCP, n.matePly, o.useVintageScore);
            c.fillStyle = n.scoreCP >= 0 ? ink : bg; c.strokeStyle = ink; c.lineWidth = 1.4;
            c.fillRect(n.x - rw / 2, n.y - rh / 2, rw, rh); c.strokeRect(n.x - rw / 2, n.y - rh / 2, rw, rh);
            c.fillStyle = ink; c.font = '600 10.5px ui-monospace, monospace';
            if (o.treeDir === 'left') { c.textAlign = 'right'; c.textBaseline = 'middle'; c.fillText(lbl, n.x - 10, n.y); }
            else if (o.treeDir === 'down') { c.textAlign = 'center'; c.textBaseline = 'top'; c.fillText(lbl, n.x, n.y + 8); }
            else if (o.treeDir === 'up') { c.textAlign = 'center'; c.textBaseline = 'bottom'; c.fillText(lbl, n.x, n.y - 8); }
            else {
              c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(lbl, n.x + 10, n.y - 2);
              if (n.engineWdl) {
                const tot = Math.max(1, n.engineWdl.win + n.engineWdl.draw + n.engineWdl.loss);
                const wf = (n.engineWdl.win / tot) * 38;
                const df = (n.engineWdl.draw / tot) * 38;
                c.fillStyle = '#FAFAFA'; c.fillRect(n.x + 10, n.y + 4, wf, 3);
                c.fillStyle = '#71717A'; c.fillRect(n.x + 10 + wf, n.y + 4, df, 3);
                c.fillStyle = '#27272A'; c.fillRect(n.x + 10 + wf + df, n.y + 4, Math.max(0, 38 - wf - df), 3);
              }
            }
          } else {
            c.beginPath(); c.arc(n.x, n.y, 4.5, 0, Math.PI * 2); c.fillStyle = n.state.turn === 'w' ? bg : ink; c.fill(); c.strokeStyle = ink; c.lineWidth = 1.6; c.stroke();
          }
        });
        o.treeMarks
          .filter((m) => m.ply === null || m.ply === undefined || m.ply === o.currentPly)
          .forEach((m) => {
            if (m.kind === 'connector') {
              const a = orientPoint(m.x1 ?? 0, m.y1 ?? 0, o.treeDir);
              const b2 = orientPoint(m.x2 ?? 0, m.y2 ?? 0, o.treeDir);
              const ang = Math.atan2(b2.y - a.y, b2.x - a.x);
              c.strokeStyle = m.color; c.lineWidth = m.size ?? 4; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b2.x, b2.y); c.stroke();
              c.fillStyle = m.color; c.beginPath(); c.arc(a.x, a.y, (m.size ?? 4) * 1.1, 0, Math.PI * 2); c.fill();
              c.beginPath(); c.moveTo(b2.x, b2.y); c.lineTo(b2.x - Math.cos(ang - 0.45) * 11, b2.y - Math.sin(ang - 0.45) * 11); c.lineTo(b2.x - Math.cos(ang + 0.45) * 11, b2.y - Math.sin(ang + 0.45) * 11); c.closePath(); c.fill();
            } else if (m.kind === 'ring') {
              const pt = orientPoint(m.x ?? 0, m.y ?? 0, o.treeDir);
              c.strokeStyle = m.color; c.lineWidth = m.size ?? 4; c.beginPath(); c.arc(pt.x, pt.y, m.r ?? 20, 0, Math.PI * 2); c.stroke();
            } else if (m.kind === 'free' && m.pts && m.pts.length >= 2) {
              c.strokeStyle = m.color; c.lineWidth = m.size ?? 4; c.beginPath();
              m.pts.forEach((pt, i) => { const q = orientPoint(pt.x, pt.y, o.treeDir); if (i === 0) c.moveTo(q.x, q.y); else c.lineTo(q.x, q.y); });
              c.stroke();
            } else if ((m.kind === 'stamp' || m.kind === 'text') && m.text) {
              const pt = orientPoint(m.x ?? 0, m.y ?? 0, o.treeDir);
              c.font = '700 10px ui-monospace, monospace';
              const tw = c.measureText(m.text).width + 12;
              c.fillStyle = m.kind === 'stamp' ? m.color : bg;
              c.strokeStyle = m.color;
              drawRoundRect(c, pt.x - tw / 2, pt.y - 10, tw, 20, 5);
              c.fill(); c.stroke();
              c.fillStyle = m.kind === 'stamp' ? stampTextColor(m.color) : m.color;
              c.textAlign = 'center'; c.textBaseline = 'middle';
              c.fillText(m.text, pt.x, pt.y);
            }
          });
        c.restore();
        const a = document.createElement('a');
        a.href = off.toDataURL('image/png');
        a.download = 'chronos-tree-4k-poster.png';
        a.click();
        o.onNotify('EXPORTED 4K PNG POSTER');
      },
      exportVideo10s: () => {
        const cv = canvasRef.current;
        if (!cv || typeof MediaRecorder === 'undefined') { optsRef.current.onNotify('VIDEO UNSUPPORTED'); return; }
        if (recorderRef.current) return;
        resetWave();
        const chunks: Blob[] = [];
        const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm';
        const mr = new MediaRecorder(cv.captureStream(60), { mimeType: mime, videoBitsPerSecond: 12000000 });
        mr.ondataavailable = (ev) => { if (ev.data.size > 0) chunks.push(ev.data); };
        mr.onstop = () => {
          recorderRef.current = null;
          if (!chunks.length) return;
          const url = URL.createObjectURL(new Blob(chunks, { type: 'video/webm' }));
          const a = document.createElement('a');
          a.href = url;
          a.download = 'chronos-tree-10s.webm';
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 4000);
          optsRef.current.onNotify('SAVED 10S WEBM VIDEO');
        };
        mr.start(150);
        optsRef.current.onNotify('RECORDING 10S WAVE…');
        recorderRef.current = {
          mr,
          timer: setTimeout(() => { if (mr.state !== 'inactive') mr.stop(); }, 10000)
        };
      }
    };
  }, [p.exportApiRef, resetWave]);

  // 60fps Canvas2D Render Loop (opaque backdrop ensures crisp WebM exports)
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let pctTick = 0;

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) * 0.001);
      last = now;
      const cv = canvasRef.current;
      const wrap = wrapRef.current;
      if (!cv || !wrap) return;
      const rect = wrap.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const ctx = cv.getContext('2d');
      if (!ctx) return;

      const o = optsRef.current;
      const colInk = o.isDark ? '#FAFAFA' : '#18181B';
      const colMuted = o.isDark ? '#A1A1AA' : '#52525B';
      const colBg = o.isDark ? '#0A0A0A' : '#F6F3EC';

      // Opaque fill + subtle dot grid directly in Canvas so WebM video is never transparent black
      ctx.fillStyle = colBg;
      ctx.fillRect(0, 0, rect.width, rect.height);
      ctx.fillStyle = o.isDark ? 'rgba(255,255,255,0.065)' : 'rgba(24,24,27,0.095)';
      for (let gx = 11; gx < rect.width; gx += 22) {
        for (let gy = 11; gy < rect.height; gy += 22) {
          ctx.fillRect(gx, gy, 1.4, 1.4);
        }
      }

      const meta = metaRef.current;
      if (!meta) return;
      const st = animRef.current;
      const hide = o.hideSpoilers;
      const roots = meta.lanes?.length ? meta.lanes.map((l) => l.root) : [meta.root];

      st.cam.x += (st.cam.tx - st.cam.x) * Math.min(1, dt * 10);
      st.cam.y += (st.cam.ty - st.cam.y) * Math.min(1, dt * 10);
      st.cam.zoom += (st.cam.tzoom - st.cam.zoom) * Math.min(1, dt * 10);

      if (st.waveActive) {
        st.waveTime += dt * o.animSpeed;
        const dd = 0.56;
        const dl = 0.34;
        let done = true;
        meta.nodes.forEach((n) => {
          if (n.depth === 0) { n.animProgress = 1; n.nodePop = 1; return; }
          const raw = (st.waveTime - (n.depth - 1) * dl) / dd;
          if (raw < 1) done = false;
          const prev = n.animProgress;
          const cl = Math.max(0, Math.min(1, raw));
          n.animProgress = 1 - Math.pow(1 - cl, 3);
          if (n.animProgress >= 0.99 && prev < 0.99) {
            o.soundRef.current?.playTick(n.depth);
            st.ripples.push({ x: n.x, y: n.y, r: 2, alpha: n.isPV ? 0.8 : 0.45, color: n.isCheck && !hide ? '#EF4444' : getLaneHex(n.lane, o.isDark) });
          }
          if (n.animProgress > 0.72) n.nodePop = Math.min(1, n.nodePop + dt * 6.5 * o.animSpeed);
        });
        if (now - pctTick > 80) { pctTick = now; setWavePct(Math.min(100, Math.round((st.waveTime / Math.max(0.5, (meta.maxDepth - 1) * dl + dd + 0.15)) * 100))); }
        if (done && !st.waveDone) { st.waveDone = true; st.waveActive = false; setWavePct(100); }
      }
      if (st.graftActive) {
        st.graftTime += dt * Math.max(1, o.animSpeed);
        let growing = false;
        meta.nodes.forEach((n) => {
          if (!n.newlyGrafted) return;
          const raw = (st.graftTime - (n.depth - st.graftBaseDepth) * 0.22) / 0.42;
          if (raw < 1) growing = true;
          n.animProgress = 1 - Math.pow(1 - Math.max(0, Math.min(1, raw)), 3);
          if (n.animProgress > 0.7) n.nodePop = Math.min(1, n.nodePop + dt * 7.5);
        });
        if (!growing) { st.graftActive = false; meta.nodes.forEach((n) => { n.newlyGrafted = false; }); }
      }

      if (o.pulsesOn && st.waveDone && !hide) {
        st.pulseTimer += dt;
        if (st.pulseTimer >= 0.56) {
          st.pulseTimer = 0;
          roots.forEach((rt) => {
            if (!rt.children.length) return;
            const pv = rt.children.find((c) => c.isPV) || rt.children[0];
            if (pv && st.pulses.length < 44) st.pulses.push({ parent: rt, node: pv, t: 0, sp: 1.0, lane: pv.lane, isPV: pv.isPV, isCheck: pv.isCheck });
          });
        }
      }
      for (let i = st.pulses.length - 1; i >= 0; i--) {
        const pl = st.pulses[i];
        pl.t += dt * pl.sp;
        if (pl.t >= 1) {
          st.pulses.splice(i, 1);
          if (pl.node.children.length && st.pulses.length < 48) {
            const nxt = pl.node.children.find((c) => pathRef.current.has(c.id)) || (pl.isPV ? pl.node.children.find((c) => c.isPV) : null) || pl.node.children[0];
            if (nxt) st.pulses.push({ parent: pl.node, node: nxt, t: 0, sp: 1.05, lane: nxt.lane, isPV: nxt.isPV, isCheck: nxt.isCheck });
          }
        }
      }
      for (let i = st.ripples.length - 1; i >= 0; i--) {
        st.ripples[i].r += dt * 34;
        st.ripples[i].alpha -= dt * 1.45;
        if (st.ripples[i].alpha <= 0) st.ripples.splice(i, 1);
      }

      const wallNow = Date.now();
      const FADE = 1150;
      st.lasers = st.lasers.filter((ls) => {
        ls.pts = ls.pts.filter((pt) => wallNow - pt.ts < FADE);
        return ls.pts.length > 0;
      });

      const hasHover = Boolean(hoveredRef.current);
      ctx.save();
      ctx.translate(st.cam.x, st.cam.y);
      ctx.scale(st.cam.zoom, st.cam.zoom);

      if (meta.isDual && meta.dividers?.length) {
        ctx.save();
        ctx.strokeStyle = o.isDark ? 'rgba(255,255,255,0.18)' : 'rgba(24,24,27,0.2)';
        ctx.lineWidth = 1.2;
        ctx.setLineDash([7, 6]);
        meta.dividers.forEach((dv) => {
          ctx.beginPath();
          if (meta.isVertical) { ctx.moveTo(dv, meta.bounds.minY - 30); ctx.lineTo(dv, meta.bounds.maxY + 30); }
          else { ctx.moveTo(meta.bounds.minX - 40, dv); ctx.lineTo(meta.bounds.maxX + 40, dv); }
          ctx.stroke();
        });
        ctx.setLineDash([]);
        ctx.font = '700 10.5px "JetBrains Mono", monospace';
        meta.lanes?.forEach((ln) => {
          ctx.fillStyle = getLaneHex(ln.lane, o.isDark);
          if (meta.isVertical) { ctx.textAlign = 'left'; ctx.fillText(ln.label, (ln.labelCoord ?? 0) + 4, o.treeDir === 'up' ? meta.bounds.maxY - 10 : meta.bounds.minY + 18); }
          else { ctx.textAlign = o.treeDir === 'left' ? 'right' : 'left'; ctx.fillText(ln.label, o.treeDir === 'left' ? meta.bounds.maxX - 14 : meta.bounds.minX + 10, (ln.labelCoord ?? 0) + 4); }
        });
        ctx.restore();
      }

      roots.forEach((rt) => drawRootWall(ctx, rt.x, rt.y, o.treeDir, colInk));

      const xpLinks = transLinksRef.current;
      if (o.transpositionsOn && !hide && xpLinks.length > 0) {
        const xpCol = o.isDark ? '#22D3EE' : '#0891B2';
        xpLinks.forEach((lk, idx) => {
          if (lk.a.animProgress < 0.85 || lk.b.animProgress < 0.85) return;
          const isLH = Boolean(hoveredRef.current && (hoveredRef.current.id === lk.a.id || hoveredRef.current.id === lk.b.id));
          const arc = getTranspositionArcPts(lk.a, lk.b, idx);
          ctx.save();
          ctx.globalAlpha = hasHover ? (isLH ? 0.96 : 0.14) : 0.56;
          ctx.strokeStyle = xpCol;
          ctx.lineWidth = isLH ? 2.1 : 1.25;
          ctx.setLineDash([4, 4]);
          ctx.beginPath(); ctx.moveTo(arc.x1, arc.y1); ctx.quadraticCurveTo(arc.cx, arc.cy, arc.x2, arc.y2); ctx.stroke();
          ctx.setLineDash([]);
          if (isLH || (!hasHover && xpLinks.length <= 10)) {
            const mx = 0.25 * arc.x1 + 0.5 * arc.cx + 0.25 * arc.x2;
            const my = 0.25 * arc.y1 + 0.5 * arc.cy + 0.25 * arc.y2;
            ctx.fillStyle = colBg; ctx.beginPath(); ctx.arc(mx, my, 7.5, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = xpCol; ctx.lineWidth = 1.05; ctx.stroke();
            ctx.fillStyle = xpCol; ctx.font = '700 8.5px ui-monospace, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText('⇄', mx, my + 0.5);
          }
          ctx.restore();
        });
      }

      ctx.lineCap = 'round';
      meta.nodes.forEach((n) => {
        if (!n.parent || n.animProgress <= 0.002) return;
        const pts = getEdgePts(n.parent, n, hide ? 0 : (n.sharpness ?? 0), o.treeDir);
        const inF = pathRef.current.has(n.id);
        const laneC = getLaneHex(n.lane, o.isDark);
        let col = colInk;
        let alpha = 0.85;
        const lw = getBranchStrokeWidth(n, inF, hide);
        if (hasHover) { if (inF) { col = n.isCheck && !hide ? '#EF4444' : laneC; alpha = 1; } else alpha = 0.16; }
        else if (!hide) { if (n.isPV) { col = laneC; alpha = 0.96; } else if (n.isCheck) { col = '#EF4444'; alpha = 0.9; } }
        if (!hide && n.isOnlyMove && (!hasHover || inF) && n.animProgress > 0.3) {
          ctx.save(); ctx.globalAlpha = 0.24; ctx.strokeStyle = laneC; ctx.lineWidth = lw + 5.5;
          ctx.beginPath(); ctx.moveTo(pts.p0.x, pts.p0.y);
          const hs = Math.max(2, Math.ceil(20 * n.animProgress));
          for (let i = 1; i <= hs; i++) { const pt = evalCubic(pts, (i / hs) * n.animProgress); ctx.lineTo(pt.x, pt.y); }
          ctx.stroke(); ctx.restore();
        }
        ctx.save(); ctx.globalAlpha = alpha; ctx.strokeStyle = col; ctx.lineWidth = lw;
        if (n.pseudo) ctx.setLineDash([4, 3]);
        ctx.beginPath(); ctx.moveTo(pts.p0.x, pts.p0.y);
        const steps = Math.max(2, Math.ceil(20 * n.animProgress));
        let tip = pts.p0;
        for (let i = 1; i <= steps; i++) { tip = evalCubic(pts, (i / steps) * n.animProgress); ctx.lineTo(tip.x, tip.y); }
        ctx.stroke(); ctx.setLineDash([]);
        if (n.animProgress > 0.02 && n.animProgress < 0.98) { ctx.fillStyle = laneC; ctx.beginPath(); ctx.arc(tip.x, tip.y, 3.2, 0, Math.PI * 2); ctx.fill(); }
        if (n.animProgress > 0.56) {
          const mid = evalCubic(pts, 0.52);
          let ang = 0;
          if (!meta.isVertical) {
            let ra = evalTan(pts, 0.52);
            if (o.treeDir === 'left') { if (ra > Math.PI * 0.5) ra -= Math.PI; else if (ra < -Math.PI * 0.5) ra += Math.PI; }
            ang = Math.max(-0.58, Math.min(0.58, ra));
          }
          const lbl = hide ? '••' : `${o.useGerman ? n.sanDE : n.sanEN}${n.isOnlyMove ? ' !' : ''}`;
          ctx.save(); ctx.translate(mid.x, mid.y); ctx.rotate(ang);
          ctx.font = `${n.isPV || inF ? '600' : '500'} italic 11.5px "Newsreader", Georgia, serif`;
          const tw = ctx.measureText(lbl).width;
          ctx.fillStyle = colBg; ctx.globalAlpha = hasHover && !inF ? 0.25 : 0.9;
          ctx.fillRect(-tw / 2 - 3, meta.isVertical ? -7 : -13.5, tw + 6, meta.isVertical ? 14 : 11.5);
          ctx.globalAlpha = hasHover && !inF ? 0.22 : 1;
          ctx.fillStyle = inF || (n.isPV && !hasHover && !hide) ? col : n.isCheck && !hide ? '#EF4444' : colInk;
          ctx.textAlign = 'center'; ctx.textBaseline = meta.isVertical ? 'middle' : 'bottom';
          ctx.fillText(lbl, 0, meta.isVertical ? 0.5 : -2.5);
          ctx.restore();
        }
        ctx.restore();
      });

      st.pulses.forEach((pl) => {
        const pts = getEdgePts(pl.parent, pl.node, hide ? 0 : (pl.node.sharpness ?? 0), o.treeDir);
        const pt = evalCubic(pts, pl.t);
        const tail = evalCubic(pts, Math.max(0, pl.t - 0.12));
        const col = pl.isCheck ? '#EF4444' : getLaneHex(pl.lane, o.isDark);
        ctx.save();
        const g = ctx.createLinearGradient(tail.x, tail.y, pt.x, pt.y);
        g.addColorStop(0, 'rgba(0,0,0,0)');
        g.addColorStop(1, col);
        ctx.strokeStyle = g; ctx.lineWidth = pl.isPV ? 2.6 : 1.7;
        ctx.beginPath(); ctx.moveTo(tail.x, tail.y); ctx.lineTo(pt.x, pt.y); ctx.stroke();
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(pt.x, pt.y, 2.9, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      });
      st.ripples.forEach((rp) => { ctx.save(); ctx.globalAlpha = Math.max(0, rp.alpha); ctx.strokeStyle = rp.color; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); });

      meta.nodes.forEach((n) => {
        if (n.depth > 0 && n.nodePop <= 0.01) return;
        const isLeaf = !n.children.length && n.depth > 0;
        const inF = pathRef.current.has(n.id);
        const isH = hoveredRef.current?.id === n.id;
        const laneC = getLaneHex(n.lane, o.isDark);
        const pop = n.nodePop < 1 ? (1 + Math.sin(n.nodePop * Math.PI) * 0.28) * n.nodePop : 1;
        ctx.save(); ctx.globalAlpha = hasHover ? (inF ? 1 : 0.22) : 1; ctx.translate(n.x, n.y); ctx.scale(pop, pop);
        if (expandingRef.current === n.id) {
          const a = (now * 0.006) % (Math.PI * 2);
          ctx.strokeStyle = laneC; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 11.5, a, a + Math.PI * 1.35); ctx.stroke();
        }
        if (o.transpositionsOn && !hide && transLinksRef.current.some((lk) => lk.a.id === n.id || lk.b.id === n.id)) {
          ctx.strokeStyle = o.isDark ? '#22D3EE' : '#0891B2'; ctx.lineWidth = 1.15; ctx.setLineDash([2, 2]);
          ctx.beginPath(); ctx.arc(0, 0, 8.8, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
        }
        if (isLeaf) {
          const wE = n.scoreCP >= 0;
          const rw = meta.isVertical ? 14 : 6.5;
          const rh = meta.isVertical ? 6.5 : 14;
          ctx.fillStyle = hide ? colBg : wE ? (inF ? laneC : colInk) : colBg;
          ctx.strokeStyle = inF ? laneC : n.isCheck && !hide ? '#EF4444' : colInk;
          ctx.lineWidth = isH ? 2.2 : 1.45;
          ctx.fillRect(-rw / 2, -rh / 2, rw, rh); ctx.strokeRect(-rw / 2, -rh / 2, rw, rh);
          ctx.font = '600 10.5px "JetBrains Mono", monospace';
          ctx.fillStyle = inF ? laneC : wE ? colInk : colMuted;
          const lbl = hide ? '?' : formatScore(n.scoreCP, n.matePly, o.useVintageScore);
          if (o.treeDir === 'left') { ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillText(lbl, -9, 0.5); }
          else if (o.treeDir === 'down') { ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillText(lbl, 0, 8); }
          else if (o.treeDir === 'up') { ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.fillText(lbl, 0, -8); }
          else { ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(lbl, 9, -2.5); }
          if (!hide && o.treeDir === 'right' && n.engineWdl) {
            const tot = Math.max(1, n.engineWdl.win + n.engineWdl.draw + n.engineWdl.loss);
            const wf = (n.engineWdl.win / tot) * 38;
            const df = (n.engineWdl.draw / tot) * 38;
            ctx.fillStyle = '#FAFAFA'; ctx.fillRect(9, 4, wf, 3);
            ctx.fillStyle = '#71717A'; ctx.fillRect(9 + wf, 4, df, 3);
            ctx.fillStyle = '#27272A'; ctx.fillRect(9 + wf + df, 4, Math.max(0, 38 - wf - df), 3);
          }
        } else {
          ctx.beginPath(); ctx.arc(0, 0, isH ? 6.2 : n.depth === 0 ? 5 : 4.2, 0, Math.PI * 2);
          ctx.fillStyle = n.state.turn === 'w' ? colBg : inF ? laneC : colInk;
          ctx.fill();
          ctx.lineWidth = isH || (n.isPV && !hasHover && !hide) ? 2 : 1.45;
          ctx.strokeStyle = isH ? laneC : n.isExpanded ? '#10B981' : n.isPV && !hasHover && !hide ? laneC : colInk;
          ctx.stroke();
        }
        ctx.restore();
      });

      // Pure opacity interpolation via markOpacityRef (zero mark mutation)
      const ds = drawStateRef.current;
      const opMap = markOpacityRef.current;
      o.treeMarks.forEach((m) => {
        const tgt = m.ply === null || m.ply === undefined || m.ply === o.currentPly ? 1 : 0;
        const prev = opMap.get(m.id) ?? tgt;
        const curOp = prev + (tgt - prev) * Math.min(1, dt * 8);
        opMap.set(m.id, curOp);
        if (curOp < 0.02) return;
        const isHE = o.drawTool === 'erase' && ds.hoveredMarkId === m.id;
        const isHM = o.drawTool === 'move' && ds.hoveredMarkId === m.id;
        const off = ds.moving?.id === m.id ? { x: ds.moving.dx, y: ds.moving.dy } : { x: 0, y: 0 };
        const col = isHE ? '#EF4444' : m.color;
        const sz = m.size ?? 4.5;
        ctx.save(); ctx.globalAlpha = curOp; ctx.translate(off.x, off.y);
        if (m.kind === 'connector') {
          const a = orientPoint(m.x1 ?? 0, m.y1 ?? 0, o.treeDir);
          const b2 = orientPoint(m.x2 ?? 0, m.y2 ?? 0, o.treeDir);
          const ang = Math.atan2(b2.y - a.y, b2.x - a.x);
          ctx.strokeStyle = col; ctx.lineWidth = sz + (isHE || isHM ? 3 : 0); ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b2.x, b2.y); ctx.stroke();
          ctx.fillStyle = col; ctx.beginPath(); ctx.arc(a.x, a.y, sz * 1.15, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.moveTo(b2.x, b2.y); ctx.lineTo(b2.x - Math.cos(ang - 0.45) * 11, b2.y - Math.sin(ang - 0.45) * 11); ctx.lineTo(b2.x - Math.cos(ang + 0.45) * 11, b2.y - Math.sin(ang + 0.45) * 11); ctx.closePath(); ctx.fill();
        } else if (m.kind === 'ring') {
          const pt = orientPoint(m.x ?? 0, m.y ?? 0, o.treeDir);
          const rad = m.r ?? 20;
          ctx.fillStyle = col; ctx.globalAlpha = curOp * (isHE ? 0.16 : 0.07); ctx.beginPath(); ctx.arc(pt.x, pt.y, rad, 0, Math.PI * 2); ctx.fill();
          ctx.globalAlpha = curOp; ctx.strokeStyle = col; ctx.lineWidth = sz + (isHE || isHM ? 3 : 0); ctx.beginPath(); ctx.arc(pt.x, pt.y, rad, 0, Math.PI * 2); ctx.stroke();
        } else if (m.kind === 'free' && m.pts && m.pts.length >= 2) {
          ctx.strokeStyle = col; ctx.lineWidth = sz + (isHE || isHM ? 3 : 0); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
          ctx.beginPath(); m.pts.forEach((pt, i) => { const q = orientPoint(pt.x, pt.y, o.treeDir); if (i === 0) ctx.moveTo(q.x, q.y); else ctx.lineTo(q.x, q.y); }); ctx.stroke();
        } else if ((m.kind === 'stamp' || m.kind === 'text') && m.text) {
          const pt = orientPoint(m.x ?? 0, m.y ?? 0, o.treeDir);
          ctx.font = '700 10px "JetBrains Mono", monospace';
          const tw = ctx.measureText(m.text).width + 12;
          ctx.fillStyle = m.kind === 'stamp' ? col : colBg;
          ctx.strokeStyle = isHM ? '#FFFFFF' : col;
          ctx.lineWidth = isHE || isHM ? 2.6 : 1.4;
          drawRoundRect(ctx, pt.x - tw / 2, pt.y - 10, tw, 20, 5);
          ctx.fill(); ctx.stroke();
          ctx.fillStyle = m.kind === 'stamp' ? stampTextColor(col) : col;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(m.text, pt.x, pt.y);
        }
        ctx.restore();
      });

      if (ds.free && ds.free.pts.length >= 2) {
        ctx.save(); ctx.strokeStyle = ds.free.color; ctx.lineWidth = ds.free.size; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.beginPath(); ds.free.pts.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y))); ctx.stroke(); ctx.restore();
      }
      if (ds.conn) { ctx.save(); ctx.strokeStyle = o.drawColor; ctx.lineWidth = o.drawSize; ctx.setLineDash([7, 5]); ctx.beginPath(); ctx.moveTo(ds.conn.x1, ds.conn.y1); ctx.lineTo(ds.conn.x2, ds.conn.y2); ctx.stroke(); ctx.restore(); }
      if (ds.ring) {
        const rad = ds.ring.dragged ? ds.ring.r : 20;
        ctx.save(); ctx.fillStyle = o.drawColor; ctx.globalAlpha = 0.08; ctx.beginPath(); ctx.arc(ds.ring.x, ds.ring.y, rad, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 0.92; ctx.strokeStyle = o.drawColor; ctx.lineWidth = o.drawSize; if (ds.ring.dragged) ctx.setLineDash([7, 5]);
        ctx.beginPath(); ctx.arc(ds.ring.x, ds.ring.y, rad, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      }

      const invZ = 1 / Math.max(0.32, st.cam.zoom);
      st.lasers.forEach((ls) => {
        const pts = ls.pts;
        if (pts.length < 2) return;
        ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        for (let i = 1; i < pts.length; i++) {
          const life = Math.max(0, 1 - (wallNow - pts[i].ts) / FADE);
          if (life <= 0.01) continue;
          ctx.globalAlpha = life * 0.55; ctx.strokeStyle = ls.color; ctx.lineWidth = (3 + life * 10) * invZ;
          ctx.beginPath(); ctx.moveTo(pts[i - 1].x, pts[i - 1].y); ctx.lineTo(pts[i].x, pts[i].y); ctx.stroke();
          ctx.globalAlpha = life * 0.96; ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = (1 + life * 3.2) * invZ;
          ctx.beginPath(); ctx.moveTo(pts[i - 1].x, pts[i - 1].y); ctx.lineTo(pts[i].x, pts[i].y); ctx.stroke();
        }
        ctx.restore();
      });
      if (o.drawTool === 'laser' && ds.laserCursor) {
        const c = ds.laserCursor;
        ctx.save();
        const g = ctx.createRadialGradient(c.x, c.y, 1 * invZ, c.x, c.y, 15 * invZ);
        g.addColorStop(0, o.drawColor);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c.x, c.y, 15 * invZ, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = o.drawColor; ctx.lineWidth = 2.2 * invZ;
        ctx.beginPath(); ctx.arc(c.x, c.y, 4.5 * invZ, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  const commitTreeText = () => {
    if (!p.pendingTreeText) return;
    const trimmed = textDraft.trim();
    if (trimmed) {
      const cp = inverseOrientPoint(p.pendingTreeText.wx, p.pendingTreeText.wy, p.treeDir);
      p.onAddTreeMark({
        id: nextTreeMarkId(),
        kind: 'text',
        x: cp.x,
        y: cp.y,
        text: trimmed,
        color: p.drawColor,
        ply: p.keyframeOnly ? p.currentPly : null
      });
    }
    setTextDraft('');
    p.onSetPendingTreeText(null);
    p.onClearDrawTool();
  };

  return (
    <div ref={wrapRef} className="dot-canvas relative h-full w-full overflow-hidden rounded-2xl border" style={{ borderColor: 'var(--panel-border)' }}>
      <canvas
        ref={canvasRef}
        className={`block w-full h-full touch-none ${p.drawTool === 'laser' ? 'cursor-none' : p.drawTool === 'move' ? 'cursor-move' : p.drawTool !== 'none' ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'}`}
        onContextMenu={(e) => { e.preventDefault(); const w = toWorld(e.clientX, e.clientY); const hit = snapNode(w.wx, w.wy); if (hit && hit.depth > 0) p.onExpandNode(hit); }}
        onPointerDown={(e) => {
          if (e.button === 2) return;
          const w = toWorld(e.clientX, e.clientY);
          const ds = drawStateRef.current;
          if (p.drawTool !== 'none') {
            try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignore */ }
            const plyVal = p.keyframeOnly ? p.currentPly : null;
            const sn = snapNode(w.wx, w.wy);
            const px = sn ? sn.x : w.wx;
            const py = sn ? sn.y : w.wy;
            if (p.drawTool === 'erase') { const mk = hitTestTreeMark(w.wx, w.wy); if (mk) p.onDeleteTreeMark(mk.id); return; }
            if (p.drawTool === 'move') { const mk = hitTestTreeMark(w.wx, w.wy); if (mk) ds.moving = { id: mk.id, orig: mk, sx: w.wx, sy: w.wy, dx: 0, dy: 0 }; return; }
            if (p.drawTool === 'free') ds.free = { color: p.drawColor, size: p.drawSize, pts: [{ x: w.wx, y: w.wy }] };
            else if (p.drawTool === 'laser') { const ls: LaserStroke = { color: p.drawColor, pts: [{ x: w.wx, y: w.wy, ts: Date.now() }] }; ds.laser = ls; ds.laserCursor = { x: w.wx, y: w.wy }; animRef.current.lasers.push(ls); }
            else if (p.drawTool === 'connector') ds.conn = { x1: px, y1: py, x2: px, y2: py };
            else if (p.drawTool === 'ring') ds.ring = { x: px, y: py, r: 0, dragged: false };
            else if (p.drawTool === 'stamp') { const cp = inverseOrientPoint(px, py, p.treeDir); p.onAddTreeMark({ id: nextTreeMarkId(), kind: 'stamp', x: cp.x, y: cp.y, text: p.drawStamp, color: p.drawColor, ply: plyVal }); }
            else if (p.drawTool === 'text') { setTextDraft(''); p.onSetPendingTreeText({ wx: px, wy: py, sx: w.sx, sy: w.sy }); }
            return;
          }
          e.currentTarget.setPointerCapture(e.pointerId);
          const d = dragRef.current;
          d.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
          if (d.ptrs.size === 1) { d.dragging = true; d.moved = 0; d.sx = e.clientX; d.sy = e.clientY; d.cx = animRef.current.cam.tx; d.cy = animRef.current.cam.ty; }
          else if (d.ptrs.size === 2) { const ps = Array.from(d.ptrs.values()); d.pinch = Math.hypot(ps[1].x - ps[0].x, ps[1].y - ps[0].y); }
        }}
        onPointerMove={(e) => {
          const w = toWorld(e.clientX, e.clientY);
          const ds = drawStateRef.current;
          if (p.drawTool === 'erase' || p.drawTool === 'move') {
            if (ds.moving) { ds.moving.dx = w.wx - ds.moving.sx; ds.moving.dy = w.wy - ds.moving.sy; return; }
            const mk = hitTestTreeMark(w.wx, w.wy);
            ds.hoveredMarkId = mk ? mk.id : null;
            return;
          }
          if (p.drawTool === 'laser') ds.laserCursor = { x: w.wx, y: w.wy };
          if (ds.laser) { if (e.buttons === 0) { ds.laser = null; return; } ds.laser.pts.push({ x: w.wx, y: w.wy, ts: Date.now() }); return; }
          if (ds.free) { ds.free.pts.push({ x: w.wx, y: w.wy }); return; }
          if (ds.conn) { const sn = snapNode(w.wx, w.wy); ds.conn.x2 = sn ? sn.x : w.wx; ds.conn.y2 = sn ? sn.y : w.wy; return; }
          if (ds.ring) { const dist = Math.hypot(w.wx - ds.ring.x, w.wy - ds.ring.y); ds.ring.r = dist; ds.ring.dragged = dist > 10; return; }
          if (p.drawTool !== 'none') return;
          const d = dragRef.current;
          if (d.ptrs.has(e.pointerId)) d.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
          if (d.ptrs.size === 2) {
            const ps = Array.from(d.ptrs.values());
            const dist = Math.hypot(ps[1].x - ps[0].x, ps[1].y - ps[0].y);
            if (d.pinch) animRef.current.cam.tzoom = Math.max(0.24, Math.min(2.8, animRef.current.cam.tzoom * (dist / d.pinch)));
            d.pinch = dist;
            return;
          }
          if (d.dragging) {
            d.moved = Math.max(d.moved, Math.hypot(e.clientX - d.sx, e.clientY - d.sy));
            animRef.current.cam.tx = d.cx + (e.clientX - d.sx);
            animRef.current.cam.ty = d.cy + (e.clientY - d.sy);
            animRef.current.cam.x = animRef.current.cam.tx;
            animRef.current.cam.y = animRef.current.cam.ty;
            return;
          }
          const hit = snapNode(w.wx, w.wy);
          if (hit) {
            p.onHoverNode(hit);
            setTooltip({ node: hit, left: Math.min(Math.max(12, w.rect.width - 246), Math.max(12, w.sx + 16)), top: Math.min(Math.max(12, w.rect.height - 130), Math.max(48, w.sy - 102)) });
          } else { p.onHoverNode(null); setTooltip(null); }
        }}
        onPointerUp={(e) => {
          if (e.button === 2) return;
          const ds = drawStateRef.current;
          const plyVal = p.keyframeOnly ? p.currentPly : null;
          if (ds.moving) {
            const { orig, dx, dy } = ds.moving;
            if (Math.hypot(dx, dy) > 2) {
              const cd = inverseOrientPoint(dx, dy, p.treeDir);
              if (orig.kind === 'connector') p.onUpdateTreeMark(orig.id, { x1: (orig.x1 ?? 0) + cd.x, y1: (orig.y1 ?? 0) + cd.y, x2: (orig.x2 ?? 0) + cd.x, y2: (orig.y2 ?? 0) + cd.y });
              else if (orig.kind === 'free' && orig.pts) p.onUpdateTreeMark(orig.id, { pts: orig.pts.map((pt) => ({ x: pt.x + cd.x, y: pt.y + cd.y })) });
              else p.onUpdateTreeMark(orig.id, { x: (orig.x ?? 0) + cd.x, y: (orig.y ?? 0) + cd.y });
            }
            ds.moving = null;
            return;
          }
          if (ds.laser) { ds.laser = null; return; }
          if (ds.free) { if (ds.free.pts.length >= 2) p.onAddTreeMark({ id: nextTreeMarkId(), kind: 'free', color: ds.free.color, size: ds.free.size, pts: ds.free.pts.map((pt) => inverseOrientPoint(pt.x, pt.y, p.treeDir)), ply: plyVal }); ds.free = null; return; }
          if (ds.conn) { if (Math.hypot(ds.conn.x2 - ds.conn.x1, ds.conn.y2 - ds.conn.y1) > 8) { const a = inverseOrientPoint(ds.conn.x1, ds.conn.y1, p.treeDir); const b = inverseOrientPoint(ds.conn.x2, ds.conn.y2, p.treeDir); p.onAddTreeMark({ id: nextTreeMarkId(), kind: 'connector', x1: a.x, y1: a.y, x2: b.x, y2: b.y, color: p.drawColor, size: p.drawSize, ply: plyVal }); } ds.conn = null; return; }
          if (ds.ring) { const cp = inverseOrientPoint(ds.ring.x, ds.ring.y, p.treeDir); p.onAddTreeMark({ id: nextTreeMarkId(), kind: 'ring', x: cp.x, y: cp.y, r: ds.ring.dragged ? Math.max(12, ds.ring.r) : 20, color: p.drawColor, size: p.drawSize, ply: plyVal }); ds.ring = null; return; }
          const d = dragRef.current;
          const isClick = d.ptrs.size === 1 && d.moved < 6;
          d.ptrs.delete(e.pointerId);
          if (d.ptrs.size < 2) d.pinch = null;
          if (d.ptrs.size === 0) d.dragging = false;
          if (!isClick) return;
          const w = toWorld(e.clientX, e.clientY);
          const hit = snapNode(w.wx, w.wy);
          if (!hit) return;
          if (e.shiftKey) { p.onExpandNode(hit); return; }
          if (clickTimerRef.current) { clearTimeout(clickTimerRef.current); clickTimerRef.current = null; p.onExpandNode(hit); }
          else { clickTimerRef.current = setTimeout(() => { clickTimerRef.current = null; p.onJumpNode(hit); }, 210); }
        }}
        onLostPointerCapture={() => { const ds = drawStateRef.current; ds.laser = null; ds.free = null; ds.conn = null; ds.ring = null; ds.moving = null; dragRef.current.dragging = false; }}
        onPointerCancel={() => { const ds = drawStateRef.current; ds.laser = null; ds.free = null; ds.conn = null; ds.ring = null; ds.moving = null; ds.laserCursor = null; dragRef.current.dragging = false; }}
        onPointerLeave={() => { drawStateRef.current.laserCursor = null; drawStateRef.current.hoveredMarkId = null; if (!dragRef.current.dragging) { p.onHoverNode(null); setTooltip(null); } }}
      />

      <div className="absolute top-3 right-3 z-20 flex items-center gap-1.5">
        <div className="surface-card flex items-center gap-0.5 rounded-full p-1" title="Rotate Tree (Q)">
          {([['right', ArrowRight], ['down', ArrowDown], ['left', ArrowLeft], ['up', ArrowUp]] as const).map(([dir, Icon]) => (
            <button key={dir} onClick={() => p.onChangeTreeDir(dir)} className="flex h-6 w-6 items-center justify-center rounded-full cursor-pointer transition" style={p.treeDir === dir ? { background: 'var(--accent)', color: '#09090B' } : { color: 'var(--ink-soft)' }}>
              <Icon className="w-3.5 h-3.5" />
            </button>
          ))}
        </div>
        <button onClick={p.onToggleTranspositions} className="surface-card flex h-8 items-center gap-1 rounded-full px-2.5 font-mono-num text-[9.5px] font-bold cursor-pointer transition" style={p.transpositionsOn ? { borderColor: p.isDark ? '#22D3EE' : '#0891B2', color: p.isDark ? '#22D3EE' : '#0891B2' } : { color: 'var(--ink-soft)' }} title="Toggle Transposition Links (V)">
          <Link2 className="w-3 h-3" /><span>{transLinks.length}</span>
        </button>
        <button onClick={p.onFitView} className="surface-card flex h-8 w-8 items-center justify-center rounded-full cursor-pointer" title="Fit (F)"><Maximize2 className="w-3.5 h-3.5" /></button>
        <button onClick={p.onReplayWave} className="surface-card flex h-8 w-8 items-center justify-center rounded-full cursor-pointer" title="Replay Wave (R)"><Play className="w-3.5 h-3.5" /></button>
      </div>

      {p.pendingTreeText && (
        <div
          className="absolute z-30 flex items-center gap-1 rounded-lg border p-1 shadow-xl"
          style={{ left: p.pendingTreeText.sx, top: p.pendingTreeText.sy, transform: 'translate(-50%, -50%)', background: 'var(--panel-bg)', borderColor: p.drawColor }}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
        >
          <input
            autoFocus value={textDraft} onChange={(e) => setTextDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') commitTreeText(); else if (e.key === 'Escape') { setTextDraft(''); p.onSetPendingTreeText(null); } }}
            placeholder="Label + Enter" className="w-32 bg-transparent px-1.5 py-0.5 font-mono-num text-[11px] outline-none" style={{ color: 'var(--ink)' }}
          />
          <button onClick={commitTreeText} className="ui-btn p-1 active-green" aria-label="Save label"><Check className="w-3 h-3" /></button>
          <button onClick={() => { setTextDraft(''); p.onSetPendingTreeText(null); }} className="ui-btn p-1" aria-label="Cancel label"><X className="w-3 h-3" /></button>
        </div>
      )}

      {p.hideSpoilers && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/25 backdrop-blur-[2px]">
          <span className="surface-card rounded-full px-4 py-1.5 font-mono-num text-[10.5px] font-bold uppercase tracking-widest" style={{ borderColor: 'var(--compare-b)', color: 'var(--compare-b)' }}>
            {p.maskLabel ?? 'Tree Masked — Make Your Move on the Board'}
          </span>
        </div>
      )}

      {tooltip && !p.hideSpoilers && (
        <div className="pointer-events-none absolute z-20 w-[238px] rounded-xl border px-3 py-2 shadow-xl surface-card" style={{ left: tooltip.left, top: tooltip.top, borderColor: getLaneHex(tooltip.node.lane, p.isDark) }}>
          <div className="flex items-center justify-between mb-1">
            <span className="font-editorial italic text-[16px] font-semibold">{p.useGerman ? tooltip.node.sanDE : tooltip.node.sanEN}{tooltip.node.isOnlyMove ? ' !' : ''}</span>
            <span className="rounded px-1.5 py-0.5 font-mono-num text-[10px] font-bold" style={{ background: 'var(--btn-bg)', color: getLaneHex(tooltip.node.lane, p.isDark) }}>{formatScore(tooltip.node.scoreCP, tooltip.node.matePly, p.useVintageScore)}</span>
          </div>
          {(tooltip.node.sharpness ?? 0) >= 0.3 && <div className="font-mono-num text-[8.5px] font-bold mb-1" style={{ color: getLaneHex(tooltip.node.lane, p.isDark) }}>SHARPNESS {Math.round((tooltip.node.sharpness ?? 0) * 100)}%{tooltip.node.isOnlyMove ? ' • ONLY MOVE' : ''}</div>}
          <div className="font-mono-num text-[9px]" style={{ color: 'var(--ink-soft)' }}>{collectPath(tooltip.node).slice(1).map((n) => (p.useGerman ? n.sanDE : n.sanEN)).join(' → ')}</div>
          {p.transpositionsOn && (() => {
            const partners = transLinks.filter((lk) => lk.a.id === tooltip.node.id || lk.b.id === tooltip.node.id).map((lk) => (lk.a.id === tooltip.node.id ? lk.b : lk.a));
            if (!partners.length) return null;
            return <div className="font-mono-num text-[8.5px] font-bold mt-1" style={{ color: p.isDark ? '#22D3EE' : '#0891B2' }}>⇄ TRANSPOSES: {collectPath(partners[0]).slice(1).map((n) => (p.useGerman ? n.sanDE : n.sanEN)).join(' → ')}</div>;
          })()}
          <div className="font-mono-num text-[8px] mt-1 pt-1 border-t uppercase opacity-70" style={{ borderColor: 'var(--panel-border)' }}>{getLaneTag(tooltip.node.lane)} • Click leap • Dbl/Right-click expand</div>
        </div>
      )}

      <div className="pointer-events-none absolute bottom-3 left-3 right-3 z-10 flex items-center justify-between gap-2">
        <div className="surface-card pointer-events-auto flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-full px-3 py-1 font-mono-num text-[9.5px]">
          <span className="font-semibold">{p.expandingNodeId ? 'EXPANDING…' : wavePct < 100 ? `WAVE ${wavePct}%` : 'LIVE FLOW'}</span>
          <span style={{ color: 'var(--ink-faint)' }}>|</span>
          <span><span style={{ color: 'var(--ink-soft)' }}>NODES </span><strong>{orientedMeta?.nodes.length ?? 0}</strong></span>
          <span><span style={{ color: 'var(--ink-soft)' }}>LEAVES </span><strong>{orientedMeta?.leafCount ?? 0}</strong></span>
          {p.transpositionsOn && transLinks.length > 0 && <span><span style={{ color: 'var(--ink-soft)' }}>⇄ </span><strong style={{ color: p.isDark ? '#22D3EE' : '#0891B2' }}>{transLinks.length}</strong></span>}
        </div>
        <div className="hidden xl:block surface-card whitespace-nowrap rounded-full px-2.5 py-1 font-mono-num text-[9px]" style={{ color: 'var(--ink-soft)' }}>
          Click leap • Dbl/Right-click expand • Q rotate • V transp • Scroll zoom
        </div>
      </div>
    </div>
  );
}
