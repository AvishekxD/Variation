import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Activity, ArrowRight, Brain, FolderKanban, Target } from 'lucide-react';
import { SiteShell } from '@/components/site/SiteShell';

export const metadata: Metadata = {
  title: 'Study Guides & Training Systems — Variation (Plygraph)',
  description:
    'Actionable chess improvement systems: the Kotov calculation method, game autopsy diagnostics, FSRS repertoire drilling, and tournament opponent scouting.'
};

const GUIDES = [
  {
    id: 'kotov',
    kicker: 'CALCULATION · 01',
    title: 'The Kotov Calculation Method',
    icon: Brain,
    summary: 'Stop jumping erratically between random lines. Separate candidate discovery from disciplined single-pass evaluation.',
    steps: [
      'List 2–4 candidate moves before calculating deeply (press K in Studio to pin them).',
      'Inspect forcing checks, captures, and threats first — never overlook the opponent’s sharpest reply.',
      'Calculate each branch once in Blindfold or Frozen mode, claim your eval, then grade against reality.',
      'Notice the exact ply where your mental tree diverged from the engine’s refutation.'
    ],
    ctaLabel: 'Open Calc Trainer',
    ctaHref: '/studio?lab=calc'
  },
  {
    id: 'autopsy',
    kicker: 'DIAGNOSTICS · 02',
    title: 'How to Run a Real Game Autopsy',
    icon: Activity,
    summary: 'Win/loss percentages hide why you plateau. Measure phase leaks, clock-to-blunder curves, and post-loss tilt instead.',
    steps: [
      'Import a 10–30 game PGN pack (or fetch directly from Chess.com / Lichess with zero keys).',
      'Check Clock vs Accuracy Buckets: are you blitzing critical moments in under 5 seconds?',
      'Read the Session / Tilt Radar to compare your ACPL after a win versus immediately after a loss.',
      'Click CREATE FSRS DRILL DECK to turn every major swing into a scheduled spaced-repetition card.'
    ],
    ctaLabel: 'Open Batch Autopsy',
    ctaHref: '/studio?lab=autopsy'
  },
  {
    id: 'fsrs',
    kicker: 'MEMORY · 03',
    title: 'FSRS Spaced Repetition for Openings',
    icon: FolderKanban,
    summary: 'Cramming long opening lines wastes hours. Review only the exact positions you are about to forget — and audit for contradictions.',
    steps: [
      'Keep your personal lines lean: store critical branch points, not move-1 to move-22 prose.',
      'Run the Repertoire Safety Audit regularly to catch contradicting moves on transposed FENs.',
      'Grade honestly with AGAIN / HARD / GOOD / EASY so stable lines stretch out to weeks or months.',
      'Blend your own autopsy blunders directly into your weekly FSRS queue.'
    ],
    ctaLabel: 'Open Repertoire & FSRS',
    ctaHref: '/studio?lab=rep'
  },
  {
    id: 'scouting',
    kicker: 'TOURNAMENT PREP · 04',
    title: 'Scouting an Opponent Before a Round',
    icon: Target,
    summary: 'Build a focused 1-page game plan in under 2 minutes without getting lost in massive database trees.',
    steps: [
      'Paste your opponent’s recent PGNs or pull their latest public games from Lichess / Chess.com.',
      'Identify their top 2 openings as White and Black plus their lowest-scoring Primary Target line.',
      'Check their time-trouble tendency (≤60s rate) — if high, favor complex, practical lines.',
      'Export the 1-page A4 Prep Dossier (.HTML) to review calmly before the round.'
    ],
    ctaLabel: 'Open Opponent Dossier',
    ctaHref: '/studio?lab=dossier'
  }
] as const;

export default function GuidesPage() {
  return (
    <SiteShell>
      <section className="landing-dots w-full pb-12 pt-8">
        <div className="mx-auto max-w-[1160px] px-5 md:px-10">
          <div className="mb-12 max-w-[740px]">
            <span className="font-mono-num text-[10px] font-bold uppercase tracking-[0.2em]" style={{ color: 'var(--accent)' }}>
              HIGH-SIGNAL TRAINING SYSTEMS
            </span>
            <h1 className="mt-2 font-editorial italic text-[42px] leading-[1.06] sm:text-[56px]" style={{ color: 'var(--ink)' }}>
              Study guides.
            </h1>
            <p className="mt-3 text-[15.5px] leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
              Four concise, repeatable training workflows engineered directly into Variation Studio — zero fluff, zero filler theory.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {GUIDES.map((g) => {
              const Icon = g.icon;
              return (
                <article
                  key={g.id}
                  className="flex flex-col rounded-2xl border p-6"
                  style={{ borderColor: 'var(--panel-border)', background: 'var(--panel-bg)', boxShadow: 'var(--card-shadow)' }}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono-num text-[9.5px] font-bold uppercase tracking-[0.16em]" style={{ color: 'var(--accent)' }}>
                      {g.kicker}
                    </span>
                    <Icon className="h-4 w-4 opacity-75" style={{ color: 'var(--accent)' }} />
                  </div>
                  <h2 className="mt-2 font-editorial italic text-[28px] leading-tight" style={{ color: 'var(--ink)' }}>
                    {g.title}
                  </h2>
                  <p className="mt-2 text-[13.5px] leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                    {g.summary}
                  </p>
                  <ol className="mt-4 space-y-2.5 text-[13px] leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                    {g.steps.map((step, idx) => (
                      <li key={step} className="flex gap-2.5">
                        <span className="font-mono-num text-[10px] font-bold shrink-0 pt-0.5" style={{ color: 'var(--accent)' }}>
                          0{idx + 1}
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                  <Link
                    href={g.ctaHref}
                    className="mt-auto pt-5 inline-flex items-center gap-1.5 font-mono-num text-[11px] font-bold"
                    style={{ color: 'var(--accent)' }}
                  >
                    {g.ctaLabel} <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </article>
              );
            })}
          </div>
        </div>
      </section>
    </SiteShell>
  );
}
