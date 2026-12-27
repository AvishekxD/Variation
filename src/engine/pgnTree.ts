import { STANDARD_FEN } from '@/config/constants';
import {
  algToRC,
  applyMove,
  cloneState,
  formatMoveNotation,
  parseFEN,
  parseSANMove,
  stateToFEN
} from '@/engine/chessEngine';
import { transpositionKey } from '@/engine/treeBuilder';
import { createInitialFsrsState } from '@/engine/fsrs';
import type {
  BoardMark,
  ChessState,
  Color,
  HistoryItem,
  PgnGame,
  PgnNode,
  RepertoireCard
} from '@/types/chess';

let pgnSeq = 1;
const nextPgnId = (prefix: string) => `${prefix}_${pgnSeq++}`;

const PGN_COLOR_MAP: Record<string, string> = {
  G: '#10B981',
  R: '#EF4444',
  Y: '#EAB308',
  B: '#38BDF8',
  O: '#F97316'
};

const HEX_TO_PGN_COLOR: Record<string, string> = {
  '#10B981': 'G',
  '#059669': 'G',
  '#EF4444': 'R',
  '#DC2626': 'R',
  '#EAB308': 'Y',
  '#F5A623': 'Y',
  '#B4781E': 'Y',
  '#38BDF8': 'B',
  '#0284C7': 'B',
  '#F97316': 'O',
  '#EA580C': 'O'
};

const SUFFIX_TO_NAG: Record<string, string> = {
  '!': '$1',
  '?': '$2',
  '!!': '$3',
  '??': '$4',
  '!?': '$5',
  '?!': '$6'
};

export const NAG_LABELS: Record<string, string> = {
  '$1': '!',
  '$2': '?',
  '$3': '!!',
  '$4': '??',
  '$5': '!?',
  '$6': '?!',
  '$7': '□',
  '$10': '=',
  '$13': '∞',
  '$14': '⩲',
  '$15': '⩱',
  '$16': '±',
  '$17': '∓',
  '$18': '+-',
  '$19': '-+'
};

const RESULTS = new Set(['1-0', '0-1', '1/2-1/2', '*']);

export function formatNag(nag: string): string {
  return NAG_LABELS[nag] ?? nag;
}

export function formatClock(clkSec: number | null): string {
  if (clkSec === null || !Number.isFinite(clkSec) || clkSec < 0) return '';
  const total = Math.floor(clkSec);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function parseClockToken(raw: string): number | null {
  const parts = raw.trim().split(':').map((p) => Number(p));
  if (parts.some((n) => !Number.isFinite(n) || n < 0)) return null;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 1) return parts[0];
  return null;
}

function parseCommentBlock(raw: string, ply: number): {
  comment: string;
  clkSec: number | null;
  evalCp: number | null;
  evalMate: number | null;
  marks: BoardMark[];
} {
  let clkSec: number | null = null;
  let evalCp: number | null = null;
  let evalMate: number | null = null;
  const marks: BoardMark[] = [];

  const cleaned = raw.replace(/\[%([a-zA-Z]+)\s+([^\]]+)\]/g, (_full, tagRaw: string, valRaw: string) => {
    const tag = tagRaw.toLowerCase();
    const val = valRaw.trim();
    if (tag === 'clk') {
      clkSec = parseClockToken(val);
    } else if (tag === 'eval') {
      const mateMatch = val.match(/^([+-])?#([+-])?(\d+)$/);
      if (mateMatch) {
        const m = Number(mateMatch[3]);
        const isNeg = mateMatch[1] === '-' || mateMatch[2] === '-';
        if (Number.isFinite(m) && m > 0) {
          evalMate = m;
          evalCp = isNeg ? -19900 : 19900;
        }
      } else {
        const num = Number(val);
        if (Number.isFinite(num)) evalCp = Math.round(num * 100);
      }
    } else if (tag === 'cal') {
      val.split(',').forEach((entry) => {
        const tok = entry.trim();
        if (tok.length >= 5) {
          const col = PGN_COLOR_MAP[tok[0].toUpperCase()] ?? '#EAB308';
          const from = algToRC(tok.slice(1, 3));
          const to = algToRC(tok.slice(3, 5));
          if (from && to) {
            marks.push({
              id: nextPgnId('cal'),
              kind: 'connector',
              color: col,
              size: 4.5,
              ply,
              fromR: from.r,
              fromC: from.c,
              toR: to.r,
              toC: to.c
            });
          }
        }
      });
    } else if (tag === 'csl') {
      val.split(',').forEach((entry) => {
        const tok = entry.trim();
        if (tok.length >= 3) {
          const col = PGN_COLOR_MAP[tok[0].toUpperCase()] ?? '#10B981';
          const sq = algToRC(tok.slice(1, 3));
          if (sq) {
            marks.push({
              id: nextPgnId('csl'),
              kind: 'ring',
              color: col,
              size: 4.5,
              ply,
              r: sq.r,
              c: sq.c
            });
          }
        }
      });
    }
    return '';
  });

  return {
    comment: cleaned.replace(/\s+/g, ' ').trim(),
    clkSec,
    evalCp,
    evalMate,
    marks
  };
}

