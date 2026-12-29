import React from 'react';
import type { Metadata } from 'next';
import { SiteShell } from '@/components/site/SiteShell';

export const metadata: Metadata = {
  title: 'Changelog — Variation (Plygraph)',
  description:
    'Release history of Variation (Plygraph) from initial archival prototype v0.1.0 to v1.5.0.'
};

const RELEASES = [
  {
    version: '1.5.0',
    date: '2026-12-29',
    title: 'Tier 1 Content Pages & Studio Deep-Links',
    bullets: [
      'Added /legends and pre-rendered strategic dossiers (/legends/tal, /legends/carlsen, /legends/fischer).',
      'Added /classics exposing all 18 verified Grandmaster studies with search and motif filters.',
      'Added /structures with 13 pawn-skeleton SVG blueprints and linked GM studies.',
      'Added static-safe URL query deep-linking inside /studio (?gm=, ?mind=, ?lab=).'
    ]
  },
  {
    version: '1.4.0',
    date: '2026-12-28',
    title: 'Phase 3: Pro Hub, Curated Packs & Coach Hub',
    bullets: [
      'Added 4 curated opening, endgame, and tactical packs installable directly into FSRS.',
      'Added full versioned IndexedDB workspace snapshot backup and restore (.json).',
      'Added Coach Hub with Quiz Player, Homework Builder, and Student Dashboard.',
      'Expanded the LAB dropdown to 14 local-first suites.'
    ]
  },
  {
    version: '1.3.0',
    date: '2026-12-28',
    title: 'Phase 2: Repertoire Audit, Practicality, Dossier & Online Import',
    bullets: [
      'Added Repertoire Conflict & Move-Order Safety Auditor with 0–100 Health Score.',
      'Added Practicality / Human-Move Scoreboard (Safety × Complexity × Theory Burden).',
      'Added Opponent Prep Dossier generator with 1-page printable A4 .HTML export.',
      'Added zero-key read-only Chess.com & Lichess public game fetcher.'
    ]
  },
  {
    version: '1.2.0',
    date: '2026-12-28',
    title: 'Phase 1: FSRS Mistake Pipeline, Personal Explorer & Stockfish Bridge',
    bullets: [
      'Added one-click Batch Autopsy → FSRS Mistake Drill Deck creation.',
      'Added Clock vs Accuracy Buckets, Critical-Moment Blitzing, and Session / Tilt Radar.',
      'Added Personal Opening Explorer aggregating IndexedDB PGN libraries by FEN.',
      'Added optional local Stockfish WASM Web Worker bridge with graceful fallback.'
    ]
  },
  {
    version: '1.1.0',
    date: '2026-12-28',
    title: 'Variation Landing Page, Artworks & Pure White Green Day Mode',
    bullets: [
      'Rebranded to Variation (Plygraph) and moved the studio workspace to /studio.',
      'Built editorial landing page with Framer Motion, vector Staunton hero preview, and bespoke Execution Theater artworks.',
      'Added pure white #FFFFFF Day Mode with forest/emerald green detailing (#047857) and selective dotted sections.'
    ]
  },
  {
    version: '1.0.0',
    date: '2026-12-26',
    title: 'Production Modular Architecture & Deep Audit Fixes',
    bullets: [
      'Modularized into strict TypeScript across src/{app,types,config,data,engine,lib,components}.',
      'Added 18 GM classics, 7 tactical lenses, Whiteboard telestrator, 60fps comet laser, and SVG/4K PNG/A4 exports.'
    ]
  }
] as const;

export default function ChangelogPage() {
  return (
    <SiteShell>
      <section className="mx-auto max-w-[920px] px-5 pt-8 md:px-10">
        <div className="mb-12">
          <span className="font-mono-num text-[10px] font-bold uppercase tracking-[0.2em]" style={{ color: 'var(--accent)' }}>
            RELEASE TIMELINE
          </span>
          <h1 className="mt-2 font-editorial italic text-[42px] leading-[1.06] sm:text-[56px]" style={{ color: 'var(--ink)' }}>
            Changelog.
          </h1>
          <p className="mt-3 text-[15.5px]" style={{ color: 'var(--ink-soft)' }}>
            Every milestone shipped toward a fast, local-first mastery studio for serious chess players.
          </p>
        </div>

        <div className="relative space-y-6 border-l pl-6" style={{ borderColor: 'var(--panel-border)' }}>
          {RELEASES.map((rel) => (
            <article
              key={rel.version}
              className="relative rounded-2xl border p-5"
              style={{ borderColor: 'var(--panel-border)', background: 'var(--panel-bg)' }}
            >
              <span
                aria-hidden="true"
                className="absolute -left-[31px] top-6 h-2.5 w-2.5 rounded-full border-2"
                style={{ background: 'var(--accent)', borderColor: 'var(--bg-page)' }}
              />
              <div className="flex flex-wrap items-center gap-2 font-mono-num text-[10px]">
                <span className="rounded-full px-2.5 py-0.5 font-bold" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>
                  v{rel.version}
                </span>
                <span style={{ color: 'var(--ink-muted)' }}>{rel.date}</span>
              </div>
              <h2 className="mt-2 font-editorial italic text-[24px] leading-tight" style={{ color: 'var(--ink)' }}>
                {rel.title}
              </h2>
              <ul className="mt-3 space-y-1.5 text-[13.5px] leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                {rel.bullets.map((b) => (
                  <li key={b} className="flex gap-2">
                    <span style={{ color: 'var(--accent)' }}>•</span>
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>
    </SiteShell>
  );
}
