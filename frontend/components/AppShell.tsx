"use client";

// The frame around every logged-in page.
// - Laptop / tablet (md and wider): sidebar always on the left, page on the right.
// - Phone: a top bar with a ☰ button; the sidebar slides in from the left when tapped.

import { useState } from "react";
import Sidebar from "@/components/Sidebar";

export default function AppShell({ children }: { children: React.ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    // h-dvh = the visible screen height (h-screen is too tall on phones,
    // because it ignores the browser's address bar)
    <div className="flex h-dvh">
      <Sidebar open={menuOpen} onClose={() => setMenuOpen(false)} />

      {/* Dark background behind the open menu on phones; tapping it closes the menu */}
      {menuOpen && (
        <div
          aria-hidden
          onClick={() => setMenuOpen(false)}
          className="fixed inset-0 z-30 bg-slate-900/40 md:hidden"
        />
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar, only on phones */}
        <header className="flex shrink-0 items-center gap-3 border-b border-slate-200 bg-white px-4 py-3 md:hidden">
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Open menu"
            className="-ml-1 rounded-lg p-2 text-xl leading-none text-slate-700 hover:bg-slate-100"
          >
            ☰
          </button>
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-xs font-bold text-white">
            D
          </span>
          <span className="font-semibold text-slate-900">DocuMind</span>
        </header>

        <main className="min-h-0 flex-1 overflow-y-auto bg-slate-50">{children}</main>
      </div>
    </div>
  );
}
