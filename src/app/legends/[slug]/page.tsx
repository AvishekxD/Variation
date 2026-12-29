import React from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { LegendDossierClient } from '@/components/site/LegendDossierClient';
import { getLegendBySlug, LEGEND_DOSSIERS } from '@/data/legends';

export function generateStaticParams() {
  return LEGEND_DOSSIERS.map((l) => ({ slug: l.slug }));
}

export async function generateMetadata({
  params
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const legend = getLegendBySlug(slug);
  if (!legend) return { title: 'Legend — Variation (Plygraph)' };
  return {
    title: `${legend.name} Strategy & Thinking Manual — Variation (Plygraph)`,
    description: legend.summary
  };
}

export default async function LegendDetailPage({
  params
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const legend = getLegendBySlug(slug);
  if (!legend) notFound();
  return <LegendDossierClient legend={legend} />;
}
