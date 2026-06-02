"use client";

import { useMemo, useState, useTransition } from "react";
import { saveCatalog, removeFeature, removeTier } from "./actions";

type Availability = "INCLUDED" | "ADDON" | "NOT_AVAILABLE";
type PricingModel = "FIXED" | "PER_SEAT" | "PERCENT_OF_PRODUCT";

type Tier = {
  id: string;
  name: string;
  basePricePerSeat: number;
  sortOrder: number;
  isNew?: boolean;
};

type Cell = {
  id?: string;
  tierId: string;
  availability: Availability;
  pricingModel: PricingModel | null;
  priceValue: number | null;
};

type Feature = {
  id?: string;
  name: string;
  sortOrder: number;
  configs: Cell[];
  isNew?: boolean;
};

type Props = {
  productId: string;
  initialTiers: Omit<Tier, "isNew">[];
  initialFeatures: Feature[];
};

const AVAILABILITY_LABEL: Record<Availability, string> = {
  INCLUDED: "Included",
  ADDON: "Add-on",
  NOT_AVAILABLE: "Not available",
};

const PRICING_MODEL_LABEL: Record<PricingModel, string> = {
  FIXED: "Fixed monthly $",
  PER_SEAT: "$ per seat / mo",
  PERCENT_OF_PRODUCT: "% of product",
};

let nextLocalId = 1;
const localId = (prefix: string) => `${prefix}:${nextLocalId++}`;