interface Token {
  kind: 'lparen' | 'rparen' | 'comment' | 'nag' | 'word';
  value: string;
}

function tokenizeMovetext(movetext: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const n = movetext.length;
  while (i < n) {
    const ch = movetext[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === ';') {
      while (i < n && movetext[i] !== '\n') i++;
      continue;
    }
    if (ch === '{') {
      const start = i + 1;
      let end = movetext.indexOf('}', start);
      if (end === -1) end = n;
      tokens.push({ kind: 'comment', value: movetext.slice(start, end) });
      i = end + 1;
      continue;
    }
    if (ch === '(') {
      tokens.push({ kind: 'lparen', value: '(' });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ kind: 'rparen', value: ')' });
      i++;
      continue;
    }
    if (ch === '$') {
      let j = i + 1;
      while (j < n && /\d/.test(movetext[j])) j++;
      if (j > i + 1) {
        tokens.push({ kind: 'nag', value: movetext.slice(i, j) });
        i = j;
        continue;
      }
    }
    let j = i;
    while (j < n && !/[\s(){};]/.test(movetext[j])) j++;
    const word = movetext.slice(i, j);
    if (word) tokens.push({ kind: 'word', value: word });
    i = j;
  }
  return tokens;
}

export function splitMultiPgn(text: string): string[] {
  const normalized = text.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];
  const games: string[] = [];
  const lines = normalized.split('\n');
  let buffer: string[] = [];
  let seenMoves = false;
  let inComment = false;

  for (const line of lines) {
    const trimmed = line.trim();
    const isHeader = !inComment && /^\[[A-Za-z0-9_]+\s+"(?:\\.|[^"\\])*"\]$/.test(trimmed);
    if (isHeader && seenMoves && buffer.length > 0) {
      games.push(buffer.join('\n').trim());
      buffer = [];
      seenMoves = false;
    }
    if (trimmed && !isHeader) seenMoves = true;
    for (let i = 0; i < line.length; i++) {
      if (!inComment && line[i] === ';') break;
      if (line[i] === '{') inComment = true;
      else if (line[i] === '}') inComment = false;
    }
    buffer.push(line);
  }
  if (buffer.join('').trim()) games.push(buffer.join('\n').trim());
  return games.filter(Boolean);
}

function stripMoveNumberPrefix(word: string): string {
  return word.replace(/^\d+\.+/, '').trim();
}

function splitSanSuffix(san: string): { core: string; nag: string | null } {
  const m = san.match(/^(.*?)([!?]{1,2})$/);
  if (!m) return { core: san, nag: null };
  return { core: m[1], nag: SUFFIX_TO_NAG[m[2]] ?? null };
}

