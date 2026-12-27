# CHRONOS TREE — Multi-Agent Engineering Router

This repository is governed by **three specialist agent manuals** inside `agents/`:

| # | Agent Manual | Domain Ownership | Primary Paths |
|---|---|---|---|
| **01** | `agents/01-architecture-and-product.md` | App Router, strict TS contracts, studio orchestration, IndexedDB / `.chronos.json` / `#chronos=` persistence, $0-cost mandate & CI gates | `src/app/`, `src/types/`, `src/config/`, `src/lib/storage.ts`, `src/lib/share.ts`, `src/components/studio/ChronosStudio.tsx` |
| **02** | `agents/02-chess-engine-and-analysis.md` | Chess rules, FEN/PGN/SAN parser, Alpha-Beta, Elo/GM personas, all 7 analyzers, tree builders, transpositions & 18 GM studies | `src/engine/`, `src/data/` |
| **03** | `agents/03-ui-canvas-motion-and-qa.md` | ChessboardPane, Canvas2D DecisionTreeCanvas, 60fps comet laser, Framer Motion UI templates, exports & QA | `src/components/`, `src/lib/exporters.ts`, `src/lib/sound.ts`, `src/app/globals.css` |

## Cross-Agent Rules
1. Define data contracts in `src/types/chess.ts` (Agent 01) before modifying engine (02) or UI (03).
2. Keep `src/engine/` and `src/data/` 100% DOM-free and React-free.
3. Mirror every visual tree enhancement across Canvas2D, SVG, 4K PNG, and A4 Print exporters.
4. Keep the studio 100% free ($0 backend, zero paid API keys, zero multiplayer infra).