export function CatalogEditor({ productId, initialTiers, initialFeatures }: Props) {
  const [tiers, setTiers] = useState<Tier[]>(
    initialTiers.length > 0
      ? initialTiers
      : [{ id: localId("tier"), name: "Starter", basePricePerSeat: 0, sortOrder: 0, isNew: true }]
  );
  const [features, setFeatures] = useState<Feature[]>(initialFeatures);
  const [isPending, startTransition] = useTransition();
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [error, setError] = useState<string | null>(null);

  const tierIds = useMemo(() => tiers.map((t) => t.id), [tiers]);

  function getCell(feature: Feature, tierId: string): Cell {
    return (
      feature.configs.find((c) => c.tierId === tierId) ?? {
        tierId,
        availability: "NOT_AVAILABLE",
        pricingModel: null,
        priceValue: null,
      }
    );
  }

  function updateCell(featureIdx: number, tierId: string, patch: Partial<Cell>) {
    setFeatures((prev) => {
      const next = [...prev];
      const f = { ...next[featureIdx] };
      const existing = f.configs.find((c) => c.tierId === tierId);
      if (existing) {
        f.configs = f.configs.map((c) => (c.tierId === tierId ? { ...c, ...patch } : c));
      } else {
        f.configs = [
          ...f.configs,
          {
            tierId,
            availability: "NOT_AVAILABLE",
            pricingModel: null,
            priceValue: null,
            ...patch,
          },
        ];
      }
      next[featureIdx] = f;
      return next;
    });
  }

  function addTier() {
    const newId = localId("tier");
    setTiers((t) => [
      ...t,
      { id: newId, name: `Tier ${t.length + 1}`, basePricePerSeat: 0, sortOrder: t.length, isNew: true },
    ]);
  }

  function addFeature() {
    setFeatures((f) => [
      ...f,
      { name: "New feature", sortOrder: f.length, configs: [], isNew: true },
    ]);
  }

  function deleteTier(tier: Tier) {
    setError(null);
    if (tier.isNew) {
      // Never persisted — just drop locally, and strip any cells referencing it.
      setTiers((t) => t.filter((x) => x.id !== tier.id));
      setFeatures((arr) =>
        arr.map((f) => ({ ...f, configs: f.configs.filter((c) => c.tierId !== tier.id) }))
      );
      return;
    }
    if (!confirm(`Remove tier "${tier.name}"? This also removes its add-on pricing for every feature.`)) {
      return;
    }
    startTransition(async () => {
      const res = await removeTier(productId, tier.id);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setTiers((t) => t.filter((x) => x.id !== tier.id));
      setFeatures((arr) =>
        arr.map((f) => ({ ...f, configs: f.configs.filter((c) => c.tierId !== tier.id) }))
      );
    });
  }

  function deleteFeature(feature: Feature, idx: number) {
    setError(null);
    if (feature.isNew || !feature.id) {
      setFeatures((arr) => arr.filter((_, i) => i !== idx));
      return;
    }
    if (!confirm(`Remove feature "${feature.name}"? Its availability + pricing in every tier will be removed.`)) {
      return;
    }
    startTransition(async () => {
      const res = await removeFeature(productId, feature.id!);
      if (!res.ok) {
        setError("error" in res ? (res as { error: string }).error : "Failed to remove feature");
        return;
      }
      setFeatures((arr) => arr.filter((_, i) => i !== idx));
    });
  }

  function save() {
    setError(null);
    startTransition(async () => {
      try {
        await saveCatalog({
          productId,
          tiers: tiers.map((t) => ({
            id: t.isNew ? undefined : t.id,
            name: t.name,
            basePricePerSeat: t.basePricePerSeat,
            sortOrder: t.sortOrder,
          })),
          features: features.map((f) => ({
            id: f.isNew ? undefined : f.id,
            name: f.name,
            sortOrder: f.sortOrder,
            cells: tierIds.map((tid) => {
              const c = getCell(f, tid);
              return {
                tierId: tid,
                availability: c.availability,
                pricingModel: c.availability === "ADDON" ? c.pricingModel : null,
                priceValue: c.availability === "ADDON" ? c.priceValue : null,
              };
            }),
          })),
        });
        setSavedAt(new Date());
        // Mark all as no-longer-new (the server has IDs; reload to pick them up).
        window.location.reload();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Save failed");
      }
    });
  }

  return (
    <div className="animate-fade-up space-y-8">
      {/* Tiers section */}
      <section className="glass rounded-2xl p-7">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-zinc-900">Tiers</h2>
            <p className="text-sm text-zinc-600">
              Set the per-seat monthly price for each tier of this product.
            </p>
          </div>
          <button
            type="button"
            onClick={addTier}
            className="lift rounded-full border border-white/70 bg-white/70 px-3.5 py-1.5 text-sm font-medium text-zinc-700 shadow-sm hover:bg-white"
          >
            + Add tier
          </button>
        </div>
        <div className="stagger grid gap-4 sm:grid-cols-3">
          {tiers.map((tier, idx) => (
            <div
              key={tier.id}
              className="group lift animate-fade-up relative rounded-2xl border border-white/60 bg-white/55 p-5 backdrop-blur"
            >
              <button
                type="button"
                aria-label={`Remove ${tier.name}`}
                onClick={() => deleteTier(tier)}
                disabled={isPending}
                className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full border border-transparent text-zinc-400 opacity-0 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 focus:opacity-100 group-hover:opacity-100 disabled:cursor-not-allowed"
              >
                <svg viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5">
                  <path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z" />
                </svg>
              </button>
              <label className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.15em] text-zinc-500">
                Tier name
              </label>
              <input
                value={tier.name}
                onChange={(e) =>
                  setTiers((t) =>
                    t.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x))
                  )
                }
                className="glass-input w-full rounded-lg px-3 py-1.5 text-sm font-semibold text-zinc-900"
              />
              <label className="mt-3 mb-1 block text-[10px] font-semibold uppercase tracking-[0.15em] text-zinc-500">
                Base $ / seat / mo
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-sm font-medium text-zinc-400">
                  $
                </span>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={tier.basePricePerSeat}
                  onChange={(e) =>
                    setTiers((t) =>
                      t.map((x, i) =>
                        i === idx
                          ? { ...x, basePricePerSeat: Number(e.target.value || 0) }
                          : x
                      )
                    )
                  }
                  className="glass-input w-full rounded-lg py-1.5 pl-7 pr-2 text-sm font-medium text-zinc-900"
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Feature matrix */}
      <section className="glass rounded-2xl p-7">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-zinc-900">
              Features &amp; availability matrix
            </h2>
            <p className="text-sm text-zinc-600">
              For each feature, pick whether it&apos;s included, an add-on, or not
              available in each tier.
            </p>
          </div>
          <button
            type="button"
            onClick={addFeature}
            className="lift rounded-full border border-white/70 bg-white/70 px-3.5 py-1.5 text-sm font-medium text-zinc-700 shadow-sm hover:bg-white"
          >
            + Add feature
          </button>
        </div>

        {features.length === 0 ? (
          <div className="rounded-lg border border-dashed border-zinc-300 bg-zinc-50/40 p-8 text-center text-sm text-zinc-500">
            No features yet. Add one to start mapping availability across tiers.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-white/60 bg-white/40 backdrop-blur">
            <table className="min-w-full border-separate border-spacing-0 text-sm">
              <thead>
                <tr className="bg-gradient-to-br from-violet-50/80 via-fuchsia-50/60 to-rose-50/60 backdrop-blur">
                  <th className="sticky left-0 z-10 border-b border-white/70 bg-inherit px-4 py-3 text-left text-[10px] font-semibold uppercase tracking-[0.15em] text-zinc-700">
                    Feature
                  </th>
                  {tiers.map((t) => (
                    <th
                      key={t.id}
                      className="border-b border-white/70 px-4 py-3 text-left text-[10px] font-semibold uppercase tracking-[0.15em] text-zinc-700"
                    >
                      {t.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {features.map((f, fIdx) => (
                  <tr
                    key={f.id ?? `new-${fIdx}`}
                    className="group transition-colors hover:bg-white/60"
                  >
                    <td className="sticky left-0 z-10 border-t border-white/60 bg-white/50 px-3 py-3 align-top backdrop-blur">
                      <div className="flex items-center gap-2">
                        <input
                          value={f.name}
                          onChange={(e) =>
                            setFeatures((arr) =>
                              arr.map((x, i) => (i === fIdx ? { ...x, name: e.target.value } : x))
                            )
                          }
                          className="glass-input w-48 rounded-lg px-3 py-1.5 text-sm font-medium text-zinc-900"
                        />
                        <button
                          type="button"
                          aria-label={`Remove ${f.name}`}
                          onClick={() => deleteFeature(f, fIdx)}
                          disabled={isPending}
                          className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-transparent text-zinc-400 opacity-0 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 focus:opacity-100 group-hover:opacity-100 disabled:cursor-not-allowed"
                        >
                          <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4">
                            <path
                              fillRule="evenodd"
                              d="M8.75 1A2.75 2.75 0 0 0 6 3.75v.443a39.97 39.97 0 0 0-2.948.346.75.75 0 1 0 .236 1.482l.041-.006.95 12.345A2.75 2.75 0 0 0 7.022 21h5.957a2.75 2.75 0 0 0 2.743-2.64l.95-12.345.041.006a.75.75 0 0 0 .236-1.482A40.04 40.04 0 0 0 14 4.193v-.443A2.75 2.75 0 0 0 11.25 1h-2.5ZM10 4c.84 0 1.673.025 2.5.075V3.75c0-.69-.56-1.25-1.25-1.25h-2.5c-.69 0-1.25.56-1.25 1.25v.325C8.327 4.025 9.16 4 10 4ZM8.58 7.72a.75.75 0 0 0-1.5.06l.3 7.5a.75.75 0 1 0 1.5-.06l-.3-7.5Zm4.34.06a.75.75 0 1 0-1.5-.06l-.3 7.5a.75.75 0 1 0 1.5.06l.3-7.5Z"
                              clipRule="evenodd"
                            />
                          </svg>
                        </button>
                      </div>
                    </td>
                    {tiers.map((t) => {
                      const cell = getCell(f, t.id);
                      const isAddon = cell.availability === "ADDON";
                      const isIncluded = cell.availability === "INCLUDED";
                      return (
                        <td
                          key={t.id}
                          className="border-t border-white/60 px-3 py-3 align-top"
                        >
                          <select
                            value={cell.availability}
                            onChange={(e) =>
                              updateCell(fIdx, t.id, {
                                availability: e.target.value as Availability,
                                pricingModel:
                                  e.target.value === "ADDON"
                                    ? cell.pricingModel ?? "FIXED"
                                    : null,
                                priceValue:
                                  e.target.value === "ADDON" ? cell.priceValue ?? 0 : null,
                              })
                            }
                            className={`w-full rounded-lg border px-2.5 py-1.5 text-xs font-semibold shadow-sm transition focus:outline-none focus:ring-2 ${
                              isIncluded
                                ? "border-emerald-300/70 bg-emerald-100/70 text-emerald-800 focus:ring-emerald-300"
                                : isAddon
                                  ? "border-amber-300/70 bg-amber-100/70 text-amber-900 focus:ring-amber-300"
                                  : "border-white/70 bg-white/70 text-zinc-600 focus:ring-zinc-300"
                            }`}
                          >
                            {(Object.keys(AVAILABILITY_LABEL) as Availability[]).map((k) => (
                              <option key={k} value={k}>
                                {AVAILABILITY_LABEL[k]}
                              </option>
                            ))}
                          </select>
                          {isAddon && (
                            <div className="animate-fade-up mt-2 space-y-1.5 rounded-xl border border-amber-200/70 bg-amber-50/70 p-2 backdrop-blur">
                              <select
                                value={cell.pricingModel ?? "FIXED"}
                                onChange={(e) =>
                                  updateCell(fIdx, t.id, {
                                    pricingModel: e.target.value as PricingModel,
                                  })
                                }
                                className="glass-input w-full rounded-md px-2 py-1 text-xs text-zinc-800"
                              >
                                {(Object.keys(PRICING_MODEL_LABEL) as PricingModel[]).map((k) => (
                                  <option key={k} value={k}>
                                    {PRICING_MODEL_LABEL[k]}
                                  </option>
                                ))}
                              </select>
                              <input
                                type="number"
                                min={0}
                                step="0.01"
                                value={cell.priceValue ?? 0}
                                onChange={(e) =>
                                  updateCell(fIdx, t.id, {
                                    priceValue: Number(e.target.value || 0),
                                  })
                                }
                                className="glass-input w-full rounded-md px-2 py-1 text-xs font-medium text-zinc-800"
                              />
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="sticky bottom-4 z-10 flex items-center justify-end gap-3">
        <div className="glass flex items-center gap-3 rounded-full px-4 py-2">
          {error && (
            <span className="text-sm font-medium text-rose-600">{error}</span>
          )}
          {savedAt && !error && (
            <span className="flex items-center gap-1.5 text-sm font-medium text-emerald-700">
              <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4">
                <path
                  fillRule="evenodd"
                  d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z"
                  clipRule="evenodd"
                />
              </svg>
              Saved at {savedAt.toLocaleTimeString()}
            </span>
          )}
          <button
            onClick={save}
            disabled={isPending}
            className="lift inline-flex items-center gap-2 rounded-full bg-gradient-to-br from-violet-600 via-fuchsia-600 to-rose-500 px-5 py-2 text-sm font-semibold text-white shadow-lg shadow-fuchsia-500/30 transition hover:shadow-xl hover:shadow-fuchsia-500/40 disabled:opacity-60"
          >
            {isPending ? (
              <>
                <svg
                  viewBox="0 0 24 24"
                  className="h-4 w-4 animate-spin"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                >
                  <circle cx="12" cy="12" r="9" opacity="0.25" />
                  <path d="M21 12a9 9 0 0 0-9-9" />
                </svg>
                Saving…
              </>
            ) : (
              "Save catalog"
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
