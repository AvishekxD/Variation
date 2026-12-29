'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { ArrowRight, BookOpen } from 'lucide-react';
import { SiteShell } from '@/components/site/SiteShell';
import { getGmPatternIndex } from '@/engine/patternIndex';
import type { PawnStructureId } from '@/types/chess';

interface StructureBlueprint {
  id: PawnStructureId;
  title: string;
  tagline: string;
  whitePawns: ReadonlyArray<[number, number]>; // [file 0-7, rank 0-7 from top]
  blackPawns: ReadonlyArray<[number, number]>;
  whitePlan: string;
  blackPlan: string;
  breaks: string;
}

const BLUEPRINTS: readonly StructureBlueprint[] = [
  {
    id: 'carlsbad',
    title: 'Carlsbad Structure',
    tagline: 'Queen’s Gambit Declined classic battleground',
    whitePawns: [[0, 6], [1, 6], [2, 4], [3, 4], [5, 6], [6, 6], [7, 6]],
    blackPawns: [[0, 1], [1, 1], [2, 2], [3, 3], [4, 2], [5, 1], [6, 1], [7, 1]],
    whitePlan: 'Launch the queenside minority attack (b4–b5) to manufacture a backward c6 pawn.',
    blackPlan: 'Generate kingside initiative with ...Ne4, ...f5–f4, or stop b5 with ...a5.',
    breaks: 'b4–b5 / e3–e4 vs ...c5 / ...f5'
  },
  {
    id: 'isolani',
    title: 'Isolated Queen’s Pawn (IQP)',
    tagline: 'Dynamic piece activity vs permanent weakness',
    whitePawns: [[0, 6], [1, 6], [3, 4], [5, 6], [6, 6], [7, 6]],
    blackPawns: [[0, 1], [1, 1], [4, 2], [5, 1], [6, 1], [7, 1]],
    whitePlan: 'Occupy the e5/c5 outposts, lift rooks, attack the king, and prepare the d4–d5 break.',
    blackPlan: 'Blockade d5 securely with a knight, trade minor pieces, and convert the endgame.',
    breaks: 'd4–d5 vs ...b5 / trades'
  },
  {
    id: 'hanging_pawns',
    title: 'Hanging Pawns (c/d Pair)',
    tagline: 'Coiled central power that must not freeze',
    whitePawns: [[0, 6], [1, 6], [2, 4], [3, 4], [5, 6], [6, 6], [7, 6]],
    blackPawns: [[0, 1], [1, 1], [4, 2], [5, 1], [6, 1], [7, 1]],
    whitePlan: 'Preserve mobility and push d4–d5 or c4–c5 when pieces are fully coordinated.',
    blackPlan: 'Force one pawn to advance so the remaining square becomes a permanent blockade.',
    breaks: 'c4–c5 / d4–d5'
  },
  {
    id: 'hedgehog',
    title: 'Hedgehog Setup',
    tagline: 'Compact elastic coil waiting to spring',
    whitePawns: [[0, 6], [1, 6], [2, 4], [4, 4], [5, 6], [6, 6], [7, 6]],
    blackPawns: [[0, 2], [1, 2], [3, 2], [4, 2], [5, 1], [6, 1], [7, 1]],
    whitePlan: 'Maintain space bind, pile rooks on the d-file, and restrain ...b5/...d5.',
    blackPlan: 'Patiently maneuver behind the sixth rank before unleashing ...b5 or ...d5.',
    breaks: '...b5 / ...d5'
  },
  {
    id: 'maroczy',
    title: 'Maróczy Bind (c4 + e4)',
    tagline: 'Iron vice gripping the dark d5 square',
    whitePawns: [[0, 6], [1, 6], [2, 4], [4, 4], [5, 6], [6, 6], [7, 6]],
    blackPawns: [[0, 1], [1, 1], [3, 2], [5, 1], [6, 2], [7, 1]],
    whitePlan: 'Centralize pieces on d4, c4, and e4 to deny Black any freeing pawn break.',
    blackPlan: 'Fight actively for ...b5, ...d5, or ...f5 before getting squeezed passive.',
    breaks: 'f2–f4 / Nd5 vs ...b5 / ...f5'
  },
  {
    id: 'kid_locked',
    title: 'King’s Indian Locked Center',
    tagline: 'Opposite-wing pawn storms in full sprint',
    whitePawns: [[0, 6], [1, 6], [2, 4], [3, 3], [4, 4], [5, 6], [6, 6], [7, 6]],
    blackPawns: [[0, 1], [1, 1], [2, 1], [3, 2], [4, 3], [5, 1], [6, 2], [7, 1]],
    whitePlan: 'Break open the queenside fast with c4–c5 and cxd6/Rc1.',
    blackPlan: 'Storm the kingside with ...f5–f4, ...g5–g4, and piece sacrifices on h3.',
    breaks: 'c4–c5 vs ...f5–f4'
  },
  {
    id: 'french_chain',
    title: 'French Pawn Chain',
    tagline: 'Classic base-attacking duel across the center',
    whitePawns: [[0, 6], [1, 6], [2, 5], [3, 4], [4, 3], [5, 6], [6, 6], [7, 6]],
    blackPawns: [[0, 1], [1, 1], [2, 1], [3, 3], [4, 2], [5, 1], [6, 1], [7, 1]],
    whitePlan: 'Maintain the d4 anchor and build attacking pressure against the kingside.',
    blackPlan: 'Hammer the d4 base with ...c5, ...Qb6, ...Nc6, and ...f6.',
    breaks: 'f2–f4 vs ...c5 / ...f6'
  },
  {
    id: 'caro_slav',
    title: 'Caro-Slav Triangle',
    tagline: 'Rock-solid c6–d5–e6 defensive spine',
    whitePawns: [[0, 6], [1, 6], [2, 4], [3, 4], [4, 6], [5, 6], [6, 6], [7, 6]],
    blackPawns: [[0, 1], [1, 1], [2, 2], [3, 3], [4, 2], [5, 1], [6, 1], [7, 1]],
    whitePlan: 'Exploit the space edge and restrict Black’s light-squared bishop.',
    blackPlan: 'Counter-strike the center with ...c5 or ...e5 once safely castled.',
    breaks: 'e3–e4 vs ...c5 / ...e5'
  },
  {
    id: 'stonewall',
    title: 'Stonewall Wedge',
    tagline: 'Eternal e5/e4 outpost vs hole behind the f-pawn',
    whitePawns: [[0, 6], [1, 6], [2, 5], [3, 4], [4, 5], [5, 4], [6, 6], [7, 6]],
    blackPawns: [[0, 1], [1, 1], [2, 1], [3, 3], [4, 1], [5, 1], [6, 1], [7, 1]],
    whitePlan: 'Plant a knight permanently on e5 and swing the queen/rooks to the kingside.',
    blackPlan: 'Trade off dark-squared bishops and invade the weak e4 square.',
    breaks: 'g2–g4 vs ...c5 / ...Ba6'
  },
  {
    id: 'benoni',
    title: 'Benoni Structure',
    tagline: 'Asymmetric pawn majorities and sharp diagonals',
    whitePawns: [[0, 6], [1, 6], [2, 4], [3, 3], [4, 4], [5, 6], [6, 6], [7, 6]],
    blackPawns: [[0, 1], [1, 1], [2, 3], [3, 2], [4, 2], [5, 1], [6, 2], [7, 1]],
    whitePlan: 'Prepare the central e4–e5 breakthrough with f4, Bf4, and Re1.',
    blackPlan: 'Activate the g7 bishop and push the queenside majority with ...b5.',
    breaks: 'e4–e5 vs ...b5 / ...f5'
  },
  {
    id: 'open_center',
    title: 'Open Center',
    tagline: 'Pure piece energy, tempo, and open files',
    whitePawns: [[0, 6], [1, 6], [2, 6], [5, 6], [6, 6], [7, 6]],
    blackPawns: [[0, 1], [1, 1], [2, 1], [5, 1], [6, 1], [7, 1]],
    whitePlan: 'Rapid development, rook domination of the d/e files, and king safety.',
    blackPlan: 'Eliminate hanging pieces and contest the central open files immediately.',
    breaks: 'Central tactics & rook lifts'
  },
  {
    id: 'endgame_pure',
    title: 'Pure Endgame Skeleton',
    tagline: 'King activity, opposition, and passed-pawn races',
    whitePawns: [[3, 4], [6, 5]],
    blackPawns: [[3, 2], [6, 2]],
    whitePlan: 'Activate the king toward the center and apply the Rule of the Square.',
    blackPlan: 'Seize opposition and place rooks actively behind passed pawns.',
    breaks: 'Outside passed-pawn creation'
  },
  {
    id: 'balanced',
    title: 'Flexible / Classical',
    tagline: 'Uncommitted center preserving maximum options',
    whitePawns: [[0, 6], [1, 6], [2, 6], [3, 5], [4, 4], [5, 6], [6, 6], [7, 6]],
    blackPawns: [[0, 1], [1, 1], [2, 1], [3, 2], [4, 3], [5, 1], [6, 1], [7, 1]],
    whitePlan: 'Complete development smoothly and pick the break that hits Black’s weakest complex.',
    blackPlan: 'Keep structural harmony and respond flexibly to White’s central choice.',
    breaks: 'd3–d4 / f2–f4 vs ...d5 / ...f5'
  }
];

