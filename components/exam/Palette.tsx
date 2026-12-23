'use client';

import { memo, useCallback, useRef, type KeyboardEvent } from 'react';
import { useExam } from './ExamProvider';
import { statusOf, type PaletteStatus } from './examState';
import { countStatuses } from './paletteLogic';

const COLUMNS = 5;

export const STATUS_LABEL: Record<PaletteStatus, string> = {
  notVisited: 'Not visited',
  notAnswered: 'Not answered',
  answered: 'Answered',
  marked: 'Marked for review',
  answeredMarked: 'Answered and marked for review',
};

// Colour AND shape AND text together, so the palette works without colour vision.
// Squares: not visited, not answered, answered. Circles: marked states.
const LOOK: Record<PaletteStatus, string> = {
  notVisited: 'rounded-md bg-gray-300 text-gray-900',
  notAnswered: 'rounded-md bg-red-600 text-white',
  answered: 'rounded-md bg-green-700 text-white',
  marked: 'rounded-full bg-purple-700 text-white',
  answeredMarked: 'rounded-full bg-purple-700 text-white',
};

const LEGEND_ORDER: PaletteStatus[] = ['answered', 'notAnswered', 'notVisited', 'marked', 'answeredMarked'];

const PaletteButton = memo(function PaletteButton({
  index,
  status,
  current,
  onSelect,
}: {
  index: number;
  status: PaletteStatus;
  current: boolean;
  onSelect: (index: number) => void;
}) {
  return (
    <button
      type="button"
      data-qi={index}
      aria-label={`Question ${index + 1}, ${STATUS_LABEL[status].toLowerCase()}`}
      aria-current={current ? 'true' : undefined}
      onClick={() => onSelect(index)}
      className={`relative h-11 w-full font-semibold ${LOOK[status]} ${current ? 'ring-2 ring-blue-500 ring-offset-2' : ''}`}
    >
      {index + 1}
      {status === 'answeredMarked' && (
        <span aria-hidden="true" className="absolute right-1 top-0 text-xs">
          ✓
        </span>
      )}
    </button>
  );
});

export default function Palette({ indexes, sectionName }: { indexes: number[]; sectionName: string }) {
  const { state, dispatch } = useExam();
  const gridRef = useRef<HTMLDivElement>(null);
  const select = useCallback((i: number) => dispatch({ type: 'goto', index: i, now: Date.now() }), [dispatch]);
  const counts = countStatuses(state, indexes);

  // Arrow keys move between palette buttons. Enter or Space opens the focused question.
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-qi]');
    if (!el) return;
    const pos = indexes.indexOf(Number(el.dataset.qi));
    let next = pos;
    if (e.key === 'ArrowRight') next = pos + 1;
    else if (e.key === 'ArrowLeft') next = pos - 1;
    else if (e.key === 'ArrowDown') next = pos + COLUMNS;
    else if (e.key === 'ArrowUp') next = pos - COLUMNS;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = indexes.length - 1;
    else return;
    e.preventDefault();
    next = Math.max(0, Math.min(indexes.length - 1, next));
    gridRef.current?.querySelector<HTMLElement>(`[data-qi="${indexes[next]}"]`)?.focus();
  };

  return (
    <aside aria-label="Question palette" className="rounded border p-4">
      <h3 className="font-semibold">Question palette</h3>
      <p className="mb-3 text-sm opacity-70">{sectionName}</p>

      <div ref={gridRef} onKeyDown={onKeyDown} className="mb-4 grid grid-cols-5 gap-2">
        {indexes.map((i) => (
          <PaletteButton
            key={i}
            index={i}
            status={statusOf(state, state.questionIds[i])}
            current={i === state.current}
            onSelect={select}
          />
        ))}
      </div>

      <ul className="space-y-2 text-sm" aria-label="Legend">
        {LEGEND_ORDER.map((status) => (
          <li key={status} className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className={`inline-flex h-7 w-7 shrink-0 items-center justify-center text-xs font-semibold ${LOOK[status]}`}
            >
              {counts[status]}
            </span>
            <span>{STATUS_LABEL[status]}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs opacity-70">{indexes.length} questions in this section</p>
    </aside>
  );
}
