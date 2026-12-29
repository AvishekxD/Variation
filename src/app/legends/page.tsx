import React from 'react';
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { SiteShell } from '@/components/site/SiteShell';
import { LEGEND_DOSSIERS } from '@/data/legends';

export const metadata: Metadata = {
  title: 'Legends & Strategies — Variation (Plygraph)',
  description:
    'Deep strategic dossiers on Mikhail Tal, Magnus Carlsen, and Bobby Fischer — mental models, decision rules, pawn structures, and interactive studio links.'
};

export default function LegendsIndexPage() {
  return (
    <SiteShell activeNav="legends">
      <section className="landing-dots w-full pb-16 pt-10">
        <div className="mx-auto max-w-[1280px] px-5 md:px-10">
          <div className="mb-12 max-w-[740px]">
            <span className="font-mono-num text-[10px] font-bold uppercase tracking-[0.2em]" style={{ color: 'var(--accent)' }}>
              GRANDMASTER THINKING MANUALS
            </span>
            <h1 className="mt-2 font-editorial italic text-[42px] leading-[1.06] sm:text-[56px]" style={{ color: 'var(--ink)' }}>
              Legends &amp; full strategies.
            </h1>
            <p className="mt-3 text-[15.5px] leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
              Study how the greatest champions think — decision rules, signature pawn structures, style profiles, and direct deep-links into Variation Studio.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {LEGEND_DOSSIERS.map((lg) => (
              <article
                key={lg.slug}
                className="group flex flex-col overflow-hidden rounded-2xl border transition hover:-translate-y-1"
                style={{ borderColor: 'var(--panel-border)', background: 'var(--panel-bg)', boxShadow: 'var(--card-shadow)' }}
              >
                <div className="relative h-[240px] w-full overflow-hidden bg-[#0E0E10]">
                  <Image
                    src={lg.image}
                    alt={`${lg.name} portrait`}
                    fill
                    sizes="(max-width: 768px) 100vw, 400px"
                    className="object-cover object-right transition-transform duration-700 group-hover:scale-[1.04]"
                  />
                  <div
                    className="absolute inset-0"
                    style={{ background: 'linear-gradient(180deg, rgba(9,9,11,0.12) 0%, rgba(9,9,11,0.45) 55%, rgba(9,9,11,0.92) 100%)' }}
                  />
                  <div className="absolute inset-x-0 bottom-0 p-5 text-white">
                    <span className="font-mono-num text-[10px] font-bold tracking-[0.14em]" style={{ color: lg.accentDark }}>
                      {lg.elo} · {lg.tag}
                    </span>
                    <h2 className="mt-0.5 font-editorial italic text-[30px] leading-tight">{lg.name}</h2>
                    <p className="text-[12px] text-zinc-300">{lg.era}</p>
                  </div>
                </div>

                <div className="flex flex-1 flex-col gap-3 p-5">
                  <p className="text-[13.5px] leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                    {lg.summary}
                  </p>
                  <div className="mt-auto flex flex-wrap items-center gap-2 pt-3 border-t" style={{ borderColor: 'var(--panel-border)' }}>
                    <Link
                      href={`/legends/${lg.slug}`}
                      className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-[12.5px] font-semibold"
                      style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                    >
                      Read Strategy <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                    <Link
                      href={`/studio?mind=${lg.botId}`}
                      className="inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-[12px] font-medium"
                      style={{ borderColor: 'var(--panel-border-strong)', color: 'var(--ink)' }}
                    >
                      Play Mind
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Style Comparison Matrix */}
      <section className="mx-auto max-w-[1280px] px-5 pt-14 md:px-10">
        <h2 className="mb-5 font-editorial italic text-[30px]" style={{ color: 'var(--ink)' }}>
          Strategic style comparison
        </h2>
        <div className="overflow-x-auto rounded-2xl border" style={{ borderColor: 'var(--panel-border)', background: 'var(--panel-bg)' }}>
          <table className="w-full min-w-[600px] text-left font-mono-num text-[12px]">
            <thead>
              <tr className="border-b opacity-65 text-[10px] uppercase tracking-[0.12em]" style={{ borderColor: 'var(--panel-border)' }}>
                <th className="px-5 py-3">Dimension</th>
                {LEGEND_DOSSIERS.map((lg) => (
                  <th key={lg.slug} className="px-4 py-3 text-center">{lg.name}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {LEGEND_DOSSIERS[0].metrics.map((m, mi) => (
                <tr key={m.label} className="border-b last:border-b-0" style={{ borderColor: 'var(--panel-border)' }}>
                  <td className="px-5 py-3 font-semibold" style={{ color: 'var(--ink)' }}>{m.label}</td>
                  {LEGEND_DOSSIERS.map((lg) => (
                    <td key={lg.slug} className="px-4 py-3 text-center font-bold" style={{ color: 'var(--accent)' }}>
                      {lg.metrics[mi].value}%
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </SiteShell>
  );
}
