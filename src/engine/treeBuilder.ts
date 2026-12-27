import { TREE_VERT_X_SCALE, TREE_VERT_Y_SCALE } from '@/config/constants';
import {
  algToRC,
  alphaBeta,
  applyMove,
  cloneState,
  evalPositionCP,
  findKing,
  formatMoveNotation,
  generateLegalMoves,
  isInCheck,
  quickMoveHeuristic,
  seededRand,
  stateToFEN,
  wdlFromCp
} from '@/engine/chessEngine';
import type {
  ChessState,
  Move,
  PersonaBias,
  TranspositionLink,
  TreeDir,
  TreeLane,
  TreeLayoutResult,
  TreeNode,
  Wdl
} from '@/types/chess';

let nextTreeNodeId = 1;

export interface CreateNodeOpts {
  parent?: TreeNode | null;
  depth?: number;
  state: ChessState;
  move?: Move | null;
  sanEN?: string;
  sanDE?: string;
  scoreCP?: number;
  matePly?: number | null;
  engineWdl?: Wdl;
  sharpness?: number;
  isOnlyMove?: boolean;
  isExpanded?: boolean;
  newlyGrafted?: boolean;
  pseudo?: boolean;
  isCheck?: boolean;
  isCapture?: boolean;
  isPV?: boolean;
  lane?: string;
}

export function createNode(opts: CreateNodeOpts): TreeNode {
  const score = opts.scoreCP ?? 0;
  return {
    id: nextTreeNodeId++,
    parent: opts.parent ?? null,
    children: [],
    depth: opts.depth ?? 0,
    state: opts.state,
    move: opts.move ?? null,
    sanEN: opts.sanEN ?? 'ROOT',
    sanDE: opts.sanDE ?? 'ROOT',
    scoreCP: score,
    matePly: opts.matePly ?? null,
    engineWdl: opts.engineWdl ?? wdlFromCp(score),
    sharpness: opts.sharpness ?? 0,
    isOnlyMove: Boolean(opts.isOnlyMove),
    isExpanded: Boolean(opts.isExpanded),
    newlyGrafted: Boolean(opts.newlyGrafted),
    pseudo: Boolean(opts.pseudo),
    isCheck: Boolean(opts.isCheck),
    isCapture: Boolean(opts.isCapture),
    isPV: Boolean(opts.isPV),
    lane: opts.lane ?? 'default',
    leafCount: 1,
    x: 0,
    y: 0,
    targetX: 0,
    targetY: 0,
    animProgress: 0,
    nodePop: 0
  };
}

function cloneTreeSubtree(node: TreeNode, parent: TreeNode | null = null): TreeNode {
  const copy: TreeNode = {
    ...node,
    parent,
    children: [],
    engineWdl: node.engineWdl ? { ...node.engineWdl } : undefined,
    animProgress: 1,
    nodePop: 1,
    newlyGrafted: false
  };
  copy.children = node.children.map((ch) => cloneTreeSubtree(ch, copy));
  return copy;
}

export function applySharpness(root: TreeNode): void {
  const walk = (n: TreeNode) => {
    if (n.children.length >= 2) {
      const sign = n.state.turn === 'w' ? 1 : -1;
      const sorted = [...n.children].sort((a, b) => (b.scoreCP - a.scoreCP) * sign);
      const gap = Math.abs(sorted[0].scoreCP - sorted[1].scoreCP);
      const sh = Math.min(1, gap / 250);
      sorted.forEach((c, i) => {
        c.sharpness = i === 0 ? sh : 0;
        c.isOnlyMove = i === 0 && sh >= 0.85;
      });
    }
    n.children.forEach(walk);
  };
  walk(root);
}

export function markPV(root: TreeNode): void {
  let cur: TreeNode | null = root;
  while (cur) {
    cur.isPV = true;
    if (!cur.children.length) break;
    const maxW = cur.state.turn === 'w';
    let best: TreeNode = cur.children[0];
    for (let i = 1; i < cur.children.length; i++) {
      if (maxW ? cur.children[i].scoreCP > best.scoreCP : cur.children[i].scoreCP < best.scoreCP) {
        best = cur.children[i];
      }
    }
    cur = best;
  }
}

