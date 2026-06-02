"use client";

import { useMemo, useState, useTransition } from "react";
import { computeQuote, formatUSD, TERM_LABEL, type Term } from "@/lib/pricing";
import { createQuote } from "./actions";

type Availability = "INCLUDED" | "ADDON" | "NOT_AVAILABLE";
type PricingModel = "FIXED" | "PER_SEAT" | "PERCENT_OF_PRODUCT";

export type CatalogPayload = Array<{
  id: string;
  name: string;
  tiers: Array<{ id: string; name: string; basePricePerSeat: number }>;
  features: Array<{
    id: string;
    name: string;
    configs: Array<{
      id: string;
      tierId: string;
      availability: Availability;
      pricingModel: PricingModel | null;
      priceValue: number | null;
    }>;
  }>;
}>;

const PRICING_DESC: Record<PricingModel, (price: number) => string> = {
  FIXED: (p) => `${formatUSD(p)} / mo (flat)`,
  PER_SEAT: (p) => `${formatUSD(p)} per seat / mo`,
  PERCENT_OF_PRODUCT: (p) => `${p}% of product cost`,
};

const TERMS: Term[] = ["MONTHLY", "ANNUAL", "TWO_YEAR"];

type AddonState = { configId: string; selected: boolean; seats?: number };