export function parsePgnGame(rawPgnInput: string, fallbackId?: string): PgnGame {
  const rawPgn = rawPgnInput.replace(/\r\n/g, '\n');
  const headers: Record<string, string> = {};
  const headerRe = /^\[([A-Za-z0-9_]+)\s+"((?:\\.|[^"\\])*)"\]\s*$/gm;
  let lastHeaderEnd = 0;
  let m: RegExpExecArray | null;
  while ((m = headerRe.exec(rawPgn)) !== null) {
    headers[m[1]] = m[2].replace(/\\"/g, '"').replace(/\\\\/g, '\\');
    lastHeaderEnd = headerRe.lastIndex;
  }

  const startFen = headers.FEN && headers.FEN.trim() ? headers.FEN.trim() : STANDARD_FEN;
  const startState = parseFEN(startFen);
  const movetext = rawPgn.slice(lastHeaderEnd);
  const tokens = tokenizeMovetext(movetext);

  const root: PgnNode = {
    id: nextPgnId('pgn'),
    parentId: null,
    children: [],
    sanEN: 'START',
    sanDE: 'START',
    move: null,
    state: cloneState(startState),
    prevState: null,
    ply: 0,
    nags: [],
    comment: '',
    clkSec: null,
    evalCp: null,
    evalMate: null,
    marks: []
  };

  let result = headers.Result && RESULTS.has(headers.Result) ? headers.Result : '*';
  let cursor = 0;

  const parseSequence = (parent: PgnNode): void => {
    let cur = parent;
    let lastAdded: PgnNode | null = null;
    let brokenBranch = false;
    while (cursor < tokens.length) {
      const tok = tokens[cursor];
      if (tok.kind === 'rparen') {
        cursor++;
        return;
      }
      if (tok.kind === 'lparen') {
        cursor++;
        const branchBase = !brokenBranch && lastAdded?.parentId ? findNodeById(root, lastAdded.parentId) ?? cur : cur;
        parseSequence(branchBase);
        continue;
      }
      if (brokenBranch) {
        cursor++;
        continue;
      }
      if (tok.kind === 'comment') {
        cursor++;
        const target = lastAdded ?? cur;
        const parsed = parseCommentBlock(tok.value, target.ply);
        if (parsed.comment) {
          target.comment = target.comment ? `${target.comment} ${parsed.comment}` : parsed.comment;
        }
        if (parsed.clkSec !== null) target.clkSec = parsed.clkSec;
        if (parsed.evalCp !== null) target.evalCp = parsed.evalCp;
        if (parsed.evalMate !== null) target.evalMate = parsed.evalMate;
        if (parsed.marks.length) target.marks.push(...parsed.marks);
        continue;
      }
      if (tok.kind === 'nag') {
        cursor++;
        const target = lastAdded ?? cur;
        if (!target.nags.includes(tok.value)) target.nags.push(tok.value);
        continue;
      }

      cursor++;
      if (RESULTS.has(tok.value)) {
        result = tok.value;
        continue;
      }
      if (/^\d+\.+$/.test(tok.value) || tok.value === '...') continue;
      const stripped = stripMoveNumberPrefix(tok.value);
      if (!stripped || RESULTS.has(stripped)) continue;
      const { core, nag } = splitSanSuffix(stripped);
      if (!core) continue;

      const mv = parseSANMove(cur.state, core);
      if (!mv) {
        brokenBranch = true;
        continue;
      }
      const nextSt = applyMove(cur.state, mv);
      const node: PgnNode = {
        id: nextPgnId('pgn'),
        parentId: cur.id,
        children: [],
        sanEN: formatMoveNotation(cur.state, mv, nextSt, false),
        sanDE: formatMoveNotation(cur.state, mv, nextSt, true),
        move: mv,
        state: nextSt,
        prevState: cloneState(cur.state),
        ply: cur.ply + 1,
        nags: nag ? [nag] : [],
        comment: '',
        clkSec: null,
        evalCp: null,
        evalMate: null,
        marks: []
      };
      cur.children.push(node);
      lastAdded = node;
      cur = node;
    }
  };

  parseSequence(root);

  if (!headers.Result) headers.Result = result;

  return {
    id: fallbackId ?? nextPgnId('game'),
    headers,
    root,
    result,
    rawPgn: rawPgn.trim()
  };
}

export function findNodeById(node: PgnNode, id: string): PgnNode | null {
  if (node.id === id) return node;
  for (const ch of node.children) {
    const found = findNodeById(ch, id);
    if (found) return found;
  }
  return null;
}

export function collectMainlineNodes(root: PgnNode): PgnNode[] {
  const out: PgnNode[] = [];
  let cur: PgnNode | undefined = root.children[0];
  while (cur) {
    out.push(cur);
    cur = cur.children[0];
  }
  return out;
}

export function collectPathToNode(root: PgnNode, targetId: string): PgnNode[] {
  const path: PgnNode[] = [];
  const dfs = (node: PgnNode): boolean => {
    path.push(node);
    if (node.id === targetId) return true;
    for (const ch of node.children) {
      if (dfs(ch)) return true;
    }
    path.pop();
    return false;
  };
  return dfs(root) ? path : [root];
}