export function buildEngineTree(
  rootState: ChessState,
  maxDepth = 3,
  breadth = 3,
  rootMove: Move | null = null,
  prevState: ChessState | null = null,
  lane = 'default',
  bias: PersonaBias = null,
  treeNoise = 0
): TreeNode {
  nextTreeNodeId = 1;
  const root = createNode({
    depth: 0,
    state: cloneState(rootState),
    move: rootMove,
    lane,
    sanEN: rootMove && prevState ? formatMoveNotation(prevState, rootMove, rootState, false) : 'START',
    sanDE: rootMove && prevState ? formatMoveNotation(prevState, rootMove, rootState, true) : 'START',
    isCheck: isInCheck(rootState.board, rootState.turn),
    isCapture: Boolean(rootMove && (rootMove.capture || rootMove.isEp))
  });
  let count = 1;
  const MAX_NODES = 62;

  const expand = (node: TreeNode) => {
    // Guard kingless pseudo-legal diagram positions cleanly
    if (!findKing(node.state.board, 'w') || !findKing(node.state.board, 'b')) {
      node.scoreCP = evalPositionCP(node.state);
      node.engineWdl = wdlFromCp(node.scoreCP);
      return;
    }
    if (node.depth >= maxDepth || count >= MAX_NODES) {
      node.scoreCP = evalPositionCP(node.state);
      node.engineWdl = wdlFromCp(node.scoreCP);
      return;
    }
    const legal = generateLegalMoves(node.state);
    if (!legal.length) {
      if (isInCheck(node.state.board, node.state.turn)) {
        node.matePly = Math.max(1, node.depth);
        node.scoreCP = node.state.turn === 'w' ? -20000 + node.depth * 100 : 20000 - node.depth * 100;
      } else {
        node.scoreCP = 0;
      }
      node.engineWdl = wdlFromCp(node.scoreCP);
      return;
    }
    const kHere = node.depth === 0 ? breadth : node.depth === 1 ? Math.max(2, breadth - 1) : 2;
    const fenKey = stateToFEN(node.state);
    const ranked = legal.map((mv) => {
      const nxt = applyMove(node.state, mv);
      const rawSC =
        node.depth === 0
          ? alphaBeta(nxt, bias === 'exact' || bias === 'fischer' ? 2 : 1, -Infinity, Infinity, 5)
          : evalPositionCP(nxt);
      const rankSC =
        rawSC +
        (node.state.turn === 'w' ? 1 : -1) * quickMoveHeuristic(node.state, mv, bias) * (node.depth === 0 ? 0.25 : 0.14) +
        (treeNoise > 0 ? (seededRand(`${fenKey}:${mv.fromR}${mv.fromC}${mv.toR}${mv.toC}`) * 2 - 1) * treeNoise : 0);
      return { mv, nxt, rawSC, rankSC };
    });
    ranked.sort((a, b) => (node.state.turn === 'w' ? b.rankSC - a.rankSC : a.rankSC - b.rankSC));
    for (const pick of ranked.slice(0, Math.min(kHere, ranked.length))) {
      if (count >= MAX_NODES) break;
      const ch = createNode({
        parent: node,
        depth: node.depth + 1,
        state: pick.nxt,
        move: pick.mv,
        lane,
        sanEN: formatMoveNotation(node.state, pick.mv, pick.nxt, false, legal),
        sanDE: formatMoveNotation(node.state, pick.mv, pick.nxt, true, legal),
        isCheck: isInCheck(pick.nxt.board, pick.nxt.turn),
        isCapture: Boolean(pick.mv.capture || pick.mv.isEp),
        scoreCP: pick.rawSC,
        engineWdl: wdlFromCp(pick.rawSC)
      });
      node.children.push(ch);
      count++;
    }
    node.children.forEach(expand);
    if (node.children.length) {
      const maxW = node.state.turn === 'w';
      let best = node.children[0].scoreCP;
      let bestM = node.children[0].matePly;
      for (let i = 1; i < node.children.length; i++) {
        if (maxW ? node.children[i].scoreCP > best : node.children[i].scoreCP < best) {
          best = node.children[i].scoreCP;
          bestM = node.children[i].matePly;
        }
      }
      node.scoreCP = best;
      node.matePly = bestM;
      node.engineWdl = wdlFromCp(best);
    }
  };

  expand(root);
  markPV(root);
  applySharpness(root);
  return root;
}

