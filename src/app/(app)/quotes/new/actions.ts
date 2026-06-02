"use server";

import { prisma } from "@/lib/db";
import { computeQuote, type Term } from "@/lib/pricing";
import { redirect } from "next/navigation";
import type { Prisma } from "@prisma/client";

export type SelectedAddon = {
  featureTierConfigId: string;
  seats?: number; // only for PER_SEAT
};

export type CreateQuoteInput = {
  name: string;
  customerName: string;
  productId: string;
  tierId: string;
  seats: number;
  term: Term;
  discountPercent: number;
  addons: SelectedAddon[];
};

export async function createQuote(input: CreateQuoteInput) {
  // Re-load the catalog server-side and re-compute totals so the client can't
  // tamper with the numbers; we also snapshot what we used.
  const product = await prisma.product.findUnique({
    where: { id: input.productId },
    include: {
      tiers: true,
      features: { include: { configs: true } },
    },
  });
  if (!product) throw new Error("Product not found");
  const tier = product.tiers.find((t) => t.id === input.tierId);
  if (!tier) throw new Error("Tier not found");

  const addonRows = input.addons.map((a) => {
    const feature = product.features.find((f) =>
      f.configs.some((c) => c.id === a.featureTierConfigId)
    );
    const config = feature?.configs.find((c) => c.id === a.featureTierConfigId);
    if (!feature || !config) throw new Error("Add-on not found in catalog");
    if (config.tierId !== tier.id) throw new Error("Add-on does not belong to the selected tier");
    if (config.availability !== "ADDON") throw new Error("Feature is not an add-on at this tier");
    if (!config.pricingModel || config.priceValue === null) {
      throw new Error("Add-on pricing is incomplete");
    }
    return {
      featureName: feature.name,
      pricingModel: config.pricingModel,
      priceValue: Number(config.priceValue),
      addonSeats: config.pricingModel === "PER_SEAT" ? a.seats ?? input.seats : undefined,
      configId: config.id,
    };
  });

  const computed = computeQuote({
    productName: product.name,
    tierName: tier.name,
    basePricePerSeat: Number(tier.basePricePerSeat),
    seats: input.seats,
    term: input.term,
    discountPercent: input.discountPercent,
    addons: addonRows.map((a) => ({
      featureName: a.featureName,
      pricingModel: a.pricingModel,
      priceValue: a.priceValue,
      addonSeats: a.addonSeats,
    })),
  });

  const snapshot = {
    schemaVersion: 1,
    product: { id: product.id, name: product.name },
    tier: {
      id: tier.id,
      name: tier.name,
      basePricePerSeat: Number(tier.basePricePerSeat),
    },
    seats: input.seats,
    term: input.term,
    discountPercent: input.discountPercent,
    addons: addonRows.map((a) => ({
      featureName: a.featureName,
      pricingModel: a.pricingModel,
      priceValue: a.priceValue,
      addonSeats: a.addonSeats,
    })),
    computed,
  };

  const validUntil = new Date();
  validUntil.setDate(validUntil.getDate() + 30);

  const quote = await prisma.quote.create({
    data: {
      name: input.name,
      customerName: input.customerName,
      productId: input.productId,
      tierId: input.tierId,
      seats: input.seats,
      term: input.term,
      discountPercent: input.discountPercent,
      validUntil,
      snapshotJson: snapshot as unknown as Prisma.InputJsonValue,
      addons: {
        create: addonRows.map((a) => ({
          featureTierConfigId: a.configId,
          seats: a.addonSeats,
        })),
      },
    },
  });

  redirect(`/q/${quote.id}`);
}
