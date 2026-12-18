-- Clothing Shop Stock and Sales Record: Supabase database.
-- Paste this whole file into Supabase > SQL Editor and press Run. Run it once on a new project.
--
-- Security model: each signed-in user has one shop and can only read their own rows.
-- Nobody can write to the tables directly. All changes go through the functions below,
-- which check the rules and apply each change completely or not at all.

create table public.shops (
  user_id uuid primary key references auth.users (id) on delete cascade,
  shop_name text not null check (length(trim(shop_name)) >= 2),
  currency text not null default 'PKR' check (currency = 'PKR'),
  low_stock_threshold int not null default 5 check (low_stock_threshold between 1 and 1000),
  owner_name text not null default '',
  phone text not null default '',
  address text not null default '',
  next_product_no int not null default 1,
  next_sale_no int not null default 1,
  is_demo boolean not null default false
);

create table public.products (
  user_id uuid not null references public.shops (user_id) on delete cascade,
  id text not null,
  name text not null check (length(trim(name)) between 2 and 80),
  category text not null check (category in ('Shirts','Trousers','Kurtas','Jackets','T-Shirts','Jeans','Hoodies','Other')),
  size text not null check (size in ('XS','S','M','L','XL','XXL','Free Size')),
  initial_stock int not null check (initial_stock between 0 and 1000000),
  buying_price numeric(12,2) not null check (buying_price > 0 and buying_price <= 10000000),
  selling_price numeric(12,2) not null check (selling_price > 0 and selling_price <= 10000000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
create unique index products_no_duplicates on public.products (user_id, lower(name), category, size);

-- product_id has no foreign key on purpose: deleting a product keeps its sales history.
create table public.sales (
  user_id uuid not null references public.shops (user_id) on delete cascade,
  id text not null,
  request_id text not null,
  product_id text not null,
  product_name text not null,
  category text not null,
  size text not null,
  quantity int not null check (quantity > 0),
  buying_price_at_sale numeric(12,2) not null,
  selling_price_at_sale numeric(12,2) not null,
  total_amount numeric(18,2) not null,
  total_profit numeric(18,2) not null,
  sale_date timestamptz not null default now(),
  channel text not null default 'store' check (channel in ('store','online')),
  primary key (user_id, id),
  unique (user_id, request_id)
);
create index sales_by_product on public.sales (user_id, product_id);

alter table public.shops enable row level security;
alter table public.products enable row level security;
alter table public.sales enable row level security;
create policy "read own shop" on public.shops for select to authenticated using (user_id = auth.uid());
create policy "read own products" on public.products for select to authenticated using (user_id = auth.uid());
create policy "read own sales" on public.sales for select to authenticated using (user_id = auth.uid());
revoke all on public.shops, public.products, public.sales from anon, authenticated;
grant select on public.shops, public.products, public.sales to authenticated;

-- Locks the caller's shop row, so two devices cannot change stock at the same moment.
create function public.lock_shop() returns public.shops
language plpgsql security definer set search_path = public as $$
declare s public.shops;
begin
  select * into s from shops where user_id = auth.uid() for update;
  if not found then raise exception 'Please sign in again.'; end if;
  return s;
end $$;

create function public.sale_json(s public.sales) returns jsonb
language sql immutable set search_path = public as $$
  select jsonb_build_object('id', s.id, 'requestId', s.request_id, 'productId', s.product_id, 'productName', s.product_name,
    'category', s.category, 'size', s.size, 'quantity', s.quantity, 'buyingPriceAtSale', s.buying_price_at_sale,
    'sellingPriceAtSale', s.selling_price_at_sale, 'totalAmount', s.total_amount, 'totalProfit', s.total_profit,
    'saleDate', s.sale_date, 'channel', s.channel)
$$;

-- The whole shop in one consistent reading, in the shape the app uses.
create function public.get_shop() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'version', 1, 'nextProductNo', h.next_product_no, 'nextSaleNo', h.next_sale_no, 'isDemo', h.is_demo,
    'settings', jsonb_build_object('shopName', h.shop_name, 'currency', h.currency, 'lowStockThreshold', h.low_stock_threshold,
      'ownerName', h.owner_name, 'phone', h.phone, 'address', h.address),
    'products', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'category', p.category, 'size', p.size,
      'initialStock', p.initial_stock, 'buyingPrice', p.buying_price, 'sellingPrice', p.selling_price,
      'createdAt', p.created_at, 'updatedAt', p.updated_at) order by p.id) from products p where p.user_id = h.user_id), '[]'::jsonb),
    'sales', coalesce((select jsonb_agg(sale_json(s) order by s.sale_date, s.id) from sales s where s.user_id = h.user_id), '[]'::jsonb))
  from shops h where h.user_id = auth.uid()
