'use client';

import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity, AlertTriangle, CloudDownload, Compass, Download, FolderKanban, ShieldCheck, Target, X
} from 'lucide-react';
import { fetchPublicGames } from '@/engine/gameFetcher';
import { buildOpponentDossier, buildOpponentDossierHtml } from '@/engine/opponentDossier';
import { evaluatePracticalMoves } from '@/engine/practicality';
import { auditRepertoires } from '@/engine/repertoireAudit';
import type {
  ChessState,
  GameFetchPlatform,
  OpponentDossier,
  Repertoire
} from '@/types/chess';

const SAMPLE_OPPONENT_PGN = `[Event "Club Match 1"]
[White "TargetPlayer"]
[Black "OpponentX"]
[ECO "C50"]
[Result "1-0"]

1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. O-O Nf6 5. d3 d6 6. c3 O-O 1-0

[Event "Club Match 2"]
[White "OpponentY"]
[Black "TargetPlayer"]
[ECO "B01"]
[Result "1-0"]

1. e4 d5 2. exd5 Qxd5 3. Nc3 Qa5 4. d4 Nf6 5. Nf3 c6 1-0

[Event "Club Match 3"]
[White "TargetPlayer"]
[Black "OpponentZ"]
[ECO "C50"]
[Result "1/2-1/2"]

1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 4. d3 Be7 5. O-O O-O 1/2-1/2`;

