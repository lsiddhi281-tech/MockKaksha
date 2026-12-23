'use client';

import { useExam } from './ExamProvider';
import { sectionLabel, type SectionInfo, type SectionKey } from './paletteLogic';

// Clicking a section jumps to its first question.
export default function SectionTabs({
  sections,
  activeKey,
  paperName,
}: {
  sections: SectionInfo[];
  activeKey: SectionKey;
  paperName: string;
}) {
  const { dispatch } = useExam();
  return (
    <nav aria-label="Sections" className="flex flex-wrap gap-2">
      {sections.map((s) => {
        const active = s.key === activeKey;
        return (
          <button
            key={s.key}
            type="button"
            aria-current={active ? 'true' : undefined}
            onClick={() => dispatch({ type: 'goto', index: s.indexes[0], now: Date.now() })}
            className={`min-h-11 rounded border px-4 text-sm font-semibold ${active ? 'bg-blue-700 text-white' : ''}`}
          >
            {sectionLabel(s.key, paperName)}
          </button>
        );
      })}
    </nav>
  );
}
