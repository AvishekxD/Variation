export type Color = 'w' | 'b';
export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export type LayoutMode = 'split' | 'board' | 'tree';
export type TreeDir = 'right' | 'down' | 'left' | 'up';
export type PersonaBias = 'tal' | 'carlsen' | 'fischer' | 'exact' | null;
export type DrawTool =
  | 'none'
  | 'move'
  | 'erase'
  | 'free'
  | 'connector'
  | 'ring'
  | 'stamp'
  | 'text'
  | 'laser';

export interface Piece {
  color: Color;
  type: PieceType;
}

export type BoardMatrix = Array<Array<Piece | null>>;

export interface SquareCoord {
  r: number;
  c: number;
}

export interface CastlingRights {
  wk: boolean;
  wq: boolean;
  bk: boolean;
  bq: boolean;
}

export interface ChessState {
  board: BoardMatrix;
  turn: Color;
  castling: CastlingRights;
  ep: SquareCoord | null;
  halfMove: number;
  fullMove: number;
}

export interface Move {
  fromR: number;
  fromC: number;
  toR: number;
  toC: number;
  piece: PieceType;
  color: Color;
  capture?: PieceType | null;
  promo?: PieceType;
  isEp?: boolean;
  castle?: 'K' | 'Q';
}

export interface Wdl {
  win: number;
  draw: number;
  loss: number;
}

export interface MoveGrade {
  badge: string;
  label: string;
  color: string;
  cpLoss: number;
  epLoss: number;
  isGood: boolean;
}

export interface HistoryItem {
  prevState: ChessState;
  state: ChessState;
  move: Move;
  sanEN: string;
  sanDE: string;
  grade?: MoveGrade;
}

export interface BotProfile {
  id: string;
  label: string;
  elo: string;
  group: string;
  lane: string;
  depth: number;
  breadth: number;
  treeNoise: number;
  bias: PersonaBias;
}

export interface ArrowOverlay {
  from: string;
  to: string;
  color: string;
  dashed?: boolean;
}

export interface TacticalHint {
  kind: 'check' | 'pin' | 'fork' | 'hanging';
  from: string;
  to: string;
  kingSq?: string;
  color: string;
  label: string;
}

export interface PositionalMap {
  control: Record<string, { white: number; black: number; net: number }>;
  whiteCenter: number;
  blackCenter: number;
  passedPawns: Array<{ sq: string; color: Color }>;
  isolatedPawns: Array<{ sq: string; color: Color }>;
  outposts: Array<{ sq: string; color: Color; occupied: boolean }>;
  pawnBreaks: Array<{ from: string; to: string; color: Color; n: number }>;
}

export interface MoveExplanation {
  headline: string;
  summary: string;
  tags: string[];
}

export interface ThreatItem {
  rank: number;
  mv: Move;
  san: string;
  from: string;
  to: string;
  swing: number;
  explanation: MoveExplanation | null;
}

export interface ThreatInfo {
  inCheck: boolean;
  baseCP: number;
  threats: ThreatItem[];
}

export interface EndgameGeometry {
  squares: Array<{
    sq: string;
    color: Color;
    rMin: number;
    rMax: number;
    cMin: number;
    cMax: number;
    caught: boolean;
  }>;
  opposition: {
    kind: 'DIRECT' | 'DIAGONAL' | 'DISTANT';
    from: string;
    to: string;
    winner: Color;
  } | null;
  keySquares: Array<{ r: number; c: number; color: Color }>;
  wrongColorRookPawn: { corner: string; color: Color } | null;
}

export interface PieceMobility {
  sq: string;
  r: number;
  c: number;
  piece: PieceType;
  color: Color;
  name: string;
  openSquares: SquareCoord[];
  captureSquares: SquareCoord[];
  blockedSquares: Array<{ r: number; c: number; isOwnPawn: boolean }>;
  openCount: number;
  blockedCount: number;
  blockedByOwnPawns: number;
  sameColorOwnPawns: number;
  isBadBishop: boolean;
}

export interface ColorComplexData {
  weakSquares: Array<{
    r: number;
    c: number;
    sq: string;
    side: Color;
    isDarkSq: boolean;
    score: number;
  }>;
  whiteMissing: { light: boolean; dark: boolean };
  blackMissing: { light: boolean; dark: boolean };
  whitePawns: { light: number; dark: number };
  blackPawns: { light: number; dark: number };
  darkCount: number;
  lightCount: number;
}

export interface GmPhase {
  label: string;
  startPly: number;
  endPly: number;
  goal: string;
}

export interface GmDecision {
  ply: number;
  prompt: string;
  hint: string;
  gmNote: string;
  arrows: ArrowOverlay[];
}

