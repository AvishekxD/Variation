'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Download, FlipVertical2, Image as ImageIcon } from 'lucide-react';
import { SiteShell } from '@/components/site/SiteShell';
import { parseFEN, stateToFEN } from '@/engine/chessEngine';
import { classifyPattern } from '@/engine/patternIndex';
import { buildPrintableBoardSvg } from '@/lib/exporters';

const PRESET_FENS: ReadonlyArray<{ label: string; fen: string }> = [
  { label: 'Starting Position', fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1' },
  { label: 'Classic Diagram (1.g4+)', fen: '6Q1/5P2/8/4P2k/8/3n1P2/Q2B2P1/K7 w - - 0 1' },
  { label: 'Lucena Bridge', fen: '1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1' },
  { label: 'Opera Finale (16.Qb8+)', fen: '4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 1 16' }
];

export function FenViewerClient() {
  const [fen, setFen] = useState(PRESET_FENS[1].fen);
  const [flipped, setFlipped] = useState(false);

  const parsed = useMemo(() => {
    try {
      const st = parseFEN(fen.trim());
      return {
        ok: true as const,
        state: st,
        normalized: stateToFEN(st),
        svg: buildPrintableBoardSvg(st, flipped, null, null),
        pattern: classifyPattern(st)
      };
    } catch {
      return { ok: false as const };
    }
  }, [fen, flipped]);

  const downloadSvg = () => {
    if (!parsed.ok) return;
    const url = URL.createObjectURL(new Blob([parsed.svg], { type: 'image/svg+xml' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'variation-position.svg';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const downloadPng = () => {
    if (!parsed.ok) return;
    const img = new window.Image();
    const svgBlob = new Blob([parsed.svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 1024;
      canvas.height = 1024;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, 1024, 1024);
        ctx.drawImage(img, 0, 0, 1024, 1024);
        const a = document.createElement('a');
        a.href = canvas.toDataURL('image/png');
        a.download = 'variation-position.png';
        a.click();
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  return (
    <SiteShell>
      <section className="mx-auto max-w-[1080px] px-5 pt-8 md:px-10">
        <div className="mb-8 max-w-[700px]">
          <span className="font-mono-num text-[10px] font-bold uppercase tracking-[0.2em]" style={{ color: 'var(--accent)' }}>
            FREE MICRO-TOOL · 100% LOCAL
          </span>
          <h1 className="mt-2 font-editorial italic text-[40px] leading-tight sm:text-[52px]" style={{ color: 'var(--ink)' }}>
            FEN Diagram Viewer.
          </h1>
          <p className="mt-2 text-[15px]" style={{ color: 'var(--ink-soft)' }}>
            Paste any FEN string to render a crisp vector chessboard, classify its pawn structure, and export SVG or 1024px PNG instantly — or open it straight in Variation Studio.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-[420px_1fr]">
          <div className="rounded-2xl border p-4" style={{ borderColor: 'var(--panel-border)', background: 'var(--panel-bg)' }}>
            {parsed.ok ? (
              <div
                className="w-full overflow-hidden rounded-xl border [&_svg]:h-auto [&_svg]:w-full"
                style={{ borderColor: 'var(--panel-border)' }}
                dangerouslySetInnerHTML={{ __html: parsed.svg }}
              />
            ) : (
              <div className="flex aspect-square items-center justify-center rounded-xl border font-mono-num text-[12px]" style={{ borderColor: 'var(--diff-yours)', color: 'var(--diff-yours)' }}>
                Invalid FEN string
              </div>
            )}
          </div>

          <div className="flex flex-col gap-4 rounded-2xl border p-6" style={{ borderColor: 'var(--panel-border)', background: 'var(--panel-bg)' }}>
            <div>
              <label htmlFor="fen-input" className="mb-1.5 block font-mono-num text-[10px] font-bold uppercase tracking-[0.14em]" style={{ color: 'var(--ink-muted)' }}>
                FEN String
              </label>
              <textarea
                id="fen-input"
                rows={3}
                value={fen}
                onChange={(e) => setFen(e.target.value)}
                className="w-full rounded-xl border bg-transparent p-3 font-mono-num text-[12px] outline-none"
                style={{ borderColor: 'var(--panel-border-strong)', color: 'var(--ink)' }}
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {PRESET_FENS.map((pr) => (
                <button
                  key={pr.label}
                  onClick={() => setFen(pr.fen)}
                  className="rounded-full border px-3 py-1 font-mono-num text-[10px] font-semibold cursor-pointer"
                  style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)', color: 'var(--ink-soft)' }}
                >
                  {pr.label}
                </button>
              ))}
            </div>

            {parsed.ok && (
              <div className="rounded-xl border p-3.5 font-mono-num text-[10.5px]" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)' }}>
                <div><strong>Turn:</strong> {parsed.state.turn === 'w' ? 'White to move' : 'Black to move'} · Move {parsed.state.fullMove}</div>
                <div className="mt-1"><strong>Structure:</strong> {parsed.pattern.structureLabel}</div>
                <div className="mt-1"><strong>Signature:</strong> {parsed.pattern.endgameTag} ({parsed.pattern.materialKey})</div>
              </div>
            )}

            <div className="mt-auto flex flex-wrap gap-2 pt-2">
              <button
                onClick={() => setFlipped((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-[13px] font-medium cursor-pointer"
                style={{ borderColor: 'var(--panel-border-strong)', color: 'var(--ink)' }}
              >
                <FlipVertical2 className="h-3.5 w-3.5" /> Flip
              </button>
              <button
                onClick={downloadSvg}
                disabled={!parsed.ok}
                className="inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-[13px] font-medium cursor-pointer disabled:opacity-45"
                style={{ borderColor: 'var(--panel-border-strong)', color: 'var(--ink)' }}
              >
                <Download className="h-3.5 w-3.5" /> SVG
              </button>
              <button
                onClick={downloadPng}
                disabled={!parsed.ok}
                className="inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-[13px] font-medium cursor-pointer disabled:opacity-45"
                style={{ borderColor: 'var(--panel-border-strong)', color: 'var(--ink)' }}
              >
                <ImageIcon className="h-3.5 w-3.5" /> PNG
              </button>
              {parsed.ok && (
                <Link
                  href={`/studio?fen=${encodeURIComponent(parsed.normalized)}`}
                  className="ml-auto inline-flex items-center gap-1.5 rounded-xl px-5 py-2 text-[13px] font-semibold"
                  style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                >
                  Open in Studio <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>
    </SiteShell>
  );
}
