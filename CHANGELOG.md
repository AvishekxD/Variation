# Changelog — Variation (Plygraph)

Step-by-step release history from initial prototype (`v0.1.0`) to **Variation (Plygraph)** — a local-first solo chess mastery & decision tree studio.

## [1.7.0] — 2026-12-29 — Tier 3 Viral Micro-Tools & `?fen=` Deep-Link
- Added **`/tools/fen-viewer`**: paste any FEN to render a crisp vector diagram, classify its pawn structure, flip, export SVG or 1024px PNG, and jump directly into `/studio?fen=...`.
- Added **`/tools/pgn-checker`**: inspect single or multi-game PGNs for headers, node/variation counts, `[%clk]` timestamps, and mainline preview with direct launch to `/studio?lab=pgn`.
- Added **`/tools/opponent-scout`**: standalone Lichess & Chess.com public player scout generating W/D/L %, Primary Target weakness, time-trouble rate, and 1-page printable A4 `.HTML` prep sheets.
- Added **`?fen=`** query deep-linking inside `/studio` alongside `?gm=`, `?mind=`, and `?lab=`.
- Linked all 3 tools from `SiteShell` and `LandingPage` footers (`19/19` static export pages).

## [1.6.0] — 2026-12-29 — Tier 2 Content & Trust Pages
- Added **`/guides`** featuring 4 actionable chess training systems (*Kotov Calculation Method*, *Real Game Autopsy*, *FSRS Spaced Repetition*, *Opponent Scouting*) with direct `/studio?lab=...` launchers.
- Added **`/shortcuts`** Studio Manual covering all keyboard hotkeys, supported PGN tags (`RAV`, `NAGs`, `[%clk]`, `[%eval]`, `[%cal]`, `[%csl]`), optional Stockfish WASM setup, and IndexedDB backup workflow.
- Added **`/changelog`** styled release timeline (`v1.5.0` → `v1.0.0`).
- Added **`/privacy`** local-first IndexedDB privacy guarantee (`$0` telemetry, zero ads, optional read-only public API imports).
- Linked all Tier 2 pages from both `SiteShell` and `LandingPage` footers.

## [1.5.0] — 2026-12-29 — Tier 1 Content Pages & Studio Deep-Links
- Added shared editorial shell (`src/components/site/SiteShell.tsx`) with Day (pure white `#FFFFFF` + `#047857` green) / Dark theme toggle, scroll progress bar, and navigation across all routes.
- Added **`/legends`** and pre-rendered **`/legends/[slug]`** dossiers (`tal`, `carlsen`, `fischer`) in `src/data/legends.ts` with 6-dimension style profiles, decision rules, signature structures, and linked theater studies.
- Added **`/classics`** exposing all **18 verified Grandmaster studies** with theme filtering and search.
- Added **`/structures`** exposing all **13 Pawn Structure & Endgame Blueprints** with custom pawn-skeleton SVGs, White/Black plans, key breaks, and linked GM studies.
- Added static-safe query deep-linking in `/studio` (`?gm=`, `?mind=`, `?lab=`) and linked Tier 1 routes from `/`.

## [1.4.0] — 2026-12-28 — Phase 3: Pro Hub, Curated Packs & Coach Hub (Local-First)
- **Curated Opening, Endgame & Motif Packs (`src/data/curatedPacks.ts`)**: 4 verified one-click packs (*Italian Game — Classical Core*, *Sicilian Najdorf — Survival Kit*, *Lucena & Philidor Endgame Toolkit*, *Signature Attacking Motifs*) installable directly into IndexedDB Repertoire & FSRS.
- **Pro & Coach Engine Helpers (`src/engine/coachTools.ts`)**: Full versioned IndexedDB workspace snapshot backup/restore (`variation-backup` v1), pack installer, normalized SAN quiz grader, and sample academy dashboard data.
- **Pro Hub & Coach Hub Modals (`src/components/modals/Phase3Modals.tsx`)**: Full backup/restore + white-label print shortcut, plus **Quiz Player** (hints, blindfold gate badge, move-guess check), **Homework Builder** (create checkpoints from live board + `.json` export), and **Student Dashboard**.
- Expanded `LAB` dropdown to **14 local suites**.

