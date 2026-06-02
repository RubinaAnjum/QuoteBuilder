import { describe, expect, it } from "vitest";
import { computeQuote } from "./pricing";

describe("computeQuote", () => {
  it("matches the Acme sample quote (Growth tier, 25 seats, Annual, SSO + 5-seat API)", () => {
    const result = computeQuote({
      productName: "Analytics Suite",
      tierName: "Growth",
      basePricePerSeat: 50,
      seats: 25,
      term: "ANNUAL",
      addons: [
        { featureName: "Single Sign-On (SSO)", pricingModel: "FIXED", priceValue: 200 },
        {
          featureName: "API access",
          pricingModel: "PER_SEAT",
          priceValue: 50,
          addonSeats: 5,
        },
      ],
    });

    expect(result.lineItems[0].amount).toBe(12750); // 25 × 50 × 12 × 0.85
    expect(result.lineItems[1].amount).toBe(2400); // 200 × 12
    expect(result.lineItems[2].amount).toBe(3000); // 5 × 50 × 12
    expect(result.subtotal).toBe(18150);
    expect(result.total).toBe(18150);
  });

  it("FIXED add-on multiplies by term months and ignores seats", () => {
    const r = computeQuote({
      productName: "X",
      tierName: "T",
      basePricePerSeat: 100,
      seats: 10,
      term: "TWO_YEAR",
      addons: [{ featureName: "F", pricingModel: "FIXED", priceValue: 500 }],
    });
    // 24 months × $500 = $12,000
    expect(r.lineItems[1].amount).toBe(12000);
  });

  it("PER_SEAT add-on uses its own seat count, not the product's", () => {
    const r = computeQuote({
      productName: "X",
      tierName: "T",
      basePricePerSeat: 100,
      seats: 25,
      term: "ANNUAL",
      addons: [
        {
          featureName: "API",
          pricingModel: "PER_SEAT",
          priceValue: 50,
          addonSeats: 5,
        },
      ],
    });
    expect(r.lineItems[1].amount).toBe(3000); // 5 × 50 × 12
  });

  it("PER_SEAT add-on falls back to product seats when addonSeats is omitted", () => {
    const r = computeQuote({
      productName: "X",
      tierName: "T",
      basePricePerSeat: 100,
      seats: 25,
      term: "MONTHLY",
      addons: [{ featureName: "API", pricingModel: "PER_SEAT", priceValue: 10 }],
    });
    expect(r.lineItems[1].amount).toBe(250); // 25 × 10 × 1
  });

  it("PERCENT_OF_PRODUCT is computed against undiscounted base × months", () => {
    const r = computeQuote({
      productName: "X",
      tierName: "T",
      basePricePerSeat: 50,
      seats: 25,
      term: "ANNUAL",
      addons: [
        {
          featureName: "Anomaly",
          pricingModel: "PERCENT_OF_PRODUCT",
          priceValue: 10,
        },
      ],
    });
    // Base undiscounted = 25 × 50 × 12 = 15000; 10% = 1500
    expect(r.lineItems[1].amount).toBe(1500);
  });

  it("term discount applies only to the per-seat product price (15% for annual)", () => {
    const r = computeQuote({
      productName: "X",
      tierName: "T",
      basePricePerSeat: 50,
      seats: 25,
      term: "ANNUAL",
      addons: [],
    });
    expect(r.lineItems[0].amount).toBe(12750);
  });

  it("two-year term applies 25% discount on per-seat price", () => {
    const r = computeQuote({
      productName: "X",
      tierName: "T",
      basePricePerSeat: 100,
      seats: 10,
      term: "TWO_YEAR",
      addons: [],
    });
    // 10 × 100 × 24 × 0.75 = 18000
    expect(r.lineItems[0].amount).toBe(18000);
  });

  it("monthly term has zero term discount", () => {
    const r = computeQuote({
      productName: "X",
      tierName: "T",
      basePricePerSeat: 100,
      seats: 10,
      term: "MONTHLY",
      addons: [],
    });
    expect(r.lineItems[0].amount).toBe(1000);
  });

  it("manual discount stacks on top of term discount and subtotal", () => {
    const r = computeQuote({
      productName: "X",
      tierName: "T",
      basePricePerSeat: 100,
      seats: 10,
      term: "ANNUAL",
      addons: [{ featureName: "Fixed", pricingModel: "FIXED", priceValue: 100 }],
      discountPercent: 10,
    });
    // base = 10 × 100 × 12 × 0.85 = 10200
    // fixed = 100 × 12 = 1200
    // subtotal = 11400, manual 10% = 1140, total = 10260
    expect(r.subtotal).toBe(11400);
    expect(r.manualDiscountAmount).toBe(1140);
    expect(r.total).toBe(10260);
  });

  it("clamps manual discount to 0-100", () => {
    const r = computeQuote({
      productName: "X",
      tierName: "T",
      basePricePerSeat: 100,
      seats: 10,
      term: "MONTHLY",
      addons: [],
      discountPercent: 150,
    });
    expect(r.manualDiscountPercent).toBe(100);
    expect(r.total).toBe(0);
  });

  it("handles zero seats without producing NaN", () => {
    const r = computeQuote({
      productName: "X",
      tierName: "T",
      basePricePerSeat: 100,
      seats: 0,
      term: "ANNUAL",
      addons: [{ featureName: "F", pricingModel: "PERCENT_OF_PRODUCT", priceValue: 50 }],
    });
    expect(r.total).toBe(0);
  });

  it("reports term-discount savings on annual (15% of base × 12)", () => {
    const r = computeQuote({
      productName: "X",
      tierName: "T",
      basePricePerSeat: 50,
      seats: 25,
      term: "ANNUAL",
      addons: [],
    });
    // gross = 25 × 50 × 12 = 15,000; net = 12,750; savings = 2,250
    expect(r.baseBeforeTermDiscount).toBe(15000);
    expect(r.termDiscountAmount).toBe(2250);
    expect(r.termDiscountPercent).toBe(15);
  });

  it("reports term-discount savings on two-year (25% of base × 24)", () => {
    const r = computeQuote({
      productName: "X",
      tierName: "T",
      basePricePerSeat: 100,
      seats: 10,
      term: "TWO_YEAR",
      addons: [],
    });
    // gross = 10 × 100 × 24 = 24,000; net = 18,000; savings = 6,000
    expect(r.baseBeforeTermDiscount).toBe(24000);
    expect(r.termDiscountAmount).toBe(6000);
    expect(r.termDiscountPercent).toBe(25);
  });

  it("reports zero term-discount savings on monthly", () => {
    const r = computeQuote({
      productName: "X",
      tierName: "T",
      basePricePerSeat: 100,
      seats: 10,
      term: "MONTHLY",
      addons: [],
    });
    expect(r.termDiscountAmount).toBe(0);
    expect(r.termDiscountPercent).toBe(0);
  });

  it("emits a formula string for every line item", () => {
    const r = computeQuote({
      productName: "X",
      tierName: "T",
      basePricePerSeat: 50,
      seats: 25,
      term: "ANNUAL",
      addons: [
        { featureName: "Fixed", pricingModel: "FIXED", priceValue: 200 },
        { featureName: "Seat", pricingModel: "PER_SEAT", priceValue: 50, addonSeats: 5 },
        { featureName: "Pct", pricingModel: "PERCENT_OF_PRODUCT", priceValue: 10 },
      ],
    });
    for (const li of r.lineItems) {
      expect(li.formula.length).toBeGreaterThan(0);
    }
  });
});
