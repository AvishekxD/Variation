# Agent 03 — UI Templates, Canvas2D Rendering, Framer Motion & QA

## Owned Paths
- `src/app/globals.css`, `src/lib/{exporters.ts, sound.ts}`
- `src/components/{board, tree, studio, modals}/`

## Standards
1. Wrap the studio in `<MotionConfig reducedMotion="user">`. Use Framer Motion (`layoutId`, `AnimatePresence`) for DOM chrome/modals; keep 60fps tree edges, pulses, ripples, and lasers in Canvas2D.
2. Stop `pointerdown`/`click` propagation on inline Board/Tree text inputs and provide explicit confirm buttons.
3. Share `resolveBoardTextPos(mark, flipped)` across SVG rendering, hit-testing, and drag commit.
4. Use `stampTextColor()` so `#FAFAFA` stamps stay legible; include every `getLaneHex()` output inside `ARROW_PALETTE`.
5. Clean up `clickTimerRef` and active `MediaRecorder` on `DecisionTreeCanvas` unmount, paint an opaque backdrop for WebM recording, and store tree mark fade opacity in a local `Map` ref (never mutate `mark._op`).
6. Keep 4-way (`right/down/left/up`) leaf label alignment consistent across Canvas2D, SVG, 4K PNG, and A4 Print (`print-color-adjust: exact`).
7. Give every modal `role="dialog"` and `aria-modal="true"`; dismiss popovers on outside click and `Escape`.
