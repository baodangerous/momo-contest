export type GateType = "CONDO";

export type OrderStatus =
  | "PENDING"
  | "PAID"
  | "PARTIAL"
  | "OVERPAID"
  | "ESCROW_HELD"
  | "DELIVERED";

export type MatchStatus = "EXACT" | "SHORTFALL" | "OVERPAYMENT" | "UNMATCHED";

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

export interface Order {
  id: string;
  sellerId: string;
  gateType: GateType;
  orderCode: string; // e.g. #S2-09, #B03
  customerAlias: string;
  buildingOrTable: string; // Điểm nhận, e.g. Sảnh S2, Rào cổng sau Khu B
  items: OrderItem[];
  totalAmount: number;
  paidAmount: number;
  status: OrderStatus;
  confidenceMin: number;
  escrowEnabled?: boolean;
  lastSenderName?: string;
  rawComment?: string;
  createdAt: string;
  updatedAt: string;
  ephemeralDelivery?: EphemeralDeliveryInfo;
}

export interface PaymentTransaction {
  id: string;
  orderId?: string;
  orderCode?: string;
  provider: "SEPAY" | "CASSO" | "MOMO" | "DEMO";
  externalTxId: string;
  amount: number;
  description: string;
  senderName: string;
  matchStatus: MatchStatus;
  diffAmount: number;
  createdAt: string;
}

export interface PrivacyMaskResult {
  maskedText: string;
  tokenMap: Record<string, string>;
  phoneCount: number;
  roomCount: number;
  totalMasked: number;
}

