<p align="center">
  <img src="./docs/hero-banner.svg" alt="Tin Ting" width="100%" />
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Tin_Ting-AI_Order_&_Payment_Sync-A50064?style=for-the-badge&logoColor=white" alt="Tin Ting" />
  <img src="https://img.shields.io/badge/Team-Frozen_III-3B82F6?style=for-the-badge&logoColor=white" alt="Team Frozen III" />
  <img src="https://img.shields.io/badge/Next.js-15_App_Router-1A0512?style=for-the-badge&logo=nextdotjs&logoColor=white" alt="Next.js 15" />
  <img src="https://img.shields.io/badge/Groq-Llama_·_Qwen_Vision_·_Whisper-F55036?style=for-the-badge&logoColor=white" alt="Groq" />
  <img src="https://img.shields.io/badge/Supabase-PostgreSQL_Realtime-10B981?style=for-the-badge&logo=supabase&logoColor=white" alt="Supabase" />
  <img src="https://img.shields.io/badge/PII_Masking-Device_Side_Regex-059669?style=for-the-badge" alt="Device-Side PII Masking" />
</p>

---

## ✦ Đội phát triển — **Frozen III**

| Vai trò | Họ và tên | Email |
| --- | --- | --- |
| **Trưởng nhóm** | Nguyễn Lê Bảo Đăng | [nguyenlebaodang.work@gmail.com](mailto:nguyenlebaodang.work@gmail.com) |
| **Thành viên** | Lê Diễm Quỳnh Như | [lediemquynhnhu.work@gmail.com](mailto:lediemquynhnhu.work@gmail.com) |

---

## ✦ Tin Ting là gì?

> **Tin Ting: Dán comment chốt đơn, ra danh sách nấu và QR thu tiền trong 10 giây. Tiền về là tự đánh dấu đã trả.**  
> Không cần ngồi cộng đơn, không cần dò sao kê.

**Tin Ting** giúp người bán hàng online trong các nhóm Zalo/Facebook (KTX, chung cư, khu trọ, tiệm bếp nhà làm) xử lý trọn vẹn từ lúc khách bình luận đặt món tới khi tiền về ví:

- **Vào việc ngay trong 10 giây:** Dán thử ngay một đoạn comment đặt món để thấy hệ thống tự tách tên khách, điểm giao, món + ghi chú, tạo mã đơn và mã VietQR riêng cho từng người.
- **Tách rõ bếp nấu & kiểm soát tiền về:** Tự gom tổng món cần nấu riêng với ghi chú tùy chọn (*ít cơm, không hành*), tách riêng hai trạng thái **Chưa trả** và **Thiếu tiền**, kèm hàng chờ **Tiền về chưa khớp** để chủ quán gán tay nếu khách chuyển khoản sai nội dung.
- **Tôn trọng quyền riêng tư thực tế:** Che SĐT và số phòng trên thiết bị trước khi gửi văn bản đi phân tích; tự động xóa chi tiết phòng/SĐT sau khi đơn đã giao xong.

---

## ✦ Bối cảnh & Bài toán thực tế
Mỗi ngày có hàng triệu giao dịch mua bán đồ ăn vi mô diễn ra tự phát trong các nhóm Zalo/Facebook chung cư, KTX và khu trọ, nhưng đang gặp 5 điểm nghẽn lớn:
1. **Đơn hàng hỗn loạn, đa định dạng:** Người mua đặt bằng comment viết tắt (`sbc`, `ko hành`, `như cũ`), chụp ảnh màn hình nhóm chat, gửi file ghi âm hoặc danh sách CSV/Text — chủ bếp phải ghi tay từng đơn, rất dễ nấu thiếu hoặc giao nhầm.
2. **Cấu trúc chỗ ở không đồng nhất:** Mỗi nơi có cách giao nhận khác nhau (chung cư giao *Sảnh S2 / Tháp B / Lễ tân*, KTX giao *Rào cổng sau Khu B / Hàng rào Khu A / Tòa BA4*, nhà trọ giao *Hẻm / Lầu / Cổng bảo vệ*).
3. **Ác mộng đối soát tiền về & sai nội dung:** Nickname đặt hàng (`Mèo Ú`) khác hoàn toàn tên tài khoản ngân hàng (`NGUYEN THI HOA`), hoặc khách chuyển thiếu / gõ sai mã đơn khiến chủ quán phải dò từng ảnh chụp bill.
4. **Rủi ro cho người bán:** Khách đặt rồi bom hàng (không xuống nhận, không trả tiền) và lặp lại ở lần sau; khách gửi ảnh bill chuyển khoản giả; nhắc nợ từng người tốn thời gian.
5. **Lộ thông tin cá nhân (PII):** Cư dân và sinh viên phải bình luận công khai SĐT, số phòng, tầng/lầu lên nhóm đông người, tiềm ẩn rủi ro mất an toàn và vi phạm nguyên tắc bảo vệ dữ liệu cá nhân (Nghị định 13/2023/NĐ-CP).

