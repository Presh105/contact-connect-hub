import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { logAudit } from "@/lib/audit";
import { fetchPayAccount, naira, type Product } from "@/lib/products";

const db = supabase as any;

type Draft = Omit<Product, "id"> & { id?: string };
const EMPTY: Draft = {
  slug: "", title: "", tagline: "", description: "", payment_note: "", benefits: "", images: [],
  original_price: 0, discount_price: 0, offer_minutes: 30, pay_minutes: 15, cta_text: "Buy Now",
  badge: "", published: false, sort_order: 0,
};

const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);

async function compress(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1280 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("Could not read image"))), "image/jpeg", 0.85));
}

const HELP = `Line starts:  # big title   ## sub title   ! red box   + green box   ? gold box   ~ blue box   - tick list   > quote   ---
Inline:  **bold**   {orange:coloured}   {glow:glowing}   {blink:blinking}   [link](https://...)
Colours: red orange yellow green blue pink purple white
Picture: ![caption](picture-link)`;

type Order = {
  id: string; product_title: string; amount: number; pin: string; buyer_name: string;
  buyer_whatsapp: string; status: "pending" | "paid" | "rejected"; created_at: string;
};

export function AdminProducts() {
  const [list, setList] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [d, setD] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [acct, setAcct] = useState({ bank: "", number: "", name: "" });

  async function load() {
    const [a, b] = await Promise.all([
      db.from("products").select("*").order("sort_order").order("created_at", { ascending: false }),
      db.from("product_orders").select("*").order("created_at", { ascending: false }).limit(100),
    ]);
    setList((a.data || []) as Product[]);
    setOrders((b.data || []) as Order[]);
    setAcct(await fetchPayAccount());
  }
  useEffect(() => { load(); }, []);

  async function saveAcct() {
    const rows = [
      { key: "pay_bank", value: acct.bank.trim() },
      { key: "pay_account_number", value: acct.number.trim() },
      { key: "pay_account_name", value: acct.name.trim() },
    ];
    const { error } = await db.from("app_settings").upsert(rows, { onConflict: "key" });
    if (error) return toast.error(error.message);
    await logAudit("admin_save_pay_account");
    toast.success("Payment account saved");
  }

  async function upload(files: FileList | null) {
    if (!files || !d) return;
    setBusy(true);
    try {
      const urls: string[] = [];
      for (const f of Array.from(files)) {
        const blob = await compress(f);
        const path = `product-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.jpg`;
        const { error } = await supabase.storage.from("site-assets").upload(path, blob, { contentType: "image/jpeg" });
        if (error) throw error;
        urls.push(supabase.storage.from("site-assets").getPublicUrl(path).data.publicUrl);
      }
      setD({ ...d, images: [...d.images, ...urls] });
      toast.success(`${urls.length} picture${urls.length > 1 ? "s" : ""} added. Tap Save product.`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Upload failed");
    } finally { setBusy(false); }
  }

  async function save() {
    if (!d) return;
    if (!d.title.trim()) return toast.error("Add a title");
    if (d.original_price <= 0) return toast.error("Add the normal price");
    if (d.discount_price && d.discount_price >= d.original_price) return toast.error("Discount price must be lower than the normal price (or 0 for none)");
    const row = { ...d, slug: slugify(d.slug || d.title) };
    delete (row as any).id;
    setBusy(true);
    const res = d.id ? await db.from("products").update(row).eq("id", d.id) : await db.from("products").insert(row);
    setBusy(false);
    if (res.error) return toast.error(res.error.message.includes("duplicate") ? "That web address is already used. Change the slug." : res.error.message);
    await logAudit("admin_save_product", { title: d.title });
    toast.success("Product saved");
    setD(null);
    load();
  }

  async function remove(p: Product) {
    if (!confirm(`Delete "${p.title}"?`)) return;
    const { error } = await db.from("products").delete().eq("id", p.id);
    if (error) return toast.error(error.message);
    toast.success("Deleted"); load();
  }

  async function togglePublish(p: Product) {
    const { error } = await db.from("products").update({ published: !p.published }).eq("id", p.id);
    if (error) return toast.error(error.message);
    load();
  }

  async function setOrder(o: Order, status: Order["status"]) {
    const { error } = await db.from("product_orders").update({ status }).eq("id", o.id);
    if (error) return toast.error(error.message);
    await logAudit(`admin_order_${status}`, { target: o.id });
    load();
  }

  const num = (k: keyof Draft) => (e: React.ChangeEvent<HTMLInputElement>) => setD({ ...d!, [k]: Number(e.target.value) || 0 });
  const txt = (k: keyof Draft) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setD({ ...d!, [k]: e.target.value });
  const pending = orders.filter((o) => o.status === "pending");

  return (
    <div className="space-y-4 rounded-lg border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-semibold">Digital products</h2>
          <p className="text-sm text-muted-foreground">Shown at /products. {pending.length ? `${pending.length} order${pending.length > 1 ? "s" : ""} waiting.` : "No orders waiting."}</p>
        </div>
        {!d && <Button onClick={() => setD({ ...EMPTY })}>+ New product</Button>}
      </div>

      {/* bank account */}
      <details className="rounded-md border p-3">
        <summary className="cursor-pointer text-sm font-medium">Payment account (shown on the payment screen)</summary>
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          <Input placeholder="Bank name" value={acct.bank} onChange={(e) => setAcct({ ...acct, bank: e.target.value })} />
          <Input placeholder="Account number" inputMode="numeric" value={acct.number} onChange={(e) => setAcct({ ...acct, number: e.target.value })} />
          <Input placeholder="Account name" value={acct.name} onChange={(e) => setAcct({ ...acct, name: e.target.value })} />
        </div>
        <Button className="mt-3" size="sm" onClick={saveAcct}>Save account</Button>
      </details>

      {/* editor */}
      {d && (
        <div className="space-y-3 rounded-md border-2 border-primary/40 p-3">
          <h3 className="font-semibold">{d.id ? "Edit product" : "New product"}</h3>
          <Input placeholder="Title" value={d.title} onChange={(e) => setD({ ...d, title: e.target.value, slug: d.id ? d.slug : slugify(e.target.value) })} />
          <Input placeholder="Web address (slug), e.g. status-views-playbook" value={d.slug} onChange={txt("slug")} />
          <Input placeholder="One-line promise under the title" value={d.tagline} onChange={txt("tagline")} />

          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs">Normal price (₦)<Input inputMode="numeric" value={d.original_price || ""} onChange={num("original_price")} /></label>
            <label className="text-xs">Discount price (₦, 0 = none)<Input inputMode="numeric" value={d.discount_price || ""} onChange={num("discount_price")} /></label>
            <label className="text-xs">Discount lasts (minutes)<Input inputMode="numeric" value={d.offer_minutes || ""} onChange={num("offer_minutes")} /></label>
            <label className="text-xs">Payment window (minutes)<Input inputMode="numeric" value={d.pay_minutes || ""} onChange={num("pay_minutes")} /></label>
            <label className="text-xs">Buy button text<Input value={d.cta_text} onChange={txt("cta_text")} /></label>
            <label className="text-xs">Badge (e.g. HOT, NEW)<Input value={d.badge} onChange={txt("badge")} /></label>
          </div>
          <p className="text-xs text-muted-foreground">When the discount countdown ends the page switches back to the normal price, so the timer is honest.</p>

          <div>
            <p className="mb-1 text-xs font-medium">Pictures (first one is the cover)</p>
            <div className="flex flex-wrap gap-2">
              {d.images.map((u, i) => (
                <div key={u} className="relative">
                  <img src={u} alt="" className="h-20 w-20 rounded object-cover" />
                  <div className="absolute inset-x-0 bottom-0 flex justify-between bg-black/60 px-1 text-[10px] text-white">
                    {i > 0 ? <button onClick={() => { const a = [...d.images]; [a[i - 1], a[i]] = [a[i], a[i - 1]]; setD({ ...d, images: a }); }}>◀</button> : <span />}
                    <button onClick={() => setD({ ...d, images: d.images.filter((x) => x !== u) })}>✕</button>
                  </div>
                </div>
              ))}
            </div>
            <input type="file" accept="image/*" multiple disabled={busy} onChange={(e) => upload(e.target.files)} className="mt-2 text-sm" />
          </div>

          <label className="block text-xs">What you get (one benefit per line)
            <Textarea rows={5} value={d.benefits} onChange={txt("benefits")} />
          </label>
          <label className="block text-xs">Sales page text (colours, boxes, headings)
            <Textarea rows={12} value={d.description} onChange={txt("description")} placeholder={"# Stop losing customers\nMost sellers {red:post and pray}.\n+ This guide fixes that.\n- Step by step\n- Works on any phone"} />
          </label>
          <label className="block text-xs">Message on the payment screen (same styling, optional)
            <Textarea rows={4} value={d.payment_note} onChange={txt("payment_note")} placeholder={"! Do not send less than the amount shown\n+ Delivery on WhatsApp within minutes"} />
          </label>
          <pre className="whitespace-pre-wrap rounded bg-muted p-2 text-[11px] text-muted-foreground">{HELP}</pre>

          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={d.published} onChange={(e) => setD({ ...d, published: e.target.checked })} /> Published (visible to everyone)</label>
            <label className="flex items-center gap-2 text-xs">Order<Input className="h-8 w-16" inputMode="numeric" value={d.sort_order} onChange={num("sort_order")} /></label>
          </div>
          <div className="flex gap-2">
            <Button onClick={save} disabled={busy}>{busy ? "Working…" : "Save product"}</Button>
            <Button variant="outline" onClick={() => setD(null)}>Cancel</Button>
          </div>
        </div>
      )}

      {/* product list */}
      <div className="divide-y rounded-md border">
        {list.map((p) => (
          <div key={p.id} className="flex flex-wrap items-center gap-3 p-3">
            {p.images[0] && <img src={p.images[0]} alt="" className="h-12 w-12 rounded object-cover" />}
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{p.title}</p>
              <p className="text-xs text-muted-foreground">{naira(p.original_price)}{p.discount_price ? ` → ${naira(p.discount_price)}` : ""} · /products/{p.slug} · {p.published ? "live" : "hidden"}</p>
            </div>
            <Button size="sm" variant="ghost" onClick={() => togglePublish(p)}>{p.published ? "Hide" : "Publish"}</Button>
            <Button size="sm" variant="ghost" onClick={() => { setD({ ...p }); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Edit</Button>
            <Button size="sm" variant="ghost" className="text-destructive" onClick={() => remove(p)}>Delete</Button>
          </div>
        ))}
        {!list.length && <p className="p-4 text-center text-sm text-muted-foreground">No products yet.</p>}
      </div>

      {/* orders */}
      <div>
        <h3 className="mb-2 font-semibold">Orders</h3>
        <div className="space-y-2">
          {orders.map((o) => (
            <div key={o.id} className={`rounded-md border p-3 text-sm ${o.status === "pending" ? "border-yellow-500 bg-yellow-500/5" : ""}`}>
              <div className="flex flex-wrap justify-between gap-2">
                <b>{o.product_title}</b>
                <span className="font-mono">{o.pin}</span>
              </div>
              <p>{o.buyer_name} · <a className="underline" href={`https://wa.me/${o.buyer_whatsapp.replace(/\D/g, "")}`} target="_blank" rel="noopener noreferrer">{o.buyer_whatsapp}</a> · <b>{naira(o.amount)}</b></p>
              <p className="text-xs text-muted-foreground">{new Date(o.created_at).toLocaleString()} · {o.status}</p>
              {o.status === "pending" && (
                <div className="mt-2 flex gap-2">
                  <Button size="sm" onClick={() => setOrder(o, "paid")}>Mark paid</Button>
                  <Button size="sm" variant="destructive" onClick={() => setOrder(o, "rejected")}>Reject</Button>
                </div>
              )}
            </div>
          ))}
          {!orders.length && <p className="text-sm text-muted-foreground">No orders yet.</p>}
        </div>
      </div>
    </div>
  );
}
