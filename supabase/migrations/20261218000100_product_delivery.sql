-- Private delivery links + a safe lookup so buyers get their product once an order is marked paid
create table if not exists public.product_files (
  product_id uuid primary key references public.products(id) on delete cascade,
  delivery_url text not null default '',
  delivery_note text not null default ''
);

alter table public.product_files enable row level security;
grant all on public.product_files to authenticated;
grant all on public.product_files to service_role;

drop policy if exists product_files_admin on public.product_files;
create policy product_files_admin on public.product_files for all to authenticated
  using (public.has_role(auth.uid(), 'admin'::public.app_role))
  with check (public.has_role(auth.uid(), 'admin'::public.app_role));

-- Buyer lookup: needs the PIN and the WhatsApp number used on the order.
-- Only returns the delivery link when the order is marked paid.
create or replace function public.check_order(p_pin text, p_whatsapp text)
returns table(status text, product_title text, delivery_url text, delivery_note text)
language sql
security definer
set search_path = public
as $$
  select o.status,
         o.product_title,
         case when o.status = 'paid' then coalesce(f.delivery_url, '') else '' end,
         case when o.status = 'paid' then coalesce(f.delivery_note, '') else '' end
  from public.product_orders o
  left join public.product_files f on f.product_id = o.product_id
  where upper(trim(o.pin)) = upper(trim(p_pin))
    and length(regexp_replace(p_whatsapp, '\D', '', 'g')) >= 7
    and right(regexp_replace(o.buyer_whatsapp, '\D', '', 'g'), 7) = right(regexp_replace(p_whatsapp, '\D', '', 'g'), 7)
  order by o.created_at desc
  limit 1;
$$;

revoke all on function public.check_order(text, text) from public;
grant execute on function public.check_order(text, text) to anon, authenticated;