---

## ✦ Mục tiêu sản phẩm
<<<<<<< HEAD
Xây dựng một sản phẩm **Full-Stack Web App** (kèm Chrome Extension) gọn nhẹ, tối giản chữ, chạy mượt trên cả điện thoại lẫn máy tính với 4 mục tiêu cốt lõi:
- **Bóc đơn đa dữ liệu tức thì:** Tiếp nhận đồng thời Tin nhắn, Ảnh chụp màn hình (Vision AI), Âm thanh (Audio AI), File `CSV`, `JSON`, `TXT`; AI Agent tự nhận diện loại hàng và đơn vị bán (hộp, ly, kg, hũ, chục).
- **Tự khớp tiền real-time & Cảnh báo đỏ nổi bật:** Gắn mã đơn + VietQR động chuẩn Napas, tự đối soát qua Webhook bảo mật (`EXACT` / `SHORTFALL` / `OVERPAYMENT` / `UNMATCHED`) và làm nổi bật ngay các đơn chưa trả hoặc chuyển thiếu bằng cảnh báo đỏ.
- **Tạo cộng đồng đặt món khép kín:** Cho phép người bán đăng bài gom kèm ảnh món ăn thật, cư dân bình luận đặt trực tiếp và đẩy 1 chạm sang Bếp AI.
- **Privacy-by-Design & Chống lừa đảo 2 chiều:** Ẩn danh SĐT/phòng/tầng/hẻm ngay trên trình duyệt trước khi gọi AI, tự hủy phòng/SĐT sau khi giao, và lưu cảnh báo khách bom hàng để người bán thu tiền trước ở lần mua sau.
=======
Xây dựng một sản phẩm **Full-Stack Web App** gọn nhẹ, tối giản thuật ngữ kỹ thuật, chạy mượt trên điện thoại lẫn máy tính với 4 mục tiêu cốt lõi:
- **Trải nghiệm 10 giây đầu (Onboarding tức thì):** Người bán dán ngay đoạn comment thật của mình (hoặc thử dữ liệu mẫu) để thấy ngay đơn bóc sẵn, tổng món cần nấu và QR thu tiền.
- **Tự khớp tiền tin cậy & xử lý ngoại lệ:** Hỗ trợ hướng dẫn **Kết nối ngân hàng trong 3 chạm** qua SePay / Casso / payOS; tự khớp qua Webhook (`EXACT` / `SHORTFALL` / `OVERPAYMENT`); đẩy các giao dịch sai nội dung vào hàng chờ **Tiền về chưa khớp** để chủ quán gán tay; hỗ trợ nút **Nhắc tất cả khách chưa trả** kèm mẫu tin nhắn copy 1 chạm.
- **Sửa đơn mơ hồ bằng 1 chạm:** Khi AI chưa chắc món (`Sườn đặc biệt (?)` hoặc thiếu kích cỡ/topping), hiện sẵn nút chọn nhanh (`Có trứng +10k`, `Không trứng`, `Size M / L`) ngay trên thẻ đơn thay vì bắt người bán tự đoán sửa tay.
- **Tách biệt Chế độ Demo & An toàn dữ liệu thực chất:** Gắn nhãn rõ khu vực **Chế độ Demo** để không gây nhầm lẫn với tiền thật; công bố cụ thể cơ chế ẩn SĐT/phòng bằng regex trên trình duyệt trước khi phân tích và luôn cho người bán duyệt lại trước khi chốt.
>>>>>>> 8c409ea (feat(ux): improve onboarding, bank connect, unmatched queue, and mobile UX)

---

## ✦ Giải pháp & Kiến trúc triển khai

