import { useEffect, useMemo, useState } from "react";
import { X, Copy, ShieldCheck, Lock, Timer, CheckCircle2, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { SITE } from "@/lib/site";
import { RichText } from "@/components/rich-text";
import { OrderStatus } from "@/components/order-status";
import { clock, fetchPayAccount, makePin, naira, useCountdown, type PayAccount, type Product } from "@/lib/products";

const db = supabase as any;

const TERMS = `
**1. Who we are.** Status Connect ("we", "us") sells digital products such as guides, templates and tools from Lagos, Nigeria. You can reach us at ${SITE.email} or on WhatsApp at ${SITE.whatsapp[0]}.

**2. How payment works.** You pay by bank transfer to the account shown on this screen. You must type the payment PIN shown on this screen in the "remark", "narration" or "description" box of your transfer. The PIN is how we match your payment to your order. A transfer sent without the PIN, or with a different amount, may take longer to confirm or may not be matched at all. Send exactly the amount shown.

**3. Payment window.** The PIN and the amount are reserved for the time shown on the countdown. If you pay after the countdown ends, contact us on WhatsApp with your proof of payment and we will confirm the correct amount. If a discount ended before you paid, the full price applies.

**4. Confirmation and delivery.** After you transfer, tap "I have made the payment" and give us your name and WhatsApp number. We check our account and send your product to your WhatsApp number, usually within a few minutes to a few hours. Delivery may take longer at night or on public holidays. You will not receive anything until payment is confirmed in our account.

**5. Prices.** Prices are in Nigerian naira (₦). A "discount price" is a limited-time price for the period shown on the countdown. When the countdown ends, the price returns to the normal price shown on the page.

**6. Refunds.** Because digital products can be copied once delivered, all sales are final after delivery, except where the law gives you a right to a refund. If the product you receive is damaged, incomplete, wrong, or does not open, tell us within 7 days at ${SITE.email} and we will fix it, replace it, or refund you at our choice. If you paid and we cannot deliver at all, you will get a full refund.

**7. Your licence.** When you buy, you get a personal, non-transferable licence to use the product for yourself or your own business. You may not resell it, share it publicly, upload it to other websites or groups, or claim it as your own work, unless the product page says otherwise.

**8. No guarantees of income.** Our products give information and tools. We do not promise any particular sales, earnings, followers or results. What you achieve depends on your effort, market, skills and other factors outside our control.

**9. Privacy: what we collect.** We collect only what we need: your name, your WhatsApp number, the product you chose, the amount, your payment PIN and the time of your order. We may also see basic technical data such as your device and browser type when you visit the site.

**10. Privacy: how we use it.** We use your details to confirm your payment, deliver your product, give you support, keep records, prevent fraud and follow the law. We may message you on WhatsApp about your order. We will not send you unrelated marketing unless you agree.

**11. Privacy: sharing.** We do not sell your personal data. We only share it with service providers that help us run the site (for example hosting and database services), with your bank if a payment needs to be investigated, or with authorities when the law requires it. These providers may process data outside Nigeria.

**12. Privacy: keeping and deleting.** We keep order records for as long as needed for accounting, disputes and legal duties. You can ask us at ${SITE.email} to see, correct or delete your personal data. We will do so unless the law requires us to keep it. This notice is meant to follow the Nigeria Data Protection Act 2023.

**13. Security.** Never send us your card number, PIN, OTP, BVN or bank password. We will never ask for them. Only pay into the account shown on this official page, and check the account name before you send money. We are not responsible for money sent to any other account.

**14. Fair use and abuse.** Fake orders, chargebacks made in bad faith, attempts to copy or break the site, or abuse of our staff may lead to a refusal of service.

**15. Changes.** We may update these terms and prices. The version shown when you place your order applies to that order.

**16. Contact and complaints.** For any question or complaint, email ${SITE.email} or message us on WhatsApp. We aim to reply within 24 hours.

By tapping "I have made the payment" you confirm you have read and accepted these terms and the privacy notice.
`;

interface Props {
  product: Product;
  amount: number;
  offerLeft: number | null;
  offerActive: boolean;
  onClose: () => void;
}

export function PaymentOverlay({ product, amount: amountProp, offerLeft, offerActive, onClose }: Props) {
  const [amount] = useState(amountProp); // price is locked when the payment screen opens
  const [acct, setAcct] = useState<PayAccount | null>(null);
  const [pin, setPin] = useState(() => makePin());
  const [deadline, setDeadline] = useState(() => Date.now() + Math.max(1, product.pay_minutes) * 60_000);
  const [name, setName] = useState("");
  const [wa, setWa] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const left = useCountdown(deadline);
  const expired = left === 0;

  useEffect(() => {
    fetchPayAccount().then(setAcct);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", esc);
    };
  }, [onClose]);

  const copy = (v: string, label: string) =>
    navigator.clipboard?.writeText(v).then(
      () => toast.success(`${label} copied`),
      () => toast.error("Copy failed, please copy by hand"),
    );

  const urgent = left !== null && left <= 120 && !expired;
  const waLink = useMemo(
    () =>
      `https://wa.me/${SITE.whatsapp[0].replace(/\D/g, "")}?text=${encodeURIComponent(
        `Hello, I just paid ${naira(amount)} for "${product.title}". My payment PIN is ${pin}. Name: ${name}.`,
      )}`,
    [amount, product.title, pin, name],
  );

  function restart() {
    setPin(makePin());
    setDeadline(Date.now() + Math.max(1, product.pay_minutes) * 60_000);
  }

  async function confirm() {
    const phone = wa.replace(/[^\d+]/g, "");
    if (name.trim().length < 2) return toast.error("Please enter your name");
    if (phone.replace(/\D/g, "").length < 10) return toast.error("Enter a valid WhatsApp number");
    setBusy(true);
    const { error } = await db.from("product_orders").insert({
      product_id: product.id,
      product_title: product.title,
      amount,
      pin,
      buyer_name: name.trim(),
      buyer_whatsapp: phone,
      status: "pending",
    });
    setBusy(false);
    if (error) return toast.error("Could not save your order. Please try again or message us on WhatsApp.");
    setDone(true);
  }

  const noAcct = acct && !acct.number;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 backdrop-blur-sm sm:items-center" role="dialog" aria-modal="true" aria-label="Payment">
      <div className="sc-pop relative flex max-h-[94vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-white/10 bg-[#0d1530] text-white shadow-2xl sm:rounded-3xl">
        <button onClick={onClose} aria-label="Close payment" className="absolute right-3 top-3 z-10 grid h-9 w-9 place-items-center rounded-full bg-white/10 hover:bg-white/20">
          <X className="h-5 w-5" />
        </button>

        <div className="overflow-y-auto px-5 pb-6 pt-5">
          <p className="pr-10 text-xs font-semibold uppercase tracking-widest text-orange-300">Secure bank transfer</p>
          <h2 className="mt-1 pr-10 text-xl font-extrabold leading-snug">{product.title}</h2>

          {/* timers */}
          <div className="mt-4 grid grid-cols-2 gap-3 text-center">
            <div className={`rounded-xl border p-3 ${offerActive ? "border-red-400/60 bg-red-500/10" : "border-white/10 bg-white/5"}`}>
              <p className="text-[11px] uppercase tracking-wide text-white/70">{offerActive ? "Discount ends in" : "Discount"}</p>
              <p className={`text-2xl font-black tabular-nums ${offerActive ? "text-red-300" : "text-white/50"}`}>{offerActive ? clock(offerLeft) : "ended"}</p>
            </div>
            <div className={`rounded-xl border p-3 ${urgent || expired ? "border-red-400/70 bg-red-500/15" : "border-emerald-400/50 bg-emerald-500/10"}`}>
              <p className="flex items-center justify-center gap-1 text-[11px] uppercase tracking-wide text-white/70"><Timer className="h-3 w-3" /> Complete payment in</p>
              <p className={`text-2xl font-black tabular-nums ${urgent ? "sc-urgent text-red-300" : expired ? "text-red-300" : "text-emerald-300"}`}>{clock(left)}</p>
            </div>
          </div>

          {done ? (
            <div className="mt-6 space-y-4">
              <div className="rounded-2xl border border-white/10 bg-white/5 p-4 text-center">
                <p className="font-bold">Order received, thank you!</p>
                <p className="mt-1 text-sm text-white/80">Your PIN: <b className="font-mono text-orange-300">{pin}</b></p>
                <p className="mt-1 text-xs text-white/60">Screenshot this. You can use your PIN and WhatsApp number to get your product later.</p>
              </div>
              <OrderStatus pin={pin} whatsapp={wa} waLink={waLink} />
              <a href={waLink} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 font-bold text-black">
                <MessageCircle className="h-5 w-5" /> Send proof on WhatsApp (faster)
              </a>
              <button onClick={onClose} className="block w-full text-center text-sm text-white/70 underline">Close</button>
            </div>
          ) : expired ? (
            <div className="mt-6 rounded-2xl border-2 border-red-400/60 bg-red-500/10 p-5 text-center">
              <h3 className="text-lg font-bold text-red-200">Payment time is over</h3>
              <p className="mt-2 text-sm text-white/80">This PIN has expired. If you already paid, message us on WhatsApp with your proof. If not, start again for a fresh PIN.</p>
              <button onClick={restart} className="mt-4 w-full rounded-xl bg-orange-400 px-4 py-3 font-bold text-black">Get a new PIN</button>
              <a href={waLink} target="_blank" rel="noopener noreferrer" className="mt-2 block text-sm text-white/70 underline">I already paid, contact us</a>
            </div>
          ) : (
            <>
              <div className="mt-5 rounded-2xl border border-orange-300/40 bg-gradient-to-br from-orange-500/15 to-transparent p-4 text-center">
                <p className="text-xs uppercase tracking-wide text-white/70">Send exactly</p>
                <p className="text-4xl font-black text-orange-300">{naira(amount)}</p>
                {offerActive && product.original_price > amount && (
                  <p className="text-sm text-white/60">instead of <s>{naira(product.original_price)}</s> while the discount lasts</p>
                )}
              </div>

              {noAcct ? (
                <p className="mt-4 rounded-xl border border-amber-300/60 bg-amber-400/10 p-3 text-sm">Payment account is not set up yet. Please message us on WhatsApp to pay.</p>
              ) : (
                <dl className="mt-4 space-y-2 text-sm">
                  {[
                    ["Bank", acct?.bank],
                    ["Account number", acct?.number],
                    ["Account name", acct?.name],
                  ].map(([k, v]) => (
                    <div key={k} className="flex items-center justify-between gap-3 rounded-xl bg-white/5 px-4 py-3">
                      <div>
                        <dt className="text-[11px] uppercase tracking-wide text-white/60">{k}</dt>
                        <dd className={`font-bold ${k === "Account number" ? "text-xl tracking-wider" : ""}`}>{v || "…"}</dd>
                      </div>
                      {v && k === "Account number" && (
                        <button onClick={() => copy(v, "Account number")} className="flex items-center gap-1 rounded-lg bg-white/10 px-3 py-2 text-xs font-semibold hover:bg-white/20"><Copy className="h-4 w-4" /> Copy</button>
                      )}
                    </div>
                  ))}
                </dl>
              )}

              <div className="mt-4 rounded-2xl border-2 border-dashed border-yellow-300/70 bg-yellow-300/10 p-4 text-center">
                <p className="text-sm font-semibold text-yellow-100">Type this PIN in the <u>remark / narration</u> box when paying:</p>
                <p className="my-2 font-mono text-3xl font-black tracking-widest text-yellow-300">{pin}</p>
                <button onClick={() => copy(pin, "PIN")} className="inline-flex items-center gap-1 rounded-lg bg-yellow-300 px-4 py-2 text-sm font-bold text-black"><Copy className="h-4 w-4" /> Copy PIN</button>
              </div>

              {product.payment_note?.trim() && <RichText text={product.payment_note} className="mt-3 text-sm" />}

              <div className="mt-5 space-y-3">
                <p className="text-sm font-semibold">After you have sent the money:</p>
                <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your full name" autoComplete="name" className="w-full rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-base placeholder:text-white/40 focus:border-orange-300 focus:outline-none" />
                <input value={wa} onChange={(e) => setWa(e.target.value)} inputMode="tel" placeholder="Your WhatsApp number (we deliver here)" autoComplete="tel" className="w-full rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-base placeholder:text-white/40 focus:border-orange-300 focus:outline-none" />
                <button onClick={confirm} disabled={busy} className="sc-buy w-full rounded-xl px-4 py-4 text-lg font-black text-black disabled:opacity-60">
                  {busy ? "Saving…" : "I have made the payment"}
                </button>
                <p className="flex items-center justify-center gap-1 text-xs text-white/60"><Lock className="h-3 w-3" /> We never ask for your card, OTP, BVN or bank password.</p>
              </div>
            </>
          )}

          {/* terms */}
          <div className="mt-6 rounded-2xl border border-white/10 bg-black/25 p-4">
            <p className="flex items-center gap-2 text-sm font-bold"><ShieldCheck className="h-4 w-4 text-emerald-300" /> Terms of sale and privacy notice</p>
            <div className="mt-3 max-h-64 space-y-3 overflow-y-auto pr-1 text-xs leading-6 text-white/75">
              <RichText text={TERMS.trim().split("\n\n").join("\n")} className="[&_p]:my-2" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
