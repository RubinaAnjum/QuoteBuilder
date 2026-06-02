"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { Availability, PricingModel } from "@prisma/client";

export async function removeTier(productId: string, tierId: string) {
  const refCount = await prisma.quote.count({ where: { tierId } });
  if (refCount > 0) {
    return {
      ok: false as const,
      error: `Can't remove this tier — ${refCount} saved quote${refCount === 1 ? "" : "s"} reference it.`,
    };
  }
  await prisma.tier.delete({ where: { id: tierId } });
  revalidatePath(`/catalog/products/${productId}`);
  return { ok: true as const };
}

export async function removeFeature(productId: string, featureId: string) {
  await prisma.feature.delete({ where: { id: featureId } });
  revalidatePath(`/catalog/products/${productId}`);
  return { ok: true as const };
}

type SaveTier = {
  id?: string;
  name: string;
  basePricePerSeat: number;
  sortOrder: number;
};

type SaveCell = {
  tierId: string;
  availability: Availability;
  pricingModel: PricingModel | null;
  priceValue: number | null;
};

type SaveFeature = {
  id?: string;
  name: string;
  sortOrder: number;
  cells: SaveCell[];
};

export async function saveCatalog(payload: {
  productId: string;
  tiers: SaveTier[];
  features: SaveFeature[];
}) {
  const { productId, tiers, features } = payload;

  // Upsert tiers, returning a name->id map for the new ones the client posted by name.
  const tierIdByLocalKey = new Map<string, string>();

  for (const t of tiers) {
    if (t.id) {
      const updated = await prisma.tier.update({
        where: { id: t.id },
        data: {
          name: t.name,
          basePricePerSeat: t.basePricePerSeat,
          sortOrder: t.sortOrder,
        },
      });
      tierIdByLocalKey.set(t.id, updated.id);
    } else {
      const created = await prisma.tier.create({
        data: {
          productId,
          name: t.name,
          basePricePerSeat: t.basePricePerSeat,
          sortOrder: t.sortOrder,
        },
      });
      tierIdByLocalKey.set(`new:${t.name}`, created.id);
    }
  }

  // Upsert features + cells.
  for (const f of features) {
    let featureId: string;
    if (f.id) {
      const updated = await prisma.feature.update({
        where: { id: f.id },
        data: { name: f.name, sortOrder: f.sortOrder },
      });
      featureId = updated.id;
    } else {
      const created = await prisma.feature.create({
        data: { productId, name: f.name, sortOrder: f.sortOrder },
      });
      featureId = created.id;
    }

    for (const cell of f.cells) {
      const tierId = tierIdByLocalKey.get(cell.tierId) ?? cell.tierId;
      const data = {
        availability: cell.availability,
        pricingModel: cell.availability === "ADDON" ? cell.pricingModel : null,
        priceValue: cell.availability === "ADDON" ? cell.priceValue : null,
      };
      await prisma.featureTierConfig.upsert({
        where: { featureId_tierId: { featureId, tierId } },
        update: data,
        create: { featureId, tierId, ...data },
      });
    }
  }

  revalidatePath(`/catalog/products/${productId}`);
  return { ok: true };
}