### Luồng xử lý hệ thống
```mermaid
flowchart LR
  subgraph IN["Đầu vào Đa dữ liệu & Bài gom"]
    M1["Dán nhanh 10s / Tin nhắn / CSV / JSON"]
    M2["Ảnh chụp màn hình / Audio"]
    M3["Bài gom & Đặt món nội bộ"]
    M4["Chrome Extension / Share trên mobile"]
  end

<<<<<<< HEAD
  M1 & M3 & M4 --> PII["Privacy Shield (Client-Side)\nChe SĐT, phòng, tầng, hẻm"]
  PII & M2 --> AI["Tin Ting AI Engine\nMerchant Agent • Groq (Gemini dự phòng)\nSHA-256 comment_hash chống trùng"]
=======
  M1 & M3 & M4 --> PII["Lọc PII trên thiết bị\nChe SĐT, phòng, tầng, hẻm"]
  PII & M2 --> AI["Tin Ting AI Engine\nMerchant Agent • Gemini 2.5 Flash\nSHA-256 comment_hash chống trùng"]
>>>>>>> 8c409ea (feat(ux): improve onboarding, bank connect, unmatched queue, and mobile UX)

  AI --> CORE["Core Engine\nMã vùng linh hoạt (#S2-09, #RC-01, #BA4-01)\n+ VietQR Động Napas"]
  CORE --> UI["Bảng điều khiển Người bán\nTổng món + Ghi chú riêng • Sửa (?) 1 chạm • Nhắc nợ"]
  CORE --> PAY["Góc Khách mua (Zero-Link)\nChỉ thấy đơn của mình • Thẻ tự hủy • Mini-Escrow"]
  UI --> BI["Báo cáo cuối ngày\nDoanh thu 14 ngày • Top món • Khách cần lưu ý"]
  CORE --> WH["Cổng Webhook Ngân hàng\n(SePay / Casso / payOS • 3 chạm kết nối)"]
  WH --> RT["Khớp tiền Real-time\nĐã khớp / Thiếu tiền / Hàng chờ chưa khớp"]
```

