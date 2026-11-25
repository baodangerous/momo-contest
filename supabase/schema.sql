-- ============================================================================
-- Tin Ting (MoMo TechDay 2026 — "1 Lõi AI - 2 Cổng vào")
-- Tin: Tin nhắn/comment đặt món + Niềm tin hồ sơ uy tín thật
-- Ting: Tiếng "ting ting" tiền về tự khớp đúng đơn, đủ số
-- 4 Core Tables: sellers, orders, transactions, ephemeral_delivery_info
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. SELLERS: Hồ sơ người bán & chỉ số uy tín thực tế
CREATE TABLE IF NOT EXISTS public.sellers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  shop_name TEXT NOT NULL,
  bank_code TEXT NOT NULL DEFAULT 'MB',
  account_no TEXT NOT NULL,
  account_name TEXT NOT NULL,
  verified_orders_count INTEGER NOT NULL DEFAULT 0,
  active_months INTEGER NOT NULL DEFAULT 0,
  active_buildings TEXT[] NOT NULL DEFAULT '{}',
  trust_level TEXT NOT NULL DEFAULT 'NEW' CHECK (trust_level IN ('TRUSTED', 'NEW', 'WARNING')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. ORDERS: Đơn hàng chuẩn hóa từ Cổng 1 (Chung cư/KTX) & Cổng 2 (Quầy quán)
CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id UUID REFERENCES public.sellers(id) ON DELETE CASCADE,
  gate_type TEXT NOT NULL CHECK (gate_type IN ('CONDO', 'COUNTER')),
  order_code TEXT NOT NULL UNIQUE, -- VD: #S2-09, #B03
  customer_alias TEXT NOT NULL,    -- Nickname hiển thị (VD: Mèo Ú, Bàn 3)
  building_or_table TEXT NOT NULL, -- VD: Sảnh S2, Sảnh S1, Bàn 3
  items JSONB NOT NULL DEFAULT '[]'::jsonb, -- [{ name, qty, unit_price, note, confidence }]
  total_amount INTEGER NOT NULL CHECK (total_amount >= 0),
  paid_amount INTEGER NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (
    status IN ('PENDING', 'PAID', 'PARTIAL', 'OVERPAID', 'ESCROW_HELD', 'DELIVERED')
  ),
  confidence_min NUMERIC(3,2) NOT NULL DEFAULT 1.00,
  escrow_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. TRANSACTIONS: Lịch sử tiền về từ Webhook (SePay / Casso / MoMo / Demo)
CREATE TABLE IF NOT EXISTS public.transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
  provider TEXT NOT NULL DEFAULT 'SEPAY' CHECK (provider IN ('SEPAY', 'CASSO', 'MOMO', 'DEMO')),
  external_tx_id TEXT UNIQUE,
  amount INTEGER NOT NULL CHECK (amount > 0),
  description TEXT NOT NULL,
  sender_name TEXT,
  match_status TEXT NOT NULL CHECK (match_status IN ('EXACT', 'SHORTFALL', 'OVERPAYMENT', 'UNMATCHED')),
  diff_amount INTEGER NOT NULL DEFAULT 0,
  raw_payload JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. EPHEMERAL_DELIVERY_INFO: Thẻ giao hàng tự hủy (Privacy-by-Design)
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

-- Indexes for fast matching & filtering
CREATE INDEX IF NOT EXISTS idx_orders_code ON public.orders (order_code);
CREATE INDEX IF NOT EXISTS idx_orders_gate_status ON public.orders (gate_type, status);
CREATE INDEX IF NOT EXISTS idx_transactions_order_id ON public.transactions (order_id);
CREATE INDEX IF NOT EXISTS idx_ephemeral_expires ON public.ephemeral_delivery_info (expires_at);

-- Auto-purge ephemeral delivery info when order is marked DELIVERED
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

-- Enable Supabase Realtime for instant "Đã trả" updates
ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
ALTER PUBLICATION supabase_realtime ADD TABLE public.transactions;

