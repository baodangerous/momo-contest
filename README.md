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

**Tin Ting** là ứng dụng web AI hỗ trợ **bán hàng theo nhóm, gom đơn tự động và đối soát chuyển khoản tức thì** dành cho **người bán online trong các nhóm chat** (Zalo/Facebook) của chung cư, ký túc xá (KTX) và khu trọ: cơm hộp, trà sữa, trái cây, đồ ăn vặt… cùng người mua trong các nhóm đó.

- **Tin:** Biến mọi **tin nhắn / bình luận / ảnh chụp / file ghi âm** đặt món hỗn loạn thành đơn hàng có mã rõ ràng, đồng thời xây dựng **niềm tin** nhờ hồ sơ uy tín dựa trên giao dịch thật, thẻ giao hàng tự hủy và cơ chế giữ tiền an toàn (Mini-Escrow).
- **Ting:** Tiếng **"ting ting"** mỗi khi tiền chuyển khoản về ngân hàng/ví — hệ thống tự động khớp đúng mã đơn, phát hiện ngay chuyển thiếu hoặc chuyển dư và bật cảnh báo đỏ cho người bán.

---

## ✦ Tổng quan dự án theo mô hình **STAR**

### 1. **S — Situation (Bối cảnh & Vấn đề thực tế)**
Mỗi ngày có hàng triệu giao dịch mua bán đồ ăn vi mô diễn ra tự phát trong các nhóm Zalo/Facebook chung cư, KTX và khu trọ, nhưng đang gặp 5 điểm nghẽn lớn:
1. **Đơn hàng hỗn loạn, đa định dạng:** Người mua đặt bằng comment viết tắt (`sbc`, `ko hành`, `như cũ`), chụp ảnh màn hình nhóm chat, gửi file ghi âm hoặc danh sách CSV/Text — chủ bếp phải ghi tay từng đơn, rất dễ nấu thiếu hoặc giao nhầm.
2. **Cấu trúc chỗ ở không đồng nhất:** Mỗi nơi có cách giao nhận khác nhau (chung cư giao *Sảnh S2 / Tháp B / Lễ tân*, KTX giao *Rào cổng sau Khu B / Hàng rào Khu A / Tòa BA4*, nhà trọ giao *Hẻm / Lầu / Cổng bảo vệ*).
3. **Ác mộng đối soát tiền về:** Nickname đặt hàng (`Mèo Ú`) khác hoàn toàn tên tài khoản ngân hàng (`NGUYEN THI HOA`), khiến chủ quán phải dò từng ảnh chụp bill — dễ bị giả bill hoặc sót đơn chuyển thiếu.
4. **Rủi ro lừa đảo 2 chiều:** Người mua dễ bị bùng cọc 100% khi mua gom từ tài khoản lạ; người bán dễ bị gửi ảnh bill chuyển khoản giả.
5. **Lộ thông tin cá nhân (PII):** Cư dân và sinh viên phải bình luận công khai SĐT, số phòng, tầng/lầu lên nhóm đông người, tiềm ẩn rủi ro mất an toàn và vi phạm nguyên tắc bảo vệ dữ liệu cá nhân (Nghị định 13/2023/NĐ-CP).

---

### 2. **T — Task (Mục tiêu cần giải quyết)**
Xây dựng một sản phẩm **Full-Stack Web App** gọn nhẹ, tối giản chữ, chạy mượt trên cả điện thoại lẫn máy tính với 4 mục tiêu cốt lõi:
- **Bóc đơn đa dữ liệu tức thì:** Tiếp nhận đồng thời Tin nhắn, Ảnh chụp màn hình (Vision AI), Âm thanh (Audio AI), File `CSV`, `JSON`, `TXT`; AI Agent tự nhận diện loại hàng và đơn vị bán (hộp, ly, kg, hũ, chục).
- **Tự khớp tiền real-time & Cảnh báo đỏ nổi bật:** Gắn mã đơn + VietQR động chuẩn Napas, tự đối soát qua Webhook bảo mật (`EXACT` / `SHORTFALL` / `OVERPAYMENT` / `UNMATCHED`) và làm nổi bật ngay các đơn chưa trả hoặc chuyển thiếu bằng cảnh báo đỏ.
- **Tạo cộng đồng đặt món khép kín:** Cho phép người bán đăng bài gom kèm ảnh món ăn thật, cư dân bình luận đặt trực tiếp và đẩy 1 chạm sang Bếp AI.
- **Privacy-by-Design & Chống lừa đảo 2 chiều:** Ẩn danh SĐT/phòng/tầng/hẻm ngay trên trình duyệt trước khi gọi AI, tự hủy địa chỉ giao hàng sau khi giao, và bảo vệ cọc bằng Hồ sơ uy tín + Mini-Escrow.