## [1.3.0] — 2026-12-28 — Phase 2: Repertoire Safety Audit, Practicality, Dossier & Online Import
- **Repertoire Conflict & Move-Order Safety Auditor (`src/engine/repertoireAudit.ts`)**: Scans all IndexedDB repertoires for contradicting moves on the same `transpKey`, safe shared transpositions, duplicates, unrehearsed/high-lapse islands, and computes a `0–100` Health Score.
- **Practicality / Human-Move Score (`src/engine/practicality.ts`)**: Ranks top legal moves by `Safety (52%) × Complexity (24%) × Low Theory Burden (24%)` with `PRACTICAL #1`, `SOLID`, `SHARP`, `TRAPPY`, and `RISK` badges.
- **Opponent Prep Dossier Generator (`src/engine/opponentDossier.ts`)**: Builds White/Black opening tables, W/D/L %, Primary Target weakness, time-trouble rate, and 1-page printable A4 `.HTML` export.
- **Chess.com & Lichess Public Game Fetcher (`src/engine/gameFetcher.ts`)**: Zero-key read-only public REST importer routing directly to Batch Autopsy, Personal Explorer, or Opponent Dossier.
- Added **`src/components/modals/Phase2Modals.tsx`** and wired all 4 suites into `LAB`, `Cmd/Ctrl+K`, and `Escape` dismissal.

## [1.2.0] — 2026-12-28 — Phase 1: FSRS Mistake Pipeline, Personal Explorer & Stockfish Bridge
- **Batch Autopsy → FSRS Mistake Drill Pipeline (`src/engine/batchAutopsy.ts`)**: Captures fast best moves for every turning point (`epLoss >= 0.12`) and adds one-click **`CREATE FSRS DRILL DECK (N)`** to export deduplicated mistake cards due immediately inside Repertoire & FSRS.
- **Move-Time / Clock vs Accuracy & Tilt Diagnostics**: Computes real `timeSpentSec` from consecutive `[%clk]` timestamps per side, renders **Clock vs Accuracy Buckets** (`Fast <5s`, `Steady 5–30s`, `Deep >30s`), flags **Critical-Moment Blitzing** (`<5s` on key blunders), and adds **Session / Tilt Radar** (ACPL after Win vs Draw vs Loss).
- **Personal Opening Explorer (`src/engine/openingExplorer.ts`)**: Aggregates your IndexedDB `pgn_library` (or ad-hoc pasted PGNs) by normalized FEN for instant O(1) per-move W/D/L bars, score %, avg move time, step-into tree navigation, sample 3-game seeder, and one-click `+ REP` export.
- **Optional Stockfish WASM Engine Worker (`src/engine/stockfishBridge.ts`)**: Pure DOM-free UCI parser (`info multipv/depth/score cp|mate/pv`, `bestmove`), `uciMoveToSan()`, and lazy Web Worker controller with Multi-PV 3 output, custom worker URL, `PLAY` best move button, and graceful `UNAVAILABLE` fallback to built-in Alpha-Beta when `/stockfish/stockfish.js` is absent.
- Expanded `LAB` dropdown to **8 local suites** and added `Cmd/Ctrl+K` entries and `Escape` dismissal.

## [1.1.0] — 2026-12-28 — Variation Landing Page, Artworks & Green Day Mode
- Rebranded studio as **Variation** (`PLYGRAPH · SOLO MASTERY STUDIO`) and moved the studio to `/studio`.
- Built editorial landing page (`/`) with **Framer Motion** scroll progress, Hero parallax, real vector Staunton **`PieceSvg`** studio preview with animated comet laser and interactive node hover, **6 interactive Lab bento cards**, **Elo & Legends** portrait cards (`tal.png`, `carlsen.png`, `fischer.png`), **GM Execution Theater** chiaroscuro oil paintings (`opera-game.jpg`, burning `lucena-bridge.jpg`, `philidor-legacy.jpg`), Pricing roadmap + matrix + FAQ, and 4-column footer (no GitHub links).
- Added **pure white `#FFFFFF` Day Mode** with forest/emerald green detailing (`#047857` / `#065F46`) and selective dotted section backgrounds (Hero, Elo & Legends, Closing CTA).
- Added custom thin themed scrollbars, tighter split layout gaps with small centered orange vertical resize handle, and light-mode contrast polish.

## [1.0.1] — 2026-12-27 — 6 Zero-Dependency Lab Suites & 12-Bug Deep Audit
- Added **PGN Tree Studio** (`src/engine/pgnTree.ts`), **Calculation & Blindfold Trainer** (`src/engine/calculation.ts`), **Repertoire & FSRS** (`src/engine/fsrs.ts`), **Batch PGN Autopsy** (`src/engine/batchAutopsy.ts`), **Pattern Explorer** (`src/engine/patternIndex.ts`), and **Local Narrated Lesson Recorder** (WebM + keyframes).
- Bumped IndexedDB to `v2` (`scans`, `repertoires`, `batch_reports`, `pgn_library`).
- Fixed W/D/L rounding (`roundToSum` largest-remainder method), cleared all ESLint warnings, and resolved 12 bugs across PGN parsing, calculation grading, batch autopsy, Maróczy detection, repertoire drills, and state resets.

