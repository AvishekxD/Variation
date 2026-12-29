import React from 'react';
import type { Metadata } from 'next';
import { Lock, ShieldCheck } from 'lucide-react';
import { SiteShell } from '@/components/site/SiteShell';

export const metadata: Metadata = {
  title: 'Privacy & Local-First Guarantee — Variation (Plygraph)',
  description:
    'Variation stores all PGNs, repertoires, and analysis locally inside your browser IndexedDB with zero tracking, zero ads, and zero mandatory accounts.'
};

const PILLARS = [
  {
    title: '100% Local Browser Storage',
    body: 'Your PGN library, FSRS repertoires, Autopsy scans, batch reports, and custom print branding stay strictly inside your device’s IndexedDB. Nothing is uploaded to any Variation server.'
  },
  {
    title: 'Zero Telemetry & Zero Ads',
    body: 'We do not run behavioral analytics pixels, third-party ad networks, or session replay scripts. You can study private tournament preparation offline with confidence.'
  },
  {
    title: 'Optional Public API Imports',
    body: 'Only when you explicitly click FETCH in Import Online Games or Opponent Dossier does your browser send a direct read-only request to the public Chess.com or Lichess API for the username you entered.'
  },
  {
    title: 'Full File Portability & Deletion',
    body: 'Export your entire workspace anytime as .json, .pgn, .svg, 4K .png, .webm, or A4 .html — or clear everything instantly by clearing site data in your browser.'
  }
] as const;

export default function PrivacyPage() {
  return (
    <SiteShell>
      <section className="mx-auto max-w-[920px] px-5 pt-8 md:px-10">
        <div className="mb-10">
          <span
            className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono-num text-[9.5px] font-bold uppercase tracking-[0.16em]"
            style={{ borderColor: 'var(--accent)', background: 'var(--accent-soft)', color: 'var(--accent)' }}
          >
            <Lock className="h-3 w-3" /> PRIVATE BY ARCHITECTURE
          </span>
          <h1 className="mt-4 font-editorial italic text-[42px] leading-[1.06] sm:text-[56px]" style={{ color: 'var(--ink)' }}>
            Privacy policy.
          </h1>
          <p className="mt-3 text-[15.5px] leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
            Last updated: December 29, 2026. Variation (Plygraph) is designed as a static, local-first application — we cannot see or sell your chess data because we never collect it.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {PILLARS.map((pl) => (
            <article
              key={pl.title}
              className="rounded-2xl border p-6"
              style={{ borderColor: 'var(--panel-border)', background: 'var(--panel-bg)' }}
            >
              <div className="mb-2 inline-flex items-center gap-2 text-[15px] font-semibold" style={{ color: 'var(--ink)' }}>
                <ShieldCheck className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
                {pl.title}
              </div>
              <p className="text-[13.5px] leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                {pl.body}
              </p>
            </article>
          ))}
        </div>

        <div className="mt-8 rounded-2xl border p-6 text-[13.5px] leading-relaxed" style={{ borderColor: 'var(--panel-border)', background: 'var(--panel-bg)', color: 'var(--ink-soft)' }}>
          <strong style={{ color: 'var(--ink)' }}>Future optional cloud plans (Pro / Coach):</strong> If you choose to opt into cloud sync or hosted coach lessons in the future, encrypted sync terms and explicit opt-in consent will be presented before any data ever leaves your device.
        </div>
      </section>
    </SiteShell>
  );
}
