import type { PawnStructureId } from '@/types/chess';

export interface LegendStyleMetric {
  label: string;
  value: number;
}

export interface LegendDecisionRule {
  title: string;
  detail: string;
}

export interface LegendSignatureGame {
  title: string;
  year: number;
  motif: string;
  gmStudyId?: string;
}

export interface LegendDossier {
  slug: string;
  botId: string;
  name: string;
  nickname: string;
  era: string;
  elo: string;
  image: string;
  tag: string;
  accentDark: string;
  accentLight: string;
  signatureMove: string;
  signatureEval: string;
  quote: string;
  summary: string;
  mentalModel: string;
  metrics: readonly LegendStyleMetric[];
  decisionRules: readonly LegendDecisionRule[];
  openings: readonly string[];
  structures: readonly PawnStructureId[];
  signatureGames: readonly LegendSignatureGame[];
}

export const LEGEND_DOSSIERS: readonly LegendDossier[] = [
  {
    slug: 'tal',
    botId: 'gm_tal',
    name: 'Mikhail Tal',
    nickname: 'The Magician from Riga',
    era: '8th World Champion · 1960–1961',
    elo: '2700+',
    image: '/images/legends/tal.png',
    tag: 'SACRIFICE & ATTACK',
    accentDark: '#F5A623',
    accentLight: '#047857',
    signatureMove: 'Be1+ !!',
    signatureEval: '+M5',
    quote: 'You must take your opponent into a deep dark forest where 2+2=5, and the path leading out is only wide enough for one.',
    summary: 'Tal weaponized initiative, piece energy, and practical human calculation limits. Where others saw material loss, he saw uncoordinated defenders and open diagonals.',
    mentalModel: 'Evaluate activity and king exposure before counting pawns. If the defender must find three only-moves in a row over the board, the sacrifice is practically winning even before the computer agrees.',
    metrics: [
      { label: 'Sharpness', value: 96 },
      { label: 'Precision', value: 88 },
      { label: 'Initiative', value: 98 },
      { label: 'Calculation', value: 95 },
      { label: 'Prophylaxis', value: 64 },
      { label: 'Endgame Grind', value: 72 }
    ],
    decisionRules: [
      { title: 'Trade material for tempo', detail: 'Give a pawn or piece whenever it strips the opponent of castling rights or pulls their queen off defense.' },
      { title: 'Count defenders, not material', detail: 'Three attacking pieces against a lone king usually overwhelm five sleepers stuck on the queenside.' },
      { title: 'Keep forcing tension alive', detail: 'Prioritize checks, piece sacrifices on f7/h7/e6, and moves that force narrow, unnatural defensive replies.' },
      { title: 'Maximize opponent clock burden', detail: 'In practical play, choose the line that creates the highest defensive difficulty over quiet equality.' }
    ],
    openings: ['Sicilian Defense (Najdorf / Scheveningen)', 'King’s Indian Defense', 'Benoni / Benko Structures', 'Ruy Lopez Open & Marshall'],
    structures: ['open_center', 'isolani', 'benoni', 'kid_locked'],
    signatureGames: [
      { title: 'Classic Greek Gift Sacrifice', year: 1960, motif: 'Bxh7+! tearing open the castled king', gmStudyId: 'greek-gift' },
      { title: 'The Immortal Game Motif', year: 1851, motif: 'Relentless piece sacrifice for king hunt', gmStudyId: 'immortal-game' },
      { title: "Morphy's Opera Game", year: 1858, motif: 'Pure tempo & deflection finale', gmStudyId: 'morphy-opera' }
    ]
  },
  {
    slug: 'carlsen',
    botId: 'gm_carlsen',
    name: 'Magnus Carlsen',
    nickname: 'The Endgame Grinder',
    era: '16th World Champion · 2013–2023',
    elo: '2830+',
    image: '/images/legends/carlsen.png',
    tag: 'PROPHYLAXIS & SQUEEZE',
    accentDark: '#38BDF8',
    accentLight: '#0F766E',
    signatureMove: 'Kh1',
    signatureEval: '+1.4',
    quote: 'I try to find the move that keeps the maximum number of winning chances while eliminating every trace of counterplay.',
    summary: 'Carlsen wins from positions engines call 0.00 by refusing premature simplification, anticipating opponent counterplay moves ahead, and converting micro-advantages in the endgame.',
    mentalModel: 'Play the position, not memorized opening theory. Ask "what does my opponent want?" on every turn, extinguish it prophylactically, and push the resulting two-result endgame for 40 moves.',
    metrics: [
      { label: 'Sharpness', value: 58 },
      { label: 'Precision', value: 96 },
      { label: 'Initiative', value: 82 },
      { label: 'Calculation', value: 94 },
      { label: 'Prophylaxis', value: 98 },
      { label: 'Endgame Grind', value: 99 }
    ],
    decisionRules: [
      { title: 'Kill counterplay before attacking', detail: 'One quiet waiting move (Kh1 / h3 / a4) that neutralizes the opponent’s only break often wins the game effortlessly.' },
      { title: 'Value two-result positions', detail: 'A safe +0.3 position with zero losing risk outperforms a chaotic +0.7 sideline memorized to move 24.' },
      { title: 'Convert activity into structure', detail: 'Induce permanent pawn weaknesses (isolated d-pawn, bad bishop, backward c-pawn), then trade queens into a painless squeeze.' },
      { title: 'Stay relentless in equal endgames', detail: 'Small inaccuracies compound exponentially after move 40 when clock pressure sets in.' }
    ],
    openings: ['London & Catalan Systems', 'Ruy Lopez (Anti-Berlin)', 'Caro-Kann & Slav Defense', 'Queen’s Gambit Declined'],
    structures: ['carlsbad', 'hedgehog', 'maroczy', 'endgame_pure'],
    signatureGames: [
      { title: 'The Lucena Bridge', year: 1497, motif: 'Exact rook-endgame winning bridge', gmStudyId: 'lucena-bridge' },
      { title: 'Opposition & Key Squares', year: 1920, motif: 'Geometry-first K+P conversion', gmStudyId: 'opposition-key-squares' },
      { title: 'Saavedra Underpromotion Study', year: 1895, motif: 'Hidden finesse to win a drawn endgame', gmStudyId: 'saavedra-study' }
    ]
  },
  {
    slug: 'fischer',
    botId: 'gm_fischer',
    name: 'Bobby Fischer',
    nickname: 'Pure Exactness',
    era: '11th World Champion · 1972–1975',
    elo: '2785+',
    image: '/images/legends/fischer.png',
    tag: 'FORCING PRECISION',
    accentDark: '#10B981',
    accentLight: '#059669',
    signatureMove: 'Qf7+',
    signatureEval: '+4.8',
    quote: 'I don’t believe in psychology. I believe in good moves.',
    summary: 'Fischer combined classical harmony with ruthless tactical concreteness. Every piece had an active job, every bishop pair was treasured, and every mistake met an immediate punishing sequence.',
    mentalModel: 'Seek objective truth in the position. Harmonize pieces cleanly in the opening, fight unconditionally for the open center, and punish structural concessions with exact, unemotional calculation.',
    metrics: [
      { label: 'Sharpness', value: 84 },
      { label: 'Precision', value: 98 },
      { label: 'Initiative', value: 92 },
      { label: 'Calculation', value: 97 },
      { label: 'Prophylaxis', value: 88 },
      { label: 'Endgame Grind', value: 94 }
    ],
    decisionRules: [
      { title: 'Punish tempo waste immediately', detail: 'Fischer never let an opponent delay castling or grab a poisoned flank pawn without forcing an immediate concrete crisis.' },
      { title: 'Fight for the bishop pair', detail: 'Open diagonals multiply long-range power — trade knights for bishops when the board opens up.' },
      { title: 'Play concrete, objective lines', detail: 'Verify every candidate move against the strongest reply rather than hoping for an oversight.' },
      { title: 'Transition smoothly into winning endgames', detail: 'Take the simplest clean conversion once a decisive tactical advantage is secured.' }
    ],
    openings: ['Ruy Lopez Exchange & Mainline', 'Sicilian Sozin (6.Bc4)', 'King’s Indian Defense', 'Grünfeld Defense'],
    structures: ['isolani', 'french_chain', 'open_center', 'caro_slav'],
    signatureGames: [
      { title: "Philidor's Legacy", year: 1775, motif: 'Exact forced smothered mate net', gmStudyId: 'philidor-legacy' },
      { title: 'Double-Check Queen Sacrifice', year: 1910, motif: 'Objective forcing mate sequence', gmStudyId: 'reti-tartakower' },
      { title: 'The Evergreen Game', year: 1852, motif: 'Harmonious piece coordination finale', gmStudyId: 'evergreen-game' }
    ]
  }
];

export function getLegendBySlug(slug: string): LegendDossier | undefined {
  return LEGEND_DOSSIERS.find((l) => l.slug === slug);
}
