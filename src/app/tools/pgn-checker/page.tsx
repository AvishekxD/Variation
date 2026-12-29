import React from 'react';
import type { Metadata } from 'next';
import { PgnCheckerClient } from '@/components/site/PgnCheckerClient';

export const metadata: Metadata = {
  title: 'Free PGN Tree & Clock Checker — Variation (Plygraph)',
  description:
    'Inspect any chess PGN instantly in your browser: headers, nested variations, node count, and embedded [%clk] timestamps.'
};

export default function PgnCheckerPage() {
  return <PgnCheckerClient />;
}
