import { applyMove, formatMoveNotation, generateLegalMoves, parseFEN } from '@/engine/chessEngine';
import type { ChessState, PieceType, StockfishEvalSnapshot, StockfishPvLine, StockfishStatus } from '@/types/chess';

// Pure DOM-free UCI parser + optional Stockfish WASM worker bridge.
// If /stockfish/stockfish.js is absent, cleanly reports status 'unavailable'
// so the studio stays 100% offline-functional on the built-in alpha-beta engine.

const FILES = 'abcdefgh';

export function uciMoveToSan(state: ChessState, uci: string, useGerman = false): { san: string; nextState: ChessState | null } {
  const clean = uci.trim().toLowerCase();
  if (clean.length < 4) return { san: uci, nextState: null };
  const fromC = FILES.indexOf(clean[0]);
  const fromR = 8 - Number(clean[1]);
  const toC = FILES.indexOf(clean[2]);
  const toR = 8 - Number(clean[3]);
  const promoChar = clean[4] as PieceType | undefined;

  const legal = generateLegalMoves(state);
  const match = legal.find(
    (m) =>
      m.fromR === fromR &&
      m.fromC === fromC &&
      m.toR === toR &&
      m.toC === toC &&
      (!promoChar || m.promo === promoChar)
  );
  if (!match) return { san: uci, nextState: null };
  const nextState = applyMove(state, match);
  return {
    san: formatMoveNotation(state, match, nextState, useGerman),
    nextState
  };
}

export function pvUciToSan(fen: string, pvUci: string[], maxPlies = 8, useGerman = false): string[] {
  let st = parseFEN(fen);
  const out: string[] = [];
  for (let i = 0; i < Math.min(pvUci.length, maxPlies); i++) {
    const res = uciMoveToSan(st, pvUci[i], useGerman);
    if (!res.nextState) break;
    out.push(res.san);
    st = res.nextState;
  }
  return out;
}

export function parseUciInfoLine(line: string, fen: string): StockfishPvLine | null {
  if (!line.startsWith('info ') || !line.includes(' pv ')) return null;
  const tokens = line.trim().split(/\s+/);
  let multipv = 1;
  let depth = 0;
  let scoreCp: number | null = null;
  let scoreMate: number | null = null;
  let nps = 0;
  let nodes = 0;
  let pvStart = -1;

  for (let i = 1; i < tokens.length; i++) {
    const tk = tokens[i];
    if (tk === 'multipv' && tokens[i + 1]) multipv = Number(tokens[++i]) || 1;
    else if (tk === 'depth' && tokens[i + 1]) depth = Number(tokens[++i]) || 0;
    else if (tk === 'nps' && tokens[i + 1]) nps = Number(tokens[++i]) || 0;
    else if (tk === 'nodes' && tokens[i + 1]) nodes = Number(tokens[++i]) || 0;
    else if (tk === 'score' && tokens[i + 1] && tokens[i + 2]) {
      const kind = tokens[++i];
      const val = Number(tokens[++i]);
      if (kind === 'cp' && Number.isFinite(val)) {
        scoreCp = val;
        scoreMate = null;
      } else if (kind === 'mate' && Number.isFinite(val)) {
        scoreMate = val;
        scoreCp = null;
      }
    } else if (tk === 'pv') {
      pvStart = i + 1;
      break;
    }
  }

  if (pvStart < 0 || depth <= 0) return null;
  const pvUci = tokens.slice(pvStart);
  if (!pvUci.length) return null;

  return {
    multipv,
    depth,
    scoreCp,
    scoreMate,
    pvUci,
    pvSan: pvUciToSan(fen, pvUci, 8),
    nps,
    nodes
  };
}

export function createIdleStockfishSnapshot(fen = ''): StockfishEvalSnapshot {
  return {
    fen,
    status: 'idle',
    depth: 0,
    lines: [],
    bestMoveUci: null,
    sourceLabel: 'Built-in Alpha-Beta',
    error: null
  };
}

