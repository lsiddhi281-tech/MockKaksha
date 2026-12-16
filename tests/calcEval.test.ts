import { describe, it, expect } from 'vitest';
import { CalcError, evaluate, formatResult } from '../components/exam/calcEval';

// Evaluate and format, as the calculator display does
const calc = (src: string, degrees = true) => formatResult(evaluate(src, degrees));
const fails = (src: string, degrees = true) => {
  try {
    evaluate(src, degrees);
    return false;
  } catch (e) {
    return e instanceof CalcError;
  }
};

describe('arithmetic and precedence', () => {
  it('basic', () => {
    expect(calc('1+2*3')).toBe('7');
    expect(calc('(1+2)*3')).toBe('9');
    expect(calc('10/4')).toBe('2.5');
    expect(calc('10−4×2')).toBe('2');
    expect(calc('9÷3')).toBe('3');
  });
  it('power is right to left', () => expect(calc('2^3^2')).toBe('512'));
  it('unary minus binds weaker than power', () => {
    expect(calc('-2^2')).toBe('-4');
    expect(calc('(-2)^2')).toBe('4');
    expect(calc('2^-1')).toBe('0.5');
    expect(calc('5×−3')).toBe('-15');
  });
  it('mod follows the sign of the divisor', () => {
    expect(calc('7mod3')).toBe('1');
    expect(calc('-7mod3')).toBe('2');
    expect(calc('7mod-3')).toBe('-2');
    expect(calc('10 mod 5')).toBe('0');
  });
  it('floating point noise is hidden', () => {
    expect(calc('0.1+0.2')).toBe('0.3');
    expect(calc('1/3')).toBe('0.3333333333');
    expect(calc('2/3')).toBe('0.6666666667');
  });
});

describe('factorial', () => {
  it('works', () => {
    expect(calc('5!')).toBe('120');
    expect(calc('0!')).toBe('1');
    expect(calc('(2+1)!')).toBe('6');
    expect(calc('3!!')).toBe('720');
    expect(calc('-3!')).toBe('-6');
    expect(calc('2^3!')).toBe('64');
  });
  it('rejects bad inputs', () => {
    expect(fails('2.5!')).toBe(true);
    expect(fails('(-1)!')).toBe(true);
    expect(fails('171!')).toBe(true);
  });
  it('170! still fits', () => expect(calc('170!')).toBe('7.257415615e+306'));
});

describe('constants and implicit multiplication', () => {
  it('pi and e', () => {
    expect(calc('π')).toBe('3.141592654');
    expect(calc('pi')).toBe('3.141592654');
    expect(calc('e')).toBe('2.718281828');
    expect(calc('2π')).toBe('6.283185307');
  });
  it('multiplication without a sign', () => {
    expect(calc('2(3+4)')).toBe('14');
    expect(calc('(1+1)(2+2)')).toBe('8');
    expect(calc('3sin(90)')).toBe('3');
    expect(calc('2^2π')).toBe('12.56637061'); // 2^2 × π
  });
});

describe('trigonometry in degrees', () => {
  it('standard angles', () => {
    expect(calc('sin(30)')).toBe('0.5');
    expect(calc('cos(60)')).toBe('0.5');
    expect(calc('tan(45)')).toBe('1');
    expect(calc('sin(90)')).toBe('1');
  });
  it('values that should be exactly zero', () => {
    expect(calc('sin(180)')).toBe('0');
    expect(calc('cos(90)')).toBe('0');
    expect(calc('sin(0)')).toBe('0');
  });
  it('inverse functions return degrees', () => {
    expect(calc('asin(0.5)')).toBe('30');
    expect(calc('acos(0.5)')).toBe('60');
    expect(calc('atan(1)')).toBe('45');
  });
});

describe('trigonometry in radians', () => {
  it('standard values', () => {
    expect(calc('sin(π/2)', false)).toBe('1');
    expect(calc('cos(π)', false)).toBe('-1');
    expect(calc('sin(π)', false)).toBe('0');
    expect(calc('atan(1)', false)).toBe('0.7853981634');
  });
  it('the same number means a different angle', () => {
    expect(calc('sin(90)', true)).toBe('1');
    expect(calc('sin(90)', false)).toBe('0.8939966636');
  });
});

describe('logs and roots', () => {
  it('values', () => {
    expect(calc('log(1000)')).toBe('3');
    expect(calc('log(1)')).toBe('0');
    expect(calc('ln(e)')).toBe('1');
    expect(calc('sqrt(16)')).toBe('4');
    expect(calc('√(2)')).toBe('1.414213562');
    expect(calc('10^(2)')).toBe('100');
    expect(calc('e^(0)')).toBe('1');
  });
});

describe('errors are reported, never thrown as crashes', () => {
  it('maths errors', () => {
    for (const bad of ['1/0', '5mod0', 'sqrt(-1)', 'log(0)', 'ln(-1)', 'tan(90)', 'asin(2)', 'acos(-2)', '0^-1']) {
      expect(fails(bad)).toBe(true);
    }
  });
  it('malformed input', () => {
    for (const bad of ['', '1+', '*3', '(1+2', '1+2)', 'sin30', 'sin(', '2..3', '2.3.4', 'abc', '!', '3$']) {
      expect(fails(bad)).toBe(true);
    }
  });
  it('tan(90) is an error only in degrees mode', () => {
    expect(fails('tan(π/2)', false)).toBe(true);
    expect(calc('tan(45)', true)).toBe('1');
  });
});

describe('formatResult', () => {
  it('plain numbers', () => {
    expect(formatResult(123456)).toBe('123456');
    expect(formatResult(-2.5)).toBe('-2.5');
    expect(formatResult(0)).toBe('0');
    expect(formatResult(-0)).toBe('0');
  });
  it('very large and very small use exponent form', () => {
    expect(formatResult(1e10)).toBe('1e+10');
    expect(formatResult(1.5e21)).toBe('1.5e+21');
    expect(formatResult(1e-7)).toBe('1e-7');
    expect(formatResult(0.000001)).toBe('0.000001');
  });
  it('exponent results can be typed back in', () => {
    expect(calc(formatResult(1.5e21) + '×2')).toBe('3e+21');
    expect(calc('1e-7+0')).toBe('1e-7');
  });
  it('not a number is an error', () => {
    let threw = false;
    try { formatResult(NaN); } catch { threw = true; }
    expect(threw).toBe(true);
  });
});
