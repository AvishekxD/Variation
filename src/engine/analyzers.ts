import { CENTER_SQ, FILES, PIECE_MAT } from '@/config/constants';
import {
  algToRC,
  alphaBeta,
  applyMove,
  cloneState,
  evalPositionCP,
  findKing,
  formatMoveNotation,
  generateLegalMoves,
  inBounds,
  isInCheck,
  isSquareAttacked,
  sqAlg
} from '@/engine/chessEngine';
import type {
  BoardMatrix,
  ChessState,
  Color,
  ColorComplexData,
  EndgameGeometry,
  Move,
  MoveExplanation,
  PieceMobility,
  PieceType,
  PositionalMap,
  TacticalHint,
  ThreatInfo
} from '@/types/chess';

export function pieceHitsSquare(
  board: BoardMatrix,
  fr: number,
  fc: number,
  type: PieceType,
  color: Color,
  tr: number,
  tc: number
): boolean {
  const dr = tr - fr;
  const dc = tc - fc;
  const adr = Math.abs(dr);
  const adc = Math.abs(dc);
  if (type === 'p') return dr === (color === 'w' ? -1 : 1) && adc === 1;
  if (type === 'n') return (adr === 2 && adc === 1) || (adr === 1 && adc === 2);
  if (type === 'k') return adr <= 1 && adc <= 1 && adr + adc > 0;
  const isD = adr === adc && adr > 0;
  const isO = (dr === 0 || dc === 0) && adr + adc > 0;
  if (type === 'b' && !isD) return false;
  if (type === 'r' && !isO) return false;
  if (type === 'q' && !isD && !isO) return false;
  const sr = Math.sign(dr);
  const sc = Math.sign(dc);
  let r = fr + sr;
  let c = fc + sc;
  while (r !== tr || c !== tc) {
    if (board[r][c]) return false;
    r += sr;
    c += sc;
  }
  return true;
}

export function detectTacticalHints(st: ChessState): TacticalHint[] {
  const hints: TacticalHint[] = [];
  const { board, turn } = st;
  const atk: Color = turn === 'w' ? 'b' : 'w';
  const kp = findKing(board, turn);

  if (kp) {
    const slideDirs: Array<[number, number]> = [
      [-1,-1],[-1,1],[1,-1],[1,1],[-1,0],[1,0],[0,-1],[0,1]
    ];
    for (const [dr, dc] of slideDirs) {
      let r = kp.r + dr;
      let c = kp.c + dc;
      let blocker: { r: number; c: number } | null = null;
      const isD = dr !== 0 && dc !== 0;
      while (inBounds(r, c)) {
        const p = board[r][c];
        if (p) {
          if (p.color === turn) {
            if (!blocker) blocker = { r, c };
            else break;
          } else {
            if (p.type === 'q' || (isD ? p.type === 'b' : p.type === 'r')) {
              if (!blocker) {
                hints.push({ kind: 'check', from: sqAlg(r, c), to: sqAlg(kp.r, kp.c), color: '#EF4444', label: 'CHECK' });
              } else {
                hints.push({ kind: 'pin', from: sqAlg(r, c), to: sqAlg(blocker.r, blocker.c), kingSq: sqAlg(kp.r, kp.c), color: '#F59E0B', label: 'PIN' });
              }
            }
            break;
          }
        }
        r += dr;
        c += dc;
      }
    }
    const kJumps: Array<[number, number]> = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
    for (const [dr, dc] of kJumps) {
      const r = kp.r + dr;
      const c = kp.c + dc;
      if (inBounds(r, c) && board[r][c]?.color === atk && board[r][c]?.type === 'n') {
        hints.push({ kind: 'check', from: sqAlg(r, c), to: sqAlg(kp.r, kp.c), color: '#EF4444', label: 'CHECK' });
      }
    }
    const pd = atk === 'w' ? 1 : -1;
    for (const dc of [-1, 1]) {
      const r = kp.r + pd;
      const c = kp.c + dc;
      if (inBounds(r, c) && board[r][c]?.color === atk && board[r][c]?.type === 'p') {
        hints.push({ kind: 'check', from: sqAlg(r, c), to: sqAlg(kp.r, kp.c), color: '#EF4444', label: 'CHECK' });
      }
    }
  }

  let forks = 0;
  for (let r = 0; r < 8 && forks < 2; r++) {
    for (let c = 0; c < 8 && forks < 2; c++) {
      const p = board[r][c];
      if (!p || p.color !== atk) continue;
      const targets: string[] = [];
      for (let tr = 0; tr < 8; tr++) {
        for (let tc = 0; tc < 8; tc++) {
          const t = board[tr][tc];
          if (!t || t.color !== turn) continue;
          if (PIECE_MAT[t.type] <= PIECE_MAT[p.type] && isSquareAttacked(board, tr, tc, turn)) continue;
          if (pieceHitsSquare(board, r, c, p.type, p.color, tr, tc)) targets.push(sqAlg(tr, tc));
        }
      }
      if (targets.length >= 2) {
        forks++;
        targets.slice(0, 3).forEach((ts) =>
          hints.push({ kind: 'fork', from: sqAlg(r, c), to: ts, color: '#38BDF8', label: 'FORK' })
        );
      }
    }
  }

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p || p.color !== turn || p.type === 'k') continue;
      if (isSquareAttacked(board, r, c, atk) && !isSquareAttacked(board, r, c, turn)) {
        hints.push({ kind: 'hanging', from: sqAlg(r, c), to: sqAlg(r, c), color: '#F97316', label: 'HANGING' });
      }
    }
  }
  return hints.slice(0, 8);
}

