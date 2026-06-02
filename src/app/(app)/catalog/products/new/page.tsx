import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import Link from "next/link";

async function createProduct(formData: FormData) {
  "use server";
  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim() || null;
  if (!name) throw new Error("Name is required");

  const product = await prisma.product.create({
    data: {
      name,
      description,
      tiers: {
        create: [
          { name: "Starter", basePricePerSeat: 0, sortOrder: 0 },
          { name: "Growth", basePricePerSeat: 0, sortOrder: 1 },
          { name: "Enterprise", basePricePerSeat: 0, sortOrder: 2 },
        ],
      },
    },
  });
  redirect(`/catalog/products/${product.id}`);
}

export default function NewProductPage() {
  return (
    <div className="animate-fade-up mx-auto max-w-2xl space-y-6">
      <div>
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
        <h1 className="mt-3 bg-gradient-to-br from-zinc-900 to-zinc-700 bg-clip-text text-3xl font-semibold tracking-tight text-transparent">
          New product
        </h1>
        <p className="mt-1.5 text-zinc-600">
          We&apos;ll seed three default tiers (Starter, Growth, Enterprise) —
          edit them and the feature matrix on the next screen.
        </p>
      </div>

      <form action={createProduct} className="glass space-y-5 rounded-2xl p-7">
        <div>
          <label className="mb-1.5 block text-sm font-medium text-zinc-800">
            Product name
          </label>
          <input
            name="name"
            required
            placeholder="e.g. Analytics Suite"
            className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm text-zinc-900"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-zinc-800">
            Description{" "}
            <span className="font-normal text-zinc-400">(optional)</span>
          </label>
          <textarea
            name="description"
            rows={3}
            placeholder="What this product is and who it's for."
            className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm text-zinc-900"
          />
        </div>
        <div className="flex justify-end">
          <button className="lift inline-flex items-center gap-2 rounded-full bg-gradient-to-br from-violet-600 via-fuchsia-600 to-rose-500 px-5 py-2.5 text-sm font-medium text-white shadow-lg shadow-fuchsia-500/30 hover:shadow-xl hover:shadow-fuchsia-500/40">
            Create product
            <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4">
              <path
                fillRule="evenodd"
                d="M5 10a.75.75 0 0 1 .75-.75h6.638L10.23 7.29a.75.75 0 1 1 1.04-1.08l3.5 3.25a.75.75 0 0 1 0 1.08l-3.5 3.25a.75.75 0 1 1-1.04-1.08l2.158-1.96H5.75A.75.75 0 0 1 5 10Z"
                clipRule="evenodd"
              />
            </svg>
          </button>
        </div>
      </form>
    </div>
  );
}
