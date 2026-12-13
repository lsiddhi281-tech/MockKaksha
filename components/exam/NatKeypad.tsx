'use client';

import { applyKey } from './natInput';

const DIGIT_KEYS = ['7', '8', '9', '4', '5', '6', '1', '2', '3', '0', '.', '-'];
const LABEL: Record<string, string> = { '.': 'Decimal point', '-': 'Minus sign' };

export default function NatKeypad({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (next: string) => void;
  disabled: boolean;
}) {
  const press = (key: string) => onChange(applyKey(value, key));
  const keyClass = 'min-h-12 rounded border text-lg font-semibold disabled:opacity-40';

  return (
    <div role="group" aria-label="Numeric keypad" className="mt-3 w-60">
      <div className="grid grid-cols-3 gap-2">
        {DIGIT_KEYS.map((k) => (
          <button key={k} type="button" className={keyClass} disabled={disabled} aria-label={LABEL[k] ?? k} onClick={() => press(k)}>
            {k === '-' ? '−' : k}
          </button>
        ))}
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <button type="button" className={`${keyClass} text-sm`} disabled={disabled} onClick={() => press('back')}>
          Backspace
        </button>
        <button type="button" className={`${keyClass} text-sm`} disabled={disabled} onClick={() => press('clear')}>
          Clear all
        </button>
      </div>
    </div>
  );
}
