import { FILES, PIECE_VAL, RANKS, STANDARD_FEN } from '@/config/constants';
import type {
  BoardMatrix,
  BotProfile,
  ChessState,
  Color,
  Move,
  MoveGrade,
  PersonaBias,
  PieceType,
  SquareCoord,
  Wdl
} from '@/types/chess';

export const inBounds = (r: number, c: number): boolean => r >= 0 && r < 8 && c >= 0 && c < 8;
export const sqAlg = (r: number, c: number): string => `${FILES[c]}${8 - r}`;
export const algToRC = (sq: string): SquareCoord => ({
  r: 8 - Number(sq[1]),
  c: FILES.indexOf(sq[0])
});

export function pstBonus(type: PieceType, r: number, c: number, color: Color): number {
  const rr = color === 'w' ? r : 7 - r;
  const dist = Math.abs(3.5 - rr) + Math.abs(3.5 - c);
  if (type === 'p') return (6 - rr) * 14 - Math.abs(3.5 - c) * 4;
  if (type === 'n') return Math.round((5 - dist) * 14);
  if (type === 'b') return Math.round((5 - dist) * 8);
  if (type === 'q') return Math.round((5 - dist) * 4);
  if (type === 'r') return (rr === 1 ? 22 : 0) + (3.5 - Math.abs(3.5 - c)) * 3;
  if (type === 'k') return Math.round(dist * 4);
  return 0;
}

export function parseFEN(fen: string): ChessState {
  const parts = String(fen || STANDARD_FEN).trim().split(/\s+/);
  const rows = (parts[0] ?? '').split('/');
  if (rows.length !== 8) throw new Error('FEN must have 8 ranks');
  const board: BoardMatrix = Array.from({ length: 8 }, () => Array(8).fill(null));
  for (let r = 0; r < 8; r++) {
    let c = 0;
    for (const ch of rows[r]) {
      if (ch >= '1' && ch <= '8') c += Number(ch);
      else if ('pnbrqkPNBRQK'.includes(ch) && c < 8) {
        board[r][c] = {
          color: ch === ch.toUpperCase() ? 'w' : 'b',
          type: ch.toLowerCase() as PieceType
        };
        c += 1;
      } else {
        throw new Error(`Invalid FEN character "${ch}"`);
      }
    }
    if (c !== 8) throw new Error(`Rank ${8 - r} does not sum to 8 squares`);
  }
  const cs = parts[2] ?? '-';
  const epStr = parts[3] ?? '-';
  const ep = epStr === '-' ? null : algToRC(epStr);
  return {
    board,
    turn: parts[1] === 'b' ? 'b' : 'w',
    castling: {
      wk: cs.includes('K'),
      wq: cs.includes('Q'),
      bk: cs.includes('k'),
      bq: cs.includes('q')
    },
    ep: ep && inBounds(ep.r, ep.c) ? ep : null,
    halfMove: parseInt(parts[4] ?? '0', 10) || 0,
    fullMove: parseInt(parts[5] ?? '1', 10) || 1
  };
}

export function stateToFEN(st: ChessState): string {
  const rows: string[] = [];
  for (let r = 0; r < 8; r++) {
    let s = '';
    let empty = 0;
    for (let c = 0; c < 8; c++) {
      const p = st.board[r][c];
      if (!p) empty++;
      else {
        if (empty) {
          s += empty;
          empty = 0;
        }
        s += p.color === 'w' ? p.type.toUpperCase() : p.type;
      }
    }
    if (empty) s += empty;
    rows.push(s);
  }
  const cs =
    `${st.castling.wk ? 'K' : ''}${st.castling.wq ? 'Q' : ''}${st.castling.bk ? 'k' : ''}${st.castling.bq ? 'q' : ''}` ||
    '-';
  const ep = st.ep ? sqAlg(st.ep.r, st.ep.c) : '-';
  return `${rows.join('/')} ${st.turn} ${cs} ${ep} ${st.halfMove || 0} ${st.fullMove || 1}`;
}

