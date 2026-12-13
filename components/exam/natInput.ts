// Rules for the on-screen numeric keypad. Pure function: easy to test.
// Keys are '0'-'9', '.', '-', 'back' (backspace) and 'clear' (clear all).

export const MAX_LENGTH = 12;

export function applyKey(current: string, key: string): string {
  if (key === 'clear') return '';
  if (key === 'back') return current.slice(0, -1);

  // The minus sign toggles a leading minus on and off.
  if (key === '-') {
    if (current.startsWith('-')) return current.slice(1);
    return current.length < MAX_LENGTH ? '-' + current : current;
  }

  if (current.length >= MAX_LENGTH) return current;

  if (key === '.') {
    if (current.includes('.')) return current; // only one decimal point
    if (current === '') return '0.';
    if (current === '-') return '-0.';
    return current + '.';
  }

  if (/^[0-9]$/.test(key)) {
    // a lone zero is replaced by the next digit, so 0 then 7 gives 7, not 07
    if (current === '0') return key;
    if (current === '-0') return '-' + key;
    return current + key;
  }

  return current; // unknown key: ignore
}
