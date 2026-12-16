// A small, safe expression evaluator for the exam calculator.
// It reads the text itself (no eval, no extra library), so its behaviour is fully known and tested.
//
// Supports: + - × ÷ * / ^ ! mod ( ), numbers (also like 1.5e-7), π, e,
// sin cos tan asin acos atan (degrees or radians), log (base 10), ln, √ / sqrt,
// and implicit multiplication such as 2π, 3(4+1) or 2sin(30).

export class CalcError extends Error {}

type Token =
  | { t: 'num'; v: number }
  | { t: 'const'; v: number }
  | { t: 'fn'; name: string }
  | { t: 'op'; v: string }; // + - * / ^ ! ( ) mod

const FUNCTIONS = ['asin', 'acos', 'atan', 'sin', 'cos', 'tan', 'log', 'ln', 'sqrt'];
const SINGLE: Record<string, string> = {
  '+': '+', '-': '-', '−': '-', '*': '*', '×': '*', '/': '/', '÷': '/', '^': '^', '!': '!', '(': '(', ')': ')',
};

function tokenize(source: string): Token[] {
  const s = source.replace(/\s+/g, '');
  const out: Token[] = [];
  let i = 0;
  while (i < s.length) {
    const rest = s.slice(i);
    const num = rest.match(/^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/);
    if (num) {
      if (out.length > 0 && out[out.length - 1].t === 'num') throw new CalcError('two numbers in a row');
      out.push({ t: 'num', v: Number(num[0]) });
      i += num[0].length;
      continue;
    }
    if (rest.startsWith('π')) { out.push({ t: 'const', v: Math.PI }); i += 1; continue; }
    if (rest.startsWith('pi')) { out.push({ t: 'const', v: Math.PI }); i += 2; continue; }
    if (rest.startsWith('√')) { out.push({ t: 'fn', name: 'sqrt' }); i += 1; continue; }
    if (rest.startsWith('mod')) { out.push({ t: 'op', v: 'mod' }); i += 3; continue; }
    const fn = FUNCTIONS.find((f) => rest.startsWith(f));
    if (fn) { out.push({ t: 'fn', name: fn }); i += fn.length; continue; }
    if (rest.startsWith('e')) { out.push({ t: 'const', v: Math.E }); i += 1; continue; }
    const ch = rest[0];
    if (SINGLE[ch]) { out.push({ t: 'op', v: SINGLE[ch] }); i += 1; continue; }
    throw new CalcError(`unknown character ${ch}`);
  }
  return out;
}

function factorial(n: number): number {
  if (!Number.isInteger(n) || n < 0 || n > 170) throw new CalcError('factorial needs a whole number from 0 to 170');
  let r = 1;
  for (let i = 2; i <= n; i++) r *= i;
  return r;
}

function applyFunction(name: string, x: number, degrees: boolean): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const toDeg = (r: number) => (r * 180) / Math.PI;
  const snap = (v: number) => (Math.abs(v) < 1e-15 ? 0 : v); // so sin(180°) shows 0, not 1.2e-16
  const angle = degrees ? toRad(x) : x;
  switch (name) {
    case 'sin': return snap(Math.sin(angle));
    case 'cos': return snap(Math.cos(angle));
    case 'tan':
      if (Math.abs(Math.cos(angle)) < 1e-12) throw new CalcError('tan is undefined here');
      return snap(Math.tan(angle));
    case 'asin':
    case 'acos': {
      if (x < -1 || x > 1) throw new CalcError('outside -1 to 1');
      const r = name === 'asin' ? Math.asin(x) : Math.acos(x);
      return degrees ? toDeg(r) : r;
    }
    case 'atan': {
      const r = Math.atan(x);
      return degrees ? toDeg(r) : r;
    }
    case 'log':
      if (x <= 0) throw new CalcError('log needs a positive number');
      return Math.log10(x);
    case 'ln':
      if (x <= 0) throw new CalcError('ln needs a positive number');
      return Math.log(x);
    case 'sqrt':
      if (x < 0) throw new CalcError('square root of a negative number');
      return Math.sqrt(x);
  }
  throw new CalcError(`unknown function ${name}`);
}

export function evaluate(source: string, degrees = true): number {
  const tokens = tokenize(source);
  let pos = 0;

  const isOp = (v: string): boolean => {
    const t = tokens[pos];
    return t !== undefined && t.t === 'op' && t.v === v;
  };
  const startsPrimary = (): boolean => {
    const t = tokens[pos];
    return t !== undefined && (t.t === 'num' || t.t === 'const' || t.t === 'fn' || (t.t === 'op' && t.v === '('));
  };
  const takeOp = (): string => (tokens[pos++] as { v: string }).v;

  // expr := term (('+' | '-') term)*
  function expr(): number {
    let v = term();
    while (isOp('+') || isOp('-')) {
      const op = takeOp();
      const r = term();
      v = op === '+' ? v + r : v - r;
    }
    return v;
  }

  // term := unary (('*' | '/' | 'mod') unary | power)*     (a power on its own means implicit multiplication)
  function term(): number {
    let v = unary();
    for (;;) {
      if (isOp('*') || isOp('/') || isOp('mod')) {
        const op = takeOp();
        const r = unary();
        if (op === '*') v *= r;
        else {
          if (r === 0) throw new CalcError('division by zero');
          v = op === '/' ? v / r : ((v % r) + r) % r; // mod takes the sign of the divisor
        }
      } else if (startsPrimary()) {
        v *= power();
      } else {
        return v;
      }
    }
  }

  // unary := ('-' | '+') unary | power        so -2^2 is -(2^2) = -4
  function unary(): number {
    if (isOp('-')) { pos++; return -unary(); }
    if (isOp('+')) { pos++; return unary(); }
    return power();
  }

  // power := postfix ('^' unary)?             right to left, so 2^3^2 = 2^(3^2) = 512
  function power(): number {
    const base = postfix();
    if (isOp('^')) {
      pos++;
      const r = Math.pow(base, unary());
      if (!Number.isFinite(r)) throw new CalcError('result is not a number');
      return r;
    }
    return base;
  }

  // postfix := primary '!'*
  function postfix(): number {
    let v = primary();
    while (isOp('!')) { pos++; v = factorial(v); }
    return v;
  }

  function primary(): number {
    const t = tokens[pos++];
    if (t === undefined) throw new CalcError('the expression ends too early');
    if (t.t === 'num' || t.t === 'const') return t.v;
    if (t.t === 'fn') {
      if (!isOp('(')) throw new CalcError('a function needs brackets');
      pos++;
      const arg = expr();
      if (!isOp(')')) throw new CalcError('missing )');
      pos++;
      return applyFunction(t.name, arg, degrees);
    }
    if (t.t === 'op' && t.v === '(') {
      const v = expr();
      if (!isOp(')')) throw new CalcError('missing )');
      pos++;
      return v;
    }
    throw new CalcError('unexpected symbol');
  }

  const result = expr();
  if (pos !== tokens.length) throw new CalcError('unexpected symbol');
  if (!Number.isFinite(result)) throw new CalcError('result is not a number');
  return result;
}

// Shows a result with up to 10 significant digits, hiding floating-point noise (0.1+0.2 shows 0.3).
export function formatResult(x: number): string {
  if (!Number.isFinite(x)) throw new CalcError('result is not a number');
  if (x === 0) return '0';
  const r = Number(x.toPrecision(10));
  const abs = Math.abs(r);
  if (abs >= 1e10 || abs < 1e-6) {
    const [mantissa, exponent] = r.toExponential(9).split('e');
    return `${Number(mantissa)}e${exponent}`;
  }
  return String(r);
}
