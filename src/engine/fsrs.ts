import type { CrossTransposition, FsrsRating, FsrsState, Repertoire, RepertoireCard } from '@/types/chess';

// Pure TypeScript FSRS-inspired scheduler (zero external deps, deterministic)
const DAY_MS = 86_400_000;
const REQUEST_RETENTION = 0.9;

export function createInitialFsrsState(nowIso = new Date().toISOString()): FsrsState {
  return {
    stability: 0,
    difficulty: 5,
    elapsedDays: 0,
    scheduledDays: 0,
    reps: 0,
    lapses: 0,
    lastReview: null,
    due: nowIso,
    state: 'new'
  };
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function intervalFromStability(stability: number): number {
  const factor = Math.pow(REQUEST_RETENTION, -1 / 0.5) - 1;
  return Math.max(1, Math.round((stability * factor) / 0.25));
}

export function scheduleFsrs(prev: FsrsState, rating: FsrsRating, nowIso = new Date().toISOString()): FsrsState {
  const now = new Date(nowIso).getTime();
  const elapsedDays = prev.lastReview ? Math.max(0, (now - new Date(prev.lastReview).getTime()) / DAY_MS) : 0;

  if (prev.state === 'new') {
    const initStability = rating === 1 ? 0.4 : rating === 2 ? 1.2 : rating === 3 ? 3.2 : 8.5;
    const initDiff = clamp(6.8 - (rating - 1) * 1.15, 1, 10);
    if (rating === 1) {
      return {
        stability: initStability,
        difficulty: initDiff,
        elapsedDays: 0,
        scheduledDays: 0,
        reps: 1,
        lapses: 1,
        lastReview: nowIso,
        due: new Date(now + 60_000).toISOString(),
        state: 'learning'
      };
    }
    const days = rating === 2 ? 1 : rating === 3 ? 2 : 5;
    return {
      stability: initStability,
      difficulty: initDiff,
      elapsedDays: 0,
      scheduledDays: days,
      reps: 1,
      lapses: 0,
      lastReview: nowIso,
      due: new Date(now + days * DAY_MS).toISOString(),
      state: 'review'
    };
  }

  const nextDiff = clamp(prev.difficulty - 0.8 * (rating - 3), 1, 10);

  if (rating === 1) {
    const nextStab = Math.max(0.4, prev.stability * 0.35);
    return {
      stability: Number(nextStab.toFixed(2)),
      difficulty: Number(nextDiff.toFixed(2)),
      elapsedDays: Number(elapsedDays.toFixed(2)),
      scheduledDays: 0,
      reps: prev.reps + 1,
      lapses: prev.lapses + 1,
      lastReview: nowIso,
      due: new Date(now + 10 * 60_000).toISOString(),
      state: 'relearning'
    };
  }

  const retrievability = Math.exp(-Math.log(2) * (elapsedDays / Math.max(0.5, prev.stability)));
  const ratingMult = rating === 2 ? 0.8 : rating === 3 ? 1.0 : 1.38;
  const gain = 1 + (11 - nextDiff) * 0.14 * (1 - retrievability * 0.45) * ratingMult;
  const nextStab = Math.min(3650, Math.max(1, prev.stability * Math.max(1.15, gain)));
  const days = clamp(intervalFromStability(nextStab), 1, 3650);

  return {
    stability: Number(nextStab.toFixed(2)),
    difficulty: Number(nextDiff.toFixed(2)),
    elapsedDays: Number(elapsedDays.toFixed(2)),
    scheduledDays: days,
    reps: prev.reps + 1,
    lapses: prev.lapses,
    lastReview: nowIso,
    due: new Date(now + days * DAY_MS).toISOString(),
    state: 'review'
  };
}

function formatDueDelta(dueIso: string, nowMs: number): string {
  const diffMs = Math.max(0, new Date(dueIso).getTime() - nowMs);
  const mins = Math.round(diffMs / 60_000);
  if (mins < 2) return '<1m';
  if (mins < 60) return `${mins}m`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d`;
  const months = Math.round(days / 30);
  return `${months}mo`;
}

export function previewFsrsIntervals(state: FsrsState, nowIso = new Date().toISOString()): Record<FsrsRating, string> {
  const nowMs = new Date(nowIso).getTime();
  return {
    1: formatDueDelta(scheduleFsrs(state, 1, nowIso).due, nowMs),
    2: formatDueDelta(scheduleFsrs(state, 2, nowIso).due, nowMs),
    3: formatDueDelta(scheduleFsrs(state, 3, nowIso).due, nowMs),
    4: formatDueDelta(scheduleFsrs(state, 4, nowIso).due, nowMs)
  };
}

export function isCardDue(card: RepertoireCard, nowIso = new Date().toISOString()): boolean {
  return new Date(card.fsrs.due).getTime() <= new Date(nowIso).getTime();
}

export function buildCrossRepertoireTranspositions(repertoires: Repertoire[]): CrossTransposition[] {
  const map = new Map<string, CrossTransposition['occurrences']>();
  for (const rep of repertoires) {
    for (const card of rep.cards) {
      const bucket = map.get(card.transpKey);
      const entry = {
        repertoireId: rep.id,
        repertoireName: rep.name,
        cardId: card.id,
        expectedSan: card.expectedSan,
        side: card.side
      };
      if (bucket) bucket.push(entry);
      else map.set(card.transpKey, [entry]);
    }
  }
  const out: CrossTransposition[] = [];
  map.forEach((occurrences, transpKey) => {
    const distinctReps = new Set(occurrences.map((o) => o.repertoireId));
    if (distinctReps.size >= 2) out.push({ transpKey, occurrences });
  });
  return out;
}
