import React from 'react';
import type { Metadata } from 'next';
import { OpponentScoutClient } from '@/components/site/OpponentScoutClient';

export const metadata: Metadata = {
  title: 'Free Chess Opponent Scout (Lichess & Chess.com) — Variation (Plygraph)',
  description:
    'Scout any public Lichess or Chess.com player directly in your browser. Find their weakest opening, time-trouble tendency, and export a 1-page A4 prep dossier.'
};

export default function OpponentScoutPage() {
  return <OpponentScoutClient />;
}
