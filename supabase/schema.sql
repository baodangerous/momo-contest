-- ============================================================================
-- Tin Ting — Supabase PostgreSQL Schema (Multi-Tenant Production Ready)
-- Tin: Tin nhắn/comment đặt món + Niềm tin hồ sơ uy tín thật
-- Ting: Tiếng "ting ting" tiền về tự khớp đúng đơn, đủ số
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. SELLERS: Hồ sơ người bán & chỉ số uy tín thực tế
CREATE TABLE IF NOT EXISTS public.sellers (
  id TEXT PRIMARY KEY, -- VD: "fb:<facebook_uid>" hoặc "demo"
  name TEXT NOT NULL,
  shop_name TEXT NOT NULL,
  bank_code TEXT NOT NULL DEFAULT 'MB',
  account_no TEXT NOT NULL DEFAULT '',
  account_name TEXT NOT NULL DEFAULT '',
  verified_orders_count INTEGER NOT NULL DEFAULT 0,
  active_months INTEGER NOT NULL DEFAULT 0,
  active_buildings TEXT[] NOT NULL DEFAULT '{}',
  trust_level TEXT NOT NULL DEFAULT 'NEW' CHECK (trust_level IN ('TRUSTED', 'NEW', 'WARNING')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. ORDERS: Đơn hàng tách biệt theo từng chủ quán (seller_id)
CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id TEXT NOT NULL DEFAULT 'demo', -- "fb:<facebook_uid>" cho user thật, "demo" cho bản demo
  gate_type TEXT NOT NULL DEFAULT 'CONDO' CHECK (gate_type IN ('CONDO')),
  order_code TEXT NOT NULL,               -- VD: #S2-09, #A2-01 (duy nhất trong từng seller_id)
  comment_hash TEXT,                      -- SHA-256(sellerId|postScope|customer|rawText) chống trùng đơn
  customer_alias TEXT NOT NULL,
  building_or_table TEXT NOT NULL,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  total_amount INTEGER NOT NULL CHECK (total_amount >= 0),
  paid_amount INTEGER NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (
    status IN ('PENDING', 'PAID', 'PARTIAL', 'OVERPAID', 'ESCROW_HELD', 'DELIVERED', 'BOOMED')
  ),
  confidence_min NUMERIC(3,2) NOT NULL DEFAULT 1.00,
  escrow_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  raw_comment TEXT,                       -- Bản đã che PII ([PHONE_MASKED_*], [UNIT_MASKED_*])
  batch_id TEXT,
  batch_label TEXT,
  batch_kind TEXT,
  payment_method TEXT,
  cash_amount INTEGER DEFAULT 0,
  last_sender_name TEXT,
  delivery_time JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_orders_seller_code UNIQUE (seller_id, order_code)
);

-- 3. TRANSACTIONS: Lịch sử tiền về từ Webhook (SePay / Casso / payOS / MoMo / Cash)
CREATE TABLE IF NOT EXISTS public.transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id TEXT NOT NULL DEFAULT 'demo',
  order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
  provider TEXT NOT NULL DEFAULT 'SEPAY' CHECK (provider IN ('SEPAY', 'CASSO', 'PAYOS', 'MOMO', 'DEMO', 'CASH')),
  gateway_transaction_id TEXT UNIQUE,
  external_tx_id TEXT UNIQUE,
  amount INTEGER NOT NULL CHECK (amount > 0),
  description TEXT NOT NULL,
  sender_name TEXT,
  match_status TEXT NOT NULL CHECK (match_status IN ('EXACT', 'SHORTFALL', 'OVERPAYMENT', 'UNMATCHED')),
  diff_amount INTEGER NOT NULL DEFAULT 0,
  raw_payload JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3b. CUSTOMER_FLAGS: Cảnh báo khách bom hàng, phân tách theo seller_id
CREATE TABLE IF NOT EXISTS public.customer_flags (
  customer_key TEXT PRIMARY KEY,           -- VD: "fb:<uid>:hoang nam"
  seller_id TEXT NOT NULL DEFAULT 'demo',
  display_name TEXT NOT NULL,
  boom_count INTEGER NOT NULL DEFAULT 1 CHECK (boom_count >= 0),
  last_boom_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_order_code TEXT,
  note TEXT
);

-- 4. EPHEMERAL_DELIVERY_INFO: Thẻ giao hàng tự hủy sau khi giao xong
CREATE TABLE IF NOT EXISTS public.ephemeral_delivery_info (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL UNIQUE REFERENCES public.orders(id) ON DELETE CASCADE,
  room_number TEXT,
  phone_number TEXT,
  delivery_note TEXT,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '2 hours'),
  is_purged BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes tối ưu truy vấn đa người dùng & đối soát webhook
CREATE INDEX IF NOT EXISTS idx_orders_seller ON public.orders (seller_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_code ON public.orders (order_code);
CREATE INDEX IF NOT EXISTS idx_orders_comment_hash ON public.orders (seller_id, comment_hash);
CREATE INDEX IF NOT EXISTS idx_orders_gate_status ON public.orders (seller_id, gate_type, status);
CREATE INDEX IF NOT EXISTS idx_transactions_seller ON public.transactions (seller_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_order_id ON public.transactions (order_id);
CREATE INDEX IF NOT EXISTS idx_transactions_gateway_id ON public.transactions (gateway_transaction_id);
CREATE INDEX IF NOT EXISTS idx_customer_flags_seller ON public.customer_flags (seller_id);
CREATE INDEX IF NOT EXISTS idx_ephemeral_expires ON public.ephemeral_delivery_info (expires_at);

-- Tự hủy SĐT & số phòng khi đơn chuyển sang DELIVERED
CREATE OR REPLACE FUNCTION public.purge_delivery_info_on_delivered()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.status = 'DELIVERED' AND OLD.status IS DISTINCT FROM 'DELIVERED' THEN
    UPDATE public.ephemeral_delivery_info
    SET room_number = NULL,
        phone_number = NULL,
        delivery_note = '[ĐÃ TỰ HỦY SAU KHI GIAO]',
        is_purged = TRUE
    WHERE order_id = NEW.id;
  END IF;
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_purge_delivery_info ON public.orders;
CREATE TRIGGER trg_purge_delivery_info
  BEFORE UPDATE ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.purge_delivery_info_on_delivered();

-- Bật Supabase Realtime cho bảng orders & transactions
ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
ALTER PUBLICATION supabase_realtime ADD TABLE public.transactions;