export function analyzePositionalMap(st: ChessState): PositionalMap {
  const { board } = st;
  const wA: number[][] = Array.from({ length: 8 }, () => Array(8).fill(0));
  const bA: number[][] = Array.from({ length: 8 }, () => Array(8).fill(0));
  const wPA: boolean[][] = Array.from({ length: 8 }, () => Array(8).fill(false));
  const bPA: boolean[][] = Array.from({ length: 8 }, () => Array(8).fill(false));
  const pByFile: Record<Color, number[]> = { w: Array(8).fill(0), b: Array(8).fill(0) };
  const pRanks: Record<Color, number[][]> = {
    w: Array.from({ length: 8 }, () => []),
    b: Array.from({ length: 8 }, () => [])
  };
  const bump = (r: number, c: number, col: Color) => {
    if (inBounds(r, c)) {
      if (col === 'w') wA[r][c]++;
      else bA[r][c]++;
    }
  };

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      if (p.type === 'p') {
        pByFile[p.color][c]++;
        pRanks[p.color][c].push(8 - r);
        const dir = p.color === 'w' ? -1 : 1;
        for (const dc of [-1, 1]) {
          const nr = r + dir;
          const nc = c + dc;
          if (!inBounds(nr, nc)) continue;
          bump(nr, nc, p.color);
          if (p.color === 'w') wPA[nr][nc] = true;
          else bPA[nr][nc] = true;
        }
      } else if (p.type === 'n') {
        const jumps: Array<[number, number]> = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
        for (const [dr, dc] of jumps) bump(r + dr, c + dc, p.color);
      } else if (p.type === 'k') {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) if (dr || dc) bump(r + dr, c + dc, p.color);
        }
      } else {
        const dirs: Array<[number, number]> = [];
        if (p.type === 'b' || p.type === 'q') dirs.push([-1,-1],[-1,1],[1,-1],[1,1]);
        if (p.type === 'r' || p.type === 'q') dirs.push([-1,0],[1,0],[0,-1],[0,1]);
        for (const [dr, dc] of dirs) {
          let nr = r + dr;
          let nc = c + dc;
          while (inBounds(nr, nc)) {
            bump(nr, nc, p.color);
            if (board[nr][nc]) break;
            nr += dr;
            nc += dc;
          }
        }
      }
    }
  }

  const control: Record<string, { white: number; black: number; net: number }> = {};
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      control[sqAlg(r, c)] = { white: wA[r][c], black: bA[r][c], net: wA[r][c] - bA[r][c] };
    }
  }
  let whiteCenter = 0;
  let blackCenter = 0;
  CENTER_SQ.forEach((s) => {
    whiteCenter += control[s].white;
    blackCenter += control[s].black;
  });

  const passedPawns: Array<{ sq: string; color: Color }> = [];
  const isolatedPawns: Array<{ sq: string; color: Color }> = [];
  const colors: Color[] = ['w', 'b'];
  for (const col of colors) {
    const enemy: Color = col === 'w' ? 'b' : 'w';
    for (let f = 0; f < 8; f++) {
      if (!pByFile[col][f]) continue;
      const iso = (f === 0 || !pByFile[col][f - 1]) && (f === 7 || !pByFile[col][f + 1]);
      for (const rk of pRanks[col][f]) {
        const sq = `${FILES[f]}${rk}`;
        if (iso) isolatedPawns.push({ sq, color: col });
        let blocked = false;
        for (let df = -1; df <= 1 && !blocked; df++) {
          const nf = f + df;
          if (nf < 0 || nf > 7) continue;
          if (pRanks[enemy][nf].some((er) => (col === 'w' ? er > rk : er < rk))) blocked = true;
        }
        if (!blocked) passedPawns.push({ sq, color: col });
      }
    }
  }

  const outposts: Array<{ sq: string; color: Color; occupied: boolean }> = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const rk = 8 - r;
      const p = board[r][c];
      for (const col of colors) {
        const enemy: Color = col === 'w' ? 'b' : 'w';
        if (!(col === 'w' ? rk >= 4 && rk <= 6 : rk >= 3 && rk <= 5)) continue;
        const sup = col === 'w' ? wPA[r][c] : bPA[r][c];
        const occ = Boolean(p && p.color === col && (p.type === 'n' || p.type === 'b'));
        if (!occ && (!sup || p?.color === col)) continue;
        let chased = false;
        for (const df of [-1, 1]) {
          const nf = c + df;
          if (nf < 0 || nf > 7) continue;
          if (pRanks[enemy][nf].some((er) => (col === 'w' ? er > rk : er < rk))) chased = true;
        }
        if (!chased) outposts.push({ sq: sqAlg(r, c), color: col, occupied: occ });
      }
    }
  }

  const pawnBreaks: Array<{ from: string; to: string; color: Color; n: number }> = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p || p.type !== 'p') continue;
      const enemy: Color = p.color === 'w' ? 'b' : 'w';
      const dir = p.color === 'w' ? -1 : 1;
      const startR = p.color === 'w' ? 6 : 1;
      [1, 2].forEach((steps) => {
        if (steps === 2 && (r !== startR || board[r + dir]?.[c])) return;
        const nr = r + dir * steps;
        if (!inBounds(nr, c) || board[nr][c]) return;
        const ar = nr + dir;
        if (!inBounds(ar, c)) return;
        const hits = [-1, 1].filter(
          (dc) => inBounds(ar, c + dc) && board[ar][c + dc]?.color === enemy && board[ar][c + dc]?.type === 'p'
        );
        if (hits.length) pawnBreaks.push({ from: sqAlg(r, c), to: sqAlg(nr, c), color: p.color, n: hits.length });
      });
    }
  }
  pawnBreaks.sort((a, b) => b.n - a.n);
  return {
    control,
    whiteCenter,
    blackCenter,
    passedPawns,
    isolatedPawns,
    outposts: outposts.slice(0, 6),
    pawnBreaks: pawnBreaks.slice(0, 4)
  };
}

