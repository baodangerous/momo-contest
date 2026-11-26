<p align="center">
  <img src="./docs/hero-banner.svg" alt="Tin Ting" width="100%" />
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Tin_Ting-AI_Order_&_Payment_Sync-A50064?style=for-the-badge&logoColor=white" alt="Tin Ting" />
  <img src="https://img.shields.io/badge/Team-Frozen_III-3B82F6?style=for-the-badge&logoColor=white" alt="Team Frozen III" />
  <img src="https://img.shields.io/badge/Next.js-15_App_Router-1A0512?style=for-the-badge&logo=nextdotjs&logoColor=white" alt="Next.js 15" />
  <img src="https://img.shields.io/badge/Gemini_2.0-Flash_Multimodal-5CA9FB?style=for-the-badge&logo=googlegemini&logoColor=white" alt="Gemini 2.0 Flash" />
  <img src="https://img.shields.io/badge/Supabase-PostgreSQL_Realtime-10B981?style=for-the-badge&logo=supabase&logoColor=white" alt="Supabase" />
  <img src="https://img.shields.io/badge/PII_Masking-100%25_Recall-059669?style=for-the-badge" alt="100% PII Recall" />
</p>

---

## ✦ Đội phát triển — **Frozen III**

| Vai trò | Họ và tên | Email |
| --- | --- | --- |
| **Trưởng nhóm** | Nguyễn Lê Bảo Đăng | [nguyenlebaodang.work@gmail.com](mailto:nguyenlebaodang.work@gmail.com) |
| **Thành viên** | Lê Diễm Quỳnh Như | [lediemquynhnhu.work@gmail.com](mailto:lediemquynhnhu.work@gmail.com) |

---

## ✦ Mục đích của dự án **Tin Ting**

**Tin Ting** là ứng dụng web AI hỗ trợ **đặt đồ ăn cộng đồng, gom đơn tự động và đối soát chuyển khoản tức thì** dành cho cư dân chung cư, sinh viên ký túc xá (KTX), khu trọ và các quầy ăn nhanh.

- **Tin:** Biến mọi **tin nhắn / bình luận / ảnh chụp / giọng nói** đặt món hỗn loạn thành đơn hàng có mã rõ ràng, đồng thời xây dựng **niềm tin** nhờ hồ sơ uy tín dựa trên giao dịch thật, thẻ giao hàng tự hủy và cơ chế giữ tiền an toàn (Mini-Escrow).
- **Ting:** Tiếng **"ting ting"** mỗi khi tiền chuyển khoản về ngân hàng/ví — hệ thống tự động khớp đúng mã đơn, phát hiện ngay chuyển thiếu hoặc tráo mã QR, và báo loa mà không lộ tên khách hàng.

---

## ✦ Tổng quan dự án theo mô hình **STAR**

### 1. **S — Situation (Bối cảnh & Vấn đề thực tế)**
Mỗi ngày có hàng triệu giao dịch mua bán đồ ăn vi mô diễn ra tự phát trong các nhóm Zalo/Facebook chung cư, KTX và tại quầy ăn bình dân, nhưng đang gặp 5 điểm nghẽn lớn:
1. **Đơn hàng hỗn loạn, đa định dạng:** Người mua đặt bằng comment viết tắt (`sbc`, `ko hành`, `như cũ`), chụp ảnh màn hình nhóm chat, gửi file ghi âm hoặc danh sách CSV/Text — chủ bếp phải ghi tay từng đơn, rất dễ nấu thiếu hoặc giao nhầm.
2. **Cấu trúc chỗ ở không đồng nhất:** Mỗi nơi có cách giao nhận khác nhau (chung cư giao *Sảnh S2 / Tháp B / Lễ tân*, KTX giao *Rào cổng sau Khu B / Hàng rào Khu A / Tòa BA4*, nhà trọ giao *Hẻm / Lầu / Cổng bảo vệ*).
3. **Ác mộng đối soát tiền về:** Nickname đặt hàng (`Mèo Ú`) khác hoàn toàn tên tài khoản ngân hàng (`NGUYEN THI HOA`), khiến chủ quán phải dò từng ảnh chụp bill — dễ bị giả bill hoặc sót đơn chuyển thiếu.
4. **Rủi ro lừa đảo 2 chiều:** Người mua dễ bị bùng cọc 100% khi mua gom từ tài khoản lạ; chủ quán ăn đông khách dễ bị kẻ gian dán đè mã QR giấy tại quầy.
5. **Lộ thông tin cá nhân (PII):** Cư dân và sinh viên phải bình luận công khai SĐT, số phòng, tầng/lầu lên nhóm đông người, tiềm ẩn rủi ro mất an toàn và vi phạm nguyên tắc bảo vệ dữ liệu cá nhân (Nghị định 13/2023/NĐ-CP).

---

