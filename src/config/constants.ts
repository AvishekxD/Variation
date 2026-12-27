import type { BotProfile, PieceType, TreeDir } from '@/types/chess';

export const FILES = 'abcdefgh';
export const RANKS = '87654321';

export const PIECE_VAL: Record<PieceType, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000
};

export const PIECE_MAT: Record<PieceType, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0
};

export const CENTER_SQ: readonly string[] = ['d4', 'e4', 'd5', 'e5'];
export const TREE_DIRS: readonly TreeDir[] = ['right', 'down', 'left', 'up'];
export const TREE_VERT_X_SCALE = 1.48;
export const TREE_VERT_Y_SCALE = 0.86;
export const STANDARD_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export const DRAW_COLORS: readonly string[] = ['#F5A623', '#EF4444', '#10B981', '#38BDF8', '#FAFAFA'];
export const STAMPS: readonly string[] = [
  'PIN',
  'FORK',
  'OUTPOST',
  'OVERLOAD',
  'PROPHYLAXIS',
  'ZUGZWANG',
  'ONLY MOVE',
  '!!',
  '??'
];
export const KOTOV_COLORS: readonly string[] = ['#38BDF8', '#F5A623', '#10B981', '#A78BFA'];

export const PRESETS: Record<string, { name: string; fen: string }> = {
  classic: {
    name: 'Classic Diagram (1. g4+)',
    fen: '8/6q1/6p1/4p2k/8/3n1P2/Q2B2P1/K7 w - - 0 1'
  },
  standard: {
    name: 'Full Starting Chess',
    fen: STANDARD_FEN
  },
  mate2: {
    name: 'Forced Mate-in-2 Study',
    fen: 'r1bq2r1/b4pk1/p1pp1p2/1p2pP2/1P2P1PB/P2P4/1PP2Q2/R3K2R w KQ - 0 1'
  },
  endgame: {
    name: 'Tactical Endgame Duel',
    fen: '6k1/5ppp/4p3/3pP3/2rP4/2P2R2/5PPP/6K1 w - - 0 1'
  }
};

export const BOT_PROFILES: readonly BotProfile[] = [
  { id: 'off', label: 'Analysis (Full)', elo: '—', group: 'Mode', lane: 'default', depth: 3, breadth: 3, treeNoise: 0, bias: null },
  { id: 'elo_800', label: 'Novice (~800 Elo)', elo: '800', group: 'Elo', lane: 'elo_800', depth: 2, breadth: 4, treeNoise: 340, bias: null },
  { id: 'elo_1400', label: 'Club (~1400 Elo)', elo: '1400', group: 'Elo', lane: 'elo_1400', depth: 2, breadth: 3, treeNoise: 120, bias: null },
  { id: 'elo_2000', label: 'Candidate (~2000)', elo: '2000', group: 'Elo', lane: 'elo_2000', depth: 3, breadth: 3, treeNoise: 0, bias: null },
  { id: 'elo_2600', label: 'Grandmaster (~2600)', elo: '2600', group: 'Elo', lane: 'elo_2600', depth: 4, breadth: 3, treeNoise: 0, bias: 'exact' },
  { id: 'gm_tal', label: 'Tal (Magician)', elo: '2700+', group: 'Legend', lane: 'tal', depth: 3, breadth: 4, treeNoise: 0, bias: 'tal' },
  { id: 'gm_carlsen', label: 'Carlsen (Grind)', elo: '2830+', group: 'Legend', lane: 'carlsen', depth: 3, breadth: 3, treeNoise: 0, bias: 'carlsen' },
  { id: 'gm_fischer', label: 'Fischer (Exact)', elo: '2785+', group: 'Legend', lane: 'fischer', depth: 4, breadth: 3, treeNoise: 0, bias: 'fischer' }
];

export const getBotProfile = (id: string): BotProfile =>
  BOT_PROFILES.find((b) => b.id === id) ?? BOT_PROFILES[0];

export function getLaneHex(lane: string, isDark: boolean): string {
  switch (lane) {
    case 'carlsen': return isDark ? '#38BDF8' : '#0284C7';
    case 'fischer':
    case 'diff_best': return isDark ? '#10B981' : '#059669';
    case 'diff_yours': return isDark ? '#EF4444' : '#DC2626';
    case 'gm_move': return isDark ? '#EAB308' : '#CA8A04';
    case 'elo_800': return isDark ? '#FB7185' : '#E11D48';
    case 'elo_1400': return isDark ? '#F97316' : '#EA580C';
    case 'elo_2000': return isDark ? '#22D3EE' : '#0891B2';
    case 'elo_2600': return isDark ? '#A78BFA' : '#7C3AED';
    case 'kotov_0': return '#38BDF8';
    case 'kotov_1': return '#F5A623';
    case 'kotov_2': return '#10B981';
    case 'kotov_3': return '#A78BFA';
    default: return isDark ? '#F5A623' : '#B4781E';
  }
}

export function getLaneCssVar(lane: string): string {
  if (lane === 'carlsen' || lane === 'kotov_0') return 'var(--compare-b)';
  if (lane === 'fischer' || lane === 'diff_best' || lane === 'kotov_2') return 'var(--diff-best)';
  if (lane === 'diff_yours') return 'var(--diff-yours)';
  if (lane === 'gm_move') return 'var(--gm-gold)';
  if (lane === 'elo_800') return '#FB7185';
  if (lane === 'elo_1400') return '#F97316';
  if (lane === 'elo_2000') return '#22D3EE';
  if (lane === 'elo_2600' || lane === 'kotov_3') return '#A78BFA';
  return 'var(--accent)';
}

const LANE_TAGS: Record<string, string> = {
  default: 'ENGINE',
  tal: 'TAL',
  carlsen: 'CARLSEN',
  fischer: 'FISCHER',
  elo_800: '800 ELO',
  elo_1400: '1400 ELO',
  elo_2000: '2000 ELO',
  elo_2600: '2600 GM',
  diff_yours: 'YOUR MOVE',
  diff_best: 'BEST LINE',
  gm_move: 'GM PLAYED',
  kotov_0: 'CAND C1',
  kotov_1: 'CAND C2',
  kotov_2: 'CAND C3',
  kotov_3: 'CAND C4'
};

export const getLaneTag = (lane: string): string => LANE_TAGS[lane] ?? 'ENGINE';
