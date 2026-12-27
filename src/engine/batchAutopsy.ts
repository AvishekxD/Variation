import { analyzeColorComplex, explainMove } from '@/engine/analyzers';
import { alphaBeta, expectedPointsFromCp } from '@/engine/chessEngine';
import { classifyPattern } from '@/engine/patternIndex';
import { collectMainlineNodes, parsePgnGame, splitMultiPgn } from '@/engine/pgnTree';
import type { BatchAutopsyReport, BatchGameFinding, PgnGame } from '@/types/chess';

let batchSeq = 1;
const nextBatchId = () => `batch_${Date.now().toString(36)}_${batchSeq++}`;

interface BatchScanDetail {
  finding: BatchGameFinding;
  motifCounts: Record<string, number>;
  phaseCounts: { opening: number; middlegame: number; endgame: number };
  colorWeak: { dark: number; light: number };
}

function scanParsedPgnForBatch(game: PgnGame, rawPgn: string, gameIndex: number): BatchScanDetail | null {
  const nodes = collectMainlineNodes(game.root);
  if (nodes.length < 2) return null;

  let prevCp = alphaBeta(game.root.state, 2, -30000, 30000);
  let totalLoss = 0;
  let swingsCount = 0;
  let timeTroubleBlunders = 0;
  let worstSwing: BatchGameFinding['worstSwing'] = null;
  let lastSig = classifyPattern(game.root.state);
  const motifCounts: Record<string, number> = {};
  const phaseCounts = { opening: 0, middlegame: 0, endgame: 0 };

  for (const node of nodes) {
    if (!node.move || !node.prevState) continue;
    const cp = alphaBeta(node.state, 2, -30000, 30000);
    const epPrev = expectedPointsFromCp(prevCp);
    const epCur = expectedPointsFromCp(cp);
    const epLoss = Math.max(0, node.prevState.turn === 'w' ? epPrev - epCur : epCur - epPrev);
    const cpLoss = Math.max(0, (prevCp - cp) * (node.prevState.turn === 'w' ? 1 : -1));
    totalLoss += Math.min(800, cpLoss);

    if (epLoss >= 0.12) {
      swingsCount += 1;
      if (node.clkSec !== null && node.clkSec <= 60) timeTroubleBlunders += 1;
      const ex = explainMove(node.prevState, node.move);
      const motif = ex?.tags[0] ?? 'TACTICAL';
      motifCounts[motif] = (motifCounts[motif] ?? 0) + 1;
      if (node.ply <= 16) phaseCounts.opening += 1;
      else if (node.ply <= 50) phaseCounts.middlegame += 1;
      else phaseCounts.endgame += 1;
      if (!worstSwing || epLoss > worstSwing.epLoss) {
        worstSwing = { ply: node.ply, san: node.sanEN, epLoss, motif };
      }
    }
    if (node.ply === Math.floor(nodes.length * 0.6)) lastSig = classifyPattern(node.state);
    prevCp = cp;
  }

  const endSig = classifyPattern(nodes[nodes.length - 1].state);
  const sig = lastSig.structureId !== 'balanced' ? lastSig : endSig;
  const white = game.headers.White ?? 'White';
  const black = game.headers.Black ?? 'Black';
  const midNode = nodes[Math.min(nodes.length - 1, Math.floor(nodes.length * 0.5))];
  const cc = midNode ? analyzeColorComplex(midNode.state) : { darkCount: 0, lightCount: 0 };

  return {
    finding: {
      gameIndex,
      title: `${white} vs ${black}`,
      white,
      black,
      date: game.headers.Date ?? '—',
      result: game.result || '*',
      plyCount: nodes.length,
      structureId: sig.structureId,
      structureLabel: sig.structureLabel,
      endgameTag: endSig.endgameTag,
      acpl: Math.round(totalLoss / Math.max(1, nodes.length)),
      swingsCount,
      timeTroubleBlunders,
      worstSwing,
      pgn: rawPgn
    },
    motifCounts,
    phaseCounts,
    colorWeak: { dark: cc.darkCount, light: cc.lightCount }
  };
}

export function scanSinglePgnForBatch(rawPgn: string, gameIndex: number): BatchGameFinding | null {
  return scanParsedPgnForBatch(parsePgnGame(rawPgn, `bg_${gameIndex}`), rawPgn, gameIndex)?.finding ?? null;
}

export function aggregateBatchReport(
  label: string,
  rawMultiPgn: string,
  maxGames = 40
): BatchAutopsyReport {
  const chunks = splitMultiPgn(rawMultiPgn).slice(0, maxGames);
  const games: BatchGameFinding[] = [];
  const motifTotals: Record<string, number> = {};
  const phaseTotals = { opening: 0, middlegame: 0, endgame: 0 };
  const colorWeakTotals = { dark: 0, light: 0 };
  let totalPlies = 0;
  let acplSum = 0;
  let timeTroubleBlunders = 0;

  chunks.forEach((chunk, idx) => {
    const parsed = parsePgnGame(chunk, `bchk_${idx}`);
    const detail = scanParsedPgnForBatch(parsed, chunk, idx + 1);
    if (!detail) return;

    games.push(detail.finding);
    totalPlies += detail.finding.plyCount;
    acplSum += detail.finding.acpl;
    timeTroubleBlunders += detail.finding.timeTroubleBlunders;

    Object.entries(detail.motifCounts).forEach(([m, c]) => {
      motifTotals[m] = (motifTotals[m] ?? 0) + c;
    });
    phaseTotals.opening += detail.phaseCounts.opening;
    phaseTotals.middlegame += detail.phaseCounts.middlegame;
    phaseTotals.endgame += detail.phaseCounts.endgame;
    colorWeakTotals.dark += detail.colorWeak.dark;
    colorWeakTotals.light += detail.colorWeak.light;
  });

  games.sort((a, b) => b.acpl - a.acpl);

  return {
    id: nextBatchId(),
    label: label.trim() || `Batch Scan (${games.length} games)`,
    date: new Date().toISOString().slice(0, 10),
    totalGames: games.length,
    totalPlies,
    avgAcpl: games.length ? Math.round(acplSum / games.length) : 0,
    motifTotals,
    phaseTotals,
    colorWeakTotals,
    timeTroubleBlunders,
    games
  };
}
