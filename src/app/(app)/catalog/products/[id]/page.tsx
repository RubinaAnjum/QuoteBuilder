import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { CatalogEditor } from "./CatalogEditor";

export const dynamic = "force-dynamic";

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const product = await prisma.product.findUnique({
    where: { id },
    include: {
      tiers: { orderBy: { sortOrder: "asc" } },
      features: {
        orderBy: { sortOrder: "asc" },
        include: { configs: true },
      },
    },
  });
  if (!product) notFound();

  return (
    <div className="space-y-8">
      <div className="animate-fade-up">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm text-zinc-600 transition hover:gap-2.5 hover:text-zinc-900"
        >
          <svg viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5">
            <path
              fillRule="evenodd"
              d="M15 10a.75.75 0 0 1-.75.75H7.612l2.158 1.96a.75.75 0 1 1-1.04 1.08l-3.5-3.25a.75.75 0 0 1 0-1.08l3.5-3.25a.75.75 0 1 1 1.04 1.08L7.612 9.25h6.638A.75.75 0 0 1 15 10Z"
              clipRule="evenodd"
            />
          </svg>
          Catalog
        </Link>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-700/80">
              Product
            </div>
            <h1 className="mt-1 bg-gradient-to-br from-zinc-900 to-zinc-700 bg-clip-text text-3xl font-semibold tracking-tight text-transparent">
              {product.name}
            </h1>
            {product.description && (
              <p className="mt-1.5 text-zinc-600">{product.description}</p>
            )}
          </div>
          <Link
            href={`/quotes/new?productId=${product.id}`}
            className="lift inline-flex items-center gap-2 rounded-full bg-gradient-to-br from-violet-600 via-fuchsia-600 to-rose-500 px-5 py-2.5 text-sm font-medium text-white shadow-lg shadow-fuchsia-500/30 hover:shadow-xl hover:shadow-fuchsia-500/40"
          >
            Build a quote
            <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4">
              <path
                fillRule="evenodd"
                d="M5 10a.75.75 0 0 1 .75-.75h6.638L10.23 7.29a.75.75 0 1 1 1.04-1.08l3.5 3.25a.75.75 0 0 1 0 1.08l-3.5 3.25a.75.75 0 1 1-1.04-1.08l2.158-1.96H5.75A.75.75 0 0 1 5 10Z"
                clipRule="evenodd"
              />
            </svg>
          </Link>
        </div>
      </div>

      <CatalogEditor
        productId={product.id}
        initialTiers={product.tiers.map((t) => ({
          id: t.id,
          name: t.name,
          basePricePerSeat: Number(t.basePricePerSeat),
          sortOrder: t.sortOrder,
        }))}
        initialFeatures={product.features.map((f) => ({
          id: f.id,
          name: f.name,
          sortOrder: f.sortOrder,
          configs: f.configs.map((c) => ({
            id: c.id,
            tierId: c.tierId,
            availability: c.availability,
            pricingModel: c.pricingModel,
            priceValue: c.priceValue ? Number(c.priceValue) : null,
          })),
        }))}
      />
    </div>
  );
}
