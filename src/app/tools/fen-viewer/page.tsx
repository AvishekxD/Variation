import React from 'react';
import type { Metadata } from 'next';
import { FenViewerClient } from '@/components/site/FenViewerClient';

export const metadata: Metadata = {
  title: 'Free FEN Diagram Viewer & SVG/PNG Exporter — Variation (Plygraph)',
  description:
    'Paste any chess FEN to render a crisp vector diagram, detect pawn structure, and export SVG or 1024px PNG — 100% free and local in your browser.'
};

export default function FenViewerPage() {
  return <FenViewerClient />;
}
