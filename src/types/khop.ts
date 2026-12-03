export type GateType = "CONDO";

export type OrderStatus =
  | "PENDING"
  | "PAID"
  | "PARTIAL"
  | "OVERPAID"
  | "ESCROW_HELD"
  | "DELIVERED"
  | "BOOMED"; // Khách đặt rồi không nhận / không trả

export type MatchStatus = "EXACT" | "SHORTFALL" | "OVERPAYMENT" | "UNMATCHED";

export type PaymentMethod = "BANK_TRANSFER" | "CASH";

/** Vị trí comment trong ảnh chụp: [ymin, xmin, ymax, xmax], chuẩn hóa 0–1000 */
export type SourceBox = [number, number, number, number];

export type TrustLevel = "TRUSTED" | "NEW" | "WARNING";

export interface OrderItem {
  id: string;
  name: string;
  qty: number;
  unit?: string; // VD: "phần", "hộp", "ly", "kg", "trái", "hũ", "bịch", "thùng", "chục"
  unitPrice: number;
  note?: string;
  confidence: number; // 0.0 - 1.0 (< 0.8 highlighted yellow)
}

export type MerchantProfileId =
  | "AUTO"
  | "FOOD_BOX"
  | "DRINK_CAFE"
  | "FRUIT_PRODUCE"
  | "SNACK_GROCERY";

export interface AgentAnalysisMeta {
  profileId: Exclude<MerchantProfileId, "AUTO">;
  profileName: string;
  venueHint: string;
  detectedUnits: string[];
  autoDetected: boolean;
}

export interface SellerProfile {
  id: string;
  name: string;
  shopName: string;
  bankCode: string;
  accountNo: string;
  accountName: string;
  verifiedOrdersCount: number;
  activeMonths: number;
  activeBuildings: string[];
  trustLevel: TrustLevel;
  summaryText: string;
}

export interface EphemeralDeliveryInfo {
  orderId: string;
  roomNumber: string;
  phoneNumber: string;
  deliveryNote?: string;
  expiresAt: string;
  isPurged: boolean;
}

export interface EvidenceSpan {
  text: string;
  kind: "DISH" | "LOCATION" | "NOTE";
}

export interface ConfidenceBreakdown {
  llm: number;
  menu: number;
  math: number;
  loc: number;
  penalty: number;
}

export type CommentIntent =
  | "ORDER_NEW"
  | "ORDER_AMEND"
  | "ORDER_CANCEL"
  | "ORDER_REPEAT"
  | "PAYMENT_CLAIM"
  | "INQUIRY"
  | "NOISE";

export interface TriageAction {
  id: string;
  postId: string;
  postTitle?: string;
  kind: "AMEND" | "CANCEL" | "REPEAT" | "PAYMENT_CLAIM" | "SOLD_OUT";
  author: string;
  rawText: string;
  targetOrderId?: string;
  targetOrderCode?: string;
  suggestedSummary: string;
  proposedPatch?: {
    setQty?: number;
    addQty?: number;
    addItemName?: string;
    addItemPrice?: number;
    cancelOrder?: boolean;
    repeatItems?: OrderItem[];
    repeatLocation?: string;
    soldOutItem?: string;
  };
  createdAt: string;
  status: "PENDING" | "APPLIED" | "DISMISSED";
}

export interface InquiryItem {
  id: string;
  postId: string;
  author: string;
  rawText: string;
  suggestedReply: string;
  createdAt: string;
}

export interface ShopAliasEntry {
  raw: string;
  canonical: string;
  updatedAt: string;
}

export interface Order {
  id: string;
  sellerId: string;
  gateType: GateType;
  orderCode: string; // e.g. #S2-09, #RC-01
  customerAlias: string;
  buildingOrTable: string; // Điểm nhận, e.g. Sảnh S2, Rào cổng sau Khu B
  commentHash?: string; // SHA-256(postId + customerAlias + rawText) chống trùng đơn
  items: OrderItem[];
  totalAmount: number;
  paidAmount: number;
  status: OrderStatus;
  confidenceMin: number;
  confidenceBreakdown?: ConfidenceBreakdown;
  evidenceSpans?: EvidenceSpan[];
  ambiguityReasons?: string[];
  escrowEnabled?: boolean;
  lastSenderName?: string;
  rawComment?: string; // Comment gốc của người mua (server chỉ giữ bản đã che PII)
  sourceBox?: SourceBox; // AI trả về khi đơn được bóc từ ảnh chụp
  sourceImage?: string; // Ảnh comment gốc (data URL), chỉ giữ trên trình duyệt người bán
  paymentMethod?: PaymentMethod;
  cashAmount?: number;
  cashCollectedAt?: string;
  boomedAt?: string;
  batchId?: string; // Đợt đơn: một bài viết Cộng đồng, một lần dán, một file...
  batchLabel?: string;
  batchKind?: OrderBatchKind;
  delivery?: DeliveryContact; // Phòng/SĐT lấy từ comment gốc, chỉ giữ trên trình duyệt người bán
  deliveryTime?: DeliveryTime; // Giờ giao: đọc từ comment khách hoặc người bán tự đặt
  createdAt: string;
  updatedAt: string;
  ephemeralDelivery?: EphemeralDeliveryInfo;
}

export type OrderBatchKind = "DEMO" | "POST" | "PASTE" | "FILE" | "SAMPLE";

export interface OrderBatch {
  id: string;
  label: string;
  kind: OrderBatchKind;
}

/** Bài viết gốc của một đợt đơn: dùng để phân tích đăng bán ở đâu ra nhiều đơn */
export interface OrderBatchSource {
  batchId: string;
  platform: "FACEBOOK" | "TINTING";
  sourceType: "PAGE" | "GROUP" | "PROFILE" | "COMMUNITY";
  sourceName: string;
  title: string;
  postedAt?: string; // ISO
  commentCount: number;
  permalink?: string;
}

/** Giờ giao hàng. time dạng "HH:MM" (24h) */
export interface DeliveryTime {
  time: string;
  qualifier?: "BEFORE" | "AFTER" | "ABOUT";
  source: "COMMENT" | "SELLER";
}

export interface DeliveryContact {
  phone?: string;
  room?: string;
}

/** Hồ sơ cảnh báo khách bom hàng, lưu theo tên khách đã chuẩn hóa */
export interface CustomerFlag {
  customerKey: string;
  displayName: string;
  boomCount: number;
  lastBoomAt: string;
  lastOrderCode?: string;
  note?: string;
}

export interface PaymentTransaction {
  id: string;
  orderId?: string;
  orderCode?: string;
  provider: "SEPAY" | "CASSO" | "PAYOS" | "MOMO" | "DEMO" | "CASH";
  gatewayTransactionId?: string;
  externalTxId: string;
  amount: number;
  description: string;
  senderName: string;
  matchStatus: MatchStatus;
  diffAmount: number;
  assignedOrderCode?: string;
  createdAt: string;
}

export interface PrivacyMaskResult {
  maskedText: string;
  tokenMap: Record<string, string>;
  phoneCount: number;
  roomCount: number;
  totalMasked: number;
}

