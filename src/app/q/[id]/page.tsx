import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { formatUSD, TERM_LABEL, type Term, type ComputedQuote } from "@/lib/pricing";
import { ShareLinkButton } from "./ShareLinkButton";

export const dynamic = "force-dynamic";

type Snapshot = {
  schemaVersion: number;
  product: { id: string; name: string };
  tier: { id: string; name: string; basePricePerSeat: number };
  seats: number;
  term: Term;
  discountPercent: number;
  addons: Array<{
    featureName: string;
    pricingModel: "FIXED" | "PER_SEAT" | "PERCENT_OF_PRODUCT";
    priceValue: number;
    addonSeats?: number;
  }>;
  computed: ComputedQuote;
};

export default async function PublicQuotePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const quote = await prisma.quote.findUnique({ where: { id } });
  if (!quote) notFound();

  const snap = quote.snapshotJson as unknown as Snapshot;
  const computed = snap.computed;

  return (
    <>
      <div className="mb-4 flex justify-end print:hidden">
        <ShareLinkButton />
      </div>

      <article className="glass-strong animate-fade-up overflow-hidden rounded-3xl">
        <header className="glass-dark relative overflow-hidden px-8 py-8 text-white">
          <div
            className="pointer-events-none absolute inset-0 opacity-70"
            aria-hidden="true"
          >
            <div className="absolute -left-16 -top-16 h-56 w-56 rounded-full bg-gradient-to-br from-violet-500/50 to-fuchsia-500/40 blur-3xl" />
            <div className="absolute -right-12 top-8 h-48 w-48 rounded-full bg-gradient-to-br from-sky-400/40 to-cyan-300/30 blur-3xl" />
          </div>
          <div className="relative">
            <div className="text-[10px] font-semibold uppercase tracking-[0.3em] text-zinc-300">
              Quote
            </div>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight">
              {quote.name}
            </h1>
            <div className="mt-4 flex flex-wrap items-baseline gap-x-5 gap-y-1 text-sm text-zinc-200">
              <span className="font-medium text-white">{snap.product.name}</span>
              <span className="text-zinc-500">·</span>
              <span>{snap.tier.name} tier</span>
              <span className="text-zinc-500">·</span>
              <span>
                <span className="font-medium text-white">{snap.seats}</span> seats
              </span>
              <span className="text-zinc-500">·</span>
              <span>{TERM_LABEL[snap.term]} term</span>
            </div>
          </div>
        </header>

        <section className="grid gap-6 px-8 py-7 sm:grid-cols-2 bg-white/50 backdrop-blur">
          <Box label="Customer">{quote.customerName}</Box>
          <Box label="Quote date">{quote.quoteDate.toLocaleDateString()}</Box>
          <Box label="Valid until">{quote.validUntil.toLocaleDateString()}</Box>
          <Box label="Term">
            {TERM_LABEL[snap.term]} ({computed.termMonths} months
            {computed.termDiscountPercent > 0
              ? `, ${computed.termDiscountPercent}% discount on per-seat price`
              : ""}
            )
          </Box>
          <Box label="Product">{snap.product.name}</Box>
          <Box label="Tier">{snap.tier.name}</Box>
          <Box label="Seats">{snap.seats}</Box>
          <Box label="Base price">
            {formatUSD(snap.tier.basePricePerSeat)} / seat / mo
          </Box>
        </section>

        <section className="border-t border-white/60 bg-white/70 px-8 py-7 backdrop-blur">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-[10px] font-semibold uppercase tracking-[0.25em] text-violet-700">
              Cost breakdown
            </h2>
            {computed.termDiscountAmount > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/70 bg-emerald-50/80 px-3 py-1 text-xs font-semibold text-emerald-800">
                <svg viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5">
                  <path
                    fillRule="evenodd"
                    d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z"
                    clipRule="evenodd"
                  />
                </svg>
                {computed.termDiscountPercent}% {TERM_LABEL[snap.term].toLowerCase()}{" "}
                discount auto-applied · saves {formatUSD(computed.termDiscountAmount)}
              </span>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-zinc-300/70 text-left text-[10px] uppercase tracking-[0.15em] text-zinc-500">
                  <th className="py-2.5 pr-4 font-semibold">Line item</th>
                  <th className="py-2.5 pr-4 font-semibold">How it was calculated</th>
                  <th className="py-2.5 pr-4 font-semibold">Notes</th>
                  <th className="py-2.5 text-right font-semibold">Amount (USD)</th>
                </tr>
              </thead>
              <tbody>
                {computed.lineItems.map((li, i) => (
                  <tr
                    key={i}
                    className="animate-fade-up border-b border-zinc-100 align-top"
                    style={{ animationDelay: `${i * 60}ms` }}
                  >
                    <td className="py-3 pr-4 font-medium text-zinc-900">{li.label}</td>
                    <td className="py-3 pr-4 font-mono text-xs text-zinc-700">
                      {li.formula}
                    </td>
                    <td className="py-3 pr-4 text-xs text-zinc-500">{li.note}</td>
                    <td className="tnum py-3 text-right font-mono text-zinc-900">
                      {formatUSD(li.amount)}
                    </td>
                  </tr>
                ))}

                <tr className="border-b border-zinc-100">
                  <td className="py-3 pr-4 font-medium text-zinc-700">Subtotal</td>
                  <td />
                  <td />
                  <td className="tnum py-3 text-right font-mono text-zinc-900">
                    {formatUSD(computed.subtotal)}
                  </td>
                </tr>

                {computed.manualDiscountAmount > 0 && (
                  <tr className="border-b border-zinc-100">
                    <td className="py-3 pr-4 font-medium text-zinc-700">
                      Overall discount ({computed.manualDiscountPercent}%)
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs text-zinc-700">
                      {formatUSD(computed.subtotal)} ×{" "}
                      {computed.manualDiscountPercent}%
                    </td>
                    <td />
                    <td className="tnum py-3 text-right font-mono text-rose-700">
                      −{formatUSD(computed.manualDiscountAmount)}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="mt-5 overflow-hidden rounded-2xl bg-gradient-to-br from-violet-600 via-fuchsia-600 to-rose-500 p-[1px] shadow-xl shadow-fuchsia-500/20">
            <div className="rounded-[15px] bg-white/95 px-6 py-5 backdrop-blur">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-700">
                  Total
                </span>
                <span className="tnum bg-gradient-to-br from-violet-700 via-fuchsia-700 to-rose-600 bg-clip-text font-mono text-3xl font-bold tracking-tight text-transparent">
                  {formatUSD(computed.total)}
                </span>
              </div>
            </div>
          </div>
        </section>

        <footer className="border-t border-white/60 bg-white/60 px-8 py-4 text-xs text-zinc-500 backdrop-blur">
          Prices in USD. Term discounts apply to the per-seat product price only.
          Add-on pricing is per the catalog at quote time.
        </footer>
      </article>
    </>
  );
}

function Box({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-500">
        {label}
      </div>
      <div className="mt-1 text-sm font-medium text-zinc-900">{children}</div>
    </div>
  );
}