export function explainMove(beforeSt: ChessState | null, mv: Move | null): MoveExplanation | null {
  if (!beforeSt || !mv) return null;
  const after = applyMove(beforeSt, mv);
  const san = formatMoveNotation(beforeSt, mv, after, false);
  const names: Record<PieceType, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
  const tags: string[] = [];
  const clauses: string[] = [];
  if (isInCheck(after.board, after.turn)) {
    if (!generateLegalMoves(after).length) {
      return {
        headline: `${san} — Checkmate`,
        summary: 'Leaves the opponent king with zero escape squares.',
        tags: ['CHECKMATE']
      };
    }
    tags.push('CHECK');
    clauses.push('Delivers forcing check');
  }
  if (mv.promo) {
    tags.push('PROMOTION');
    clauses.push(`Promotes into a ${names[mv.promo]}`);
  }
  if (mv.capture) {
    const enemy = after.turn;
    const def = isSquareAttacked(after.board, mv.toR, mv.toC, enemy);
    if (PIECE_MAT[mv.piece] > PIECE_MAT[mv.capture] && def) {
      tags.push('SACRIFICE');
      clauses.push(`Offers the ${names[mv.piece]} on ${sqAlg(mv.toR, mv.toC)} for initiative`);
    } else {
      tags.push('CAPTURE');
      clauses.push(`Captures ${names[mv.capture]} on ${sqAlg(mv.toR, mv.toC)}`);
    }
  }
  const hints = detectTacticalHints(after);
  const forks = hints.filter((h) => h.kind === 'fork' && h.from === sqAlg(mv.toR, mv.toC));
  if (forks.length >= 2) {
    tags.push('FORK');
    clauses.push(`Forks ${forks.map((f) => f.to).join(' and ')}`);
  }
  if (mv.castle) {
    tags.push('KING SAFETY');
    clauses.push(`Tucks the king safely via ${mv.castle === 'K' ? 'kingside' : 'queenside'} castling`);
  }
  const pAfter = analyzePositionalMap(after);
  if (pAfter.passedPawns.length > analyzePositionalMap(beforeSt).passedPawns.length) {
    tags.push('PASSED PAWN');
    clauses.push('Creates a dangerous passed pawn');
  }
  if (mv.piece === 'n' && pAfter.outposts.some((o) => o.sq === sqAlg(mv.toR, mv.toC) && o.occupied)) {
    tags.push('OUTPOST');
    clauses.push(`Secures a knight outpost on ${sqAlg(mv.toR, mv.toC)}`);
  }
  if (!tags.length) {
    tags.push(mv.piece === 'p' ? 'SPACE' : 'ACTIVITY');
    clauses.push(
      mv.piece === 'k'
        ? 'Prophylactic king safety move'
        : `Improves ${names[mv.piece]} coordination on ${sqAlg(mv.toR, mv.toC)}`
    );
  }
  return {
    headline: `${san} — ${tags[0]}`,
    summary: `${clauses.slice(0, 2).join('. ')}.`,
    tags: Array.from(new Set(tags)).slice(0, 3)
  };
}

