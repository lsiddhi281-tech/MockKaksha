'use client';

import { useState } from 'react';
import { initialCalc, press } from './calcLogic';

// [label shown, key sent to the calculator]
const ROWS: [string, string][][] = [
  [['DEG', 'deg'], ['M+', 'M+'], ['M−', 'M-'], ['MR', 'MR'], ['MC', 'MC']],
  [['sin', 'sin'], ['cos', 'cos'], ['tan', 'tan'], ['π', 'pi'], ['e', 'e']],
  [['sin⁻¹', 'asin'], ['cos⁻¹', 'acos'], ['tan⁻¹', 'atan'], ['log', 'log'], ['ln', 'ln']],
  [['√', 'sqrt'], ['x²', 'sq'], ['1/x', 'inv'], ['10ˣ', 'pow10'], ['eˣ', 'exp']],
  [['(', '('], [')', ')'], ['n!', 'fact'], ['mod', 'mod'], ['⌫', 'back']],
  [['7', '7'], ['8', '8'], ['9', '9'], ['÷', '÷'], ['C', 'clear']],
  [['4', '4'], ['5', '5'], ['6', '6'], ['×', '×'], ['^', '^']],
  [['1', '1'], ['2', '2'], ['3', '3'], ['−', '−'], ['+', '+']],
  [['0', '0'], ['.', '.'], ['=', '=']],
];

const ARIA: Record<string, string> = {
  deg: 'Switch between degrees and radians', 'M+': 'Memory plus', 'M-': 'Memory minus', MR: 'Memory recall', MC: 'Memory clear',
  pi: 'Pi', asin: 'Inverse sine', acos: 'Inverse cosine', atan: 'Inverse tangent', sqrt: 'Square root', sq: 'Square',
  inv: 'Reciprocal', pow10: 'Ten to the power', exp: 'E to the power', fact: 'Factorial', back: 'Backspace', clear: 'Clear',
  '÷': 'Divide', '×': 'Multiply', '−': 'Minus', '+': 'Plus', '^': 'Power', '.': 'Decimal point', '=': 'Equals',
};

// A floating, non-modal panel: the question stays visible while the calculator is open.
// It stays mounted when closed, so memory and the DEG/RAD choice are kept.
export default function Calculator({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [calc, setCalc] = useState(initialCalc);

  return (
    <div
      role="dialog"
      aria-label="Scientific calculator"
      className={
        open
          ? 'fixed inset-x-2 bottom-20 z-30 max-h-[75dvh] overflow-y-auto rounded-lg border bg-white p-3 text-gray-900 shadow-xl lg:inset-x-auto lg:bottom-4 lg:right-4 lg:w-80'
          : 'hidden'
      }
    >
      <div className="mb-2 flex items-center justify-between">
        <h2 className="font-semibold">Calculator</h2>
        <button type="button" onClick={onClose} className="min-h-11 rounded border px-3 text-sm">
          Close
        </button>
      </div>

      <div className="mb-1 flex gap-3 text-xs text-gray-600">
        <span>{calc.degrees ? 'DEG' : 'RAD'}</span>
        {calc.memory !== 0 && <span>M</span>}
      </div>
      <div
        aria-live="polite"
        aria-label="Calculator display"
        className="mb-3 min-h-12 break-all rounded border bg-gray-50 p-2 text-right text-xl"
      >
        {calc.expr || '0'}
      </div>

      <div className="grid grid-cols-5 gap-1.5">
        {ROWS.flat().map(([label, key]) => (
          <button
            key={key}
            type="button"
            aria-label={ARIA[key]}
            onClick={() => setCalc((prev) => press(prev, key))}
            className={`min-h-11 rounded border text-sm font-semibold ${
              key === '=' ? 'col-span-3 bg-blue-700 text-white' : 'bg-gray-100'
            }`}
          >
            {key === 'deg' ? (calc.degrees ? 'DEG' : 'RAD') : label}
          </button>
        ))}
      </div>
    </div>
  );
}