export function cloneState(st: ChessState): ChessState {
  return {
    board: st.board.map((row) => row.map((p) => (p ? { color: p.color, type: p.type } : null))),
    turn: st.turn,
    castling: { ...st.castling },
    ep: st.ep ? { ...st.ep } : null,
    halfMove: st.halfMove || 0,
    fullMove: st.fullMove || 1
  };
}

export function findKing(board: BoardMatrix, color: Color): SquareCoord | null {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.color === color && p.type === 'k') return { r, c };
    }
  }
  return null;
}

export function isSquareAttacked(board: BoardMatrix, tr: number, tc: number, byColor: Color): boolean {
  const pDir = byColor === 'w' ? 1 : -1;
  for (const dc of [-1, 1]) {
    const r = tr + pDir;
    const c = tc + dc;
    if (inBounds(r, c) && board[r][c]?.color === byColor && board[r][c]?.type === 'p') return true;
  }
  const kOffsets: Array<[number, number]> = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
  for (const [dr, dc] of kOffsets) {
    const r = tr + dr;
    const c = tc + dc;
    if (inBounds(r, c) && board[r][c]?.color === byColor && board[r][c]?.type === 'n') return true;
  }
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const r = tr + dr;
      const c = tc + dc;
      if (inBounds(r, c) && board[r][c]?.color === byColor && board[r][c]?.type === 'k') return true;
    }
  }
  const dDirs: Array<[number, number]> = [[-1,-1],[-1,1],[1,-1],[1,1]];
  for (const [dr, dc] of dDirs) {
    let r = tr + dr;
    let c = tc + dc;
    while (inBounds(r, c)) {
      const p = board[r][c];
      if (p) {
        if (p.color === byColor && (p.type === 'b' || p.type === 'q')) return true;
        break;
      }
      r += dr;
      c += dc;
    }
  }
  const oDirs: Array<[number, number]> = [[-1,0],[1,0],[0,-1],[0,1]];
  for (const [dr, dc] of oDirs) {
    let r = tr + dr;
    let c = tc + dc;
    while (inBounds(r, c)) {
      const p = board[r][c];
      if (p) {
        if (p.color === byColor && (p.type === 'r' || p.type === 'q')) return true;
        break;
      }
      r += dr;
      c += dc;
    }
  }
  return false;
}

export function isInCheck(board: BoardMatrix, color: Color): boolean {
  const kp = findKing(board, color);
  return kp ? isSquareAttacked(board, kp.r, kp.c, color === 'w' ? 'b' : 'w') : false;
}

export function applyMove(st: ChessState, mv: Move): ChessState {
  const next = cloneState(st);
  const piece = next.board[mv.fromR][mv.fromC];
  if (!piece) return next;
  const captured = next.board[mv.toR][mv.toC];
  next.board[mv.fromR][mv.fromC] = null;
  if (mv.isEp) next.board[mv.fromR][mv.toC] = null;
  next.board[mv.toR][mv.toC] = { color: piece.color, type: mv.promo ?? piece.type };
  if (mv.castle === 'K') {
    const rr = piece.color === 'w' ? 7 : 0;
    next.board[rr][5] = next.board[rr][7];
    next.board[rr][7] = null;
  } else if (mv.castle === 'Q') {
    const rr = piece.color === 'w' ? 7 : 0;
    next.board[rr][3] = next.board[rr][0];
    next.board[rr][0] = null;
  }
  if (piece.type === 'k') {
    if (piece.color === 'w') { next.castling.wk = false; next.castling.wq = false; }
    else { next.castling.bk = false; next.castling.bq = false; }
  }
  if (piece.type === 'r') {
    if (mv.fromR === 7 && mv.fromC === 7) next.castling.wk = false;
    if (mv.fromR === 7 && mv.fromC === 0) next.castling.wq = false;
    if (mv.fromR === 0 && mv.fromC === 7) next.castling.bk = false;
    if (mv.fromR === 0 && mv.fromC === 0) next.castling.bq = false;
  }
  if (captured?.type === 'r') {
    if (mv.toR === 7 && mv.toC === 7) next.castling.wk = false;
    if (mv.toR === 7 && mv.toC === 0) next.castling.wq = false;
    if (mv.toR === 0 && mv.toC === 7) next.castling.bk = false;
    if (mv.toR === 0 && mv.toC === 0) next.castling.bq = false;
  }
  next.ep =
    piece.type === 'p' && Math.abs(mv.toR - mv.fromR) === 2
      ? { r: (mv.fromR + mv.toR) >> 1, c: mv.fromC }
      : null;
  next.halfMove = piece.type === 'p' || captured || mv.isEp ? 0 : (next.halfMove || 0) + 1;
  if (st.turn === 'b') next.fullMove = (next.fullMove || 1) + 1;
  next.turn = st.turn === 'w' ? 'b' : 'w';
  return next;
}