<<<<<<< HEAD
### 4 Phân hệ chức năng chính
| Tab | Mục đích & Tính năng chính | Cách triển khai kỹ thuật |
| --- | --- | --- |
| **1. Bếp & Bóc đơn** | Chủ bếp/người gom nạp đơn từ mọi nguồn, xem tổng món cần nấu và theo dõi tiền về. | Nút **Thêm đơn** mở popup bóc đơn đa dữ liệu (`Tin nhắn / Ảnh Ctrl+V / Audio / CSV / JSON / TXT`), chọn **Loại hàng** (AI tự nhận diện, cơm, trà sữa, trái cây, ăn vặt), chống trùng lặp bằng `comment_hash` (SHA-256). **Đợt đơn** cộng dồn theo từng bài viết/lần dán; **KPI** (đã khớp, `Chưa trả / Thiếu`, tổng món cần nấu, nút **Giả lập tiền về**); **Thẻ đơn** có món vàng chạm sửa, dòng **Giao hàng · Comment gốc** thu gọn, modal **Thu tiền tại chỗ (Zero-Link)**, **Nhận tiền mặt**, **Đã giao xong** (tự hủy SĐT/phòng) và **cảnh báo đỏ khách bom hàng**. |
| **2. Cộng đồng** | Bảng tin đặt đồ ăn nội khu cho cư dân & sinh viên KTX. | Hỗ trợ đăng bài gom món mới kèm **tải ảnh đồ ăn thật** (có sẵn ảnh minh họa SVG sắc nét), hiển thị badge **Uy tín xanh** / **Người bán mới**, khung bình luận đặt món trực tiếp. **Bấm vào bài viết** để mở tất cả đơn của bài đó ở Tab 1; nút **`Bóc thêm N comment mới`** chỉ bóc comment chưa thành đơn và cộng vào đợt của bài. |
| **3. Khách thanh toán** | Cổng thanh toán khép kín **Zero-Link** cho người mua (không bấm link lạ dưới comment). | Đóng vai riêng từng khách hàng (chỉ thấy đơn của chính mình, không lộ đơn cư dân khác), hiển thị **Huy hiệu quán xác thực**, **VietQR động** + nút **Giả lập Quét QR & Thanh toán** khớp real-time về Tab 1, **Thẻ giao hàng tự hủy (`TTL 2 giờ`)**, và kịch bản mô phỏng **Cảnh báo lừa cọc + Mini-Escrow** (chỉ minh họa luồng giữ tiền, chưa kết nối cổng giữ tiền thật). |
| **4. Phân tích** | Dashboard để người bán theo dõi và điều chỉnh việc kinh doanh. | 6 chỉ số (đã thu, còn phải thu, số đơn, giá trị TB/đơn, TB doanh thu/ngày, tỉ lệ bom hàng), biểu đồ **doanh thu 14 ngày** có tooltip, thanh **Chuyển khoản / Tiền mặt / Chưa thu**, **top món**, **doanh thu theo điểm nhận**, bảng khách đặt nhiều, danh sách **khách cần lưu ý** và **gợi ý điều chỉnh**. |
=======
### 4 Phân hệ chức năng chính (Tách biệt Người bán & Người mua)
| Vai trò | Tab | Mục đích & Tính năng chính | Cách triển khai kỹ thuật |
| --- | --- | --- | --- |
| **Người bán** | **1. Bếp & Đơn hàng** | Dán comment chốt đơn, xem tổng món cần nấu và theo dõi tiền về. | Khung **Dán thử comment 10 giây** ngay đầu màn hình; popup **Thêm đơn** hỗ trợ `Tin nhắn / Ảnh / Audio / CSV / JSON`; nút **Kết nối ngân hàng 3 chạm** (`SePay`, `Casso`, `payOS`); **Hàng chờ Tiền về chưa khớp** cho phép gán tay giao dịch sai nội dung; khu **Chế độ Demo** tách riêng; bộ đếm tách biệt **`Chưa trả`** vs **`Thiếu tiền (Xđ)`**; nút **`Nhắc tất cả`** tạo danh sách nhắc nợ; **Tổng món cần nấu** tách riêng ghi chú (`Ít cơm`, `Không hành`) dưới từng món; bộ lọc mặc định gọn (`Hôm nay`) + ngăn **`Bộ lọc khác`** thu gọn cho điện thoại; thẻ đơn có **nút chọn nhanh 1 chạm** cho món `(?)`. |
| **Người bán** | **2. Bài gom & Đặt món** | Tạo bài gom đồ ăn cho cư dân/KTX đặt trực tiếp và đẩy về Bếp. | Đăng bài gom món mới kèm **tải ảnh đồ ăn thật** (có sẵn ảnh minh họa SVG), hiển thị badge **Uy tín xanh** / **Người bán mới**, bình luận đặt món trực tiếp. Bấm vào bài để lọc đúng đợt đơn ở Tab 1; nút **`Bóc thêm N comment mới`** chỉ lấy các bình luận mới phát sinh. |
| **Người bán** | **3. Báo cáo cuối ngày** | Theo dõi doanh thu, món bán chạy và khách bom hàng. | 6 chỉ số tổng quan (đã thu, còn phải thu, số đơn, giá trị TB/đơn, TB/ngày, tỉ lệ bom hàng), biểu đồ **doanh thu 14 ngày**, phân bổ **Chuyển khoản / Tiền mặt / Chưa thu**, **top món**, doanh thu theo điểm nhận và danh sách khách cần lưu ý. |
| **Người mua** | **4. Góc Khách mua** | Cổng thanh toán **Zero-Link** tách biệt cho người mua tự quét QR. | Đóng vai riêng từng khách hàng (chỉ thấy đơn của chính mình, không lộ đơn cư dân khác), hiển thị **Huy hiệu quán xác thực**, **VietQR động**, **Thẻ giao hàng tự hủy (`TTL 2 giờ`)**, và kịch bản **Cảnh báo lừa cọc + Mini-Escrow**. |
>>>>>>> 8c409ea (feat(ux): improve onboarding, bank connect, unmatched queue, and mobile UX)

