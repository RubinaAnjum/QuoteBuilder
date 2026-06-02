// Pricing engine — pure, deterministic, and the source of truth for every number
// shown on a quote. Kept free of Prisma/DB types so it can be unit-tested in
// isolation and reused by both the live builder preview and the saved snapshot.

export type PricingModel = "FIXED" | "PER_SEAT" | "PERCENT_OF_PRODUCT";
export type Term = "MONTHLY" | "ANNUAL" | "TWO_YEAR";

export const TERM_MONTHS: Record<Term, number> = {
  MONTHLY: 1,
  ANNUAL: 12,
  TWO_YEAR: 24,
};

export const TERM_DISCOUNT: Record<Term, number> = {
  MONTHLY: 0,
  ANNUAL: 0.15,
  TWO_YEAR: 0.25,
};

export const TERM_LABEL: Record<Term, string> = {
  MONTHLY: "Monthly",
  ANNUAL: "Annual",
  TWO_YEAR: "Two-year",
};

export interface AddonInput {
  /** Feature name, used for display. */
  featureName: string;
  /** Pricing model for this add-on at the chosen tier. */
  pricingModel: PricingModel;
  /** Add-on price value (USD for FIXED/PER_SEAT, percent integer for PERCENT_OF_PRODUCT). */
  priceValue: number;
  /** Seat count for PER_SEAT add-ons (independent of the product's seats). Ignored for other models. */
  addonSeats?: number;
}

export interface QuoteInput {
  productName: string;
  tierName: string;
  basePricePerSeat: number;
  seats: number;
  term: Term;
  addons: AddonInput[];
  /** Overall manual discount, percent 0-100. Applied last, after term discount + add-ons. */
  discountPercent?: number;
}

export interface LineItem {
  label: string;
  formula: string;
  note?: string;
  amount: number;
}

export interface ComputedQuote {
  lineItems: LineItem[];
  subtotal: number;
  manualDiscountPercent: number;
  manualDiscountAmount: number;
  total: number;
  termMonths: number;
  termDiscountPercent: number;
  /** Dollars saved by the auto-applied term discount on the per-seat product price. */
  termDiscountAmount: number;
  /** Undiscounted base for reference (seats × pricePerSeat × months). */
  baseBeforeTermDiscount: number;
}

const usd = (n: number) =>
  `$${n.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

/** Round to two decimals to avoid floating-point fuzz showing up on the quote. */
const round2 = (n: number) => Math.round(n * 100) / 100;

export function computeQuote(input: QuoteInput): ComputedQuote {
  const months = TERM_MONTHS[input.term];
  const termDiscount = TERM_DISCOUNT[input.term];
  const manualPct = Math.min(Math.max(input.discountPercent ?? 0, 0), 100);

  const lineItems: LineItem[] = [];

  // Base product line — the only line the term discount applies to.
  const baseMonthly = input.seats * input.basePricePerSeat;
  const baseGross = baseMonthly * months;
  const baseAmount = round2(baseGross * (1 - termDiscount));
  const termPart =
    termDiscount > 0
      ? ` × (1 - ${Math.round(termDiscount * 100)}% ${TERM_LABEL[input.term].toLowerCase()} discount)`
      : "";
  lineItems.push({
    label: `${input.productName} - ${input.tierName} tier`,
    formula: `${input.seats} seats × ${usd(input.basePricePerSeat)} per seat per month × ${months} month${months === 1 ? "" : "s"}${termPart}`,
    note: "Base product cost",
    amount: baseAmount,
  });

  for (const addon of input.addons) {
    let amount = 0;
    let formula = "";
    let note = "";

    switch (addon.pricingModel) {
      case "FIXED": {
        amount = round2(addon.priceValue * months);
        formula = `${usd(addon.priceValue)} per month × ${months} month${months === 1 ? "" : "s"}`;
        note = "Fixed monthly add-on price";
        break;
      }
      case "PER_SEAT": {
        const seats = addon.addonSeats ?? input.seats;
        amount = round2(seats * addon.priceValue * months);
        formula = `${seats} seat${seats === 1 ? "" : "s"} × ${usd(addon.priceValue)} per seat per month × ${months} month${months === 1 ? "" : "s"}`;
        note =
          seats === input.seats
            ? "Per-seat add-on"
            : `Per-seat add-on (independent seat count: ${seats}, vs ${input.seats} on the product)`;
        break;
      }
      case "PERCENT_OF_PRODUCT": {
        // Applied to the undiscounted product price × term — keeps the math
        // legible and matches how SaaS contracts typically describe % add-ons.
        amount = round2((addon.priceValue / 100) * baseGross);
        formula = `${addon.priceValue}% of (${input.seats} seats × ${usd(input.basePricePerSeat)} × ${months} month${months === 1 ? "" : "s"})`;
        note = "Percent-of-product add-on";
        break;
      }
    }

    lineItems.push({
      label: `Add-on: ${addon.featureName}`,
      formula,
      note,
      amount,
    });
  }

  const subtotal = round2(lineItems.reduce((s, li) => s + li.amount, 0));
  const manualDiscountAmount = round2(subtotal * (manualPct / 100));
  const total = round2(subtotal - manualDiscountAmount);
  const termDiscountAmount = round2(baseGross - baseAmount);

  return {
    lineItems,
    subtotal,
    manualDiscountPercent: manualPct,
    manualDiscountAmount,
    total,
    termMonths: months,
    termDiscountPercent: Math.round(termDiscount * 100),
    termDiscountAmount,
    baseBeforeTermDiscount: round2(baseGross),
  };
}

export const formatUSD = (n: number) =>
  n.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