$$;

create function public.add_product(p jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare shop public.shops := lock_shop(); new_id text;
begin
  new_id := 'P-' || lpad(shop.next_product_no::text, greatest(4, length(shop.next_product_no::text)), '0');
  insert into products (user_id, id, name, category, size, initial_stock, buying_price, selling_price)
  values (shop.user_id, new_id, trim(p->>'name'), p->>'category', p->>'size', (p->>'initialStock')::int,
    (p->>'buyingPrice')::numeric, (p->>'sellingPrice')::numeric);
  update shops set next_product_no = next_product_no + 1 where user_id = shop.user_id;
  return new_id;
end $$;

create function public.update_product(p_id text, p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare shop public.shops := lock_shop(); sold bigint;
begin
  select coalesce(sum(quantity), 0) into sold from sales where user_id = shop.user_id and product_id = p_id;
  if (p->>'initialStock')::int < sold then raise exception '% units are already sold, so stock cannot be lower than that.', sold; end if;
  update products set name = trim(p->>'name'), category = p->>'category', size = p->>'size', initial_stock = (p->>'initialStock')::int,
    buying_price = (p->>'buyingPrice')::numeric, selling_price = (p->>'sellingPrice')::numeric, updated_at = now()
  where user_id = shop.user_id and id = p_id;
  if not found then raise exception 'This product no longer exists.'; end if;
end $$;

create function public.restock_product(p_id text, p_quantity int) returns void
language plpgsql security definer set search_path = public as $$
declare shop public.shops := lock_shop();
begin
  if p_quantity is null or p_quantity < 1 then raise exception 'Enter a whole number of 1 or more.'; end if;
  update products set initial_stock = initial_stock + p_quantity, updated_at = now() where user_id = shop.user_id and id = p_id;
  if not found then raise exception 'This product no longer exists.'; end if;
end $$;

create function public.delete_product(p_id text) returns void
language plpgsql security definer set search_path = public as $$
declare shop public.shops := lock_shop();
begin
  delete from products where user_id = shop.user_id and id = p_id;
  if not found then raise exception 'This product no longer exists.'; end if;
end $$;

-- Prices and totals are taken from the database, never from the browser.
create function public.record_sale(p_product_id text, p_quantity int, p_request_id text, p_expected_price numeric, p_channel text default 'store') returns jsonb
language plpgsql security definer set search_path = public as $$
declare shop public.shops := lock_shop(); item public.products; sold bigint; made public.sales;
begin
  if p_channel is null or p_channel not in ('store','online') then raise exception 'Choose where this sale was made.'; end if;
  if exists (select 1 from sales where user_id = shop.user_id and request_id = p_request_id) then raise exception 'This sale has already been recorded.'; end if;
  select * into item from products where user_id = shop.user_id and id = p_product_id;
  if not found then raise exception 'Select a product that exists in inventory.'; end if;
  if p_quantity is null or p_quantity < 1 then raise exception 'Quantity must be a whole number of 1 or more.'; end if;
  select coalesce(sum(quantity), 0) into sold from sales where user_id = shop.user_id and product_id = item.id;
  if p_quantity > item.initial_stock - sold then raise exception 'Only % units are available.', item.initial_stock - sold; end if;
  if item.selling_price is distinct from p_expected_price then raise exception 'The price changed while you were reviewing. Check the new price and confirm again.'; end if;
  insert into sales (user_id, id, request_id, product_id, product_name, category, size, quantity,
    buying_price_at_sale, selling_price_at_sale, total_amount, total_profit, channel)
  values (shop.user_id, 'S-' || lpad(shop.next_sale_no::text, greatest(4, length(shop.next_sale_no::text)), '0'), p_request_id,
    item.id, item.name, item.category, item.size, p_quantity, item.buying_price, item.selling_price,
    item.selling_price * p_quantity, (item.selling_price - item.buying_price) * p_quantity, p_channel)
  returning * into made;
  update shops set next_sale_no = next_sale_no + 1 where user_id = shop.user_id;
  return sale_json(made);
end $$;

create function public.save_settings(s jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare shop public.shops := lock_shop();
begin
  update shops set shop_name = trim(s->>'shopName'), low_stock_threshold = (s->>'lowStockThreshold')::int,
    owner_name = coalesce(s->>'ownerName', ''), phone = coalesce(s->>'phone', ''), address = coalesce(s->>'address', '')
  where user_id = shop.user_id;
end $$;

-- Replaces everything in the caller's shop. Used for demo reset, clearing records and restoring a backup.
create function public.replace_shop(d jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); s jsonb := d->'settings';
begin
  if uid is null then raise exception 'Please sign in again.'; end if;
  insert into shops (user_id, shop_name) values (uid, trim(s->>'shopName')) on conflict (user_id) do nothing;
  perform lock_shop();
  update shops set shop_name = trim(s->>'shopName'), low_stock_threshold = (s->>'lowStockThreshold')::int,
    owner_name = coalesce(s->>'ownerName', ''), phone = coalesce(s->>'phone', ''), address = coalesce(s->>'address', ''),
    next_product_no = (d->>'nextProductNo')::int, next_sale_no = (d->>'nextSaleNo')::int, is_demo = coalesce((d->>'isDemo')::boolean, false)
  where user_id = uid;
  delete from sales where user_id = uid;
  delete from products where user_id = uid;
  insert into products (user_id, id, name, category, size, initial_stock, buying_price, selling_price, created_at, updated_at)
  select uid, x->>'id', x->>'name', x->>'category', x->>'size', (x->>'initialStock')::int, (x->>'buyingPrice')::numeric,
    (x->>'sellingPrice')::numeric, (x->>'createdAt')::timestamptz, (x->>'updatedAt')::timestamptz
  from jsonb_array_elements(d->'products') x;
  insert into sales (user_id, id, request_id, product_id, product_name, category, size, quantity,
    buying_price_at_sale, selling_price_at_sale, total_amount, total_profit, sale_date, channel)
  select uid, x->>'id', x->>'requestId', x->>'productId', x->>'productName', x->>'category', x->>'size', (x->>'quantity')::int,
    (x->>'buyingPriceAtSale')::numeric, (x->>'sellingPriceAtSale')::numeric, (x->>'totalAmount')::numeric,
    (x->>'totalProfit')::numeric, (x->>'saleDate')::timestamptz, coalesce(nullif(x->>'channel', ''), 'store')
  from jsonb_array_elements(d->'sales') x;
  if exists (select 1 from products p where p.user_id = uid and p.initial_stock <
      (select coalesce(sum(quantity), 0) from sales q where q.user_id = uid and q.product_id = p.id)) then
    raise exception 'A product in this data has sold more units than it stocked.';
  end if;
end $$;

-- Fills a brand new account once. Does nothing if the shop already exists.
create function public.init_shop(d jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Please sign in again.'; end if;
  perform pg_advisory_xact_lock(hashtext(auth.uid()::text));
  if not exists (select 1 from shops where user_id = auth.uid()) then perform replace_shop(d); end if;
end $$;

revoke execute on function public.lock_shop(), public.sale_json(public.sales), public.get_shop(), public.add_product(jsonb),
  public.update_product(text, jsonb), public.restock_product(text, int), public.delete_product(text),
  public.record_sale(text, int, text, numeric, text), public.save_settings(jsonb), public.replace_shop(jsonb), public.init_shop(jsonb)
  from public, anon, authenticated;
grant execute on function public.get_shop(), public.add_product(jsonb), public.update_product(text, jsonb),
  public.restock_product(text, int), public.delete_product(text), public.record_sale(text, int, text, numeric, text),
  public.save_settings(jsonb), public.replace_shop(jsonb), public.init_shop(jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- Added 2026-12-18: private shop + no duplicate products on any code path
-- (already applied to the live project via migrations)
-- ---------------------------------------------------------------------------
create or replace function public.products_block_duplicates() returns trigger
language plpgsql set search_path to 'public' as $$
declare clash text;
begin
  select id into clash from public.products
   where user_id = new.user_id and id <> new.id and size = new.size
     and lower(regexp_replace(btrim(name), '\s+', ' ', 'g')) = lower(regexp_replace(btrim(new.name), '\s+', ' ', 'g'))
   limit 1;
  if clash is not null then
    raise exception 'This product is already in stock in the same size (%). Use Restock to add more units.', clash;
  end if;
  return new;
end $$;
create trigger products_block_duplicates before insert or update of name, size on public.products
  for each row execute function public.products_block_duplicates();

-- Only emails on this list can ever get an account. Add a staff email here, then create the user.
create table public.allowed_signups (email text primary key, added_at timestamptz not null default now());
alter table public.allowed_signups enable row level security;
create function public.block_public_signups() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  if not exists (select 1 from public.allowed_signups where email = lower(new.email)) then
    raise exception 'Sign-ups are closed. Ask the shop owner to add your account.';
  end if;
  return new;
end $$;
create trigger block_public_signups before insert on auth.users
  for each row execute function public.block_public_signups();
