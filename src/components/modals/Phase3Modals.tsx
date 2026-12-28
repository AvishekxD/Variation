'use client';

import React, { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2, Download, GraduationCap, Package, Plus, Printer, Sparkles, Upload, Users, X
} from 'lucide-react';
import { CURATED_OPENING_PACKS } from '@/data/curatedPacks';
import {
  gradeQuizGuess,
  SAMPLE_ACADEMY_STUDENTS,
  SAMPLE_COACH_ASSIGNMENT
} from '@/engine/coachTools';
import type {
  CuratedOpeningPack,
  LessonAssignment,
  QuizCheckpoint
} from '@/types/chess';

export function ProHubModal(p: {
  open: boolean;
  repertoireCount: number;
  scanCount: number;
  libraryCount: number;
  batchCount: number;
  onInstallPack: (pack: CuratedOpeningPack) => void;
  onExportBackup: () => void;
  onImportBackupFile: (file: File) => void;
  onOpenWhiteLabelPrint: () => void;
  onClose: () => void;
}) {
  const fileRef = useRef<HTMLInputElement | null>(null);

  return (
    <AnimatePresence>
      {p.open && (
        <motion.div role="dialog" aria-modal="true" aria-label="Pro Hub" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm" onClick={p.onClose}>
          <motion.div initial={{ scale: 0.96, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.97, opacity: 0 }} className="surface-card flex max-h-[86vh] w-full max-w-4xl flex-col gap-3 overflow-hidden rounded-2xl p-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <input
              ref={fileRef}
              type="file"
              accept=".json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) p.onImportBackupFile(f);
                e.target.value = '';
              }}
            />
            <div className="flex items-center justify-between border-b pb-2.5" style={{ borderColor: 'var(--panel-border)' }}>
              <div>
                <div className="font-mono-num text-[8.5px] font-bold uppercase tracking-[0.2em]" style={{ color: 'var(--accent)' }}>
                  PHASE 3 · CURATED PACKS · FULL WORKSPACE SNAPSHOTS
                </div>
                <h2 className="font-editorial italic text-[22px] leading-tight">Pro Hub</h2>
              </div>
              <button onClick={p.onClose} className="ui-btn p-1.5" aria-label="Close"><X className="w-4 h-4" /></button>
            </div>

            {/* Workspace Backup Snapshot Bar */}
            <div className="rounded-xl border p-3 flex flex-wrap items-center justify-between gap-2 font-mono-num text-[10px]" style={{ borderColor: 'var(--accent)', background: 'var(--accent-soft)' }}>
              <div>
                <div className="font-bold">FULL INDEXEDDB WORKSPACE SNAPSHOT</div>
                <div className="opacity-80 text-[9px]">
                  {p.repertoireCount} repertoires · {p.scanCount} scans · {p.batchCount} batch reports · {p.libraryCount} library PGNs
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button onClick={p.onExportBackup} className="ui-btn active-gold"><Download className="w-3 h-3" />BACKUP .JSON</button>
                <button onClick={() => fileRef.current?.click()} className="ui-btn"><Upload className="w-3 h-3" />RESTORE</button>
                <button onClick={() => { p.onClose(); p.onOpenWhiteLabelPrint(); }} className="ui-btn active-blue"><Printer className="w-3 h-3" />PRINT BRAND</button>
              </div>
            </div>

            {/* Curated GM Opening & Endgame Packs */}
            <div className="font-mono-num text-[9px] font-bold uppercase tracking-[0.14em] opacity-70 inline-flex items-center gap-1.5">
              <Package className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
              CURATED OPENING &amp; ENDGAME PACKS (ONE-CLICK INSTALL TO FSRS)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 overflow-y-auto flex-1 pr-1">
              {CURATED_OPENING_PACKS.map((pack) => (
                <div key={pack.id} className="rounded-xl border p-3 flex flex-col justify-between gap-2" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)' }}>
                  <div>
                    <div className="flex items-center justify-between font-mono-num text-[8.5px]">
                      <span className="font-bold uppercase" style={{ color: 'var(--gm-gold)' }}>{pack.category} · {pack.side === 'w' ? 'WHITE' : 'BLACK'}</span>
                      <span className="opacity-65">{pack.level}</span>
                    </div>
                    <h3 className="mt-0.5 text-[14px] font-semibold">{pack.title}</h3>
                    <p className="mt-1 text-[11.5px] opacity-75">{pack.description}</p>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t font-mono-num text-[9px]" style={{ borderColor: 'var(--panel-border)' }}>
                    <span className="opacity-70">{pack.cards.length} verified drills</span>
                    <button onClick={() => p.onInstallPack(pack)} className="ui-btn active-green"><Sparkles className="w-3 h-3" />INSTALL TO FSRS</button>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function CoachHubModal(p: {
  open: boolean;
  currentFen: string;
  onLoadFen: (fen: string, title: string) => void;
  onNotify: (msg: string) => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<'quiz' | 'builder' | 'students'>('quiz');
  const [assignment, setAssignment] = useState<LessonAssignment>(SAMPLE_COACH_ASSIGNMENT);
  const [cpTitle, setCpTitle] = useState('');
  const [cpExpected, setCpExpected] = useState('');
  const [cpHint, setCpHint] = useState('');
  const [cpBlindfold, setCpBlindfold] = useState(false);

  const [guessById, setGuessById] = useState<Record<string, string>>({});
  const [solvedIds, setSolvedIds] = useState<Record<string, boolean>>({});
  const [wrongIds, setWrongIds] = useState<Record<string, boolean>>({});

  const addCheckpoint = () => {
    if (!cpExpected.trim()) { p.onNotify('ENTER EXPECTED SAN MOVE'); return; }
    const next: QuizCheckpoint = {
      id: `cp_${Date.now().toString(36)}`,
      title: cpTitle.trim() || `Checkpoint ${assignment.checkpoints.length + 1}`,
      fen: p.currentFen,
      expectedSan: cpExpected.trim(),
      hint: cpHint.trim() || 'Calculate forcing checks and captures first.',
      note: `Solution: ${cpExpected.trim()}`,
      blindfold: cpBlindfold
    };
    setAssignment((prev) => ({ ...prev, checkpoints: [...prev.checkpoints, next] }));
    setCpTitle('');
    setCpExpected('');
    setCpHint('');
    p.onNotify('ADDED CHECKPOINT FROM LIVE BOARD');
  };

  const checkGuess = (cp: QuizCheckpoint) => {
    const guess = guessById[cp.id] ?? '';
    if (gradeQuizGuess(cp.expectedSan, guess)) {
      setSolvedIds((prev) => ({ ...prev, [cp.id]: true }));
      setWrongIds((prev) => ({ ...prev, [cp.id]: false }));
      p.onNotify(`CORRECT — ${cp.expectedSan}!`);
    } else {
      setWrongIds((prev) => ({ ...prev, [cp.id]: true }));
      p.onNotify('NOT QUITE — CHECK THE HINT OR TRY AGAIN');
    }
  };

  const exportAssignment = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(assignment, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${assignment.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'assignment'}.variation-quiz.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    p.onNotify('EXPORTED ASSIGNMENT .JSON');
  };

  const solvedCount = assignment.checkpoints.filter((c) => solvedIds[c.id]).length;

  return (
    <AnimatePresence>
      {p.open && (
        <motion.div role="dialog" aria-modal="true" aria-label="Coach Hub" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm" onClick={p.onClose}>
          <motion.div initial={{ scale: 0.96, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.97, opacity: 0 }} className="surface-card flex max-h-[88vh] w-full max-w-4xl flex-col gap-3 overflow-hidden rounded-2xl p-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b pb-2.5" style={{ borderColor: 'var(--panel-border)' }}>
              <div>
                <div className="font-mono-num text-[8.5px] font-bold uppercase tracking-[0.2em]" style={{ color: 'var(--diff-best)' }}>
                  PHASE 3 · QUIZ CHECKPOINTS · HOMEWORK BUILDER · ACADEMY DASHBOARD
                </div>
                <h2 className="font-editorial italic text-[22px] leading-tight">Coach Hub</h2>
              </div>
              <button onClick={p.onClose} className="ui-btn p-1.5" aria-label="Close"><X className="w-4 h-4" /></button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 font-mono-num text-[9.5px]">
              <div className="flex gap-1.5">
                <button onClick={() => setTab('quiz')} className={`ui-btn ${tab === 'quiz' ? 'active-green' : ''}`}><GraduationCap className="w-3 h-3" />QUIZ PLAYER ({solvedCount}/{assignment.checkpoints.length})</button>
                <button onClick={() => setTab('builder')} className={`ui-btn ${tab === 'builder' ? 'active-blue' : ''}`}><Plus className="w-3 h-3" />HOMEWORK BUILDER</button>
                <button onClick={() => setTab('students')} className={`ui-btn ${tab === 'students' ? 'active-gold' : ''}`}><Users className="w-3 h-3" />STUDENT DASHBOARD</button>
              </div>
              <button onClick={exportAssignment} className="ui-btn"><Download className="w-3 h-3" />EXPORT .JSON</button>
            </div>

            <div className="flex flex-col gap-2 overflow-y-auto flex-1 pr-1 font-mono-num text-[10px]">
              {tab === 'quiz' && (
                <>
                  <div className="rounded-xl border px-3 py-2 flex items-center justify-between" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)' }}>
                    <span><strong>{assignment.title}</strong> · by {assignment.coachName}</span>
                    <span style={{ color: 'var(--diff-best)' }} className="font-bold">
                      {solvedCount} / {assignment.checkpoints.length} SOLVED
                    </span>
                  </div>
                  {assignment.checkpoints.map((cp) => {
                    const solved = Boolean(solvedIds[cp.id]);
                    const wrong = Boolean(wrongIds[cp.id]);
                    return (
                      <div
                        key={cp.id}
                        className="rounded-xl border p-3 flex flex-col gap-2"
                        style={{
                          borderColor: solved ? 'var(--diff-best)' : wrong ? 'var(--diff-yours)' : 'var(--panel-border)',
                          background: solved ? 'var(--diff-best-soft)' : 'var(--btn-bg)'
                        }}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 font-bold text-[11px]">
                            {solved && <CheckCircle2 className="w-3.5 h-3.5" style={{ color: 'var(--diff-best)' }} />}
                            {cp.title}
                            {cp.blindfold && <span className="rounded border px-1.5 py-0.5 text-[7.5px]" style={{ borderColor: 'var(--compare-b)', color: 'var(--compare-b)' }}>BLINDFOLD</span>}
                          </span>
                          <button onClick={() => { p.onLoadFen(cp.fen, cp.title); p.onClose(); }} className="ui-btn px-2 py-0.5 text-[8.5px]">LOAD BOARD</button>
                        </div>
                        <div className="text-[9.5px] opacity-75">Hint: {cp.hint}</div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <input
                            value={guessById[cp.id] ?? ''}
                            onChange={(e) => setGuessById((prev) => ({ ...prev, [cp.id]: e.target.value }))}
                            onKeyDown={(e) => { if (e.key === 'Enter') checkGuess(cp); }}
                            placeholder="Type SAN move (e.g. Qb8+)"
                            className="flex-1 rounded border bg-transparent px-2.5 py-1 outline-none"
                            style={{ borderColor: 'var(--panel-border)' }}
                          />
                          <button onClick={() => checkGuess(cp)} className="ui-btn active-green">CHECK</button>
                        </div>
                        {solved && <div className="text-[9.5px] font-semibold" style={{ color: 'var(--diff-best)' }}>✓ {cp.note}</div>}
                      </div>
                    );
                  })}
                </>
              )}

              {tab === 'builder' && (
                <div className="rounded-xl border p-3 flex flex-col gap-2" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)' }}>
                  <div className="font-bold uppercase text-[9px] opacity-75">ADD CHECKPOINT FROM LIVE STUDIO BOARD</div>
                  <div className="text-[9px] opacity-60 truncate">FEN: {p.currentFen}</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    <input value={cpTitle} onChange={(e) => setCpTitle(e.target.value)} placeholder="Checkpoint title" className="rounded border bg-transparent px-2 py-1.5 outline-none" style={{ borderColor: 'var(--panel-border)' }} />
                    <input value={cpExpected} onChange={(e) => setCpExpected(e.target.value)} placeholder="Expected SAN (e.g. Nxd5)" className="rounded border bg-transparent px-2 py-1.5 outline-none" style={{ borderColor: 'var(--panel-border)' }} />
                  </div>
                  <input value={cpHint} onChange={(e) => setCpHint(e.target.value)} placeholder="Hint shown to student…" className="rounded border bg-transparent px-2 py-1.5 outline-none" style={{ borderColor: 'var(--panel-border)' }} />
                  <div className="flex items-center justify-between pt-1">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input type="checkbox" checked={cpBlindfold} onChange={(e) => setCpBlindfold(e.target.checked)} />
                      <span>Require Blindfold Gate</span>
                    </label>
                    <button onClick={addCheckpoint} className="ui-btn active-blue"><Plus className="w-3 h-3" />ADD CHECKPOINT</button>
                  </div>
                </div>
              )}

              {tab === 'students' && (
                <div className="overflow-x-auto rounded-xl border" style={{ borderColor: 'var(--panel-border)' }}>
                  <table className="w-full min-w-[540px] text-left text-[10px]">
                    <thead>
                      <tr className="border-b opacity-65" style={{ borderColor: 'var(--panel-border)' }}>
                        <th className="px-3 py-2">Student</th>
                        <th className="px-3 py-2">Rating</th>
                        <th className="px-3 py-2">Quiz Done</th>
                        <th className="px-3 py-2">Avg ACPL</th>
                        <th className="px-3 py-2">FSRS Due</th>
                        <th className="px-3 py-2">Top Leak</th>
                        <th className="px-3 py-2">Active</th>
                      </tr>
                    </thead>
                    <tbody>
                      {SAMPLE_ACADEMY_STUDENTS.map((s) => (
                        <tr key={s.id} className="border-b last:border-b-0" style={{ borderColor: 'var(--panel-border)' }}>
                          <td className="px-3 py-2 font-bold">{s.name}</td>
                          <td className="px-3 py-2">{s.rating}</td>
                          <td className="px-3 py-2" style={{ color: s.completed === s.totalCheckpoints ? 'var(--diff-best)' : 'var(--accent)' }}>
                            {s.completed}/{s.totalCheckpoints}
                          </td>
                          <td className="px-3 py-2 font-bold">{s.avgAcpl}</td>
                          <td className="px-3 py-2" style={{ color: s.fsrsDueCount >= 8 ? 'var(--diff-yours)' : undefined }}>{s.fsrsDueCount}</td>
                          <td className="px-3 py-2">{s.weakMotif}</td>
                          <td className="px-3 py-2 opacity-65">{s.lastActive}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
