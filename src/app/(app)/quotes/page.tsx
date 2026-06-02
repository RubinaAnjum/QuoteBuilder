import Link from "next/link";
import { prisma } from "@/lib/db";
import { formatUSD } from "@/lib/pricing";

export const dynamic = "force-dynamic";

type Snapshot = {
  computed?: { total?: number };
};

export default async function QuotesListPage() {
  const quotes = await prisma.quote.findMany({
    orderBy: { createdAt: "desc" },
    include: { product: true, tier: true },
  });

  return (
    <div className="space-y-8">
      <div className="animate-fade-up flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-700/80">
            Quotes
          </div>
          <h1 className="mt-1 bg-gradient-to-br from-zinc-900 to-zinc-700 bg-clip-text text-4xl font-semibold tracking-tight text-transparent">
            All saved quotes
          </h1>
          <p className="mt-2 text-zinc-600">Open one to view it or share the URL.</p>
        </div>
        <Link
          href="/quotes/new"
          className="lift inline-flex items-center gap-2 rounded-full bg-gradient-to-br from-violet-600 via-fuchsia-600 to-rose-500 px-5 py-2.5 text-sm font-medium text-white shadow-lg shadow-fuchsia-500/30 hover:shadow-xl hover:shadow-fuchsia-500/40"
        >
          <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4">
            <path d="M10 3a1 1 0 0 1 1 1v5h5a1 1 0 1 1 0 2h-5v5a1 1 0 1 1-2 0v-5H4a1 1 0 1 1 0-2h5V4a1 1 0 0 1 1-1Z" />
          </svg>
          New quote
        </Link>
      </div>

      {quotes.length === 0 ? (
        <div className="glass animate-fade-up mx-auto max-w-xl rounded-3xl p-12 text-center">
          <p className="text-sm text-zinc-600">No quotes yet.</p>
          <Link
            href="/quotes/new"
            className="lift mt-5 inline-flex items-center gap-2 rounded-full bg-gradient-to-br from-violet-600 via-fuchsia-600 to-rose-500 px-5 py-2.5 text-sm font-medium text-white shadow-lg shadow-fuchsia-500/30"
          >
            Build your first quote
          </Link>
        </div>
      ) : (
        <ul className="glass stagger divide-y divide-white/50 overflow-hidden rounded-2xl">
          {quotes.map((q, i) => {
            const total = (q.snapshotJson as unknown as Snapshot | null)?.computed
              ?.total;
            return (
              <li
                key={q.id}
                className="animate-fade-up"
                style={{ animationDelay: `${i * 50}ms` }}
              >
                <Link
                  href={`/q/${q.id}`}
                  className="group flex items-center justify-between gap-4 px-6 py-4 transition hover:bg-white/60"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-zinc-900">{q.name}</div>
                    <div className="mt-0.5 truncate text-sm text-zinc-600">
                      {q.customerName} · {q.product.name} {q.tier.name} · {q.seats}{" "}
                      seats · {q.term.replace("_", " ").toLowerCase()}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="tnum font-mono text-base font-semibold text-zinc-900">
                      {typeof total === "number" ? formatUSD(total) : "—"}
                    </div>
                    <div className="mt-0.5 text-xs text-zinc-500">
                      {new Date(q.createdAt).toLocaleDateString()}
                    </div>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
