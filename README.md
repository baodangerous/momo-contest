<p align="center">
  <img src="./docs/hero-banner.svg" alt="Tin Ting" width="100%" />
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Tin_Ting-AI_Order_&_Payment_Sync-A50064?style=for-the-badge&logoColor=white" alt="Tin Ting" />
  <img src="https://img.shields.io/badge/Team-Frozen_III-3B82F6?style=for-the-badge&logoColor=white" alt="Team Frozen III" />
  <img src="https://img.shields.io/badge/Next.js-15_App_Router-1A0512?style=for-the-badge&logo=nextdotjs&logoColor=white" alt="Next.js 15" />
  <img src="https://img.shields.io/badge/Groq-Llama_·_Qwen_Vision_·_Whisper-F55036?style=for-the-badge&logoColor=white" alt="Groq" />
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

- **Tin:** Biến mọi **tin nhắn / bình luận / ảnh chụp / file ghi âm** đặt món hỗn loạn thành đơn hàng có mã rõ ràng, đồng thời xây dựng **niềm tin** cho người bán: cảnh báo khách từng bom hàng, đối chiếu comment gốc ngay trên thẻ đơn và tự hủy phòng/SĐT sau khi giao.
- **Ting:** Tiếng **"ting ting"** mỗi khi tiền chuyển khoản về ngân hàng/ví — hệ thống tự động khớp đúng mã đơn, phát hiện ngay chuyển thiếu hoặc chuyển dư và bật cảnh báo đỏ cho người bán.

---

## ✦ Bối cảnh & Bài toán thực tế
Mỗi ngày có hàng triệu giao dịch mua bán đồ ăn vi mô diễn ra tự phát trong các nhóm Zalo/Facebook chung cư, KTX và khu trọ, nhưng đang gặp 5 điểm nghẽn lớn:
1. **Đơn hàng hỗn loạn, đa định dạng:** Người mua đặt bằng comment viết tắt (`sbc`, `ko hành`, `như cũ`), chụp ảnh màn hình nhóm chat, gửi file ghi âm hoặc danh sách CSV/Text — chủ bếp phải ghi tay từng đơn, rất dễ nấu thiếu hoặc giao nhầm.
2. **Cấu trúc chỗ ở không đồng nhất:** Mỗi nơi có cách giao nhận khác nhau (chung cư giao *Sảnh S2 / Tháp B / Lễ tân*, KTX giao *Rào cổng sau Khu B / Hàng rào Khu A / Tòa BA4*, nhà trọ giao *Hẻm / Lầu / Cổng bảo vệ*).
3. **Ác mộng đối soát tiền về:** Nickname đặt hàng (`Mèo Ú`) khác hoàn toàn tên tài khoản ngân hàng (`NGUYEN THI HOA`), khiến chủ quán phải dò từng ảnh chụp bill — dễ bị giả bill hoặc sót đơn chuyển thiếu.
4. **Rủi ro cho người bán:** Khách đặt rồi bom hàng (không xuống nhận, không trả tiền) và lặp lại ở lần sau; khách gửi ảnh bill chuyển khoản giả; shipper thu tiền mặt khó đối chiếu.
5. **Lộ thông tin cá nhân (PII):** Cư dân và sinh viên phải bình luận công khai SĐT, số phòng, tầng/lầu lên nhóm đông người, tiềm ẩn rủi ro mất an toàn và vi phạm nguyên tắc bảo vệ dữ liệu cá nhân (Nghị định 13/2023/NĐ-CP).

---