// Fixed: sorts candidates by quickMoveHeuristic BEFORE slicing + sets matePly on checkmate
export function buildForcedChainRoot(
  startState: ChessState,
  forcedMove: Move,
  lane: string,
  maxPlies = 4
): TreeNode {
  const root = createNode({ depth: 0, state: cloneState(startState), lane, sanEN: 'ROOT', sanDE: 'ROOT', isPV: true });
  const legal0 = generateLegalMoves(startState);
  let cur = root;
  let st = cloneState(startState);
  const nxt0 = applyMove(st, forcedMove);
  const legAfter0 = generateLegalMoves(nxt0);
  const isMate0 = legAfter0.length === 0 && isInCheck(nxt0.board, nxt0.turn);
  const sc0 = isMate0 ? (nxt0.turn === 'w' ? -19900 : 19900) : alphaBeta(nxt0, 2, -Infinity, Infinity, 5);
  const c0 = createNode({
    parent: cur,
    depth: 1,
    state: nxt0,
    move: forcedMove,
    lane,
    isPV: true,
    sanEN: formatMoveNotation(st, forcedMove, nxt0, false, legal0),
    sanDE: formatMoveNotation(st, forcedMove, nxt0, true, legal0),
    isCheck: isInCheck(nxt0.board, nxt0.turn),
    isCapture: Boolean(forcedMove.capture || forcedMove.isEp),
    scoreCP: sc0,
    matePly: isMate0 ? 1 : null
  });
  cur.children.push(c0);
  cur = c0;
  st = nxt0;

  if (!isMate0) {
    for (let d = 1; d < maxPlies; d++) {
      const leg = generateLegalMoves(st);
      if (!leg.length) break;
      leg.sort((a, b) => quickMoveHeuristic(st, b) - quickMoveHeuristic(st, a));
      const maxW = st.turn === 'w';
      let best: { m: Move; n2: ChessState; sc: number; matePly: number | null } | null = null;
      let bestSC = maxW ? -Infinity : Infinity;
      for (const m of leg.slice(0, 12)) {
        const n2 = applyMove(st, m);
        const nxtLeg = generateLegalMoves(n2);
        const isMate = nxtLeg.length === 0 && isInCheck(n2.board, n2.turn);
        const sc = isMate ? (n2.turn === 'w' ? -19900 + d * 100 : 19900 - d * 100) : alphaBeta(n2, 1, -Infinity, Infinity, 4);
        if (maxW ? sc > bestSC : sc < bestSC) {
          bestSC = sc;
          best = { m, n2, sc, matePly: isMate ? d + 1 : null };
        }
      }
      if (!best) break;
      const cn = createNode({
        parent: cur,
        depth: d + 1,
        state: best.n2,
        move: best.m,
        lane,
        isPV: true,
        sanEN: formatMoveNotation(st, best.m, best.n2, false, leg),
        sanDE: formatMoveNotation(st, best.m, best.n2, true, leg),
        isCheck: isInCheck(best.n2.board, best.n2.turn),
        isCapture: Boolean(best.m.capture || best.m.isEp),
        scoreCP: best.sc,
        matePly: best.matePly
      });
      cur.children.push(cn);
      cur = cn;
      st = best.n2;
      if (best.matePly !== null) break;
    }
  }
  root.scoreCP = cur.scoreCP;
  root.matePly = cur.matePly;
  root.engineWdl = wdlFromCp(cur.scoreCP);
  return root;
}