export function generatePseudoMoves(st: ChessState): Move[] {
  const { board, turn, castling, ep } = st;
  const enemy: Color = turn === 'w' ? 'b' : 'w';
  const moves: Move[] = [];
  const promos: PieceType[] = ['q', 'r', 'b', 'n'];

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p || p.color !== turn) continue;
      if (p.type === 'p') {
        const dir = turn === 'w' ? -1 : 1;
        const startR = turn === 'w' ? 6 : 1;
        const promoR = turn === 'w' ? 0 : 7;
        const r1 = r + dir;
        if (inBounds(r1, c) && !board[r1][c]) {
          if (r1 === promoR) {
            promos.forEach((pr) => moves.push({ fromR: r, fromC: c, toR: r1, toC: c, piece: 'p', color: turn, promo: pr }));
          } else {
            moves.push({ fromR: r, fromC: c, toR: r1, toC: c, piece: 'p', color: turn });
            const r2 = r + dir * 2;
            if (r === startR && !board[r2][c]) {
              moves.push({ fromR: r, fromC: c, toR: r2, toC: c, piece: 'p', color: turn });
            }
          }
        }
        for (const dc of [-1, 1]) {
          const nc = c + dc;
          if (!inBounds(r1, nc)) continue;
          const tgt = board[r1][nc];
          if (tgt && tgt.color === enemy) {
            if (r1 === promoR) {
              promos.forEach((pr) => moves.push({ fromR: r, fromC: c, toR: r1, toC: nc, piece: 'p', color: turn, capture: tgt.type, promo: pr }));
            } else {
              moves.push({ fromR: r, fromC: c, toR: r1, toC: nc, piece: 'p', color: turn, capture: tgt.type });
            }
          } else if (ep && ep.r === r1 && ep.c === nc) {
            moves.push({ fromR: r, fromC: c, toR: r1, toC: nc, piece: 'p', color: turn, capture: 'p', isEp: true });
          }
        }
      } else if (p.type === 'n') {
        const jumps: Array<[number, number]> = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
        for (const [dr, dc] of jumps) {
          const nr = r + dr;
          const nc = c + dc;
          if (!inBounds(nr, nc)) continue;
          const tgt = board[nr][nc];
          if (!tgt || tgt.color === enemy) {
            moves.push({ fromR: r, fromC: c, toR: nr, toC: nc, piece: 'n', color: turn, capture: tgt ? tgt.type : null });
          }
        }
      } else if (p.type === 'k') {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (!dr && !dc) continue;
            const nr = r + dr;
            const nc = c + dc;
            if (!inBounds(nr, nc)) continue;
            const tgt = board[nr][nc];
            if (!tgt || tgt.color === enemy) {
              moves.push({ fromR: r, fromC: c, toR: nr, toC: nc, piece: 'k', color: turn, capture: tgt ? tgt.type : null });
            }
          }
        }
        const homeR = turn === 'w' ? 7 : 0;
        if (r === homeR && c === 4 && !isSquareAttacked(board, homeR, 4, enemy)) {
          const canK = turn === 'w' ? castling.wk : castling.bk;
          const canQ = turn === 'w' ? castling.wq : castling.bq;
          if (canK && !board[homeR][5] && !board[homeR][6] && !isSquareAttacked(board, homeR, 5, enemy) && !isSquareAttacked(board, homeR, 6, enemy)) {
            moves.push({ fromR: homeR, fromC: 4, toR: homeR, toC: 6, piece: 'k', color: turn, castle: 'K' });
          }
          if (canQ && !board[homeR][3] && !board[homeR][2] && !board[homeR][1] && !isSquareAttacked(board, homeR, 3, enemy) && !isSquareAttacked(board, homeR, 2, enemy)) {
            moves.push({ fromR: homeR, fromC: 4, toR: homeR, toC: 2, piece: 'k', color: turn, castle: 'Q' });
          }
        }
      } else {
        const dirs: Array<[number, number]> = [];
        if (p.type === 'b' || p.type === 'q') dirs.push([-1,-1],[-1,1],[1,-1],[1,1]);
        if (p.type === 'r' || p.type === 'q') dirs.push([-1,0],[1,0],[0,-1],[0,1]);
        for (const [dr, dc] of dirs) {
          let nr = r + dr;
          let nc = c + dc;
          while (inBounds(nr, nc)) {
            const tgt = board[nr][nc];
            if (!tgt) moves.push({ fromR: r, fromC: c, toR: nr, toC: nc, piece: p.type, color: turn });
            else {
              if (tgt.color === enemy) {
                moves.push({ fromR: r, fromC: c, toR: nr, toC: nc, piece: p.type, color: turn, capture: tgt.type });
              }
              break;
            }
            nr += dr;
            nc += dc;
          }
        }
      }
    }
  }
  return moves;
}

