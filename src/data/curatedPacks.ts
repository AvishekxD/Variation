import type { CuratedOpeningPack } from '@/types/chess';

export const CURATED_OPENING_PACKS: readonly CuratedOpeningPack[] = [
  {
    id: 'pack_italian_core',
    title: 'Italian Game — Classical Core',
    category: 'Opening',
    side: 'w',
    level: '1200–2100',
    description: 'Essential quiet Giuoco Pianissimo moves targeting f7 and central d4 breaks.',
    cards: [
      {
        fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3',
        side: 'w',
        expectedSan: 'Bc4',
        expectedSanDE: 'Lc4',
        promptLabel: '1.e4 e5 2.Nf3 Nc6',
        note: 'Develop with tempo eyeing f7 and preparing O-O + c3.',
        tags: ['ITALIAN', 'DEVELOPMENT']
      },
      {
        fen: 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4',
        side: 'w',
        expectedSan: 'd3',
        expectedSanDE: 'd3',
        promptLabel: '3.Bc4 Bc5 4.?',
        note: 'Solid Giuoco Pianissimo setup preserving flexibility.',
        tags: ['ITALIAN', 'PLAN']
      },
      {
        fen: 'r1bqk2r/ppp2ppp/2np1n2/2b1p3/2B1P3/3P1N2/PPP2PPP/RNBQK2R w KQkq - 0 5',
        side: 'w',
        expectedSan: 'c3',
        expectedSanDE: 'c3',
        promptLabel: '4.d3 d6',
        note: 'Prepare b4/d4 expansion while giving the bishop an escape square.',
        tags: ['ITALIAN', 'CENTER']
      }
    ]
  },
  {
    id: 'pack_najdorf_survival',
    title: 'Sicilian Najdorf — Survival Kit',
    category: 'Opening',
    side: 'b',
    level: '1500–2300',
    description: 'Critical Black anchor moves against the sharpest Open Sicilian setups.',
    cards: [
      {
        fen: 'rnbqkb1r/pp2pppp/3p1n2/8/3NP3/2N5/PPP2PPP/R1BQKB1R b KQkq - 2 5',
        side: 'b',
        expectedSan: 'a6',
        expectedSanDE: 'a6',
        promptLabel: '1.e4 c5 2.Nf3 d6 3.d4 cxd4 4.Nxd4 Nf6 5.Nc3',
        note: 'Stops Bb5/Nb5 forever and prepares queenside expansion ...e5/...b5.',
        tags: ['NAJDORF', 'PROPHYLAXIS']
      },
      {
        fen: 'rnbqkb1r/1p2pppp/p2p1n2/6B1/3NP3/2N5/PPP2PPP/R2QKB1R b KQkq - 1 6',
        side: 'b',
        expectedSan: 'e6',
        expectedSanDE: 'e6',
        promptLabel: '6.Bg5',
        note: 'Classic resilient answer blunting the Bg5 pin and preparing ...Nbd7/...Be7.',
        tags: ['NAJDORF', 'MAINLINE']
      }
    ]
  },
  {
    id: 'pack_endgame_essentials',
    title: 'Lucena & Philidor Endgame Toolkit',
    category: 'Endgame',
    side: 'w',
    level: '1300–2400',
    description: 'Must-know rook endgame bridges and active defensive setups.',
    cards: [
      {
        fen: '1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1',
        side: 'w',
        expectedSan: 'Rc4',
        expectedSanDE: 'Tc4',
        promptLabel: 'Lucena Position — Building the Bridge',
        note: 'Lift the rook to the 4th rank so it can shield your king on e4/d4.',
        tags: ['LUCENA', 'ENDGAME']
      },
      {
        fen: '8/8/8/3k4/3P4/3K4/8/8 w - - 0 1',
        side: 'w',
        expectedSan: 'Ke3',
        expectedSanDE: 'Ke3',
        promptLabel: 'K+P Endgame — Wait / Opposition',
        note: 'Keep the king active without allowing Black to seize decisive opposition.',
        tags: ['OPPOSITION', 'ENDGAME']
      }
    ]
  },
  {
    id: 'pack_classic_tactics',
    title: 'Signature Attacking Motifs',
    category: 'Structure',
    side: 'w',
    level: '1200–2200',
    description: 'Forcing sacrifices and deflection nets inspired by Morphy & Classic Masters.',
    cards: [
      {
        fen: '6Q1/5P2/8/4P2k/8/3n1P2/Q2B2P1/K7 w - - 0 1',
        side: 'w',
        expectedSan: 'g4+',
        expectedSanDE: 'g4+',
        promptLabel: 'Classic Diagram (1. g4+)',
        note: 'Forcing pawn check drives the Black king into a mating net.',
        tags: ['CHECK', 'FORCING']
      },
      {
        fen: '4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 1 16',
        side: 'w',
        expectedSan: 'Qb8+',
        expectedSanDE: 'Db8+',
        promptLabel: "Morphy's Opera Finale (16.?)",
        note: 'Deflects the d7 knight to unleash 17.Rd8#!',
        tags: ['DEFLECTION', 'OPERA']
      }
    ]
  }
];