export function buildClassicImageTree(baseFenState: ChessState): TreeNode {
  nextTreeNodeId = 1;
  const stepNode = (
    parent: TreeNode,
    fAlg: string,
    tAlg: string,
    labelDE: string,
    labelEN: string,
    opts: { scoreCP?: number; matePly?: number | null; pseudo?: boolean; check?: boolean } = {}
  ): TreeNode | null => {
    const f = algToRC(fAlg);
    const t = algToRC(tAlg);
    const p = parent.state.board[f.r][f.c];
    if (!p) return null;
    const cap = parent.state.board[t.r][t.c];
    const mv: Move = {
      fromR: f.r,
      fromC: f.c,
      toR: t.r,
      toC: t.c,
      piece: p.type,
      color: p.color,
      capture: cap ? cap.type : null
    };
    const nxt = applyMove(parent.state, mv);
    const nd = createNode({
      parent,
      depth: parent.depth + 1,
      state: nxt,
      move: mv,
      sanDE: labelDE,
      sanEN: labelEN,
      scoreCP: opts.scoreCP !== undefined ? opts.scoreCP : evalPositionCP(nxt),
      matePly: opts.matePly ?? null,
      pseudo: Boolean(opts.pseudo),
      isCheck: Boolean(opts.check) || (Boolean(findKing(nxt.board, nxt.turn)) && isInCheck(nxt.board, nxt.turn)),
      isCapture: Boolean(cap),
      lane: 'default'
    });
    parent.children.push(nd);
    return nd;
  };

  const anchor = createNode({ depth: 0, state: cloneState(baseFenState), sanEN: 'START', sanDE: 'START', scoreCP: 19900 });
  const g4 = stepNode(anchor, 'g2', 'g4', 'g4+', 'g4+', { check: true, scoreCP: 19900 })!;
  const b1 = stepNode(g4, 'h5', 'g4', 'kg4:', 'Kxg4', { pseudo: true })!;
  stepNode(b1, 'f3', 'g4', 'fg4:', 'fxg4', { pseudo: true, scoreCP: 19900, matePly: 1 });
  const kh4 = stepNode(g4, 'h5', 'h4', 'kh4', 'Kh4')!;
  const le1 = stepNode(kh4, 'd2', 'e1', 'Le1+', 'Be1+', { check: true })!;
  const se1 = stepNode(le1, 'd3', 'e1', 'Se1:', 'Nxe1')!;
  const df2 = stepNode(se1, 'a2', 'f2', 'Df2+', 'Qf2+', { check: true })!;
  const kh3 = stepNode(df2, 'h4', 'h3', 'kh3', 'Kh3')!;
  const df1 = stepNode(kh3, 'f2', 'f1', 'Df1+', 'Qf1+', { check: true })!;
  const sg2 = stepNode(df1, 'e1', 'g2', 'Sg2', 'Ng2')!;
  const dh1 = stepNode(sg2, 'f1', 'h1', 'Dh1+', 'Qh1+', { check: true })!;
  const kg3e = stepNode(dh1, 'h3', 'g3', 'kg3', 'Kg3', { pseudo: true })!;
  stepNode(kg3e, 'h1', 'e1', 'De1+', 'Qe1+', { check: true, scoreCP: 19500, matePly: 5 });
  const df7 = stepNode(se1, 'a2', 'f7', 'Df7', 'Qf7')!;
  stepNode(df7, 'g7', 'f7', 'Df7:', 'Qxf7', { scoreCP: -1020 });
  const lg5 = stepNode(kh4, 'd2', 'g5', 'Lg5+', 'Bg5+', { check: true })!;
  const kg52 = stepNode(lg5, 'h4', 'g5', 'kg5:', 'Kxg5')!;
  const f4 = stepNode(kg52, 'f3', 'f4', 'f4+', 'f4+', { check: true })!;
  stepNode(f4, 'e5', 'f4', 'ef4:', 'exf4', { scoreCP: -765 });
  const lh6 = stepNode(kh4, 'd2', 'h6', 'Lh6', 'Bh6')!;
  const dh6 = stepNode(lh6, 'g7', 'h6', 'Dh6', 'Qxh6')!;
  const dh2c = stepNode(dh6, 'a2', 'h2', 'Dh2+', 'Qh2+', { check: true })!;
  stepNode(dh2c, 'h4', 'g5', 'kg5', 'Kg5', { scoreCP: 510 });
  const kg5p = stepNode(g4, 'h5', 'g5', 'kg5', 'Kg5', { pseudo: true })!;
  stepNode(kg5p, 'd2', 'g5', 'Lg5:', 'Bxg5', { pseudo: true, scoreCP: 20000, matePly: 1 });
  [anchor, g4, kh4, le1, se1, df2, kh3, df1, sg2, dh1].forEach((n) => {
    n.isPV = true;
  });
  applySharpness(anchor);
  return anchor;
}