### Các kỹ thuật cốt lõi đã cài đặt
1. **Ẩn thông tin cá nhân trên thiết bị (`src/lib/privacy.ts` & `supabase/schema.sql`):**
   - Regex phía Client che SĐT 10 số và địa chỉ nhạy cảm (`tầng 12 phòng 1204`, `lầu 4 p.408`, `căn 1502`, `BA4-305`, `hẻm 45/12`) thành `[PHONE_MASKED_*]` / `[UNIT_MASKED_*]` trước khi gửi văn bản lên Cloud AI, đồng thời **giữ lại điểm giao công khai** (*Rào cổng, Sảnh, Khu, Tòa, Lễ tân*) để gom chuyến.
   - Bảng `ephemeral_delivery_info` gắn PostgreSQL Trigger `purge_delivery_info_on_delivered()` tự động xóa trắng phòng & SĐT khi đơn chuyển `DELIVERED`.
2. **Adaptive Merchant AI Agent (`src/lib/merchant-agent.ts`):**
<<<<<<< HEAD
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
=======
   - 4 hồ sơ người bán: `FOOD_BOX` (cơm, đồ ăn), `DRINK_CAFE` (trà sữa, cà phê), `FRUIT_PRODUCE` (trái cây theo kg/trái/thùng), `SNACK_GROCERY` (ăn vặt theo hũ/bịch/chục). Chế độ `AUTO` tự chọn hồ sơ theo từ khóa và đánh dấu độ tin cậy thấp (`< 0.8`) cho câu mơ hồ (`như cũ`, `đặc biệt (?)`) để người bán duyệt hoặc chạm chọn nhanh trước khi chốt.
3. **Core Engine & Đối soát ngoại lệ (`src/lib/core-engine.ts` & `src/lib/server-store.ts`):**
   - Tự suy tiền tố mã đơn theo điểm nhận (`#S2-09`, `#RC-01`, `#BA4-01`) và trích ngược từ nội dung chuyển khoản lộn xộn.
   - Thuật toán đối soát 4 trạng thái (`EXACT`, `SHORTFALL`, `OVERPAYMENT`, `UNMATCHED`); giao dịch `UNMATCHED` được lưu vào hàng chờ để người bán đối chiếu và gán thủ công vào đúng đơn.
