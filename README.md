<p align="center">
  <img src="./docs/hero-banner.svg" alt="Tin Ting" width="100%" />
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Tin_Ting-AI_Order_Sync-A50064?style=for-the-badge&logoColor=white" alt="Tin Ting" />
  <img src="https://img.shields.io/badge/Team-Frozen_III-3B82F6?style=for-the-badge&logoColor=white" alt="Team Frozen III" />
  <img src="https://img.shields.io/badge/Next.js-15_App_Router-1A0512?style=for-the-badge&logo=nextdotjs&logoColor=white" alt="Next.js 15" />
  <img src="https://img.shields.io/badge/Gemini_2.0-Flash_AI-5CA9FB?style=for-the-badge&logo=googlegemini&logoColor=white" alt="Gemini AI" />
  <img src="https://img.shields.io/badge/Supabase-Realtime_DB-10B981?style=for-the-badge&logo=supabase&logoColor=white" alt="Supabase" />
  <img src="https://img.shields.io/badge/PII_Masking-100%25_Recall-059669?style=for-the-badge" alt="100% PII Recall" />
</p>

---

## ✦ Đội phát triển — **Frozen III**

| Vai trò | Họ và tên | Email |
| --- | --- | --- |
| **Trưởng nhóm** | Nguyễn Lê Bảo Đăng | [nguyenlebaodang.work@gmail.com](mailto:nguyenlebaodang.work@gmail.com) |
| **Thành viên** | Lê Diễm Quỳnh Như | [lediemquynhnhu.work@gmail.com](mailto:lediemquynhnhu.work@gmail.com) |

---

## ✦ Ý nghĩa thương hiệu **Tin Ting**

- **Tin:** Vừa là **tin nhắn / comment** đặt món hỗn loạn trong nhóm cư dân & KTX, vừa là **niềm tin** (hồ sơ uy tín thật từ các đơn đã khớp, không sợ lừa cọc hay lộ SĐT/số phòng).
- **Ting:** Tiếng **"ting ting"** tiền về tự động khớp đúng mã đơn, đủ số tiền, báo loa tức thì và cảnh báo ngay nếu chuyển thiếu hoặc bị tráo QR.

---

## ✦ Kiến trúc hệ thống **Tin Ting**

```mermaid
flowchart LR
  subgraph G1["Cổng 1: Chung cư / KTX"]
    C1["Comment Zalo / Ảnh chụp"] --> PII["Privacy Shield\nClient-Side PII Masking"]
  end

  subgraph G2["Cổng 2: Quầy quán"]
    C2["Nói đơn Voice AI\n(Web Speech vi-VN)"]
  end

  PII --> AI["Tin Ting AI Core\nGemini 2.0 Flash + Core Engine"]
  C2 --> AI

  AI --> ORD["Đơn có mã (#S2-09, #B03)\n+ VietQR Động Napas"]
  ORD --> BUYER["Trang Người mua\nHồ sơ uy tín • Thẻ tự hủy • Mini-Escrow"]
  ORD --> WH["Webhook Bảo mật (x-api-key)\nSePay / Casso / MoMo"]
  WH --> RT["Realtime Khớp tiền\nCount-Up • Match Pop • Loa TTS Ẩn tên"]
```

---

## ✦ Hệ thống giao diện & 5 Hiệu ứng Neon Glassmorphism

Thiết kế kết hợp **Neon Glassmorphism** trên Hero Header và **nền sáng tối giản (`#F8FAFC` / `#FFFFFF`)** cho bảng đơn để người bán đọc trong 1 giây không bị mỏi mắt:

| Nhóm hiệu ứng | Áp dụng trong **Tin Ting** | CSS / Component |
| --- | --- | --- |
| **1. 3D Acrylic Keycaps (`:` & `)`)** | 2 phím cơ 3D thủy tinh ghép 2 lớp (Outer Bevel phản quang Cyan `#22D3EE` + Inner Keycap bóng kính), nghiêng `-22°` / `+11°`, lơ lửng lệch pha và bấm lún thật | [KeycapPair.tsx](src/components/ui/KeycapPair.tsx), `.animate-float-slow` |
| **2. Astroid SparkleField (2 tầng sao)** | Cụm sao 4 cánh cong (`Astroid SVG`) phân 2 tầng chiều sâu (nền + điểm nhấn gradient hồng/xanh phát sáng), nhấp nháy lệch pha dùng Seeded Random tránh lỗi Hydration | [SparkleField.tsx](src/components/ui/SparkleField.tsx), `.animate-sparkle` |
| **3. Concentric Ripple + Dot Grid** | Các khung bo góc đồng tâm mờ (`rgba(255,255,255,0.12)`) + lưới chấm góc trên trái | `.bg-techday-hero`, `.bg-dot-grid` |
| **4. Feathered Glow Ribbon** | Dải sáng tan mờ 2 đầu cho thông điệp *"Tin: Tin nhắn & Niềm tin ✦ Ting: Tiền về tự khớp"* | `.badge-techday-glow` |
| **5. 3 Khoảnh khắc Đắt giá** | **Count-Up** doanh thu đã khớp + **Match Pop** xanh lá (`scale 1.03→1`) + **Shake & Red Pulse** khi chuyển thiếu/tráo QR | [CountUpNumber.tsx](src/components/ui/CountUpNumber.tsx), `.animate-match-pop`, `.animate-shake` |

