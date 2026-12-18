import { useEffect, useState } from "react";
import { CheckCircle2, Download, Hourglass, XCircle } from "lucide-react";
import { checkOrder, type OrderCheck } from "@/lib/products";

/** Shows where an order stands and the download button once it is paid. Re-checks every 8 seconds. */
export function OrderStatus({ pin, whatsapp, waLink }: { pin: string; whatsapp: string; waLink?: string }) {
  const [r, setR] = useState<OrderCheck | null | undefined>(undefined);

  useEffect(() => {
    let live = true;
    const run = async () => {
      const x = await checkOrder(pin, whatsapp);
      if (live) setR(x);
    };
    run();
    const t = setInterval(() => {
      if (!document.hidden) run();
    }, 8000);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, [pin, whatsapp]);

  if (r === undefined) return <p className="text-sm text-white/70">Checking your order…</p>;
  if (r === null)
    return <p className="rounded-xl border border-amber-300/50 bg-amber-400/10 p-3 text-sm">We could not find this order. Check the PIN and WhatsApp number.</p>;

  if (r.status === "paid")
    return (
      <div className="sc-pop rounded-2xl border-2 border-emerald-400/70 bg-emerald-500/15 p-5 text-center">
        <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-300" />
        <h3 className="mt-2 text-xl font-black">Payment confirmed!</h3>
        <p className="mt-1 text-sm text-white/80">{r.product_title}</p>
        {r.delivery_url ? (
          <a href={r.delivery_url} target="_blank" rel="noopener noreferrer" className="sc-buy mt-4 flex items-center justify-center gap-2 rounded-xl px-4 py-4 text-lg font-black text-black">
            <Download className="h-5 w-5" /> Get your product
          </a>
        ) : (
          <p className="mt-3 text-sm">We are sending your product to your WhatsApp now.</p>
        )}
        {r.delivery_note && <p className="mt-3 whitespace-pre-wrap text-sm text-white/80">{r.delivery_note}</p>}
        <p className="mt-3 text-xs text-white/60">Save this link. You can come back any time with your PIN and WhatsApp number.</p>
      </div>
    );

  if (r.status === "rejected")
    return (
      <div className="rounded-2xl border-2 border-red-400/60 bg-red-500/10 p-4 text-center">
        <XCircle className="mx-auto h-10 w-10 text-red-300" />
        <p className="mt-2 font-bold">We could not confirm this payment.</p>
        <p className="mt-1 text-sm text-white/80">If you did pay, message us with your proof and we will sort it out.</p>
        {waLink && <a href={waLink} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block rounded-lg bg-emerald-500 px-4 py-2 font-bold text-black">Message us on WhatsApp</a>}
      </div>
    );

  return (
    <div className="rounded-2xl border-2 border-sky-400/50 bg-sky-500/10 p-4 text-center">
      <Hourglass className="sc-blink mx-auto h-9 w-9 text-sky-300" />
      <p className="mt-2 font-bold">Waiting for payment confirmation…</p>
      <p className="mt-1 text-sm text-white/80">Keep this screen open. Your download button appears here the moment we confirm your money, usually within minutes.</p>
    </div>
  );
}