export function analyzeNullMoveThreats(st: ChessState): ThreatInfo {
  if (isInCheck(st.board, st.turn)) return { inCheck: true, baseCP: evalPositionCP(st), threats: [] };
  const nullSt: ChessState = { ...cloneState(st), turn: st.turn === 'w' ? 'b' : 'w', ep: null };
  const moves = generateLegalMoves(nullSt);
  if (!moves.length) return { inCheck: false, baseCP: evalPositionCP(st), threats: [] };
  const oppW = nullSt.turn === 'w';
  const baseCP = evalPositionCP(st);
  const ranked = moves.map((mv) => {
    const nxt = applyMove(nullSt, mv);
    const sc = alphaBeta(nxt, 1, -Infinity, Infinity, 5);
    return { mv, nxt, sc, swing: Math.round((sc - baseCP) * (oppW ? 1 : -1)) };
  });
  ranked.sort((a, b) => (oppW ? b.sc - a.sc : a.sc - b.sc));
  const threats = ranked.slice(0, 3).map((r, i) => ({
    rank: i + 1,
    mv: r.mv,
    san: formatMoveNotation(nullSt, r.mv, r.nxt, false, moves),
    from: sqAlg(r.mv.fromR, r.mv.fromC),
    to: sqAlg(r.mv.toR, r.mv.toC),
    swing: Math.max(0, r.swing),
    explanation: explainMove(nullSt, r.mv)
  }));
  return { inCheck: false, baseCP, threats };
}

