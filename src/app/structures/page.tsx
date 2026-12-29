import React from 'react';
import type { Metadata } from 'next';
import { StructuresClient } from '@/components/site/StructuresClient';

export const metadata: Metadata = {
  title: '13 Pawn Structure Blueprints — Variation (Plygraph)',
  description:
    'Visual pawn-skeleton blueprints for Carlsbad, IQP, Hedgehog, Maróczy Bind, KID locked centers, French chains, Stonewall, and endgames — linked directly to GM studies.'
};

export default function StructuresPage() {
  return <StructuresClient />;
}
