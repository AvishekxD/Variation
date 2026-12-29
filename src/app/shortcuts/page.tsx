import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Cpu, Database, FileText, Keyboard } from 'lucide-react';
import { SiteShell } from '@/components/site/SiteShell';

export const metadata: Metadata = {
  title: 'Shortcuts & Studio Manual — Variation (Plygraph)',
  description:
    'Keyboard shortcuts, supported PGN tags, optional local Stockfish WASM setup, and IndexedDB backup workflow for Variation Studio.'
};

const HOTKEYS: ReadonlyArray<readonly [string, string]> = [
  ['⌘K / Ctrl+K', 'Open Command Palette (search any tool, legend, or GM study)'],
  ['1 / 2 / 3', 'Switch layout: Split / Board Focus / Tree Focus'],
  ['T', 'Toggle Dark (Obsidian Zinc) / Archival Light theme'],
  ['Q', 'Rotate decision tree direction (Right → Down → Left → Up)'],
  ['V', 'Toggle dashed Transposition Graph arcs across branches'],
  ['X', 'Toggle Tactical X-Ray (checks, pins, forks, hanging pieces)'],
  ['P', 'Toggle Positional Heatmap (control, passed pawns, outposts)'],
  ['B', 'Toggle Piece Mobility / Bad Bishop Lens'],
  ['C', 'Toggle Color-Complex Weakness Holes overlay'],
  ['N', 'Toggle Null-Move Threat Radar'],
  ['G', 'Toggle Endgame Geometry (Rule of Square, opposition, key squares)'],
  ['K', 'Toggle Kotov Candidate Scratchpad'],
  ['M', 'Open synchronized Whiteboard / Telestrator toolbar'],
  ['L', 'Activate 60fps Comet Laser Pointer'],
  ['R', 'Replay tree wave animation'],
  ['F', 'Fit entire decision tree to viewport'],
  ['Z', 'Undo last move on the studio board'],
  ['Esc', 'Close active modal, dropdown, or tool']
];

const PGN_TAGS: ReadonlyArray<readonly [string, string]> = [
  ['( ... )', 'Nested Recursive Annotation Variations (RAV) preserved losslessly'],
  ['$1 – $6 / !? / !!', 'Standard NAG move quality symbols mapped directly to tree nodes'],
  ['[%clk h:mm:ss]', 'Move clock timestamps powering time-spent & tilt analytics'],
  ['[%eval +1.45 / #2]', 'Embedded centipawn and mate evaluation tags'],
  ['[%cal Gc4f7,Ye5d4]', 'Colored board arrows imported directly onto the studio board'],
  ['[%csl Rf7,Gd5]', 'Colored square highlights synced with each PGN ply']
];

export default function ShortcutsPage() {
  return (
    <SiteShell>
      <section className="mx-auto max-w-[1160px] px-5 pt-8 md:px-10">
        <div className="mb-12 max-w-[740px]">
          <span className="font-mono-num text-[10px] font-bold uppercase tracking-[0.2em]" style={{ color: 'var(--accent)' }}>
            STUDIO MANUAL &amp; REFERENCE
          </span>
          <h1 className="mt-2 font-editorial italic text-[42px] leading-[1.06] sm:text-[56px]" style={{ color: 'var(--ink)' }}>
            Shortcuts &amp; docs.
          </h1>
          <p className="mt-3 text-[15.5px] leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
            Everything you need to fly through analysis at keyboard speed, import rich annotated PGNs, and enable optional deep Stockfish WASM locally.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Keyboard Reference */}
          <div className="rounded-2xl border p-6 lg:col-span-7" style={{ borderColor: 'var(--panel-border)', background: 'var(--panel-bg)' }}>
            <div className="mb-4 inline-flex items-center gap-2 font-mono-num text-[10px] font-bold uppercase tracking-[0.16em]" style={{ color: 'var(--accent)' }}>
              <Keyboard className="h-3.5 w-3.5" /> Keyboard Shortcuts
            </div>
            <div className="divide-y" style={{ borderColor: 'var(--panel-border)' }}>
              {HOTKEYS.map(([key, desc]) => (
                <div key={key} className="flex items-center justify-between gap-4 py-2.5 text-[13px]" style={{ borderColor: 'var(--panel-border)' }}>
                  <span style={{ color: 'var(--ink-soft)' }}>{desc}</span>
                  <kbd
                    className="shrink-0 rounded-md border px-2 py-0.5 font-mono-num text-[10.5px] font-bold"
                    style={{ borderColor: 'var(--panel-border-strong)', background: 'var(--btn-bg)', color: 'var(--ink)' }}
                  >
                    {key}
                  </kbd>
                </div>
              ))}
            </div>
          </div>

          {/* Right Column: PGN Tags, Stockfish & Backup */}
          <div className="flex flex-col gap-6 lg:col-span-5">
            <div className="rounded-2xl border p-6" style={{ borderColor: 'var(--panel-border)', background: 'var(--panel-bg)' }}>
              <div className="mb-3 inline-flex items-center gap-2 font-mono-num text-[10px] font-bold uppercase tracking-[0.16em]" style={{ color: 'var(--accent)' }}>
                <FileText className="h-3.5 w-3.5" /> Supported PGN Tags
              </div>
              <div className="space-y-3 text-[12.5px]">
                {PGN_TAGS.map(([tag, desc]) => (
                  <div key={tag}>
                    <code className="font-mono-num text-[11px] font-bold" style={{ color: 'var(--ink)' }}>{tag}</code>
                    <div className="mt-0.5" style={{ color: 'var(--ink-soft)' }}>{desc}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border p-6" style={{ borderColor: 'var(--panel-border)', background: 'var(--panel-bg)' }}>
              <div className="mb-2 inline-flex items-center gap-2 font-mono-num text-[10px] font-bold uppercase tracking-[0.16em]" style={{ color: 'var(--accent)' }}>
                <Cpu className="h-3.5 w-3.5" /> Optional Stockfish WASM
              </div>
              <p className="text-[13px] leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                Variation runs out of the box on its instant built-in Alpha-Beta engine. To enable depth 16–22 Multi-PV 3 Stockfish locally, drop <code className="font-mono-num text-[11.5px]">stockfish.js</code> and <code className="font-mono-num text-[11.5px]">stockfish.wasm</code> into <code className="font-mono-num text-[11.5px]">public/stockfish/</code> and launch <strong>LAB → Stockfish WASM</strong>.
              </p>
              <Link href="/studio?lab=stockfish" className="mt-3 inline-flex items-center gap-1 font-mono-num text-[10.5px] font-bold" style={{ color: 'var(--accent)' }}>
                Open Stockfish Panel <ArrowRight className="h-3 w-3" />
              </Link>
            </div>

            <div className="rounded-2xl border p-6" style={{ borderColor: 'var(--panel-border)', background: 'var(--panel-bg)' }}>
              <div className="mb-2 inline-flex items-center gap-2 font-mono-num text-[10px] font-bold uppercase tracking-[0.16em]" style={{ color: 'var(--accent)' }}>
                <Database className="h-3.5 w-3.5" /> Backups &amp; Portability
              </div>
              <p className="text-[13px] leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                Export full IndexedDB snapshots (<code className="font-mono-num text-[11.5px]">.json</code>) inside <strong>LAB → Pro Hub &amp; Packs</strong> to move repertoires, PGN libraries, scans, and batch reports between devices anytime.
              </p>
            </div>
          </div>
        </div>
      </section>
    </SiteShell>
  );
}
