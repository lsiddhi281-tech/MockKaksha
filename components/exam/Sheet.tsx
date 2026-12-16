'use client';

import { useEffect, useRef, type ReactNode } from 'react';

// A panel that slides up from the bottom of the screen on phones. It uses the browser's own
// <dialog>, which keeps focus inside, closes on Escape and returns focus afterwards.
export default function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose(); // a tap on the dark area closes it
      }}
      className="m-0 mt-auto max-h-[85dvh] w-full max-w-none overflow-y-auto rounded-t-xl bg-white p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] text-gray-900 backdrop:bg-black/50"
    >
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-semibold">{title}</h2>
        <button type="button" onClick={onClose} className="min-h-11 rounded border px-4 text-sm">
          Close
        </button>
      </div>
      {open && children}
    </dialog>
  );
}
