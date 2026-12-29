'use client';

import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, BookOpen, Compass, Layers } from 'lucide-react';
import { SiteShell } from '@/components/site/SiteShell';
import type { LegendDossier } from '@/data/legends';

export function LegendDossierClient({ legend }: { legend: LegendDossier }) {
  return (
    <SiteShell activeNav="legends">
      <section className="landing-dots w-full pb-12 pt-6">
        <div className="mx-auto max-w-[1160px] px-5 md:px-10">
          <Link
            href="/legends"
            className="mb-6 inline-flex items-center gap-1.5 font-mono-num text-[11px] font-semibold opacity-75 hover:opacity-100"
            style={{ color: 'var(--ink-soft)' }}
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Legends
          </Link>

          <div
            className="grid grid-cols-1 gap-8 overflow-hidden rounded-3xl border p-6 md:grid-cols-[1.1fr_0.9fr] md:p-8"
            style={{ borderColor: 'var(--panel-border)', background: 'var(--panel-bg)', boxShadow: 'var(--card-shadow)' }}
          >
            <div className="flex flex-col justify-center gap-4">
              <span className="font-mono-num text-[10px] font-bold uppercase tracking-[0.18em]" style={{ color: 'var(--accent)' }}>
                {legend.elo} · {legend.tag}
              </span>
              <h1 className="font-editorial italic text-[44px] leading-[1.04] sm:text-[58px]" style={{ color: 'var(--ink)' }}>
                {legend.name}
              </h1>
              <div className="font-mono-num text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                {legend.nickname} · {legend.era}
              </div>
              <blockquote
                className="border-l-2 pl-4 font-editorial italic text-[18px] leading-relaxed"
                style={{ borderColor: 'var(--accent)', color: 'var(--ink-soft)' }}
              >
                &ldquo;{legend.quote}&rdquo;
              </blockquote>
              <div className="mt-2 flex flex-wrap gap-3">
                <Link
                  href={`/studio?mind=${legend.botId}`}
                  className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-[13.5px] font-semibold"
                  style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                >
                  Compare as {legend.name.split(' ')[1]} in Studio <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/classics"
                  className="inline-flex items-center gap-1.5 rounded-xl border px-4 py-2.5 text-[13px] font-medium"
                  style={{ borderColor: 'var(--panel-border-strong)', color: 'var(--ink)' }}
                >
                  Browse 18 Classics
                </Link>
              </div>
            </div>

            <div className="relative min-h-[300px] overflow-hidden rounded-2xl bg-[#0E0E10]">
              <Image
                src={legend.image}
                alt={`${legend.name} editorial portrait`}
                fill
                sizes="(max-width: 768px) 100vw, 480px"
                className="object-cover object-center"
              />
              <div
                className="absolute inset-x-0 bottom-0 flex items-baseline justify-between p-5 text-white"
                style={{ background: 'linear-gradient(180deg, transparent 0%, rgba(9,9,11,0.88) 100%)' }}
              >
                <span className="font-editorial italic text-[32px] leading-none">{legend.signatureMove}</span>
                <span className="font-mono-num text-[18px] font-bold" style={{ color: legend.accentDark }}>{legend.signatureEval}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[1160px] space-y-12 px-5 pt-8 md:px-10">
        {/* Core Mental Model & Style Profile */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-2xl border p-6 lg:col-span-7" style={{ borderColor: 'var(--panel-border)', background: 'var(--panel-bg)' }}>
            <div className="mb-2 inline-flex items-center gap-1.5 font-mono-num text-[10px] font-bold uppercase tracking-[0.16em]" style={{ color: 'var(--accent)' }}>
              <Compass className="h-3.5 w-3.5" /> Core Mental Model
            </div>
            <h2 className="font-editorial italic text-[28px]" style={{ color: 'var(--ink)' }}>How {legend.name.split(' ')[1]} evaluates positions</h2>
            <p className="mt-3 text-[14.5px] leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
              {legend.mentalModel}
            </p>
            <p className="mt-3 text-[14px] leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
              {legend.summary}
            </p>
          </div>

          <div className="rounded-2xl border p-6 lg:col-span-5" style={{ borderColor: 'var(--panel-border)', background: 'var(--panel-bg)' }}>
            <div className="mb-4 font-mono-num text-[10px] font-bold uppercase tracking-[0.16em]" style={{ color: 'var(--accent)' }}>
              Style Profile
            </div>
            <div className="flex flex-col gap-3 font-mono-num text-[10px]">
              {legend.metrics.map((m, idx) => (
                <div key={m.label} className="grid grid-cols-[96px_1fr_34px] items-center gap-2.5">
                  <span style={{ color: 'var(--ink-soft)' }}>{m.label}</span>
                  <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--panel-border)' }}>
                    <motion.div
                      className="h-full rounded-full"
                      style={{ background: 'var(--accent)' }}
                      initial={{ width: 0 }}
                      animate={{ width: `${m.value}%` }}
                      transition={{ duration: 0.65, delay: idx * 0.06 }}
                    />
                  </div>
                  <span className="text-right font-bold" style={{ color: 'var(--ink)' }}>{m.value}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 4 Decision Rules */}
        <section>
          <h2 className="mb-5 font-editorial italic text-[32px]" style={{ color: 'var(--ink)' }}>
            Four decision rules to borrow
          </h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {legend.decisionRules.map((rule, i) => (
              <div key={rule.title} className="rounded-2xl border p-5" style={{ borderColor: 'var(--panel-border)', background: 'var(--panel-bg)' }}>
                <span className="font-mono-num text-[10px] font-bold" style={{ color: 'var(--accent)' }}>
                  RULE 0{i + 1}
                </span>
                <h3 className="mt-1 text-[17px] font-semibold" style={{ color: 'var(--ink)' }}>{rule.title}</h3>
                <p className="mt-1.5 text-[13.5px] leading-relaxed" style={{ color: 'var(--ink-soft)' }}>{rule.detail}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Openings & Signature Games */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border p-6" style={{ borderColor: 'var(--panel-border)', background: 'var(--panel-bg)' }}>
            <div className="mb-3 inline-flex items-center gap-1.5 font-mono-num text-[10px] font-bold uppercase tracking-[0.16em]" style={{ color: 'var(--accent)' }}>
              <Layers className="h-3.5 w-3.5" /> Signature Repertoire &amp; Structures
            </div>
            <ul className="space-y-2 text-[14px]" style={{ color: 'var(--ink-soft)' }}>
              {legend.openings.map((op) => (
                <li key={op} className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full" style={{ background: 'var(--accent)' }} />
                  <span>{op}</span>
                </li>
              ))}
            </ul>
            <Link
              href="/structures"
              className="mt-5 inline-flex items-center gap-1.5 font-mono-num text-[11px] font-bold"
              style={{ color: 'var(--accent)' }}
            >
              Explore Pawn Structures <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="rounded-2xl border p-6" style={{ borderColor: 'var(--panel-border)', background: 'var(--panel-bg)' }}>
            <div className="mb-3 inline-flex items-center gap-1.5 font-mono-num text-[10px] font-bold uppercase tracking-[0.16em]" style={{ color: 'var(--accent)' }}>
              <BookOpen className="h-3.5 w-3.5" /> Signature Studies in Theater
            </div>
            <div className="flex flex-col gap-2.5">
              {legend.signatureGames.map((sg) => (
                <div key={sg.title} className="flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)' }}>
                  <div className="min-w-0">
                    <div className="text-[13.5px] font-semibold" style={{ color: 'var(--ink)' }}>{sg.title} ({sg.year})</div>
                    <div className="text-[12px]" style={{ color: 'var(--ink-muted)' }}>{sg.motif}</div>
                  </div>
                  {sg.gmStudyId && (
                    <Link
                      href={`/studio?gm=${sg.gmStudyId}`}
                      className="shrink-0 rounded-lg px-3 py-1.5 font-mono-num text-[10px] font-bold"
                      style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
                    >
                      STUDY →
                    </Link>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </SiteShell>
  );
}
