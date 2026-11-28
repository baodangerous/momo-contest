import { normalizeCustomerKey } from "@/lib/core-engine";
import { DEMO_CUSTOMER_FLAGS, INITIAL_DEMO_CONDO_ORDERS } from "@/lib/demo-data";
import { getSupabaseServerClient } from "@/lib/supabase";
import type {
  CustomerFlag,
  EphemeralDeliveryInfo,
  GateType,
  Order,
  PaymentTransaction,
} from "@/types/khop";

interface MemoryStore {
  orders: Order[];
  transactions: PaymentTransaction[];
  customerFlags?: CustomerFlag[];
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
  // Store tạo từ phiên bản cũ (HMR) có thể chưa có danh sách cảnh báo
  globalForStore.__KHOP_STORE__.customerFlags ??= structuredClone(DEMO_CUSTOMER_FLAGS);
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
        comment_hash: o.commentHash ?? null,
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

/**
 * Kiểm tra comment_hash (SHA-256) đã tồn tại chưa để chống tạo trùng đơn
 * khi chủ quán bấm bóc comment lần 2 trên cùng một bài đăng.
 */
export async function filterDuplicateOrdersByHash(
  candidates: Order[]
): Promise<{ uniqueOrders: Order[]; skippedCount: number }> {
  const existingHashes = new Set<string>();
  const store = getMemoryStore();
  for (const o of store.orders) {
    if (o.commentHash) existingHashes.add(o.commentHash);
  }

  const supabase = getSupabaseServerClient();
  const hashesToCheck = candidates
    .map((c) => c.commentHash)
    .filter((h): h is string => Boolean(h));
  if (supabase && hashesToCheck.length > 0) {
    const { data } = await supabase
      .from("orders")
      .select("comment_hash")
      .in("comment_hash", hashesToCheck);
    if (data) {
      for (const row of data) {
        if (row.comment_hash) existingHashes.add(String(row.comment_hash));
      }
    }
  }

  const uniqueOrders: Order[] = [];
  let skippedCount = 0;
  for (const ord of candidates) {
    if (ord.commentHash && existingHashes.has(ord.commentHash)) {
      skippedCount += 1;
      continue;
    }
    if (ord.commentHash) existingHashes.add(ord.commentHash);
    uniqueOrders.push(ord);
  }

  return { uniqueOrders, skippedCount };
}

/**
 * Kiểm tra gateway_transaction_id đã được ghi nhận chưa (Webhook Idempotency)
 * để tránh trường hợp SePay/Casso retry webhook 2 lần làm cộng dồn doanh thu sai.
 */
export async function findTransactionByGatewayId(
  gatewayTxId: string
): Promise<PaymentTransaction | null> {
  if (!gatewayTxId) return null;
  const store = getMemoryStore();
  const inMem = store.transactions.find(
    (t) => t.gatewayTransactionId === gatewayTxId || t.externalTxId === gatewayTxId
  );
  if (inMem) return inMem;

  const supabase = getSupabaseServerClient();
  if (supabase) {
    const { data } = await supabase
      .from("transactions")
      .select("*")
      .or(`gateway_transaction_id.eq.${gatewayTxId},external_tx_id.eq.${gatewayTxId}`)
      .limit(1)
      .maybeSingle();
    if (data) {
      return {
        id: data.id,
        orderId: data.order_id ?? undefined,
        provider: data.provider,
        gatewayTransactionId: data.gateway_transaction_id ?? data.external_tx_id,
        externalTxId: data.external_tx_id ?? data.gateway_transaction_id,
        amount: data.amount,
        description: data.description,
        senderName: data.sender_name ?? "",
        matchStatus: data.match_status,
        diffAmount: data.diff_amount ?? 0,
        createdAt: data.created_at,
      };
    }
  }
  return null;
}

/**
 * Mã đơn phải duy nhất trên toàn bộ các đợt bóc đơn: nếu mã đã có, tăng số thứ tự
 * (#S2-09 → #S2-10 ...) để đơn cũ không bị ghi đè và tiền về vẫn khớp đúng đơn.
 */
export async function assignUniqueOrderCodes(newOrders: Order[]): Promise<Order[]> {
  const newIds = new Set(newOrders.map((o) => o.id));
  const taken = new Set(
    (await listOrders())
      .filter((o) => !newIds.has(o.id))
      .map((o) => o.orderCode.toUpperCase())
  );
  return newOrders.map((order) => {
    let code = order.orderCode;
    const match = code.match(/^#(.+)-(\d+)$/);
    if (match) {
      let n = Number(match[2]);
      while (taken.has(code.toUpperCase())) {
        n += 1;
        code = `#${match[1]}-${String(n).padStart(2, "0")}`;
      }
    }
    taken.add(code.toUpperCase());
    return code === order.orderCode ? order : { ...order, orderCode: code };
  });
}

export async function findOrderByCode(orderCode: string): Promise<Order | null> {
  const normalized = orderCode.toUpperCase().startsWith("#")
    ? orderCode.toUpperCase()
    : `#${orderCode.toUpperCase()}`;

  const orders = await listOrders();
  return orders.find((o) => o.orderCode.toUpperCase() === normalized) ?? null;
}

export async function findOrderById(orderId: string): Promise<Order | null> {
  const orders = await listOrders();
  return orders.find((o) => o.id === orderId || o.orderCode === orderId) ?? null;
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
      gateway_transaction_id: tx.gatewayTransactionId ?? tx.externalTxId,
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

  const supabase = getSupabaseServerClient();
  if (supabase && order) {
    const { data: dbOrder } = await supabase
      .from("orders")
      .select("id")
      .eq("order_code", order.orderCode)
      .maybeSingle();
    if (dbOrder?.id) {
      await supabase.from("ephemeral_delivery_info").upsert(
        {
          order_id: dbOrder.id,
          room_number: info.roomNumber,
          phone_number: info.phoneNumber,
          delivery_note: info.deliveryNote ?? null,
          expires_at: info.expiresAt,
          is_purged: false,
        },
        { onConflict: "order_id" }
      );
    }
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

export function listUnmatchedTransactions(): PaymentTransaction[] {
  return getMemoryStore().transactions.filter(
    (t) => t.matchStatus === "UNMATCHED" && !t.assignedOrderCode
  );
}

export function recordUnmatchedTransaction(
  tx: PaymentTransaction
): PaymentTransaction {
  const store = getMemoryStore();
  store.transactions.unshift(tx);
  return tx;
}

export async function assignUnmatchedTransaction(
  txId: string,
  order: Order,
  updatedOrder: Order
): Promise<{ order: Order; transaction: PaymentTransaction } | null> {
  const store = getMemoryStore();
  const tx = store.transactions.find((t) => t.id === txId);
  if (!tx) return null;

  tx.orderId = order.id;
  tx.orderCode = order.orderCode;
  tx.assignedOrderCode = order.orderCode;
  tx.matchStatus =
    updatedOrder.status === "PAID"
      ? "EXACT"
      : updatedOrder.status === "PARTIAL"
        ? "SHORTFALL"
        : "OVERPAYMENT";
  tx.diffAmount = updatedOrder.paidAmount - updatedOrder.totalAmount;

  const idx = store.orders.findIndex(
    (o) => o.id === updatedOrder.id || o.orderCode === updatedOrder.orderCode
  );
  if (idx >= 0) store.orders[idx] = updatedOrder;

  return { order: updatedOrder, transaction: tx };
}


export function listCustomerFlags(): CustomerFlag[] {
  return getMemoryStore().customerFlags ?? [];
}

async function persistCustomerFlag(flag: CustomerFlag): Promise<void> {
  const supabase = getSupabaseServerClient();
  if (!supabase) return;
  await supabase.from("customer_flags").upsert(
    {
      customer_key: flag.customerKey,
      display_name: flag.displayName,
      boom_count: flag.boomCount,
      last_boom_at: flag.lastBoomAt,
      last_order_code: flag.lastOrderCode ?? null,
      note: flag.note ?? null,
    },
    { onConflict: "customer_key" }
  );
}

/** Đánh dấu khách bom hàng: đơn chuyển BOOMED, hồ sơ cảnh báo của khách tăng 1 lần. */
export async function recordBoomedOrder(
  orderId: string,
  note?: string
): Promise<{ order: Order; flag: CustomerFlag } | null> {
  const store = getMemoryStore();
  const order = store.orders.find((o) => o.id === orderId || o.orderCode === orderId);
  if (!order) return null;

  const now = new Date().toISOString();
  order.status = "BOOMED";
  order.boomedAt = now;
  order.updatedAt = now;

  const key = normalizeCustomerKey(order.customerAlias);
  const flags = store.customerFlags ?? (store.customerFlags = []);
  const existing = flags.find((f) => f.customerKey === key);
  const trimmedNote = note?.trim();
  const flag: CustomerFlag = existing
    ? {
        ...existing,
        displayName: order.customerAlias,
        boomCount: existing.boomCount + 1,
        lastBoomAt: now,
        lastOrderCode: order.orderCode,
        note: trimmedNote || existing.note,
      }
    : {
        customerKey: key,
        displayName: order.customerAlias,
        boomCount: 1,
        lastBoomAt: now,
        lastOrderCode: order.orderCode,
        note: trimmedNote || undefined,
      };
  if (existing) flags[flags.indexOf(existing)] = flag;
  else flags.unshift(flag);

  const supabase = getSupabaseServerClient();
  if (supabase) {
    await supabase
      .from("orders")
      .update({ status: order.status, updated_at: now })
      .eq("order_code", order.orderCode);
  }
  await persistCustomerFlag(flag);
  return { order, flag };
}

export async function updateCustomerFlagNote(
  customerKey: string,
  note: string
): Promise<CustomerFlag | null> {
  const flags = getMemoryStore().customerFlags ?? [];
  const flag = flags.find((f) => f.customerKey === customerKey);
  if (!flag) return null;
  flag.note = note.trim() || undefined;
  await persistCustomerFlag(flag);
  return flag;
}

export async function clearCustomerFlag(customerKey: string): Promise<boolean> {
  const store = getMemoryStore();
  const before = store.customerFlags?.length ?? 0;
  store.customerFlags = (store.customerFlags ?? []).filter(
    (f) => f.customerKey !== customerKey
  );
  const supabase = getSupabaseServerClient();
  if (supabase) {
    await supabase.from("customer_flags").delete().eq("customer_key", customerKey);
  }
  return store.customerFlags.length < before;
}

/**
 * Vercel chạy nhiều server song song và mỗi server có bộ nhớ riêng, nên đơn vừa bóc ở server này
 * có thể chưa có ở server xử lý request tiếp theo. Trình duyệt gửi kèm bản chụp đơn (đã bỏ comment gốc,
 * thông tin giao hàng và ảnh) để server nhận đơn trước khi xử lý. Comment đã che PII mà server đang có
 * thì giữ nguyên.
 */
export function adoptClientOrder(snapshot: unknown): void {
  if (!snapshot || typeof snapshot !== "object") return;
  const incoming = snapshot as Partial<Order>;
  if (typeof incoming.id !== "string" || typeof incoming.orderCode !== "string") return;
  if (!Array.isArray(incoming.items) || typeof incoming.totalAmount !== "number") return;

  const { rawComment: _raw, delivery: _delivery, sourceImage: _image, ...safe } = incoming;
  const store = getMemoryStore();
  const idx = store.orders.findIndex(
    (o) => o.id === incoming.id || o.orderCode === incoming.orderCode
  );
  if (idx >= 0) {
    store.orders[idx] = { ...store.orders[idx], ...safe } as Order;
  } else {
    store.orders.unshift(safe as Order);
  }
}

/** Tương tự adoptClientOrder cho danh sách khách bom hàng mà trình duyệt đang thấy. */
export function adoptClientFlags(flags: unknown): void {
  if (!Array.isArray(flags)) return;
  const store = getMemoryStore();
  const list = (store.customerFlags ??= []);
  for (const f of flags) {
    if (!f || typeof f !== "object" || typeof f.customerKey !== "string") continue;
    const idx = list.findIndex((x) => x.customerKey === f.customerKey);
    if (idx >= 0) list[idx] = { ...list[idx], ...f };
    else list.push(f as CustomerFlag);
  }
}

/** Đưa dữ liệu demo về trạng thái ban đầu (đơn mẫu, không giao dịch, cảnh báo khách mẫu) */
export function resetDemoStore(): void {
  globalForStore.__KHOP_STORE__ = {
    orders: structuredClone(INITIAL_DEMO_CONDO_ORDERS),
    transactions: [],
    customerFlags: structuredClone(DEMO_CUSTOMER_FLAGS),
  };
}