function PawnSkeletonSvg({ whitePawns, blackPawns }: { whitePawns: ReadonlyArray<[number, number]>; blackPawns: ReadonlyArray<[number, number]> }) {
  return (
    <svg viewBox="0 0 112 112" className="h-[104px] w-[104px] shrink-0 rounded-xl border" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)' }} aria-hidden="true">
      {Array.from({ length: 64 }).map((_, i) => {
        const r = Math.floor(i / 8);
        const c = i % 8;
        if ((r + c) % 2 === 0) return null;
        return <rect key={i} x={c * 14} y={r * 14} width={14} height={14} fill="currentColor" opacity={0.07} />;
      })}
      {blackPawns.map(([c, r], i) => (
        <circle key={`b-${i}`} cx={c * 14 + 7} cy={r * 14 + 7} r={4.4} fill="#52525B" stroke="#09090B" strokeWidth={1.1} />
      ))}
      {whitePawns.map(([c, r], i) => (
        <circle key={`w-${i}`} cx={c * 14 + 7} cy={r * 14 + 7} r={4.4} fill="var(--accent)" stroke="var(--bg-page)" strokeWidth={1.1} />
      ))}
    </svg>
  );
}

export function StructuresClient() {
  const gmIndex = useMemo(() => getGmPatternIndex(), []);

  return (
    <SiteShell activeNav="structures">
      <section className="mx-auto max-w-[1280px] px-5 pt-8 md:px-10">
        <div className="mb-12 max-w-[740px]">
          <span className="font-mono-num text-[10px] font-bold uppercase tracking-[0.2em]" style={{ color: 'var(--accent)' }}>
            13 PAWN-STRUCTURE &amp; ENDGAME BLUEPRINTS
          </span>
          <h1 className="mt-2 font-editorial italic text-[42px] leading-[1.06] sm:text-[56px]" style={{ color: 'var(--ink)' }}>
            Pawn structures.
          </h1>
          <p className="mt-3 text-[15.5px] leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
            Memorizing openings fades — understanding pawn skeletons stays forever. Review core plans, typical breaks, and matching Grandmaster studies indexed directly by Variation’s Pattern Explorer.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {BLUEPRINTS.map((bp) => {
            const linked = gmIndex.filter((e) => e.structures.includes(bp.id)).slice(0, 2);
            return (
              <article
                key={bp.id}
                className="flex flex-col gap-4 rounded-2xl border p-5 sm:flex-row"
                style={{ borderColor: 'var(--panel-border)', background: 'var(--panel-bg)', boxShadow: 'var(--card-shadow)' }}
              >
                <PawnSkeletonSvg whitePawns={bp.whitePawns} blackPawns={bp.blackPawns} />
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <div>
                    <h2 className="font-editorial italic text-[24px] leading-tight" style={{ color: 'var(--ink)' }}>{bp.title}</h2>
                    <div className="text-[12px]" style={{ color: 'var(--ink-muted)' }}>{bp.tagline}</div>
                  </div>
                  <div className="space-y-1 text-[12.5px] leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                    <div><strong>White:</strong> {bp.whitePlan}</div>
                    <div><strong>Black:</strong> {bp.blackPlan}</div>
                  </div>
                  <div className="font-mono-num text-[9.5px] font-semibold" style={{ color: 'var(--accent)' }}>
                    KEY BREAKS: {bp.breaks}
                  </div>
                  <div className="mt-auto flex flex-wrap items-center gap-2 pt-2 border-t" style={{ borderColor: 'var(--panel-border)' }}>
                    {linked.map((e) => (
                      <Link
                        key={e.study.id}
                        href={`/studio?gm=${e.study.id}`}
                        className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono-num text-[9px] font-bold"
                        style={{ borderColor: 'var(--panel-border-strong)', color: 'var(--ink)' }}
                      >
                        <BookOpen className="h-2.5 w-2.5" /> {e.study.title}
                      </Link>
                    ))}
                    <Link
                      href="/studio?lab=pattern"
                      className="ml-auto inline-flex items-center gap-1 font-mono-num text-[10px] font-bold"
                      style={{ color: 'var(--accent)' }}
                    >
                      Open Explorer <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </SiteShell>
  );
}