export function countPgnNodes(root: PgnNode): { total: number; variations: number } {
  let total = 0;
  let variations = 0;
  const walk = (n: PgnNode) => {
    total += 1;
    if (n.children.length > 1) variations += n.children.length - 1;
    n.children.forEach(walk);
  };
  walk(root);
  return { total: Math.max(0, total - 1), variations };
}

function sqCode(r: number, c: number): string {
  return `${'abcdefgh'[c]}${'87654321'[r]}`;
}

function serializeNodeAnnotations(node: PgnNode): string {
  const tags: string[] = [];
  if (node.clkSec !== null) tags.push(`[%clk ${formatClock(node.clkSec)}]`);
  if (node.evalMate !== null) {
    const sign = (node.evalCp ?? 0) >= 0 ? '' : '-';
    tags.push(`[%eval #${sign}${Math.abs(node.evalMate)}]`);
  } else if (node.evalCp !== null) {
    tags.push(`[%eval ${(node.evalCp / 100).toFixed(2)}]`);
  }
  const cal: string[] = [];
  const csl: string[] = [];
  node.marks.forEach((mk) => {
    const code = HEX_TO_PGN_COLOR[mk.color.toUpperCase()] ?? 'Y';
    if (
      mk.kind === 'connector' &&
      mk.fromR !== undefined &&
      mk.fromC !== undefined &&
      mk.toR !== undefined &&
      mk.toC !== undefined
    ) {
      cal.push(`${code}${sqCode(mk.fromR, mk.fromC)}${sqCode(mk.toR, mk.toC)}`);
    } else if (mk.kind === 'ring' && mk.r !== undefined && mk.c !== undefined) {
      csl.push(`${code}${sqCode(mk.r, mk.c)}`);
    }
  });
  if (cal.length) tags.push(`[%cal ${cal.join(',')}]`);
  if (csl.length) tags.push(`[%csl ${csl.join(',')}]`);
  const body = [...tags, ...(node.comment ? [node.comment] : [])].join(' ');
  return body ? `{${body}}` : '';
}

function serializeChildren(parent: PgnNode, forceMoveNum: boolean): string[] {
  const out: string[] = [];
  if (!parent.children.length) return out;

  const emitMove = (node: PgnNode, forceNum: boolean) => {
    const prevTurn: Color = node.prevState?.turn ?? (node.ply % 2 === 1 ? 'w' : 'b');
    const moveNum = node.prevState?.fullMove ?? Math.ceil(node.ply / 2);
    if (prevTurn === 'w') out.push(`${moveNum}.`);
    else if (forceNum) out.push(`${moveNum}...`);
    out.push(node.sanEN);
    node.nags.forEach((nag) => out.push(nag));
    const ann = serializeNodeAnnotations(node);
    if (ann) out.push(ann);
  };

  const main = parent.children[0];
  emitMove(main, forceMoveNum);
  for (let i = 1; i < parent.children.length; i++) {
    const alt = parent.children[i];
    const altParts: string[] = [];
    const altTurn: Color = alt.prevState?.turn ?? (alt.ply % 2 === 1 ? 'w' : 'b');
    const altMoveNum = alt.prevState?.fullMove ?? Math.ceil(alt.ply / 2);
    altParts.push(altTurn === 'w' ? `${altMoveNum}.` : `${altMoveNum}...`);
    altParts.push(alt.sanEN);
    alt.nags.forEach((nag) => altParts.push(nag));
    const altAnn = serializeNodeAnnotations(alt);
    if (altAnn) altParts.push(altAnn);
    altParts.push(...serializeChildren(alt, false));
    out.push(`(${altParts.join(' ')})`);
  }
  out.push(...serializeChildren(main, parent.children.length > 1));
  return out;
}

