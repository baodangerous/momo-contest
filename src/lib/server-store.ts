import { normalizeCustomerKey } from "@/lib/core-engine";
import { DEMO_CUSTOMER_FLAGS, INITIAL_DEMO_CONDO_ORDERS } from "@/lib/demo-data";
import { getSupabaseServerClient } from "@/lib/supabase";
import { DEMO_SELLER_ID } from "@/lib/tenant";
import type {
  CustomerFlag,
  EphemeralDeliveryInfo,
  GateType,
  Order,
  PaymentTransaction,
} from "@/types/khop";

interface TenantStore {
  orders: Order[];
  transactions: PaymentTransaction[];
  customerFlags: CustomerFlag[];
}

export interface LivePageBinding {
  pageId: string;
  pageName: string;
  sellerId: string;
  pageAccessToken: string;
  updatedAt: string;
}

interface MultiTenantMemoryStore {
  tenants: Record<string, TenantStore>;
  pageBindings: Record<string, LivePageBinding>;
  postContents: Record<string, { message: string; sourceName: string; permalink?: string }>;
}

const globalForStore = globalThis as unknown as {
  __KHOP_MULTI_STORE__?: MultiTenantMemoryStore;
};

function getRootStore(): MultiTenantMemoryStore {
  if (!globalForStore.__KHOP_MULTI_STORE__) {
    globalForStore.__KHOP_MULTI_STORE__ = {
      tenants: {},
      pageBindings: {},
      postContents: {},
    };
  }
  globalForStore.__KHOP_MULTI_STORE__.pageBindings ??= {};
  globalForStore.__KHOP_MULTI_STORE__.postContents ??= {};
  return globalForStore.__KHOP_MULTI_STORE__;
}

export function registerLivePageBinding(binding: LivePageBinding): void {
  const root = getRootStore();
  root.pageBindings[binding.pageId] = binding;
}

export function getLivePageBinding(pageId: string): LivePageBinding | null {
  return getRootStore().pageBindings[pageId] ?? null;
}

export function registerLivePostContext(
  postId: string,
  info: { message: string; sourceName: string; permalink?: string }
): void {
  getRootStore().postContents[postId] = info;
}

export function getLivePostContext(
  postId: string
): { message: string; sourceName: string; permalink?: string } | null {
  return getRootStore().postContents[postId] ?? null;
}

/**
 * Lấy kho dữ liệu riêng của từng người bán (tenant):
 * - "demo": khởi tạo kèm 3 đơn mẫu + 1 khách cảnh báo mẫu để trình diễn.
 * - Bất kỳ tài khoản thật nào ("fb:<uid>"): khởi tạo TRỐNG HOÀN TOÀN (0 đơn mẫu, 0 cảnh báo mẫu).
 */
function getTenantStore(sellerId: string = DEMO_SELLER_ID): TenantStore {
  const root = getRootStore();
  if (!root.tenants[sellerId]) {
    root.tenants[sellerId] =
      sellerId === DEMO_SELLER_ID
        ? {
            orders: structuredClone(INITIAL_DEMO_CONDO_ORDERS).map((o) => ({
              ...o,
              sellerId: DEMO_SELLER_ID,
            })),
            transactions: [],
            customerFlags: structuredClone(DEMO_CUSTOMER_FLAGS),
          }
        : {
            orders: [],
            transactions: [],
            customerFlags: [],
          };
  }
  return root.tenants[sellerId];
}

export async function listOrders(
  gateType?: GateType,
  sellerId: string = DEMO_SELLER_ID
): Promise<Order[]> {
  const supabase = getSupabaseServerClient();
  if (supabase) {
    let query = supabase
      .from("orders")
      .select("*")
      .eq("seller_id", sellerId)
      .order("created_at", { ascending: false });
    if (gateType) query = query.eq("gate_type", gateType);
    const { data, error } = await query;
    if (!error && data) {
      return data.map((row) => ({
        id: row.id,
        sellerId: row.seller_id ?? sellerId,
        gateType: row.gate_type,
        orderCode: row.order_code,
        commentHash: row.comment_hash ?? undefined,
        customerAlias: row.customer_alias,
        buildingOrTable: row.building_or_table,
        items: row.items ?? [],
        totalAmount: row.total_amount,
        paidAmount: row.paid_amount,
        status: row.status,
        confidenceMin: Number(row.confidence_min ?? 1),
        escrowEnabled: Boolean(row.escrow_enabled),
        rawComment: row.raw_comment ?? undefined,
        batchId: row.batch_id ?? undefined,
        batchLabel: row.batch_label ?? undefined,
        batchKind: row.batch_kind ?? undefined,
        paymentMethod: row.payment_method ?? undefined,
        cashAmount: row.cash_amount ?? undefined,
        lastSenderName: row.last_sender_name ?? undefined,
        deliveryTime: row.delivery_time ?? undefined,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      }));
    }
  }

  const store = getTenantStore(sellerId);
  return gateType
    ? store.orders.filter((o) => o.gateType === gateType)
    : store.orders;
}

