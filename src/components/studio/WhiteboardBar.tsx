'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { Circle, Eraser, MousePointer2, Move, MoveUpRight, PenTool, Pin, Play, Radio, Stamp, Type, Undo2 } from 'lucide-react';
import { DRAW_COLORS, STAMPS } from '@/config/constants';
import type { DrawTool } from '@/types/chess';

export interface WhiteboardBarProps {
  drawTool: DrawTool;
  drawColor: string;
  drawSize: number;
  drawStamp: string;
  keyframeOnly: boolean;
  currentPly: number;
  chainCount: number;
  onSelectTool: (t: DrawTool) => void;
  onSelectColor: (hex: string) => void;
  onSelectSize: (sz: number) => void;
  onSelectStamp: (st: string) => void;
  onToggleKeyframe: () => void;
  onPlayPath: () => void;
  onUndo: () => void;
  onClearBoard: () => void;
  onClearTree: () => void;
}

const TOOLS: readonly [DrawTool, typeof MousePointer2, string][] = [
  ['none', MousePointer2, 'SELECT'],
  ['move', Move, 'MOVE'],
  ['erase', Eraser, 'ERASE'],
  ['free', PenTool, 'MARKER'],
  ['connector', MoveUpRight, 'A → B'],
  ['ring', Circle, 'CIRCLE'],
  ['stamp', Stamp, 'STAMP'],
  ['text', Type, 'TEXT'],
  ['laser', Radio, 'LASER']
];

export function WhiteboardBar(p: WhiteboardBarProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.16 }}
      className="surface-card flex shrink-0 flex-wrap items-center justify-between gap-1.5 rounded-xl px-2.5 py-1.5"
    >
      <div className="flex flex-wrap items-center gap-1">
        {TOOLS.map(([id, Icon, lbl]) => (
          <button
            key={id}
            onClick={() => p.onSelectTool(id)}
            className={`ui-btn font-mono-num ${p.drawTool === id ? (id === 'erase' ? 'active-red' : 'active') : ''}`}
          >
            <Icon className="w-3 h-3" />{lbl}
          </button>
        ))}
        {p.drawTool === 'stamp' && (
          <select value={p.drawStamp} onChange={e => p.onSelectStamp(e.target.value)} className="ui-select font-mono-num">
            {STAMPS.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <div className="flex items-center gap-1">
          {DRAW_COLORS.map(c => (
            <button
              key={c}
              onClick={() => p.onSelectColor(c)}
              aria-label={`Color ${c}`}
              className="w-4 h-4 rounded-full cursor-pointer border border-black/30"
              style={{ background: c, boxShadow: p.drawColor === c ? '0 0 0 2px var(--ink)' : 'none' }}
            />
          ))}
        </div>
        <div className="flex items-center gap-0.5 font-mono-num">
          {([[2.5, 'S'], [4.5, 'M'], [7.5, 'L']] as const).map(([sz, lbl]) => (
            <button key={lbl} onClick={() => p.onSelectSize(sz)} className={`ui-btn px-1.5 py-0.5 ${p.drawSize === sz ? 'active' : ''}`}>{lbl}</button>
          ))}
        </div>
        <button onClick={p.onToggleKeyframe} className={`ui-btn font-mono-num ${p.keyframeOnly ? 'active-gold' : ''}`}>
          <Pin className="w-3 h-3" />{p.keyframeOnly ? `PLY ${p.currentPly}` : 'PIN ALL'}
        </button>
        <button onClick={p.onPlayPath} className="ui-btn active-green font-mono-num" title="Slide Ghost Piece Along A → B Chain">
          <Play className="w-3 h-3" />PATH{p.chainCount > 1 ? ` (${p.chainCount})` : ''}
        </button>
        <button onClick={p.onUndo} className="ui-btn font-mono-num" title="Undo Mark"><Undo2 className="w-3 h-3" /></button>
        <button onClick={p.onClearBoard} className="ui-btn font-mono-num">CLR B</button>
        <button onClick={p.onClearTree} className="ui-btn font-mono-num">CLR T</button>
      </div>
    </motion.div>
  );
}
