'use client';

import { useEffect, useRef } from 'react';
import type { SectionKey } from './paletteLogic';
import { sectionLabel } from './paletteLogic';
import type { SummaryCounts, SummaryRow } from './summary';

export default function SubmitDialog({
  open,
  rows,
  total,
  timeLeft,
  paperName,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  rows: SummaryRow[];
  total: SummaryCounts;
  timeLeft: string;
  paperName: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const cell = 'px-2 py-1 text-right';
  const name = (key: SectionKey) => sectionLabel(key, paperName);

  return (
    <dialog
      ref={ref}
      aria-labelledby="submit-title"
      onClose={onCancel}
      className="m-auto w-[min(34rem,94vw)] rounded-lg bg-white p-5 text-gray-900 backdrop:bg-black/50"
    >
      <h2 id="submit-title" className="mb-1 text-lg font-bold">
        Submit your test?
      </h2>
      <p className="mb-3 text-sm">
        Time left: <strong>{timeLeft}</strong>. You cannot change your answers after submitting.
      </p>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b">
              <th className="px-2 py-1 text-left">Section</th>
              <th className={cell}>Questions</th>
              <th className={cell}>Answered</th>
              <th className={cell}>Not answered</th>
              <th className={cell}>Marked</th>
              <th className={cell}>Not visited</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key} className="border-b">
                <td className="px-2 py-1">{name(r.key)}</td>
                <td className={cell}>{r.questions}</td>
                <td className={cell}>{r.answered}</td>
                <td className={cell}>{r.notAnswered}</td>
                <td className={cell}>{r.marked}</td>
                <td className={cell}>{r.notVisited}</td>
              </tr>
            ))}
            {rows.length > 1 && (
              <tr className="font-semibold">
                <td className="px-2 py-1">Total</td>
                <td className={cell}>{total.questions}</td>
                <td className={cell}>{total.answered}</td>
                <td className={cell}>{total.notAnswered}</td>
                <td className={cell}>{total.marked}</td>
                <td className={cell}>{total.notVisited}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-gray-600">
        Questions that are answered and also marked for review are counted as answered, and their answers are evaluated.
        “Marked” means marked for review with no answer.
      </p>

      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <button type="button" autoFocus onClick={onCancel} className="min-h-11 rounded border px-4">
          Keep working
        </button>
        <button type="button" onClick={onConfirm} className="min-h-11 rounded bg-blue-700 px-4 font-semibold text-white">
          Submit test
        </button>
      </div>
    </dialog>
  );
}
