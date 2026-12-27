# Agent 01 — Architecture, State, Persistence & Product Governance

## Owned Paths
- Root configs (`package.json`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `eslint.config.mjs`, `.env.example`, `.gitignore`)
- `src/app/{layout.tsx, page.tsx}`, `src/types/chess.ts`, `src/config/constants.ts`
- `src/lib/{storage.ts, share.ts}`, `src/components/studio/ChronosStudio.tsx`, `README.md`, `CHANGELOG.md`

## Invariants
1. Strict TypeScript (`strict: true`, zero `any`, zero `@ts-ignore`, zero placeholder comments).
2. Monotonic IDs via `makeUid(prefix)` — never bare `Date.now()`.
3. Strip runtime canvas metadata (`stripRuntimeMarkFields`) before `.chronos.json` or `#chronos=` serialization.
4. Reset `baseState`, `diffIdx`, `activeGm`, `gmTripleMeta`, `compareMode`, `compare3Mode`, `kotovMode`, `useImageTree`, and `mobilitySq` on Preset load, Board Editor apply, or Autopsy jump.
5. Guard global single-key hotkeys against `INPUT`/`TEXTAREA`/`SELECT`/`contentEditable` and `metaKey || ctrlKey || altKey`; handle `Cmd/Ctrl+K` with `e.preventDefault()`.

## Release Gate
- `npm run typecheck && npm run lint && npm run build` exits 0.
