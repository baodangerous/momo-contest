import type { CustomerFlag, Order, SellerProfile } from "@/types/khop";

export const TRUSTED_SELLER: SellerProfile = {
  id: "seller-trusted-comtam",
  name: "Chị Lan Bếp Cư Dân",
  shopName: "Cơm Tấm Sườn Nướng Cô Lan (S1–S3)",
  bankCode: "MB",
  accountNo: "0909123456",
  accountName: "NGUYEN THI LAN",
  verifiedOrdersCount: 126,
  activeMonths: 4,
  activeBuildings: ["S1", "S2", "S3"],
  trustLevel: "TRUSTED",
  summaryText: "Đã khớp 126 đơn thật tại S1–S3 trong 4 tháng",
};

export const RISKY_SELLER: SellerProfile = {
  id: "seller-new-saurieng",
  name: "Tài khoản mới #8821",
  shopName: "Gom Sầu Riêng Ri6 Giá Sốc (Cọc 100%)",
  bankCode: "TCB",
  accountNo: "190388899900",
  accountName: "TRAN VAN X",
  verifiedOrdersCount: 0,
  activeMonths: 0,
  activeBuildings: [],
  trustLevel: "WARNING",
  summaryText: "Người bán mới, 0 đơn giao thành công",
};

export const SAMPLE_CONDO_COMMENTS = `Mèo Ú: Sảnh S2 tầng 12 phòng 1204 cho 1 sườn bì chả + 1 trứng ốp la, không hành nha shop, sdt 0912345678
Minh Khôi: Cổng chính Khu B phòng 405 lấy 2 sườn bì ít cơm nhé 0987654321
Bố Gấu: Sảnh S2 căn 1502 đặt 1 sườn bì không hành + 1 canh chua
Hà Linh: Hàng rào Khu A lầu 4 p.408 cho em 1 cơm sườn ốp la giao rào cổng nhé
Tuấn Anh: Sảnh S2 1 phần đặc biệt như cũ nha chị (không rõ có trứng ko)
Mẹ Bắp: Block C tầng 8 p.0802 lấy 2 sườn bì không hành, sdt 0909888777
Ngọc Mai: Sảnh S2 1 sườn bì chả giao sảnh S2
Hoàng Nam: Rào cổng sau Khu B 1 sườn bì + 1 trà tắc
Thảo Vy: Lễ tân trệt lấy 1 phần cơm sườn thêm bì, gọi 0933112233
Anh Đức: Tòa BA4 phòng 302 cho 1 sườn chả ít mỡ giao gấp`;