---

### 3. **A — Action (Cách làm & Kiến trúc triển khai chi tiết)**

#### A. Luồng xử lý hệ thống
```mermaid
flowchart LR
  subgraph IN["Đầu vào Đa dữ liệu & Cộng đồng"]
    M1["Tin nhắn / CSV / JSON / TXT"]
    M2["Ảnh chụp màn hình / Audio"]
    M3["Cộng đồng Đặt món\n(Đăng ảnh & Bình luận)"]
  end

  M1 & M3 --> PII["Privacy Shield (Client-Side)\nChe SĐT, phòng, tầng, hẻm"]
  PII & M2 --> AI["Tin Ting AI Engine\nMerchant Agent nhận diện loại hàng & đơn vị\nGemini 2.0 Flash + Hybrid Parser"]

  AI --> CORE["Core Engine\nMã vùng linh hoạt (#S2-09, #RC-01, #BA4-01)\n+ VietQR Động Napas"]
  CORE --> UI["Dashboard Bento 3 cột\nKPI Count-Up • Cảnh báo Đỏ • Sửa món vàng"]
  CORE --> BUYER["Trang Người mua\nHồ sơ uy tín • Thẻ tự hủy • Mini-Escrow"]
  CORE --> WH["Webhook Bảo mật (x-api-key)\nSePay / Casso / MoMo"]
  WH --> RT["Khớp tiền Real-time\nSupabase Realtime • Cảnh báo đỏ"]
```

#### B. Cách làm theo 3 Phân hệ (3 Tabs trên giao diện)
| Tab | Mục đích & Tính năng chính | Cách triển khai kỹ thuật |
| --- | --- | --- |
| **1. Bếp & Bóc đơn** | Chủ bếp/người gom nạp đơn từ mọi nguồn, xem tổng món cần nấu và theo dõi tiền về. | Bố cục **Bento cân bằng + Lưới đơn 3 cột**, **Dark Magenta KPI Dashboard** (số tiền Count-Up + ô cảnh báo đỏ `Chưa trả / Thiếu`), **Multi-Data Dropzone** (`Ảnh / Audio / CSV / JSON / TXT` + `Ctrl+V`), chip **Chỗ bán** (`Tự nhận diện` / `Cơm (hộp/mẹt)` / `Trà sữa (ly/chai)` / `Trái cây (kg/trái)` / `Ăn vặt (hũ/chục)`), thanh lọc nhanh theo điểm nhận (`Sảnh S2`, `Rào cổng sau Khu B`, `Block C`...), tô vàng món có `confidence < 0.8` để chạm sửa inline, modal **Nhắc nợ khéo** và nút **Bão Webhook**. |
| **2. Cộng đồng** | Bảng tin đặt đồ ăn nội khu cho cư dân & sinh viên KTX. | Hỗ trợ đăng bài gom món mới kèm **tải ảnh đồ ăn thật** (có sẵn ảnh minh họa SVG sắc nét), hiển thị badge **Uy tín xanh** / **Người bán mới**, khung bình luận đặt món trực tiếp và nút **1 chạm `Bóc X đơn sang Bếp AI`** đẩy thẳng sang Tab 1. |
| **3. Người mua** | Trang thanh toán Mobile-First giúp người mua kiểm tra độ uy tín và bảo vệ dữ liệu riêng tư. | Hiển thị **Hồ sơ uy tín** (đơn khớp thật vs cảnh báo đỏ 0 đơn), **VietQR động** khóa sẵn số tiền & nội dung `TINTING <MÃ>`, **Thẻ giao hàng tự hủy** linh hoạt mọi chỗ ở (chọn chip *Rào cổng / Sảnh / Bảo vệ / Lễ tân* + tầng/phòng ẩn danh), và **Mini-Escrow** giữ tiền an toàn khi cọc. |

