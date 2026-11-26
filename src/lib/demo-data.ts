import type { Order, SellerProfile } from "@/types/khop";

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

export const COUNTER_SELLER: SellerProfile = {
  id: "seller-pho-quay",
  name: "Phở Bò Gia Truyền 24h",
  shopName: "Quầy Phở Bò & Trà Đá",
  bankCode: "VCB",
  accountNo: "0071000999888",
  accountName: "PHAM VAN HUNG",
  verifiedOrdersCount: 540,
  activeMonths: 11,
  activeBuildings: ["Quầy chính"],
  trustLevel: "TRUSTED",
  summaryText: "Quầy quán xác thực Tin Ting",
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

export const COUNTER_MENU = [
  { name: "Phở tái", unitPrice: 45000 },
  { name: "Phở đặc biệt", unitPrice: 55000 },
  { name: "Phở gà", unitPrice: 45000 },
  { name: "Trà đá", unitPrice: 5000 },
  { name: "Quẩy nóng", unitPrice: 10000 },
  { name: "Nước ngọt", unitPrice: 15000 },
];

export const INITIAL_DEMO_CONDO_ORDERS: Order[] = [
  {
    id: "ord-s2-09",
    sellerId: TRUSTED_SELLER.id,
    gateType: "CONDO",
    orderCode: "#S2-09",
    customerAlias: "Mèo Ú",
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
    orderCode: "#S2-10",
    customerAlias: "Tuấn Anh",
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
    orderCode: "#S1-04",
    customerAlias: "Minh Khôi",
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
];

export const RISKY_ESCROW_ORDER: Order = {
  id: "ord-risky-sr01",
  sellerId: RISKY_SELLER.id,
  gateType: "CONDO",
  orderCode: "#SR-88",
  customerAlias: "Bạn (Cư dân S2)",
  buildingOrTable: "Sảnh S2",
  items: [
    { id: "sr1", name: "Sầu riêng Ri6 nguyên trái (3kg)", qty: 2, unitPrice: 240000, note: "Yêu cầu cọc 100%", confidence: 1 },
  ],
  totalAmount: 480000,
  paidAmount: 0,
  status: "PENDING",
  confidenceMin: 1,
  escrowEnabled: true,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