export const INITIAL_DEMO_CONDO_ORDERS: Order[] = [
  {
    id: "ord-s2-09",
    sellerId: TRUSTED_SELLER.id,
    gateType: "CONDO",
    batchId: "demo",
    batchLabel: "Đơn demo ban đầu",
    batchKind: "DEMO",
    orderCode: "#S2-09",
    customerAlias: "Mèo Ú",
    rawComment: "Mèo Ú: Sảnh S2 cho 1 sườn bì chả + 1 trứng ốp la, không hành nha shop",
    buildingOrTable: "Sảnh S2",
    items: [
      { id: "i1", name: "Sườn bì chả", qty: 1, unitPrice: 45000, note: "Không hành", confidence: 0.96 },
      { id: "i2", name: "Trứng ốp la", qty: 1, unitPrice: 10000, confidence: 0.98 },
    ],
    totalAmount: 55000,
    paidAmount: 0,
    status: "PENDING",
    confidenceMin: 0.96,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: "ord-s2-10",
    sellerId: TRUSTED_SELLER.id,
    gateType: "CONDO",
    batchId: "demo",
    batchLabel: "Đơn demo ban đầu",
    batchKind: "DEMO",
    orderCode: "#S2-10",
    customerAlias: "Tuấn Anh",
    rawComment: "Tuấn Anh: Sảnh S2 1 phần đặc biệt như cũ nha chị (không rõ có trứng ko)",
    buildingOrTable: "Sảnh S2",
    items: [
      { id: "i3", name: "Sườn đặc biệt (?)", qty: 1, unitPrice: 55000, note: "AI chưa rõ có trứng", confidence: 0.62 },
    ],
    totalAmount: 55000,
    paidAmount: 0,
    status: "PENDING",
    confidenceMin: 0.62,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: "ord-s1-04",
    sellerId: TRUSTED_SELLER.id,
    gateType: "CONDO",
    batchId: "demo",
    batchLabel: "Đơn demo ban đầu",
    batchKind: "DEMO",
    orderCode: "#S1-04",
    customerAlias: "Minh Khôi",
    rawComment: "Minh Khôi: Sảnh S1 lấy 2 sườn bì ít cơm nhé",
    buildingOrTable: "Sảnh S1",
    items: [
      { id: "i4", name: "Sườn bì", qty: 2, unitPrice: 40000, note: "Ít cơm", confidence: 0.95 },
    ],
    totalAmount: 80000,
    paidAmount: 80000,
    status: "PAID",
    confidenceMin: 0.95,
    lastSenderName: "LE MINH KHOI",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: "ord-s3-01",
    sellerId: TRUSTED_SELLER.id,
    gateType: "CONDO",
    batchId: "demo",
    batchLabel: "Đơn demo ban đầu",
    batchKind: "DEMO",
    orderCode: "#S3-01",
    customerAlias: "Ngọc Trâm",
    rawComment: "Ngọc Trâm: Sảnh S3 căn 1502 cho em 2 sườn bì chả + 1 trà đào",
    buildingOrTable: "Sảnh S3",
    items: [
      { id: "i5", name: "Sườn bì chả", qty: 2, unitPrice: 45000, note: "1 phần không mỡ hành", confidence: 0.97 },
      { id: "i6", name: "Trà đào", qty: 1, unitPrice: 20000, confidence: 0.96 },
    ],
    totalAmount: 110000,
    paidAmount: 110000,
    status: "PAID",
    confidenceMin: 0.96,
    lastSenderName: "TRAN NGOC TRAM",
    deliveryTime: { time: "11:45", qualifier: "BEFORE", source: "COMMENT" },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: "ord-kb-02",
    sellerId: TRUSTED_SELLER.id,
    gateType: "CONDO",
    batchId: "demo",
    batchLabel: "Đơn demo ban đầu",
    batchKind: "DEMO",
    orderCode: "#KB-02",
    customerAlias: "Hoàng Nam",
    rawComment: "Hoàng Nam: Cổng sau Khu B 1 cơm gà xối mỡ + 1 trứng ốp la",
    buildingOrTable: "Cổng sau Khu B",
    items: [
      { id: "i7", name: "Cơm gà xối mỡ", qty: 1, unitPrice: 40000, confidence: 0.95 },
      { id: "i8", name: "Trứng ốp la", qty: 1, unitPrice: 10000, confidence: 0.98 },
    ],
    totalAmount: 50000,
    paidAmount: 0,
    status: "PENDING",
    confidenceMin: 0.95,
    deliveryTime: { time: "12:00", qualifier: "BEFORE", source: "COMMENT" },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: "ord-ba4-01",
    sellerId: TRUSTED_SELLER.id,
    gateType: "CONDO",
    batchId: "demo",
    batchLabel: "Đơn demo ban đầu",
    batchKind: "DEMO",
    orderCode: "#BA4-01",
    customerAlias: "Anh Đức",
    rawComment: "Anh Đức: Tòa BA4 phòng 302 lấy 1 bún đậu đầy đủ + 1 nem chua rán",
    buildingOrTable: "Tòa BA4",
    items: [
      { id: "i9", name: "Bún đậu đầy đủ", qty: 1, unitPrice: 45000, confidence: 0.97 },
      { id: "i10", name: "Nem chua rán", qty: 1, unitPrice: 15000, confidence: 0.96 },
    ],
    totalAmount: 60000,
    paidAmount: 60000,
    status: "PAID",
    confidenceMin: 0.96,
    lastSenderName: "NGUYEN ANH DUC",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];


/** Hồ sơ khách từng bom hàng (dữ liệu mẫu) để demo cảnh báo khi khách đặt lại */
export const DEMO_CUSTOMER_FLAGS: CustomerFlag[] = [
  {
    customerKey: "hoang nam",
    displayName: "Hoàng Nam",
    boomCount: 2,
    lastBoomAt: "2026-11-21T11:40:00.000Z",
    lastOrderCode: "#CS-04",
    note: "Hẹn ra rào cổng lấy nhưng không xuống, gọi không nghe máy",
  },
];