4. **Bảo mật tầng ứng dụng (`next.config.ts` & `src/app/api/webhook/payment/route.ts`):**
   - HTTP Security Headers: `Content-Security-Policy` (`frame-ancestors 'none'`, `base-uri 'none'`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`.
   - Webhook `/api/webhook/payment` bắt buộc xác thực token (`x-api-key` / `Authorization: Apikey` / `secure-token`) tương thích SePay, Casso, payOS; không tin ảnh chụp bill.

---

## ✦ Chiến lược sản phẩm, Mô hình thu phí & Đo lường

### 1. Lộ trình mở rộng (Từ thị trường ngách ra đại chúng)
- **Giai đoạn 1 (Hiện tại):** Người bán đồ ăn, gom chung trong nhóm Zalo/Facebook **KTX, chung cư, khu trọ** (tần suất lặp lại cao theo bữa, giao nhận theo cụm sảnh/cổng).
- **Giai đoạn 2 (Quý tiếp theo):** Mở rộng kênh nhập liệu không cần copy-paste thủ công: hoàn thiện **tiện ích Chrome** đọc comment ngay trên tab Facebook/Zalo Web, **Chia sẻ trực tiếp trên điện thoại ("Share to Tin Ting")** và kết nối **Zalo OA**.
- **Giai đoạn 3 (Dài hạn):** Mở rộng sang **chợ online địa phương, tiệm bánh nhà làm, bán hàng livestream**, đồng thời bổ sung danh bạ **khách quen & lịch sử đặt món** (*"lần sau đặt như cũ"* tự điền đúng khẩu vị).

### 2. Mô hình thu phí dự kiến (Monetization)
- **Gói Miễn phí (Starter — 0đ):** Tối đa **50 đơn/tháng**, đầy đủ tính năng bóc đơn comment, tổng món nấu, tạo VietQR động và nhắc nợ. Phù hợp sinh viên bán thêm trong KTX hoặc hộ bán thử nghiệm.
- **Gói Bếp Chuyên Nghiệp (Pro — 49.000đ/tháng hoặc ~500đ/đơn khớp tự động vượt hạn mức):** Không giới hạn số đơn, đồng bộ tiền về tự động qua SePay/Casso/payOS, hàng chờ giao dịch chưa khớp, lưu lịch sử khách quen và báo cáo doanh thu đa điểm giao.

### 3. Chỉ số đo lường cốt lõi (North Star Metrics)
| Nhóm chỉ số | Chỉ số theo dõi | Mục tiêu vận hành |
| --- | --- | --- |
| **North Star Metric** | **Số đơn tự khớp tiền thành công / tuần** | Đo giá trị thực tế mà cả người bán lẫn người mua nhận được |
| **Tốc độ nhập liệu** | **Thời gian từ lúc dán comment đến khi gửi được QR** | Mục tiêu `< 15 giây` cho một đợt 10 bình luận |
| **Chất lượng AI tiếng Việt** | **Tỉ lệ món AI bóc đúng không cần sửa tay** | Đo riêng trên tiếng Việt viết tắt/thiếu dấu; công khai để người bán duyệt |
| **Tỉ lệ xử lý tự động** | **% giao dịch khớp thẳng vs. phải gán tay ở hàng chờ** | Giảm tỉ lệ chuyển khoản sai nội dung nhờ mã VietQR điền sẵn mô tả |
>>>>>>> 8c409ea (feat(ux): improve onboarding, bank connect, unmatched queue, and mobile UX)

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
<<<<<<< HEAD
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
=======
│   │   ├── condo-gate/               # Tab 1: Dán thử 10s, BankConnect 3 chạm, Hàng chờ chưa khớp, Bếp & QR
│   │   ├── community-feed/           # Tab 2: Bài gom kèm ảnh món & bình luận đặt món
│   │   ├── analytics/                # Tab 3: Báo cáo doanh thu, top món & khách cần lưu ý
│   │   └── customer-pay/             # Tab 4: Góc Khách mua Zero-Link & Mini-Escrow
│   └── lib/                          # privacy.ts, merchant-agent.ts, core-engine.ts, multidata-parser.ts,
│                                     # analytics.ts, image-crop.ts, server-store.ts, demo-data.ts, supabase.ts
├── supabase/schema.sql               # 5 bảng (thêm customer_flags) + Trigger tự hủy + Supabase Realtime
>>>>>>> 8c409ea (feat(ux): improve onboarding, bank connect, unmatched queue, and mobile UX)
├── scripts/                          # generate-dataset.mjs (460 bản ghi) & benchmark-khop.mjs
├── data/                             # Kho dữ liệu synthetic tiếng Việt đa cấu trúc chỗ ở
├── public/                           # logo.svg, images/food-comtam.svg, images/food-bundau.svg
└── docs/                             # hero-banner.svg & footer-banner.svg
```

---

## ✦ Kết quả đo lường & Kiểm thử

Hệ thống được kiểm thử tự động bằng bộ **460 bản ghi tiếng Việt synthetic** (dữ liệu tổng hợp không chứa thông tin thật, đa cấu trúc chỗ ở từ Sảnh chung cư tới Rào cổng KTX & hẻm trọ) cùng kiểm thử trình duyệt end-to-end:

| Chỉ số kiểm thử | Kết quả đo được trên tập thử nghiệm | Ý nghĩa |
| --- | --- | --- |
| **Che PII trên thiết bị (300 comment nhiễu synthetic)** | **182/182 SĐT** & **193/193 phòng/tầng/hẻm** được che trước khi gửi phân tích | Giảm thiểu lộ dữ liệu nhạy cảm lên Cloud AI (luôn cho phép người bán kiểm tra lại) |
| **Tốc độ bóc đơn hàng loạt (100 đơn, parser dự phòng)** | **83ms** (**~1.200 đơn/giây**), 15 đơn được gắn cờ cần kiểm tra | Xử lý mượt giờ cao điểm trưa KTX / chung cư |
| **Bảo mật Webhook giả mạo** | Từ chối **`HTTP 401 (PASS)`** khi sai `x-api-key` | Chặn giả mạo xác nhận thanh toán |
| **Đối soát đa kịch bản (Giả lập tiền về)** | Khớp **4 trạng thái** (`EXACT`, `SHORTFALL`, `OVERPAYMENT`, `UNMATCHED`) | Bắt chính xác chuyển thiếu, đẩy sai nội dung vào hàng chờ gán tay |
| **Build & kiểm tra kiểu** | `tsc --noEmit` & `next build` pass | Sẵn sàng deploy |

<<<<<<< HEAD
> Số liệu đo ngày 27/11/2026 bằng `npm run data:benchmark` trên máy local, **không gắn key AI** (bóc đơn bằng parser dự phòng). Khi bật Groq/Gemini, thời gian bóc đơn phụ thuộc độ trễ của API.

<details>
<summary><b>Xem kịch bản Demo 75 giây cho Ban Giám Khảo (4 Tab)</b></summary>

1. **Tab 1 — Bếp & Bóc đơn (20s):** Bấm **`Thêm đơn`** → mở **`Dữ liệu mẫu`** → chọn `10 đơn cơm tấm` (hoặc `Ảnh chụp nhóm Zalo`) → thấy đợt mới xuất hiện cạnh `Đơn demo ban đầu` → sửa 1 món màu vàng → bấm **`Giả lập tiền về`** xem doanh thu nhảy và đơn thiếu bật cảnh báo đỏ.
2. **Tab 2 — Cộng đồng (15s):** Bấm **`Bóc 3 comment thành đơn`** ở bài Cơm Tấm → mở đúng đợt của bài ở Tab 1 → quay lại thêm 1 bình luận → **`Bóc thêm 1 comment mới`** → đợt của bài tăng lên 4 đơn.
3. **Thẻ đơn (15s):** Ở thẻ **Hoàng Nam** xem cảnh báo đỏ "Khách từng bom 2 đơn" → ở một thẻ khác bấm **`Gửi QR`**, rồi **`Nhận tiền mặt`** → **`Đã giao`** để thấy phòng/SĐT tự hủy → mở menu **⋯** chọn **`Khách bom hàng`** và ghi lưu ý.
4. **Tab 3 — Khách thanh toán (15s):** Ở thanh **Đang đăng nhập (Demo khách)** chọn tên một khách → chỉ thấy đơn của khách đó → bấm **`Giả lập Quét QR & Thanh toán`** → quay lại Tab 1 thấy đơn chuyển sang đã trả. Bấm **`Test Cảnh báo Lừa cọc (Mini-Escrow)`** để xem kịch bản mô phỏng.
5. **Tab 4 — Phân tích (10s):** Rê chuột trên biểu đồ doanh thu 14 ngày (13 ngày trước là dữ liệu mẫu, hôm nay là số liệu thật), xem tỉ lệ chuyển khoản / tiền mặt / chưa thu và các gợi ý điều chỉnh.
=======
> Số liệu đo ngày 27/11/2026 bằng `npm run data:benchmark` trên máy local, **không gắn `GEMINI_API_KEY`** (bóc đơn bằng parser dự phòng). Khi bật Gemini, thời gian bóc đơn và độ chính xác thực tế với tiếng Việt viết tắt/thiếu dấu sẽ được đo định kỳ và cho phép người bán duyệt/chạm sửa trước khi chốt.

<details>
<summary><b>Xem kịch bản Demo 60 giây (4 Tab — 1-Click)</b></summary>

1. **Tab 1 — Bếp & Đơn hàng (25s):** Dán ngay comment vào khung **`Dán thử comment của bạn (10 giây)`** → thấy đơn tự bóc + tổng món cần nấu (tách riêng ghi chú `Ít cơm`, `Không hành`) → chạm nút **`Có trứng (+10k)`** trên đơn `(?)` → bấm **`Kết nối ngân hàng (3 chạm)`** xem cấu hình SePay/Casso/payOS → thử **`Giả lập tiền về`** & **`Giả lập CK sai nội dung`** trong khung **Chế độ Demo** để xem **Hàng chờ Tiền về chưa khớp** và **`Nhắc tất cả`**.
2. **Tab 2 — Bài gom & Đặt món (15s):** Bấm **`Bóc 3 comment thành đơn`** ở bài Cơm Tấm → lọc đúng đợt của bài ở Tab 1 → quay lại thêm 1 bình luận → **`Bóc thêm 1 comment mới`** → đợt của bài tăng lên 4 đơn.
3. **Tab 3 — Báo cáo cuối ngày (10s):** Xem doanh thu 14 ngày, tỉ lệ chuyển khoản / tiền mặt / chưa thu, top món và danh sách khách cần lưu ý.
4. **Tab 4 — Góc Khách mua (10s):** Đóng vai khách mua ở khu tách biệt để quét VietQR động, xem thẻ tự hủy và kịch bản bảo vệ tiền cọc Mini-Escrow.
>>>>>>> 8c409ea (feat(ux): improve onboarding, bank connect, unmatched queue, and mobile UX)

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
