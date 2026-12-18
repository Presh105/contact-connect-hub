import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

// Tables are new, so the generated Supabase types don't know them yet.
const db = supabase as any;

export interface Product {
  id: string;
  slug: string;
  title: string;
  tagline: string;
  description: string;
  payment_note: string;
  benefits: string;
  images: string[];
  original_price: number;
  discount_price: number;
  offer_minutes: number;
  pay_minutes: number;
  cta_text: string;
  badge: string;
  published: boolean;
  sort_order: number;
}

export interface PayAccount {
  bank: string;
  number: string;
  name: string;
}

export interface OrderCheck {
  status: "pending" | "paid" | "rejected";
  product_title: string;
  delivery_url: string;
  delivery_note: string;
}

/** Looks up an order by PIN + WhatsApp number. The delivery link only comes back once it is paid. */
export async function checkOrder(pin: string, whatsapp: string): Promise<OrderCheck | null> {
  const { data, error } = await db.rpc("check_order", { p_pin: pin, p_whatsapp: whatsapp });
  if (error || !data || !data.length) return null;
  return data[0] as OrderCheck;
}

export const naira = (n: number) => "₦" + Math.round(n || 0).toLocaleString("en-NG");

export const hasDiscount = (p: Pick<Product, "original_price" | "discount_price">) =>
  p.discount_price > 0 && p.discount_price < p.original_price;

export const percentOff = (p: Pick<Product, "original_price" | "discount_price">) =>
  hasDiscount(p) ? Math.round(((p.original_price - p.discount_price) / p.original_price) * 100) : 0;

export async function fetchProducts(): Promise<Product[]> {
  const { data } = await db
    .from("products")
    .select("*")
    .eq("published", true)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false });
  return (data || []) as Product[];
}

export async function fetchProduct(slug: string): Promise<Product | null> {
  const { data } = await db.from("products").select("*").eq("slug", slug).eq("published", true).maybeSingle();
  return (data as Product) || null;
}

export async function fetchPayAccount(): Promise<PayAccount> {
  const { data } = await db
    .from("app_settings")
    .select("key,value")
    .in("key", ["pay_bank", "pay_account_number", "pay_account_name"]);
  const m: Record<string, string> = {};
  (data || []).forEach((r: any) => (m[r.key] = r.value || ""));
  return { bank: m.pay_bank || "", number: m.pay_account_number || "", name: m.pay_account_name || "" };
}

/** Payment reference the buyer types in the bank "remark" box, e.g. SC-4K7Q2M. */
export function makePin() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return "SC-" + Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

/**
 * Counts down to a deadline (ms epoch). `deadline` null = not started.
 * Returns whole seconds left (0 once finished).
 */
export function useCountdown(deadline: number | null) {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    if (!deadline) return setLeft(null);
    const tick = () => setLeft(Math.max(0, Math.round((deadline - Date.now()) / 1000)));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [deadline]);
  return left;
}

export const clock = (s: number | null) => {
  if (s === null) return "--:--";
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(sec).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
};

/**
 * Per-visitor offer window for a product. The clock starts the first time the
 * price comes into view and survives a page refresh (stored in this browser).
 * When it ends the price goes back to the full price, so the countdown is real.
 */
export function useOfferTimer(product: Product | null) {
  const [deadline, setDeadline] = useState<number | null>(null);
  const started = useRef(false);
  const key = product ? `sc_offer_${product.id}` : "";

  const start = () => {
    if (!product || started.current) return;
    started.current = true;
    let d = 0;
    try {
      d = Number(localStorage.getItem(key)) || 0;
    } catch {}
    if (!d) {
      d = Date.now() + Math.max(1, product.offer_minutes) * 60_000;
      try {
        localStorage.setItem(key, String(d));
      } catch {}
    }
    setDeadline(d);
  };

  const left = useCountdown(deadline);
  const active = !!product && hasDiscount(product) && deadline !== null && (left ?? 0) > 0;
  const expired = deadline !== null && left === 0;
  const price = !product ? 0 : hasDiscount(product) && !expired ? product.discount_price : product.original_price;
  return { start, left, active, expired, started: deadline !== null, price };
}
