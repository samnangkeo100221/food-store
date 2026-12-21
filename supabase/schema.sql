-- ============================================================================
-- ប្រព័ន្ធលក់ និងគ្រប់គ្រងអាហារ — អាហារដ្ឋាន ចឹកមី (Chak Mey Food POS)
-- Supabase PostgreSQL Schema & Realtime Configuration
-- ============================================================================
-- វិធីប្រើ: ចម្លងកូដ SQL នេះទៅដាក់ក្នុង Supabase Dashboard -> SQL Editor រួចចុច Run
-- ============================================================================

-- 1. FOODS TABLE (បញ្ជីមុខម្ហូប និងភេសជ្ជៈ)
CREATE TABLE IF NOT EXISTS public.foods (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  initial_letter TEXT NOT NULL DEFAULT '',
  short_code TEXT NOT NULL DEFAULT '',
  image TEXT NOT NULL DEFAULT '',
  cost_price NUMERIC NOT NULL DEFAULT 0,
  selling_price NUMERIC NOT NULL DEFAULT 0,
  available BOOLEAN NOT NULL DEFAULT TRUE,
  deleted BOOLEAN NOT NULL DEFAULT FALSE,
  created_at BIGINT NOT NULL DEFAULT (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT,
  updated_at BIGINT NOT NULL DEFAULT (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT
);

CREATE INDEX IF NOT EXISTS idx_foods_updated_at ON public.foods (updated_at);
CREATE INDEX IF NOT EXISTS idx_foods_category ON public.foods (category);
CREATE INDEX IF NOT EXISTS idx_foods_short_code ON public.foods (short_code);

-- 2. RESTAURANT TABLES (បញ្ជីតុអាហារ - លំនាំដើម ៥ តុ ហើយអាចបន្ថែម/លុបបាន)
CREATE TABLE IF NOT EXISTS public.restaurant_tables (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'vacant' CHECK (status IN ('vacant', 'occupied')),
  active_order_id TEXT NULL,
  deleted BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at BIGINT NOT NULL DEFAULT (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT
);

CREATE INDEX IF NOT EXISTS idx_restaurant_tables_updated_at ON public.restaurant_tables (updated_at);
CREATE INDEX IF NOT EXISTS idx_restaurant_tables_sort_order ON public.restaurant_tables (sort_order);

-- 3. ORDERS TABLE (វគ្គកុម្ម៉ង់តាមតុនីមួយៗ / Table Order Sessions)
CREATE TABLE IF NOT EXISTS public.orders (
  id TEXT PRIMARY KEY,
  table_id TEXT NOT NULL REFERENCES public.restaurant_tables(id) ON DELETE CASCADE,
  table_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'paid', 'cancelled')),
  opened_at BIGINT NOT NULL DEFAULT (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT,
  closed_at BIGINT NULL,
  updated_at BIGINT NOT NULL DEFAULT (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT
);

CREATE INDEX IF NOT EXISTS idx_orders_table_id ON public.orders (table_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders (status);
CREATE INDEX IF NOT EXISTS idx_orders_updated_at ON public.orders (updated_at);

-- 4. ORDER ITEMS TABLE (ជួរមុខម្ហូបដាច់ដោយឡែក ដើម្បីការពារការជាន់ទិន្នន័យពេល Sync ព្រមគ្នា)
CREATE TABLE IF NOT EXISTS public.order_items (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  table_id TEXT NOT NULL,
  item_id TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT '',
  initial_letter TEXT NOT NULL DEFAULT '',
  image TEXT NOT NULL DEFAULT '',
  cost_price NUMERIC NOT NULL DEFAULT 0,
  selling_price NUMERIC NOT NULL DEFAULT 0,
  quantity INTEGER NOT NULL DEFAULT 1,
  note TEXT NULL,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'served')),
  device_name TEXT NULL,
  deleted BOOLEAN NOT NULL DEFAULT FALSE,
  created_at BIGINT NOT NULL DEFAULT (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT,
  updated_at BIGINT NOT NULL DEFAULT (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT
);

CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON public.order_items (order_id);
CREATE INDEX IF NOT EXISTS idx_order_items_table_id ON public.order_items (table_id);
CREATE INDEX IF NOT EXISTS idx_order_items_updated_at ON public.order_items (updated_at);

-- 5. RECEIPTS TABLE (ប្រវត្តិវិក្កយបត្រលក់សរុប)
CREATE TABLE IF NOT EXISTS public.receipts (
  id TEXT PRIMARY KEY,
  invoice_no TEXT NOT NULL,
  timestamp BIGINT NOT NULL,
  table_no TEXT NOT NULL,
  order_id TEXT NULL,
  items JSONB NOT NULL DEFAULT '[]'::JSONB,
  subtotal_amount NUMERIC NOT NULL DEFAULT 0,
  discount_type TEXT NULL CHECK (discount_type IN ('percent', 'amount')),
  discount_value NUMERIC NOT NULL DEFAULT 0,
  discount_amount NUMERIC NOT NULL DEFAULT 0,
  total_amount NUMERIC NOT NULL DEFAULT 0,
  total_cost NUMERIC NOT NULL DEFAULT 0,
  total_profit NUMERIC NOT NULL DEFAULT 0,
  cash_received NUMERIC NOT NULL DEFAULT 0,
  change_amount NUMERIC NOT NULL DEFAULT 0,
  payment_method TEXT NOT NULL DEFAULT 'cash' CHECK (payment_method IN ('cash', 'khqr', 'card')),
  notes TEXT NULL,
  device_name TEXT NULL,
  updated_at BIGINT NOT NULL DEFAULT (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT
);

CREATE INDEX IF NOT EXISTS idx_receipts_timestamp ON public.receipts (timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_receipts_updated_at ON public.receipts (updated_at);

-- ============================================================================
-- SEED DEFAULT 5 TABLES (លំនាំដើម ៥ តុ)
-- ============================================================================
INSERT INTO public.restaurant_tables (id, name, sort_order, status, active_order_id)
VALUES
  ('table-1', 'តុ ១', 1, 'vacant', NULL),
  ('table-2', 'តុ ២', 2, 'vacant', NULL),
  ('table-3', 'តុ ៣', 3, 'vacant', NULL),
  ('table-4', 'តុ ៤', 4, 'vacant', NULL),
  ('table-5', 'តុ ៥', 5, 'vacant', NULL)
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- ENABLE SUPABASE REALTIME FOR MULTI-DEVICE SYNC
-- ============================================================================
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'foods'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.foods;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'restaurant_tables'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.restaurant_tables;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'orders'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'order_items'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.order_items;
  END IF;
END $$;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- NOTE: Configure stricter auth policies when enabling staff login in production
-- ============================================================================
ALTER TABLE public.foods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurant_tables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.receipts ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['foods', 'restaurant_tables', 'orders', 'order_items', 'receipts']
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "pos_full_access_%s" ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY "pos_full_access_%s" ON public.%I FOR ALL USING (true) WITH CHECK (true);',
      tbl, tbl
    );
  END LOOP;
END $$;
