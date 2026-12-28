import {
  alphaBeta,
  applyMove,
  formatMoveNotation,
  generateLegalMoves,
  isInCheck
} from '@/engine/chessEngine';
import type { ChessState, PracticalMoveScore } from '@/types/chess';

const FILES = 'abcdefgh';

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function toUci(fromR: number, fromC: number, toR: number, toC: number, promo?: string): string {
  return `${FILES[fromC]}${8 - fromR}${FILES[toC]}${8 - toR}${promo ?? ''}`;
}

export function evaluatePracticalMoves(state: ChessState, maxCandidates = 6): PracticalMoveScore[] {
  const legal = generateLegalMoves(state);
  if (!legal.length) return [];

  const isWhite = state.turn === 'w';
  const scored = legal
    .map((mv) => {
      const next = applyMove(state, mv);
      const cp = alphaBeta(next, 1, -30000, 30000);
      return { mv, next, cp, isCheck: isInCheck(next.board, next.turn) };
    })
    .sort((a, b) => (isWhite ? b.cp - a.cp : a.cp - b.cp));

  const bestCp = scored[0].cp;
  const topSlice = scored.slice(0, Math.min(maxCandidates, scored.length));

  const results: PracticalMoveScore[] = topSlice.map((item) => {
    const cpLoss = Math.max(0, Math.round((bestCp - item.cp) * (isWhite ? 1 : -1)));
    const safetyScore = clamp(Math.round(100 - cpLoss * 0.42), 0, 100);

    // Measure opponent's reply landscape (branching burden & tactical variance)
    const oppMoves = generateLegalMoves(item.next).slice(0, 14);
    let oppStrongReplies = 0;
    const oppScores: number[] = [];
    for (const om of oppMoves) {
      const afterOpp = applyMove(item.next, om);
      const sc = alphaBeta(afterOpp, 0, -30000, 30000);
      oppScores.push(sc);
      const delta = (sc - item.cp) * (isWhite ? 1 : -1);
      if (delta >= -45) oppStrongReplies += 1;
    }

    const spread =
      oppScores.length >= 2 ? Math.max(...oppScores) - Math.min(...oppScores) : 0;
    const checkBonus = item.isCheck ? 24 : 0;
    const captureBonus = item.mv.capture ? 14 : 0;
    const complexityScore = clamp(Math.round(35 + Math.min(45, spread * 0.08) + checkBonus + captureBonus), 15, 100);

    // Fewer strong replies for opponent = lower theory/memorization burden
    const burdenScore = clamp(Math.round(100 - Math.max(0, oppStrongReplies - 1) * 14), 20, 100);

    const practicalScore = Math.round(safetyScore * 0.52 + complexityScore * 0.24 + burdenScore * 0.24);

    let tag: PracticalMoveScore['tag'] = 'SOLID';
    if (cpLoss >= 140) tag = 'RISK';
    else if (complexityScore >= 78 && cpLoss <= 85) tag = 'TRAPPY';
    else if (complexityScore >= 72) tag = 'SHARP';

    return {
      sanEN: formatMoveNotation(state, item.mv, item.next, false),
      sanDE: formatMoveNotation(state, item.mv, item.next, true),
      uci: toUci(item.mv.fromR, item.mv.fromC, item.mv.toR, item.mv.toC, item.mv.promo),
      scoreCP: item.cp,
      cpLoss,
      safetyScore,
      complexityScore,
      burdenScore,
      practicalScore,
      opponentStrongReplies: oppStrongReplies,
      tag,
      isCheck: item.isCheck,
      isCapture: Boolean(item.mv.capture)
    };
  });

  results.sort((a, b) => b.practicalScore - a.practicalScore || a.cpLoss - b.cpLoss);
  if (results[0] && results[0].cpLoss <= 95) {
    results[0].tag = 'PRACTICAL #1';
  }
  return results;
}