export function flattenTree(root: TreeNode): TreeNode[] {
  const out: TreeNode[] = [];
  const walk = (n: TreeNode) => {
    out.push(n);
    n.children.forEach(walk);
  };
  walk(root);
  return out;
}

export function computeTreeLayout(root: TreeNode): TreeLayoutResult {
  let maxDepth = 0;
  let leafCount = 0;
  let yCur = 0;
  const rowGap = 38;
  const colGap = 114;
  const assign = (n: TreeNode) => {
    if (n.depth > maxDepth) maxDepth = n.depth;
    n.targetX = n.depth * colGap;
    if (!n.children.length) {
      n.targetY = yCur;
      yCur += rowGap;
      leafCount++;
    } else {
      n.children.forEach((c, i) => {
        assign(c);
        if (n.depth === 1 && i < n.children.length - 1) yCur += 8;
      });
      n.targetY = (n.children[0].targetY + n.children[n.children.length - 1].targetY) * 0.5;
    }
    n.x = n.targetX;
    n.y = n.targetY;
  };
  assign(root);
  const midY = Math.max(0, yCur - rowGap) * 0.5;
  const nodes = flattenTree(root);
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  nodes.forEach((n) => {
    n.y -= midY;
    n.targetY -= midY;
    minX = Math.min(minX, n.x);
    maxX = Math.max(maxX, n.x);
    minY = Math.min(minY, n.y);
    maxY = Math.max(maxY, n.y);
  });
  return {
    isDual: false,
    root,
    nodes,
    maxDepth,
    leafCount,
    bounds: { minX: minX - 48, maxX: maxX + 106, minY: minY - 40, maxY: maxY + 40 }
  };
}

export function computeMultiLaneLayout(
  laneConfigs: Array<{ root: TreeNode; label: string; lane: string }>
): TreeLayoutResult {
  let seq = 1;
  const reindex = (n: TreeNode) => {
    n.id = seq++;
    n.children.forEach(reindex);
  };
  const built = laneConfigs.map((cfg) => {
    reindex(cfg.root);
    return { ...cfg, lay: computeTreeLayout(cfg.root) };
  });
  const gap = 64;
  const heights = built.map((b) => b.lay.bounds.maxY - b.lay.bounds.minY);
  const totalH = heights.reduce((a, b) => a + b, 0) + gap * Math.max(0, built.length - 1);
  let yCursor = -totalH * 0.5;
  const allNodes: TreeNode[] = [];
  const dividers: number[] = [];
  const lanes: TreeLane[] = [];
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  built.forEach((b, idx) => {
    const h = heights[idx];
    const shift = yCursor - b.lay.bounds.minY;
    b.lay.nodes.forEach((n) => {
      n.y += shift;
      n.targetY += shift;
      allNodes.push(n);
    });
    lanes.push({ root: b.root, label: b.label, lane: b.lane, labelY: yCursor + 12 });
    minX = Math.min(minX, b.lay.bounds.minX);
    maxX = Math.max(maxX, b.lay.bounds.maxX);
    minY = Math.min(minY, b.lay.bounds.minY + shift);
    maxY = Math.max(maxY, b.lay.bounds.maxY + shift);
    yCursor += h;
    if (idx < built.length - 1) {
      dividers.push(yCursor + gap * 0.5);
      yCursor += gap;
    }
  });

  return {
    isDual: built.length >= 2,
    isMultiLane: true,
    root: built[0].root,
    secondaryRoot: built[1]?.root,
    tertiaryRoot: built[2]?.root,
    lanes,
    dividers,
    dividerY: dividers[0],
    divider2Y: dividers[1],
    primaryLabel: built[0]?.label,
    secondaryLabel: built[1]?.label,
    tertiaryLabel: built[2]?.label,
    primaryLane: built[0]?.lane,
    secondaryLane: built[1]?.lane,
    tertiaryLane: built[2]?.lane,
    nodes: allNodes,
    maxDepth: Math.max(...built.map((b) => b.lay.maxDepth)),
    leafCount: built.reduce((s, b) => s + b.lay.leafCount, 0),
    bounds: { minX: minX - 24, maxX: maxX + 24, minY: minY - 34, maxY: maxY + 30 }
  };
}