export function generateLegalMoves(st: ChessState): Move[] {
  return generatePseudoMoves(st).filter((mv) => !isInCheck(applyMove(st, mv).board, st.turn));
}

export function formatMoveNotation(
  st: ChessState,
  mv: Move,
  nextSt: ChessState,
  isGerman = false,
  legalCache: Move[] | null = null
): string {
  if (mv.castle === 'K') return 'O-O';
  if (mv.castle === 'Q') return 'O-O-O';
  const isCap = Boolean(mv.capture || mv.isEp);
  const dest = sqAlg(mv.toR, mv.toC);
  const mapEN: Record<PieceType, string> = { k: 'K', q: 'Q', r: 'R', b: 'B', n: 'N', p: '' };
  const mapDE: Record<PieceType, string> = { k: 'k', q: 'D', r: 'T', b: 'L', n: 'S', p: '' };
  const letter = isGerman ? mapDE[mv.piece] : mapEN[mv.piece];
  const capSym = isGerman ? ':' : 'x';
  let body = '';
  if (mv.piece === 'p') {
    body = isCap ? `${FILES[mv.fromC]}${isGerman ? `${dest}:` : `${capSym}${dest}`}` : dest;
  } else {
    let dis = '';
    if (legalCache) {
      const clash = legalCache.filter(
        (m) => m.piece === mv.piece && m.toR === mv.toR && m.toC === mv.toC && (m.fromR !== mv.fromR || m.fromC !== mv.fromC)
      );
      if (clash.length > 0) {
        const sameF = clash.some((m) => m.fromC === mv.fromC);
        const sameR = clash.some((m) => m.fromR === mv.fromR);
        dis = !sameF ? FILES[mv.fromC] : !sameR ? RANKS[mv.fromR] : sqAlg(mv.fromR, mv.fromC);
      }
    }
    body = `${letter}${dis}${isGerman ? `${dest}${isCap ? ':' : ''}` : `${isCap ? capSym : ''}${dest}`}`;
  }
  if (mv.promo) body += `=${isGerman ? mapDE[mv.promo] : mapEN[mv.promo]}`;
  if (findKing(nextSt.board, nextSt.turn) && isInCheck(nextSt.board, nextSt.turn)) {
    body += generateLegalMoves(nextSt).length === 0 ? '#' : '+';
  }
  return body;
}

