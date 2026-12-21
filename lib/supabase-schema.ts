export const SUPABASE_SCHEMA_SQL = `-- Supabase PostgreSQL Schema for អាហារដ្ឋាន ចឹកមី - Food POS
-- Run this SQL inside Supabase Dashboard → SQL Editor

create table if not exists public.pos_accounts (
  id text primary key check (id in ('owner', 'shop2', 'shop3')),
  role text not null check (role in ('owner', 'shop')),
  branch_id text check (branch_id in ('shop2', 'shop3') or branch_id is null),
  display_name text not null,
  username text not null unique,
  owner_email text,
  password_hash text,
  session_version integer not null default 1,
  updated_at timestamptz not null default now()
);

create table if not exists public.pos_tables (
  branch_id text not null check (branch_id in ('shop2', 'shop3')),
  name text not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  primary key (branch_id, name)
);

create table if not exists public.pos_foods (
  branch_id text not null check (branch_id in ('shop2', 'shop3')),
  id text not null,
  name text not null,
  category text not null,
  initial_letter text not null default '',
  image text not null default '',
  cost_price numeric not null default 0,
  selling_price numeric not null default 0,
  available boolean not null default true,
  created_at bigint not null default 0,
  updated_at bigint not null default 0,
  primary key (branch_id, id)
);

create table if not exists public.pos_table_orders (
  branch_id text not null check (branch_id in ('shop2', 'shop3')),
  table_name text not null,
  items jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (branch_id, table_name)
);

create table if not exists public.pos_receipts (
  branch_id text not null check (branch_id in ('shop2', 'shop3')),
  id text not null,
  invoice_no text not null,
  "timestamp" bigint not null,
  table_no text not null,
  items jsonb not null default '[]'::jsonb,
  total_amount numeric not null default 0,
  total_cost numeric not null default 0,
  total_profit numeric not null default 0,
  cash_received numeric not null default 0,
  change_amount numeric not null default 0,
  payment_method text not null check (payment_method in ('cash', 'khqr', 'card')),
  notes text,
  created_at timestamptz not null default now(),
  primary key (branch_id, id)
);

create index if not exists idx_pos_receipts_branch_timestamp
  on public.pos_receipts (branch_id, "timestamp" desc);

create index if not exists idx_pos_foods_branch_category
  on public.pos_foods (branch_id, category);

-- Enable Row Level Security (server accesses strictly via service_role)
alter table public.pos_accounts enable row level security;
alter table public.pos_tables enable row level security;
alter table public.pos_foods enable row level security;
alter table public.pos_table_orders enable row level security;
alter table public.pos_receipts enable row level security;

-- Grant privileges to service_role only
revoke all on public.pos_accounts from anon, authenticated;
revoke all on public.pos_tables from anon, authenticated;
revoke all on public.pos_foods from anon, authenticated;
revoke all on public.pos_table_orders from anon, authenticated;
revoke all on public.pos_receipts from anon, authenticated;

grant all on public.pos_accounts to service_role;
grant all on public.pos_tables to service_role;
grant all on public.pos_foods to service_role;
grant all on public.pos_table_orders to service_role;
grant all on public.pos_receipts to service_role;`;
