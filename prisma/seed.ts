// Seed the Analytics Suite catalog from catalog-example.xlsx so an analyst can
// immediately try a quote without setting up data first.

import { PrismaClient, Availability, PricingModel } from "@prisma/client";

const prisma = new PrismaClient();

type CellSpec = {
  availability: Availability;
  pricingModel?: PricingModel;
  priceValue?: number;
};

type FeatureSpec = {
  name: string;
  // Starter, Growth, Enterprise
  cells: [CellSpec, CellSpec, CellSpec];
};

const FEATURES: FeatureSpec[] = [
  {
    name: "Real-time dashboards",
    cells: [
      { availability: "INCLUDED" },
      { availability: "INCLUDED" },
      { availability: "INCLUDED" },
    ],
  },
  {
    name: "Custom reports",
    cells: [
      { availability: "NOT_AVAILABLE" },
      { availability: "INCLUDED" },
      { availability: "INCLUDED" },
    ],
  },
  {
    name: "API access",
    cells: [
      { availability: "NOT_AVAILABLE" },
      { availability: "ADDON", pricingModel: "PER_SEAT", priceValue: 50 },
      { availability: "INCLUDED" },
    ],
  },
  {
    name: "Single Sign-On (SSO)",
    cells: [
      { availability: "NOT_AVAILABLE" },
      { availability: "ADDON", pricingModel: "FIXED", priceValue: 200 },
      { availability: "INCLUDED" },
    ],
  },
  {
    name: "Advanced anomaly detection",
    cells: [
      { availability: "NOT_AVAILABLE" },
      { availability: "ADDON", pricingModel: "PERCENT_OF_PRODUCT", priceValue: 10 },
      { availability: "INCLUDED" },
    ],
  },
  {
    name: "Dedicated support",
    cells: [
      { availability: "NOT_AVAILABLE" },
      { availability: "NOT_AVAILABLE" },
      { availability: "INCLUDED" },
    ],
  },
  {
    name: "White-label option",
    cells: [
      { availability: "NOT_AVAILABLE" },
      { availability: "ADDON", pricingModel: "FIXED", priceValue: 500 },
      { availability: "ADDON", pricingModel: "FIXED", priceValue: 300 },
    ],
  },
  {
    name: "Custom integrations",
    cells: [
      { availability: "NOT_AVAILABLE" },
      { availability: "ADDON", pricingModel: "FIXED", priceValue: 1000 },
      { availability: "ADDON", pricingModel: "PERCENT_OF_PRODUCT", priceValue: 5 },
    ],
  },
];

async function main() {
  const existing = await prisma.product.findFirst({ where: { name: "Analytics Suite" } });
  if (existing) {
    console.log("Analytics Suite already exists — skipping seed.");
    return;
  }

  const product = await prisma.product.create({
    data: {
      name: "Analytics Suite",
      description: "Example client catalog (from catalog-example.xlsx).",
      tiers: {
        create: [
          { name: "Starter", basePricePerSeat: 25, sortOrder: 0 },
          { name: "Growth", basePricePerSeat: 50, sortOrder: 1 },
          { name: "Enterprise", basePricePerSeat: 100, sortOrder: 2 },
        ],
      },
    },
    include: { tiers: { orderBy: { sortOrder: "asc" } } },
  });

  for (let i = 0; i < FEATURES.length; i++) {
    const spec = FEATURES[i];
    const feature = await prisma.feature.create({
      data: { productId: product.id, name: spec.name, sortOrder: i },
    });
    for (let t = 0; t < 3; t++) {
      const cell = spec.cells[t];
      await prisma.featureTierConfig.create({
        data: {
          featureId: feature.id,
          tierId: product.tiers[t].id,
          availability: cell.availability,
          pricingModel: cell.pricingModel ?? null,
          priceValue: cell.priceValue ?? null,
        },
      });
    }
  }

  console.log(`Seeded product ${product.name} (${product.id})`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
