import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Flame } from "lucide-react";
import { fetchProducts, hasDiscount, naira, percentOff, type Product } from "@/lib/products";

/** Shows up to 3 live digital products. Renders nothing if there are none. */
export function ProductsPromo({ title = "Ready to grow faster? Get the tools" }: { title?: string }) {
  const [items, setItems] = useState<Product[]>([]);
  useEffect(() => {
    fetchProducts().then((x) => setItems(x.slice(0, 3))).catch(() => {});
  }, []);
  if (!items.length) return null;
  return (
    <section className="mt-12 overflow-hidden rounded-2xl border border-orange-300/40 bg-gradient-to-br from-[#0a1128] to-[#14204a] p-5 text-white">
      <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-orange-300"><Flame className="h-4 w-4" /> Digital products</p>
      <h2 className="mt-1 text-xl font-extrabold">{title}</h2>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {items.map((p) => (
          <Link key={p.id} to="/products/$slug" params={{ slug: p.slug }} className="group overflow-hidden rounded-xl border border-white/10 bg-white/5 transition hover:border-orange-300/70">
            {p.images[0] && <img src={p.images[0]} alt={p.title} loading="lazy" className="aspect-[4/3] w-full object-cover" />}
            <div className="p-3">
              <p className="line-clamp-2 text-sm font-bold">{p.title}</p>
              <p className="mt-1 text-orange-300"><b>{naira(hasDiscount(p) ? p.discount_price : p.original_price)}</b> {hasDiscount(p) && <span className="ml-1 rounded bg-emerald-400 px-1.5 py-0.5 text-[10px] font-black text-black">{percentOff(p)}% OFF</span>}</p>
            </div>
          </Link>
        ))}
      </div>
      <Link to="/products" className="mt-4 inline-block text-sm font-semibold text-orange-300 underline">See all products →</Link>
    </section>
  );
}