#### C. Các kỹ thuật cốt lõi đã cài đặt
1. **Privacy-by-Design (`src/lib/privacy.ts` & `supabase/schema.sql`):**
   - Regex phía Client tự động che SĐT 10 số và địa chỉ nhạy cảm (`tầng 12 phòng 1204`, `lầu 4 p.408`, `căn 1502`, `BA4-305`, `hẻm 45/12`) thành `[PHONE_MASKED_*]` / `[UNIT_MASKED_*]`, nhưng **giữ lại điểm giao công khai** (*Rào cổng, Sảnh, Khu, Tòa, Lễ tân*) để gom chuyến.
   - Bảng `ephemeral_delivery_info` gắn PostgreSQL Trigger `purge_delivery_info_on_delivered()` tự động xóa trắng phòng & SĐT khi đơn chuyển `DELIVERED`.
2. **Adaptive Merchant AI Agent (`src/lib/merchant-agent.ts`):**
   - 4 hồ sơ người bán: `FOOD_BOX` (cơm, đồ ăn), `DRINK_CAFE` (trà sữa, cà phê), `FRUIT_PRODUCE` (trái cây theo kg/trái/thùng), `SNACK_GROCERY` (ăn vặt theo hũ/bịch/chục). Chế độ `AUTO` tự chọn hồ sơ theo từ khóa trong tin nhắn.
   - Hiểu số lượng thập phân và đơn vị tiếng Việt: `2.5kg`, `nửa ký` → 0.5 kg, `1 chục` → 10 quả, `2 ly size L` → ghi chú `Size L`.
   - Dựng prompt Gemini riêng cho từng hồ sơ (kèm thực đơn & đơn giá tham khảo); câu mơ hồ (`như cũ`, `không rõ`) được gắn độ tin cậy thấp để người bán kiểm tra.
3. **Core Engine linh hoạt (`src/lib/core-engine.ts`):**
   - Tự suy tiền tố mã đơn theo điểm nhận (`#S2-09`, `#RC-01`, `#CC-01`, `#BA4-01`, `#LT-01`) và trích ngược từ nội dung chuyển khoản lộn xộn (`NGUYEN THI HOA CK S209`).
   - Thuật toán đối soát 4 trạng thái (`EXACT`, `SHORTFALL`, `OVERPAYMENT`, `UNMATCHED`).
