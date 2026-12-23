export type DiffType = 'equal' | 'insert' | 'delete';

export interface DiffSegment {
  type: DiffType;
  text: string;
}

export interface TextDiffRequest {
  id: number;
  before: string;
  after: string;
}

/** `null` means the worker could not produce a diff; keep the plain draft. */
export interface TextDiffResponse {
  id: number;
  segments: DiffSegment[] | null;
}

/** Bounds worst-case work in the diff worker (band traces are O(D²) ints). */
const MAX_EDIT_DISTANCE = 4000;

interface EditOp {
  type: DiffType;
  value: string;
}

/**
 * Splits text into comparable atoms: one token per CJK character, word,
 * whitespace run, or punctuation mark. This keeps Chinese diffs readable while
 * avoiding a diff for every Latin letter.
 */
function tokenize(text: string): string[] {
  return text.match(/[\p{Script=Han}]|[A-Za-z0-9_]+|\s+|[^\s]/gu) ?? [];
}

/**
 * Replays the Myers search. Each trace row stores only the diagonals that
 * existed before that round (2d + 1 values) instead of copying the whole V
 * array, so memory grows with the edit distance rather than N × D.
 */
function backtrack(
  trace: (Int32Array | null)[],
  before: string[],
  after: string[],
  depth: number,
): EditOp[] {
  let x = before.length;
  let y = after.length;
  const ops: EditOp[] = [];

  for (let d = depth; d > 0; d -= 1) {
    const v = trace[d];
    if (!v) break;
    const k = x - y;
    let previousK: number;
    if (k === -d || (k !== d && v[k - 1 + d] < v[k + 1 + d])) {
      previousK = k + 1;
    } else {
      previousK = k - 1;
    }
    const previousX = v[previousK + d];
    const previousY = previousX - previousK;

    while (x > previousX && y > previousY) {
      ops.push({ type: 'equal', value: before[x - 1] });
      x -= 1;
      y -= 1;
    }
    if (x === previousX) {
      ops.push({ type: 'insert', value: after[y - 1] });
      y -= 1;
    } else {
      ops.push({ type: 'delete', value: before[x - 1] });
      x -= 1;
    }
  }

  while (x > 0 && y > 0) {
    ops.push({ type: 'equal', value: before[x - 1] });
    x -= 1;
    y -= 1;
  }
  while (x > 0) {
    ops.push({ type: 'delete', value: before[x - 1] });
    x -= 1;
  }
  while (y > 0) {
    ops.push({ type: 'insert', value: after[y - 1] });
    y -= 1;
  }
  return ops.reverse();
}

/**
 * Myers shortest edit script over token arrays. Returns null when the edit
 * distance exceeds `maxDistance`, letting the caller fall back to a coarse
 * but still readable "replace this middle" diff.
 */
function shortestEdit(
  before: string[],
  after: string[],
  maxDistance: number,
): EditOp[] | null {
  const n = before.length;
  const m = after.length;
  if (n === 0) return after.map((value) => ({ type: 'insert', value }));
  if (m === 0) return before.map((value) => ({ type: 'delete', value }));

  const max = n + m;
  const offset = max;
  const v = new Int32Array(2 * max + 2);
  const trace: (Int32Array | null)[] = [null];

  for (let d = 0; d <= max; d += 1) {
    if (d > maxDistance) return null;
    // State before round d, limited to the diagonals round d-1 wrote.
    if (d > 0) trace.push(v.slice(offset - d, offset + d + 1));
    for (let k = -d; k <= d; k += 2) {
      const index = k + offset;
      let x: number;
      if (k === -d || (k !== d && v[index - 1] < v[index + 1])) {
        x = v[index + 1];
      } else {
        x = v[index - 1] + 1;
      }
      let y = x - k;
      while (x < n && y < m && before[x] === after[y]) {
        x += 1;
        y += 1;
      }
      v[index] = x;
      if (x >= n && y >= m) return backtrack(trace, before, after, d);
    }
  }
  return [];
}

function appendEqual(segments: DiffSegment[], text: string): void {
  if (!text) return;
  const last = segments[segments.length - 1];
  if (last && last.type === 'equal') last.text += text;
  else segments.push({ type: 'equal', text });
}

interface TrimmedTokens {
  prefix: number;
  suffix: number;
  beforeMid: string[];
  afterMid: string[];
}

/** Trims common prefix and suffix tokens so Myers only sees the middle. */
function trimCommonTokens(beforeTokens: string[], afterTokens: string[]): TrimmedTokens {
  const minLength = Math.min(beforeTokens.length, afterTokens.length);
  let prefix = 0;
  while (prefix < minLength && beforeTokens[prefix] === afterTokens[prefix]) prefix += 1;
  let suffix = 0;
  while (
    suffix < minLength - prefix &&
    beforeTokens[beforeTokens.length - 1 - suffix] ===
      afterTokens[afterTokens.length - 1 - suffix]
  ) {
    suffix += 1;
  }
  return {
    prefix,
    suffix,
    beforeMid: beforeTokens.slice(prefix, beforeTokens.length - suffix),
    afterMid: afterTokens.slice(prefix, afterTokens.length - suffix),
  };
}

/**
 * Coarse fallback for texts whose exact edit script is too large: trim the
 * common prefix and suffix on token boundaries and mark the rest as replaced.
 * It is not a shortest edit script, but every character is still represented
 * exactly once and insertions/deletions remain visible.
 */
function coarseDiff(
  beforeTokens: string[],
  afterTokens: string[],
  prefix: number,
  suffix: number,
): DiffSegment[] {
  const segments: DiffSegment[] = [];
  appendEqual(segments, beforeTokens.slice(0, prefix).join(''));
  const removed = beforeTokens.slice(prefix, beforeTokens.length - suffix).join('');
  if (removed) segments.push({ type: 'delete', text: removed });
  const inserted = afterTokens.slice(prefix, afterTokens.length - suffix).join('');
  if (inserted) segments.push({ type: 'insert', text: inserted });
  appendEqual(segments, beforeTokens.slice(beforeTokens.length - suffix).join(''));
  return segments;
}

/**
 * Returns a compact, coalesced diff of the two strings for display only.
 *
 * Common prefix/suffix tokens are trimmed first. When the remaining edit
 * distance exceeds the cap the function returns a coarse delete-then-insert
 * diff of the differing middle instead of exploring an unbounded search
 * space. It is only called from the diff worker, never during a render.
 */
export function diffText(before: string, after: string): DiffSegment[] {
  if (before === after) {
    return before ? [{ type: 'equal', text: before }] : [];
  }
  const beforeTokens = tokenize(before);
  const afterTokens = tokenize(after);
  const { prefix, suffix, beforeMid, afterMid } = trimCommonTokens(beforeTokens, afterTokens);
  const midOps = shortestEdit(beforeMid, afterMid, MAX_EDIT_DISTANCE);
  if (midOps === null) return coarseDiff(beforeTokens, afterTokens, prefix, suffix);

  const segments: DiffSegment[] = [];
  appendEqual(segments, beforeTokens.slice(0, prefix).join(''));
  for (const op of midOps) {
    const last = segments[segments.length - 1];
    if (last && last.type === op.type) last.text += op.value;
    else segments.push({ type: op.type, text: op.value });
  }
  appendEqual(segments, beforeTokens.slice(beforeTokens.length - suffix).join(''));
  return segments;
}