### 2. **T — Task (Mục tiêu cần giải quyết)**
Xây dựng một sản phẩm **Full-Stack Web App** gọn nhẹ, tối giản chữ, chạy mượt trên cả điện thoại lẫn máy tính với 4 mục tiêu cốt lõi:
- **Bóc đơn đa dữ liệu tức thì:** Tiếp nhận đồng thời Tin nhắn, Ảnh chụp màn hình (Vision AI), Âm thanh (Audio AI), File `CSV`, `JSON`, `TXT` và giọng nói trực tiếp tại quầy (`vi-VN`).
- **Tự khớp tiền real-time & Cảnh báo đỏ nổi bật:** Gắn mã đơn + VietQR động chuẩn Napas, tự đối soát qua Webhook bảo mật (`EXACT` / `SHORTFALL` / `OVERPAYMENT` / `UNMATCHED`) và làm nổi bật ngay các đơn chưa trả hoặc chuyển thiếu bằng cảnh báo đỏ.
- **Tạo cộng đồng đặt món khép kín:** Cho phép người bán đăng bài gom kèm ảnh món ăn thật, cư dân bình luận đặt trực tiếp và đẩy 1 chạm sang Bếp AI.
- **Privacy-by-Design & Chống lừa đảo 2 chiều:** Ẩn danh SĐT/phòng/tầng/hẻm ngay trên trình duyệt trước khi gọi AI, tự hủy địa chỉ giao hàng sau khi giao, ẩn tên khách khi phát loa TTS, và bảo vệ cọc bằng Hồ sơ uy tín + Mini-Escrow.

---

### 3. **A — Action (Cách làm & Kiến trúc triển khai chi tiết)**

#### A. Luồng xử lý hệ thống
```mermaid
flowchart LR
  subgraph IN["Đầu vào Đa dữ liệu & Cộng đồng"]
    M1["Tin nhắn / CSV / JSON / TXT"]
    M2["Ảnh chụp màn hình / Audio"]
    M3["Cộng đồng Đặt món\n(Đăng ảnh & Bình luận)"]
    M4["Quầy quán Voice AI\n(Web Speech vi-VN)"]
  end

  M1 & M3 --> PII["Privacy Shield (Client-Side)\nChe SĐT, phòng, tầng, hẻm"]
  PII & M2 & M4 --> AI["Tin Ting AI Engine\nGemini 2.0 Flash + Hybrid Parser"]

  AI --> CORE["Core Engine\nMã vùng linh hoạt (#S2-09, #RC-01, #B03)\n+ VietQR Động Napas"]
  CORE --> UI["Dashboard Bento 3 cột\nKPI Count-Up • Cảnh báo Đỏ • Sửa món vàng"]
  CORE --> BUYER["Trang Người mua\nHồ sơ uy tín • Thẻ tự hủy • Mini-Escrow"]
  CORE --> WH["Webhook Bảo mật (x-api-key)\nSePay / Casso / MoMo"]
  WH --> RT["Khớp tiền Real-time\nSupabase Realtime • Loa TTS Ẩn tên"]
```

#### B. Cách làm theo 4 Phân hệ (4 Tabs trên giao diện)
| Tab | Mục đích & Tính năng chính | Cách triển khai kỹ thuật |
| --- | --- | --- |
| **1. Bếp & Bóc đơn** | Chủ bếp/người gom nạp đơn từ mọi nguồn, xem tổng món cần nấu và theo dõi tiền về. | Bố cục **Bento cân bằng + Lưới đơn 3 cột**, **Dark Magenta KPI Dashboard** (số tiền Count-Up + ô cảnh báo đỏ `Chưa trả / Thiếu`), **Multi-Data Dropzone** (`Ảnh / Audio / CSV / JSON / TXT` + `Ctrl+V`), thanh lọc nhanh theo điểm nhận (`Sảnh S2`, `Rào cổng sau Khu B`, `Block C`...), tô vàng món có `confidence < 0.8` để chạm sửa inline, modal **Nhắc nợ khéo** và nút **Bão Webhook**. |
| **2. Cộng đồng** | Bảng tin đặt đồ ăn nội khu cho cư dân & sinh viên KTX. | Hỗ trợ đăng bài gom món mới kèm **tải ảnh đồ ăn thật** (có sẵn ảnh minh họa SVG sắc nét), hiển thị badge **Uy tín xanh** / **Người bán mới**, khung bình luận đặt món trực tiếp và nút **1 chạm `Bóc X đơn sang Bếp AI`** đẩy thẳng sang Tab 1. |
| **3. Người mua** | Trang thanh toán Mobile-First giúp người mua kiểm tra độ uy tín và bảo vệ dữ liệu riêng tư. | Hiển thị **Hồ sơ uy tín** (đơn khớp thật vs cảnh báo đỏ 0 đơn), **VietQR động** khóa sẵn số tiền & nội dung `TINTING <MÃ>`, **Thẻ giao hàng tự hủy** linh hoạt mọi chỗ ở (chọn chip *Rào cổng / Sảnh / Bảo vệ / Lễ tân* + tầng/phòng ẩn danh), và **Mini-Escrow** giữ tiền an toàn khi cọc. |
| **4. Quầy Voice** | Phục vụ quầy ăn đông khách (phở, bún, trà đá) tạo đơn rảnh tay và chống gian lận QR. | Dùng **Web Speech API (`vi-VN`)** + fallback gõ tay, sinh thẻ đơn + VietQR động, **đồng hồ 3 phút chống tráo QR**, và **Loa TTS tiếng Việt + Web Audio Siren** đọc đúng bàn & số tiền (tuyệt đối không đọc tên khách), rung thẻ + nháy đỏ khi thiếu tiền. |

