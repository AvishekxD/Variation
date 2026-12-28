import { collectMainlineNodes, parsePgnGame, splitMultiPgn } from '@/engine/pgnTree';
import type { OpponentDossier, OpponentOpeningStat } from '@/types/chess';

interface OpeningBucket {
  line: string;
  eco: string;
  games: number;
  wins: number;
  draws: number;
  losses: number;
}

function formatLineKey(moves: string[]): string {
  const parts: string[] = [];
  for (let i = 0; i < Math.min(4, moves.length); i++) {
    if (i % 2 === 0) parts.push(`${Math.floor(i / 2) + 1}.${moves[i]}`);
    else parts.push(moves[i]);
  }
  return parts.join(' ');
}

function toSortedStats(map: Map<string, OpeningBucket>): OpponentOpeningStat[] {
  return Array.from(map.values())
    .map((b) => ({
      line: b.line,
      eco: b.eco,
      games: b.games,
      wins: b.wins,
      draws: b.draws,
      losses: b.losses,
      scorePct: b.games ? Math.round(((b.wins + b.draws * 0.5) / b.games) * 100) : 0
    }))
    .sort((a, b) => b.games - a.games || b.scorePct - a.scorePct)
    .slice(0, 6);
}

export function buildOpponentDossier(playerName: string, rawMultiPgn: string): OpponentDossier {
  const chunks = splitMultiPgn(rawMultiPgn).slice(0, 120);
  const query = playerName.trim().toLowerCase();

  let totalGames = 0;
  let whiteGames = 0;
  let blackGames = 0;
  let wins = 0;
  let draws = 0;
  let losses = 0;
  let timedGames = 0;
  let timeTroubleGames = 0;

  const whiteMap = new Map<string, OpeningBucket>();
  const blackMap = new Map<string, OpeningBucket>();

  chunks.forEach((chunk, idx) => {
    const game = parsePgnGame(chunk, `opp_${idx}`);
    const nodes = collectMainlineNodes(game.root);
    if (nodes.length < 2) return;

    const wName = (game.headers.White ?? '').toLowerCase();
    const bName = (game.headers.Black ?? '').toLowerCase();
    const asWhite = query ? wName.includes(query) : true;
    const asBlack = query ? bName.includes(query) : false;
    if (query && !asWhite && !asBlack) return;

    const side: 'w' | 'b' = asWhite ? 'w' : 'b';
    totalGames += 1;
    if (side === 'w') whiteGames += 1;
    else blackGames += 1;

    const res = game.result || '*';
    const isWin = (res === '1-0' && side === 'w') || (res === '0-1' && side === 'b');
    const isLoss = (res === '0-1' && side === 'w') || (res === '1-0' && side === 'b');
    const isDraw = res === '1/2-1/2';

    if (isWin) wins += 1;
    else if (isDraw) draws += 1;
    else if (isLoss) losses += 1;

    const hasClock = nodes.some((n) => n.clkSec !== null);
    if (hasClock) {
      timedGames += 1;
      const fellLow = nodes.some((n) => n.prevState?.turn === side && n.clkSec !== null && n.clkSec <= 60);
      if (fellLow) timeTroubleGames += 1;
    }

    const line = formatLineKey(nodes.slice(0, 4).map((n) => n.sanEN)) || 'Custom Position';
    const eco = game.headers.ECO ?? '—';
    const target = side === 'w' ? whiteMap : blackMap;
    const bucket = target.get(line) ?? { line, eco, games: 0, wins: 0, draws: 0, losses: 0 };
    bucket.games += 1;
    if (isWin) bucket.wins += 1;
    else if (isDraw) bucket.draws += 1;
    else if (isLoss) bucket.losses += 1;
    target.set(line, bucket);
  });

  const topAsWhite = toSortedStats(whiteMap);
  const topAsBlack = toSortedStats(blackMap);

  const candidates = [
    ...topAsWhite.map((s) => ({ side: 'White' as const, line: s.line, scorePct: s.scorePct, games: s.games })),
    ...topAsBlack.map((s) => ({ side: 'Black' as const, line: s.line, scorePct: s.scorePct, games: s.games }))
  ].sort((a, b) => a.scorePct - b.scorePct || b.games - a.games);

  return {
    player: playerName.trim() || 'Opponent',
    totalGames,
    whiteGames,
    blackGames,
    winPct: totalGames ? Math.round((wins / totalGames) * 100) : 0,
    drawPct: totalGames ? Math.round((draws / totalGames) * 100) : 0,
    lossPct: totalGames ? Math.round((losses / totalGames) * 100) : 0,
    topAsWhite,
    topAsBlack,
    weakestLine: candidates[0] ?? null,
    timeTroubleRate: timedGames ? Math.round((timeTroubleGames / timedGames) * 100) : 0,
    rawPgn: rawMultiPgn
  };
}

