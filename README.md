# Tin Ting — MoMo TechDay 2026

> **Tin:** Vừa là **tin nhắn / comment** đặt món, vừa là **niềm tin** (hồ sơ uy tín thật, không sợ lừa cọc hay lộ thông tin).
>
> **Ting:** Tiếng **"ting ting"** tiền về tự khớp đúng đơn, đủ số — **1 Lõi AI – 2 Cổng vào**.

---

## 1. Triết lý sản phẩm & Thiết kế (MoMo TechDay 2026)

**Tin Ting** biến những dòng comment/giọng nói đặt đồ ăn hỗn loạn tại chung cư, KTX và quầy quán thành **đơn hàng chuẩn hóa có mã**, gắn **VietQR động**, tự động khớp tiền real-time qua Webhook và bảo vệ người mua – người bán 2 chiều.

### Bảng màu Neon Glassmorphism (MoMo TechDay 2026)
| Thành phần UI | Mã màu (Hex / Gradient) | Ứng dụng trong Tin Ting |
| --- | --- | --- |
| **Nền Hero tối** | `#4D042D` → `#7A0047` → `#A50064` → `#E1147B` | Header `.bg-techday-hero` kết hợp vệt sáng `#93C5FD` + pattern đồng tâm mờ |
| **Tiêu đề Gradient** | `#FFFFFF` → `#F9A8D4` → `#5CA9FB` | Logo chữ **Tin Ting** (`.text-techday-gradient`) |
| **Nút CTA trên Hero** | Nền `#FFFFFF` / Chữ `#7A0047` | Tab đang chọn & nút nổi bật độ tương phản cao |
| **AI Tech Accent** | `#3B82F6` / `#5CA9FB` | Nút AI, badge trạng thái AI đang phân tích |
| **Khu vực làm việc** | `#F8FAFC` / `#FFFFFF` | Nền sáng sạch tối ưu đọc bảng đơn & thẻ món |
| **Semantic Colors** | `#10B981` (Khớp đủ) • `#F59E0B` (AI nghi ngờ) • `#EF4444` (Thiếu / Gian lận) | Trạng thái đơn, cảnh báo tráo QR & lừa cọc |

---

## 2. Kiến trúc hệ thống (Modular & DRY)

```text
├── src/
│   ├── components/ui/        # UI dùng chung: Button, Card, StatusBadge, QRCard, TrustBadge
│   ├── lib/
│   │   ├── privacy.ts        # Client-Side PII Masking (che SĐT & số phòng trước khi gọi AI)
│   │   ├── core-engine.ts    # Lõi chung: tạo mã (#S2-09, #B03), VietQR động, khớp tiền, TTS ẩn tên
│   │   ├── supabase.ts       # Supabase client + Realtime subscription (có fallback Demo)
│   │   └── server-store.ts   # Lưu trữ hợp nhất Supabase / In-Memory cho chế độ Demo
│   ├── features/
│   │   ├── condo-gate/       # Cổng 1: Bóc comment text/ảnh, tổng món cần nấu, nhắc nợ, Bão Webhook
│   │   ├── buyer-view/       # Giao diện Người mua: Hồ sơ uy tín, Thẻ giao hàng tự hủy, Mini-Escrow
│   │   └── counter-gate/     # Cổng 2: Nói đơn (Voice AI), Loa TTS tiếng Việt, Timer 3p chống tráo QR
│   └── app/api/
│       ├── parse-order/      # Gemini 2.0 Flash Multimodal + fallback parser tiếng Việt
│       ├── webhook/payment/  # Webhook bảo mật x-api-key (tương thích SePay / Casso / MoMo)
│       ├── orders/           # Quản lý đơn & tự hủy ephemeral_delivery_info
│       └── datasets/         # API nạp nhanh kho dữ liệu 10 / 30 / 50 / 100 đơn
├── supabase/schema.sql       # 4 bảng chuẩn hóa + Trigger tự hủy thông tin giao hàng + Realtime
├── scripts/
│   ├── generate-dataset.mjs  # Bộ sinh dữ liệu tiếng Việt nhiễu (560+ bản ghi synthetic, 0 PII thật)
│   └── benchmark-khop.mjs    # Script đo PII Recall, tốc độ bóc đơn & độ chính xác Webhook
└── data/                     # Kho dữ liệu kiểm thử sinh sẵn (560 bản ghi)
```

---

## 3. Privacy-by-Design & Bảo mật