#### C. Các kỹ thuật cốt lõi đã cài đặt
1. **Privacy-by-Design (`src/lib/privacy.ts` & `supabase/schema.sql`):**
   - Regex phía Client tự động che SĐT 10 số và địa chỉ nhạy cảm (`tầng 12 phòng 1204`, `lầu 4 p.408`, `căn 1502`, `BA4-305`, `hẻm 45/12`) thành `[PHONE_MASKED_*]` / `[UNIT_MASKED_*]`, nhưng **giữ lại điểm giao công khai** (*Rào cổng, Sảnh, Khu, Tòa, Lễ tân*) để gom chuyến.
   - Bảng `ephemeral_delivery_info` gắn PostgreSQL Trigger `purge_delivery_info_on_delivered()` tự động xóa trắng phòng & SĐT khi đơn chuyển `DELIVERED`.
2. **Core Engine linh hoạt (`src/lib/core-engine.ts`):**
   - Tự suy tiền tố mã đơn theo điểm nhận (`#S2-09`, `#RC-01`, `#CC-01`, `#BA4-01`, `#LT-01`, `#B03`) và trích ngược từ nội dung chuyển khoản lộn xộn (`NGUYEN THI HOA CK S209`).
   - Thuật toán đối soát 4 trạng thái (`EXACT`, `SHORTFALL`, `OVERPAYMENT`, `UNMATCHED`).
