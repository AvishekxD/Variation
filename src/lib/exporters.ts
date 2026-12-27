import { FILES, getLaneHex, RANKS } from '@/config/constants';
import { formatScore } from '@/engine/chessEngine';
import {
  buildTranspositionLinks,
  evalCubic,
  getBranchStrokeWidth,
  getEdgePts,
  getTranspositionArcPts,
  orientTreeLayout
} from '@/engine/treeBuilder';
import { getPieceSvgInner } from '@/components/board/PieceSvg';
import type {
  ChessState,
  ColorComplexData,
  Move,
  MoveExplanation,
  PrintBrandConfig,
  TreeDir,
  TreeLayoutResult
} from '@/types/chess';

export const escapeXml = (s: string): string =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export function buildPrintableBoardSvg(
  st: ChessState,
  flipped = false,
  complexData: ColorComplexData | null = null,
  lastMove: Move | null = null
): string {
  const sq = 50;
  const size = sq * 8;
  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" style="width:100%;height:auto;display:block;border:1.5px solid #18181B;border-radius:4px;">`
  ];
  for (let vr = 0; vr < 8; vr++) {
    for (let vc = 0; vc < 8; vc++) {
      const r = flipped ? 7 - vr : vr;
      const c = flipped ? 7 - vc : vc;
      const isLight = (r + c) % 2 === 0;
      const isLast =
        lastMove &&
        ((lastMove.fromR === r && lastMove.fromC === c) || (lastMove.toR === r && lastMove.toC === c));
      const x = vc * sq;
      const y = vr * sq;
      parts.push(`<rect x="${x}" y="${y}" width="${sq}" height="${sq}" fill="${isLight ? '#F4EFE4' : '#BEB29B'}"/>`);
      if (isLast) parts.push(`<rect x="${x}" y="${y}" width="${sq}" height="${sq}" fill="#D97706" fill-opacity="0.28"/>`);
      const hole = complexData?.weakSquares.find((w) => w.r === r && w.c === c);
      if (hole) {
        const col = hole.isDarkSq ? '#9333EA' : '#E11D48';
        parts.push(`<rect x="${x + 2}" y="${y + 2}" width="${sq - 4}" height="${sq - 4}" fill="${col}" fill-opacity="0.16" stroke="${col}" stroke-width="1.5" stroke-dasharray="4,3"/>`);
        parts.push(`<text x="${x + sq - 4}" y="${y + 11}" text-anchor="end" font-family="ui-monospace,monospace" font-size="8" font-weight="700" fill="${col}">${hole.side.toUpperCase()}${hole.isDarkSq ? 'D' : 'L'}</text>`);
      }
      if (vc === 0) parts.push(`<text x="${x + 3}" y="${y + 10}" font-family="ui-monospace,monospace" font-size="8.5" font-weight="700" fill="${isLight ? '#57534E' : '#FAF8F3'}">${RANKS[r]}</text>`);
      if (vr === 7) parts.push(`<text x="${x + sq - 3}" y="${y + sq - 3}" text-anchor="end" font-family="ui-monospace,monospace" font-size="8.5" font-weight="700" fill="${isLight ? '#57534E' : '#FAF8F3'}">${FILES[c]}</text>`);
      const p = st.board[r][c];
      if (p) {
        parts.push(`<svg x="${x + 4}" y="${y + 4}" width="${sq - 8}" height="${sq - 8}" viewBox="0 0 45 45">${getPieceSvgInner(p.color, p.type)}</svg>`);
      }
    }
  }
  parts.push('</svg>');
  return parts.join('');
}

