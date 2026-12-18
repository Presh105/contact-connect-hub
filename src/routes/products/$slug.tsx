import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, BadgeCheck, Clock, ShieldCheck } from "lucide-react";
import { SITE, abs } from "@/lib/site";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { AutoVideo, RichText, SalesStyles, isVideoUrl } from "@/components/rich-text";
import { PaymentOverlay } from "@/components/payment-overlay";
import { clock, fetchProduct, hasDiscount, naira, percentOff, useOfferTimer, type Product } from "@/lib/products";

export const Route = createFileRoute("/products/$slug")({
  component: ProductPage,
  head: ({ params }) => ({
    meta: [
      { title: `Digital product | ${SITE.name}` },
      { name: "description", content: "Digital product from Status Connect. Pay by bank transfer and receive it on WhatsApp." },
      { property: "og:url", content: abs(`/products/${params.slug}`) },
    ],
    links: [{ rel: "canonical", href: abs(`/products/${params.slug}`) }],
  }),
});

function ProductPage() {
  const { slug } = Route.useParams();
  const [p, setP] = useState<Product | null | undefined>(undefined);
  const [img, setImg] = useState(0);
  const [pay, setPay] = useState(false);
  const [stickyOn, setStickyOn] = useState(false);
  const priceRef = useRef<HTMLDivElement>(null);
  const t = useOfferTimer(p || null);

  useEffect(() => {
    fetchProduct(slug).then((x) => {
      setP(x);
      if (x) document.title = `${x.title} | ${SITE.name}`;
    });
  }, [slug]);

  // Start the price countdown when the price is first scrolled into view.
  useEffect(() => {
    const el = priceRef.current;
    if (!el || !p) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) t.start();
        setStickyOn(!e.isIntersecting);
      },
      { threshold: 0.3 },
    );
    io.observe(el);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p?.id]);

  const close = useCallback(() => setPay(false), []);

  if (p === undefined)
    return (
      <div className="min-h-screen bg-[#0a1128] text-white">
        <p className="py-32 text-center text-white/60">Loading…</p>
      </div>
    );
  if (p === null)
    return (
      <div className="min-h-screen bg-background">
        <SiteHeader />
        <div className="mx-auto max-w-md px-4 py-24 text-center">
          <h1 className="text-2xl font-semibold">Product not found</h1>
          <Link to="/products" className="mt-4 inline-block text-primary underline">See all products</Link>
        </div>
        <SiteFooter />
      </div>
    );

  const discounted = hasDiscount(p) && !t.expired;
  const benefits = p.benefits.split("\n").map((s) => s.trim()).filter(Boolean);
  const urgent = t.active && (t.left ?? 0) <= 300;

  const Cta = ({ big = false }: { big?: boolean }) => (
    <button
      onClick={() => {
        t.start();
        setPay(true);
      }}
      className={`sc-buy w-full rounded-2xl font-black text-black shadow-lg ${big ? "px-6 py-5 text-xl" : "px-4 py-3 text-base"}`}
    >
      {p.cta_text || "Buy Now"} · {naira(t.price)}
    </button>
  );

  return (
    <div className="min-h-screen bg-background">
      <SalesStyles />
      <SiteHeader />
      <main className="bg-gradient-to-b from-[#0a1128] via-[#0d1a3d] to-[#0a1128] pb-28 text-white">
        <div className="mx-auto max-w-3xl px-4 pt-6">
          <Link to="/products" className="inline-flex items-center gap-1 text-sm text-white/70 hover:text-white"><ArrowLeft className="h-4 w-4" /> All products</Link>

          <header className="sc-rise mt-4 text-center">
            {p.badge && <span className="sc-blink inline-block rounded-full bg-red-500 px-4 py-1 text-xs font-bold uppercase tracking-wide">{p.badge}</span>}
            <h1 className="mt-3 text-3xl font-black leading-tight md:text-5xl">{p.title}</h1>
            {p.tagline && <p className="mx-auto mt-3 max-w-xl text-lg text-sky-200">{p.tagline}</p>}
          </header>

          {p.images.length > 0 && (
            <div className="sc-rise mt-6">
              {isVideoUrl(p.images[img] || p.images[0]) ? (
                <AutoVideo key={p.images[img]} src={p.images[img] || p.images[0]} className="w-full rounded-2xl border border-white/10 bg-black shadow-[0_0_40px_rgba(79,195,247,.15)]" />
              ) : (
                <img src={p.images[img] || p.images[0]} alt={`${p.title} preview ${img + 1}`} className="w-full rounded-2xl border border-white/10 shadow-[0_0_40px_rgba(79,195,247,.15)]" />
              )}
              {p.images.length > 1 && (
                <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                  {p.images.map((s, i) => (
                    <button key={s + i} onClick={() => setImg(i)} aria-label={`Show picture ${i + 1}`} className={`h-16 w-16 shrink-0 overflow-hidden rounded-lg border-2 ${i === img ? "border-orange-300" : "border-white/10 opacity-70"}`}>
                      {isVideoUrl(s) ? (
                        <span className="grid h-full w-full place-items-center bg-black text-lg">▶</span>
                      ) : (
                        <img src={s} alt="" className="h-full w-full object-cover" />
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* price + countdown */}
          <div ref={priceRef} className="mt-8 rounded-3xl border-2 border-orange-300/50 bg-gradient-to-br from-orange-500/15 via-[#14204a] to-[#14204a] p-5 text-center shadow-[0_0_40px_rgba(255,167,38,.18)]">
            {hasDiscount(p) && (
              <p className={`text-sm font-bold uppercase tracking-widest ${t.expired ? "text-white/50" : "text-emerald-300"}`}>
                {t.expired ? "Discount has ended" : `Limited offer · save ${percentOff(p)}%`}
              </p>
            )}
            <div className="mt-2 flex flex-wrap items-end justify-center gap-3">
              <span className="text-5xl font-black text-orange-300">{naira(t.price)}</span>
              {discounted && <s className="pb-1 text-xl text-white/50">{naira(p.original_price)}</s>}
            </div>
            {discounted && (
              <div className={`mx-auto mt-4 max-w-xs rounded-2xl border p-3 ${urgent ? "border-red-400 bg-red-500/15" : "border-white/15 bg-black/25"}`}>
                <p className="flex items-center justify-center gap-1 text-xs uppercase tracking-wide text-white/70"><Clock className="h-3 w-3" /> Discount ends in</p>
                <p className={`text-4xl font-black tabular-nums ${urgent ? "sc-urgent text-red-300" : "text-white"}`}>{t.started ? clock(t.left) : clock(Math.max(1, p.offer_minutes) * 60)}</p>
                <p className="mt-1 text-xs text-white/60">After this the price goes back to {naira(p.original_price)}.</p>
              </div>
            )}
            {t.expired && hasDiscount(p) && <p className="mt-3 text-sm text-white/70">The special price is over. The regular price now applies.</p>}
            <div className="mt-5"><Cta big /></div>
            <p className="mt-3 flex items-center justify-center gap-2 text-xs text-white/70"><ShieldCheck className="h-4 w-4 text-emerald-300" /> Pay by bank transfer · delivered on WhatsApp</p>
          </div>

          {benefits.length > 0 && (
            <section className="mt-10 rounded-3xl border border-white/10 bg-white/5 p-5">
              <h2 className="text-center text-2xl font-extrabold text-sky-300">What you get</h2>
              <ul className="mt-4 space-y-3">
                {benefits.map((b) => (
                  <li key={b} className="flex gap-3 rounded-xl bg-black/20 p-3"><BadgeCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300" /><span>{b}</span></li>
                ))}
              </ul>
            </section>
          )}

          {p.description.trim() && <RichText text={p.description} className="mt-8 text-white/90" />}

          <div className="mt-10"><Cta big /></div>
          <p className="mt-4 text-center text-xs text-white/60">
            Questions? <a className="underline" href={`https://wa.me/${SITE.whatsapp[0].replace(/\D/g, "")}`} target="_blank" rel="noopener noreferrer">Chat with us on WhatsApp</a> or read our <Link to="/blog" className="underline">free guides</Link>.
          </p>
        </div>
      </main>

      {/* sticky mobile buy bar once the price block has scrolled away */}
      {stickyOn && !pay && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#0a1128]/95 p-3 backdrop-blur sc-pop">
          <div className="mx-auto flex max-w-3xl items-center gap-3">
            <div className="shrink-0 leading-tight">
              <p className="text-lg font-black text-orange-300">{naira(t.price)}</p>
              {t.active && <p className="sc-urgent text-xs font-bold text-red-300">{clock(t.left)} left</p>}
            </div>
            <Cta />
          </div>
        </div>
      )}

      {pay && <PaymentOverlay product={p} amount={t.price} offerLeft={t.left} offerActive={t.active} onClose={close} />}
      <SiteFooter />
    </div>
  );
}