export interface GmStudy {
  id: string;
  title: string;
  players: string;
  year: number;
  event: string;
  themes: string[];
  startFen: string;
  moves: string[];
  checklist: string[];
  phases: GmPhase[];
  decisions: GmDecision[];
}

export interface TreeNode {
  id: number;
  parent: TreeNode | null;
  children: TreeNode[];
  depth: number;
  state: ChessState;
  move: Move | null;
  sanEN: string;
  sanDE: string;
  scoreCP: number;
  matePly: number | null;
  engineWdl?: Wdl;
  sharpness?: number;
  isOnlyMove?: boolean;
  isExpanded?: boolean;
  newlyGrafted?: boolean;
  pseudo?: boolean;
  isCheck: boolean;
  isCapture: boolean;
  isPV: boolean;
  lane: string;
  leafCount: number;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  animProgress: number;
  nodePop: number;
}

export interface TreeLane {
  root: TreeNode;
  label: string;
  lane: string;
  labelY: number;
  labelCoord?: number;
}

export interface TreeBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface TreeLayoutResult {
  isDual: boolean;
  isMultiLane?: boolean;
  isVertical?: boolean;
  dir?: TreeDir;
  root: TreeNode;
  secondaryRoot?: TreeNode;
  tertiaryRoot?: TreeNode;
  lanes?: TreeLane[];
  dividers?: number[];
  dividerY?: number;
  divider2Y?: number;
  dividerCoord?: number;
  divider2Coord?: number;
  primaryLabel?: string;
  secondaryLabel?: string;
  tertiaryLabel?: string;
  primaryLane?: string;
  secondaryLane?: string;
  tertiaryLane?: string;
  nodes: TreeNode[];
  maxDepth: number;
  leafCount: number;
  bounds: TreeBounds;
}

export interface TranspositionLink {
  id: string;
  key: string;
  a: TreeNode;
  b: TreeNode;
  lane: string;
  count: number;
}

export interface TreeExportApi {
  exportSVG: () => void;
  exportPNG4K: (boardState?: ChessState) => void;
  exportVideo10s: () => void;
}

export interface BoardMark {
  id: string;
  kind: 'free' | 'connector' | 'ring' | 'stamp' | 'text';
  color: string;
  size?: number;
  ply: number | null;
  r?: number;
  c?: number;
  fromR?: number;
  fromC?: number;
  toR?: number;
  toC?: number;
  custom?: boolean;
  cx?: number;
  cy?: number;
  radius?: number;
  customX?: number;
  customY?: number;
  pctX?: number;
  pctY?: number;
  flippedAtDraw?: boolean;
  pts?: Array<{ r: number; c: number }>;
  text?: string;
}

export interface TreeMark {
  id: string;
  kind: 'free' | 'connector' | 'ring' | 'stamp' | 'text';
  color: string;
  size?: number;
  ply: number | null;
  x?: number;
  y?: number;
  r?: number;
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
  pts?: Array<{ x: number; y: number }>;
  text?: string;
}

export interface KotovCandidate {
  id: string;
  move: Move;
  sanEN: string;
  sanDE: string;
  color: string;
}

export interface KotovGradedCandidate extends KotovCandidate {
  label: string;
  scoreCP: number;
  grade: MoveGrade;
}

export interface Compare3StatRow {
  idx: number;
  profile: BotProfile;
  lane: string;
  san: string;
  scoreCP: number;
  matePly: number | null;
  isSac: boolean;
  isChk: boolean;
  sharp: number;
  aggScore: number;
  solidScore: number;
  tags: string[];
}

export interface FullScanPoint {
  ply: number;
  san: string;
  sanDE?: string;
  cp: number;
  epLoss: number;
  state: ChessState;
  prevState: ChessState;
  move: Move;
}

export interface AutopsyScan {
  id: string;
  label: string;
  date: string;
  pgn: string;
  points: Array<{ ply: number; san: string; cp: number; epLoss: number }>;
  swings: Array<{ ply: number; san: string; epLoss: number; motif: string }>;
  motifCounts: Record<string, number>;
  fullPoints?: FullScanPoint[];
}

export interface SharePayload {
  fen: string;
  title?: string;
  persona?: string;
  treeDir?: TreeDir;
  isDark?: boolean;
  boardMarks?: BoardMark[];
  treeMarks?: TreeMark[];
}

export type BlindfoldMode = 'off' | 'frozen' | 'blindfold';

export interface PgnNode {
  id: string;
  parentId: string | null;
  children: PgnNode[];
  sanEN: string;
  sanDE: string;
  move: Move | null;
  state: ChessState;
  prevState: ChessState | null;
  ply: number;
  nags: string[];
  comment: string;
  startingComment?: string;
  clkSec: number | null;
  evalCp: number | null;
  evalMate: number | null;
  marks: BoardMark[];
}