// Fixed: 4-way vertical/left leaf alignment + multi-lane dividers & root walls
export function buildPrintableTreeSvg(
  layout: TreeLayoutResult | null,
  treeDir: TreeDir = 'right',
  useGerman = false,
  useVintageScore = false,
  includeTranspositions = true
): string {
  const oriented = orientTreeLayout(layout, treeDir);
  if (!oriented) {
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 120"><text x="300" y="64" text-anchor="middle" font-family="monospace" font-size="12" fill="#71717A">No tree snapshot available</text></svg>';
  }
  const b = oriented.bounds;
  const pad = 28;
  const vw = Math.max(520, Math.round(b.maxX - b.minX + pad * 2));
  const vh = Math.max(210, Math.round(b.maxY - b.minY + pad * 2));
  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vw} ${vh}" style="width:100%;max-height:260px;height:auto;display:block;background:#FAF8F4;border:1px solid #D4D4D8;border-radius:6px;">`,
    `<g transform="translate(${pad - b.minX},${pad - b.minY})">`
  ];
  if (oriented.isDual && oriented.dividers?.length) {
    oriented.dividers.forEach((dv) => {
      parts.push(
        oriented.isVertical
          ? `<line x1="${dv}" y1="${b.minY + 12}" x2="${dv}" y2="${b.maxY - 12}" stroke="#A1A1AA" stroke-width="1" stroke-dasharray="6,5"/>`
          : `<line x1="${b.minX + 12}" y1="${dv}" x2="${b.maxX - 12}" y2="${dv}" stroke="#A1A1AA" stroke-width="1" stroke-dasharray="6,5"/>`
      );
    });
  }
  const xpLinks = includeTranspositions ? buildTranspositionLinks(oriented) : [];
  xpLinks.forEach((lk, idx) => {
    const arc = getTranspositionArcPts(lk.a, lk.b, idx);
    parts.push(`<path d="M ${arc.x1} ${arc.y1} Q ${arc.cx} ${arc.cy}, ${arc.x2} ${arc.y2}" fill="none" stroke="#0891B2" stroke-width="1.2" stroke-dasharray="4,4" opacity="0.72"/>`);
  });
  oriented.nodes.forEach((n) => {
    if (!n.parent) return;
    const pts = getEdgePts(n.parent, n, n.sharpness ?? 0, treeDir);
    const col = n.isPV ? getLaneHex(n.lane, false) : n.isCheck ? '#DC2626' : '#27272A';
    parts.push(`<path d="M ${pts.p0.x} ${pts.p0.y} C ${pts.p1.x} ${pts.p1.y}, ${pts.p2.x} ${pts.p2.y}, ${pts.p3.x} ${pts.p3.y}" fill="none" stroke="${col}" stroke-width="${getBranchStrokeWidth(n, false, false).toFixed(2)}"/>`);
    const mid = evalCubic(pts, 0.52);
    const lbl = escapeXml(useGerman ? n.sanDE : n.sanEN);
    parts.push(`<text x="${mid.x}" y="${mid.y - 3.5}" text-anchor="middle" font-family="Georgia,serif" font-style="italic" font-size="11" fill="${col}">${lbl}</text>`);
  });
  oriented.nodes.forEach((n) => {
    if (!n.children.length && n.depth > 0) {
      const rw = oriented.isVertical ? 14 : 6.5;
      const rh = oriented.isVertical ? 6.5 : 14;
      const lbl = escapeXml(formatScore(n.scoreCP, n.matePly, useVintageScore));
      parts.push(`<rect x="${n.x - rw / 2}" y="${n.y - rh / 2}" width="${rw}" height="${rh}" fill="${n.scoreCP >= 0 ? '#18181B' : '#FFFFFF'}" stroke="#18181B" stroke-width="1.2"/>`);
      if (treeDir === 'left') {
        parts.push(`<text x="${n.x - 9}" y="${n.y + 3.5}" text-anchor="end" font-family="ui-monospace,monospace" font-size="9.5" fill="#18181B">${lbl}</text>`);
      } else if (treeDir === 'down') {
        parts.push(`<text x="${n.x}" y="${n.y + 15}" text-anchor="middle" font-family="ui-monospace,monospace" font-size="9.5" fill="#18181B">${lbl}</text>`);
      } else if (treeDir === 'up') {
        parts.push(`<text x="${n.x}" y="${n.y - 9}" text-anchor="middle" font-family="ui-monospace,monospace" font-size="9.5" fill="#18181B">${lbl}</text>`);
      } else {
        parts.push(`<text x="${n.x + 9}" y="${n.y + 3.5}" text-anchor="start" font-family="ui-monospace,monospace" font-size="9.5" fill="#18181B">${lbl}</text>`);
      }
    } else {
      parts.push(`<circle cx="${n.x}" cy="${n.y}" r="4.2" fill="${n.state.turn === 'w' ? '#FFFFFF' : '#18181B'}" stroke="#18181B" stroke-width="1.4"/>`);
    }
  });
  parts.push('</g></svg>');
  return parts.join('');
}

