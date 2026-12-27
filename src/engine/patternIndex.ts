import { GM_THEATER_GAMES } from '@/data/gmTheater';
import { applyMove, parseFEN, parseSANMove } from '@/engine/chessEngine';
import type { ChessState, GmStudy, PatternSignature, PawnStructureId, PieceType } from '@/types/chess';

const STRUCTURE_META: Record<PawnStructureId, { label: string; plans: string[] }> = {
  carlsbad: {
    label: 'Carlsbad Structure',
    plans: ['Minority attack (b4–b5) to create backward c6/d5 weakness', 'Central break e3–e4 vs kingside play (...Ne4, ...f5–f4)']
  },
  isolani: {
    label: 'Isolated Queen’s Pawn (IQP)',
    plans: ['Active side: use e5/c5 outposts, lift rooks, strike d4–d5', 'Defending side: blockade d-pawn, trade minors, steer into endgame']
  },
  hanging_pawns: {
    label: 'Hanging Pawns (c/d pair)',
    plans: ['Keep central tension until d4–d5 or c4–c5 breakthrough opens lines', 'Defending side: provoke advance and blockade the fixed square']
  },
  hedgehog: {
    label: 'Hedgehog Setup',
    plans: ['Black waits coiled for ...b5 or ...d5 counter-break', 'White restrains breaks and improves rook pressure on d-file']
  },
  maroczy: {
    label: 'Maróczy Bind (c4 + e4)',
    plans: ['Clamp d5 permanently with pieces on d4/c4/e4', 'Black fights for freedom with ...b5, ...d5, or ...f5']
  },
  kid_locked: {
    label: 'King’s Indian Locked Center',
    plans: ['White raids the queenside with c4–c5', 'Black attacks the kingside with ...f5–f4 and pawn storm']
  },
  french_chain: {
    label: 'French Pawn Chain',
    plans: ['Attack the base of the opponent’s chain (c5 / f4)', 'Watch bad light-squared bishop vs good knight outposts']
  },
  caro_slav: {
    label: 'Caro-Slav Triangle',
    plans: ['Develop light-squared bishop outside or reinforce d5', 'Challenge White’s center with ...c5 or ...e5']
  },
  stonewall: {
    label: 'Stonewall Wedge',
    plans: ['Control the e5/e4 outpost permanently', 'Guard the weak square behind the advanced f-pawn (e6/e3)']
  },
  benoni: {
    label: 'Benoni Structure',
    plans: ['White pushes e4–e5 down the center', 'Black uses the open e-file and queenside majority (...b5)']
  },
  open_center: {
    label: 'Open Center',
    plans: ['Prioritize development, king safety, and open-file rook control', 'Create tactical pins and passed-pawn races']
  },
  endgame_pure: {
    label: 'Pure Endgame Skeleton',
    plans: ['Activate the king immediately toward the center', 'Apply Rule of the Square, opposition, and rook activity behind passers']
  },
  balanced: {
    label: 'Flexible / Classical',
    plans: ['Complete development and maintain pawn-break flexibility', 'Target the opponent’s weakest color complex']
  }
};

function countPieces(st: ChessState): { w: Record<PieceType, number>; b: Record<PieceType, number> } {
  const w: Record<PieceType, number> = { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 };
  const b: Record<PieceType, number> = { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 };
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = st.board[r][c];
      if (!p) continue;
      if (p.color === 'w') w[p.type] += 1;
      else b[p.type] += 1;
    }
  }
  return { w, b };
}

function squareColorOfPiece(st: ChessState, color: 'w' | 'b', type: PieceType): 'light' | 'dark' | null {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = st.board[r][c];
      if (p && p.color === color && p.type === type) return (r + c) % 2 === 0 ? 'light' : 'dark';
    }
  }
  return null;
}

