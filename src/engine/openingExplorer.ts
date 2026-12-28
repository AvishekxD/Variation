import { stateToFEN } from '@/engine/chessEngine';
import { collectMainlineNodes, parsePgnGame, splitMultiPgn } from '@/engine/pgnTree';
import type {
  ExplorerMoveStat,
  ExplorerPositionStats,
  PgnSummary
} from '@/types/chess';

interface MoveBucket {
  sanEN: string;
  sanDE: string;
  nextFen: string;
  games: number;
  wins: number;
  draws: number;
  losses: number;
  timeSum: number;
  timeCount: number;
  lastDate: string;
  sampleGameTitle: string;
}

interface PositionBucket {
  fen: string;
  totalGames: number;
  wins: number;
  draws: number;
  losses: number;
  moves: Map<string, MoveBucket>;
}

export type PersonalExplorerIndex = Map<string, PositionBucket>;

export function normalizeExplorerFen(fen: string): string {
  const parts = fen.trim().split(/\s+/);
  return parts.slice(0, 4).join(' ');
}

export function buildPersonalExplorerIndex(rawPgns: string[], maxGames = 150): PersonalExplorerIndex {
  const index: PersonalExplorerIndex = new Map();
  let gameCount = 0;

  for (const raw of rawPgns) {
    const chunks = splitMultiPgn(raw);
    for (const chunk of chunks) {
      if (gameCount >= maxGames) return index;
      const game = parsePgnGame(chunk, `exp_${gameCount}`);
      const nodes = collectMainlineNodes(game.root);
      if (nodes.length < 2) continue;
      gameCount += 1;

      const result = game.result || '*';
      const date = game.headers.Date ?? '—';
      const title = `${game.headers.White ?? 'White'} vs ${game.headers.Black ?? 'Black'}`;
      const lastClk: { w: number | null; b: number | null } = { w: null, b: null };

      for (const node of nodes) {
        if (!node.move || !node.prevState) continue;
        const side = node.prevState.turn;
        const fen = stateToFEN(node.prevState);
        const key = normalizeExplorerFen(fen);
        const nextFen = stateToFEN(node.state);

        let timeSpent: number | null = null;
        if (node.clkSec !== null) {
          const prevClk = lastClk[side];
          if (prevClk !== null && prevClk >= node.clkSec) {
            timeSpent = Math.round(prevClk - node.clkSec);
          }
          lastClk[side] = node.clkSec;
        }

        let pos = index.get(key);
        if (!pos) {
          pos = { fen, totalGames: 0, wins: 0, draws: 0, losses: 0, moves: new Map() };
          index.set(key, pos);
        }

        pos.totalGames += 1;
        const isWin = (result === '1-0' && side === 'w') || (result === '0-1' && side === 'b');
        const isLoss = (result === '0-1' && side === 'w') || (result === '1-0' && side === 'b');
        const isDraw = result === '1/2-1/2';

        if (isWin) pos.wins += 1;
        else if (isDraw) pos.draws += 1;
        else if (isLoss) pos.losses += 1;

        let mv = pos.moves.get(node.sanEN);
        if (!mv) {
          mv = {
            sanEN: node.sanEN,
            sanDE: node.sanDE,
            nextFen,
            games: 0,
            wins: 0,
            draws: 0,
            losses: 0,
            timeSum: 0,
            timeCount: 0,
            lastDate: date,
            sampleGameTitle: title
          };
          pos.moves.set(node.sanEN, mv);
        }
        mv.games += 1;
        if (isWin) mv.wins += 1;
        else if (isDraw) mv.draws += 1;
        else if (isLoss) mv.losses += 1;
        if (timeSpent !== null) {
          mv.timeSum += timeSpent;
          mv.timeCount += 1;
        }
        if (date !== '—' && (mv.lastDate === '—' || date > mv.lastDate)) {
          mv.lastDate = date;
          mv.sampleGameTitle = title;
        }
      }
    }
  }
  return index;
}

export function buildExplorerIndexFromLibrary(library: PgnSummary[]): PersonalExplorerIndex {
  return buildPersonalExplorerIndex(library.map((s) => s.rawPgn));
}

export function queryPersonalExplorer(
  index: PersonalExplorerIndex,
  fen: string
): ExplorerPositionStats {
  const normKey = normalizeExplorerFen(fen);
  const pos = index.get(normKey);
  if (!pos) {
    return { fen, normKey, totalGames: 0, wins: 0, draws: 0, losses: 0, moves: [] };
  }

  const moves: ExplorerMoveStat[] = Array.from(pos.moves.values())
    .map((m) => ({
      sanEN: m.sanEN,
      sanDE: m.sanDE,
      nextFen: m.nextFen,
      games: m.games,
      wins: m.wins,
      draws: m.draws,
      losses: m.losses,
      scorePct: m.games ? Math.round(((m.wins + m.draws * 0.5) / m.games) * 100) : 0,
      avgTimeSec: m.timeCount ? Math.round(m.timeSum / m.timeCount) : null,
      lastDate: m.lastDate,
      sampleGameTitle: m.sampleGameTitle
    }))
    .sort((a, b) => b.games - a.games || b.scorePct - a.scorePct);

  return {
    fen: pos.fen,
    normKey,
    totalGames: pos.totalGames,
    wins: pos.wins,
    draws: pos.draws,
    losses: pos.losses,
    moves
  };
}