## ✦ Mục tiêu sản phẩm
Xây dựng một sản phẩm **Full-Stack Web App** (kèm Chrome Extension) gọn nhẹ, tối giản chữ, chạy mượt trên cả điện thoại lẫn máy tính với 4 mục tiêu cốt lõi:
- **Bóc đơn đa dữ liệu tức thì:** Tiếp nhận đồng thời Tin nhắn, Ảnh chụp màn hình (Vision AI), Âm thanh (Audio AI), File `CSV`, `JSON`, `TXT`; AI Agent tự nhận diện loại hàng và đơn vị bán (hộp, ly, kg, hũ, chục).
- **Tự khớp tiền real-time & Cảnh báo đỏ nổi bật:** Gắn mã đơn + VietQR động chuẩn Napas, tự đối soát qua Webhook bảo mật (`EXACT` / `SHORTFALL` / `OVERPAYMENT` / `UNMATCHED`) và làm nổi bật ngay các đơn chưa trả hoặc chuyển thiếu bằng cảnh báo đỏ.
- **Tạo cộng đồng đặt món khép kín:** Cho phép người bán đăng bài gom kèm ảnh món ăn thật, cư dân bình luận đặt trực tiếp và đẩy 1 chạm sang Bếp AI.
- **Privacy-by-Design & Chống lừa đảo 2 chiều:** Ẩn danh SĐT/phòng/tầng/hẻm ngay trên trình duyệt trước khi gọi AI, tự hủy phòng/SĐT sau khi giao, và lưu cảnh báo khách bom hàng để người bán thu tiền trước ở lần mua sau.

---

## ✦ Giải pháp & Kiến trúc triển khai

### Luồng xử lý hệ thống
```mermaid
flowchart LR
  subgraph IN["Đầu vào Đa dữ liệu & Cộng đồng"]
    M1["Tin nhắn / CSV / JSON / TXT"]
    M2["Ảnh chụp màn hình / Audio"]
    M3["Cộng đồng Đặt món\n(Đăng ảnh & Bình luận)"]
    M4["Chrome Extension\n(1-Click đọc tab hiện tại)"]
  end

  M1 & M3 & M4 --> PII["Privacy Shield (Client-Side)\nChe SĐT, phòng, tầng, hẻm"]
  PII & M2 --> AI["Tin Ting AI Engine\nMerchant Agent • Groq (Gemini dự phòng)\nSHA-256 comment_hash chống trùng"]

  AI --> CORE["Core Engine\nMã vùng linh hoạt (#S2-09, #RC-01, #BA4-01)\n+ VietQR Động Napas"]
  CORE --> UI["Dashboard Bento 3 cột\nKPI Count-Up • Cảnh báo Đỏ • Sửa món vàng"]
  CORE --> PAY["Cổng Khách Thanh Toán (Zero-Link)\nĐóng vai riêng từng khách • Thẻ tự hủy • Mini-Escrow"]
  UI --> BI["Tab Phân tích\nDoanh thu 14 ngày • Top món • Cảnh báo bom hàng"]
  CORE --> WH["Webhook Bảo mật (x-api-key)\nIdempotent gateway_transaction_id"]
  WH --> RT["Khớp tiền Real-time\nSupabase Realtime • Cảnh báo đỏ"]
```