export async function upsertOrders(
  newOrders: Order[],
  sellerId: string = DEMO_SELLER_ID
): Promise<Order[]> {
  const store = getTenantStore(sellerId);
  const tagged = newOrders.map((o) => ({ ...o, sellerId }));

  for (const order of tagged) {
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
  if (supabase && tagged.length > 0) {
    await supabase.from("orders").upsert(
      tagged.map((o) => ({
        seller_id: sellerId,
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
        raw_comment: o.rawComment ?? null,
        batch_id: o.batchId ?? null,
        batch_label: o.batchLabel ?? null,
        batch_kind: o.batchKind ?? null,
        payment_method: o.paymentMethod ?? null,
        cash_amount: o.cashAmount ?? 0,
        last_sender_name: o.lastSenderName ?? null,
        delivery_time: o.deliveryTime ?? null,
      })),
      { onConflict: "seller_id,order_code" }
    );
  }

  return tagged;
}

/**
 * Kiểm tra comment_hash (SHA-256) đã tồn tại trong không gian của đúng người bán chưa
 * để chống tạo trùng đơn khi bấm bóc comment lần 2 trên cùng một bài đăng.
 */
export async function filterDuplicateOrdersByHash(
  candidates: Order[],
  sellerId: string = DEMO_SELLER_ID
): Promise<{ uniqueOrders: Order[]; skippedCount: number }> {
  const existingHashes = new Set<string>();
  const store = getTenantStore(sellerId);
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
      .eq("seller_id", sellerId)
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
  gatewayTxId: string,
  sellerId?: string
): Promise<PaymentTransaction | null> {
  if (!gatewayTxId) return null;
  const root = getRootStore();
  const stores = sellerId
    ? [getTenantStore(sellerId)]
    : Object.values(root.tenants);
  for (const store of stores) {
    const inMem = store.transactions.find(
      (t) => t.gatewayTransactionId === gatewayTxId || t.externalTxId === gatewayTxId
    );
    if (inMem) return inMem;
  }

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
 * Mã đơn phải duy nhất trong không gian của người bán: nếu mã đã có, tăng số thứ tự
 * (#S2-09 → #S2-10 ...) để đơn cũ không bị ghi đè và tiền về vẫn khớp đúng đơn.
 */
export async function assignUniqueOrderCodes(
  newOrders: Order[],
  sellerId: string = DEMO_SELLER_ID
): Promise<Order[]> {
  const newIds = new Set(newOrders.map((o) => o.id));
  const taken = new Set(
    (await listOrders(undefined, sellerId))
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

export async function findOrderByCode(
  orderCode: string,
  sellerId: string = DEMO_SELLER_ID
): Promise<Order | null> {
  const normalized = orderCode.toUpperCase().startsWith("#")
    ? orderCode.toUpperCase()
    : `#${orderCode.toUpperCase()}`;

  const orders = await listOrders(undefined, sellerId);
  return orders.find((o) => o.orderCode.toUpperCase() === normalized) ?? null;
}

/**
 * Dùng cho webhook ngân hàng (SePay / Casso / payOS): tìm đúng đơn và chủ quán sở hữu mã đơn đó.
 * Nếu có sellerId ưu tiên tìm trong đúng tenant đó; nếu không, ưu tiên tìm trong các tài khoản LIVE trước rồi mới tới demo.
 */
export async function findOrderAndTenantByCode(
  orderCode: string,
  preferredSellerId?: string
): Promise<{ order: Order; sellerId: string } | null> {
  const normalized = orderCode.toUpperCase().startsWith("#")
    ? orderCode.toUpperCase()
    : `#${orderCode.toUpperCase()}`;

  if (preferredSellerId) {
    const hit = await findOrderByCode(normalized, preferredSellerId);
    if (hit) return { order: hit, sellerId: preferredSellerId };
  }

  const root = getRootStore();
  const tenantIds = Object.keys(root.tenants).sort((a, b) => {
    if (a === DEMO_SELLER_ID && b !== DEMO_SELLER_ID) return 1;
    if (b === DEMO_SELLER_ID && a !== DEMO_SELLER_ID) return -1;
    return 0;
  });

  for (const tid of tenantIds) {
    const hit = root.tenants[tid]?.orders.find(
      (o) => o.orderCode.toUpperCase() === normalized
    );
    if (hit) return { order: hit, sellerId: tid };
  }

  const supabase = getSupabaseServerClient();
  if (supabase) {
    const { data } = await supabase
      .from("orders")
      .select("*")
      .eq("order_code", normalized)
      .limit(1)
      .maybeSingle();
    if (data) {
      const sid = String(data.seller_id ?? DEMO_SELLER_ID);
      return {
        sellerId: sid,
        order: {
          id: data.id,
          sellerId: sid,
          gateType: data.gate_type,
          orderCode: data.order_code,
          customerAlias: data.customer_alias,
          buildingOrTable: data.building_or_table,
          items: data.items ?? [],
          totalAmount: data.total_amount,
          paidAmount: data.paid_amount,
          status: data.status,
          confidenceMin: Number(data.confidence_min ?? 1),
          escrowEnabled: Boolean(data.escrow_enabled),
          createdAt: data.created_at,
          updatedAt: data.updated_at,
        },
      };
    }
  }

  // Đảm bảo demo store luôn có thể tìm nếu là mã demo ban đầu
  const demoHit = await findOrderByCode(normalized, DEMO_SELLER_ID);
  if (demoHit) return { order: demoHit, sellerId: DEMO_SELLER_ID };

  return null;
}

export async function findOrderById(
  orderId: string,
  sellerId: string = DEMO_SELLER_ID
): Promise<Order | null> {
  const orders = await listOrders(undefined, sellerId);
  return orders.find((o) => o.id === orderId || o.orderCode === orderId) ?? null;
}

export async function recordTransactionAndUpdateOrder(
  order: Order,
  tx: PaymentTransaction,
  sellerId: string = order.sellerId || DEMO_SELLER_ID
): Promise<{ order: Order; transaction: PaymentTransaction }> {
  const store = getTenantStore(sellerId);
  const taggedOrder = { ...order, sellerId };
  const idx = store.orders.findIndex(
    (o) => o.id === taggedOrder.id || o.orderCode === taggedOrder.orderCode
  );
  if (idx >= 0) {
    store.orders[idx] = taggedOrder;
  } else {
    store.orders.unshift(taggedOrder);
  }
  store.transactions.unshift(tx);

  const supabase = getSupabaseServerClient();
  if (supabase) {
    await supabase
      .from("orders")
      .update({
        paid_amount: taggedOrder.paidAmount,
        status: taggedOrder.status,
        updated_at: taggedOrder.updatedAt,
      })
      .eq("order_code", taggedOrder.orderCode)
      .eq("seller_id", sellerId);

    await supabase.from("transactions").insert({
      seller_id: sellerId,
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

  return { order: taggedOrder, transaction: tx };
}

export async function saveEphemeralDelivery(
  orderId: string,
  info: EphemeralDeliveryInfo,
  sellerId: string = DEMO_SELLER_ID
): Promise<EphemeralDeliveryInfo> {
  const store = getTenantStore(sellerId);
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
      .eq("seller_id", sellerId)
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

export async function markOrderDeliveredAndPurge(
  orderId: string,
  sellerId: string = DEMO_SELLER_ID
): Promise<Order | null> {
  const store = getTenantStore(sellerId);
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

export function listTransactions(sellerId: string = DEMO_SELLER_ID): PaymentTransaction[] {
  return getTenantStore(sellerId).transactions;
}

export function listUnmatchedTransactions(
  sellerId: string = DEMO_SELLER_ID
): PaymentTransaction[] {
  return getTenantStore(sellerId).transactions.filter(
    (t) => t.matchStatus === "UNMATCHED" && !t.assignedOrderCode
  );
}

export function recordUnmatchedTransaction(
  tx: PaymentTransaction,
  sellerId: string = DEMO_SELLER_ID
): PaymentTransaction {
  const store = getTenantStore(sellerId);
  store.transactions.unshift(tx);
  return tx;
}

export async function assignUnmatchedTransaction(
  txId: string,
  order: Order,
  updatedOrder: Order,
  sellerId: string = DEMO_SELLER_ID
): Promise<{ order: Order; transaction: PaymentTransaction } | null> {
  const store = getTenantStore(sellerId);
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

  const taggedOrder = { ...updatedOrder, sellerId };
  const idx = store.orders.findIndex(
    (o) => o.id === taggedOrder.id || o.orderCode === taggedOrder.orderCode
  );
  if (idx >= 0) store.orders[idx] = taggedOrder;

  return { order: taggedOrder, transaction: tx };
}

export function listCustomerFlags(sellerId: string = DEMO_SELLER_ID): CustomerFlag[] {
  return getTenantStore(sellerId).customerFlags;
}

async function persistCustomerFlag(
  flag: CustomerFlag,
  sellerId: string = DEMO_SELLER_ID
): Promise<void> {
  const supabase = getSupabaseServerClient();
  if (!supabase) return;
  await supabase.from("customer_flags").upsert(
    {
      customer_key: `${sellerId}:${flag.customerKey}`,
      seller_id: sellerId,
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
  note?: string,
  sellerId: string = DEMO_SELLER_ID
): Promise<{ order: Order; flag: CustomerFlag } | null> {
  const store = getTenantStore(sellerId);
  const order = store.orders.find((o) => o.id === orderId || o.orderCode === orderId);
  if (!order) return null;

  const now = new Date().toISOString();
  order.status = "BOOMED";
  order.boomedAt = now;
  order.updatedAt = now;

  const key = normalizeCustomerKey(order.customerAlias);
  const flags = store.customerFlags;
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
      .eq("order_code", order.orderCode)
      .eq("seller_id", sellerId);
  }
  await persistCustomerFlag(flag, sellerId);
  return { order, flag };
}

export async function updateCustomerFlagNote(
  customerKey: string,
  note: string,
  sellerId: string = DEMO_SELLER_ID
): Promise<CustomerFlag | null> {
  const flags = getTenantStore(sellerId).customerFlags;
  const flag = flags.find((f) => f.customerKey === customerKey);
  if (!flag) return null;
  flag.note = note.trim() || undefined;
  await persistCustomerFlag(flag, sellerId);
  return flag;
}

export async function clearCustomerFlag(
  customerKey: string,
  sellerId: string = DEMO_SELLER_ID
): Promise<boolean> {
  const store = getTenantStore(sellerId);
  const before = store.customerFlags.length;
  store.customerFlags = store.customerFlags.filter(
    (f) => f.customerKey !== customerKey
  );
  const supabase = getSupabaseServerClient();
  if (supabase) {
    await supabase
      .from("customer_flags")
      .delete()
      .eq("customer_key", `${sellerId}:${customerKey}`);
  }
  return store.customerFlags.length < before;
}

/**
 * Vercel chạy nhiều server song song và mỗi server có bộ nhớ riêng, nên đơn vừa bóc ở server này
 * có thể chưa có ở server xử lý request tiếp theo. Trình duyệt gửi kèm bản chụp đơn (đã bỏ comment gốc,
 * thông tin giao hàng và ảnh) để server nhận đơn trước khi xử lý.
 */
export function adoptClientOrder(
  snapshot: unknown,
  sellerId: string = DEMO_SELLER_ID
): void {
  if (!snapshot || typeof snapshot !== "object") return;
  const incoming = snapshot as Partial<Order>;
  if (typeof incoming.id !== "string" || typeof incoming.orderCode !== "string") return;
  if (!Array.isArray(incoming.items) || typeof incoming.totalAmount !== "number") return;

  const { rawComment: _raw, delivery: _delivery, sourceImage: _image, ...safe } = incoming;
  const store = getTenantStore(sellerId);
  const idx = store.orders.findIndex(
    (o) => o.id === incoming.id || o.orderCode === incoming.orderCode
  );
  if (idx >= 0) {
    store.orders[idx] = { ...store.orders[idx], ...safe, sellerId } as Order;
  } else {
    store.orders.unshift({ ...safe, sellerId } as Order);
  }
}

/** Tương tự adoptClientOrder cho danh sách khách bom hàng mà trình duyệt đang thấy. */
export function adoptClientFlags(
  flags: unknown,
  sellerId: string = DEMO_SELLER_ID
): void {
  if (!Array.isArray(flags)) return;
  const store = getTenantStore(sellerId);
  const list = store.customerFlags;
  for (const f of flags) {
    if (!f || typeof f !== "object" || typeof f.customerKey !== "string") continue;
    const idx = list.findIndex((x) => x.customerKey === f.customerKey);
    if (idx >= 0) list[idx] = { ...list[idx], ...f };
    else list.push(f as CustomerFlag);
  }
}

/** Đưa dữ liệu DEMO về trạng thái ban đầu (chỉ tác động tenant "demo", không đụng dữ liệu người dùng thật) */
export function resetDemoStore(): void {
  const root = getRootStore();
  root.tenants[DEMO_SELLER_ID] = {
    orders: structuredClone(INITIAL_DEMO_CONDO_ORDERS).map((o) => ({
      ...o,
      sellerId: DEMO_SELLER_ID,
    })),
    transactions: [],
    customerFlags: structuredClone(DEMO_CUSTOMER_FLAGS),
  };
}

/** Xóa sạch dữ liệu của riêng một tài khoản thật (khi chủ quán muốn làm mới phiên bán hàng) */
export function clearSellerStore(sellerId: string): void {
  if (!sellerId || sellerId === DEMO_SELLER_ID) {
    resetDemoStore();
    return;
  }
  const root = getRootStore();
  root.tenants[sellerId] = {
    orders: [],
    transactions: [],
    customerFlags: [],
  };
}
