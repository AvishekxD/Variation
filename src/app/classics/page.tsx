import React from 'react';
import type { Metadata } from 'next';
import { ClassicsClient } from '@/components/site/ClassicsClient';

export const metadata: Metadata = {
  title: '18 Verified Grandmaster Classics — Variation (Plygraph)',
  description:
    'Browse 18 verified Grandmaster chess studies including Morphy’s Opera Game, the Lucena Bridge, and Philidor’s Legacy — filter by motif and step through interactively.'
};

export default function ClassicsPage() {
  return <ClassicsClient />;
}
