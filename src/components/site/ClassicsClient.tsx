'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Search } from 'lucide-react';
import { SiteShell } from '@/components/site/SiteShell';
import { GM_THEATER_GAMES } from '@/data/gmTheater';

export function ClassicsClient() {
  const [theme, setTheme] = useState('All');
  const [query, setQuery] = useState('');

  const themes = useMemo(() => {
    const s = new Set<string>(['All']);
    GM_THEATER_GAMES.forEach((g) => g.themes.forEach((t) => s.add(t)));
    return Array.from(s);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return GM_THEATER_GAMES.filter((g) => {
      const okTheme = theme === 'All' || g.themes.includes(theme);
      const okQuery =
        !q ||
        g.title.toLowerCase().includes(q) ||
        g.players.toLowerCase().includes(q) ||
        g.event.toLowerCase().includes(q) ||
        g.themes.some((t) => t.toLowerCase().includes(q));
      return okTheme && okQuery;
    });
  }, [theme, query]);

  return (
    <SiteShell activeNav="classics">
      <section className="mx-auto max-w-[1280px] px-5 pt-8 md:px-10">
        <div className="mb-10 max-w-[740px]">
          <span className="font-mono-num text-[10px] font-bold uppercase tracking-[0.2em]" style={{ color: 'var(--accent)' }}>
            EXECUTION THEATER INDEX · {GM_THEATER_GAMES.length} VERIFIED STUDIES
          </span>
          <h1 className="mt-2 font-editorial italic text-[42px] leading-[1.06] sm:text-[56px]" style={{ color: 'var(--ink)' }}>
            Grandmaster Classics.
          </h1>
          <p className="mt-3 text-[15.5px] leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
            Filter timeless sacrifices, mating nets, and endgame squeezes by motif, then jump directly into Variation Studio to step through every move with live decision prompts.
          </p>
        </div>

        {/* Filters */}
        <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {themes.map((t) => {
              const active = theme === t;
              return (
                <button
                  key={t}
                  onClick={() => setTheme(t)}
                  className="rounded-full border px-3.5 py-1.5 font-mono-num text-[10.5px] font-semibold cursor-pointer transition-colors"
                  style={
                    active
                      ? { background: 'var(--accent)', borderColor: 'var(--accent)', color: 'var(--accent-ink)' }
                      : { background: 'var(--panel-bg)', borderColor: 'var(--panel-border)', color: 'var(--ink-soft)' }
                  }
                >
                  {t}
                </button>
              );
            })}
          </div>
          <div className="relative min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 opacity-55" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search game, player, motif…"
              className="w-full rounded-xl border py-2 pl-9 pr-3 text-[13px] outline-none"
              style={{ borderColor: 'var(--panel-border)', background: 'var(--panel-bg)', color: 'var(--ink)' }}
            />
          </div>
        </div>

        {/* Cards */}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((g) => (
            <article
              key={g.id}
              className="flex flex-col rounded-2xl border p-5 transition hover:-translate-y-0.5"
              style={{ borderColor: 'var(--panel-border)', background: 'var(--panel-bg)', boxShadow: 'var(--card-shadow)' }}
            >
              <div className="flex items-center justify-between font-mono-num text-[9.5px]">
                <span className="font-bold uppercase" style={{ color: 'var(--accent)' }}>{g.themes[0]}</span>
                <span style={{ color: 'var(--ink-muted)' }}>{g.year} · {g.moves.length} plies</span>
              </div>
              <h2 className="mt-1.5 font-editorial italic text-[24px] leading-tight" style={{ color: 'var(--ink)' }}>
                {g.title}
              </h2>
              <p className="mt-1 text-[12.5px]" style={{ color: 'var(--ink-soft)' }}>{g.players}</p>
              <div className="mt-3 flex flex-wrap gap-1">
                {g.themes.map((t) => (
                  <span
                    key={t}
                    className="rounded-full border px-2 py-0.5 font-mono-num text-[8.5px]"
                    style={{ borderColor: 'var(--panel-border)', color: 'var(--ink-muted)' }}
                  >
                    {t}
                  </span>
                ))}
              </div>
              <div className="mt-3 rounded-lg border px-2.5 py-2 font-mono-num text-[9.5px] opacity-85" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)', color: 'var(--ink-soft)' }}>
                {g.moves.slice(0, 8).join(' ')}{g.moves.length > 8 ? ' …' : ''}
              </div>
              <Link
                href={`/studio?gm=${g.id}`}
                className="mt-auto pt-4 inline-flex items-center gap-1.5 font-mono-num text-[11px] font-bold"
                style={{ color: 'var(--accent)' }}
              >
                Step Through in Studio <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </article>
          ))}
        </div>

        {filtered.length === 0 && (
          <div className="py-16 text-center font-mono-num text-[12px]" style={{ color: 'var(--ink-muted)' }}>
            No classics match &ldquo;{query}&rdquo; in {theme}.
          </div>
        )}
      </section>
    </SiteShell>
  );
}