// Fixed: deep-clones layout before grafting & recurses into existing children
export function spliceExpandedIntoLayout(
  layout: TreeLayoutResult,
  targetNodeId: number,
  depth = 2,
  breadth = 3
): TreeLayoutResult | null {
  const clonedLanes = layout.isMultiLane && layout.lanes?.length
    ? layout.lanes.map((l) => ({ root: cloneTreeSubtree(l.root), label: l.label, lane: l.lane }))
    : null;
  const clonedRoot = clonedLanes ? clonedLanes[0].root : cloneTreeSubtree(layout.root);
  const allClonedNodes = clonedLanes
    ? clonedLanes.flatMap((l) => flattenTree(l.root))
    : flattenTree(clonedRoot);

  const target = allClonedNodes.find((n) => n.id === targetNodeId);
  if (!target || !findKing(target.state.board, 'w') || !findKing(target.state.board, 'b')) return null;

  let maxId = 0;
  allClonedNodes.forEach((n) => { if (n.id > maxId) maxId = n.id; });

  const sub = buildEngineTree(target.state, depth, breadth, target.move, target.parent?.state ?? null, target.lane);
  const attach = (src: TreeNode, dst: TreeNode) => {
    src.children.forEach((ch) => {
      const existing = dst.children.find((x) => x.sanEN === ch.sanEN);
      if (existing) {
        attach(ch, existing);
        return;
      }
      const cloned = createNode({
        parent: dst,
        depth: dst.depth + 1,
        state: ch.state,
        move: ch.move,
        sanEN: ch.sanEN,
        sanDE: ch.sanDE,
        scoreCP: ch.scoreCP,
        matePly: ch.matePly,
        engineWdl: ch.engineWdl,
        sharpness: ch.sharpness,
        isOnlyMove: ch.isOnlyMove,
        isCheck: ch.isCheck,
        isCapture: ch.isCapture,
        isPV: ch.isPV,
        lane: target.lane,
        newlyGrafted: true
      });
      cloned.id = ++maxId;
      cloned.x = dst.x;
      cloned.y = dst.y;
      dst.children.push(cloned);
      attach(ch, cloned);
    });
  };

  target.isExpanded = true;
  attach(sub, target);
  applySharpness(target);

  if (clonedLanes) return computeMultiLaneLayout(clonedLanes);
  return computeTreeLayout(clonedRoot);
}

export function getEdgePts(
  parent: TreeNode,
  child: TreeNode,
  sharpness = 0,
  dir: TreeDir = 'right'
): { p0: { x: number; y: number }; p1: { x: number; y: number }; p2: { x: number; y: number }; p3: { x: number; y: number } } {
  const dx = child.x - parent.x;
  const dy = child.y - parent.y;
  const clamped = Math.max(0, Math.min(1, sharpness));
  const lead = 0.36 + 0.08 * clamped;
  if (dir === 'down' || dir === 'up') {
    const sway = Math.abs(dx) > 12 ? dx * (0.14 * (1 - 0.55 * clamped)) : 0;
    return {
      p0: { x: parent.x, y: parent.y },
      p1: { x: parent.x + sway, y: parent.y + dy * lead },
      p2: { x: child.x - dx * (0.08 * (1 - 0.45 * clamped)), y: parent.y + dy * (0.48 + 0.06 * clamped) },
      p3: { x: child.x, y: child.y }
    };
  }
  const sway = Math.abs(dy) > 12 ? dy * (0.14 * (1 - 0.55 * clamped)) : 0;
  return {
    p0: { x: parent.x, y: parent.y },
    p1: { x: parent.x + dx * lead, y: parent.y + sway },
    p2: { x: parent.x + dx * (0.48 + 0.06 * clamped), y: child.y - dy * (0.08 * (1 - 0.45 * clamped)) },
    p3: { x: child.x, y: child.y }
  };
}