export class StockfishSession {
  private worker: Worker | null = null;
  private status: StockfishStatus = 'idle';
  private activeFen = '';
  private linesByPv = new Map<number, StockfishPvLine>();
  private bestMoveUci: string | null = null;
  private maxDepth = 0;
  private error: string | null = null;
  private workerUrl: string;
  private onUpdate: (snap: StockfishEvalSnapshot) => void;

  constructor(onUpdate: (snap: StockfishEvalSnapshot) => void, workerUrl = '/stockfish/stockfish.js') {
    this.onUpdate = onUpdate;
    this.workerUrl = workerUrl;
  }

  private emit() {
    const lines = Array.from(this.linesByPv.values()).sort((a, b) => a.multipv - b.multipv);
    this.onUpdate({
      fen: this.activeFen,
      status: this.status,
      depth: this.maxDepth,
      lines,
      bestMoveUci: this.bestMoveUci,
      sourceLabel: this.status === 'unavailable' ? 'Built-in Alpha-Beta' : 'Stockfish WASM (Local)',
      error: this.error
    });
  }

  init(): void {
    if (this.worker || this.status === 'loading' || this.status === 'ready') return;
    if (typeof Worker === 'undefined') {
      this.status = 'unavailable';
      this.error = 'Web Workers unavailable in this environment.';
      this.emit();
      return;
    }

    this.status = 'loading';
    this.error = null;
    this.emit();

    try {
      const w = new Worker(this.workerUrl);
      this.worker = w;
      w.onmessage = (ev: MessageEvent<string>) => this.handleMessage(String(ev.data ?? ''));
      w.onerror = () => {
        this.status = 'unavailable';
        this.error = `Optional Stockfish worker not found at ${this.workerUrl} — using built-in engine.`;
        w.terminate();
        this.worker = null;
        this.emit();
      };
      w.postMessage('uci');
      w.postMessage('setoption name MultiPV value 3');
      w.postMessage('isready');
    } catch {
      this.status = 'unavailable';
      this.error = 'Unable to start Stockfish worker — using built-in engine.';
      this.worker = null;
      this.emit();
    }
  }

  private handleMessage(raw: string): void {
    const line = raw.trim();
    if (!line) return;

    if (line === 'readyok') {
      this.status = 'ready';
      this.error = null;
      this.emit();
      if (this.activeFen) this.analyze(this.activeFen);
      return;
    }

    if (line.startsWith('info ')) {
      const parsed = parseUciInfoLine(line, this.activeFen);
      if (parsed) {
        this.linesByPv.set(parsed.multipv, parsed);
        if (parsed.depth > this.maxDepth) this.maxDepth = parsed.depth;
        this.status = 'analyzing';
        this.emit();
      }
      return;
    }

    if (line.startsWith('bestmove ')) {
      const parts = line.split(/\s+/);
      this.bestMoveUci = parts[1] && parts[1] !== '(none)' ? parts[1] : null;
      this.status = 'ready';
      this.emit();
    }
  }

  analyze(fen: string, depth = 16): void {
    this.activeFen = fen;
    this.linesByPv.clear();
    this.bestMoveUci = null;
    this.maxDepth = 0;

    if (!this.worker) {
      this.init();
      return;
    }

    this.status = 'analyzing';
    this.worker.postMessage('stop');
    this.worker.postMessage(`position fen ${fen}`);
    this.worker.postMessage(`go depth ${Math.max(8, Math.min(24, depth))}`);
    this.emit();
  }

  stop(): void {
    if (this.worker) {
      this.worker.postMessage('stop');
      if (this.status === 'analyzing') {
        this.status = 'ready';
        this.emit();
      }
    }
  }

  dispose(): void {
    if (this.worker) {
      try {
        this.worker.postMessage('quit');
        this.worker.terminate();
      } catch { /* ignore */ }
      this.worker = null;
    }
    this.status = 'idle';
  }
}
