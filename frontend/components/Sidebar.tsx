"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";
import { useDocuments } from "@/components/DocumentsProvider";
import type { DocumentStatus } from "@/lib/api";

const NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: "▦" },
  { href: "/chats", label: "Multi-doc chat", icon: "⧉" },
];

const STATUS_DOT: Record<DocumentStatus, string> = {
  processing: "bg-amber-400 animate-pulse",
  ready: "bg-emerald-500",
  failed: "bg-red-500",
};

// open / onClose only matter on phones, where the sidebar is a slide-in menu
export default function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const { documents } = useDocuments();

  return (
    <aside
      className={`fixed inset-y-0 left-0 z-40 flex w-72 max-w-[85vw] shrink-0 flex-col border-r border-slate-200 bg-white transition-transform duration-200 md:static md:w-64 md:translate-x-0 ${
        open ? "translate-x-0 shadow-xl" : "-translate-x-full"
      }`}
    >
      {/* Logo (+ close button on phones) */}
      <div className="flex items-center gap-2 px-6 py-5">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white">
          D
        </span>
        <span className="flex-1 text-lg font-semibold text-slate-900">DocuMind</span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close menu"
          className="rounded-lg p-2 leading-none text-slate-500 hover:bg-slate-100 md:hidden"
        >
          ✕
        </button>
      </div>

      {/* Main navigation */}
      <nav className="space-y-1 px-3">
        {NAV_ITEMS.map((item) => {
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onClose}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm md:py-2 font-medium ${
                active ? "bg-indigo-50 text-indigo-700" : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <span aria-hidden>{item.icon}</span>
              {item.label}
            </Link>
          );
        })}
      </nav>

      {/* Documents list */}
      <div className="mt-6 flex-1 overflow-y-auto px-3">
        <p className="px-3 text-xs font-semibold uppercase tracking-wide text-slate-400">
          Documents
        </p>
        {documents.length === 0 ? (
          <p className="px-3 py-2 text-sm text-slate-400">No documents yet</p>
        ) : (
          <ul className="mt-1 space-y-0.5">
            {documents.map((doc) => {
              const href = `/documents/${doc.id}`;
              const active = pathname === href;
              return (
                <li key={doc.id}>
                  <Link
                    href={href}
                    title={doc.filename}
                    onClick={onClose}
                    className={`flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm md:py-1.5 ${
                      active ? "bg-indigo-50 text-indigo-700" : "text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    <span
                      aria-label={doc.status}
                      className={`h-2 w-2 shrink-0 rounded-full ${STATUS_DOT[doc.status]}`}
                    />
                    <span className="truncate">{doc.filename}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Current user + log out */}
      {/* pb-[...]: keep clear of the iPhone's home bar */}
      <div className="border-t border-slate-200 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <p className="truncate text-sm text-slate-700" title={user.email}>
          {user.email}
        </p>
        <button
          type="button"
          onClick={logout}
          className="mt-2 text-sm font-medium text-slate-500 hover:text-red-600"
        >
          Log out
        </button>
      </div>
    </aside>
  );
}