## [1.0.0] — 2026-12-26 — Production Modular Architecture & Deep Bug Audit Fixes
- Split monolith into **34 strict TypeScript files** across `src/{app,types,config,data,engine,lib,components}` with zero placeholders.
- Added **Framer Motion 12** UI templates (`StudioHeader`, `WhiteboardBar`, `CompareBars`, `StudioModals` with `layoutId` pills, `AnimatePresence`, and `reducedMotion="user"`).
- Added **`AGENTS.md` + 3 specialist manuals** (`agents/01`, `02`, `03`), **`TREE` settings popover**, and offline **CRC32 binary `.ZIP` Packager** + `scaffold.mjs`.
- Applied Deep Bug Hunt fixes: `formatScore()` mate precedence, guarded hotkeys + `Cmd/Ctrl+K`, sorted `buildForcedChainRoot()` + `matePly`, pure deep-cloned `spliceExpandedIntoLayout()`, Board text bubbling & flip hitboxes, `#FAFAFA` stamp contrast, full Elo `ARROW_PALETTE`, Autopsy reset + motif-mapped `GM FIX ->` + backup/restore, ref-guarded Ghost Path, opaque WebM canvas + unmount cleanup, strict `validateEditorBoard()`, back-rank hole exclusion, 5th-rank key squares, 3-Way color dedup + `matePly`, A4 `print-color-adjust: exact`, monotonic `makeUid()`, and O(N) `orientTreeLayout()`.

## [0.9.0] — Color-Complex Holes, Transpositions & A4 Study Sheets
- Added **Color-Complex Weakness Overlay (`C`)**, **Transposition Graph Links (`V`)**, and **Printable A4 Study Sheet** (`PRINT / PDF` + standalone `.html`).

## [0.8.0] — Six Solo-Mastery & Telestrator Upgrades
- Added **3-Way Mind Compare + Style Metrics**, **Kotov Candidate Scratchpad (`K`)**, **Board Editor (`EDIT`) + `.chronos.json` + `$0` `#chronos=` Share Links**, **Ghost-Piece Path Replay (`PATH`)**, **Individual Mark Eraser & Move**, and **Piece Mobility / Bad Bishop Lens (`B`)**.

## [0.7.0] — 60fps Comet Laser, Variable Circles, 4-Side Rotation & 18 GM Classics
- Rebuilt **Laser Pointer (`L`)** on a 60fps canvas overlay; added drag-to-size **Circle** tool, **4-Direction Tree Rotation (`Q`)**, **Customizable 2-Way Compare**, and expanded **GM Theater** from 12 to **18 verified classics**.

## [0.6.0] — Null-Move Threat Radar & Endgame Geometry
- Added **Null-Move Threat Radar (`N`)** and **Endgame Geometry (`G`)**: Rule of the Square, Opposition beams, K+P Key Squares, and Wrong-Color Rook Pawn alerts.

## [0.5.0] — Whiteboard Toolkit, Keyframes & Tactical Stamps
- Added synchronized Board + Tree **Whiteboard (`M`)** with Marker, magnetic `A -> B` arrows, Rings, Text, Per-Ply Keyframes, Tactical Stamps, and 12 GM Theater games.

## [0.4.0] — Solo Mastery Core: GM Theater, Autopsy (`IndexedDB`) & Sharpness
- Refocused strictly on **$0 solo mastery & GM study**. Added **GM Execution Theater**, **Offline Coach**, **Turning-Point Scanner (`IndexedDB`)**, **Positional Heatmap (`P`)**, **W/D/L Expected Points**, **Sharpness Geometry**, and **Click-to-Expand Refutations**.

## [0.3.0] — Tree Diff, Tactical X-Ray & Command Palette
- Added **Tree Diff**, Move Chronicle grading (`!!`, `?`, `??`), **Tactical X-Ray (`X`)**, and **`Cmd/Ctrl+K` Command Palette**.

## [0.2.0] — React Studio, Dark Mode, Elo/GM Persona Sync & Exports
- Built React studio with **Vercel Zinc Dark Mode (`T`)**, resizable split-pane, **Elo ladder (`800 -> 2600`) + Tal / Carlsen / Fischer**, **Blunder Radar**, drag-and-drop pieces + right-click arrows, and **SVG / 4K PNG / 10s WebM** exports.

## [0.1.0] — Initial Archival Decision Tree Prototype
- Created `1. g4+` decision tree visualizer with cubic Bézier curves, wave cascade, traveling pulses, DE/EN notation, vintage `±200` scoring, and procedural Web Audio SFX.