export function parseSANMove(st: ChessState, sanToken: string): Move | null {
  const clean = sanToken.replace(/[+#?!]+$/g, '').trim();
  if (!clean) return null;
  const legal = generateLegalMoves(st);
  if (clean === 'O-O' || clean === '0-0') return legal.find((m) => m.castle === 'K') ?? null;
  if (clean === 'O-O-O' || clean === '0-0-0') return legal.find((m) => m.castle === 'Q') ?? null;
  for (const mv of legal) {
    const en = formatMoveNotation(st, mv, applyMove(st, mv), false, legal).replace(/[+#?!]+$/g, '');
    if (en === clean) return mv;
  }
  return null;
}

export function parsePGNSequence(
  pgnText: string,
  startFenOverride: string | null = null
): {
  startFen: string;
  moves: Array<{ mv: Move; sanEN: string; sanDE: string; prevState: ChessState; state: ChessState }>;
} {
  const fenM = pgnText.match(/^\[FEN\s+"([^"]+)"\]/m);
  const startFen = startFenOverride ?? (fenM ? fenM[1] : STANDARD_FEN);
  const body = pgnText
    .replace(/^\[[^\]]*\]\s*$/gm, ' ')
    .replace(/\{[^}]*\}/g, ' ')
    .replace(/;[^\n]*/g, ' ')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\$\d+/g, ' ');
  const tokens = body
    .split(/\s+/)
    .filter((t) => t && !/^\d+\.+$/.test(t) && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(t));
  let cur = parseFEN(startFen);
  const moves: Array<{ mv: Move; sanEN: string; sanDE: string; prevState: ChessState; state: ChessState }> = [];
  for (const tok of tokens) {
    const stripped = tok.replace(/^\d+\.+/, '');
    if (!stripped) continue;
    const mv = parseSANMove(cur, stripped);
    if (!mv) break;
    const next = applyMove(cur, mv);
    const legal = generateLegalMoves(cur);
    moves.push({
      mv,
      sanEN: formatMoveNotation(cur, mv, next, false, legal),
      sanDE: formatMoveNotation(cur, mv, next, true, legal),
      prevState: cloneState(cur),
      state: next
    });
    cur = next;
  }
  return { startFen, moves };
}

export function evalPositionCP(st: ChessState): number {
  if (!findKing(st.board, 'b')) return 20000;
  if (!findKing(st.board, 'w')) return -20000;
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = st.board[r][c];
      if (!p) continue;
      const v = PIECE_VAL[p.type] + pstBonus(p.type, r, c, p.color);
      score += p.color === 'w' ? v : -v;
    }
  }
  return score;
}

export const expectedPointsFromCp = (cp: number): number =>
  1 / (1 + Math.exp(-0.00368208 * Math.max(-2000, Math.min(2000, cp))));

function roundToSum(values: readonly [number, number, number], target: number): [number, number, number] {
  const safe: [number, number, number] = [
    Number.isFinite(values[0]) && values[0] > 0 ? values[0] : 0,
    Number.isFinite(values[1]) && values[1] > 0 ? values[1] : 0,
    Number.isFinite(values[2]) && values[2] > 0 ? values[2] : 0
  ];
  const total = safe[0] + safe[1] + safe[2];
  if (total <= 0) return [0, target, 0];
  const scaled: [number, number, number] = [
    (safe[0] / total) * target,
    (safe[1] / total) * target,
    (safe[2] / total) * target
  ];
  const floored: [number, number, number] = [Math.floor(scaled[0]), Math.floor(scaled[1]), Math.floor(scaled[2])];
  const rem = target - (floored[0] + floored[1] + floored[2]);
  const order = [0, 1, 2].sort((a, b) => (scaled[b] - floored[b]) - (scaled[a] - floored[a]) || a - b);
  for (let i = 0; i < rem; i++) {
    floored[order[i % 3]] += 1;
  }
  return floored;
}

