import type { GameFetchPlatform, GameFetchResult } from '@/types/chess';

// Pure read-only public API client for Lichess and Chess.com ($0, zero API keys).

export async function fetchPublicGames(
  platform: GameFetchPlatform,
  rawUsername: string,
  maxGames = 15
): Promise<GameFetchResult> {
  const username = rawUsername.trim();
  if (!username) throw new Error('Enter a username first.');
  const limit = Math.max(1, Math.min(50, Math.round(maxGames)));

  if (platform === 'lichess') {
    const url = `https://lichess.org/api/games/user/${encodeURIComponent(username)}?max=${limit}&clocks=true&evals=false&opening=true`;
    const res = await fetch(url, { headers: { Accept: 'application/x-chess-pgn' } });
    if (!res.ok) {
      throw new Error(`Lichess returned HTTP ${res.status} for "${username}".`);
    }
    const pgn = (await res.text()).trim();
    if (!pgn) throw new Error(`No public games found on Lichess for "${username}".`);
    const gameCount = (pgn.match(/\[Event\s+"/g) ?? []).length || 1;
    return { platform, username, gameCount, pgn };
  }

  // Chess.com public archives API
  const archRes = await fetch(`https://api.chess.com/pub/player/${encodeURIComponent(username.toLowerCase())}/games/archives`);
  if (!archRes.ok) {
    throw new Error(`Chess.com returned HTTP ${archRes.status} for "${username}".`);
  }
  const archData = (await archRes.json()) as { archives?: string[] };
  const archives = archData.archives ?? [];
  if (!archives.length) throw new Error(`No public Chess.com archives found for "${username}".`);

  const latestUrl = archives[archives.length - 1];
  const gamesRes = await fetch(latestUrl);
  if (!gamesRes.ok) {
    throw new Error(`Chess.com archive returned HTTP ${gamesRes.status}.`);
  }
  const gamesData = (await gamesRes.json()) as { games?: Array<{ pgn?: string }> };
  const pgns = (gamesData.games ?? [])
    .map((g) => g.pgn?.trim() ?? '')
    .filter(Boolean)
    .slice(-limit)
    .reverse();

  if (!pgns.length) throw new Error(`No recent PGN games found for "${username}" on Chess.com.`);
  return {
    platform,
    username,
    gameCount: pgns.length,
    pgn: pgns.join('\n\n')
  };
}