export function buildOpponentDossierHtml(dossier: OpponentDossier): string {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const renderRows = (rows: OpponentOpeningStat[]) =>
    rows.length
      ? rows
          .map(
            (r) =>
              `<tr><td><strong>${esc(r.eco)}</strong></td><td>${esc(r.line)}</td><td>${r.games}</td><td>${r.wins}-${r.draws}-${r.losses}</td><td><strong>${r.scorePct}%</strong></td></tr>`
          )
          .join('')
      : '<tr><td colspan="5">No games recorded</td></tr>';

  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Prep Dossier — ${esc(dossier.player)}</title>
<style>
  body{font-family:Georgia,serif;color:#111827;max-width:820px;margin:28px auto;padding:0 24px;line-height:1.5}
  h1{font-style:italic;margin:0 0 4px} .kicker{font-family:monospace;font-size:11px;letter-spacing:.14em;color:#047857;text-transform:uppercase}
  .grid{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:18px 0}
  .card{border:1px solid #d1d5db;border-radius:8px;padding:10px;font-family:monospace;font-size:12px}
  table{width:100%;border-collapse:collapse;font-family:monospace;font-size:12px;margin-top:8px}
  th,td{border-bottom:1px solid #e5e7eb;padding:7px 8px;text-align:left}
  .target{background:#ecfdf5;border:1px solid #047857;padding:12px;border-radius:8px;margin:16px 0;font-family:monospace;font-size:12px}
  @media print{body{margin:10mm}}
</style></head><body>
  <div class="kicker">Variation · Plygraph — Opponent Prep Dossier</div>
  <h1>${esc(dossier.player)}</h1>
  <div class="grid">
    <div class="card">GAMES<br><strong>${dossier.totalGames} (${dossier.whiteGames}W/${dossier.blackGames}B)</strong></div>
    <div class="card">WIN / DRAW / LOSS<br><strong>${dossier.winPct}% / ${dossier.drawPct}% / ${dossier.lossPct}%</strong></div>
    <div class="card">TIME TROUBLE ≤60S<br><strong>${dossier.timeTroubleRate}%</strong></div>
    <div class="card">GENERATED<br><strong>${new Date().toISOString().slice(0, 10)}</strong></div>
  </div>
  ${
    dossier.weakestLine
      ? `<div class="target"><strong>PRIMARY TARGET:</strong> As <strong>${dossier.weakestLine.side}</strong> vs <strong>${esc(dossier.weakestLine.line)}</strong> (${dossier.weakestLine.scorePct}% across ${dossier.weakestLine.games} game(s)).</div>`
      : ''
  }
  <h2>Top Openings as White</h2>
  <table><thead><tr><th>ECO</th><th>Line</th><th>Games</th><th>W-D-L</th><th>Score</th></tr></thead><tbody>${renderRows(dossier.topAsWhite)}</tbody></table>
  <h2 style="margin-top:22px">Top Openings as Black</h2>
  <table><thead><tr><th>ECO</th><th>Line</th><th>Games</th><th>W-D-L</th><th>Score</th></tr></thead><tbody>${renderRows(dossier.topAsBlack)}</tbody></table>
</body></html>`;
}