export function wdlFromCp(cp: number): Wdl {
  const ep = expectedPointsFromCp(cp);
  const sharpness = Math.abs(cp) > 550 ? 0.14 : 0.36;
  const maxDraw = 2 * Math.min(ep, 1 - ep);
  const drawF = Math.min(maxDraw, Math.max(0.04, Math.min(0.45, (1 - Math.abs(ep - 0.5) * 1.9) * sharpness)));
  const winF = Math.max(0, Math.min(1, ep - drawF * 0.5));
  const lossF = Math.max(0, 1 - winF - drawF);
  const [win, draw, loss] = roundToSum([winF, drawF, lossF], 1000);
  return { win, draw, loss };
}

export function wdlToPercents(wdl: Wdl): Wdl {
  const [win, draw, loss] = roundToSum([wdl.win, wdl.draw, wdl.loss], 100);
  return { win, draw, loss };
}

// Fixed precedence: parenthesize (cp >= 0 ? 1 : -1) so White mates display 199, not 1
export function formatScore(cp: number, matePly: number | null = null, useVintage = false): string {
  if (matePly !== null) {
    if (useVintage) return `${(cp >= 0 ? 1 : -1) * (200 - Math.min(9, Math.abs(matePly)))}`;
    return `${cp >= 0 ? '+' : '-'}M${Math.max(1, Math.abs(matePly))}`;
  }
  if (cp >= 18000) return useVintage ? '200' : '+M1';
  if (cp <= -18000) return useVintage ? '-200' : '-M1';
  if (useVintage) return `${Math.round(cp / 85)}`;
  const p = cp / 100;
  return p === 0 ? '0.0' : p > 0 ? `+${p.toFixed(1)}` : p.toFixed(1);
}

export function gradeMove(bestCP: number, playedCP: number, color: Color, isTop = false): MoveGrade {
  const sign = color === 'w' ? 1 : -1;
  const cpLoss = Math.max(0, Math.round((bestCP - playedCP) * sign));
  const eB = expectedPointsFromCp(bestCP);
  const eP = expectedPointsFromCp(playedCP);
  const epLoss = Math.max(0, color === 'w' ? eB - eP : eP - eB);
  if (isTop && epLoss <= 0.015) return { badge: '!!', label: 'Top Choice', color: '#10B981', cpLoss, epLoss, isGood: true };
  if (epLoss <= 0.025) return { badge: '!', label: 'Strong', color: '#22C55E', cpLoss, epLoss, isGood: true };
  if (epLoss <= 0.06) return { badge: '✓', label: 'Solid', color: '#38BDF8', cpLoss, epLoss, isGood: true };
  if (epLoss <= 0.11) return { badge: '?!', label: 'Inaccuracy', color: '#F59E0B', cpLoss, epLoss, isGood: false };
  if (epLoss <= 0.2) return { badge: '?', label: 'Mistake', color: '#F97316', cpLoss, epLoss, isGood: false };
  return { badge: '??', label: 'Blunder', color: '#EF4444', cpLoss, epLoss, isGood: false };
}