export const evalCubic = (
  pts: { p0: { x: number; y: number }; p1: { x: number; y: number }; p2: { x: number; y: number }; p3: { x: number; y: number } },
  t: number
): { x: number; y: number } => {
  const u = 1 - t;
  const u2 = u * u;
  const t2 = t * t;
  return {
    x: u2 * u * pts.p0.x + 3 * u2 * t * pts.p1.x + 3 * u * t2 * pts.p2.x + t2 * t * pts.p3.x,
    y: u2 * u * pts.p0.y + 3 * u2 * t * pts.p1.y + 3 * u * t2 * pts.p2.y + t2 * t * pts.p3.y
  };
};

export const evalTan = (
  pts: { p0: { x: number; y: number }; p1: { x: number; y: number }; p2: { x: number; y: number }; p3: { x: number; y: number } },
  t: number
): number => {
  const u = 1 - t;
  return Math.atan2(
    3 * u * u * (pts.p1.y - pts.p0.y) + 6 * u * t * (pts.p2.y - pts.p1.y) + 3 * t * t * (pts.p3.y - pts.p2.y),
    3 * u * u * (pts.p1.x - pts.p0.x) + 6 * u * t * (pts.p2.x - pts.p1.x) + 3 * t * t * (pts.p3.x - pts.p2.x)
  );
};

export const getBranchStrokeWidth = (n: TreeNode, isFocus: boolean, hide: boolean): number => {
  if (hide) return isFocus ? 2.4 : 1.25;
  const sh = Math.max(0, Math.min(1, n.sharpness ?? 0));
  const base = n.isPV ? 1.85 + sh * 1.95 : n.isCheck ? 1.45 : 1.2;
  return isFocus ? Math.max(2.6, base + 0.65) : base;
};

export const collectPath = (node: TreeNode): TreeNode[] => {
  const out: TreeNode[] = [];
  let c: TreeNode | null = node;
  while (c) {
    out.unshift(c);
    c = c.parent;
  }
  return out;
};

export function orientPoint(x: number, y: number, dir: TreeDir = 'right'): { x: number; y: number } {
  if (dir === 'left') return { x: -x, y };
  if (dir === 'down') return { x: y * TREE_VERT_X_SCALE, y: x * TREE_VERT_Y_SCALE };
  if (dir === 'up') return { x: y * TREE_VERT_X_SCALE, y: -x * TREE_VERT_Y_SCALE };
  return { x, y };
}

export function inverseOrientPoint(wx: number, wy: number, dir: TreeDir = 'right'): { x: number; y: number } {
  if (dir === 'left') return { x: -wx, y: wy };
  if (dir === 'down') return { x: wy / TREE_VERT_Y_SCALE, y: wx / TREE_VERT_X_SCALE };
  if (dir === 'up') return { x: -wy / TREE_VERT_Y_SCALE, y: wx / TREE_VERT_X_SCALE };
  return { x: wx, y: wy };
}

