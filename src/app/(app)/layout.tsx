import Link from "next/link";

export default function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-white/40 bg-white/55 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3.5">
          <Link
            href="/"
            className="group flex items-center gap-2.5 text-base font-semibold tracking-tight text-zinc-900"
          >
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-violet-500 via-fuchsia-500 to-rose-500 text-white text-sm font-bold shadow-lg shadow-violet-500/30 transition group-hover:scale-105 group-hover:rotate-3">
              M
            </span>
            <span className="bg-gradient-to-br from-zinc-900 via-zinc-700 to-zinc-900 bg-clip-text">
              Monetizely Quoting
            </span>
          </Link>
          <nav className="flex items-center gap-1 text-sm">
            <Link
              href="/"
              className="rounded-full px-3.5 py-1.5 font-medium text-zinc-700 transition hover:bg-white/70 hover:text-zinc-900 hover:shadow-sm"
            >
              Catalog
            </Link>
            <Link
              href="/quotes"
              className="rounded-full px-3.5 py-1.5 font-medium text-zinc-700 transition hover:bg-white/70 hover:text-zinc-900 hover:shadow-sm"
            >
              Quotes
            </Link>
            <Link
              href="/quotes/new"
              className="ml-2 rounded-full bg-gradient-to-br from-zinc-900 to-zinc-700 px-4 py-1.5 text-sm font-medium text-white shadow-md shadow-zinc-900/20 transition hover:shadow-lg hover:shadow-zinc-900/30 hover:brightness-110"
            >
              + New quote
            </Link>
          </nav>
        </div>
      </header>
      <main className="flex-1">
        <div className="mx-auto max-w-6xl px-6 py-10">{children}</div>
      </main>
    </>
  );
}