### 4 Phân hệ chức năng chính
| Tab | Mục đích & Tính năng chính | Cách triển khai kỹ thuật |
| --- | --- | --- |
| **1. Bếp & Bóc đơn** | Chủ bếp/người gom nạp đơn từ mọi nguồn, xem tổng món cần nấu và theo dõi tiền về. | Nút **Thêm đơn** mở popup bóc đơn đa dữ liệu (`Tin nhắn / Ảnh Ctrl+V / Audio / CSV / JSON / TXT`), chọn **Loại hàng** (AI tự nhận diện, cơm, trà sữa, trái cây, ăn vặt), chống trùng lặp bằng `comment_hash` (SHA-256). **Đợt đơn** cộng dồn theo từng bài viết/lần dán; **KPI** (đã khớp, `Chưa trả / Thiếu`, tổng món cần nấu, nút **Giả lập tiền về**); **Thẻ đơn** có món vàng chạm sửa, dòng **Giao hàng · Comment gốc** thu gọn, modal **Thu tiền tại chỗ (Zero-Link)**, **Nhận tiền mặt**, **Đã giao xong** (tự hủy SĐT/phòng) và **cảnh báo đỏ khách bom hàng**. |
| **2. Cộng đồng** | Bảng tin đặt đồ ăn nội khu cho cư dân & sinh viên KTX. | Hỗ trợ đăng bài gom món mới kèm **tải ảnh đồ ăn thật** (có sẵn ảnh minh họa SVG sắc nét), hiển thị badge **Uy tín xanh** / **Người bán mới**, khung bình luận đặt món trực tiếp. **Bấm vào bài viết** để mở tất cả đơn của bài đó ở Tab 1; nút **`Bóc thêm N comment mới`** chỉ bóc comment chưa thành đơn và cộng vào đợt của bài. |
| **3. Khách thanh toán** | Cổng thanh toán khép kín **Zero-Link** cho người mua (không bấm link lạ dưới comment). | Đóng vai riêng từng khách hàng (chỉ thấy đơn của chính mình, không lộ đơn cư dân khác), hiển thị **Huy hiệu quán xác thực**, **VietQR động** + nút **Giả lập Quét QR & Thanh toán** khớp real-time về Tab 1, **Thẻ giao hàng tự hủy (`TTL 2 giờ`)**, và kịch bản mô phỏng **Cảnh báo lừa cọc + Mini-Escrow** (chỉ minh họa luồng giữ tiền, chưa kết nối cổng giữ tiền thật). |
| **4. Phân tích** | Dashboard để người bán theo dõi và điều chỉnh việc kinh doanh. | 6 chỉ số (đã thu, còn phải thu, số đơn, giá trị TB/đơn, TB doanh thu/ngày, tỉ lệ bom hàng), biểu đồ **doanh thu 14 ngày** có tooltip, thanh **Chuyển khoản / Tiền mặt / Chưa thu**, **top món**, **doanh thu theo điểm nhận**, bảng khách đặt nhiều, danh sách **khách cần lưu ý** và **gợi ý điều chỉnh**. |

### Các kỹ thuật cốt lõi đã cài đặt
1. **Privacy-by-Design (`src/lib/privacy.ts` & `supabase/schema.sql`):**
   - Regex phía Client tự động che SĐT 10 số và địa chỉ nhạy cảm (`tầng 12 phòng 1204`, `lầu 4 p.408`, `căn 1502`, `BA4-305`, `hẻm 45/12`) thành `[PHONE_MASKED_*]` / `[UNIT_MASKED_*]`, nhưng **giữ lại điểm giao công khai** (*Rào cổng, Sảnh, Khu, Tòa, Lễ tân*) để gom chuyến.
   - Bảng `ephemeral_delivery_info` gắn PostgreSQL Trigger `purge_delivery_info_on_delivered()` tự động xóa trắng phòng & SĐT khi đơn chuyển `DELIVERED`.
2. **Adaptive Merchant AI Agent (`src/lib/merchant-agent.ts`):**
   - 4 hồ sơ người bán: `FOOD_BOX` (cơm, đồ ăn), `DRINK_CAFE` (trà sữa, cà phê), `FRUIT_PRODUCE` (trái cây theo kg/trái/thùng), `SNACK_GROCERY` (ăn vặt theo hũ/bịch/chục). Chế độ `AUTO` tự chọn hồ sơ theo từ khóa trong tin nhắn.
   - Hiểu số lượng thập phân và đơn vị tiếng Việt: `2.5kg`, `nửa ký` → 0.5 kg, `1 chục` → 10 quả, `2 ly size L` → ghi chú `Size L`.
   - Dựng prompt riêng cho từng hồ sơ (kèm thực đơn & đơn giá tham khảo); câu mơ hồ (`như cũ`, `không rõ`) được gắn độ tin cậy thấp để người bán kiểm tra.
   - **AI qua Groq (gói miễn phí):** văn bản dùng `openai/gpt-oss-120b`, ảnh dùng `qwen/qwen3.8-27b`, ghi âm được Whisper chép lời rồi **che SĐT/phòng trên server** trước khi bóc đơn. Hết lượt thì tự chuyển model hoặc về parser dự phòng. Comment nào AI bỏ sót được bóc bổ sung và gắn "cần kiểm tra", nên không mất đơn.
