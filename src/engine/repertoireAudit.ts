import type {
  Repertoire,
  RepertoireAuditReport,
  RepertoireConflict,
  UnrehearsedCard
} from '@/types/chess';

export function auditRepertoires(repertoires: Repertoire[]): RepertoireAuditReport {
  const byKey = new Map<
    string,
    Array<{
      repertoireId: string;
      repertoireName: string;
      cardId: string;
      fen: string;
      side: 'w' | 'b';
      expectedSan: string;
      reps: number;
    }>
  >();

  let totalCards = 0;
  const unrehearsed: UnrehearsedCard[] = [];

  for (const rep of repertoires) {
    for (const card of rep.cards) {
      totalCards += 1;
      const entry = {
        repertoireId: rep.id,
        repertoireName: rep.name,
        cardId: card.id,
        fen: card.fen,
        side: card.side,
        expectedSan: card.expectedSan,
        reps: card.fsrs.reps
      };
      const bucket = byKey.get(card.transpKey);
      if (bucket) bucket.push(entry);
      else byKey.set(card.transpKey, [entry]);

      if (card.fsrs.reps === 0) {
        unrehearsed.push({
          repertoireId: rep.id,
          repertoireName: rep.name,
          cardId: card.id,
          fen: card.fen,
          expectedSan: card.expectedSan,
          reps: 0,
          lapses: card.fsrs.lapses,
          reason: 'never_drilled'
        });
      } else if (card.fsrs.lapses >= 2) {
        unrehearsed.push({
          repertoireId: rep.id,
          repertoireName: rep.name,
          cardId: card.id,
          fen: card.fen,
          expectedSan: card.expectedSan,
          reps: card.fsrs.reps,
          lapses: card.fsrs.lapses,
          reason: 'high_lapses'
        });
      }
    }
  }

  const conflicts: RepertoireConflict[] = [];
  let safeSharedCount = 0;
  let duplicateCount = 0;

  byKey.forEach((entries, transpKey) => {
    if (entries.length < 2) return;
    const distinctMoves = Array.from(new Set(entries.map((e) => e.expectedSan)));
    const distinctReps = new Set(entries.map((e) => e.repertoireId));
    if (distinctMoves.length > 1) {
      conflicts.push({
        transpKey,
        fen: entries[0].fen,
        side: entries[0].side,
        distinctMoves,
        entries: entries.map(({ fen: _f, side: _s, ...rest }) => {
          void _f;
          void _s;
          return rest;
        })
      });
    } else if (distinctReps.size >= 2) {
      safeSharedCount += 1;
    } else {
      duplicateCount += entries.length - 1;
    }
  });

  const conflictPenalty = Math.min(45, conflicts.length * 15);
  const dupPenalty = Math.min(15, duplicateCount * 3);
  const unrehearsedRatio = totalCards > 0 ? unrehearsed.length / totalCards : 0;
  const drillPenalty = Math.round(unrehearsedRatio * 40);
  const healthScore = totalCards === 0 ? 100 : Math.max(0, 100 - conflictPenalty - dupPenalty - drillPenalty);

  unrehearsed.sort((a, b) => b.lapses - a.lapses || a.reps - b.reps);

  return {
    totalRepertoires: repertoires.length,
    totalCards,
    conflicts,
    safeSharedCount,
    duplicateCount,
    unrehearsed: unrehearsed.slice(0, 25),
    healthScore
  };
}
