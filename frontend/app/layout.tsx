import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "DocuMind",
  description: "Chat with your PDFs: answers with page citations, summaries and data extraction.",
  // Icon used when an iPhone adds the app to the home screen
  icons: { apple: "/apple-touch-icon.png" },
  // On iPhone, open full screen (no Safari bars) when started from the home screen
  appleWebApp: { capable: true, title: "DocuMind", statusBarStyle: "default" },
};

// Phone screen settings: use the real screen width, and colour the phone's top bar
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover", // use the whole screen, including around the notch
  themeColor: "#4f46e5",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full bg-slate-50 text-slate-900">{children}</body>
    </html>
  );
}