export function analyzeEndgameGeometry(st: ChessState): EndgameGeometry {
  const { board, turn } = st;
  const wK = findKing(board, 'w');
  const bK = findKing(board, 'b');
  const pieces: Array<{ color: Color; type: PieceType; r: number; c: number }> = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p) pieces.push({ color: p.color, type: p.type, r, c });
    }
  }
  const nonKing = pieces.filter((p) => p.type !== 'k');
  const nonPawn = nonKing.filter((p) => p.type !== 'p');
  const posMap = analyzePositionalMap(st);
  const squares: EndgameGeometry['squares'] = [];

  for (const pp of posMap.passedPawns) {
    if (nonPawn.length > 2) break;
    const { r, c } = algToRC(pp.sq);
    const isW = pp.color === 'w';
    const effR = isW ? (r === 6 ? 5 : r) : r === 1 ? 2 : r;
    const dist = isW ? effR : 7 - effR;
    const promoR = isW ? 0 : 7;
    const defK = isW ? bK : wK;
    const oppTurnBonus = turn !== pp.color ? 0 : 1;
    const cMin = Math.max(0, c - dist);
    const cMax = Math.min(7, c + dist);
    const rMin = isW ? 0 : 7 - dist;
    const rMax = isW ? dist : 7;
    let caught = false;
    if (defK) {
      const kDist = Math.max(Math.abs(defK.r - promoR), Math.abs(defK.c - c));
      caught = kDist - (oppTurnBonus === 0 ? 1 : 0) <= dist;
    }
    squares.push({ sq: pp.sq, color: pp.color, rMin, rMax, cMin, cMax, caught });
  }

  let opposition: EndgameGeometry['opposition'] = null;
  if (wK && bK && nonPawn.length === 0 && nonKing.length <= 4) {
    const dr = Math.abs(wK.r - bK.r);
    const dc = Math.abs(wK.c - bK.c);
    const winner: Color = turn === 'w' ? 'b' : 'w';
    if ((dr === 2 && dc === 0) || (dr === 0 && dc === 2)) {
      opposition = { kind: 'DIRECT', from: sqAlg(wK.r, wK.c), to: sqAlg(bK.r, bK.c), winner };
    } else if (dr === 2 && dc === 2) {
      opposition = { kind: 'DIAGONAL', from: sqAlg(wK.r, wK.c), to: sqAlg(bK.r, bK.c), winner };
    } else if (dr % 2 === 0 && dc % 2 === 0 && (dr >= 4 || dc >= 4)) {
      opposition = { kind: 'DISTANT', from: sqAlg(wK.r, wK.c), to: sqAlg(bK.r, bK.c), winner };
    }
  }

  // Fixed textbook K+P vs K key squares (includes both +1 and +2 ranks on the 5th rank!)
  const keySquares: EndgameGeometry['keySquares'] = [];
  if (nonKing.length === 1 && nonKing[0].type === 'p') {
    const p = nonKing[0];
    const isW = p.color === 'w';
    const rankNum = 8 - p.r;
    const relRank = isW ? rankNum : 9 - rankNum;
    if (p.c > 0 && p.c < 7) {
      const deltas = relRank <= 4 ? [2] : relRank === 5 ? [1, 2] : relRank === 6 ? [1] : [];
      deltas.forEach((d) => {
        const tr = isW ? p.r - d : p.r + d;
        if (inBounds(tr, p.c)) {
          [-1, 0, 1].forEach((dc) => {
            if (inBounds(tr, p.c + dc)) keySquares.push({ r: tr, c: p.c + dc, color: p.color });
          });
        }
      });
    }
  }

  let wrongColorRookPawn: EndgameGeometry['wrongColorRookPawn'] = null;
  if (nonPawn.length === 1 && nonPawn[0].type === 'b' && nonKing.filter((p) => p.type === 'p').length === 1) {
    const b = nonPawn[0];
    const p = nonKing.find((x) => x.type === 'p');
    if (p && b.color === p.color && (p.c === 0 || p.c === 7)) {
      const promoR = p.color === 'w' ? 0 : 7;
      const promoDark = (promoR + p.c) % 2 === 1;
      const bDark = (b.r + b.c) % 2 === 1;
      if (promoDark !== bDark) wrongColorRookPawn = { corner: sqAlg(promoR, p.c), color: p.color };
    }
  }
  return { squares: squares.slice(0, 2), opposition, keySquares, wrongColorRookPawn };
}

