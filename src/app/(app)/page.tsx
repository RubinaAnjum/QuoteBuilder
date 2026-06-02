import Link from "next/link";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Home() {
  const products = await prisma.product.findMany({
    orderBy: { createdAt: "asc" },
    include: { tiers: true, features: true },
  });

  return (
    <div className="space-y-10">
      <div className="animate-fade-up flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-700/80">
            Catalog
          </div>
          <h1 className="mt-1 bg-gradient-to-br from-zinc-900 via-zinc-800 to-zinc-700 bg-clip-text text-4xl font-semibold tracking-tight text-transparent">
            Products &amp; pricing
          </h1>
          <p className="mt-2 max-w-xl text-zinc-600">
            Set up products, tiers, features, and add-on pricing — the building
            blocks every quote draws from.
          </p>
        </div>
        <Link
          href="/catalog/products/new"
          className="lift inline-flex items-center gap-2 rounded-full bg-gradient-to-br from-zinc-900 to-zinc-700 px-5 py-2.5 text-sm font-medium text-white shadow-lg shadow-zinc-900/25 hover:shadow-xl hover:shadow-zinc-900/30"
        >
          <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4">
            <path d="M10 3a1 1 0 0 1 1 1v5h5a1 1 0 1 1 0 2h-5v5a1 1 0 1 1-2 0v-5H4a1 1 0 1 1 0-2h5V4a1 1 0 0 1 1-1Z" />
          </svg>
          New product
        </Link>
      </div>

      {products.length === 0 ? (
        <div className="glass animate-fade-up mx-auto max-w-xl rounded-3xl p-12 text-center">
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white shadow-lg shadow-violet-500/30">
            <svg viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5">
              <path d="M10 3a1 1 0 0 1 1 1v5h5a1 1 0 1 1 0 2h-5v5a1 1 0 1 1-2 0v-5H4a1 1 0 1 1 0-2h5V4a1 1 0 0 1 1-1Z" />
            </svg>
          </div>
          <h2 className="mt-5 text-xl font-semibold text-zinc-900">
            No products yet
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-zinc-600">
            Start by creating a product — for example,{" "}
            <span className="font-mono text-zinc-900">Analytics Suite</span>{" "}
            with Starter / Growth / Enterprise tiers.
          </p>
          <Link
            href="/catalog/products/new"
            className="lift mt-6 inline-flex items-center gap-2 rounded-full bg-gradient-to-br from-violet-600 via-fuchsia-600 to-rose-500 px-5 py-2.5 text-sm font-medium text-white shadow-lg shadow-fuchsia-500/30 hover:shadow-xl hover:shadow-fuchsia-500/40"
          >
            Create your first product
          </Link>
        </div>
      ) : (
        <ul className="stagger grid gap-5 sm:grid-cols-2">
          {products.map((p, i) => (
            <li key={p.id} className="animate-fade-up">
              <Link
                href={`/catalog/products/${p.id}`}
                className="glass lift group relative block overflow-hidden rounded-2xl p-6"
                style={{ animationDelay: `${i * 60}ms` }}
              >
                <div className="pointer-events-none absolute -right-12 -top-12 h-32 w-32 rounded-full bg-gradient-to-br from-violet-400/40 to-fuchsia-400/30 blur-2xl transition group-hover:scale-125 group-hover:opacity-80" />
                <div className="relative">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-lg font-semibold tracking-tight text-zinc-900">
                      {p.name}
                    </h3>
                    <span className="shrink-0 rounded-full border border-white/60 bg-white/70 px-2.5 py-0.5 text-xs font-medium text-zinc-600 backdrop-blur">
                      {p.tiers.length} tier{p.tiers.length === 1 ? "" : "s"} ·{" "}
                      {p.features.length} feature
                      {p.features.length === 1 ? "" : "s"}
                    </span>
                  </div>
                  {p.description && (
                    <p className="mt-2 line-clamp-2 text-sm text-zinc-600">
                      {p.description}
                    </p>
                  )}
                  <div className="mt-5 flex items-center gap-1.5 text-xs font-semibold text-violet-700 transition group-hover:gap-2.5">
                    Open catalog
                    <svg
                      viewBox="0 0 20 20"
                      fill="currentColor"
                      className="h-3.5 w-3.5"
                    >
                      <path
                        fillRule="evenodd"
                        d="M5 10a.75.75 0 0 1 .75-.75h6.638L10.23 7.29a.75.75 0 1 1 1.04-1.08l3.5 3.25a.75.75 0 0 1 0 1.08l-3.5 3.25a.75.75 0 1 1-1.04-1.08l2.158-1.96H5.75A.75.75 0 0 1 5 10Z"
                        clipRule="evenodd"
                      />
                    </svg>
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