3. **Bảo mật tầng ứng dụng (`next.config.ts` & `src/app/api/webhook/payment/route.ts`):**
   - HTTP Security Headers chuẩn Production: `Content-Security-Policy` (`frame-ancestors 'none'`, `base-uri 'none'`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`.
   - Webhook `/api/webhook/payment` bắt buộc xác thực `x-api-key` / `Authorization: Apikey` / `secure-token` (tương thích SePay, Casso, MoMo); không bao giờ tin ảnh chụp bill.
4. **Trải nghiệm UI hiện đại & tiết chế:**
   - Top Navbar trắng sạch có badge đỏ đếm đơn chưa trả, **Scroll Progress Bar**, Hero Neon Glassmorphism với cụm sao 2 tầng [SparkleField.tsx](src/components/ui/SparkleField.tsx) (Seeded Random chống lỗi Hydration) và cặp phím cơ 3D acrylic [KeycapPair.tsx](src/components/ui/KeycapPair.tsx).

#### D. Cấu trúc mã nguồn
```text
├── src/
│   ├── app/
│   │   ├── page.tsx                  # Shell 4 Tab + Top Navbar trắng + Hero + Dark Wine Footer
│   │   ├── layout.tsx                # Metadata, OpenGraph, themeColor, WCAG skip-link
│   │   └── api/
│   │       ├── parse-order/route.ts  # Gemini 2.0 Flash (Text/Image/Audio) + Hybrid fallback parser
│   │       ├── webhook/payment/      # Webhook bảo mật x-api-key + đối soát + sinh câu TTS ẩn tên
│   │       ├── orders/route.ts       # Quản lý đơn & tự hủy ephemeral_delivery_info
│   │       └── datasets/route.ts     # API nạp nhanh kho dữ liệu 10 / 30 / 50 / 100 đơn
│   ├── components/ui/                # Button, Card, StatusBadge, QRCard, TrustBadge, CountUpNumber,
│   │                                 # SparkleField, KeycapPair, ScrollProgress
│   ├── features/
│   │   ├── condo-gate/               # Tab 1: Bếp AI, MultiDataDropzone, KPI Dashboard, Order Grid
│   │   ├── community-feed/           # Tab 2: Cộng đồng đăng bài kèm ảnh món & bình luận đặt món
│   │   ├── buyer-view/               # Tab 3: Hồ sơ uy tín, Thẻ giao hàng tự hủy, Mini-Escrow
│   │   └── counter-gate/             # Tab 4: Voice AI, Loa TTS ẩn tên, Timer 3 phút chống tráo QR
│   └── lib/                          # privacy.ts, core-engine.ts, multidata-parser.ts, supabase.ts
├── supabase/schema.sql               # 4 bảng chuẩn hóa + Trigger tự hủy + Supabase Realtime
├── scripts/                          # generate-dataset.mjs (560 bản ghi) & benchmark-khop.mjs
├── data/                             # Kho dữ liệu synthetic tiếng Việt đa cấu trúc chỗ ở
├── public/images/                    # Ảnh món ăn minh họa (food-comtam.svg, food-bundau.svg)
└── docs/                             # hero-banner.svg & footer-banner.svg (Astroid SVG động)
```

---

### 4. **R — Result (Kết quả đo lường & Kiểm thử)**

Hệ thống được kiểm thử tự động bằng bộ **560 bản ghi tiếng Việt synthetic** (100% không chứa PII thật, đa cấu trúc chỗ ở từ Sảnh chung cư tới Rào cổng KTX & hẻm trọ) cùng kiểm thử trình duyệt end-to-end:

| Chỉ số kiểm thử | Kết quả thực tế | Ý nghĩa |
| --- | --- | --- |
| **PII Masking Recall (300 comment nhiễu)** | **182/182 SĐT (100.0%)** & **193/193 phòng/tầng/hẻm (100.0%)** | Không rò rỉ dữ liệu nhạy cảm lên Cloud AI |
| **Tốc độ bóc đơn hàng loạt (100 đơn)** | **150ms – 831ms** (**120 – 668 đơn/giây**) | Xử lý mượt giờ cao điểm trưa KTX / chung cư |
| **Bóc đơn giọng nói Quầy quán** | **25/25 đơn (100%)** trong **112ms – 159ms** | Tạo đơn & VietQR tức thì tại quầy |
| **Bảo mật Webhook giả mạo** | Từ chối **`HTTP 401 (PASS)`** khi sai `x-api-key` | Chặn tuyệt đối giả mạo xác nhận thanh toán |
| **Đối soát đa kịch bản (Bão Webhook)** | Khớp đủ **4 trạng thái** (`EXACT`, `SHORTFALL`, `OVERPAYMENT`, `UNMATCHED`) | Bắt chính xác chuyển thiếu, rung đỏ + hú còi |
| **Kiểm thử End-to-End trình duyệt** | **0 lỗi Console, 0 lỗi 404**, `tsc --noEmit` & `next build` pass | Sẵn sàng demo trực tiếp ổn định |

<details>
<summary><b>Xem kịch bản Demo 60 giây cho Ban Giám Khảo (4 Tab — 1-Click)</b></summary>

1. **Tab 1 — Bếp & Bóc đơn (20s):** Bấm `10 Cơm tấm` hoặc sang `Đa dữ liệu` thử `Ảnh Zalo mẫu` / `CSV mẫu` / `Audio mẫu` → xem khiên PII che SĐT & phòng/tầng → chạm sửa 1 món màu vàng → bấm **`Bão Webhook`** xem doanh thu nhảy Count-Up và đơn thiếu bật cảnh báo đỏ.
2. **Tab 2 — Cộng đồng (15s):** Xem bài đăng kèm ảnh món ăn, thử bình luận đặt món hoặc bấm **`Đăng bài gom món mới`** tải ảnh thật → bấm **`Bóc X đơn sang Bếp AI`** để nối thẳng về Tab 1.
3. **Tab 3 — Người mua (15s):** Bật `Link Người bán uy tín` (tạo & tự hủy Thẻ giao hàng ẩn danh) rồi chuyển sang `Link Gom sầu riêng cọc 100%` (cảnh báo đỏ + bật **Mini-Escrow** giữ tiền & hoàn tiền).
4. **Tab 4 — Quầy Voice (10s):** Bấm **`Nói mẫu`** → bấm thử 3 nút loa TTS thật: **Trả đủ 95k** (xanh) • **Thiếu 15k** (rung đỏ + hú còi) • **Tráo QR quá 3 phút** (banner đỏ báo chủ quán).

</details>

---

## ✦ Cài đặt & Chạy Local

```bash
# 1. Cài đặt dependencies
npm install

# 2. (Tùy chọn) Gắn GEMINI_API_KEY & Supabase (App vẫn chạy mượt 100% ở chế độ Demo không cần key)
cp .env.example .env.local

# 3. Khởi chạy Web App
npm run dev

# 4. (Tùy chọn) Sinh lại 560 bản ghi test & chạy benchmark vào localhost:3000
npm run data:generate
npm run data:benchmark
```

Mở trình duyệt tại **http://localhost:3000** để trải nghiệm **Tin Ting**.

---

<p align="center">
  <img src="./docs/footer-banner.svg" alt="Tin Ting Footer — Team Frozen III" width="100%" />
</p>