---

## ✦ Hướng dẫn chấm thi 60 giây (3 Tab — 1-Click Demo)

| Tab | Bấm 1-Click Demo | Trải nghiệm ngay |
| --- | --- | --- |
| **1. Chung cư / KTX** | `Dán mẫu 10 comment cơm tấm` hoặc kho `30 KTX ĐHQG` / `50 Cao điểm` / `100 Stress-Test` | Khiên `Đã ẩn danh dữ liệu` che SĐT & số phòng → **Tổng món cần nấu** nhảy số Count-Up → Món `confidence < 0.8` tô vàng chạm sửa → Bấm **`Giả lập "Mèo Ú" CK (NGUYEN THI HOA)`** hoặc **`Bão Webhook (10 đơn)`** xem thẻ bật xanh real-time. |
| **2. Người mua & Niềm tin** | Chuyển giữa `Link Người bán uy tín` ↔ `Link Gom sầu riêng cọc 100%` | Xem **Hồ sơ uy tín xanh** (126 đơn thật) + **Thẻ giao hàng tự hủy** sau giao vs **Cảnh báo đỏ** (0 đơn) + bật **Giữ tiền an toàn (Mini-Escrow)**. |
| **3. Quầy quán Voice AI** | Bấm Mic nói tiếng Việt hoặc `Nói mẫu: "Bàn 3, hai tô tái, một trà đá"` | Test 3 nút loa TTS tiếng Việt thật (tuyệt đối không đọc tên khách): **Trả đủ 95k** (xanh) • **Thiếu 15k** (rung thẻ + hú còi + nháy đỏ) • **Tráo QR quá 3 phút** (banner báo chủ quán). |

---

## ✦ Privacy-by-Design & Kết quả Benchmark (560 bản ghi)

- **Client-Side PII Masking (`src/lib/privacy.ts`):** Che **169/169 SĐT (100.0%)** và **186/186 số phòng (100.0%)** thành `[PHONE_MASKED]` / `[ROOM_MASKED]` ngay trên trình duyệt trước khi gửi Gemini API.
- **Ephemeral Delivery Pass (`supabase/schema.sql`):** Trigger PostgreSQL tự xóa trắng phòng & SĐT khi đơn chuyển `DELIVERED`.
- **Audio Privacy:** Loa TTS chỉ đọc số bàn/mã đơn + số tiền, không bao giờ đọc tên khách hàng.
- **Webhook Security:** Kiểm tra bắt buộc `x-api-key` — từ chối webhook giả mạo **`HTTP 401 (PASS)`**.

<details>
<summary><b>Xem kết quả chạy Live Benchmark (560 bản ghi synthetic)</b></summary>

```text
=== Tin Ting Live Benchmark (http://localhost:3000) ===
[1/4] PII Masking Recall (300 comments):
      • Phone numbers masked: 169/169 (100.0%)
      • Room numbers masked : 186/186 (100.0%)
[2/4] Condo Parse Stress-Test: 100 orders parsed in 740ms (135.2 orders/sec, 11 flagged low-confidence)
[3/4] Counter Voice Parse: 25/25 voice orders parsed in 198ms
[4/4] Webhook Security & Reconciliation Storm (20 txs in 80ms):
      • Unauthorized webhook rejected: HTTP 401 (PASS)
      • Match breakdown: EXACT, SHORTFALL, OVERPAYMENT, UNMATCHED verified
```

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

# 4. (Tùy chọn) Sinh thêm dữ liệu test & chạy benchmark tự động
npm run data:generate
npm run data:benchmark
```

Mở trình duyệt tại **http://localhost:3000** để trải nghiệm **Tin Ting**.

---

<p align="center">
  <img src="./docs/footer-banner.svg" alt="Tin Ting Footer — Team Frozen III" width="100%" />
</p>

---

<p align="center">
  <img src="./docs/footer-banner.svg" alt="Tin Ting Footer — Team Frozen III" width="100%" />
</p>
