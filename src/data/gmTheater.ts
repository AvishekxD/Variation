import { STANDARD_FEN } from '@/config/constants';
import type { GmStudy } from '@/types/chess';

export const GM_THEMES: readonly string[] = [
  'Sacrifices',
  'Mating Nets',
  'King Hunts',
  'Endgame Squeezes',
  'Central Domination',
  'Prophylaxis'
];

export const SAMPLE_SCANS: ReadonlyArray<{ id: string; label: string; pgn: string }> = [
  {
    id: 'sample-fork',
    label: 'Royal Fork & Shield Collapse',
    pgn: '1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 4. Ng5 d5 5. exd5 Nxd5 6. Nxf7 Kxf7 7. Qf3+ Ke6 8. Nc3 Nce7 9. d4 c6 10. O-O'
  },
  {
    id: 'sample-drop',
    label: 'Dropped Bishop & Center Slip',
    pgn: '1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. Bg5 Be7 5. e3 O-O 6. Nf3 Nbd7 7. Qc2 c6 8. Bd3 dxc4 9. Bxc4 Nd5 10. Bxe7 Qxe7'
  }
];

export const GM_THEATER_GAMES: readonly GmStudy[] = [
  {
    id: 'morphy-opera',
    title: "Morphy's Opera Game",
    players: 'Paul Morphy vs Duke Karl & Count Isouard',
    year: 1858,
    event: 'Paris Opera House',
    themes: ['Sacrifices', 'Mating Nets', 'Central Domination'],
    startFen: STANDARD_FEN,
    moves: ['e4','e5','Nf3','d6','d4','Bg4','dxe5','Bxf3','Qxf3','dxe5','Bc4','Nf6','Qb3','Qe7','Nc3','c6','Bg5','b5','Nxb5','cxb5','Bxb5+','Nbd7','O-O-O','Rd8','Rxd7','Rxd7','Rd1','Qe6','Bxd7+','Nxd7','Qb8+','Nxb8','Rd8#'],
    checklist: ['Mobilize every piece toward the uncastled king', 'Pin and overload defenders along the d-file & b5–e8 diagonal', 'Deflect d7 with Qb8+!! for bishop-backed mate'],
    phases: [
      { label: 'Opening Plan', startPly: 0, endPly: 11, goal: 'Lead in development and target f7.' },
      { label: 'Buildup', startPly: 12, endPly: 17, goal: 'Pin Nf6 and stall castling.' },
      { label: 'Execution', startPly: 18, endPly: 29, goal: 'Rip open the center and pile onto d7.' },
      { label: 'Finish', startPly: 30, endPly: 32, goal: 'Deflect the knight for Rd8#.' }
    ],
    decisions: [
      { ply: 18, prompt: 'Black kicked your bishop with 9...b5. Keep the attack blazing!', hint: 'Crash straight through the queenside pawns.', gmNote: '10. Nxb5! opens the b5–e8 pin.', arrows: [{ from: 'c3', to: 'b5', color: '#EAB308' }, { from: 'b5', to: 'e8', color: '#EF4444', dashed: true }] },
      { ply: 30, prompt: 'Find the immortal forced mate in 2!', hint: 'Drag the d7 knight off the back rank.', gmNote: '16. Qb8+!! Nxb8 17. Rd8#.', arrows: [{ from: 'b3', to: 'b8', color: '#EAB308' }, { from: 'g5', to: 'd8', color: '#10B981', dashed: true }] }
    ]
  },
  {
    id: 'reti-tartakower',
    title: 'Double-Check Queen Sacrifice',
    players: 'Richard Réti vs Savielly Tartakower',
    year: 1910,
    event: 'Vienna Tournament',
    themes: ['Sacrifices', 'Mating Nets', 'King Hunts'],
    startFen: STANDARD_FEN,
    moves: ['e4','c6','d4','d5','Nc3','dxe4','Nxe4','Nf6','Qd3','e5','dxe5','Qa5+','Bd2','Qxe5','O-O-O','Nxe4','Qd8+','Kxd8','Bg5+','Kc7','Bd8#'],
    checklist: ['Castle queenside aiming Rd1 down the d-file', 'Lure Black king onto d8 with Qd8+!!', 'Deliver discovered double check Bg5+ → Bd8#'],
    phases: [
      { label: 'Opening', startPly: 0, endPly: 9, goal: 'Contest open central lines.' },
      { label: 'Alignment', startPly: 10, endPly: 15, goal: 'Stack Rd1 behind Bd2 and Qd3.' },
      { label: 'Double Check', startPly: 16, endPly: 20, goal: 'Force the king onto the kill zone.' }
    ],
    decisions: [
      { ply: 16, prompt: 'Black grabbed Nxe4. Find the shock queen sacrifice!', hint: 'Look behind your d2 bishop.', gmNote: '9. Qd8+!! Kxd8 10. Bg5+ double check!', arrows: [{ from: 'd3', to: 'd8', color: '#EAB308' }, { from: 'd1', to: 'd8', color: '#EF4444', dashed: true }] }
    ]
  },
  {
    id: 'lucena-bridge',
    title: 'The Lucena Bridge',
    players: 'Classic Rook Endgame Technique',
    year: 1497,
    event: 'Essential Endgame Study',
    themes: ['Endgame Squeezes', 'Prophylaxis'],
    startFen: '4K3/1k2P3/8/8/8/8/r7/2R5 w - - 0 1',
    moves: ['Rc4','Re2','Kd7','Rd2+','Ke6','Re2+','Kd6','Rd2+','Ke5','Re2+','Re4','Rxe4+','Kxe4','Kc7','e8=Q'],
    checklist: ['Lift rook to the 4th rank FIRST', 'Walk king out down the e-file', 'Block the final check with Re4!'],
    phases: [
      { label: 'Lift Rook', startPly: 0, endPly: 1, goal: 'Reserve the 4th rank bridge.' },
      { label: 'King Ladder', startPly: 2, endPly: 9, goal: 'Advance safely guarding e7.' },
      { label: 'Bridge', startPly: 10, endPly: 14, goal: 'Shield checks forever with Re4!.' }
    ],
    decisions: [
      { ply: 0, prompt: 'What is the single classic first move to win this rook endgame?', hint: 'Prepare a horizontal shield on the 4th rank.', gmNote: '1. Rc4! prepares the e4 bridge.', arrows: [{ from: 'c1', to: 'c4', color: '#EAB308' }, { from: 'c4', to: 'e4', color: '#10B981', dashed: true }] },
      { ply: 10, prompt: 'Shut down Black’s checks immediately!', hint: 'Step your rook straight onto e4.', gmNote: '6. Re4! wins effortlessly.', arrows: [{ from: 'c4', to: 'e4', color: '#EAB308' }] }
    ]
  },
  {
    id: 'philidor-legacy',
    title: "Philidor's Legacy",
    players: 'Classic Smothered Mate',
    year: 1775,
    event: 'Timeless Tactical Study',
    themes: ['Mating Nets', 'Sacrifices', 'King Hunts'],
    startFen: '5r1k/6pp/3N4/8/8/1Q6/5PPP/6K1 w - - 0 1',
    moves: ['Nf7+','Kg8','Nh6+','Kh8','Qg8+','Rxg8','Nf7#'],
    checklist: ['Drive king onto g8', 'Trigger double check Nh6+', 'Force self-block Qg8+ Rxg8 Nf7#'],
    phases: [
      { label: 'Setup', startPly: 0, endPly: 1, goal: 'Put king on the Queen diagonal.' },
      { label: 'Double Check', startPly: 2, endPly: 3, goal: 'Corner king on h8.' },
      { label: 'Smothered Finish', startPly: 4, endPly: 6, goal: 'Entomb king behind its rook.' }
    ],
    decisions: [
      { ply: 4, prompt: 'Seal the smothered checkmate!', hint: 'Make Black’s rook block g8.', gmNote: '3. Qg8+!! Rxg8 4. Nf7#.', arrows: [{ from: 'b3', to: 'g8', color: '#EAB308' }, { from: 'h6', to: 'f7', color: '#10B981', dashed: true }] }
    ]
  },
  {
    id: 'pawn-breakthrough',
    title: 'The 3-vs-3 Pawn Breakthrough',
    players: 'Classic Promotion Geometry',
    year: 1902,
    event: 'Essential Pawn Endgame',
    themes: ['Endgame Squeezes', 'Sacrifices'],
    startFen: '8/ppp3k1/8/PPP5/8/8/6K1/8 w - - 0 1',
    moves: ['b6','cxb6','a6','bxa6','c6','Kf6','c7','Ke7','c8=Q'],
    checklist: ['Sacrifice middle pawn b6!', 'Deflect with a6!', 'Outrun the enemy king to c8'],
    phases: [
      { label: 'Split', startPly: 0, endPly: 1, goal: 'Attack a7 & c7 simultaneously.' },
      { label: 'Deflect', startPly: 2, endPly: 3, goal: 'Clear the c6 path.' },
      { label: 'Promote', startPly: 4, endPly: 8, goal: 'Race outside the king’s square.' }
    ],
    decisions: [
      { ply: 0, prompt: 'Break through the symmetrical 3-vs-3 pawns!', hint: 'Push the middle pawn first.', gmNote: '1. b6! wins regardless of recapture.', arrows: [{ from: 'b5', to: 'b6', color: '#EAB308' }] }
    ]
  },
  {
    id: 'immortal-game',
    title: 'The Immortal Game',
    players: 'Adolf Anderssen vs Lionel Kieseritzky',
    year: 1851,
    event: 'London Café Match',
    themes: ['Sacrifices', 'King Hunts', 'Mating Nets'],
    startFen: STANDARD_FEN,
    moves: ['e4','e5','f4','exf4','Bc4','Qh4+','Kf1','b5','Bxb5','Nf6','Nf3','Qh6','d3','Nh5','Nh4','Qg5','Nf5','c6','g4','Nf6','Rg1','cxb5','h4','Qg6','h5','Qg5','Qf3','Ng8','Bxf4','Qf6','Nc3','Bc5','Nd5','Qxb2','Bd6','Bxg1','e5','Qxa1+','Ke2','Na6','Nxg7+','Kd8','Qf6+','Nxf6','Be7#'],
    checklist: ['Sacrifice BOTH rooks & a bishop for tempo', 'Encircle Black’s king with knights & bishops', 'Deliver pure minor-piece mate with Be7#'],
    phases: [
      { label: 'Gambit Storm', startPly: 0, endPly: 27, goal: 'Gain tempo attacking Black’s queen.' },
      { label: 'Double Rook Sac', startPly: 28, endPly: 39, goal: 'Ignore the a1/g1 rooks for lethal encirclement.' },
      { label: 'Minor Piece Mate', startPly: 40, endPly: 44, goal: 'Sacrifice Qf6+!! for Be7#.' }
    ],
    decisions: [
      { ply: 42, prompt: 'Black’s queen sits in your camp — find Anderssen’s immortal mate in 2!', hint: 'Deflect the g8 knight from guarding e7.', gmNote: '22. Qf6+!! Nxf6 23. Be7# seals immortality.', arrows: [{ from: 'f3', to: 'f6', color: '#EAB308' }, { from: 'd6', to: 'e7', color: '#10B981', dashed: true }] }
    ]
  },
  {
    id: 'evergreen-game',
    title: 'The Evergreen Game',
    players: 'Adolf Anderssen vs Jean Dufresne',
    year: 1852,
    event: 'Berlin Classic',
    themes: ['Sacrifices', 'Mating Nets', 'King Hunts'],
    startFen: STANDARD_FEN,
    moves: ['e4','e5','Nf3','Nc6','Bc4','Bc5','b4','Bxb4','c3','Ba5','d4','exd4','O-O','d3','Qb3','Qf6','e5','Qg6','Re1','Nge7','Ba3','b5','Qxb5','Rb8','Qa4','Bb6','Nbd2','Bb7','Ne4','Qf5','Bxd3','Qh5','Nf6+','gxf6','exf6','Rg8','Rad1','Qxf3','Rxe7+','Nxe7','Qxd7+','Kxd7','Bf5+','Ke8','Bd7+','Kf8','Bxe7#'],
    checklist: ['Spot why g2 is pinned after 19...Qxf3', 'Sacrifice rook AND queen to drag the king onto the open d-file', 'Finish with the stunning double-check mate 24. Bxe7#'],
    phases: [
      { label: 'Evans Gambit', startPly: 0, endPly: 21, goal: 'Seize rapid open lines.' },
      { label: 'Pin Trap', startPly: 22, endPly: 37, goal: 'Place Rad1 ready to spring against e8.' },
      { label: 'Evergreen Finish', startPly: 38, endPly: 46, goal: 'Rxe7+!! Qxd7+!! Bf5+!! Bxe7#.' }
    ],
    decisions: [
      { ply: 40, prompt: 'White just played 20. Rxe7+ Nxe7. Strike with the iconic queen sacrifice!', hint: 'Drag the king onto the d-file for double check.', gmNote: '21. Qxd7+!! Kxd7 22. Bf5+ Ke8 23. Bd7+ Kf8 24. Bxe7#.', arrows: [{ from: 'a4', to: 'd7', color: '#EAB308' }, { from: 'd1', to: 'd7', color: '#EF4444', dashed: true }] }
    ]
  },
  {
    id: 'saavedra-study',
    title: 'Saavedra Underpromotion Study',
    players: 'Fernando Saavedra',
    year: 1895,
    event: 'Glasgow Endgame Miracle',
    themes: ['Endgame Squeezes', 'Prophylaxis'],
    startFen: '8/8/1KP5/3r4/8/8/8/k7 w - - 0 1',
    moves: ['c7','Rd6+','Kb5','Rd5+','Kb4','Rd4+','Kb3','Rd3+','Kc2','Rd4','c8=R','Ra4','Kb3'],
    checklist: ['Walk down the staircase escaping checks', 'Spot why c8=Q?? allows Rc4+! stalemate', 'Underpromote to c8=R! attacking a4 and threatening mate'],
    phases: [
      { label: 'Staircase', startPly: 0, endPly: 9, goal: 'Dodge rook checks until attacking d3.' },
      { label: 'Underpromotion', startPly: 10, endPly: 12, goal: 'Choose Rook over Queen to dodge stalemate.' }
    ],
    decisions: [
      { ply: 10, prompt: 'Black threatens Rc4+! stalemate if you promote to a Queen. Find the win!', hint: 'Pick the piece that avoids stalemate on c4.', gmNote: '6. c8=R! threatens Ra8+ and 7. Kb3! after 6...Ra4.', arrows: [{ from: 'c7', to: 'c8', color: '#EAB308' }] }
    ]
  },
  {
    id: 'legals-mate',
    title: "Légal's Mate Opening Trap",
    players: 'Sire de Légal',
    year: 1750,
    event: 'Paris Café de la Régence',
    themes: ['Sacrifices', 'Mating Nets'],
    startFen: STANDARD_FEN,
    moves: ['e4','e5','Nf3','d6','Bc4','Bg4','Nc3','g6','Nxe5','Bxd1','Bxf7+','Ke7','Nd5#'],
    checklist: ['Break the relative pin with Nxe5!', 'Strike f7 to deny the king d8/e8', 'Deliver classic three-minor-piece mate 7. Nd5#'],
    phases: [
      { label: 'Setup', startPly: 0, endPly: 7, goal: 'Invite the tempting queen grab.' },
      { label: 'Sacrifice', startPly: 8, endPly: 12, goal: 'Bxf7+ Ke7 Nd5#.' }
    ],
    decisions: [
      { ply: 8, prompt: 'Black pinned your f3 knight with Bg4. Punish 4...g6?!', hint: 'Ignore your queen and attack e5 & f7.', gmNote: '5. Nxe5! Bxd1 6. Bxf7+ Ke7 7. Nd5#.', arrows: [{ from: 'f3', to: 'e5', color: '#EAB308' }, { from: 'c4', to: 'f7', color: '#10B981', dashed: true }] }
    ]
  },
  {
    id: 'greek-gift',
    title: 'Classic Greek Gift Sacrifice',
    players: 'Essential Bxh7+! Pattern',
    year: 1900,
    event: 'Foundational Attack',
    themes: ['Sacrifices', 'King Hunts', 'Mating Nets'],
    startFen: 'r1bq1rk1/pppn1ppp/4p3/3pP3/3P4/3B1N2/PP3PPP/R1BQK2R w KQ - 0 1',
    moves: ['Bxh7+','Kxh7','Ng5+','Kg8','Qh5','Re8','Qxf7+','Kh8','Qh5+','Kg8','Qh7+','Kf8','Qh8+','Ke7','Qxg7#'],
    checklist: ['Notice e5 kicks away Nf6 leaving h7 unguarded', 'Sacrifice Bxh7+! followed by Ng5+ and Qh5', 'Hunt the king into Qxg7# (e5 guards d6!)'],
    phases: [
      { label: 'The Gift', startPly: 0, endPly: 3, goal: 'Rip away the h7 pawn shield.' },
      { label: 'King Hunt', startPly: 4, endPly: 14, goal: 'Chase the king across the board to Qxg7#.' }
    ],
    decisions: [
      { ply: 0, prompt: 'Black has zero minor pieces defending h7. Fire off the Greek Gift!', hint: 'Smash the kingside pawn shelter right away.', gmNote: '1. Bxh7+! Kxh7 2. Ng5+ leads to forced mate.', arrows: [{ from: 'd3', to: 'h7', color: '#EAB308' }, { from: 'f3', to: 'g5', color: '#10B981', dashed: true }] }
    ]
  },
  {
    id: 'bodens-mate',
    title: "Boden's Criss-Cross Mate",
    players: 'Schulder vs Samuel Boden',
    year: 1853,
    event: 'London Casual Classic',
    themes: ['Mating Nets', 'Sacrifices'],
    startFen: STANDARD_FEN,
    moves: ['e4','e5','Nf3','d6','c3','f5','Bc4','Nf6','d4','fxe4','dxe5','exf3','exf6','Qxf6','gxf3','Nc6','f4','Bd7','Be3','O-O-O','Nd2','Re8','Qf3','Bf5','O-O-O','d5','Bxd5','Qxc3+','bxc3','Ba3#'],
    checklist: ['Spot White’s exposed king on c1', 'Sacrifice the queen on c3 to clear the diagonal', 'Close the criss-cross bishop vise with 15...Ba3#'],
    phases: [
      { label: 'Opposite Wings', startPly: 0, endPly: 25, goal: 'Aim Bf5 directly toward c2 & b1.' },
      { label: 'Criss-Cross', startPly: 26, endPly: 29, goal: 'Qxc3+!! bxc3 Ba3#.' }
    ],
    decisions: [
      { ply: 27, prompt: 'White just captured 14. Bxd5. Unleash Boden’s iconic queen sacrifice!', hint: 'Rip open the c3 pawn guarding a3-c1.', gmNote: '14...Qxc3+!! 15. bxc3 Ba3#.', arrows: [{ from: 'f6', to: 'c3', color: '#EAB308' }, { from: 'f8', to: 'a3', color: '#10B981', dashed: true }] }
    ]
  },
  {
    id: 'opposition-key-squares',
    title: 'Opposition & Key Squares',
    players: 'Foundational Pawn Endgame',
    year: 1800,
    event: 'Essential Geometry Study',
    themes: ['Endgame Squeezes', 'Prophylaxis'],
    startFen: '4k3/8/5K2/4P3/8/8/8/8 w - - 0 1',
    moves: ['Ke6','Kd8','Kf7','Kd7','e6+','Kd6','e7'],
    checklist: ['Toggle ENDGAME (G) to see live key squares & opposition!', 'Seize direct opposition with 1. Ke6!', 'Outflank to f7 and push e6+ → e7'],
    phases: [
      { label: 'Direct Opposition', startPly: 0, endPly: 1, goal: 'Freeze Black’s king with Ke6.' },
      { label: 'Outflank', startPly: 2, endPly: 6, goal: 'Claim f7 so e7 queens.' }
    ],
    decisions: [
      { ply: 0, prompt: 'Take the winning key square to guarantee promotion!', hint: 'Face the Black king directly.', gmNote: '1. Ke6! forces Kd8 2. Kf7! winning.', arrows: [{ from: 'f6', to: 'e6', color: '#EAB308' }] }
    ]
  },
  {
    id: 'anastasia-mate',
    title: "Anastasia's Mate",
    players: 'Classic Knight + Rook Edge Trap',
    year: 1803,
    event: 'Essential Mating Pattern',
    themes: ['Mating Nets', 'Sacrifices', 'King Hunts'],
    startFen: 'r4rk1/5ppp/8/3N3Q/8/5R2/6PP/6K1 w - - 0 1',
    moves: ['Ne7+','Kh8','Qxh7+','Kxh7','Rh3#'],
    checklist: ['Drive king onto h-file with Ne7+', 'Sacrifice queen on h7', 'Finish with pure rook mate Rh3#'],
    phases: [
      { label: 'Seal Escapes', startPly: 0, endPly: 1, goal: 'Cut g8 and g6 with Ne7+.' },
      { label: 'Queen Sac', startPly: 2, endPly: 4, goal: 'Open the h-file for Rh3#.' }
    ],
    decisions: [
      { ply: 0, prompt: 'Force the Black king onto the h8 corner!', hint: 'Jump your knight to seal g8 and g6.', gmNote: '1. Ne7+! Kh8 2. Qxh7+!! Kxh7 3. Rh3#.', arrows: [{ from: 'd5', to: 'e7', color: '#EAB308' }, { from: 'f3', to: 'h3', color: '#10B981', dashed: true }] }
    ]
  },
  {
    id: 'blackburne-shilling',
    title: 'Blackburne Shilling Mate',
    players: 'Joseph Henry Blackburne Trap',
    year: 1899,
    event: 'Famous Opening Smothered Trap',
    themes: ['Mating Nets', 'Sacrifices'],
    startFen: STANDARD_FEN,
    moves: ['e4','e5','Nf3','Nc6','Bc4','Nd4','Nxe5','Qg5','Nxf7','Qxg2','Rf1','Qxe4+','Be2','Nf3#'],
    checklist: ['Counter-attack g2 & e5 with 4...Qg5!', 'Exploit the e-file pin on Be2', 'Land 7...Nf3# smothered mate'],
    phases: [
      { label: 'Poisoned Pawn', startPly: 0, endPly: 6, goal: 'White grabs e5 greedily.' },
      { label: 'Pinned Mate', startPly: 7, endPly: 13, goal: 'Qg5 → Qxe4+ → Nf3#.' }
    ],
    decisions: [
      { ply: 13, prompt: 'White blocked with 7. Be2?? Mate in 1!', hint: 'White’s bishop is pinned to e1.', gmNote: '7...Nf3#!', arrows: [{ from: 'd4', to: 'f3', color: '#EAB308' }, { from: 'e4', to: 'e1', color: '#EF4444', dashed: true }] }
    ]
  },
  {
    id: 'damiano-mate',
    title: "Damiano's Mate Pattern",
    players: 'Pedro Damiano Battery Study',
    year: 1512,
    event: 'Classic Rook Sacrifice',
    themes: ['Sacrifices', 'Mating Nets', 'King Hunts'],
    startFen: 'r4rk1/pp4p1/4ppP1/8/6Q1/8/PP5R/6K1 w - - 0 1',
    moves: ['Rh8+','Kxh8','Qh5+','Kg8','Qh7#'],
    checklist: ['Exploit the paralyzing g6 pawn wedge', 'Decoy king with Rh8+!', 'Sweep Qh5+ → Qh7#'],
    phases: [
      { label: 'Rook Decoy', startPly: 0, endPly: 1, goal: 'Drag king onto the h-file.' },
      { label: 'Battery Finish', startPly: 2, endPly: 4, goal: 'Qh5+ Kg8 Qh7#.' }
    ],
    decisions: [
      { ply: 0, prompt: 'Open the h-file checkmate right now!', hint: 'Sacrifice the h-file rook.', gmNote: '1. Rh8+! Kxh8 2. Qh5+ Kg8 3. Qh7#.', arrows: [{ from: 'h2', to: 'h8', color: '#EAB308' }] }
    ]
  },
  {
    id: 'caro-kann-smothered',
    title: 'Caro-Kann 6-Move Smothered Mate',
    players: 'Classic Master Blitz Trap',
    year: 1938,
    event: 'Essential Opening Trap',
    themes: ['Mating Nets', 'Central Domination'],
    startFen: STANDARD_FEN,
    moves: ['e4','c6','d4','d5','Nc3','dxe4','Nxe4','Nd7','Qe2','Ngf6','Nd6#'],
    checklist: ['Line Qe2 up opposite e8', 'Exploit the e-file pin on e7', 'Drop 6. Nd6#'],
    phases: [
      { label: 'Pin Trap', startPly: 0, endPly: 9, goal: 'Target e7 along the e-file.' },
      { label: 'Shock Mate', startPly: 10, endPly: 10, goal: '6. Nd6#.' }
    ],
    decisions: [
      { ply: 10, prompt: 'Black auto-played 5...Ngf6?? Deliver mate in 1!', hint: 'e7 is pinned by Qe2!', gmNote: '6. Nd6#!', arrows: [{ from: 'e4', to: 'd6', color: '#EAB308' }, { from: 'e2', to: 'e7', color: '#EF4444', dashed: true }] }
    ]
  },
  {
    id: 'reti-1921-study',
    title: "Réti's Miracle Study (1921)",
    players: 'Richard Réti',
    year: 1921,
    event: 'Greatest Endgame Geometry Study',
    themes: ['Endgame Squeezes', 'Prophylaxis'],
    startFen: '7K/8/k1P5/7p/8/8/8/8 w - - 0 1',
    moves: ['Kg7','h4','Kf6','Kb6','Ke5','Kxc6','Kf4','h3','Kg3'],
    checklist: ['Toggle ENDGAME (G) to watch the Rule of the Square morph!', 'March diagonally toward BOTH goals', 'Step into h4’s square on f4'],
    phases: [
      { label: 'Diagonal Illusion', startPly: 0, endPly: 3, goal: 'Chase h5 while eyeing c6.' },
      { label: 'Miracle Draw', startPly: 4, endPly: 8, goal: 'Ke5! → Kf4! → Kg3.' }
    ],
    decisions: [
      { ply: 0, prompt: 'White looks miles behind h5! Find the miracle diagonal draw.', hint: 'March diagonally toward the center.', gmNote: '1. Kg7! h4 2. Kf6 Kb6 3. Ke5! holds miraculously.', arrows: [{ from: 'h8', to: 'g7', color: '#EAB308' }, { from: 'g7', to: 'd4', color: '#10B981', dashed: true }] }
    ]
  },
  {
    id: 'englund-trap',
    title: 'Englund Gambit Back-Rank Mate',
    players: 'Classic Opening Overload Trap',
    year: 1932,
    event: 'Essential Pin & Back-Rank Study',
    themes: ['Mating Nets', 'Sacrifices'],
    startFen: STANDARD_FEN,
    moves: ['d4','e5','dxe5','Nc6','Nf3','Qe7','Bf4','Qb4+','Bd2','Qxb2','Bc3','Bb4','Qd2','Bxc3','Qxc3','Qc1#'],
    checklist: ['Pin Bc3 with 6...Bb4!', 'Overload White’s queen on c3 & c1', 'Snap 8...Qc1#'],
    phases: [
      { label: 'Queenside Pin', startPly: 0, endPly: 11, goal: 'Freeze Bc3 to the king.' },
      { label: 'Back-Rank', startPly: 12, endPly: 15, goal: '8...Qc1#!' }
    ],
    decisions: [
      { ply: 15, prompt: 'White recaptured 8. Qxc3?? Finish with mate in 1!', hint: 'Strike the bare back rank.', gmNote: '8...Qc1#!', arrows: [{ from: 'b2', to: 'c1', color: '#EAB308' }, { from: 'c1', to: 'e1', color: '#EF4444', dashed: true }] }
    ]
  }
];

export function getGmStudyForMotif(motif: string): GmStudy {
  const byId = (id: string) => GM_THEATER_GAMES.find((g) => g.id === id) ?? GM_THEATER_GAMES[0];
  const m = motif.toLowerCase();
  if (m.includes('fork')) return byId('philidor-legacy');
  if (m.includes('hanging')) return byId('legals-mate');
  if (m.includes('king') || m.includes('exposure')) return byId('greek-gift');
  if (m.includes('endgame')) return byId('lucena-bridge');
  return byId('morphy-opera');
}