export function serializePgnGame(game: PgnGame): string {
  const orderedKeys = ['Event', 'Site', 'Date', 'Round', 'White', 'Black', 'Result', 'ECO', 'FEN'];
  const headerLines: string[] = [];
  const emitted = new Set<string>();
  const writeHeader = (k: string, v: string) => {
    const esc = v.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    headerLines.push(`[${k} "${esc}"]`);
    emitted.add(k);
  };
  orderedKeys.forEach((k) => {
    if (game.headers[k] !== undefined) writeHeader(k, game.headers[k]);
  });
  Object.entries(game.headers).forEach(([k, v]) => {
    if (!emitted.has(k)) writeHeader(k, v);
  });
  if (!emitted.has('Result')) writeHeader('Result', game.result || '*');

  const parts: string[] = [];
  const rootAnn = serializeNodeAnnotations(game.root);
  if (rootAnn) parts.push(rootAnn);
  parts.push(...serializeChildren(game.root, true));
  parts.push(game.result || '*');

  return `${headerLines.join('\n')}\n\n${parts.join(' ').replace(/\(\s+/g, '(').replace(/\s+\)/g, ')')}`.trim();
}

export function convertHistoryToPgnGame(
  title: string,
  baseState: ChessState,
  history: HistoryItem[],
  boardMarks: BoardMark[]
): PgnGame {
  const baseFen = stateToFEN(baseState);
  const headers: Record<string, string> = {
    Event: title || 'Variation Study',
    Site: 'Variation (Plygraph) Local Studio',
    Date: new Date().toISOString().slice(0, 10).replace(/-/g, '.'),
    White: 'White',
    Black: 'Black',
    Result: '*'
  };
  if (baseFen !== STANDARD_FEN) {
    headers.SetUp = '1';
    headers.FEN = baseFen;
  }
  const root: PgnNode = {
    id: nextPgnId('pgn'),
    parentId: null,
    children: [],
    sanEN: 'START',
    sanDE: 'START',
    move: null,
    state: cloneState(baseState),
    prevState: null,
    ply: 0,
    nags: [],
    comment: '',
    clkSec: null,
    evalCp: null,
    evalMate: null,
    marks: boardMarks.filter((m) => m.ply === 0 || m.ply === null)
  };
  let cur = root;
  history.forEach((h, i) => {
    const ply = i + 1;
    const nags: string[] = [];
    if (h.grade) {
      if (h.grade.badge === '!!') nags.push('$3');
      else if (h.grade.badge === '!') nags.push('$1');
      else if (h.grade.badge === '?!') nags.push('$6');
      else if (h.grade.badge === '?') nags.push('$2');
      else if (h.grade.badge === '??') nags.push('$4');
    }
    const node: PgnNode = {
      id: nextPgnId('pgn'),
      parentId: cur.id,
      children: [],
      sanEN: h.sanEN,
      sanDE: h.sanDE,
      move: h.move,
      state: cloneState(h.state),
      prevState: cloneState(h.prevState),
      ply,
      nags,
      comment: '',
      clkSec: null,
      evalCp: null,
      evalMate: null,
      marks: boardMarks.filter((m) => m.ply === ply)
    };
    cur.children.push(node);
    cur = node;
  });
  const game: PgnGame = { id: nextPgnId('game'), headers, root, result: '*', rawPgn: '' };
  game.rawPgn = serializePgnGame(game);
  return game;
}

export function extractRepertoireCardsFromPgn(
  game: PgnGame,
  side: Color,
  repertoireId: string,
  maxPly = 24
): RepertoireCard[] {
  const cards: RepertoireCard[] = [];
  const seen = new Set<string>();
  const nowIso = new Date().toISOString();

  const walk = (node: PgnNode, line: string[]) => {
    if (node.ply >= maxPly) return;
    for (const ch of node.children) {
      const nextLine = [...line, ch.sanEN];
      if (node.state.turn === side) {
        const fen = stateToFEN(node.state);
        const tk = transpositionKey(node.state);
        const dedup = `${tk}::${ch.sanEN}`;
        if (!seen.has(dedup)) {
          seen.add(dedup);
          cards.push({
            id: nextPgnId('rc'),
            repertoireId,
            side,
            fen,
            transpKey: tk,
            promptLine: line,
            expectedSan: ch.sanEN,
            expectedSanDE: ch.sanDE,
            note: ch.comment || (ch.nags.length ? ch.nags.map(formatNag).join(' ') : ''),
            tags: game.headers.ECO ? [game.headers.ECO] : [],
            fsrs: createInitialFsrsState(nowIso)
          });
        }
      }
      walk(ch, nextLine);
    }
  };

  walk(game.root, []);
  return cards;
}
