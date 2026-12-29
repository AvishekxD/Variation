'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { SiteShell } from '@/components/site/SiteShell';
import { collectMainlineNodes, countPgnNodes, formatClock, parsePgnGame, splitMultiPgn } from '@/engine/pgnTree';

const SAMPLE_PGN = `[Event "Opera Game Demo"]
[White "Morphy"]
[Black "Allies"]
[ECO "C41"]
[Result "1-0"]

1. e4 {[%clk 0:15:00]} 1... e5 {[%clk 0:14:58]} 2. Nf3 d6 3. d4 Bg4 (3... exd4 4. Nxd4 Nf6) 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 {[%clk 0:09:42]} 10... cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ {[%clk 0:00:52]} 16... Nxb8 17. Rd8# 1-0`;

export function PgnCheckerClient() {
  const [pgn, setPgn] = useState(SAMPLE_PGN);

  const summary = useMemo(() => {
    const chunks = splitMultiPgn(pgn);
    if (!chunks.length) return null;
    const game = parsePgnGame(chunks[0], 'chk_0');
    const nodes = collectMainlineNodes(game.root);
    const counts = countPgnNodes(game.root);
    const clocks = nodes.filter((n) => n.clkSec !== null).map((n) => ({ ply: n.ply, san: n.sanEN, clk: formatClock(n.clkSec ?? 0) }));
    return {
      gameCount: chunks.length,
      white: game.headers.White ?? 'White',
      black: game.headers.Black ?? 'Black',
      eco: game.headers.ECO ?? '—',
      result: game.result || '*',
      plies: nodes.length,
      totalNodes: counts.total,
      variations: counts.variations,
      nodes,
      clocks
    };
  }, [pgn]);

  return (
    <SiteShell>
      <section className="mx-auto max-w-[1080px] px-5 pt-8 md:px-10">
        <div className="mb-8 max-w-[720px]">
          <span className="font-mono-num text-[10px] font-bold uppercase tracking-[0.2em]" style={{ color: 'var(--accent)' }}>
            FREE MICRO-TOOL · 100% LOCAL
          </span>
          <h1 className="mt-2 font-editorial italic text-[40px] leading-tight sm:text-[52px]" style={{ color: 'var(--ink)' }}>
            PGN Tree &amp; Clock Checker.
          </h1>
          <p className="mt-2 text-[15px]" style={{ color: 'var(--ink-soft)' }}>
            Paste any PGN to inspect headers, nested variation count, embedded `[%clk]` timestamps, and move list — zero uploads required.
          </p>
        </div>

        <div className="flex flex-col gap-5">
          <div className="rounded-2xl border p-5" style={{ borderColor: 'var(--panel-border)', background: 'var(--panel-bg)' }}>
            <textarea
              rows={6}
              value={pgn}
              onChange={(e) => setPgn(e.target.value)}
              placeholder="Paste single or multi-game PGN here…"
              className="w-full rounded-xl border bg-transparent p-3 font-mono-num text-[12px] outline-none"
              style={{ borderColor: 'var(--panel-border-strong)', color: 'var(--ink)' }}
            />
          </div>

          {summary && (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 font-mono-num">
                {[
                  ['GAMES DETECTED', String(summary.gameCount)],
                  ['MATCH', `${summary.white} vs ${summary.black}`],
                  ['NODES / VARS', `${summary.totalNodes} / ${summary.variations}`],
                  ['ECO / RESULT', `${summary.eco} · ${summary.result}`]
                ].map(([k, v]) => (
                  <div key={k} className="rounded-2xl border p-4" style={{ borderColor: 'var(--panel-border)', background: 'var(--panel-bg)' }}>
                    <div className="text-[9px] uppercase opacity-65">{k}</div>
                    <div className="mt-1 truncate text-[14px] font-bold" style={{ color: 'var(--ink)' }}>{v}</div>
                  </div>
                ))}
              </div>

              <div className="rounded-2xl border p-5" style={{ borderColor: 'var(--panel-border)', background: 'var(--panel-bg)' }}>
                <div className="mb-3 font-mono-num text-[10px] font-bold uppercase tracking-[0.14em]" style={{ color: 'var(--accent)' }}>
                  Mainline Preview ({summary.plies} plies)
                </div>
                <div className="flex flex-wrap gap-1.5 font-mono-num text-[11px]">
                  {summary.nodes.map((n) => (
                    <span key={n.id} className="rounded-md border px-2 py-1" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)', color: 'var(--ink)' }}>
                      {n.ply % 2 === 1 ? `${Math.ceil(n.ply / 2)}. ` : ''}{n.sanEN}
                      {n.clkSec !== null && <span className="ml-1 opacity-60 text-[9.5px]">{formatClock(n.clkSec)}</span>}
                    </span>
                  ))}
                </div>
                <div className="mt-5 flex justify-end">
                  <Link
                    href="/studio?lab=pgn"
                    className="inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-[13px] font-semibold"
                    style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                  >
                    Open Full PGN Tree Studio <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            </>
          )}
        </div>
      </section>
    </SiteShell>
  );
}
