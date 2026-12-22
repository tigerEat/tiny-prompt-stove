export type DiffType = 'equal' | 'insert' | 'delete';

export interface DiffSegment {
  type: DiffType;
  text: string;
}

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

function backtrack(
  trace: Int32Array[],
  before: string[],
  after: string[],
  depth: number,
  offset: number,
): EditOp[] {
  let x = before.length;
  let y = after.length;
  const ops: EditOp[] = [];

  for (let d = depth; d > 0; d -= 1) {
    const v = trace[d];
    const k = x - y;
    let previousK: number;
    if (k === -d || (k !== d && v[k - 1 + offset] < v[k + 1 + offset])) {
      previousK = k + 1;
    } else {
      previousK = k - 1;
    }
    const previousX = v[previousK + offset];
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

/** Myers shortest edit script over token arrays. */
function shortestEdit(before: string[], after: string[]): EditOp[] {
  const n = before.length;
  const m = after.length;
  if (n === 0) return after.map((value) => ({ type: 'insert', value }));
  if (m === 0) return before.map((value) => ({ type: 'delete', value }));

  const max = n + m;
  const offset = max;
  const v = new Int32Array(2 * max + 2);
  const trace: Int32Array[] = [];

  for (let d = 0; d <= max; d += 1) {
    trace.push(v.slice());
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
      if (x >= n && y >= m) return backtrack(trace, before, after, d, offset);
    }
  }
  return [];
}

/** Returns a compact, coalesced diff of the two strings for display only. */
export function diffText(before: string, after: string): DiffSegment[] {
  if (before === after) {
    return before ? [{ type: 'equal', text: before }] : [];
  }
  const ops = shortestEdit(tokenize(before), tokenize(after));
  const segments: DiffSegment[] = [];
  for (const op of ops) {
    const last = segments[segments.length - 1];
    if (last && last.type === op.type) last.text += op.value;
    else segments.push({ type: op.type, text: op.value });
  }
  return segments;
}
