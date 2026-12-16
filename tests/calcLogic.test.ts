import { describe, it, expect } from 'vitest';
import { initialCalc, press, type CalcState } from '../components/exam/calcLogic';

// Press a list of keys. Strings made only of digits and symbols are split into single keys.
const SINGLES = /^[0-9.+−×÷^()=]+$/;
const run = (parts: string[], from: CalcState = initialCalc): CalcState =>
  parts.flatMap((p) => (SINGLES.test(p) ? p.split('') : [p])).reduce(press, from);

describe('typing and evaluating', () => {
  it('12+3 =', () => {
    const s = run(['12+3', '=']);
    expect(s.expr).toBe('15');
    expect(s.justEvaluated).toBe(true);
  });
  it('operator precedence comes through', () => expect(run(['2+3×4', '=']).expr).toBe('14'));
  it('brackets are closed automatically', () => expect(run(['sin', '30', '=']).expr).toBe('0.5'));
  it('empty = does nothing', () => expect(run(['=']).expr).toBe(''));
});

describe('after = ', () => {
  it('an operator continues from the result', () => expect(run(['12+3', '=', '×2', '=']).expr).toBe('30'));
  it('a digit starts a new calculation', () => expect(run(['12+3', '=', '7']).expr).toBe('7'));
  it('a function starts a new calculation', () => expect(run(['12+3', '=', 'sqrt', '9', '=']).expr).toBe('3'));
});

describe('decimal point', () => {
  it('only one per number', () => expect(run(['1.2.3']).expr).toBe('1.23'));
  it('a new number may have its own', () => expect(run(['1.5+2.5', '=']).expr).toBe('4'));
  it('starts with 0.', () => expect(run(['.', '5']).expr).toBe('0.5'));
  it('after an operator too', () => expect(run(['3+', '.', '5']).expr).toBe('3+0.5'));
});

describe('operators', () => {
  it('a new operator replaces the old one', () => expect(run(['5+', '×', '2', '=']).expr).toBe('10'));
  it('minus can start a number and follow ×', () => {
    expect(run(['−5+8', '=']).expr).toBe('3');
    expect(run(['5×−3', '=']).expr).toBe('-15');
  });
  it('other operators cannot start an expression', () => expect(run(['×', '5']).expr).toBe('5'));
  it('mod', () => expect(run(['17', 'mod', '5', '=']).expr).toBe('2'));
  it('mod cannot follow an operator or start an expression', () => {
    expect(run(['mod']).expr).toBe('');
    expect(run(['5+', 'mod']).expr).toBe('5+');
  });
});

describe('one-key functions', () => {
  it('square, reciprocal, factorial', () => {
    expect(run(['4', 'sq', '=']).expr).toBe('16');
    expect(run(['4', 'inv', '=']).expr).toBe('0.25');
    expect(run(['5', 'fact', '=']).expr).toBe('120');
  });
  it('they need a number in front', () => {
    expect(run(['sq']).expr).toBe('');
    expect(run(['3+', 'fact']).expr).toBe('3+');
  });
  it('square a result', () => expect(run(['3+4', '=', 'sq', '=']).expr).toBe('49'));
  it('10 to the power and e to the power', () => {
    expect(run(['pow10', '2', '=']).expr).toBe('100');
    expect(run(['exp', '0', '=']).expr).toBe('1');
  });
  it('pi and e', () => {
    expect(run(['2', 'pi', '=']).expr).toBe('6.283185307');
    expect(run(['e', '=']).expr).toBe('2.718281828');
  });
  it('log and ln', () => {
    expect(run(['log', '1000', '=']).expr).toBe('3');
    expect(run(['ln', 'e', '=']).expr).toBe('1');
  });
});

describe('brackets', () => {
  it('a closing bracket needs an open one', () => expect(run(['3)']).expr).toBe('3'));
  it('matching brackets work', () => expect(run(['(2+3)×4', '=']).expr).toBe('20'));
});

describe('degrees and radians', () => {
  it('starts in degrees and toggles', () => {
    expect(initialCalc.degrees).toBe(true);
    expect(press(initialCalc, 'deg').degrees).toBe(false);
  });
  it('sin(90) differs between modes', () => {
    expect(run(['sin', '90', '=']).expr).toBe('1');
    expect(run(['deg', 'sin', '90', '=']).expr).toBe('0.8939966636');
  });
  it('the mode survives clear', () => expect(run(['deg', '5', 'clear']).degrees).toBe(false));
});

describe('back and clear', () => {
  it('back removes one character', () => expect(run(['123', 'back']).expr).toBe('12'));
  it('back removes a whole function name', () => expect(run(['sin', 'back']).expr).toBe(''));
  it('back removes a whole mod', () => expect(run(['5', 'mod', 'back']).expr).toBe('5'));
  it('back on a result clears it', () => expect(run(['1+1', '=', 'back']).expr).toBe(''));
  it('clear empties the display but keeps memory', () => {
    const s = run(['5', 'M+', 'clear']);
    expect(s.expr).toBe('');
    expect(s.memory).toBe(5);
  });
});

describe('errors', () => {
  it('division by zero shows Error', () => {
    const s = run(['1÷0', '=']);
    expect(s.expr).toBe('Error');
    expect(s.error).toBe(true);
  });
  it('the next key clears the error and starts fresh', () => {
    const s = run(['1÷0', '=', '5']);
    expect(s.expr).toBe('5');
    expect(s.error).toBe(false);
  });
  it('an incomplete expression is an error', () => expect(run(['5+', '=']).expr).toBe('Error'));
});

describe('memory', () => {
  it('M+ adds the displayed value', () => {
    const s = run(['5', 'M+']);
    expect(s.memory).toBe(5);
    expect(s.expr).toBe('5');
  });
  it('M+ evaluates the expression first', () => expect(run(['2+3', 'M+']).memory).toBe(5));
  it('M- subtracts', () => expect(run(['5', 'M+', 'clear', '2', 'M-']).memory).toBe(3));
  it('MR inserts the memory', () => expect(run(['5', 'M+', 'clear', 'MR', '+1', '=']).expr).toBe('6'));
  it('MR wraps a negative value in brackets', () => expect(run(['5', 'M-', 'clear', 'MR']).expr).toBe('(-5)'));
  it('MC clears it', () => expect(run(['5', 'M+', 'MC']).memory).toBe(0));
  it('MR starts a new calculation after =', () => expect(run(['5', 'M+', 'clear', '9', '=', 'MR']).expr).toBe('5'));
});

describe('length limit', () => {
  it('stops accepting characters at 100', () => {
    const s = run(['1'.repeat(150)]);
    expect(s.expr.length).toBe(100);
  });
});