export function QuoteBuilder({ catalog }: { catalog: CatalogPayload }) {
  const [name, setName] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [productId, setProductId] = useState(catalog[0]?.id ?? "");
  const product = catalog.find((p) => p.id === productId) ?? catalog[0];
  const [tierId, setTierId] = useState(product?.tiers[0]?.id ?? "");
  const tier = product?.tiers.find((t) => t.id === tierId) ?? product?.tiers[0];
  const [seats, setSeats] = useState(10);
  const [term, setTerm] = useState<Term>("ANNUAL");
  const [discountPercent, setDiscountPercent] = useState(0);
  const [addonState, setAddonState] = useState<Record<string, AddonState>>({});
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onProductChange(id: string) {
    setProductId(id);
    const p = catalog.find((x) => x.id === id);
    setTierId(p?.tiers[0]?.id ?? "");
    setAddonState({});
  }

  function onTierChange(id: string) {
    setTierId(id);
    setAddonState({});
  }

  const availableAddons = useMemo(() => {
    if (!product || !tier) return [];
    return product.features
      .map((f) => {
        const cfg = f.configs.find((c) => c.tierId === tier.id);
        if (!cfg || cfg.availability !== "ADDON" || !cfg.pricingModel || cfg.priceValue === null) {
          return null;
        }
        return {
          configId: cfg.id,
          featureName: f.name,
          pricingModel: cfg.pricingModel,
          priceValue: cfg.priceValue,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [product, tier]);

  const includedFeatures = useMemo(() => {
    if (!product || !tier) return [];
    return product.features
      .filter((f) =>
        f.configs.some((c) => c.tierId === tier.id && c.availability === "INCLUDED")
      )
      .map((f) => f.name);
  }, [product, tier]);

  const selectedAddons = availableAddons
    .filter((a) => addonState[a.configId]?.selected)
    .map((a) => ({
      featureName: a.featureName,
      pricingModel: a.pricingModel,
      priceValue: a.priceValue,
      addonSeats: a.pricingModel === "PER_SEAT" ? addonState[a.configId]?.seats ?? seats : undefined,
    }));

  const preview = product && tier
    ? computeQuote({
        productName: product.name,
        tierName: tier.name,
        basePricePerSeat: tier.basePricePerSeat,
        seats,
        term,
        discountPercent,
        addons: selectedAddons,
      })
    : null;

  function submit() {
    if (!product || !tier) return;
    setError(null);
    if (!name.trim() || !customerName.trim()) {
      setError("Quote name and customer name are required.");
      return;
    }
    startTransition(async () => {
      try {
        await createQuote({
          name: name.trim(),
          customerName: customerName.trim(),
          productId: product.id,
          tierId: tier.id,
          seats,
          term,
          discountPercent,
          addons: availableAddons
            .filter((a) => addonState[a.configId]?.selected)
            .map((a) => ({
              featureTierConfigId: a.configId,
              seats:
                a.pricingModel === "PER_SEAT"
                  ? addonState[a.configId]?.seats ?? seats
                  : undefined,
            })),
        });
      } catch (e) {
        // redirect() throws an internal error, ignore
        if (e instanceof Error && /NEXT_REDIRECT/.test(e.message)) return;
        setError(e instanceof Error ? e.message : "Failed to save");
      }
    });
  }

  if (!product || !tier) {
    return <p>No product available — add one in the catalog first.</p>;
  }

  return (
    <div className="animate-fade-up grid gap-8 lg:grid-cols-3">
      <div className="stagger space-y-6 lg:col-span-2">
        <Section title="Quote details">
          <Field label="Quote name">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Acme Corp - Q3 2026 proposal"
              className={inputCls}
            />
          </Field>
          <Field label="Customer name">
            <input
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Acme Corporation"
              className={inputCls}
            />
          </Field>
        </Section>

        <Section title="Product &amp; tier">
          <Field label="Product">
            <select
              value={productId}
              onChange={(e) => onProductChange(e.target.value)}
              className={inputCls}
            >
              {catalog.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Tier">
            <div className="grid grid-cols-3 gap-2.5">
              {product.tiers.map((t) => {
                const active = t.id === tier.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onTierChange(t.id)}
                    className={`relative overflow-hidden rounded-xl border px-4 py-3 text-left text-sm transition active:scale-[0.98] ${
                      active
                        ? "border-transparent bg-gradient-to-br from-zinc-900 to-zinc-700 text-white shadow-lg shadow-zinc-900/30"
                        : "border-white/70 bg-white/55 text-zinc-800 backdrop-blur hover:border-violet-300/70 hover:bg-white/80"
                    }`}
                  >
                    {active && (
                      <span className="pointer-events-none absolute -right-6 -top-6 h-16 w-16 rounded-full bg-violet-400/40 blur-2xl" />
                    )}
                    <span className="relative block font-semibold tracking-tight">
                      {t.name}
                    </span>
                    <span
                      className={`relative block text-xs ${active ? "text-zinc-300" : "text-zinc-500"}`}
                    >
                      {formatUSD(t.basePricePerSeat)} / seat / mo
                    </span>
                  </button>
                );
              })}
            </div>
          </Field>

          {includedFeatures.length > 0 && (
            <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/70 p-3 text-xs text-emerald-800 backdrop-blur">
              <span className="font-semibold">Included in this tier: </span>
              {includedFeatures.join(", ")}
            </div>
          )}
        </Section>

        <Section title="Seats &amp; term">
          <Field label="Seats">
            <input
              type="number"
              min={1}
              value={seats}
              onChange={(e) => setSeats(Math.max(1, Number(e.target.value || 1)))}
              className={inputCls}
            />
          </Field>
          <Field label="Term length">
            <div className="grid grid-cols-3 gap-2.5">
              {TERMS.map((t) => {
                const active = t === term;
                const discount = t === "ANNUAL" ? "15% off" : t === "TWO_YEAR" ? "25% off" : null;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTerm(t)}
                    className={`relative overflow-hidden rounded-xl border px-3 py-3 text-sm transition active:scale-[0.98] ${
                      active
                        ? "border-transparent bg-gradient-to-br from-violet-600 via-fuchsia-600 to-rose-500 text-white shadow-lg shadow-fuchsia-500/30"
                        : "border-white/70 bg-white/55 text-zinc-800 backdrop-blur hover:border-violet-300/70 hover:bg-white/80"
                    }`}
                  >
                    <span className="block font-semibold">{TERM_LABEL[t]}</span>
                    {discount && (
                      <span
                        className={`mt-0.5 block text-[10px] font-semibold uppercase tracking-wider ${active ? "text-white/85" : "text-violet-700"}`}
                      >
                        {discount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </Field>
        </Section>

        <Section title="Add-ons">
          {availableAddons.length === 0 ? (
            <p className="rounded-xl border border-white/60 bg-white/40 p-4 text-sm text-zinc-500 backdrop-blur">
              No add-ons available for this tier.
            </p>
          ) : (
            <ul className="space-y-2">
              {availableAddons.map((a) => {
                const st = addonState[a.configId];
                const selected = !!st?.selected;
                return (
                  <li key={a.configId}>
                    <label
                      className={`block cursor-pointer rounded-xl border p-3.5 transition ${
                        selected
                          ? "border-violet-300/70 bg-gradient-to-br from-violet-50/80 via-fuchsia-50/60 to-white/70 shadow-sm shadow-violet-500/10"
                          : "border-white/60 bg-white/55 hover:border-violet-200 hover:bg-white/70"
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={(e) =>
                            setAddonState((prev) => ({
                              ...prev,
                              [a.configId]: {
                                configId: a.configId,
                                selected: e.target.checked,
                                seats: prev[a.configId]?.seats,
                              },
                            }))
                          }
                          className="mt-0.5 h-4 w-4 rounded border-zinc-300 text-violet-600 accent-violet-600"
                        />
                        <div className="flex-1">
                          <div className="flex flex-wrap items-baseline gap-2">
                            <span className="font-semibold text-zinc-900">
                              {a.featureName}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                                a.pricingModel === "FIXED"
                                  ? "bg-sky-100 text-sky-700"
                                  : a.pricingModel === "PER_SEAT"
                                    ? "bg-amber-100 text-amber-800"
                                    : "bg-emerald-100 text-emerald-700"
                              }`}
                            >
                              {a.pricingModel === "FIXED"
                                ? "Fixed"
                                : a.pricingModel === "PER_SEAT"
                                  ? "Per seat"
                                  : "% of product"}
                            </span>
                          </div>
                          <div className="mt-0.5 text-xs text-zinc-600">
                            {PRICING_DESC[a.pricingModel](a.priceValue)}
                          </div>
                          {selected && a.pricingModel === "PER_SEAT" && (
                            <div className="animate-fade-up mt-3 flex flex-wrap items-center gap-2">
                              <label className="text-xs font-medium text-zinc-700">
                                Seats for this add-on:
                              </label>
                              <input
                                type="number"
                                min={1}
                                value={st?.seats ?? seats}
                                onClick={(e) => e.stopPropagation()}
                                onChange={(e) =>
                                  setAddonState((prev) => ({
                                    ...prev,
                                    [a.configId]: {
                                      ...(prev[a.configId] ?? {
                                        configId: a.configId,
                                        selected: true,
                                      }),
                                      seats: Math.max(1, Number(e.target.value || 1)),
                                    },
                                  }))
                                }
                                className="glass-input w-24 rounded-lg px-2.5 py-1 text-sm"
                              />
                              <span className="text-xs text-zinc-500">
                                (defaults to {seats}, independent of product seats)
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
        </Section>

        <Section title="Discount">
          <Field label="Overall discount (%)">
            <input
              type="number"
              min={0}
              max={100}
              step="0.5"
              value={discountPercent}
              onChange={(e) =>
                setDiscountPercent(
                  Math.min(100, Math.max(0, Number(e.target.value || 0)))
                )
              }
              className={inputCls}
            />
          </Field>
        </Section>

        <div className="flex items-center justify-end gap-3">
          {error && (
            <span className="rounded-full bg-rose-100 px-3 py-1 text-sm font-medium text-rose-700">
              {error}
            </span>
          )}
          <button
            onClick={submit}
            disabled={isPending}
            className="lift inline-flex items-center gap-2 rounded-full bg-gradient-to-br from-violet-600 via-fuchsia-600 to-rose-500 px-6 py-2.5 text-sm font-semibold text-white shadow-lg shadow-fuchsia-500/30 transition hover:shadow-xl hover:shadow-fuchsia-500/40 disabled:opacity-60"
          >
            {isPending ? (
              <>
                <svg viewBox="0 0 24 24" className="h-4 w-4 animate-spin" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <circle cx="12" cy="12" r="9" opacity="0.25" />
                  <path d="M21 12a9 9 0 0 0-9-9" />
                </svg>
                Saving…
              </>
            ) : (
              <>
                Save quote
                <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4">
                  <path
                    fillRule="evenodd"
                    d="M5 10a.75.75 0 0 1 .75-.75h6.638L10.23 7.29a.75.75 0 1 1 1.04-1.08l3.5 3.25a.75.75 0 0 1 0 1.08l-3.5 3.25a.75.75 0 1 1-1.04-1.08l2.158-1.96H5.75A.75.75 0 0 1 5 10Z"
                    clipRule="evenodd"
                  />
                </svg>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Live preview */}
      <aside className="lg:sticky lg:top-24 lg:self-start">
        <div className="glass overflow-hidden rounded-2xl">
          <div className="glass-dark relative overflow-hidden px-6 py-5 text-white">
            <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-gradient-to-br from-violet-500/60 to-fuchsia-500/60 blur-2xl" />
            <div className="relative">
              <h2 className="text-[10px] font-semibold uppercase tracking-[0.2em] text-zinc-400">
                Live preview
              </h2>
              <p className="mt-1 text-xs text-zinc-300">
                Updates instantly — recomputed server-side on save.
              </p>
            </div>
          </div>
          {preview && (
            <div className="space-y-3 p-6 text-sm text-zinc-900">
              {preview.termDiscountAmount > 0 && (
                <div
                  key={`term-${preview.termDiscountPercent}-${preview.termDiscountAmount}`}
                  className="animate-fade-up flex items-center justify-between gap-2 rounded-xl border border-emerald-200/70 bg-gradient-to-br from-emerald-50/90 to-teal-50/70 px-3 py-2 text-xs"
                >
                  <span className="flex items-center gap-1.5 font-semibold text-emerald-800">
                    <svg
                      viewBox="0 0 20 20"
                      fill="currentColor"
                      className="h-4 w-4 text-emerald-600"
                    >
                      <path
                        fillRule="evenodd"
                        d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z"
                        clipRule="evenodd"
                      />
                    </svg>
                    {preview.termDiscountPercent}% {TERM_LABEL[term].toLowerCase()}{" "}
                    discount auto-applied
                  </span>
                  <span className="tnum font-mono font-semibold text-emerald-800">
                    saves {formatUSD(preview.termDiscountAmount)}
                  </span>
                </div>
              )}
              {preview.lineItems.map((li, i) => (
                <div
                  key={`${li.label}-${i}`}
                  className="animate-fade-up border-b border-zinc-100/80 pb-3 last:border-b-0 last:pb-0"
                  style={{ animationDuration: "300ms" }}
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="font-medium text-zinc-900">{li.label}</span>
                    <span className="tnum font-mono text-zinc-900">
                      {formatUSD(li.amount)}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-zinc-500">{li.formula}</div>
                </div>
              ))}
              <div className="flex items-baseline justify-between border-t border-zinc-200 pt-3 text-sm">
                <span className="text-zinc-600">Subtotal</span>
                <span className="tnum font-mono text-zinc-900">
                  {formatUSD(preview.subtotal)}
                </span>
              </div>
              {preview.manualDiscountAmount > 0 && (
                <div className="animate-fade-up flex items-baseline justify-between text-sm">
                  <span className="text-zinc-600">
                    Discount ({preview.manualDiscountPercent}%)
                  </span>
                  <span className="tnum font-mono text-rose-700">
                    −{formatUSD(preview.manualDiscountAmount)}
                  </span>
                </div>
              )}
              <div className="mt-2 rounded-xl bg-gradient-to-br from-violet-100/80 via-fuchsia-100/60 to-rose-100/50 p-4">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs font-semibold uppercase tracking-[0.15em] text-violet-700">
                    Total
                  </span>
                  <span
                    key={preview.total}
                    className="tnum animate-fade-up bg-gradient-to-br from-violet-700 to-fuchsia-700 bg-clip-text font-mono text-2xl font-bold tracking-tight text-transparent"
                    style={{ animationDuration: "260ms" }}
                  >
                    {formatUSD(preview.total)}
                  </span>
                </div>
                <div className="mt-1 text-[11px] text-zinc-600">
                  {preview.termMonths} month{preview.termMonths === 1 ? "" : "s"} contract
                </div>
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}

const inputCls = "glass-input w-full rounded-xl px-3.5 py-2.5 text-sm text-zinc-900";

function Section({ title, children }: { title: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="glass animate-fade-up rounded-2xl p-6">
      <h2 className="mb-4 text-base font-semibold tracking-tight text-zinc-900">
        {title}
      </h2>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-zinc-700">{label}</span>
      {children}
    </label>
  );
}