3. **Core Engine linh hoạt (`src/lib/core-engine.ts`):**
   - Tự suy tiền tố mã đơn theo điểm nhận (`#S2-09`, `#RC-01`, `#CC-01`, `#BA4-01`, `#LT-01`) và trích ngược từ nội dung chuyển khoản lộn xộn (`NGUYEN THI HOA CK S209`).
   - Thuật toán đối soát 4 trạng thái (`EXACT`, `SHORTFALL`, `OVERPAYMENT`, `UNMATCHED`).
   - Mỗi đơn có mã QR riêng với nội dung `TINTING <mã đơn>`, nên shipper giao nhiều đơn cùng giá trong một chuyến vẫn khớp đúng người chuyển.
4. **Bảo mật tầng ứng dụng (`next.config.ts` & `src/app/api/webhook/payment/route.ts`):**
   - HTTP Security Headers chuẩn Production: `Content-Security-Policy` (`frame-ancestors 'none'`, `base-uri 'none'`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`.
   - Webhook `/api/webhook/payment` bắt buộc xác thực `x-api-key` / `Authorization: Apikey` / `secure-token` (tương thích SePay, Casso, MoMo); không bao giờ tin ảnh chụp bill.
   - Nút **Giả lập tiền về** gọi `/api/demo/simulate-payment`: route chạy trên server, tự gắn key rồi chuyển sang đúng webhook thật, nên trình duyệt không bao giờ giữ key webhook.
   - **Idempotent:** giao dịch trùng `gateway_transaction_id` (cổng thanh toán gửi lại webhook) bị bỏ qua, không cộng doanh thu hai lần.
   - **Chống trùng đơn (`src/app/api/parse-order/route.ts`):** mỗi comment được băm `comment_hash` (SHA-256); comment đã thành đơn sẽ không bị tạo đơn lần nữa khi bóc lại.
5. **Chrome Extension (`extension/`):**
   - Popup *"1-Click Bóc Comment"* đọc nội dung tab đang mở (nhóm Facebook/Zalo web), **che SĐT/phòng ngay trong trình duyệt** rồi gửi bản đã che tới `/api/parse-order`.
6. **Trải nghiệm UI hiện đại & tiết chế:**
   - Logo Tin Ting dạng bong bóng ví ([TinTingLogo.tsx](src/components/ui/TinTingLogo.tsx)) dùng chung cho app, favicon, README và extension.
   - Top Navbar trắng sạch có badge đỏ đếm đơn chưa trả, **Scroll Progress Bar**, Hero Neon Glassmorphism với cụm sao 2 tầng [SparkleField.tsx](src/components/ui/SparkleField.tsx) (Seeded Random chống lỗi Hydration) và cặp phím cơ 3D acrylic [KeycapPair.tsx](src/components/ui/KeycapPair.tsx).

### Cấu trúc mã nguồn
```text
├── src/
│   ├── app/
│   │   ├── page.tsx                  # Shell 4 Tab + Top Navbar + Hero + Footer, Supabase Realtime
│   │   ├── layout.tsx                # Metadata, OpenGraph, themeColor, WCAG skip-link
│   │   ├── icon.svg                  # Favicon logo Tin Ting
│   │   └── api/
│   │       ├── parse-order/route.ts  # Groq → Gemini → parser dự phòng, comment_hash
│   │       ├── webhook/payment/      # Webhook x-api-key, idempotent, đối soát 4 trạng thái
│   │       ├── orders/route.ts       # Quản lý đơn, thu tiền mặt (collect_cash), đã giao & tự hủy
│   │       ├── customers/route.ts    # Cảnh báo khách bom hàng (mark_boom, update_note, clear)
│   │       └── datasets/route.ts     # API nạp nhanh kho dữ liệu 10 / 30 / 50 / 100 đơn
│   ├── components/ui/                # Button, Card, StatusBadge, QRCard, CountUpNumber, TinTingLogo,
│   │                                 # SparkleField, KeycapPair, ScrollProgress
│   ├── features/
│   │   ├── condo-gate/               # Tab 1: Popup Thêm đơn, đợt đơn, KPI, thẻ đơn, gửi QR
│   │   ├── community-feed/           # Tab 2: Cộng đồng đăng bài kèm ảnh món & bình luận đặt món
│   │   ├── customer-pay/             # Tab 3: Cổng khách thanh toán Zero-Link, thẻ giao hàng tự hủy
│   │   └── analytics/                # Tab 4: Dashboard phân tích doanh thu & khách hàng
│   ├── lib/                          # privacy.ts, merchant-agent.ts, core-engine.ts, multidata-parser.ts,
│   │                                 # analytics.ts, image-crop.ts, server-store.ts, demo-data.ts, supabase.ts
│   └── types/khop.ts                 # Kiểu dữ liệu đơn, giao dịch, đợt đơn, cờ khách hàng
├── extension/                        # Chrome Extension (Manifest V3): popup bóc comment từ tab hiện tại
├── supabase/schema.sql               # 5 bảng (sellers, orders, transactions, customer_flags,
│                                     # ephemeral_delivery_info) + Trigger tự hủy + Realtime
├── scripts/                          # generate-dataset.mjs (460 bản ghi) & benchmark-khop.mjs
├── data/                             # Kho dữ liệu synthetic tiếng Việt đa cấu trúc chỗ ở
├── public/                           # logo.svg, images/food-comtam.svg, images/food-bundau.svg
└── docs/                             # hero-banner.svg & footer-banner.svg
```

---

## ✦ Kết quả đo lường & Kiểm thử

Hệ thống được kiểm thử tự động bằng bộ **460 bản ghi tiếng Việt synthetic** (100% không chứa PII thật, đa cấu trúc chỗ ở từ Sảnh chung cư tới Rào cổng KTX & hẻm trọ) cùng kiểm thử trình duyệt end-to-end:

| Chỉ số kiểm thử | Kết quả thực tế | Ý nghĩa |
| --- | --- | --- |
| **PII Masking Recall (300 comment nhiễu)** | **182/182 SĐT (100.0%)** & **193/193 phòng/tầng/hẻm (100.0%)** | Không rò rỉ dữ liệu nhạy cảm lên Cloud AI |
| **Tốc độ bóc đơn hàng loạt (100 đơn, parser dự phòng)** | **83ms** (**~1.200 đơn/giây**), 15 đơn được gắn cờ cần kiểm tra | Xử lý mượt giờ cao điểm trưa KTX / chung cư |
| **Bảo mật Webhook giả mạo** | Từ chối **`HTTP 401 (PASS)`** khi sai `x-api-key` | Chặn tuyệt đối giả mạo xác nhận thanh toán |
| **Đối soát đa kịch bản (Giả lập tiền về)** | Khớp đủ **4 trạng thái** (`EXACT`, `SHORTFALL`, `OVERPAYMENT`, `UNMATCHED`) | Bắt chính xác chuyển thiếu, thẻ đơn rung đỏ |
| **Build & kiểm tra kiểu** | `tsc --noEmit` & `next build` pass | Sẵn sàng deploy |

> Số liệu đo ngày 27/11/2026 bằng `npm run data:benchmark` trên máy local, **không gắn key AI** (bóc đơn bằng parser dự phòng). Khi bật Groq/Gemini, thời gian bóc đơn phụ thuộc độ trễ của API.

<details>
<summary><b>Xem kịch bản Demo 75 giây cho Ban Giám Khảo (4 Tab)</b></summary>

1. **Tab 1 — Bếp & Bóc đơn (20s):** Bấm **`Thêm đơn`** → mở **`Dữ liệu mẫu`** → chọn `10 đơn cơm tấm` (hoặc `Ảnh chụp nhóm Zalo`) → thấy đợt mới xuất hiện cạnh `Đơn demo ban đầu` → sửa 1 món màu vàng → bấm **`Giả lập tiền về`** xem doanh thu nhảy và đơn thiếu bật cảnh báo đỏ.
2. **Tab 2 — Cộng đồng (15s):** Bấm **`Bóc 3 comment thành đơn`** ở bài Cơm Tấm → mở đúng đợt của bài ở Tab 1 → quay lại thêm 1 bình luận → **`Bóc thêm 1 comment mới`** → đợt của bài tăng lên 4 đơn.
3. **Thẻ đơn (15s):** Ở thẻ **Hoàng Nam** xem cảnh báo đỏ "Khách từng bom 2 đơn" → ở một thẻ khác bấm **`Gửi QR`**, rồi **`Nhận tiền mặt`** → **`Đã giao`** để thấy phòng/SĐT tự hủy → mở menu **⋯** chọn **`Khách bom hàng`** và ghi lưu ý.
4. **Tab 3 — Khách thanh toán (15s):** Ở thanh **Đang đăng nhập (Demo khách)** chọn tên một khách → chỉ thấy đơn của khách đó → bấm **`Giả lập Quét QR & Thanh toán`** → quay lại Tab 1 thấy đơn chuyển sang đã trả. Bấm **`Test Cảnh báo Lừa cọc (Mini-Escrow)`** để xem kịch bản mô phỏng.
5. **Tab 4 — Phân tích (10s):** Rê chuột trên biểu đồ doanh thu 14 ngày (13 ngày trước là dữ liệu mẫu, hôm nay là số liệu thật), xem tỉ lệ chuyển khoản / tiền mặt / chưa thu và các gợi ý điều chỉnh.

</details>

---

## ✦ Cài đặt & Chạy Local

```bash
# 1. Cài đặt dependencies
npm install

# 2. (Tùy chọn) Gắn GROQ_API_KEY, WEBHOOK_SECRET_KEY & Supabase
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

**Biến môi trường** (xem `.env.example`):

| Biến | Bắt buộc | Dùng để |
| --- | --- | --- |
| `GROQ_API_KEY` | Nên có | AI chính: bóc đơn từ văn bản, ảnh, ghi âm (gói miễn phí) |
| `GROQ_TEXT_MODEL`, `GROQ_VISION_MODEL`, `GROQ_AUDIO_MODEL` | Không | Đổi model Groq (mặc định `openai/gpt-oss-120b`, `qwen/qwen3.8-27b`, `whisper-large-v3-turbo`) |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Không | AI thay thế khi không có Groq (mặc định `gemini-2.5-flash`) |
| `WEBHOOK_SECRET_KEY` | Nên có | Key xác thực webhook thanh toán (SePay/Casso gửi trong `x-api-key`) |
| `DISABLE_DEMO_PAYMENTS` | Không | Đặt `1` để tắt nút giả lập tiền về khi nối ngân hàng thật |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Không | Lưu dữ liệu bền vững + Realtime (thiếu thì lưu trong bộ nhớ server) |

**Lưu trữ khi deploy (giới hạn hiện tại):** bản demo trên Vercel lưu đơn trong bộ nhớ server. Vercel có thể chạy nhiều server song song, nên mỗi thao tác trên thẻ đơn (giả lập tiền về, tiền mặt, đã giao, bom hàng) gửi kèm bản chụp đơn **đã bỏ comment gốc, thông tin giao hàng và ảnh** để server nào cũng xử lý được. Dữ liệu quay về bộ demo khi server khởi động lại. Khi nối webhook ngân hàng thật cần một cơ sở dữ liệu dùng chung (Supabase).

**Cài Chrome Extension (tùy chọn):** mở `chrome://extensions` → bật *Developer mode* → **Load unpacked** → chọn thư mục `extension/`. Extension mặc định gửi về `http://localhost:3000`; khi dùng bản deploy, nhập địa chỉ web vào ô endpoint của popup và thêm domain đó vào `host_permissions` trong `extension/manifest.json`.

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
| [Groq API](https://console.groq.com) | AI chính: `openai/gpt-oss-120b` bóc đơn từ văn bản, `qwen/qwen3.8-27b` đọc ảnh chụp, `whisper-large-v3-turbo` chép lời ghi âm |
| Google Gemini API | AI thay thế khi không có Groq |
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
