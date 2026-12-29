'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CloudDownload, Download, Target } from 'lucide-react';
import { SiteShell } from '@/components/site/SiteShell';
import { fetchPublicGames } from '@/engine/gameFetcher';
import { buildOpponentDossier, buildOpponentDossierHtml } from '@/engine/opponentDossier';
import type { GameFetchPlatform, OpponentDossier } from '@/types/chess';

export function OpponentScoutClient() {
  const [platform, setPlatform] = useState<GameFetchPlatform>('lichess');
  const [username, setUsername] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [dossier, setDossier] = useState<OpponentDossier | null>(null);

  const runScout = async () => {
    setError('');
    setLoading(true);
    try {
      const res = await fetchPublicGames(platform, username, 20);
      setDossier(buildOpponentDossier(res.username, res.pgn));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch games.');
    } finally {
      setLoading(false);
    }
  };

  const downloadHtml = () => {
    if (!dossier) return;
    const html = buildOpponentDossierHtml(dossier);
    const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `prep-dossier-${dossier.player.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.html`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  return (
    <SiteShell>
      <section className="landing-dots w-full pb-14 pt-8">
        <div className="mx-auto max-w-[1040px] px-5 md:px-10">
          <div className="mb-8 max-w-[740px]">
            <span className="font-mono-num text-[10px] font-bold uppercase tracking-[0.2em]" style={{ color: 'var(--accent)' }}>
              FREE MICRO-TOOL · ZERO API KEYS
            </span>
            <h1 className="mt-2 font-editorial italic text-[40px] leading-tight sm:text-[52px]" style={{ color: 'var(--ink)' }}>
              Opponent Scout.
            </h1>
            <p className="mt-2 text-[15px]" style={{ color: 'var(--ink-soft)' }}>
              Enter any public Lichess or Chess.com username to generate an instant opening profile, spot their weakest line, and export a 1-page printable A4 prep sheet.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border p-4 font-mono-num text-[12px]" style={{ borderColor: 'var(--panel-border)', background: 'var(--panel-bg)' }}>
            <select
              value={platform}
              onChange={(e) => setPlatform(e.target.value as GameFetchPlatform)}
              className="rounded-xl border bg-transparent px-3 py-2.5 outline-none"
              style={{ borderColor: 'var(--panel-border-strong)', color: 'var(--ink)' }}
            >
              <option value="lichess">Lichess</option>
              <option value="chesscom">Chess.com</option>
            </select>
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') runScout(); }}
              placeholder="Enter username (e.g. DrNykterstein)"
              className="flex-1 min-w-[200px] rounded-xl border bg-transparent px-3.5 py-2.5 outline-none"
              style={{ borderColor: 'var(--panel-border-strong)', color: 'var(--ink)' }}
            />
            <button
              onClick={runScout}
              disabled={loading || !username.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 font-semibold cursor-pointer disabled:opacity-45"
              style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
            >
              <CloudDownload className="h-4 w-4" />
              {loading ? 'Scouting…' : 'Scout Player'}
            </button>
          </div>

          {error && (
            <div className="mt-4 rounded-xl border p-3.5 font-mono-num text-[12px]" style={{ borderColor: 'var(--diff-yours)', background: 'var(--diff-yours-soft)', color: 'var(--diff-yours)' }}>
              {error}
            </div>
          )}

          {dossier && (
            <div className="mt-6 space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 font-mono-num">
                <div className="rounded-2xl border p-4" style={{ borderColor: 'var(--panel-border)', background: 'var(--panel-bg)' }}>
                  <div className="text-[9px] opacity-65">GAMES</div>
                  <div className="mt-1 text-[20px] font-bold">{dossier.totalGames}</div>
                </div>
                <div className="rounded-2xl border p-4" style={{ borderColor: 'var(--panel-border)', background: 'var(--panel-bg)' }}>
                  <div className="text-[9px] opacity-65">W / D / L</div>
                  <div className="mt-1 text-[16px] font-bold">{dossier.winPct}% / {dossier.drawPct}% / {dossier.lossPct}%</div>
                </div>
                <div className="rounded-2xl border p-4" style={{ borderColor: 'var(--panel-border)', background: 'var(--panel-bg)' }}>
                  <div className="text-[9px] opacity-65">TIME TROUBLE ≤60S</div>
                  <div className="mt-1 text-[20px] font-bold">{dossier.timeTroubleRate}%</div>
                </div>
                <div className="rounded-2xl border p-4 flex flex-col justify-between" style={{ borderColor: 'var(--accent)', background: 'var(--accent-soft)' }}>
                  <div className="text-[9px] font-bold" style={{ color: 'var(--accent)' }}>EXPORT</div>
                  <button onClick={downloadHtml} className="inline-flex items-center gap-1 font-bold text-[12px] cursor-pointer" style={{ color: 'var(--accent)' }}>
                    <Download className="h-3.5 w-3.5" /> A4 .HTML Sheet
                  </button>
                </div>
              </div>

              {dossier.weakestLine && (
                <div className="rounded-2xl border p-4 font-mono-num text-[12px] inline-flex w-full items-center gap-2" style={{ borderColor: 'var(--diff-best)', background: 'var(--diff-best-soft)', color: 'var(--diff-best)' }}>
                  <Target className="h-4 w-4 shrink-0" />
                  <span><strong>Primary Target:</strong> As <strong>{dossier.weakestLine.side}</strong> vs <strong>{dossier.weakestLine.line}</strong> ({dossier.weakestLine.scorePct}% across {dossier.weakestLine.games} game(s)).</span>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 font-mono-num text-[11.5px]">
                {([['Top as White', dossier.topAsWhite], ['Top as Black', dossier.topAsBlack]] as const).map(([label, list]) => (
                  <div key={label} className="rounded-2xl border p-5" style={{ borderColor: 'var(--panel-border)', background: 'var(--panel-bg)' }}>
                    <div className="mb-3 text-[10px] font-bold uppercase tracking-[0.14em]" style={{ color: 'var(--accent)' }}>{label}</div>
                    {list.length === 0 ? <div className="opacity-55">No games found</div> : list.map((r) => (
                      <div key={r.line} className="flex items-center justify-between gap-2 border-b py-2 last:border-b-0" style={{ borderColor: 'var(--panel-border)' }}>
                        <span className="truncate"><strong>{r.eco}</strong> {r.line}</span>
                        <span className="shrink-0 font-bold">{r.games}× · {r.scorePct}%</span>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="mt-8 flex justify-center">
            <Link href="/studio?lab=dossier" className="inline-flex items-center gap-1.5 font-mono-num text-[11.5px] font-bold" style={{ color: 'var(--accent)' }}>
              Open Full Opponent Dossier inside Studio <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>
    </SiteShell>
  );
}