4. **Bảo mật tầng ứng dụng (`next.config.ts` & `src/app/api/webhook/payment/route.ts`):**
   - HTTP Security Headers chuẩn Production: `Content-Security-Policy` (`frame-ancestors 'none'`, `base-uri 'none'`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`.
   - Webhook `/api/webhook/payment` bắt buộc xác thực `x-api-key` / `Authorization: Apikey` / `secure-token` (tương thích SePay, Casso, MoMo); không bao giờ tin ảnh chụp bill.
5. **Trải nghiệm UI hiện đại & tiết chế:**
   - Top Navbar trắng sạch có badge đỏ đếm đơn chưa trả, **Scroll Progress Bar**, Hero Neon Glassmorphism với cụm sao 2 tầng [SparkleField.tsx](src/components/ui/SparkleField.tsx) (Seeded Random chống lỗi Hydration) và cặp phím cơ 3D acrylic [KeycapPair.tsx](src/components/ui/KeycapPair.tsx).

#### D. Cấu trúc mã nguồn
```text
├── src/
│   ├── app/
│   │   ├── page.tsx                  # Shell 3 Tab + Top Navbar trắng + Hero + Dark Wine Footer
│   │   ├── layout.tsx                # Metadata, OpenGraph, themeColor, WCAG skip-link
│   │   └── api/
│   │       ├── parse-order/route.ts  # Gemini 2.0 Flash (Text/Image/Audio) + Hybrid fallback parser
│   │       ├── webhook/payment/      # Webhook bảo mật x-api-key + đối soát 4 trạng thái
│   │       ├── orders/route.ts       # Quản lý đơn & tự hủy ephemeral_delivery_info
│   │       └── datasets/route.ts     # API nạp nhanh kho dữ liệu 10 / 30 / 50 / 100 đơn
│   ├── components/ui/                # Button, Card, StatusBadge, QRCard, TrustBadge, CountUpNumber,
│   │                                 # SparkleField, KeycapPair, ScrollProgress
│   ├── features/
│   │   ├── condo-gate/               # Tab 1: Bếp AI, MultiDataDropzone, KPI Dashboard, Order Grid
│   │   ├── community-feed/           # Tab 2: Cộng đồng đăng bài kèm ảnh món & bình luận đặt món
│   │   └── buyer-view/               # Tab 3: Hồ sơ uy tín, Thẻ giao hàng tự hủy, Mini-Escrow
│   └── lib/                          # privacy.ts, merchant-agent.ts, core-engine.ts, multidata-parser.ts,
│                                     # server-store.ts, demo-data.ts, supabase.ts
├── supabase/schema.sql               # 4 bảng chuẩn hóa + Trigger tự hủy + Supabase Realtime
├── scripts/                          # generate-dataset.mjs (460 bản ghi) & benchmark-khop.mjs
├── data/                             # Kho dữ liệu synthetic tiếng Việt đa cấu trúc chỗ ở
├── public/images/                    # Ảnh món ăn minh họa (food-comtam.svg, food-bundau.svg)
└── docs/                             # hero-banner.svg & footer-banner.svg (Astroid SVG động)
```

---

### 4. **R — Result (Kết quả đo lường & Kiểm thử)**

Hệ thống được kiểm thử tự động bằng bộ **460 bản ghi tiếng Việt synthetic** (100% không chứa PII thật, đa cấu trúc chỗ ở từ Sảnh chung cư tới Rào cổng KTX & hẻm trọ) cùng kiểm thử trình duyệt end-to-end:

| Chỉ số kiểm thử | Kết quả thực tế | Ý nghĩa |
| --- | --- | --- |
| **PII Masking Recall (300 comment nhiễu)** | **182/182 SĐT (100.0%)** & **193/193 phòng/tầng/hẻm (100.0%)** | Không rò rỉ dữ liệu nhạy cảm lên Cloud AI |
| **Tốc độ bóc đơn hàng loạt (100 đơn, parser dự phòng)** | **83ms** (**~1.200 đơn/giây**), 15 đơn được gắn cờ cần kiểm tra | Xử lý mượt giờ cao điểm trưa KTX / chung cư |
| **Bảo mật Webhook giả mạo** | Từ chối **`HTTP 401 (PASS)`** khi sai `x-api-key` | Chặn tuyệt đối giả mạo xác nhận thanh toán |
| **Đối soát đa kịch bản (Bão Webhook)** | Khớp đủ **4 trạng thái** (`EXACT`, `SHORTFALL`, `OVERPAYMENT`, `UNMATCHED`) | Bắt chính xác chuyển thiếu, thẻ đơn rung đỏ |
| **Build & kiểm tra kiểu** | `tsc --noEmit` & `next build` pass | Sẵn sàng deploy |

> Số liệu đo ngày 27/11/2026 bằng `npm run data:benchmark` trên máy local, **không gắn `GEMINI_API_KEY`** (bóc đơn bằng parser dự phòng). Khi bật Gemini, thời gian bóc đơn phụ thuộc độ trễ của API.

<details>
<summary><b>Xem kịch bản Demo 60 giây cho Ban Giám Khảo (3 Tab — 1-Click)</b></summary>

1. **Tab 1 — Bếp & Bóc đơn (20s):** Bấm `10 Cơm tấm` hoặc sang `Đa dữ liệu` thử `Ảnh Zalo mẫu` / `CSV mẫu` / `Audio mẫu` → xem khiên PII che SĐT & phòng/tầng → chạm sửa 1 món màu vàng → bấm **`Bão Webhook`** xem doanh thu nhảy Count-Up và đơn thiếu bật cảnh báo đỏ.
2. **Tab 2 — Cộng đồng (15s):** Xem bài đăng kèm ảnh món ăn, thử bình luận đặt món hoặc bấm **`Đăng bài gom món mới`** tải ảnh thật → bấm **`Bóc X đơn sang Bếp AI`** để nối thẳng về Tab 1.
3. **Tab 3 — Người mua (15s):** Bật `Link Người bán uy tín` (tạo & tự hủy Thẻ giao hàng ẩn danh) rồi chuyển sang `Link Gom sầu riêng cọc 100%` (cảnh báo đỏ + bật **Mini-Escrow** giữ tiền & hoàn tiền).

</details>

---

## ✦ Cài đặt & Chạy Local

```bash
# 1. Cài đặt dependencies
npm install

# 2. (Tùy chọn) Gắn GEMINI_API_KEY, WEBHOOK_SECRET_KEY & Supabase
#    Không có key: văn bản được bóc bằng parser dự phòng, ảnh/audio trả về đơn mẫu,
#    đơn lưu trong bộ nhớ server (mất khi khởi động lại)
cp .env.example .env.local

# 3. Khởi chạy Web App
npm run dev

# 4. (Tùy chọn) Sinh lại 460 bản ghi test & chạy benchmark vào localhost:3000
npm run data:generate
npm run data:benchmark
```

Mở trình duyệt tại **http://localhost:3000** để trải nghiệm **Tin Ting**.

---

## ✦ Công nghệ, thư viện mã nguồn mở & tài sản sử dụng

**Thư viện mã nguồn mở**

| Thư viện | Vai trò | Giấy phép |
| --- | --- | --- |
| [Next.js](https://nextjs.org) 15 | Framework web (App Router, API routes) | MIT |
| [React](https://react.dev) 19 | Thư viện giao diện | MIT |
| [Tailwind CSS](https://tailwindcss.com) 4 | Styling | MIT |
| [TypeScript](https://www.typescriptlang.org) 5 | Ngôn ngữ | Apache-2.0 |
| [@google/generative-ai](https://github.com/google-gemini/generative-ai-js) | SDK gọi Gemini | Apache-2.0 |
| [@supabase/supabase-js](https://github.com/supabase/supabase-js) | Client Postgres & Realtime | MIT |
| [lucide-react](https://lucide.dev) | Bộ icon | ISC |

**Dịch vụ & tài sản bên ngoài**

| Thành phần | Dùng để |
| --- | --- |
| Google Gemini 2.0 Flash API | AI bóc đơn từ văn bản, ảnh, âm thanh |
| Supabase (PostgreSQL + Realtime) | Lưu đơn, giao dịch; đẩy cập nhật trạng thái real-time |
| [VietQR](https://vietqr.io) (`img.vietqr.io`) | Sinh ảnh mã QR chuyển khoản theo chuẩn Napas |
| SePay / Casso | Cổng báo giao dịch ngân hàng qua webhook |
| Font [Plus Jakarta Sans](https://fonts.google.com/specimen/Plus+Jakarta+Sans) (Google Fonts) | Font chữ giao diện (SIL Open Font License) |
| `public/images/*.svg`, `docs/*.svg` | Ảnh minh họa món ăn và banner README |

**Công cụ AI hỗ trợ phát triển**

- [Claude Code](https://claude.com/claude-code) (Anthropic): hỗ trợ viết mã, rà soát và cập nhật tài liệu.

---

<p align="center">
  <img src="./docs/footer-banner.svg" alt="Tin Ting Footer — Team Frozen III" width="100%" />
</p>