// Fixed O(N) orientation mapper using origMap
export function orientTreeLayout(layout: TreeLayoutResult | null, dir: TreeDir = 'right'): TreeLayoutResult | null {
  if (!layout) return null;
  const isVert = dir === 'down' || dir === 'up';
  const origMap = new Map<number, TreeNode>();
  const map = new Map<number, TreeNode>();

  layout.nodes.forEach((n) => origMap.set(n.id, n));
  const nodes = layout.nodes.map((n) => {
    const pt = orientPoint(n.x, n.y, dir);
    const cl: TreeNode = { ...n, parent: null, children: [], x: pt.x, y: pt.y, targetX: pt.x, targetY: pt.y };
    map.set(cl.id, cl);
    return cl;
  });
  nodes.forEach((cl) => {
    const orig = origMap.get(cl.id);
    if (orig?.parent) cl.parent = map.get(orig.parent.id) ?? null;
    if (orig?.children?.length) {
      cl.children = orig.children.map((ch) => map.get(ch.id)).filter((x): x is TreeNode => Boolean(x));
    }
  });

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  nodes.forEach((n) => {
    minX = Math.min(minX, n.x);
    maxX = Math.max(maxX, n.x);
    minY = Math.min(minY, n.y);
    maxY = Math.max(maxY, n.y);
  });

  const padL = dir === 'left' ? 112 : isVert ? 74 : 52;
  const padR = dir === 'right' ? 112 : isVert ? 74 : 52;
  const padT = dir === 'up' ? 92 : layout.isDual ? 58 : 48;
  const padB = dir === 'down' ? 92 : 48;
  const scaleDiv = (d: number) => (isVert ? d * TREE_VERT_X_SCALE : d);
  const dividers = (layout.dividers ?? []).map(scaleDiv);
  const lanes = (layout.lanes ?? []).map((l) => ({
    ...l,
    root: map.get(l.root.id) ?? l.root,
    labelCoord: scaleDiv(l.labelY)
  }));

  return {
    ...layout,
    dir,
    isVertical: isVert,
    root: map.get(layout.root.id) ?? nodes[0],
    secondaryRoot: layout.secondaryRoot ? map.get(layout.secondaryRoot.id) : undefined,
    tertiaryRoot: layout.tertiaryRoot ? map.get(layout.tertiaryRoot.id) : undefined,
    lanes,
    dividers,
    dividerCoord: dividers[0] ?? (layout.dividerY !== undefined ? scaleDiv(layout.dividerY) : undefined),
    divider2Coord: dividers[1] ?? (layout.divider2Y !== undefined ? scaleDiv(layout.divider2Y) : undefined),
    nodes,
    bounds: { minX: minX - padL, maxX: maxX + padR, minY: minY - padT, maxY: maxY + padB }
  };
}

export const transpositionKey = (st: ChessState): string => stateToFEN(st).split(' ').slice(0, 4).join(' ');

export function buildTranspositionLinks(layout: TreeLayoutResult | null): TranspositionLink[] {
  if (!layout?.nodes?.length) return [];
  const groups = new Map<string, TreeNode[]>();
  for (const n of layout.nodes) {
    if (n.depth === 0) continue;
    const k = `${n.lane || 'default'}::${transpositionKey(n.state)}`;
    const bucket = groups.get(k);
    if (bucket) bucket.push(n);
    else groups.set(k, [n]);
  }
  const links: TranspositionLink[] = [];
  let idx = 0;
  groups.forEach((arr, key) => {
    if (arr.length < 2) return;
    const sorted = [...arr].sort((a, b) => a.depth - b.depth || a.id - b.id);
    const anchor = sorted[0];
    for (let i = 1; i < sorted.length; i++) {
      const target = sorted[i];
      if (anchor.id === target.id) continue;
      links.push({ id: `xp_${idx++}`, key, a: anchor, b: target, lane: anchor.lane || 'default', count: sorted.length });
    }
  });
  return links;
}

export function getTranspositionArcPts(
  a: TreeNode,
  b: TreeNode,
  idx = 0
): { x1: number; y1: number; cx: number; cy: number; x2: number; y2: number } {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.max(1, Math.hypot(dx, dy));
  const nx = -dy / dist;
  const ny = dx / dist;
  const bend = Math.min(72, Math.max(24, dist * 0.28)) * (idx % 2 === 0 ? 1 : -1);
  return {
    x1: a.x,
    y1: a.y,
    cx: (a.x + b.x) * 0.5 + nx * bend,
    cy: (a.y + b.y) * 0.5 + ny * bend,
    x2: b.x,
    y2: b.y
  };
}
