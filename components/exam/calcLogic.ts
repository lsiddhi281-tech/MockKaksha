import { evaluate, formatResult } from './calcEval';

// The calculator as a plain state machine: press(state, key) returns the next state.
// Keeping it free of React makes every button behaviour testable.

export interface CalcState {
  expr: string; // what the display shows
  justEvaluated: boolean; // true right after "=": the display holds a result
  error: boolean;
  memory: number;
  degrees: boolean; // DEG or RAD
}

export const initialCalc: CalcState = { expr: '', justEvaluated: false, error: false, memory: 0, degrees: true };

const OPERATORS = ['+', '−', '×', '÷', '^'];
const DIGIT = /^[0-9]$/;
const FUNCTION_TEXT: Record<string, string> = {
  sin: 'sin(', cos: 'cos(', tan: 'tan(', asin: 'asin(', acos: 'acos(', atan: 'atan(',
  log: 'log(', ln: 'ln(', sqrt: '√(', pow10: '10^(', exp: 'e^(',
};
const TOKEN_AT_END = /(asin\(|acos\(|atan\(|sin\(|cos\(|tan\(|log\(|ln\(|√\(|10\^\(|e\^\(| mod )$/;
const ENDS_WITH_VALUE = /[0-9.)!πe]$/;
const MAX_LENGTH = 100;

const count = (text: string, ch: string) => text.split(ch).length - 1;
const closeBrackets = (expr: string) => expr + ')'.repeat(Math.max(0, count(expr, '(') - count(expr, ')')));

export function press(state: CalcState, key: string): CalcState {
  // Keys that never touch the display text
  if (key === 'deg') return { ...state, degrees: !state.degrees };
  if (key === 'MC') return { ...state, memory: 0 };

  // An error message is cleared by the next key press
  let s: CalcState = state.error ? { ...state, expr: '', error: false, justEvaluated: false } : state;

  if (key === 'clear') return { ...s, expr: '', justEvaluated: false };

  const fail = (): CalcState => ({ ...s, expr: 'Error', error: true, justEvaluated: false });

  // Memory keys evaluate the display first
  if (key === 'M+' || key === 'M-') {
    if (s.expr === '') return s;
    try {
      const value = evaluate(closeBrackets(s.expr), s.degrees);
      return {
        ...s,
        expr: formatResult(value),
        justEvaluated: true,
        memory: key === 'M+' ? s.memory + value : s.memory - value,
      };
    } catch {
      return fail();
    }
  }

  if (key === '=') {
    if (s.expr === '') return s;
    try {
      return { ...s, expr: formatResult(evaluate(closeBrackets(s.expr), s.degrees)), justEvaluated: true };
    } catch {
      return fail();
    }
  }

  if (key === 'back') {
    if (s.justEvaluated) return { ...s, expr: '', justEvaluated: false };
    const token = s.expr.match(TOKEN_AT_END);
    return { ...s, expr: token ? s.expr.slice(0, -token[0].length) : s.expr.slice(0, -1) };
  }

  // After "=": a number, bracket, function or constant starts a new calculation;
  // an operator carries on from the result.
  const startsNew =
    DIGIT.test(key) || key === '.' || key === '(' || key === 'pi' || key === 'e' || key === 'MR' || key in FUNCTION_TEXT;
  if (s.justEvaluated) s = { ...s, expr: startsNew ? '' : s.expr, justEvaluated: false };

  const add = (text: string): CalcState =>
    s.expr.length + text.length > MAX_LENGTH ? s : { ...s, expr: s.expr + text };

  if (DIGIT.test(key)) return add(key);

  if (key === '.') {
    const tail = s.expr.match(/[0-9.]*$/)?.[0] ?? '';
    if (tail.includes('.')) return s; // one decimal point per number
    return add(tail === '' ? '0.' : '.');
  }

  if (OPERATORS.includes(key)) {
    const last = s.expr.slice(-1);
    if (s.expr === '' || last === '(') return key === '−' ? add('−') : s; // a leading minus is a sign
    if (OPERATORS.includes(last)) {
      if (key === '−' && ['×', '÷', '^'].includes(last)) return add('−'); // 5×−3
      return { ...s, expr: s.expr.slice(0, -1) + key }; // a new operator replaces the old one
    }
    if (s.expr.endsWith(' mod ')) return key === '−' ? add('−') : s;
    return add(key);
  }

  if (key === 'mod') {
    if (s.expr === '' || lastChar(s.expr) === '(' || OPERATORS.includes(lastChar(s.expr)) || s.expr.endsWith(' mod ')) return s;
    return add(' mod ');
  }

  if (key === '(') return add('(');
  if (key === ')') {
    if (count(s.expr, '(') <= count(s.expr, ')') || !ENDS_WITH_VALUE.test(s.expr)) return s;
    return add(')');
  }

  if (key === 'fact') return ENDS_WITH_VALUE.test(s.expr) ? add('!') : s;
  if (key === 'sq') return ENDS_WITH_VALUE.test(s.expr) ? add('^2') : s;
  if (key === 'inv') return ENDS_WITH_VALUE.test(s.expr) ? add('^(−1)') : s;

  if (key === 'pi') return add('π');
  if (key === 'e') return add('e');
  if (key in FUNCTION_TEXT) return add(FUNCTION_TEXT[key]);

  if (key === 'MR') return add(s.memory < 0 ? `(${formatResult(s.memory)})` : formatResult(s.memory));

  return s; // unknown key
}

function lastChar(text: string): string {
  return text.slice(-1);
}