export interface StudyHtmlInput {
  title: string;
  subtitle?: string;
  fen: string;
  dateStr: string;
  mindLabel: string;
  evalLabel: string;
  wdlText: string;
  coach?: MoveExplanation | null;
  checklist?: string[];
  phaseLabel?: string;
  boardSvg: string;
  treeSvg: string;
  moveText?: string;
  brand?: PrintBrandConfig;
}

export function buildStandaloneStudyHtml(input: StudyHtmlInput): string {
  const safeChecklist = (input.checklist ?? [])
    .map((c, i) => `<li><strong>${i + 1}.</strong> ${escapeXml(c)}</li>`)
    .join('');
  const studioName = input.brand?.studioName?.trim() || 'Variation · Plygraph';
  const brandSub = input.brand?.subtitle?.trim() || 'Solo Study Sheet';
  const accent = input.brand?.accentHex?.trim() || '#B4781E';
  const footerNote = input.brand?.footerNote?.trim() || '';
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"/><title>${escapeXml(input.title)} — ${escapeXml(studioName)} A4 Study Sheet</title>
<style>@page{size:A4 portrait;margin:12mm}body{font-family:Inter,-apple-system,Segoe UI,sans-serif;color:#18181B;background:#fff;max-width:794px;margin:0 auto;padding:24px;print-color-adjust:exact;-webkit-print-color-adjust:exact}h1{font-family:Georgia,serif;font-style:italic;margin:2px 0 0;font-size:28px}.kicker{font-family:ui-monospace,monospace;font-size:10px;letter-spacing:.18em;color:${escapeXml(accent)};font-weight:700;text-transform:uppercase}.row{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #18181B;padding-bottom:10px;margin-bottom:16px}.grid{display:grid;grid-template-columns:270px 1fr;gap:20px;margin-bottom:18px;align-items:start}.card{border:1px solid #D4D4D8;border-radius:8px;padding:12px;background:#FAF8F4;font-size:12px;line-height:1.45}.mono{font-family:ui-monospace,monospace;font-size:10px;color:#52525B}.list{margin:6px 0 0;padding:0;list-style:none}.list li{margin-bottom:4px}.lines{margin-top:8px}.line{height:24px;border-bottom:1px dashed #A1A1AA}.label{font-family:ui-monospace,monospace;font-size:9px;letter-spacing:.14em;text-transform:uppercase;color:#52525B;font-weight:700;margin-bottom:6px}</style></head><body>
<div class="row"><div><div class="kicker">${escapeXml(studioName)} // ${escapeXml(brandSub)}</div><h1>${escapeXml(input.title)}</h1>${input.subtitle ? `<div class="mono" style="margin-top:3px">${escapeXml(input.subtitle)}</div>` : ''}</div><div class="mono" style="text-align:right"><div><strong>${escapeXml(input.mindLabel)}</strong></div><div>${escapeXml(input.dateStr)}</div><div>EVAL ${escapeXml(input.evalLabel)} · ${escapeXml(input.wdlText)}</div></div></div>
<div class="grid"><div>${input.boardSvg}<div class="mono" style="margin-top:6px;word-break:break-all">FEN: ${escapeXml(input.fen)}</div></div>
<div style="display:flex;flex-direction:column;gap:12px">
<div class="card"><div class="label">${escapeXml(input.phaseLabel ?? '3-Step Study Checklist')}</div><ul class="list">${safeChecklist}</ul></div>
${input.coach ? `<div class="card"><div class="label">Offline Coach Note</div><strong>${escapeXml(input.coach.headline)}</strong><div style="margin-top:4px;color:#3F3F46">${escapeXml(input.coach.summary)}</div></div>` : ''}
${input.moveText ? `<div class="card"><div class="label">Move Chronicle</div><div class="mono" style="font-size:11px;color:#18181B">${escapeXml(input.moveText)}</div></div>` : ''}
</div></div>
<div style="margin-bottom:18px"><div class="label">Decision Tree Snapshot</div>${input.treeSvg}</div>
<div><div class="label">Handwritten Study Notes</div><div class="lines">${'<div class="line"></div>'.repeat(8)}</div></div>
${footerNote ? `<div class="mono" style="margin-top:16px;padding-top:8px;border-top:1px solid #D4D4D8;text-align:center">${escapeXml(footerNote)}</div>` : ''}
</body></html>`;
}