export interface PgnGame {
  id: string;
  headers: Record<string, string>;
  root: PgnNode;
  result: string;
  rawPgn: string;
}

export type PawnStructureId =
  | 'carlsbad'
  | 'isolani'
  | 'hanging_pawns'
  | 'hedgehog'
  | 'maroczy'
  | 'kid_locked'
  | 'french_chain'
  | 'caro_slav'
  | 'stonewall'
  | 'benoni'
  | 'open_center'
  | 'endgame_pure'
  | 'balanced';

export interface PatternSignature {
  structureId: PawnStructureId;
  structureLabel: string;
  structurePlans: string[];
  pawnHash: string;
  endgameTag: string;
  materialKey: string;
  phase: 'opening' | 'middlegame' | 'endgame';
  pieceCounts: {
    w: Record<PieceType, number>;
    b: Record<PieceType, number>;
  };
}

export interface PgnSummary {
  id: string;
  title: string;
  white: string;
  black: string;
  date: string;
  event: string;
  result: string;
  eco: string;
  plyCount: number;
  rawPgn: string;
  structureId: PawnStructureId;
  structureLabel: string;
  endgameTag: string;
  savedAt: string;
}

export interface CalcLineInput {
  id: string;
  label: string;
  rawMoves: string;
  claimedEval: string;
  note: string;
}

export interface CalcLineResult {
  id: string;
  label: string;
  movesSan: string[];
  legal: boolean;
  illegalAtPly: number | null;
  illegalSan: string | null;
  actualCp: number | null;
  bestCp: number;
  bestEngineSan: string;
  cpLoss: number;
  claimedEvalCp: number | null;
  evalErrorCp: number | null;
  divergencePly: number | null;
  grade: MoveGrade;
}

export type FsrsRating = 1 | 2 | 3 | 4;

export interface FsrsState {
  stability: number;
  difficulty: number;
  elapsedDays: number;
  scheduledDays: number;
  reps: number;
  lapses: number;
  lastReview: string | null;
  due: string;
  state: 'new' | 'learning' | 'review' | 'relearning';
}

export interface RepertoireCard {
  id: string;
  repertoireId: string;
  side: Color;
  fen: string;
  transpKey: string;
  promptLine: string[];
  expectedSan: string;
  expectedSanDE: string;
  note: string;
  tags: string[];
  fsrs: FsrsState;
}

export interface Repertoire {
  id: string;
  name: string;
  side: Color;
  description: string;
  createdAt: string;
  updatedAt: string;
  cards: RepertoireCard[];
}

export interface CrossTransposition {
  transpKey: string;
  occurrences: Array<{
    repertoireId: string;
    repertoireName: string;
    cardId: string;
    expectedSan: string;
    side: Color;
  }>;
}

export interface BatchTurningPoint {
  id: string;
  gameIndex: number;
  gameTitle: string;
  ply: number;
  side: Color;
  fen: string;
  transpKey: string;
  playedSan: string;
  bestSan: string;
  bestSanDE: string;
  epLoss: number;
  cpLoss: number;
  clkSec: number | null;
  timeSpentSec: number | null;
  motif: string;
}

export interface ClockBucketStat {
  id: 'fast' | 'normal' | 'deep';
  label: string;
  moves: number;
  avgCpLoss: number;
  blunders: number;
  blunderRate: number;
}

export interface CriticalBlitzMoment {
  gameTitle: string;
  ply: number;
  san: string;
  bestSan: string;
  timeSpentSec: number;
  epLoss: number;
  cpLoss: number;
  motif: string;
}

export interface TiltSummary {
  datedGames: number;
  afterWinAcpl: number | null;
  afterDrawAcpl: number | null;
  afterLossAcpl: number | null;
  afterLossGames: number;
  tiltSpikeCp: number;
  flagged: boolean;
}

export interface BatchGameFinding {
  gameIndex: number;
  title: string;
  white: string;
  black: string;
  date: string;
  result: string;
  plyCount: number;
  structureId: PawnStructureId;
  structureLabel: string;
  endgameTag: string;
  acpl: number;
  swingsCount: number;
  timeTroubleBlunders: number;
  worstSwing: { ply: number; san: string; epLoss: number; motif: string } | null;
  pgn: string;
}

export interface BatchAutopsyReport {
  id: string;
  label: string;
  date: string;
  totalGames: number;
  totalPlies: number;
  avgAcpl: number;
  motifTotals: Record<string, number>;
  phaseTotals: { opening: number; middlegame: number; endgame: number };
  colorWeakTotals: { dark: number; light: number };
  timeTroubleBlunders: number;
  turningPoints?: BatchTurningPoint[];
  clockBuckets?: ClockBucketStat[];
  criticalBlitz?: CriticalBlitzMoment[];
  tilt?: TiltSummary;
  games: BatchGameFinding[];
}

