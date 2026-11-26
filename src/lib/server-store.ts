import { INITIAL_DEMO_CONDO_ORDERS } from "@/lib/demo-data";
import { getSupabaseServerClient } from "@/lib/supabase";
import type {
  EphemeralDeliveryInfo,
  GateType,
  Order,
  PaymentTransaction,
} from "@/types/khop";

interface MemoryStore {
  orders: Order[];
  transactions: PaymentTransaction[];
}

const globalForStore = globalThis as unknown as {
  __KHOP_STORE__?: MemoryStore;
};

function getMemoryStore(): MemoryStore {
  if (!globalForStore.__KHOP_STORE__) {
    globalForStore.__KHOP_STORE__ = {
      orders: structuredClone(INITIAL_DEMO_CONDO_ORDERS),
      transactions: [],
    };
  }
  return globalForStore.__KHOP_STORE__;
}

export async function listOrders(gateType?: GateType): Promise<Order[]> {
  const supabase = getSupabaseServerClient();
  if (supabase) {
    let query = supabase
      .from("orders")
      .select("*")
      .order("created_at", { ascending: false });
    if (gateType) query = query.eq("gate_type", gateType);
    const { data, error } = await query;
    if (!error && data) {
      return data.map((row) => ({
        id: row.id,
        sellerId: row.seller_id ?? "default",
        gateType: row.gate_type,
        orderCode: row.order_code,
        customerAlias: row.customer_alias,
        buildingOrTable: row.building_or_table,
        items: row.items ?? [],
        totalAmount: row.total_amount,
        paidAmount: row.paid_amount,
        status: row.status,
        confidenceMin: Number(row.confidence_min ?? 1),
        escrowEnabled: Boolean(row.escrow_enabled),
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      }));
    }
  }

  const store = getMemoryStore();
  return gateType
    ? store.orders.filter((o) => o.gateType === gateType)
    : store.orders;
}

export async function upsertOrders(newOrders: Order[]): Promise<Order[]> {
  const store = getMemoryStore();
  for (const order of newOrders) {
    const idx = store.orders.findIndex(
      (o) => o.id === order.id || o.orderCode === order.orderCode
    );
    if (idx >= 0) {
      store.orders[idx] = order;
    } else {
      store.orders.unshift(order);
    }
  }

  const supabase = getSupabaseServerClient();
  if (supabase && newOrders.length > 0) {
    await supabase.from("orders").upsert(
      newOrders.map((o) => ({
        order_code: o.orderCode,
        gate_type: o.gateType,
        customer_alias: o.customerAlias,
        building_or_table: o.buildingOrTable,
        items: o.items,
        total_amount: o.totalAmount,
        paid_amount: o.paidAmount,
        status: o.status,
        confidence_min: o.confidenceMin,
        escrow_enabled: Boolean(o.escrowEnabled),
      })),
      { onConflict: "order_code" }
    );
  }

  return newOrders;
}

export async function findOrderByCode(orderCode: string): Promise<Order | null> {
  const normalized = orderCode.toUpperCase().startsWith("#")
    ? orderCode.toUpperCase()
    : `#${orderCode.toUpperCase()}`;

  const orders = await listOrders();
  return orders.find((o) => o.orderCode.toUpperCase() === normalized) ?? null;
}

export async function recordTransactionAndUpdateOrder(
  order: Order,
  tx: PaymentTransaction
): Promise<{ order: Order; transaction: PaymentTransaction }> {
  const store = getMemoryStore();
  const idx = store.orders.findIndex((o) => o.id === order.id || o.orderCode === order.orderCode);
  if (idx >= 0) {
    store.orders[idx] = order;
  } else {
    store.orders.unshift(order);
  }
  store.transactions.unshift(tx);

  const supabase = getSupabaseServerClient();
  if (supabase) {
    await supabase
      .from("orders")
      .update({
        paid_amount: order.paidAmount,
        status: order.status,
        updated_at: order.updatedAt,
      })
      .eq("order_code", order.orderCode);

    await supabase.from("transactions").insert({
      provider: tx.provider,
      external_tx_id: tx.externalTxId,
      amount: tx.amount,
      description: tx.description,
      sender_name: tx.senderName,
      match_status: tx.matchStatus,
      diff_amount: tx.diffAmount,
    });
  }

  return { order, transaction: tx };
}

export async function saveEphemeralDelivery(
  orderId: string,
  info: EphemeralDeliveryInfo
): Promise<EphemeralDeliveryInfo> {
  const store = getMemoryStore();
  const order = store.orders.find((o) => o.id === orderId || o.orderCode === orderId);
  if (order) {
    order.ephemeralDelivery = info;
  }
  return info;
}

export async function markOrderDeliveredAndPurge(orderId: string): Promise<Order | null> {
  const store = getMemoryStore();
  const order = store.orders.find((o) => o.id === orderId || o.orderCode === orderId);
  if (!order) return null;
  order.status = "DELIVERED";
  order.updatedAt = new Date().toISOString();
  if (order.ephemeralDelivery) {
    order.ephemeralDelivery = {
      ...order.ephemeralDelivery,
      roomNumber: "",
      phoneNumber: "",
      deliveryNote: "[ĐÃ TỰ HỦY SAU KHI GIAO]",
      isPurged: true,
    };
  }
  return order;
}

export function listTransactions(): PaymentTransaction[] {
  return getMemoryStore().transactions;
}

