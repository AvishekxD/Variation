# Changelog — CHRONOS TREE

Step-by-step release history from initial prototype (`v0.1.0`) to production modular Next.js 15 + TypeScript + Framer Motion architecture (`v1.0.0`).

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
