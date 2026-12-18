import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Flame, ShoppingBag } from "lucide-react";
import { SITE, abs } from "@/lib/site";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { GetMyProduct } from "@/components/get-my-product";
import { AutoVideo, SalesStyles, isVideoUrl } from "@/components/rich-text";
import { fetchProducts, hasDiscount, naira, percentOff, type Product } from "@/lib/products";

const TITLE = "Digital Products for WhatsApp Sellers | Status Connect";
const DESC = "Guides, templates and tools to grow your WhatsApp business in Nigeria. Instant WhatsApp delivery after payment.";

export const Route = createFileRoute("/products/")({
  component: ProductsPage,
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESC },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESC },
      { property: "og:url", content: abs("/products") },
      { property: "og:image", content: abs(SITE.defaultImage) },
    ],
    links: [{ rel: "canonical", href: abs("/products") }],
  }),
});

function ProductsPage() {
  const [items, setItems] = useState<Product[] | null>(null);
  useEffect(() => {
    fetchProducts().then(setItems);
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <SalesStyles />
      <SiteHeader />
      <main className="bg-gradient-to-b from-[#0a1128] via-[#0d1a3d] to-[#0a1128] text-white">
        <section className="mx-auto max-w-5xl px-4 pb-6 pt-12 text-center sc-rise">
          <p className="inline-flex items-center gap-2 rounded-full border border-orange-300/40 bg-orange-400/10 px-4 py-1 text-xs font-semibold uppercase tracking-widest text-orange-300">
            <Flame className="h-4 w-4" /> Digital products
          </p>
          <h1 className="mt-4 text-3xl font-black leading-tight md:text-5xl">
            Tools that turn your WhatsApp into a <span className="sc-glow text-orange-300">sales machine</span>
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-white/75">
            Practical guides, templates and tools from {SITE.name}. Pay by bank transfer and get your product on WhatsApp.
          </p>
        </section>

        <section className="mx-auto max-w-5xl px-4 pb-16 pt-6">
          {items === null && <p className="py-16 text-center text-white/60">Loading products…</p>}
          {items && items.length === 0 && (
            <div className="mx-auto max-w-md rounded-2xl border border-white/10 bg-white/5 p-8 text-center">
              <ShoppingBag className="mx-auto h-10 w-10 text-orange-300" />
              <p className="mt-3 font-semibold">New products are coming soon.</p>
              <p className="mt-1 text-sm text-white/70">Read our free <Link to="/blog" className="underline text-sky-300">guides</Link> in the meantime.</p>
            </div>
          )}
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {items?.map((p, i) => (
              <Link
                key={p.id}
                to="/products/$slug"
                params={{ slug: p.slug }}
                style={{ animationDelay: `${i * 80}ms` }}
                className="sc-rise group overflow-hidden rounded-2xl border border-white/10 bg-[#111b3c] transition hover:-translate-y-1 hover:border-orange-300/60 hover:shadow-[0_0_30px_rgba(255,167,38,.25)]"
              >
                <div className="relative aspect-[4/3] bg-black/30">
                  {p.images[0] && (isVideoUrl(p.images[0]) ? (
                    <AutoVideo src={p.images[0]} controls={false} className="h-full w-full object-cover" />
                  ) : (
                    <img src={p.images[0]} alt={p.title} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
                  ))}
                  {p.badge && <span className="sc-blink absolute left-3 top-3 rounded-full bg-red-500 px-3 py-1 text-xs font-bold">{p.badge}</span>}
                  {hasDiscount(p) && <span className="absolute right-3 top-3 rounded-full bg-emerald-400 px-3 py-1 text-xs font-black text-black">{percentOff(p)}% OFF</span>}
                </div>
                <div className="p-4">
                  <h2 className="text-lg font-bold leading-snug">{p.title}</h2>
                  {p.tagline && <p className="mt-1 line-clamp-2 text-sm text-white/70">{p.tagline}</p>}
                  <div className="mt-3 flex items-end gap-2">
                    <span className="text-2xl font-black text-orange-300">{naira(hasDiscount(p) ? p.discount_price : p.original_price)}</span>
                    {hasDiscount(p) && <s className="text-sm text-white/50">{naira(p.original_price)}</s>}
                  </div>
                  <span className="mt-4 block rounded-xl bg-orange-400 py-3 text-center font-extrabold text-black">View details</span>
                </div>
              </Link>
            ))}
          </div>
          <GetMyProduct />
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
