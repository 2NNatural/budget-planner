import "./globals.css";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Budget Planner",
  description: "Local-only reconciliation-first personal finance.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-w-[320px]">
        <header className="border-b border-border bg-white">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-1 px-4 py-3">
            <span className="mr-4 font-semibold tracking-tight">Budget&nbsp;Planner</span>
            <NavLink href="/">Inbox</NavLink>
            <NavLink href="/ledger">Ledger</NavLink>
            <NavLink href="/analytics">Analytics</NavLink>
            <NavLink href="/upload">Upload</NavLink>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
      </body>
    </html>
  );
}

function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="rounded-md px-3 py-1.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
    >
      {children}
    </Link>
  );
}