export function classifyPattern(st: ChessState): PatternSignature {
  const counts = countPieces(st);
  const wPawns: string[] = [];
  const bPawns: string[] = [];
  const wHas = new Set<string>();
  const bHas = new Set<string>();
  const files = 'abcdefgh';

  for (let c = 0; c < 8; c++) {
    for (let r = 0; r < 8; r++) {
      const p = st.board[r][c];
      if (!p || p.type !== 'p') continue;
      const sq = `${files[c]}${8 - r}`;
      if (p.color === 'w') {
        wPawns.push(sq);
        wHas.add(sq);
      } else {
        bPawns.push(sq);
        bHas.add(sq);
      }
    }
  }

  const wFiles = new Set(wPawns.map((s) => s[0]));
  const bFiles = new Set(bPawns.map((s) => s[0]));
  const pawnHash = `w:${wPawns.join(',')}|b:${bPawns.join(',')}`;

  const wNonPawnMat = counts.w.q * 9 + counts.w.r * 5 + counts.w.b * 3 + counts.w.n * 3;
  const bNonPawnMat = counts.b.q * 9 + counts.b.r * 5 + counts.b.b * 3 + counts.b.n * 3;
  const totMat = wNonPawnMat + bNonPawnMat;
  const phase: 'opening' | 'middlegame' | 'endgame' =
    totMat <= 26 || (counts.w.q === 0 && counts.b.q === 0 && totMat <= 34)
      ? 'endgame'
      : st.fullMove <= 10
        ? 'opening'
        : 'middlegame';

  // Material endgame tag
  const mKey = (k: Record<PieceType, number>) =>
    `${k.q ? `${k.q}Q` : ''}${k.r ? `${k.r}R` : ''}${k.b ? `${k.b}B` : ''}${k.n ? `${k.n}N` : ''}${k.p ? `${k.p}P` : ''}` || 'K';
  const materialKey = `${mKey(counts.w)} vs ${mKey(counts.b)}`;

  let endgameTag = 'Middlegame / Full Board';
  if (phase === 'endgame') {
    const minorOnly = counts.w.q === 0 && counts.b.q === 0 && counts.w.r === 0 && counts.b.r === 0;
    if (wNonPawnMat === 0 && bNonPawnMat === 0) endgameTag = 'K+P Pawn Endgame';
    else if (counts.w.q === 0 && counts.b.q === 0 && (counts.w.r > 0 || counts.b.r > 0) && counts.w.b + counts.w.n + counts.b.b + counts.b.n === 0) endgameTag = 'Rook Endgame';
    else if (counts.w.q + counts.b.q > 0 && counts.w.r + counts.b.r + counts.w.b + counts.w.n + counts.b.b + counts.b.n === 0) endgameTag = 'Queen Endgame';
    else if (minorOnly && counts.w.b === 1 && counts.b.b === 1 && counts.w.n === 0 && counts.b.n === 0) {
      const wb = squareColorOfPiece(st, 'w', 'b');
      const bb = squareColorOfPiece(st, 'b', 'b');
      endgameTag = wb && bb && wb !== bb ? 'Opposite-Color Bishops' : 'Same-Color Bishops';
    } else if (minorOnly && (counts.w.b > 0 || counts.b.b > 0) && (counts.w.n > 0 || counts.b.n > 0)) endgameTag = 'Bishop vs Knight';
    else if (minorOnly && counts.w.b === 0 && counts.b.b === 0) endgameTag = 'Knight Endgame';
    else endgameTag = 'Complex Endgame';
  }

  // Structural classification
  let structureId: PawnStructureId = 'balanced';
  if (totMat <= 12) {
    structureId = 'endgame_pure';
  } else if (bHas.has('a6') && bHas.has('b6') && bHas.has('d6') && bHas.has('e6') && wHas.has('c4') && wHas.has('e4')) {
    structureId = 'hedgehog';
  } else if (wHas.has('c4') && wHas.has('e4') && bHas.has('d6') && !bHas.has('c5') && !bHas.has('e5') && !wHas.has('d4')) {
    structureId = 'maroczy';
  } else if ((wHas.has('d5') && wHas.has('e4') && bHas.has('d6') && bHas.has('e5')) || (bHas.has('d4') && bHas.has('e5') && wHas.has('d3') && wHas.has('e4'))) {
    structureId = 'kid_locked';
  } else if ((wHas.has('d4') && wHas.has('e5') && bHas.has('d5') && bHas.has('e6')) || (bHas.has('d5') && bHas.has('e4') && wHas.has('d4') && wHas.has('e3'))) {
    structureId = 'french_chain';
  } else if ((wHas.has('c3') && wHas.has('d4') && wHas.has('e3') && wHas.has('f4')) || (bHas.has('c6') && bHas.has('d5') && bHas.has('e6') && bHas.has('f5'))) {
    structureId = 'stonewall';
  } else if (wHas.has('d5') && bHas.has('c5') && (bHas.has('d6') || bHas.has('e6'))) {
    structureId = 'benoni';
  } else if ((wHas.has('d4') && !wFiles.has('c') && !wFiles.has('e')) || (bHas.has('d5') && !bFiles.has('c') && !bFiles.has('e'))) {
    structureId = 'isolani';
  } else if ((wHas.has('c4') && wHas.has('d4') && !wFiles.has('b') && !wFiles.has('e')) || (bHas.has('c5') && bHas.has('d5') && !bFiles.has('b') && !bFiles.has('e'))) {
    structureId = 'hanging_pawns';
  } else if (wHas.has('c4') && wHas.has('d4') && !wFiles.has('e') && bHas.has('d5') && bHas.has('c6') && bHas.has('e6')) {
    structureId = 'carlsbad';
  } else if (bHas.has('c6') && bHas.has('d5') && bHas.has('e6')) {
    structureId = 'caro_slav';
  } else if (!wFiles.has('d') && !wFiles.has('e') && !bFiles.has('d') && !bFiles.has('e')) {
    structureId = 'open_center';
  }

  const meta = STRUCTURE_META[structureId];
  return {
    structureId,
    structureLabel: meta.label,
    structurePlans: meta.plans,
    pawnHash,
    endgameTag,
    materialKey,
    phase,
    pieceCounts: counts
  };
}

