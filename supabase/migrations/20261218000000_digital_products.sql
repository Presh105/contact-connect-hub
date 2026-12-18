-- Digital products store: products + orders + bank details
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  tagline text not null default '',
  description text not null default '',
  payment_note text not null default '',
  benefits text not null default '',
  images text[] not null default '{}',
  original_price integer not null default 0,
  discount_price integer not null default 0,
  offer_minutes integer not null default 30,
  pay_minutes integer not null default 15,
  cta_text text not null default 'Buy Now',
  badge text not null default '',
  published boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.product_orders (
  id uuid primary key default gen_random_uuid(),
  product_id uuid references public.products(id) on delete set null,
  product_title text not null default '',
  amount integer not null default 0,
  pin text not null,
  buyer_name text not null default '',
  buyer_whatsapp text not null default '',
  status text not null default 'pending' check (status in ('pending','paid','rejected')),
  created_at timestamptz not null default now()
);

alter table public.products enable row level security;
alter table public.product_orders enable row level security;

grant select on public.products to anon, authenticated;
grant all on public.products to authenticated;
grant insert on public.product_orders to anon, authenticated;
grant select, update, delete on public.product_orders to authenticated;
grant all on public.products, public.product_orders to service_role;

drop policy if exists products_read on public.products;
create policy products_read on public.products for select
  using (published = true or public.has_role(auth.uid(), 'admin'::public.app_role));

drop policy if exists products_admin on public.products;
create policy products_admin on public.products for all to authenticated
  using (public.has_role(auth.uid(), 'admin'::public.app_role))
  with check (public.has_role(auth.uid(), 'admin'::public.app_role));

drop policy if exists orders_insert on public.product_orders;
create policy orders_insert on public.product_orders for insert to anon, authenticated
  with check (status = 'pending');

drop policy if exists orders_admin on public.product_orders;
create policy orders_admin on public.product_orders for all to authenticated
  using (public.has_role(auth.uid(), 'admin'::public.app_role))
  with check (public.has_role(auth.uid(), 'admin'::public.app_role));

create trigger trg_products_touch before update on public.products
  for each row execute function public.touch_updated_at();

insert into public.app_settings (key, value) values
  ('pay_bank', ''), ('pay_account_number', ''), ('pay_account_name', '')
on conflict (key) do nothing;
