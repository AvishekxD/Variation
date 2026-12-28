import { analyzeColorComplex, explainMove } from '@/engine/analyzers';
import {
  alphaBeta,
  applyMove,
  expectedPointsFromCp,
  formatMoveNotation,
  generateLegalMoves,
  stateToFEN
} from '@/engine/chessEngine';
import { createInitialFsrsState } from '@/engine/fsrs';
import { classifyPattern } from '@/engine/patternIndex';
import { collectMainlineNodes, parsePgnGame, splitMultiPgn } from '@/engine/pgnTree';
import { transpositionKey } from '@/engine/treeBuilder';
import type {
  BatchAutopsyReport,
  BatchGameFinding,
  BatchTurningPoint,
  ChessState,
  ClockBucketStat,
  CriticalBlitzMoment,
  PgnGame,
  Repertoire,
  RepertoireCard,
  TiltSummary
} from '@/types/chess';

let batchSeq = 1;
const nextBatchId = () => `batch_${Date.now().toString(36)}_${batchSeq++}`;

interface BatchScanDetail {
  finding: BatchGameFinding;
  motifCounts: Record<string, number>;
  phaseCounts: { opening: number; middlegame: number; endgame: number };
  colorWeak: { dark: number; light: number };
  turningPoints: BatchTurningPoint[];
  timedMoves: Array<{ timeSpentSec: number; cpLoss: number; isBlunder: boolean }>;
  criticalBlitz: CriticalBlitzMoment[];
}

function findFastBestMove(state: ChessState): { sanEN: string; sanDE: string } {
  const legal = generateLegalMoves(state);
  if (!legal.length) return { sanEN: '—', sanDE: '—' };
  const isWhite = state.turn === 'w';
  let best = legal[0];
  let bestNext = applyMove(state, legal[0]);
  let bestScore = isWhite ? -Infinity : Infinity;
  for (const mv of legal) {
    const next = applyMove(state, mv);
    const sc = alphaBeta(next, 1, -30000, 30000);
    if (isWhite ? sc > bestScore : sc < bestScore) {
      bestScore = sc;
      best = mv;
      bestNext = next;
    }
  }
  return {
    sanEN: formatMoveNotation(state, best, bestNext, false),
    sanDE: formatMoveNotation(state, best, bestNext, true)
  };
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
  const turningPoints: BatchTurningPoint[] = [];
  const timedMoves: Array<{ timeSpentSec: number; cpLoss: number; isBlunder: boolean }> = [];
  const criticalBlitz: CriticalBlitzMoment[] = [];
  const lastClkBySide: { w: number | null; b: number | null } = { w: null, b: null };

  const white = game.headers.White ?? 'White';
  const black = game.headers.Black ?? 'Black';
  const gameTitle = `${white} vs ${black}`;

  for (const node of nodes) {
    if (!node.move || !node.prevState) continue;
    const side = node.prevState.turn;
    const cp = alphaBeta(node.state, 2, -30000, 30000);
    const epPrev = expectedPointsFromCp(prevCp);
    const epCur = expectedPointsFromCp(cp);
    const epLoss = Math.max(0, side === 'w' ? epPrev - epCur : epCur - epPrev);
    const cpLossRaw = Math.max(0, (prevCp - cp) * (side === 'w' ? 1 : -1));
    const cpLoss = Math.min(800, Math.round(cpLossRaw));
    totalLoss += cpLoss;

    let timeSpentSec: number | null = null;
    if (node.clkSec !== null) {
      const prevClk = lastClkBySide[side];
      if (prevClk !== null && prevClk >= node.clkSec) {
        timeSpentSec = Math.round(prevClk - node.clkSec);
        timedMoves.push({ timeSpentSec, cpLoss, isBlunder: epLoss >= 0.12 });
      }
      lastClkBySide[side] = node.clkSec;
    }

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

      const best = findFastBestMove(node.prevState);
      turningPoints.push({
        id: `tp_${gameIndex}_${node.ply}`,
        gameIndex,
        gameTitle,
        ply: node.ply,
        side,
        fen: stateToFEN(node.prevState),
        transpKey: transpositionKey(node.prevState),
        playedSan: node.sanEN,
        bestSan: best.sanEN,
        bestSanDE: best.sanDE,
        epLoss: Number(epLoss.toFixed(3)),
        cpLoss,
        clkSec: node.clkSec,
        timeSpentSec,
        motif
      });

      if (timeSpentSec !== null && timeSpentSec < 5 && best.sanEN !== node.sanEN) {
        criticalBlitz.push({
          gameTitle,
          ply: node.ply,
          san: node.sanEN,
          bestSan: best.sanEN,
          timeSpentSec,
          epLoss: Number(epLoss.toFixed(3)),
          cpLoss,
          motif
        });
      }
    }
    if (node.ply === Math.floor(nodes.length * 0.6)) lastSig = classifyPattern(node.state);
    prevCp = cp;
  }

  const endSig = classifyPattern(nodes[nodes.length - 1].state);
  const sig = lastSig.structureId !== 'balanced' ? lastSig : endSig;
  const midNode = nodes[Math.min(nodes.length - 1, Math.floor(nodes.length * 0.5))];
  const cc = midNode ? analyzeColorComplex(midNode.state) : { darkCount: 0, lightCount: 0 };

  return {
    finding: {
      gameIndex,
      title: gameTitle,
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
    colorWeak: { dark: cc.darkCount, light: cc.lightCount },
    turningPoints,
    timedMoves,
    criticalBlitz
  };
}