export interface ExplorerMoveStat {
  sanEN: string;
  sanDE: string;
  nextFen: string;
  games: number;
  wins: number;
  draws: number;
  losses: number;
  scorePct: number;
  avgTimeSec: number | null;
  lastDate: string;
  sampleGameTitle: string;
}

export interface ExplorerPositionStats {
  fen: string;
  normKey: string;
  totalGames: number;
  wins: number;
  draws: number;
  losses: number;
  moves: ExplorerMoveStat[];
}

export type StockfishStatus = 'idle' | 'loading' | 'ready' | 'analyzing' | 'unavailable';

export interface StockfishPvLine {
  multipv: number;
  depth: number;
  scoreCp: number | null;
  scoreMate: number | null;
  pvUci: string[];
  pvSan: string[];
  nps: number;
  nodes: number;
}

export interface StockfishEvalSnapshot {
  fen: string;
  status: StockfishStatus;
  depth: number;
  lines: StockfishPvLine[];
  bestMoveUci: string | null;
  sourceLabel: string;
  error: string | null;
}

export interface RepertoireConflict {
  transpKey: string;
  fen: string;
  side: Color;
  distinctMoves: string[];
  entries: Array<{
    repertoireId: string;
    repertoireName: string;
    cardId: string;
    expectedSan: string;
    reps: number;
  }>;
}

export interface UnrehearsedCard {
  repertoireId: string;
  repertoireName: string;
  cardId: string;
  fen: string;
  expectedSan: string;
  reps: number;
  lapses: number;
  reason: 'never_drilled' | 'high_lapses';
}

export interface RepertoireAuditReport {
  totalRepertoires: number;
  totalCards: number;
  conflicts: RepertoireConflict[];
  safeSharedCount: number;
  duplicateCount: number;
  unrehearsed: UnrehearsedCard[];
  healthScore: number;
}

export interface PracticalMoveScore {
  sanEN: string;
  sanDE: string;
  uci: string;
  scoreCP: number;
  cpLoss: number;
  safetyScore: number;
  complexityScore: number;
  burdenScore: number;
  practicalScore: number;
  opponentStrongReplies: number;
  tag: 'PRACTICAL #1' | 'SOLID' | 'SHARP' | 'TRAPPY' | 'RISK';
  isCheck: boolean;
  isCapture: boolean;
}

export interface OpponentOpeningStat {
  line: string;
  eco: string;
  games: number;
  wins: number;
  draws: number;
  losses: number;
  scorePct: number;
}

export interface OpponentDossier {
  player: string;
  totalGames: number;
  whiteGames: number;
  blackGames: number;
  winPct: number;
  drawPct: number;
  lossPct: number;
  topAsWhite: OpponentOpeningStat[];
  topAsBlack: OpponentOpeningStat[];
  weakestLine: { side: 'White' | 'Black'; line: string; scorePct: number; games: number } | null;
  timeTroubleRate: number;
  rawPgn: string;
}

export type GameFetchPlatform = 'lichess' | 'chesscom';

export interface GameFetchResult {
  platform: GameFetchPlatform;
  username: string;
  gameCount: number;
  pgn: string;
}

export interface WorkspaceBackupBundle {
  format: 'variation-backup';
  version: 1;
  exportedAt: string;
  brand: PrintBrandConfig;
  scans: AutopsyScan[];
  repertoires: Repertoire[];
  batchReports: BatchAutopsyReport[];
  pgnLibrary: PgnSummary[];
}

export interface CuratedPackCardSpec {
  fen: string;
  side: Color;
  expectedSan: string;
  expectedSanDE: string;
  promptLabel: string;
  note: string;
  tags: string[];
}

export interface CuratedOpeningPack {
  id: string;
  title: string;
  category: 'Opening' | 'Endgame' | 'Structure';
  side: Color;
  level: string;
  description: string;
  cards: CuratedPackCardSpec[];
}

export interface QuizCheckpoint {
  id: string;
  title: string;
  fen: string;
  expectedSan: string;
  hint: string;
  note: string;
  blindfold: boolean;
}

export interface LessonAssignment {
  id: string;
  title: string;
  coachName: string;
  createdAt: string;
  checkpoints: QuizCheckpoint[];
}

export interface StudentProgressRow {
  id: string;
  name: string;
  rating: string;
  completed: number;
  totalCheckpoints: number;
  avgAcpl: number;
  fsrsDueCount: number;
  weakMotif: string;
  lastActive: string;
}

export interface LessonKeyframe {
  id: string;
  atMs: number;
  ply: number;
  fen: string;
  note: string;
  boardMarks: BoardMark[];
  treeMarks: TreeMark[];
}

export interface PrintBrandConfig {
  studioName: string;
  subtitle: string;
  accentHex: string;
  footerNote: string;
}
