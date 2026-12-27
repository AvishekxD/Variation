# Agent 02 — Chess Engine, Strategic Analyzers & Grandmaster Library

## Owned Paths
- `src/engine/{chessEngine.ts, analyzers.ts, treeBuilder.ts}`
- `src/data/gmTheater.ts`

## Invariants
1. Pure TypeScript only — zero React or DOM imports.
2. Parenthesize `formatScore()` vintage mate sign: `(cp >= 0 ? 1 : -1) * (200 - Math.min(9, Math.abs(matePly)))`.
3. Grade moves with matching search depth (`depth = 2`) for `bestCP` and `playedCP`.
4. Sort legal moves with `quickMoveHeuristic()` BEFORE slicing in `buildForcedChainRoot()` and `alphaBeta()`, and set `matePly` on checkmate.
5. Deep-clone trees in `spliceExpandedIntoLayout()`, recurse into existing children, guard kingless pseudo-legal positions, and use `Map` lookups (O(N)) in `orientTreeLayout()`.
6. Exclude back ranks (`r === 0`/`7`) from `analyzeColorComplex()`; include both `+1` and `+2` key squares on the 5th rank in `analyzeEndgameGeometry()`; enforce full legality in `validateEditorBoard()`.
7. Keep all 18 `GM_THEATER_GAMES` move-verified and mapped per motif via `getGmStudyForMotif()`.