function buildClockBuckets(
  timedMoves: Array<{ timeSpentSec: number; cpLoss: number; isBlunder: boolean }>
): ClockBucketStat[] {
  const buckets: Array<{ id: ClockBucketStat['id']; label: string; moves: number; cpSum: number; blunders: number }> = [
    { id: 'fast', label: 'Fast (<5s)', moves: 0, cpSum: 0, blunders: 0 },
    { id: 'normal', label: 'Steady (5–30s)', moves: 0, cpSum: 0, blunders: 0 },
    { id: 'deep', label: 'Deep (>30s)', moves: 0, cpSum: 0, blunders: 0 }
  ];
  for (const m of timedMoves) {
    const b = m.timeSpentSec < 5 ? buckets[0] : m.timeSpentSec <= 30 ? buckets[1] : buckets[2];
    b.moves += 1;
    b.cpSum += m.cpLoss;
    if (m.isBlunder) b.blunders += 1;
  }
  return buckets.map((b) => ({
    id: b.id,
    label: b.label,
    moves: b.moves,
    avgCpLoss: b.moves ? Math.round(b.cpSum / b.moves) : 0,
    blunders: b.blunders,
    blunderRate: b.moves ? Math.round((b.blunders / b.moves) * 100) : 0
  }));
}

function computeTiltSummary(games: BatchGameFinding[]): TiltSummary {
  const parseDateKey = (d: string): number | null => {
    const m = /^(\d{4})[.\-/](\d{1,2})[.\-/](\d{1,2})/.exec(d.trim());
    if (!m) return null;
    return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  };

  const dated = games
    .map((g) => ({ g, ts: parseDateKey(g.date) }))
    .filter((x): x is { g: BatchGameFinding; ts: number } => x.ts !== null)
    .sort((a, b) => a.ts - b.ts || a.g.gameIndex - b.g.gameIndex);

  const afterWin: number[] = [];
  const afterDraw: number[] = [];
  const afterLoss: number[] = [];

  for (let i = 1; i < dated.length; i++) {
    const prev = dated[i - 1].g;
    const cur = dated[i].g;
    if (prev.result === '1/2-1/2') afterDraw.push(cur.acpl);
    else if (prev.result === '0-1') afterLoss.push(cur.acpl);
    else if (prev.result === '1-0') afterWin.push(cur.acpl);
  }

  const avg = (arr: number[]) => (arr.length ? Math.round(arr.reduce((s, v) => s + v, 0) / arr.length) : null);
  const afterWinAcpl = avg(afterWin);
  const afterDrawAcpl = avg(afterDraw);
  const afterLossAcpl = avg(afterLoss);
  const baseline = afterWinAcpl ?? afterDrawAcpl;
  const tiltSpikeCp = afterLossAcpl !== null && baseline !== null ? afterLossAcpl - baseline : 0;

  return {
    datedGames: dated.length,
    afterWinAcpl,
    afterDrawAcpl,
    afterLossAcpl,
    afterLossGames: afterLoss.length,
    tiltSpikeCp,
    flagged: afterLoss.length >= 1 && tiltSpikeCp >= 18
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
  const turningPoints: BatchTurningPoint[] = [];
  const timedMoves: Array<{ timeSpentSec: number; cpLoss: number; isBlunder: boolean }> = [];
  const criticalBlitz: CriticalBlitzMoment[] = [];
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
    turningPoints.push(...detail.turningPoints);
    timedMoves.push(...detail.timedMoves);
    criticalBlitz.push(...detail.criticalBlitz);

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
  turningPoints.sort((a, b) => b.epLoss - a.epLoss);
  criticalBlitz.sort((a, b) => b.epLoss - a.epLoss);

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
    turningPoints: turningPoints.slice(0, 60),
    clockBuckets: buildClockBuckets(timedMoves),
    criticalBlitz: criticalBlitz.slice(0, 8),
    tilt: computeTiltSummary(games),
    games
  };
}

export function buildFsrsDeckFromTurningPoints(
  report: BatchAutopsyReport,
  deckName?: string
): { repertoire: Repertoire; addedCount: number } {
  const nowIso = new Date().toISOString();
  const repId = `rep_autopsy_${Date.now().toString(36)}`;
  const seen = new Set<string>();
  const cards: RepertoireCard[] = [];

  for (const tp of report.turningPoints ?? []) {
    if (!tp.bestSan || tp.bestSan === '—' || tp.bestSan === tp.playedSan) continue;
    const dedupKey = `${tp.fen}|${tp.bestSan}`;
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);

    cards.push({
      id: `card_${Date.now().toString(36)}_${cards.length}`,
      repertoireId: repId,
      side: tp.side,
      fen: tp.fen,
      transpKey: tp.transpKey,
      promptLine: [`${tp.gameTitle} · ply ${tp.ply} (played ${tp.playedSan})`],
      expectedSan: tp.bestSan,
      expectedSanDE: tp.bestSanDE,
      note: `Mistake drill (${tp.motif}): ${tp.playedSan} lost ${Math.round(tp.epLoss * 100)}% EP (${tp.cpLoss} cp). Find ${tp.bestSan}!`,
      tags: ['AUTOPSY', tp.motif],
      fsrs: createInitialFsrsState(nowIso)
    });
  }

  return {
    repertoire: {
      id: repId,
      name: deckName?.trim() || `Mistake Drills · ${report.label}`,
      side: cards[0]?.side ?? 'w',
      description: `Auto-generated from Batch Autopsy (${report.totalGames} games, avg ACPL ${report.avgAcpl}).`,
      createdAt: nowIso,
      updatedAt: nowIso,
      cards
    },
    addedCount: cards.length
  };
}