export interface GmPatternIndexEntry {
  study: GmStudy;
  structures: PawnStructureId[];
  primaryStructure: PawnStructureId;
  primaryLabel: string;
  endgameTag: string;
}

let cachedGmIndex: GmPatternIndexEntry[] | null = null;

export function getGmPatternIndex(): GmPatternIndexEntry[] {
  if (cachedGmIndex) return cachedGmIndex;
  cachedGmIndex = GM_THEATER_GAMES.map((study) => {
    let st = parseFEN(study.startFen);
    const seen = new Set<PawnStructureId>();
    const startSig = classifyPattern(st);
    seen.add(startSig.structureId);
    let midSig = startSig;
    let endSig = startSig;
    study.moves.forEach((san, i) => {
      const mv = parseSANMove(st, san);
      if (!mv) return;
      st = applyMove(st, mv);
      const sig = classifyPattern(st);
      if (sig.structureId !== 'balanced') seen.add(sig.structureId);
      if (i === Math.floor(study.moves.length * 0.45)) midSig = sig;
      endSig = sig;
    });
    const primaryStructure = midSig.structureId !== 'balanced' ? midSig.structureId : endSig.structureId;
    return {
      study,
      structures: Array.from(seen),
      primaryStructure,
      primaryLabel: STRUCTURE_META[primaryStructure].label,
      endgameTag: endSig.endgameTag
    };
  });
  return cachedGmIndex;
}

export function getAllStructureOptions(): Array<{ id: PawnStructureId; label: string }> {
  return (Object.entries(STRUCTURE_META) as Array<[PawnStructureId, { label: string }]>).map(([id, m]) => ({
    id,
    label: m.label
  }));
}