export function RepertoireAuditModal(p: {
  open: boolean;
  repertoires: Repertoire[];
  onLoadFen: (fen: string) => void;
  onClose: () => void;
}) {
  const report = useMemo(() => auditRepertoires(p.repertoires), [p.repertoires]);
  const scoreColor =
    report.healthScore >= 80
      ? 'var(--diff-best)'
      : report.healthScore >= 55
        ? 'var(--accent)'
        : 'var(--diff-yours)';

  return (
    <AnimatePresence>
      {p.open && (
        <motion.div role="dialog" aria-modal="true" aria-label="Repertoire Safety Audit" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm" onClick={p.onClose}>
          <motion.div initial={{ scale: 0.96, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.97, opacity: 0 }} className="surface-card flex max-h-[86vh] w-full max-w-3xl flex-col gap-3 overflow-hidden rounded-2xl p-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b pb-2.5" style={{ borderColor: 'var(--panel-border)' }}>
              <div>
                <div className="font-mono-num text-[8.5px] font-bold uppercase tracking-[0.2em]" style={{ color: 'var(--accent)' }}>
                  CROSS-FILE CONTRADICTIONS · MOVE-ORDER SAFETY · DRILL COVERAGE
                </div>
                <h2 className="font-editorial italic text-[22px] leading-tight">Repertoire Safety Audit</h2>
              </div>
              <button onClick={p.onClose} className="ui-btn p-1.5" aria-label="Close"><X className="w-4 h-4" /></button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono-num text-[10px]">
              <div className="rounded-xl border p-2.5" style={{ borderColor: scoreColor, background: 'var(--btn-bg)' }}>
                <div className="text-[8px] opacity-60">HEALTH SCORE</div>
                <div className="text-[20px] font-bold" style={{ color: scoreColor }}>{report.healthScore}/100</div>
              </div>
              <div className="rounded-xl border p-2.5" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)' }}>
                <div className="text-[8px] opacity-60">CONTRADICTIONS</div>
                <div className="text-[20px] font-bold" style={{ color: report.conflicts.length ? 'var(--diff-yours)' : 'var(--diff-best)' }}>{report.conflicts.length}</div>
              </div>
              <div className="rounded-xl border p-2.5" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)' }}>
                <div className="text-[8px] opacity-60">SAFE SHARED ⇄</div>
                <div className="text-[20px] font-bold" style={{ color: 'var(--compare-b)' }}>{report.safeSharedCount}</div>
              </div>
              <div className="rounded-xl border p-2.5" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)' }}>
                <div className="text-[8px] opacity-60">UNREHEARSED</div>
                <div className="text-[20px] font-bold">{report.unrehearsed.length}</div>
              </div>
            </div>

            <div className="flex flex-col gap-2 overflow-y-auto flex-1 pr-1 font-mono-num text-[10px]">
              {report.totalCards === 0 ? (
                <div className="py-10 text-center opacity-65">
                  No repertoire cards saved yet. Build a repertoire or export mistakes from Batch Autopsy first.
                </div>
              ) : (
                <>
                  {report.conflicts.length > 0 ? (
                    <div className="flex flex-col gap-1.5">
                      <div className="inline-flex items-center gap-1.5 text-[9px] font-bold uppercase" style={{ color: 'var(--diff-yours)' }}>
                        <AlertTriangle className="w-3.5 h-3.5" /> CONTRADICTING MOVES FOR SAME FEN
                      </div>
                      {report.conflicts.map((c) => (
                        <div key={c.transpKey} className="rounded-xl border p-2.5 flex flex-col gap-1.5" style={{ borderColor: 'var(--diff-yours)', background: 'var(--diff-yours-soft)' }}>
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold">Conflict: {c.distinctMoves.join(' vs ')}</span>
                            <button onClick={() => { p.onLoadFen(c.fen); p.onClose(); }} className="ui-btn active-blue px-2 py-0.5 text-[8.5px]">INSPECT</button>
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {c.entries.map((e) => (
                              <span key={e.cardId} className="rounded border px-1.5 py-0.5 text-[8.5px]" style={{ borderColor: 'var(--panel-border)', background: 'var(--panel-bg)' }}>
                                {e.repertoireName}: <strong>{e.expectedSan}</strong> ({e.reps} reps)
                              </span>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-xl border p-2.5 inline-flex items-center gap-2" style={{ borderColor: 'var(--diff-best)', background: 'var(--diff-best-soft)', color: 'var(--diff-best)' }}>
                      <ShieldCheck className="w-4 h-4" /> Zero contradicting moves detected across {report.totalRepertoires} repertoire(s).
                    </div>
                  )}

                  {report.unrehearsed.length > 0 && (
                    <div className="flex flex-col gap-1 mt-1">
                      <div className="text-[9px] font-bold uppercase opacity-65">UNREHEARSED / HIGH-LAPSE ISLANDS</div>
                      {report.unrehearsed.map((u) => (
                        <div key={u.cardId} className="flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)' }}>
                          <span className="truncate">
                            <strong>{u.expectedSan}</strong> · {u.repertoireName} ·{' '}
                            <span style={{ color: u.reason === 'high_lapses' ? 'var(--diff-yours)' : 'var(--accent)' }}>
                              {u.reason === 'high_lapses' ? `${u.lapses} lapses` : '0 reps'}
                            </span>
                          </span>
                          <button onClick={() => { p.onLoadFen(u.fen); p.onClose(); }} className="ui-btn px-2 py-0.5 text-[8.5px]">LOAD</button>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function PracticalityModal(p: {
  open: boolean;
  gameState: ChessState;
  useGerman: boolean;
  onPlayUciMove: (uci: string) => void;
  onClose: () => void;
}) {
  const rows = useMemo(() => (p.open ? evaluatePracticalMoves(p.gameState, 7) : []), [p.open, p.gameState]);

  const badgeStyle = (tag: string): React.CSSProperties => {
    if (tag === 'PRACTICAL #1') return { borderColor: 'var(--diff-best)', background: 'var(--diff-best-soft)', color: 'var(--diff-best)' };
    if (tag === 'TRAPPY') return { borderColor: 'var(--gm-gold)', background: 'var(--gm-gold-soft)', color: 'var(--gm-gold)' };
    if (tag === 'SHARP') return { borderColor: 'var(--compare-b)', background: 'var(--compare-b-soft)', color: 'var(--compare-b)' };
    if (tag === 'RISK') return { borderColor: 'var(--diff-yours)', background: 'var(--diff-yours-soft)', color: 'var(--diff-yours)' };
    return { borderColor: 'var(--panel-border)', background: 'var(--btn-bg)', color: 'var(--ink-soft)' };
  };

  return (
    <AnimatePresence>
      {p.open && (
        <motion.div role="dialog" aria-modal="true" aria-label="Human Practicality Score" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm" onClick={p.onClose}>
          <motion.div initial={{ scale: 0.96, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.97, opacity: 0 }} className="surface-card flex max-h-[84vh] w-full max-w-3xl flex-col gap-3 overflow-hidden rounded-2xl p-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b pb-2.5" style={{ borderColor: 'var(--panel-border)' }}>
              <div>
                <div className="font-mono-num text-[8.5px] font-bold uppercase tracking-[0.2em]" style={{ color: 'var(--diff-best)' }}>
                  ANTI-ENGINE · SAFETY × COMPLEXITY × THEORY BURDEN
                </div>
                <h2 className="font-editorial italic text-[22px] leading-tight">Practicality Scoreboard</h2>
              </div>
              <button onClick={p.onClose} className="ui-btn p-1.5" aria-label="Close"><X className="w-4 h-4" /></button>
            </div>

            <div className="flex flex-col gap-1.5 overflow-y-auto flex-1 pr-1 font-mono-num text-[10px]">
              {rows.length === 0 ? (
                <div className="py-8 text-center opacity-65">No legal moves available in this position.</div>
              ) : (
                rows.map((mv) => (
                  <div key={mv.uci} className="grid grid-cols-[72px_96px_1fr_54px_auto] items-center gap-2 rounded-xl border px-3 py-2" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)' }}>
                    <span className="font-bold text-[12px]" style={{ color: 'var(--accent)' }}>{p.useGerman ? mv.sanDE : mv.sanEN}</span>
                    <span className="rounded-full border px-1.5 py-0.5 text-center text-[7.5px] font-bold" style={badgeStyle(mv.tag)}>{mv.tag}</span>
                    <div className="flex flex-col gap-0.5 text-[8.5px]">
                      <div className="flex justify-between opacity-75">
                        <span>Safe {mv.safetyScore}</span>
                        <span>Cmplx {mv.complexityScore}</span>
                        <span>LowBurden {mv.burdenScore}</span>
                        <span>−{mv.cpLoss}cp</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full overflow-hidden" style={{ background: 'var(--panel-border)' }}>
                        <div className="h-full rounded-full" style={{ width: `${mv.practicalScore}%`, background: mv.tag === 'RISK' ? 'var(--diff-yours)' : mv.tag === 'PRACTICAL #1' ? 'var(--diff-best)' : 'var(--accent)' }} />
                      </div>
                    </div>
                    <span className="text-right font-bold text-[12px]">{mv.practicalScore}</span>
                    <button onClick={() => { p.onPlayUciMove(mv.uci); p.onClose(); }} className="ui-btn active-blue px-2 py-0.5 text-[8.5px]">PLAY</button>
                  </div>
                ))
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function OpponentDossierModal(p: {
  open: boolean;
  initialPgn?: string;
  initialPlayer?: string;
  onNotify: (msg: string) => void;
  onClose: () => void;
}) {
  const [player, setPlayer] = useState(p.initialPlayer || 'TargetPlayer');
  const [draft, setDraft] = useState(p.initialPgn || '');
  const [dossier, setDossier] = useState<OpponentDossier | null>(null);
  const [platform, setPlatform] = useState<GameFetchPlatform>('lichess');
  const [fetching, setFetching] = useState(false);

  const runDossier = (name: string, pgn: string) => {
    if (!pgn.trim()) { p.onNotify('PASTE OR FETCH OPPONENT PGN FIRST'); return; }
    setDossier(buildOpponentDossier(name, pgn));
  };

  const fetchAndBuild = async () => {
    if (!player.trim()) { p.onNotify('ENTER OPPONENT USERNAME'); return; }
    setFetching(true);
    try {
      const res = await fetchPublicGames(platform, player, 20);
      setDraft(res.pgn);
      setDossier(buildOpponentDossier(res.username, res.pgn));
      p.onNotify(`BUILT DOSSIER FROM ${res.gameCount} ${platform.toUpperCase()} GAMES`);
    } catch (err) {
      p.onNotify(err instanceof Error ? err.message : 'FETCH FAILED');
    } finally {
      setFetching(false);
    }
  };

  const downloadHtml = () => {
    if (!dossier) return;
    const html = buildOpponentDossierHtml(dossier);
    const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `prep-dossier-${dossier.player.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.html`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    p.onNotify('EXPORTED A4 PREP DOSSIER (.HTML)');
  };

  return (
    <AnimatePresence>
      {p.open && (
        <motion.div role="dialog" aria-modal="true" aria-label="Opponent Prep Dossier" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm" onClick={p.onClose}>
          <motion.div initial={{ scale: 0.96, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.97, opacity: 0 }} className="surface-card flex max-h-[88vh] w-full max-w-4xl flex-col gap-3 overflow-hidden rounded-2xl p-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b pb-2.5" style={{ borderColor: 'var(--panel-border)' }}>
              <div>
                <div className="font-mono-num text-[8.5px] font-bold uppercase tracking-[0.2em]" style={{ color: 'var(--gm-gold)' }}>
                  MATCH PREP · OPENING TENDENCIES · 1-PAGE A4 EXPORT
                </div>
                <h2 className="font-editorial italic text-[22px] leading-tight">Opponent Prep Dossier</h2>
              </div>
              <button onClick={p.onClose} className="ui-btn p-1.5" aria-label="Close"><X className="w-4 h-4" /></button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 font-mono-num text-[9.5px]">
              <input value={player} onChange={(e) => setPlayer(e.target.value)} placeholder="Opponent username or name…" className="rounded border bg-transparent px-2.5 py-1.5 outline-none" style={{ borderColor: 'var(--panel-border)' }} />
              <select value={platform} onChange={(e) => setPlatform(e.target.value as GameFetchPlatform)} className="ui-select">
                <option value="lichess">Lichess</option>
                <option value="chesscom">Chess.com</option>
              </select>
              <button onClick={fetchAndBuild} disabled={fetching} className="ui-btn active-blue"><CloudDownload className="w-3 h-3" />{fetching ? 'FETCHING…' : 'FETCH + BUILD'}</button>
              <button onClick={() => { setPlayer('TargetPlayer'); setDraft(SAMPLE_OPPONENT_PGN); runDossier('TargetPlayer', SAMPLE_OPPONENT_PGN); }} className="ui-btn active-gold"><Target className="w-3 h-3" />SAMPLE</button>
              <button onClick={() => runDossier(player, draft)} disabled={!draft.trim()} className="ui-btn active-green">BUILD FROM PGN</button>
              {dossier && <button onClick={downloadHtml} className="ui-btn"><Download className="w-3 h-3" />A4 .HTML</button>}
            </div>

            <textarea rows={2} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Paste opponent multi-game PGN or click FETCH + BUILD above…" className="w-full rounded-xl border bg-transparent p-2 font-mono-num text-[9.5px] outline-none" style={{ borderColor: 'var(--panel-border)' }} />

            {dossier && (
              <div className="flex flex-col gap-2.5 overflow-y-auto flex-1 pr-1 font-mono-num text-[9.5px]">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div className="rounded-xl border p-2.5" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)' }}><div className="text-[8px] opacity-60">GAMES</div><div className="text-[16px] font-bold">{dossier.totalGames} ({dossier.whiteGames}W/{dossier.blackGames}B)</div></div>
                  <div className="rounded-xl border p-2.5" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)' }}><div className="text-[8px] opacity-60">W / D / L</div><div className="text-[14px] font-bold">{dossier.winPct}% / {dossier.drawPct}% / {dossier.lossPct}%</div></div>
                  <div className="rounded-xl border p-2.5" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)' }}><div className="text-[8px] opacity-60">TIME TROUBLE</div><div className="text-[16px] font-bold" style={{ color: dossier.timeTroubleRate >= 40 ? 'var(--diff-yours)' : 'var(--ink)' }}>{dossier.timeTroubleRate}%</div></div>
                  <div className="rounded-xl border p-2.5" style={{ borderColor: 'var(--diff-best)', background: 'var(--diff-best-soft)' }}><div className="text-[8px] opacity-75">TARGET</div><div className="text-[11px] font-bold truncate" style={{ color: 'var(--diff-best)' }}>{dossier.weakestLine ? `${dossier.weakestLine.side}: ${dossier.weakestLine.scorePct}%` : '—'}</div></div>
                </div>
                {dossier.weakestLine && (
                  <div className="rounded-xl border px-3 py-2" style={{ borderColor: 'var(--diff-best)', background: 'var(--diff-best-soft)', color: 'var(--diff-best)' }}>
                    <strong>PRIMARY TARGET:</strong> As <strong>{dossier.weakestLine.side}</strong> vs <strong>{dossier.weakestLine.line}</strong> ({dossier.weakestLine.scorePct}% in {dossier.weakestLine.games} game(s)).
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {([['TOP AS WHITE', dossier.topAsWhite], ['TOP AS BLACK', dossier.topAsBlack]] as const).map(([label, list]) => (
                    <div key={label} className="rounded-xl border p-2.5" style={{ borderColor: 'var(--panel-border)', background: 'var(--btn-bg)' }}>
                      <div className="text-[8.5px] font-bold opacity-65 mb-1.5">{label}</div>
                      {list.length === 0 ? <div className="opacity-55">No games</div> : list.map((r) => (
                        <div key={r.line} className="flex items-center justify-between gap-2 py-1 border-b last:border-b-0" style={{ borderColor: 'var(--panel-border)' }}>
                          <span className="truncate"><strong>{r.eco}</strong> {r.line}</span>
                          <span className="shrink-0 font-bold">{r.games}× · {r.scorePct}%</span>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function GameFetcherModal(p: {
  open: boolean;
  onSendToBatch: (label: string, pgn: string) => void;
  onSaveToLibrary: (username: string, pgn: string) => void;
  onSendToDossier: (username: string, pgn: string) => void;
  onNotify: (msg: string) => void;
  onClose: () => void;
}) {
  const [platform, setPlatform] = useState<GameFetchPlatform>('lichess');
  const [username, setUsername] = useState('');
  const [maxGames, setMaxGames] = useState(15);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [fetched, setFetched] = useState<{ username: string; gameCount: number; pgn: string } | null>(null);

  const runFetch = async () => {
    setError('');
    setLoading(true);
    try {
      const res = await fetchPublicGames(platform, username, maxGames);
      setFetched({ username: res.username, gameCount: res.gameCount, pgn: res.pgn });
      p.onNotify(`FETCHED ${res.gameCount} GAMES FROM ${platform.toUpperCase()}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch games.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {p.open && (
        <motion.div role="dialog" aria-modal="true" aria-label="Import Chess.com and Lichess Games" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm" onClick={p.onClose}>
          <motion.div initial={{ scale: 0.96, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.97, opacity: 0 }} className="surface-card flex max-h-[82vh] w-full max-w-2xl flex-col gap-3 rounded-2xl p-4 shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b pb-2.5" style={{ borderColor: 'var(--panel-border)' }}>
              <div>
                <div className="font-mono-num text-[8.5px] font-bold uppercase tracking-[0.2em]" style={{ color: 'var(--compare-b)' }}>
                  $0 PUBLIC READ-ONLY API · ZERO KEYS · ZERO BACKEND
                </div>
                <h2 className="font-editorial italic text-[22px] leading-tight">Import Chess.com / Lichess</h2>
              </div>
              <button onClick={p.onClose} className="ui-btn p-1.5" aria-label="Close"><X className="w-4 h-4" /></button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 font-mono-num text-[9.5px]">
              <select value={platform} onChange={(e) => setPlatform(e.target.value as GameFetchPlatform)} className="ui-select">
                <option value="lichess">Lichess</option>
                <option value="chesscom">Chess.com</option>
              </select>
              <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Public username (e.g. DrNykterstein)" className="flex-1 rounded border bg-transparent px-2.5 py-1.5 outline-none" style={{ borderColor: 'var(--panel-border)' }} />
              <select value={maxGames} onChange={(e) => setMaxGames(Number(e.target.value))} className="ui-select">
                {[5, 10, 15, 25, 40].map((n) => <option key={n} value={n}>{n} games</option>)}
              </select>
              <button onClick={runFetch} disabled={loading || !username.trim()} className="ui-btn active-blue"><CloudDownload className="w-3 h-3" />{loading ? 'FETCHING…' : 'FETCH'}</button>
            </div>

            {error && (
              <div className="rounded-xl border p-2.5 font-mono-num text-[9.5px]" style={{ borderColor: 'var(--diff-yours)', background: 'var(--diff-yours-soft)', color: 'var(--diff-yours)' }}>
                {error}
              </div>
            )}

            {fetched && (
              <div className="flex flex-col gap-2.5 font-mono-num text-[10px]">
                <div className="rounded-xl border p-2.5 flex items-center justify-between" style={{ borderColor: 'var(--diff-best)', background: 'var(--diff-best-soft)', color: 'var(--diff-best)' }}>
                  <span><strong>{fetched.gameCount}</strong> recent games ready for <strong>{fetched.username}</strong></span>
                  <span className="text-[8.5px] opacity-80">{Math.round(fetched.pgn.length / 1024)} KB PGN</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <button onClick={() => { p.onSendToBatch(`${fetched.username} (${platform})`, fetched.pgn); p.onClose(); }} className="ui-btn active-red py-2"><Activity className="w-3.5 h-3.5" />BATCH AUTOPSY</button>
                  <button onClick={() => { p.onSaveToLibrary(fetched.username, fetched.pgn); p.onClose(); }} className="ui-btn active-green py-2"><FolderKanban className="w-3.5 h-3.5" />SAVE TO EXPLORER</button>
                  <button onClick={() => { p.onSendToDossier(fetched.username, fetched.pgn); p.onClose(); }} className="ui-btn active-gold py-2"><Compass className="w-3.5 h-3.5" />OPPONENT DOSSIER</button>
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
