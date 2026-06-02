import Link from "next/link";
import { prisma } from "@/lib/db";
import { QuoteBuilder, type CatalogPayload } from "./QuoteBuilder";

export const dynamic = "force-dynamic";

export default async function NewQuotePage() {
  const products = await prisma.product.findMany({
    orderBy: { createdAt: "asc" },
    include: {
      tiers: { orderBy: { sortOrder: "asc" } },
      features: {
        orderBy: { sortOrder: "asc" },
        include: { configs: true },
      },
    },
  });

  if (products.length === 0) {
    return (
      <div className="animate-fade-up mx-auto max-w-xl space-y-4">
        <Link
          href="/quotes"
          className="inline-flex items-center gap-1.5 text-sm text-zinc-600 transition hover:gap-2.5 hover:text-zinc-900"
        >
          <svg viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5">
            <path
              fillRule="evenodd"
              d="M15 10a.75.75 0 0 1-.75.75H7.612l2.158 1.96a.75.75 0 1 1-1.04 1.08l-3.5-3.25a.75.75 0 0 1 0-1.08l3.5-3.25a.75.75 0 1 1 1.04 1.08L7.612 9.25h6.638A.75.75 0 0 1 15 10Z"
              clipRule="evenodd"
            />
          </svg>
          Quotes
        </Link>
        <div className="glass rounded-3xl p-12 text-center">
          <h2 className="text-lg font-semibold text-zinc-900">No catalog yet</h2>
          <p className="mt-2 text-sm text-zinc-600">
            Create a product first, then build a quote.
          </p>
          <Link
            href="/catalog/products/new"
            className="lift mt-5 inline-flex items-center gap-2 rounded-full bg-gradient-to-br from-violet-600 via-fuchsia-600 to-rose-500 px-5 py-2.5 text-sm font-medium text-white shadow-lg shadow-fuchsia-500/30"
          >
            Create a product
          </Link>
        </div>
      </div>
    );
  }

  const catalog: CatalogPayload = products.map((p) => ({
    id: p.id,
    name: p.name,
    tiers: p.tiers.map((t) => ({
      id: t.id,
      name: t.name,
      basePricePerSeat: Number(t.basePricePerSeat),
    })),
    features: p.features.map((f) => ({
      id: f.id,
      name: f.name,
      configs: f.configs.map((c) => ({
        id: c.id,
        tierId: c.tierId,
        availability: c.availability,
        pricingModel: c.pricingModel,
        priceValue: c.priceValue ? Number(c.priceValue) : null,
      })),
    })),
  }));

  return (
    <div className="space-y-6">
      <div className="animate-fade-up">
        <Link
          href="/quotes"
          className="inline-flex items-center gap-1.5 text-sm text-zinc-600 transition hover:gap-2.5 hover:text-zinc-900"
        >
          <svg viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5">
            <path
              fillRule="evenodd"
              d="M15 10a.75.75 0 0 1-.75.75H7.612l2.158 1.96a.75.75 0 1 1-1.04 1.08l-3.5-3.25a.75.75 0 0 1 0-1.08l3.5-3.25a.75.75 0 1 1 1.04 1.08L7.612 9.25h6.638A.75.75 0 0 1 15 10Z"
              clipRule="evenodd"
            />
          </svg>
          Quotes
        </Link>
        <div className="mt-3">
          <div className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-700/80">
            New quote
          </div>
          <h1 className="mt-1 bg-gradient-to-br from-zinc-900 to-zinc-700 bg-clip-text text-3xl font-semibold tracking-tight text-transparent">
            Build a customer quote
          </h1>
        </div>
      </div>
      <QuoteBuilder catalog={catalog} />
    </div>
  );
}
