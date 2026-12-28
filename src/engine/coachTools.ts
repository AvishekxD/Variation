import { createInitialFsrsState } from '@/engine/fsrs';
import { parseFEN } from '@/engine/chessEngine';
import { transpositionKey } from '@/engine/treeBuilder';
import type {
  AutopsyScan,
  BatchAutopsyReport,
  CuratedOpeningPack,
  LessonAssignment,
  PgnSummary,
  PrintBrandConfig,
  Repertoire,
  RepertoireCard,
  StudentProgressRow,
  WorkspaceBackupBundle
} from '@/types/chess';

export function createWorkspaceBackup(args: {
  brand: PrintBrandConfig;
  scans: AutopsyScan[];
  repertoires: Repertoire[];
  batchReports: BatchAutopsyReport[];
  pgnLibrary: PgnSummary[];
}): WorkspaceBackupBundle {
  return {
    format: 'variation-backup',
    version: 1,
    exportedAt: new Date().toISOString(),
    brand: args.brand,
    scans: args.scans,
    repertoires: args.repertoires,
    batchReports: args.batchReports,
    pgnLibrary: args.pgnLibrary
  };
}

export function parseWorkspaceBackup(rawJson: string): WorkspaceBackupBundle {
  const parsed = JSON.parse(rawJson) as Partial<WorkspaceBackupBundle>;
  if (parsed.format !== 'variation-backup' || parsed.version !== 1) {
    throw new Error('Invalid backup file — expected a Variation v1 backup bundle.');
  }
  return {
    format: 'variation-backup',
    version: 1,
    exportedAt: parsed.exportedAt ?? new Date().toISOString(),
    brand: parsed.brand ?? {
      studioName: 'Variation · Plygraph',
      subtitle: 'Solo Study Sheet',
      accentHex: '#B4781E',
      footerNote: ''
    },
    scans: Array.isArray(parsed.scans) ? parsed.scans : [],
    repertoires: Array.isArray(parsed.repertoires) ? parsed.repertoires : [],
    batchReports: Array.isArray(parsed.batchReports) ? parsed.batchReports : [],
    pgnLibrary: Array.isArray(parsed.pgnLibrary) ? parsed.pgnLibrary : []
  };
}

export function installCuratedPack(pack: CuratedOpeningPack): Repertoire {
  const nowIso = new Date().toISOString();
  const repId = `rep_${pack.id}_${Date.now().toString(36)}`;
  const cards: RepertoireCard[] = pack.cards.map((spec, idx) => {
    const st = parseFEN(spec.fen);
    return {
      id: `card_${pack.id}_${idx}_${Date.now().toString(36)}`,
      repertoireId: repId,
      side: spec.side,
      fen: spec.fen,
      transpKey: transpositionKey(st),
      promptLine: [spec.promptLabel],
      expectedSan: spec.expectedSan,
      expectedSanDE: spec.expectedSanDE,
      note: spec.note,
      tags: spec.tags,
      fsrs: createInitialFsrsState(nowIso)
    };
  });

  return {
    id: repId,
    name: pack.title,
    side: pack.side,
    description: `${pack.category} Pack (${pack.level}) — ${pack.description}`,
    createdAt: nowIso,
    updatedAt: nowIso,
    cards
  };
}

export function normalizeSanGuess(san: string): string {
  return san.trim().replace(/[+#!?]/g, '').replace(/0/g, 'O').toLowerCase();
}

export function gradeQuizGuess(expectedSan: string, guessSan: string): boolean {
  if (!guessSan.trim()) return false;
  return normalizeSanGuess(expectedSan) === normalizeSanGuess(guessSan);
}

export const SAMPLE_COACH_ASSIGNMENT: LessonAssignment = {
  id: 'assign_opera_mastery',
  title: 'Week 4 — Deflection & Forcing Checks',
  coachName: 'Variation Academy',
  createdAt: '2026-12-28',
  checkpoints: [
    {
      id: 'cp_1',
      title: 'Opera Game Deflection',
      fen: '4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 1 16',
      expectedSan: 'Qb8+',
      hint: 'Overload the d7 knight guarding d8.',
      note: '16.Qb8+!! Nxb8 17.Rd8#',
      blindfold: false
    },
    {
      id: 'cp_2',
      title: 'Classic Diagram Check',
      fen: '6Q1/5P2/8/4P2k/8/3n1P2/Q2B2P1/K7 w - - 0 1',
      expectedSan: 'g4+',
      hint: 'Only forcing pawn check starts the mating net.',
      note: '1.g4+ Kh4 2.Be1+ Nxe1 3.Qf2+',
      blindfold: true
    }
  ]
};

export const SAMPLE_ACADEMY_STUDENTS: readonly StudentProgressRow[] = [
  { id: 'st_1', name: 'Aarav Mehta', rating: '1740', completed: 2, totalCheckpoints: 2, avgAcpl: 28, fsrsDueCount: 4, weakMotif: 'TIME TROUBLE', lastActive: 'Today' },
  { id: 'st_2', name: 'Elena Novak', rating: '1920', completed: 2, totalCheckpoints: 2, avgAcpl: 19, fsrsDueCount: 1, weakMotif: 'ENDGAME', lastActive: 'Yesterday' },
  { id: 'st_3', name: 'Marcus Cole', rating: '1490', completed: 1, totalCheckpoints: 2, avgAcpl: 44, fsrsDueCount: 11, weakMotif: 'BACK-RANK', lastActive: '2d ago' },
  { id: 'st_4', name: 'Hana Takahashi', rating: '2085', completed: 2, totalCheckpoints: 2, avgAcpl: 14, fsrsDueCount: 0, weakMotif: 'CALCULATION', lastActive: 'Today' }
];
