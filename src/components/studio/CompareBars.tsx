'use client';

import React from 'react';
import { ArrowLeftRight, X, Zap } from 'lucide-react';
import { BOT_PROFILES, getLaneHex } from '@/config/constants';
import { formatScore } from '@/engine/chessEngine';
import type { Compare3StatRow, KotovCandidate, KotovGradedCandidate } from '@/types/chess';

export function Compare2Bar(p: {
  compareA: string; compareB: string;
  onChangeA: (id: string) => void; onChangeB: (id: string) => void; onSwap: () => void;
}) {
  return (
    <div className="surface-card flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 font-mono-num text-[10px]">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="font-bold" style={{ color: 'var(--compare-b)' }}>2-WAY</span>
        <select value={p.compareA} onChange={e => p.onChangeA(e.target.value)} className="ui-select font-mono-num">{BOT_PROFILES.map(b => <option key={b.id} value={b.id}>▲ {b.label}</option>)}</select>
        <button onClick={p.onSwap} className="ui-btn px-1.5" aria-label="Swap minds"><ArrowLeftRight className="w-3 h-3" /></button>
        <select value={p.compareB} onChange={e => p.onChangeB(e.target.value)} className="ui-select font-mono-num">{BOT_PROFILES.map(b => <option key={b.id} value={b.id}>▼ {b.label}</option>)}</select>
      </div>
      <div className="flex gap-1">
        {([['Tal vs Carlsen', 'gm_tal', 'gm_carlsen'], ['800 vs 2600', 'elo_800', 'elo_2600'], ['Fischer vs Tal', 'gm_fischer', 'gm_tal']] as const).map(([lbl, a, b]) => (
          <button key={lbl} onClick={() => { p.onChangeA(a); p.onChangeB(b); }} className="ui-btn font-mono-num">{lbl}</button>
        ))}
      </div>
    </div>
  );
}

export function Compare3Bar(p: {
  compareA: string; compareB: string; compareC: string; isDark: boolean; useVintageScore: boolean;
  stats: Compare3StatRow[] | null;
  onChangeA: (id: string) => void; onChangeB: (id: string) => void; onChangeC: (id: string) => void;
}) {
  return (
    <div className="surface-card flex shrink-0 flex-col gap-1.5 rounded-xl px-2.5 py-2 font-mono-num text-[10px]">
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-bold" style={{ color: 'var(--accent)' }}>3-WAY COMPARE</span>
          <select value={p.compareA} onChange={e => p.onChangeA(e.target.value)} className="ui-select font-mono-num">{BOT_PROFILES.map(b => <option key={b.id} value={b.id}>▲ {b.label}</option>)}</select>
          <select value={p.compareB} onChange={e => p.onChangeB(e.target.value)} className="ui-select font-mono-num">{BOT_PROFILES.map(b => <option key={b.id} value={b.id}>● {b.label}</option>)}</select>
          <select value={p.compareC} onChange={e => p.onChangeC(e.target.value)} className="ui-select font-mono-num">{BOT_PROFILES.map(b => <option key={b.id} value={b.id}>▼ {b.label}</option>)}</select>
        </div>
        <div className="flex gap-1">
          <button onClick={() => { p.onChangeA('gm_tal'); p.onChangeB('gm_carlsen'); p.onChangeC('gm_fischer'); }} className="ui-btn">Legends</button>
          <button onClick={() => { p.onChangeA('elo_800'); p.onChangeB('elo_2000'); p.onChangeC('elo_2600'); }} className="ui-btn">Elo Ladder</button>
        </div>
      </div>
      {p.stats && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
          {p.stats.map(row => {
            const hex = getLaneHex(row.lane, p.isDark);
            return (
              <div key={row.idx} className="rounded-lg border px-2.5 py-1.5 flex items-center justify-between gap-2" style={{ borderColor: hex, background: 'var(--btn-bg)' }}>
                <div className="min-w-0">
                  <div className="text-[8.5px] font-bold uppercase truncate" style={{ color: hex }}>{row.profile.label}</div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-editorial italic text-[14px] font-semibold">{row.san}</span>
                    <span className="text-[10px] font-bold opacity-80">{formatScore(row.scoreCP, row.matePly, p.useVintageScore)}</span>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-0.5 text-[7.5px] font-bold">
                  <span>SHARP {row.sharp}%{row.isSac ? ' • SAC' : ''}{row.isChk ? ' • +' : ''}</span>
                  <div className="flex gap-1">
                    {row.tags.slice(0, 1).map(tg => <span key={tg} className="rounded px-1 py-0.5 text-zinc-950" style={{ background: hex }}>{tg}</span>)}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function KotovBar(p: {
  candidates: KotovCandidate[]; grades: KotovGradedCandidate[];
  kotovRevealed: boolean; kotovShowBest: boolean; useGerman: boolean;
  onRemove: (id: string) => void; onToggleShowBest: () => void;
  onToggleReveal: () => void; onClear: () => void;
}) {
  return (
    <div className="surface-card flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 font-mono-num text-[10px]">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="font-bold" style={{ color: 'var(--compare-b)' }}>KOTOV SCRATCHPAD</span>
        {p.candidates.length === 0 && <span style={{ color: 'var(--ink-soft)' }}>Click or drag 2–4 candidate moves on the board…</span>}
        {p.candidates.map((c, i) => {
          const g = p.grades.find(x => x.id === c.id);
          return (
            <button key={c.id} onClick={() => p.onRemove(c.id)} className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-bold cursor-pointer" style={{ borderColor: c.color, color: c.color, background: 'var(--btn-bg)' }}>
              C{i + 1}: {p.useGerman ? c.sanDE : c.sanEN}
              {g && <span className="rounded px-1 text-[8.5px] text-white" style={{ background: g.grade.color }}>{g.grade.badge}</span>}
              <X className="w-2.5 h-2.5" />
            </button>
          );
        })}
      </div>
      <div className="flex items-center gap-1.5">
        <button onClick={p.onToggleShowBest} className={`ui-btn ${p.kotovShowBest ? 'active-green' : ''}`}>+ ENGINE #1</button>
        <button onClick={p.onToggleReveal} className="ui-btn active-blue"><Zap className="w-3 h-3" />{p.kotovRevealed ? 'HIDE & RE-PICK' : 'COMPARE CANDIDATES'}</button>
        <button onClick={p.onClear} className="ui-btn">CLR</button>
      </div>
    </div>
  );
}
