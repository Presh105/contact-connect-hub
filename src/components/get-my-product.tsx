import { useState } from "react";
import { KeyRound } from "lucide-react";
import { OrderStatus } from "@/components/order-status";

/** "Already paid?" box: buyer enters PIN + WhatsApp number to see their order or download. */
export function GetMyProduct() {
  const [pin, setPin] = useState("");
  const [wa, setWa] = useState("");
  const [go, setGo] = useState<{ pin: string; wa: string } | null>(null);
  return (
    <section className="mx-auto mt-10 max-w-md rounded-2xl border border-white/10 bg-white/5 p-5">
      <h2 className="flex items-center gap-2 text-lg font-bold"><KeyRound className="h-5 w-5 text-orange-300" /> Already paid? Get your product</h2>
      <p className="mt-1 text-sm text-white/70">Enter the PIN you used in your transfer and the WhatsApp number you gave us.</p>
      <div className="mt-3 space-y-2">
        <input value={pin} onChange={(e) => { setPin(e.target.value.toUpperCase()); setGo(null); }} placeholder="Payment PIN, e.g. SC-4K7Q2M" className="w-full rounded-xl border border-white/15 bg-white/5 px-4 py-3 font-mono placeholder:font-sans placeholder:text-white/40 focus:border-orange-300 focus:outline-none" />
        <input value={wa} onChange={(e) => { setWa(e.target.value); setGo(null); }} inputMode="tel" placeholder="Your WhatsApp number" className="w-full rounded-xl border border-white/15 bg-white/5 px-4 py-3 placeholder:text-white/40 focus:border-orange-300 focus:outline-none" />
        <button onClick={() => pin.trim().length >= 4 && wa.replace(/\D/g, "").length >= 7 && setGo({ pin: pin.trim(), wa: wa.trim() })} className="w-full rounded-xl bg-orange-400 py-3 font-extrabold text-black">Check my order</button>
      </div>
      {go && <div className="mt-4"><OrderStatus key={go.pin + go.wa} pin={go.pin} whatsapp={go.wa} /></div>}
    </section>
  );
}
