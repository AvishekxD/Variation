import {
  alphaBeta,
  applyMove,
  cloneState,
  formatMoveNotation,
  generateLegalMoves,
  gradeMove,
  parseSANMove,
  quickMoveHeuristic
} from '@/engine/chessEngine';
import type { CalcLineInput, CalcLineResult, ChessState, Move } from '@/types/chess';

function pickFastBestMove(st: ChessState, depth = 2): { move: Move | null; scoreCP: number } {
  const moves = generateLegalMoves(st);
  if (!moves.length) {
    return { move: null, scoreCP: alphaBeta(st, depth, -30000, 30000, 6) };
  }
  const maxW = st.turn === 'w';
  moves.sort((a, b) => quickMoveHeuristic(st, b) - quickMoveHeuristic(st, a));
  let bestMv = moves[0];
  let bestSc = maxW ? -Infinity : Infinity;
  for (const mv of moves.slice(0, 8)) {
    const nxt = applyMove(st, mv);
    const sc = alphaBeta(nxt, Math.max(1, depth - 1), -30000, 30000, 6);
    if (maxW ? sc > bestSc : sc < bestSc) {
      bestSc = sc;
      bestMv = mv;
    }
  }
  return { move: bestMv, scoreCP: bestSc };
}

export function parseClaimedEvalCp(raw: string): number | null {
  const s = raw.trim().replace(/\s+/g, '');
  if (!s) return null;
  const mateMatch = s.match(/^([+-])?[#Mm]([+-])?(\d+)$/);
  if (mateMatch) {
    const neg = mateMatch[1] === '-' || mateMatch[2] === '-';
    return neg ? -19900 : 19900;
  }
  const val = Number(s);
  if (!Number.isFinite(val)) return null;
  return Math.round(Math.max(-20, Math.min(20, val)) * 100);
}

export function tokenizeCalcMoves(raw: string): string[] {
  return raw
    .replace(/\r?\n/g, ' ')
    .split(/[\s,;]+/)
    .map((t) => t.replace(/^\d+\.+/, '').replace(/[!?]+$/, '').trim())
    .filter((t) => t.length > 0 && t !== '...' && !/^\d+\.+$/.test(t));
}

export function evaluateCalcLine(
  rootState: ChessState,
  input: CalcLineInput,
  depth = 2
): CalcLineResult {
  const tokens = tokenizeCalcMoves(input.rawMoves);
  const turn = rootState.turn;
  const maxW = turn === 'w';

  const bestPick = pickFastBestMove(rootState, depth);
  const bestMv = bestPick.move;
  let bestEngineSan = '—';
  const bestCp = bestPick.scoreCP;
  if (bestMv) {
    const nextBest = applyMove(rootState, bestMv);
    bestEngineSan = formatMoveNotation(rootState, bestMv, nextBest, false);
  }

  let cur = cloneState(rootState);
  let pvCheck = cloneState(rootState);
  let divergencePly: number | null = null;
  let illegalAtPly: number | null = null;
  let illegalSan: string | null = null;
  const playedSan: string[] = [];

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    const mv = parseSANMove(cur, tok);
    if (!mv) {
      illegalAtPly = i + 1;
      illegalSan = tok;
      break;
    }
    const nxt = applyMove(cur, mv);
    const san = formatMoveNotation(cur, mv, nxt, false);
    playedSan.push(san);

    if (divergencePly === null) {
      const eng = pickFastBestMove(pvCheck, depth).move;
      if (eng) {
        const engNxt = applyMove(pvCheck, eng);
        const engSan = formatMoveNotation(pvCheck, eng, engNxt, false);
        if (san !== engSan) divergencePly = i + 1;
        pvCheck = engNxt;
      }
    }
    cur = nxt;
  }

  const claimedEvalCp = parseClaimedEvalCp(input.claimedEval);

  if (illegalAtPly !== null || playedSan.length === 0) {
    return {
      id: input.id,
      label: input.label,
      movesSan: playedSan,
      legal: false,
      illegalAtPly,
      illegalSan: illegalAtPly !== null ? illegalSan : null,
      actualCp: null,
      bestCp,
      bestEngineSan,
      cpLoss: 999,
      claimedEvalCp,
      evalErrorCp: null,
      divergencePly: illegalAtPly ?? 1,
      grade: gradeMove(bestCp, maxW ? bestCp - 900 : bestCp + 900, turn, false)
    };
  }

  const actualCp = alphaBeta(cur, Math.max(1, depth - 1), -30000, 30000, 6);
  const signedLoss = Math.max(0, (bestCp - actualCp) * (maxW ? 1 : -1));
  const evalErrorCp = claimedEvalCp !== null ? Math.abs(claimedEvalCp - actualCp) : null;
  const isTop = playedSan[0] === bestEngineSan;
  const grade = gradeMove(bestCp, actualCp, turn, isTop);

  return {
    id: input.id,
    label: input.label,
    movesSan: playedSan,
    legal: true,
    illegalAtPly: null,
    illegalSan: null,
    actualCp,
    bestCp,
    bestEngineSan,
    cpLoss: signedLoss,
    claimedEvalCp,
    evalErrorCp,
    divergencePly,
    grade
  };
}