export function hashSeed(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

export const seededRand = (str: string): number => (hashSeed(str) % 10000) / 10000;

export function quickMoveHeuristic(st: ChessState, mv: Move, bias: PersonaBias = null): number {
  let h = 0;
  if (mv.capture) h += PIECE_VAL[mv.capture] * 1.6 - PIECE_VAL[mv.piece] * 0.25;
  if (mv.promo) h += PIECE_VAL[mv.promo] * 1.2;
  if (mv.castle) h += 140;
  const nxt = applyMove(st, mv);
  const givesCheck = isInCheck(nxt.board, nxt.turn);
  if (givesCheck) h += 240;
  if (!findKing(nxt.board, nxt.turn)) h += 25000;
  const cDelta = pstBonus(mv.piece, mv.toR, mv.toC, mv.color) - pstBonus(mv.piece, mv.fromR, mv.fromC, mv.color);
  h += cDelta;
  if (bias === 'tal') {
    if (givesCheck) h += 260;
    if (mv.capture && PIECE_VAL[mv.capture] <= PIECE_VAL[mv.piece]) h += 150;
    if (mv.piece === 'q' || mv.piece === 'n') h += 45;
  } else if (bias === 'carlsen') {
    if (mv.castle) h += 110;
    if (mv.piece === 'p') h += 35;
    if (mv.capture && PIECE_VAL[mv.capture] < PIECE_VAL[mv.piece]) h -= 80;
    h += cDelta * 1.2;
  } else if (bias === 'fischer') {
    const homeR = mv.color === 'w' ? 7 : 0;
    if ((mv.piece === 'n' || mv.piece === 'b') && mv.fromR === homeR) h += 95;
    if (mv.piece === 'b') h += 36;
    if (mv.piece === 'n' && (mv.toC === 0 || mv.toC === 7)) h -= 55;
    if (mv.castle) h += 80;
    if (givesCheck) h += 65;
  } else if (bias === 'exact') {
    if (givesCheck) h += 35;
  }
  return h;
}

export function alphaBeta(
  st: ChessState,
  depth: number,
  alpha: number,
  beta: number,
  maxBranch = 6
): number {
  if (!findKing(st.board, 'b')) return 19900 + depth * 10;
  if (!findKing(st.board, 'w')) return -19900 - depth * 10;
  if (depth <= 0) return evalPositionCP(st);
  const moves = generateLegalMoves(st);
  if (!moves.length) {
    if (isInCheck(st.board, st.turn)) {
      return st.turn === 'w' ? -19000 - depth * 20 : 19000 + depth * 20;
    }
    return 0;
  }
  moves.sort((a, b) => quickMoveHeuristic(st, b) - quickMoveHeuristic(st, a));
  const lim = Math.min(moves.length, maxBranch);
  if (st.turn === 'w') {
    let best = -Infinity;
    for (let i = 0; i < lim; i++) {
      const v = alphaBeta(applyMove(st, moves[i]), depth - 1, alpha, beta, maxBranch);
      if (v > best) best = v;
      if (v > alpha) alpha = v;
      if (beta <= alpha) break;
    }
    return best;
  }
  let best = Infinity;
  for (let i = 0; i < lim; i++) {
    const v = alphaBeta(applyMove(st, moves[i]), depth - 1, alpha, beta, maxBranch);
    if (v < best) best = v;
    if (v < beta) beta = v;
    if (beta <= alpha) break;
  }
  return best;
}

export function pickBotMove(st: ChessState, profile: BotProfile): Move | null {
  const moves = generateLegalMoves(st);
  if (!moves.length) return null;
  const maxW = st.turn === 'w';
  const fenKey = stateToFEN(st);
  const scored = moves.map((mv) => {
    const nxt = applyMove(st, mv);
    let sc = alphaBeta(nxt, Math.max(1, Math.min(2, profile.depth - 1)), -Infinity, Infinity, 5);
    sc += (maxW ? 1 : -1) * quickMoveHeuristic(st, mv, profile.bias) * 0.14;
    if (profile.treeNoise > 0) {
      sc += (seededRand(`${fenKey}:${mv.fromR}${mv.fromC}${mv.toR}${mv.toC}`) * 2 - 1) * profile.treeNoise;
    }
    return { mv, sc };
  });
  scored.sort((a, b) => (maxW ? b.sc - a.sc : a.sc - b.sc));
  return scored[0].mv;
}
