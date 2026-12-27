# CHRONOS TREE v1.0.0 — Solo Chess Mastery & Decision Tree Studio

Production-grade **Next.js 15 + TypeScript + Tailwind CSS v4 + Framer Motion 12** architecture for solo chess analysis, Grandmaster Execution Theater (18 verified classics), telestrator chalk-talk, and archival exports at **$0 cost**.

## Production Folder Structure
```text
chronos-tree/
├── AGENTS.md
├── agents/
│   ├── 01-architecture-and-product.md
│   ├── 02-chess-engine-and-analysis.md
│   └── 03-ui-canvas-motion-and-qa.md
├── CHANGELOG.md
├── package.json / tsconfig.json / next.config.ts / postcss.config.mjs / eslint.config.mjs
└── src/
    ├── app/{layout.tsx, globals.css, page.tsx}
    ├── types/chess.ts
    ├── config/constants.ts
    ├── data/gmTheater.ts
    ├── engine/{chessEngine.ts, analyzers.ts, treeBuilder.ts}
    ├── lib/{sound.ts, storage.ts, share.ts, exporters.ts}
    └── components/
        ├── board/{PieceSvg.tsx, ChessboardPane.tsx}
        ├── tree/DecisionTreeCanvas.tsx
        ├── studio/{StudioHeader.tsx, WhiteboardBar.tsx, CompareBars.tsx, ChronosStudio.tsx}
        └── modals/StudioModals.tsx
```

## Quick Install
```bash
npm install && npm run typecheck && npm run lint && npm run build && npm run dev
```