1. **Client-Side PII Masking (`src/lib/privacy.ts`):** Trước khi gửi comment lên Gemini API, Regex phía trình duyệt tự động che SĐT 10 số và số phòng/căn hộ thành `[PHONE_MASKED_*]` / `[ROOM_MASKED_*]`, giữ lại mã sảnh (`S1–S5`, `A1–C1`) và hiển thị khiên **`Đã ẩn danh dữ liệu`**.
2. **Thẻ giao hàng tự hủy (`ephemeral_delivery_info`):** Số phòng & SĐT người mua chỉ hiển thị cho người giao trong 2 giờ và **tự động xóa trắng** bằng PostgreSQL Trigger ngay khi đơn chuyển trạng thái `DELIVERED`.
3. **Audio Privacy (Cổng 2):** Loa TTS tiếng Việt chỉ đọc số bàn/mã đơn và số tiền (VD: *"Bàn 3 đủ 95 nghìn"* hoặc *"Cảnh báo! Bàn 3 thiếu 80 nghìn!"*) — **tuyệt đối không đọc tên khách hàng**.
4. **Webhook Security (`/api/webhook/payment`):** Bắt buộc xác thực header `x-api-key` (hoặc `Authorization: Apikey` / `secure-token`). Không bao giờ tin ảnh chụp bill; trạng thái `PAID` chỉ do Backend cập nhật.

---

## 4. Hướng dẫn Demo 60 giây cho Ban Giám Khảo (3 Tab)

| Tab | Kịch bản 1-Click Demo | Điểm nhấn |
| --- | --- | --- |
| **1. Chung cư / KTX** | Bấm **`Dán mẫu 10 comment cơm tấm`** hoặc chọn kho **`30 KTX ĐHQG` / `50 Cao điểm` / `100 Stress-Test`** | Xem khiên PII ẩn danh tức thì, **Tổng món cần nấu**, món AI nghi ngờ (`confidence < 0.8`) tô nền vàng chạm sửa nhanh, nút **`Giả lập "Mèo Ú" CK (NGUYEN THI HOA)`** và **`Bão Webhook`**. |
| **2. Người mua & Niềm tin** | Chuyển giữa **`Link Người bán uy tín`** và **`Link Gom sầu riêng cọc 100% — Người bán mới`** | Trải nghiệm **Hồ sơ uy tín xanh** + **Thẻ giao hàng tự hủy** vs **Cảnh báo đỏ** + bật **Giữ tiền an toàn (Mini-Escrow)**. |
| **3. Quầy quán Voice AI** | Bấm Mic nói tiếng Việt hoặc bấm **`Nói mẫu: "Bàn 3, hai tô tái, một trà đá"`** | Test 3 nút loa TTS thật: **Trả đủ 95k** (xanh), **Chuyển thiếu 15k** (hú còi + nháy đỏ), **Giả lập tráo QR quá 3 phút** (banner đỏ báo chủ quán). |

---

## 5. Kết quả Benchmark tự động (560 bản ghi)

Chạy kiểm thử trực tiếp trên local (`npm run data:benchmark`):
- **PII Masking Recall (300 comment nhiễu):** Che thành công **169/169 SĐT (100.0%)** và **186/186 số phòng (100.0%)**.
- **Condo Parse Stress-Test:** Bóc **100 đơn trong 740ms** (~**135.2 đơn/giây**), tự gắn cờ vàng các đơn mơ hồ.
- **Counter Voice Parse:** Bóc **25/25 đơn giọng nói trong 198ms**.
- **Webhook Security & Storm:** Từ chối webhook giả mạo **`HTTP 401 (PASS)`** và khớp chính xác 4 trạng thái (`EXACT`, `SHORTFALL`, `OVERPAYMENT`, `UNMATCHED`).

---

## 6. Cài đặt & Chạy Local

```bash
# 1. Cài đặt dependencies
npm install

# 2. (Tùy chọn) Tạo .env.local từ .env.example nếu muốn gắn GEMINI_API_KEY & Supabase
cp .env.example .env.local

# 3. Khởi chạy server phát triển (chạy mượt ngay cả khi chưa gắn API key nhờ chế độ Demo)
npm run dev

# 4. (Tùy chọn) Sinh thêm dữ liệu test & chạy benchmark
npm run data:generate
npm run data:benchmark
```

Mở trình duyệt tại **http://localhost:3000** để trải nghiệm **Tin Ting**.

