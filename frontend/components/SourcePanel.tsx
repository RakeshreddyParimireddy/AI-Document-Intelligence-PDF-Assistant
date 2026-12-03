"use client";

// Shows the text an answer was based on.
// - Big screens (lg and wider): a panel on the right, always visible.
// - Phones and tablets: a sheet that slides up from the bottom when a citation is tapped.

import type { SourceGroup } from "@/components/CitationChip";

export default function SourcePanel({
  source,
  onClose,
}: {
  source: SourceGroup | null;
  onClose: () => void;
}) {
  return (
    <>
      {/* Dark background behind the bottom sheet; tapping it closes the sheet */}
      {source && (
        <div aria-hidden onClick={onClose} className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden" />
      )}
      <aside
        className={`shrink-0 flex-col bg-white lg:static lg:flex lg:w-80 lg:border-l lg:border-slate-200 ${
          source
            ? "fixed inset-x-0 bottom-0 z-40 flex max-h-[75dvh] rounded-t-2xl pb-[env(safe-area-inset-bottom)] shadow-2xl lg:max-h-none lg:rounded-none lg:pb-0 lg:shadow-none"
            : "hidden"
        }`}
      >
      <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
        <h2 className="text-sm font-semibold text-slate-900">Source</h2>
        {source && (
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-sm leading-none text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close source"
          >
            ✕
          </button>
        )}
      </div>

      {source ? (
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          <div>
            <p className="truncate text-sm font-medium text-slate-900" title={source.document}>
              {source.document}
            </p>
            <p className="text-xs text-slate-500">Page {source.page}</p>
          </div>
          {source.snippets.map((snippet, i) => (
            <blockquote
              key={i}
              className="rounded-lg border-l-4 border-indigo-400 bg-indigo-50/50 px-4 py-3 text-sm leading-relaxed text-slate-700"
            >
              {snippet}
              {snippet.length >= 300 && "…"}
            </blockquote>
          ))}
        </div>
      ) : (
        <p className="p-5 text-sm text-slate-500">
          Click a citation under an answer to see the text it came from.
        </p>
      )}
      </aside>
    </>
  );
}