export function analyzePieceMobility(st: ChessState, r: number, c: number): PieceMobility | null {
  const { board } = st;
  const p = board[r]?.[c];
  if (!p) return null;
  const openSquares: Array<{ r: number; c: number }> = [];
  const captureSquares: Array<{ r: number; c: number }> = [];
  const blockedSquares: Array<{ r: number; c: number; isOwnPawn: boolean }> = [];
  const enemy: Color = p.color === 'w' ? 'b' : 'w';

  if (p.type === 'p') {
    const dir = p.color === 'w' ? -1 : 1;
    const startR = p.color === 'w' ? 6 : 1;
    const r1 = r + dir;
    if (inBounds(r1, c)) {
      const blk = board[r1][c];
      if (!blk) {
        openSquares.push({ r: r1, c });
        if (r === startR && inBounds(r + dir * 2, c) && !board[r + dir * 2][c]) {
          openSquares.push({ r: r + dir * 2, c });
        }
      } else {
        blockedSquares.push({ r: r1, c, isOwnPawn: blk.color === p.color && blk.type === 'p' });
      }
    }
    for (const dc of [-1, 1]) {
      const nc = c + dc;
      if (inBounds(r1, nc) && board[r1][nc]?.color === enemy) captureSquares.push({ r: r1, c: nc });
    }
  } else if (p.type === 'n') {
    const jumps: Array<[number, number]> = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
    for (const [dr, dc] of jumps) {
      const nr = r + dr;
      const nc = c + dc;
      if (!inBounds(nr, nc)) continue;
      const tgt = board[nr][nc];
      if (!tgt) openSquares.push({ r: nr, c: nc });
      else if (tgt.color === enemy) captureSquares.push({ r: nr, c: nc });
      else blockedSquares.push({ r: nr, c: nc, isOwnPawn: tgt.type === 'p' });
    }
  } else if (p.type === 'k') {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        const nr = r + dr;
        const nc = c + dc;
        if (!inBounds(nr, nc)) continue;
        const tgt = board[nr][nc];
        if (!tgt) openSquares.push({ r: nr, c: nc });
        else if (tgt.color === enemy) captureSquares.push({ r: nr, c: nc });
        else blockedSquares.push({ r: nr, c: nc, isOwnPawn: tgt.type === 'p' });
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
        if (!tgt) openSquares.push({ r: nr, c: nc });
        else if (tgt.color === enemy) {
          captureSquares.push({ r: nr, c: nc });
          break;
        } else {
          blockedSquares.push({ r: nr, c: nc, isOwnPawn: tgt.type === 'p' });
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
  }

  let sameColorOwnPawns = 0;
  let isBadBishop = false;
  if (p.type === 'b') {
    const myDark = (r + c) % 2 === 1;
    for (let rr = 0; rr < 8; rr++) {
      for (let cc = 0; cc < 8; cc++) {
        if (board[rr][cc]?.color === p.color && board[rr][cc]?.type === 'p' && ((rr + cc) % 2 === 1) === myDark) {
          sameColorOwnPawns++;
        }
      }
    }
    isBadBishop = sameColorOwnPawns >= 3 && openSquares.length + captureSquares.length <= 6;
  }

  const names: Record<PieceType, string> = { p: 'PAWN', n: 'KNIGHT', b: 'BISHOP', r: 'ROOK', q: 'QUEEN', k: 'KING' };
  const blockedByOwnPawns = blockedSquares.filter((b) => b.isOwnPawn).length;
  return {
    sq: sqAlg(r, c),
    r,
    c,
    piece: p.type,
    color: p.color,
    name: names[p.type],
    openSquares,
    captureSquares,
    blockedSquares,
    openCount: openSquares.length + captureSquares.length,
    blockedCount: blockedSquares.length,
    blockedByOwnPawns,
    sameColorOwnPawns,
    isBadBishop
  };
}

// Fixed: excludes back ranks (r === 0 / r === 7) from strategic hole detection
export function analyzeColorComplex(st: ChessState): ColorComplexData {
  const { board } = st;
  const hasB: Record<Color, { light: boolean; dark: boolean }> = {
    w: { light: false, dark: false },
    b: { light: false, dark: false }
  };
  const pawns: Record<Color, { light: number; dark: number }> = {
    w: { light: 0, dark: 0 },
    b: { light: 0, dark: 0 }
  };
  const wK = findKing(board, 'w');
  const bK = findKing(board, 'b');

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      const isDarkSq = (r + c) % 2 === 1;
      if (p.type === 'b') {
        if (isDarkSq) hasB[p.color].dark = true;
        else hasB[p.color].light = true;
      } else if (p.type === 'p') {
        if (isDarkSq) pawns[p.color].dark++;
        else pawns[p.color].light++;
      }
    }
  }

  const canPawnGuard = (r: number, c: number, side: Color): boolean => {
    for (let rr = 0; rr < 8; rr++) {
      for (const dc of [-1, 1]) {
        const cc = c + dc;
        if (!inBounds(rr, cc)) continue;
        const p = board[rr][cc];
        if (!p || p.color !== side || p.type !== 'p') continue;
        if (side === 'w' && rr >= r + 1) return true;
        if (side === 'b' && rr <= r - 1) return true;
      }
    }
    return false;
  };

  const rawWeak: ColorComplexData['weakSquares'] = [];
  const colors: Color[] = ['w', 'b'];
  for (const side of colors) {
    const enemy: Color = side === 'w' ? 'b' : 'w';
    const king = side === 'w' ? wK : bK;
    for (let r = 0; r < 8; r++) {
      // Invasion ranks only (White: ranks 2–4 / r 4..6; Black: ranks 5–7 / r 1..3)
      if (side === 'w' ? r < 4 || r > 6 : r < 1 || r > 3) continue;
      for (let c = 0; c < 8; c++) {
        if (canPawnGuard(r, c, side)) continue;
        const isDarkSq = (r + c) % 2 === 1;
        const missingOwnB = isDarkSq ? !hasB[side].dark : !hasB[side].light;
        const enemyHasB = isDarkSq ? hasB[enemy].dark : hasB[enemy].light;
        const oppPawns = isDarkSq ? pawns[side].light : pawns[side].dark;
        const nearKing = king ? Math.max(Math.abs(king.r - r), Math.abs(king.c - c)) <= 2 : false;
        const central = c >= 2 && c <= 5 && (side === 'w' ? r <= 5 : r >= 2);
        const enemyAtk = isSquareAttacked(board, r, c, enemy);
        const score =
          (missingOwnB ? 2 : 0) +
          (enemyHasB ? 1 : 0) +
          (nearKing ? 1 : 0) +
          (central ? 1 : 0) +
          (enemyAtk ? 1 : 0) +
          (oppPawns >= 3 ? 1 : 0);
        if (score >= 4) rawWeak.push({ r, c, sq: sqAlg(r, c), side, isDarkSq, score });
      }
    }
  }

  rawWeak.sort((a, b) => b.score - a.score);
  const picked: ColorComplexData['weakSquares'] = [];
  const perSide: Record<Color, number> = { w: 0, b: 0 };
  for (const w of rawWeak) {
    if (perSide[w.side] >= 6) continue;
    if (picked.some((x) => x.r === w.r && x.c === w.c)) continue;
    picked.push(w);
    perSide[w.side]++;
  }

  return {
    weakSquares: picked,
    whiteMissing: { light: !hasB.w.light, dark: !hasB.w.dark },
    blackMissing: { light: !hasB.b.light, dark: !hasB.b.dark },
    whitePawns: pawns.w,
    blackPawns: pawns.b,
    darkCount: picked.filter((x) => x.isDarkSq).length,
    lightCount: picked.filter((x) => !x.isDarkSq).length
  };
}
