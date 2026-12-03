// Layout for every page that needs login: sidebar on the left, page on the right
// (on phones the sidebar becomes a slide-in menu, see AppShell).
// "(app)" is a route group: it groups pages without adding "/app" to the URL.

import AppShell from "@/components/AppShell";
import AuthProvider from "@/components/AuthProvider";
import DocumentsProvider from "@/components/DocumentsProvider";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      {/* Shares the document list between the sidebar and the pages */}
      <DocumentsProvider>
        <AppShell>{children}</AppShell>
      </DocumentsProvider>
    </AuthProvider>
  );
}
