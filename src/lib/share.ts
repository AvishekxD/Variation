import type { BoardMark, SharePayload } from '@/types/chess';

export function distToSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const l2 = dx * dx + dy * dy;
  if (l2 === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / l2));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

export function extractArrowChains(marks: BoardMark[], currentPly: number): BoardMark[][] {
  const conns = marks.filter(
    (m) => m.kind === 'connector' && (m.ply === null || m.ply === undefined || m.ply === currentPly)
  );
  const used = new Set<string>();
  const chains: BoardMark[][] = [];
  const startNodes = conns.filter((c) => !conns.some((o) => o.toR === c.fromR && o.toC === c.fromC));
  const ordered = [...startNodes, ...conns.filter((c) => !startNodes.includes(c))];
  for (const seed of ordered) {
    if (used.has(seed.id)) continue;
    const chain: BoardMark[] = [seed];
    used.add(seed.id);
    let cur = seed;
    while (true) {
      const nxt = conns.find((c) => !used.has(c.id) && c.fromR === cur.toR && c.fromC === cur.toC);
      if (!nxt) break;
      chain.push(nxt);
      used.add(nxt.id);
      cur = nxt;
    }
    chains.push(chain);
  }
  return chains;
}

export function encodeShareHash(obj: SharePayload): string {
  const json = JSON.stringify(obj);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeShareHash(str: string): SharePayload {
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/');
  const pad = b64 + '==='.slice((b64.length + 3) % 4);
  const bin = atob(pad);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes)) as SharePayload;
}
