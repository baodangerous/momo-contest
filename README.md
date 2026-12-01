<p align="center">
  <img src="./docs/hero-banner.svg" alt="Tin Ting" width="100%" />
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Tin_Ting-AI_Order_&_Payment_Sync-A50064?style=for-the-badge&logoColor=white" alt="Tin Ting" />
  <img src="https://img.shields.io/badge/Team-Frozen_III-3B82F6?style=for-the-badge&logoColor=white" alt="Team Frozen III" />
  <img src="https://img.shields.io/badge/Next.js-15_App_Router-1A0512?style=for-the-badge&logo=nextdotjs&logoColor=white" alt="Next.js 15" />
  <img src="https://img.shields.io/badge/Groq-GPT--OSS_·_Qwen_Vision_·_Whisper-F55036?style=for-the-badge&logoColor=white" alt="Groq" />
  <img src="https://img.shields.io/badge/PII_Masking-Device_Side-059669?style=for-the-badge" alt="Device-Side PII Masking" />
</p>

<p align="center">
  <b>Dùng thử:</b> <a href="https://tin-ting.vercel.app">https://tin-ting.vercel.app</a> · không cần tài khoản (bấm “Xem nhanh bản demo” hoặc “Tiếp tục với MoMo”)
</p>

---

## ✦ Đội phát triển — **Frozen III**

| Vai trò | Họ và tên | Email |
| --- | --- | --- |
| **Trưởng nhóm** | Nguyễn Lê Bảo Đăng | [nguyenlebaodang.work@gmail.com](mailto:nguyenlebaodang.work@gmail.com) |
| **Thành viên** | Lê Diễm Quỳnh Như | [lediemquynhnhu.work@gmail.com](mailto:lediemquynhnhu.work@gmail.com) |

---

## ✦ Tin Ting là gì?

> **Comment thành đơn · Tiền về tự khớp.**

**Tin Ting** là trợ lý AI cho **người bán online trong nhóm Facebook/Zalo** của chung cư, ký túc xá và khu trọ (cơm hộp, trà sữa, trái cây, đồ ăn vặt). Người bán kết nối nơi mình đăng bán, chọn bài đăng, và Tin Ting:

- **Biến bình luận thành đơn** có mã riêng (`#S2-09`), kể cả comment viết tắt (`sbc`, `ko hành`, `như cũ`), ảnh chụp nhóm chat hay file ghi âm.
- **Ra danh sách cần nấu** dạng checklist, ghi chú nằm đúng dưới món, và gom theo điểm giao để shipper đi một chuyến.
- **Tạo VietQR riêng cho từng đơn** và **tự khớp tiền về** qua webhook ngân hàng: biết ngay ai đã trả, ai chuyển thiếu, khoản nào chưa rõ của đơn nào.
- **Cảnh báo khách từng bom hàng** và chỉ ra **đăng bán ở nhóm nào ra nhiều đơn nhất**.
- **Che SĐT, số phòng của khách ngay trên trình duyệt** trước khi gửi cho AI, và tự xóa sau khi giao.

Chủ đề cuộc thi: **Trợ lý AI** (trợ lý bán hàng & thanh toán), kèm **Chống lừa đảo** (không tin ảnh bill, cảnh báo khách bom hàng) và **bảo vệ dữ liệu cá nhân**.

---

## ✦ Bối cảnh & Bài toán thực tế
Mỗi ngày có rất nhiều giao dịch mua bán đồ ăn nhỏ diễn ra tự phát trong các nhóm Zalo/Facebook chung cư, KTX và khu trọ, nhưng đang gặp 5 điểm nghẽn:
1. **Đơn hàng hỗn loạn, đa định dạng:** khách đặt bằng comment viết tắt, ảnh chụp nhóm chat, ghi âm, rải rác ở nhiều nhóm. Chủ bếp phải chép tay, dễ nấu thiếu hoặc giao nhầm.
2. **Điểm giao không đồng nhất:** chung cư giao *Sảnh S2 / Tháp B*, KTX giao *Rào cổng Khu B / Tòa BA4*, nhà trọ giao *Cổng bảo vệ*; khách còn viết tắt (*S2*, *BA4*).
3. **Đối soát tiền về:** nickname (`Mèo Ú`) khác tên tài khoản (`NGUYEN THI HOA`), nhiều đơn cùng giá, khách gõ sai nội dung chuyển khoản; chủ quán phải dò từng ảnh bill.
4. **Rủi ro cho người bán:** khách đặt rồi bom hàng và lặp lại; ảnh bill giả; nhắc nợ từng người tốn thời gian.
5. **Lộ thông tin cá nhân:** cư dân phải bình luận công khai SĐT, số phòng trong nhóm đông người (Nghị định 13/2023/NĐ-CP).

---

## ✦ Workflow tổng thể

```mermaid
flowchart TD
  A["Đăng nhập bằng MoMo<br/>(giả lập cho bản thi)"] --> B["Kết nối nơi đăng bán<br/>Facebook · Zalo/Instagram/TikTok: sắp có"]
  B --> C["Chọn bài đăng bán<br/>AI gợi ý & chọn sẵn bài bán hàng"]
  C --> D["Tạo đơn từng bài<br/>lấy bình luận → che SĐT/phòng → AI lên đơn"]

  E["Thêm đơn thủ công<br/>dán comment · ảnh · ghi âm · CSV/JSON"] --> D
  F["Bài gom trên Tin Ting<br/>khách bình luận đặt món"] --> D
  G["Tiện ích Chrome<br/>bài trong nhóm Facebook"] --> D

  D --> K["Bếp & Đơn hàng<br/>checklist Cần nấu · theo điểm giao · thẻ đơn"]
  K -->|"món chưa rõ"| K1["Chọn nhanh 1 chạm<br/>(Có trứng +10k / Không trứng)"]
  K --> Q["Gửi VietQR riêng từng đơn<br/>nội dung TINTING mã-đơn"]
  K --> R["Nhắc tất cả khách chưa trả"]
  Q --> P["Khách chuyển khoản"]
  P --> W{"Webhook ngân hàng<br/>tự khớp"}
  W -->|"đủ tiền"| OK["Đã trả"]
  W -->|"thiếu"| SH["Thiếu tiền<br/>(hiện số tiền thiếu)"]
  W -->|"không rõ đơn"| UQ["Tiền về chưa rõ đơn<br/>người bán gán tay"]
  UQ --> OK
  K --> CASH["Nhận tiền mặt"] --> OK
  K --> MAP["Bản đồ giao<br/>gom đơn theo điểm giao · tối ưu lộ trình"]
  MAP --> DL
  OK --> DL["Đã giao<br/>tự xóa SĐT & số phòng"]
  K --> BOOM["Khách bom hàng<br/>lưu cảnh báo lần sau"]

  DL --> BI["Báo cáo cuối ngày<br/>doanh thu · món · khách cần lưu ý<br/>đăng bán ở đâu ra nhiều đơn"]
  BOOM --> BI
```

---

## ✦ Chức năng theo màn hình

### Bắt đầu: Đăng nhập → Kết nối → Chọn bài viết → Tạo đơn
| Bước | Người bán làm gì | Triển khai |
| --- | --- | --- |
| **1. Đăng nhập MoMo** | Nhập SĐT đã liên kết ví, xác nhận trên app MoMo | **Giả lập** cho bản thi: không hỏi mật khẩu, phiên lưu trong trình duyệt. Có lối tắt **“Xem nhanh bản demo”** |
| **2. Kết nối nền tảng** | Chọn Facebook, xem quyền được đọc | Màn hình cấp quyền nói rõ đọc gì, không đăng bài hay nhắn tin. Có `FACEBOOK_APP_ID` thì đăng nhập Facebook thật qua OAuth, không thì dùng **tài khoản mẫu** |
| **3. Chọn bài viết** | Tick các bài đăng bán trong nhiều nhóm / Trang | Tìm kiếm, lọc theo nơi đăng, AI chọn sẵn bài bán hàng, nhãn “Đã nhập · N đơn · M bình luận mới” |
| **4. Tạo đơn** | Xem tiến trình từng bài | Mỗi bài thành một **đợt đơn**. Nhập lại chỉ lên đơn từ bình luận mới, không tạo đơn trùng |

> **Giới hạn của Facebook:** Meta đã gỡ Groups API (Graph API v19, 2024), nên ứng dụng bên ngoài **không đọc được bài trong nhóm** qua API. Bài trên **Trang (fanpage)** đọc qua Graph API (`pages_show_list`, `pages_read_engagement`, `pages_read_user_content`); bài trong nhóm đồng bộ bằng **tiện ích Chrome** (`extension/`). Tài khoản mẫu gồm 8 bài hư cấu trên 1 Trang và 3 nhóm ([mock-facebook.ts](src/lib/mock-facebook.ts)).

### 5 tab chính
| Vai trò | Tab | Có gì |
| --- | --- | --- |
| Người bán | **Bản đồ giao** (tab mở đầu tiên) | Bản đồ 3D (nghiêng, bật/tắt **2D / 3D**) với **Bếp** và từng **điểm giao** dựng thành mô hình tòa nhà theo loại (chung cư cao tầng / tháp đôi, dãy KTX, cổng có chốt bảo vệ, dãy nhà trọ, nhà phố của Bếp); mái và sân nền mang màu tình trạng thu tiền · lọc **Tất cả / Chưa trả / Đã trả / Cần chọn giúp** · thẻ **Đã thu** (% đã thu / dự thu) · **Tối ưu lộ trình** (đi điểm gần nhất trước, xuất phát từ Bếp) và vẽ **tuyến đường thật** qua OSRM kèm quãng đường; OSRM lỗi thì vẽ tuyến ước tính theo đường chim bay · **Shipper** chạy dọc tuyến (giả lập, không lấy GPS) · bấm một điểm giao để xem danh sách đơn, số phần, giờ giao sớm nhất, số tiền chưa thu, nút **Chỉ đường** (mở Google Maps), **Gửi QR**, **Nhận tiền mặt** ngay trên từng đơn |
| Người bán | **Bếp & Đơn hàng** | Thẻ doanh thu (Đã thu / dự thu, **Chưa trả · Thiếu tiền · Đã khớp**, nút **Nhắc tất cả**) · checklist **Cần nấu** (bấm để gạch món đã xong, ghi chú dưới từng món, số phần chưa rõ) · cột **Theo điểm giao** · nút **Nối ngân hàng** (SePay / Casso / payOS) · **Tiền về chưa rõ đơn** để gán tay · khung **Demo** (giả lập tiền về, CK sai nội dung, làm mới demo) · **Danh sách đơn** đóng/mở được, **ô tìm kiếm** (tên khách, mã đơn, món; gõ không dấu vẫn ra), lọc theo đợt, trạng thái, món, điểm giao, **giờ giao**, nút **Giao sớm trước** · thẻ đơn: **Giờ giao** (tự đọc từ comment như “trước 11h45”, người bán bấm để đặt/sửa), Gửi QR (**Tải QR** về máy dạng PNG), Nhận tiền mặt, Đã giao, Nhắc nợ, Khách bom hàng, comment gốc & thông tin giao hàng |
| Người bán | **Bài viết** | Đăng bài gom kèm ảnh món; khách bình luận đặt; **Lên đơn thêm N comment mới** cộng vào đợt của bài; bấm bài để mở đúng đợt đơn |
| Người bán | **Báo cáo cuối ngày** | 6 chỉ số, doanh thu 14 ngày (13 ngày trước là dữ liệu mẫu), cơ cấu chuyển khoản / tiền mặt / chưa thu, **Đăng bán ở đâu ra nhiều đơn** (theo nơi đăng và từng bài: đơn/bài, tỉ lệ chốt, doanh thu, gợi ý), top món, điểm nhận, khách cần lưu ý |
| Người mua | **Góc Khách mua** | Khách chỉ thấy đơn của mình, VietQR động, thẻ giao hàng tự hủy (TTL 2 giờ), kịch bản **mô phỏng** cảnh báo lừa cọc + Mini-Escrow (chưa nối cổng giữ tiền thật) |

**Dùng chung mọi tab**
- **Trợ lý Tin Ting** (nút *Hỏi Tin Ting* góc phải): hỏi đáp bằng tiếng Việt về đơn, tiền thu, **giao dịch tiền về** (khớp đủ / thiếu / chưa rõ đơn), **doanh thu 14 ngày** (cùng số liệu tab Báo cáo; bản Demo ghi rõ ngày nào là dữ liệu mẫu), món cần nấu, điểm giao, khách cần lưu ý, xin gợi ý bán hàng. Trình duyệt tóm tắt thành ngữ cảnh **không có SĐT, số phòng, comment gốc hay ảnh**; tên người chuyển khoản rút gọn (VD `L. T. MINH`, kể cả khi ngân hàng chèn tên vào nội dung), dãy từ 9 chữ số bị che; server che thêm SĐT/phòng trong câu hỏi rồi gọi Groq → Gemini → bộ trả lời dự phòng tính từ số liệu ([assistant-context.ts](src/lib/assistant-context.ts), [/api/assistant](src/app/api/assistant/route.ts)).
- **Vị trí quán**: quán thật được hỏi vị trí ngay sau khi vào (GPS, không được thì bấm lên bản đồ, kéo ghim để chỉnh); lưu theo từng quán trên trình duyệt, đổi lại bằng nút *Vị trí quán* ở tab Bản đồ. Bản đồ, lộ trình và nút *Chỉ đường* tính từ quán; nút **Về vị trí quán** đưa bản đồ về quán khi lỡ kéo đi xa.
- **Hướng dẫn nhanh** ở màn hình đăng nhập: 5 bước từ vào quán tới thu tiền, đi giao và hỏi trợ lý.

---

## ✦ Luồng lên đơn bằng AI

```mermaid
sequenceDiagram
  autonumber
  participant U as Trình duyệt người bán
  participant API as /api/parse-order
  participant G as Groq (AI)
  U->>U: Che SĐT, số phòng → [PHONE_MASKED_n], [UNIT_MASKED_n]
  U->>API: Bản đã che + ảnh/ghi âm (nếu có)
  alt Đã xử lý đúng nội dung này trước đó
    API-->>API: Dùng kết quả đã lưu (tiết kiệm lượt AI)
  else Danh sách quá dài (trên 40 dòng)
    API-->>API: Bộ đọc nhanh (không gọi AI)
  else Bình thường
    opt Ghi âm
      API->>G: Whisper chép lời tiếng Việt
      G-->>API: Bản chép lời → che SĐT/phòng trên server
    end
    API->>G: Văn bản (gpt-oss-120b) hoặc ảnh (qwen3.8-27b)
    G-->>API: Danh sách đơn JSON
  end
  API->>API: Đọc bổ sung comment AI bỏ sót · gộp điểm giao viết tắt (S2 → Sảnh S2)
  API->>API: Chống trùng bằng comment_hash (SHA-256) · gắn mã đơn duy nhất
  API-->>U: Đơn đã che PII
  U->>U: Khôi phục comment gốc chỉ trên máy người bán
```

Khi Groq lỗi hoặc hết lượt, hệ thống tự chuyển sang Gemini (nếu có key) rồi **bộ đọc dự phòng**, nên luôn ra đơn. Thông báo sau mỗi lần lên đơn ghi rõ đã dùng **AI Groq** hay **bộ đọc dự phòng**.

---

## ✦ Luồng tiền về & đối soát

```mermaid
sequenceDiagram
  autonumber
  participant K as Khách
  participant NH as Ngân hàng / SePay · Casso
  participant WH as /api/webhook/payment
  participant B as Bếp & Đơn hàng
  B->>K: VietQR riêng của đơn (nội dung "TINTING S2-09")
  K->>NH: Chuyển khoản
  NH->>WH: Webhook kèm x-api-key
  WH->>WH: Sai key → từ chối 401 · trùng mã giao dịch → bỏ qua
  WH->>WH: Tìm mã đơn trong nội dung chuyển khoản
  alt Có mã đơn
    WH->>B: Đủ tiền → Đã trả · Thiếu → Thiếu tiền · Dư → Chuyển dư
  else Không có mã đơn
    WH->>B: Đưa vào “Tiền về chưa rõ đơn”
    B->>WH: Người bán chọn đơn để gán tay
  end
```

Tin Ting **không bao giờ tin ảnh chụp bill**: trạng thái “Đã trả” chỉ đổi khi có webhook đã xác thực, khi người bán gán tay, hoặc khi người bán bấm **Nhận tiền mặt**.

---

## ✦ Các kỹ thuật cốt lõi

1. **Che thông tin cá nhân** ([privacy.ts](src/lib/privacy.ts)): regex chạy trên trình duyệt che SĐT và địa chỉ nhạy cảm (`tầng 12 phòng 1204`, `lầu 4 p.408`, `căn 1502`, `hẻm 45/12`), **giữ điểm giao công khai** (*Sảnh, Rào cổng, Tòa, Lễ tân*). Ảnh và ghi âm không che được trên trình duyệt nên server che lại kết quả AI trước khi lưu. Đơn đã giao tự xóa SĐT, số phòng.
2. **AI lên đơn** ([groq.ts](src/lib/groq.ts), [merchant-agent.ts](src/lib/merchant-agent.ts)): 4 hồ sơ người bán (cơm hộp, đồ uống, trái cây, ăn vặt) tự nhận diện, hiểu đơn vị tiếng Việt (`nửa ký` → 0.5 kg, `1 chục` → 10 quả). Câu mơ hồ (`như cũ`, `không rõ`) bị hạ độ tin cậy để thẻ đơn bật màu vàng và hiện nút chọn nhanh.
3. **Đối soát** ([core-engine.ts](src/lib/core-engine.ts)): mã đơn theo điểm giao (`#S2-09`, `#BA4-01`), đọc mã từ nội dung chuyển khoản lộn xộn, 4 trạng thái `EXACT` / `SHORTFALL` / `OVERPAYMENT` / `UNMATCHED`, webhook **idempotent** theo mã giao dịch.
4. **Gom bếp & điểm giao** ([core-engine.ts](src/lib/core-engine.ts) `buildPrepList`): gộp món trùng tên, gắn ghi chú đúng món, gộp điểm giao viết tắt khi chỉ khớp duy nhất một tên đầy đủ.
5. **Phân tích nơi đăng** ([analytics.ts](src/lib/analytics.ts) `computePostAnalytics`): mỗi đợt đơn nhớ bài gốc (nhóm/Trang, giờ đăng, số bình luận) để tính đơn/bài, tỉ lệ chốt (đơn / bình luận) và gợi ý nên đăng ở đâu, khung giờ nào.
6. **Bản đồ giao** ([DeliveryMapView.tsx](src/features/delivery-map/DeliveryMapView.tsx), [LeafletDeliveryMap.tsx](src/features/delivery-map/LeafletDeliveryMap.tsx), [map-locations.ts](src/features/delivery-map/map-locations.ts), [building-models.ts](src/features/delivery-map/building-models.ts)): gom đơn theo điểm giao, quy tên điểm giao (kể cả viết tắt như `S2`, `BA4`) về tọa độ cố định của khu mẫu; điểm lạ được đặt gần khu vực theo hash của tên. Sắp lộ trình theo thuật toán láng giềng gần nhất (khoảng cách Haversine) rồi gọi OSRM lấy tuyến đường thật, quá 5 giây thì dùng tuyến ước tính. Bản đồ vẽ bằng MapLibre GL (WebGL). Mỗi tòa nhà ghép từ nhiều khối `fill-extrusion` xếp chồng (sàn từng tầng xen dải kính, khối đế, lõi thang, mái, phòng kỹ thuật), kiểu công trình đoán từ tên điểm giao. Các tòa nhà xung quanh lấy từ dữ liệu OpenStreetMap cũng được vẽ lại thành từng tầng (sàn xen dải kính, viền mái) theo chiều cao thật ([osm-buildings.ts](src/features/delivery-map/osm-buildings.ts)). Bản Demo dùng tọa độ điểm giao **mẫu** quanh khu ĐHQG Thủ Đức. Quán thật ở nơi khác: điểm giao chưa có địa chỉ thật nên được đặt ổn định quanh quán (bán kính ~150–650 m) và bản đồ ghi rõ *vị trí ước lượng*; không lấy từ địa chỉ thật của khách.
7. **Bảo mật ứng dụng** ([next.config.ts](next.config.ts), [webhook](src/app/api/webhook/payment/route.ts)): Content-Security-Policy, `X-Frame-Options: DENY`, webhook bắt buộc `x-api-key`. Nút giả lập tiền về đi qua [/api/demo/simulate-payment](src/app/api/demo/simulate-payment/route.ts) chạy trên server, trình duyệt không giữ key webhook.

---

## ✦ Chiến lược sản phẩm, Mô hình thu phí & Đo lường

### 1. Lộ trình mở rộng
- **Giai đoạn 1 (hiện tại):** người bán đồ ăn trong nhóm Facebook/Zalo **KTX, chung cư, khu trọ**: đơn lặp lại theo bữa, giao theo cụm sảnh/cổng.
- **Giai đoạn 2:** hoàn thiện kết nối không cần copy-paste: Facebook Page qua App Review của Meta, **tiện ích Chrome** cho bài trong nhóm, **Chia sẻ sang Tin Ting** trên điện thoại, **Zalo OA**.
- **Giai đoạn 3:** chợ online địa phương, tiệm bánh nhà làm, bán hàng livestream; danh bạ **khách quen** (“như cũ” tự điền đúng món).

### 2. Mô hình thu phí dự kiến
- **Starter — 0đ:** tối đa **50 đơn/tháng**, đủ tính năng lên đơn, danh sách nấu, VietQR, nhắc nợ.
- **Pro — 49.000đ/tháng** (hoặc ~500đ/đơn khớp tự động vượt hạn mức): không giới hạn đơn, tự khớp qua SePay/Casso, hàng chờ chưa khớp, lịch sử khách quen, báo cáo đa điểm giao.

### 3. Chỉ số đo lường
| Nhóm | Chỉ số | Mục tiêu |
| --- | --- | --- |
| **North Star** | Số đơn tự khớp tiền thành công / tuần | Giá trị thật cho cả người bán và người mua |
| **Tốc độ** | Thời gian từ chọn bài đến gửi được QR | `< 15 giây` cho một bài 10 bình luận |
| **Chất lượng AI** | Tỉ lệ món AI đọc đúng không cần sửa | Đo riêng trên tiếng Việt viết tắt / thiếu dấu |
| **Tự động hóa** | % giao dịch khớp thẳng so với phải gán tay | Giảm nhờ VietQR điền sẵn nội dung |

---

## ✦ Kết quả đo lường & Kiểm thử

| Chỉ số | Kết quả | Ghi chú |
| --- | --- | --- |
| **Che PII (300 comment nhiễu synthetic)** | **182/182 SĐT** & **193/193 phòng/tầng/hẻm** | `npm run data:benchmark` |
| **Lên đơn bằng AI Groq (5 bài bán hàng trong tài khoản Facebook mẫu, 26 bình luận)** | **19/19 đơn đúng**, bỏ qua đúng 7 bình luận không phải đơn (“còn không chị?”, “inbox chị nha”) | Kiểm thử trình duyệt end-to-end |
| **Tốc độ bộ đọc nhanh (100 đơn)** | **83ms** (~1.200 đơn/giây) | Không gọi AI |
| **Bảo mật webhook** | Sai hoặc thiếu `x-api-key` → **HTTP 401** | |
| **Đối soát** | Đủ 4 trạng thái `EXACT` / `SHORTFALL` / `OVERPAYMENT` / `UNMATCHED` | Giả lập tiền về & CK sai nội dung |
| **Build** | `tsc --noEmit` & `next build` pass | |

> Số liệu đo trong tháng 11/2026 trên dữ liệu tổng hợp (không chứa thông tin thật). Kết quả AI có thể dao động giữa các lần chạy; người bán luôn được duyệt và sửa trước khi chốt.

<details>
<summary><b>Kịch bản demo 90 giây</b></summary>

1. **Bắt đầu (25s):** mở web → **Tiếp tục với MoMo** → **Kết nối** Facebook → **Tiếp tục với tài khoản mẫu** → AI đã chọn sẵn 5 bài bán hàng → **Tạo đơn từ 5 bài viết** → xem tiến trình che SĐT và lên đơn → **Mở bảng đơn hàng**.
2. **Bản đồ giao (10s):** xem các điểm giao trên bản đồ 3D → bấm **Tối ưu lộ trình** → bấm một điểm giao để xem đơn, số tiền chưa thu, **Chỉ đường**.
3. **Bếp & Đơn hàng (25s):** checklist **Cần nấu** (bấm gạch món xong), cột **Theo điểm giao** → ở khung **Demo** bấm **Giả lập tiền về** (thấy Đã khớp tăng, 1 đơn **Thiếu tiền**) → **CK sai nội dung** → gán tay ở **Tiền về chưa rõ đơn** → **Nhắc tất cả**. Gõ tên khách vào ô tìm kiếm, bấm **Giao sớm trước** (đơn của Đức Huy “trước 11h45” lên đầu). Trên thẻ đơn: **Gửi QR** → **Tải QR**, **Nhận tiền mặt**, **Đã giao** (SĐT/phòng tự xóa), thẻ **Hoàng Nam** có cảnh báo từng bom hàng.
4. **Thêm đơn (10s):** **Thêm đơn** → **Dữ liệu mẫu** → **File ghi âm** (AI nghe giọng nói tiếng Việt) hoặc **Ảnh chụp nhóm Zalo**.
5. **Báo cáo cuối ngày (15s):** khối **Đăng bán ở đâu ra nhiều đơn**: nhóm nào nhiều doanh thu, tỉ lệ chốt từng bài; bấm một bài để mở đúng đợt đơn.
6. **Góc Khách mua (5s):** chọn một khách → quét QR giả lập → Bếp tự đổi sang Đã trả.

Muốn chạy lại từ đầu: bấm **Làm mới demo** trong khung Demo.
</details>

---

## ✦ Cài đặt & Chạy Local

```bash
# 1. Cài đặt
npm install

# 2. Cấu hình (tùy chọn nhưng nên có GROQ_API_KEY để AI chạy thật)
cp .env.example .env.local

# 3. Chạy
npm run dev            # http://localhost:3000

# 4. (Tùy chọn) Sinh dữ liệu thử & benchmark
npm run data:generate
npm run data:benchmark
```

Không có key AI: văn bản được đọc bằng bộ dự phòng, ảnh/ghi âm trả về đơn mẫu. Không có Supabase: đơn lưu trong bộ nhớ server.

**Dữ liệu mẫu để chạy thử** (không cần tài khoản thật):
- **Tài khoản Facebook mẫu:** 8 bài trên 1 Trang và 3 nhóm, có cả bài không phải bán hàng.
- **Thêm đơn → Dữ liệu mẫu:** 10 đơn cơm tấm, trà sữa, trái cây, ăn vặt, ảnh chụp nhóm Zalo, file ghi âm ([public/samples](public/samples)), file CSV, JSON, bộ 30 / 50 / 100 đơn.
- **Làm mới demo:** đưa đơn, giao dịch và bài đã nhập về trạng thái ban đầu.

Tên, SĐT, số phòng trong mọi dữ liệu mẫu đều hư cấu. File ghi âm mẫu dùng giọng đọc tổng hợp.

**Biến môi trường** (xem `.env.example`):

| Biến | Bắt buộc | Dùng để |
| --- | --- | --- |
| `GROQ_API_KEY` | Nên có | AI chính: lên đơn từ văn bản, ảnh, ghi âm (gói miễn phí) |
| `GROQ_TEXT_MODEL`, `GROQ_VISION_MODEL`, `GROQ_AUDIO_MODEL` | Không | Đổi model (mặc định `openai/gpt-oss-120b`, `qwen/qwen3.8-27b`, `whisper-large-v3-turbo`) |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Không | AI thay thế khi không có Groq |
| `AI_MAX_LINES` | Không | Danh sách dài hơn số dòng này (mặc định 40) dùng bộ đọc nhanh, vì gói AI miễn phí giới hạn token mỗi phút |
| `WEBHOOK_SECRET_KEY` | Nên có | Key xác thực webhook ngân hàng (`x-api-key`) |
| `DISABLE_DEMO_PAYMENTS` | Không | Đặt `1` để tắt giả lập tiền về và làm mới demo khi chạy thật |
| `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET` | Không | Đăng nhập Facebook thật để đọc bài trên Trang |
| `FACEBOOK_REDIRECT_URI`, `FACEBOOK_GRAPH_VERSION` | Không | Ghi đè địa chỉ callback OAuth và phiên bản Graph API |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Không | Lưu dữ liệu bền vững + Realtime |

**Lưu trữ khi deploy (giới hạn hiện tại):** bản trên Vercel lưu đơn trong bộ nhớ server. Vercel có thể chạy nhiều server song song, nên mỗi thao tác trên thẻ đơn gửi kèm bản chụp đơn **đã bỏ comment gốc, thông tin giao hàng và ảnh** để server nào cũng xử lý được. Dữ liệu quay về bộ demo khi server khởi động lại. Nối webhook ngân hàng thật cần cơ sở dữ liệu dùng chung (Supabase). Màn hình **Nối ngân hàng** hiện hướng dẫn cấu hình SePay / Casso / payOS; webhook hiện đọc định dạng của **SePay và Casso**.

**Tiện ích Chrome (tùy chọn):** `chrome://extensions` → bật *Developer mode* → **Load unpacked** → chọn `extension/`. Mặc định gửi về `http://localhost:3000`; đã cho phép `https://*.vercel.app`, nhập địa chỉ web vào ô endpoint của popup.

### Cấu trúc mã nguồn
```text
├── src/
│   ├── app/
│   │   ├── page.tsx                    # Khung 5 tab, luồng Đăng nhập → Kết nối → Chọn bài → Tạo đơn
│   │   └── api/
│   │       ├── parse-order/            # Lên đơn: Groq → Gemini → bộ dự phòng, cache, comment_hash
│   │       ├── assistant/              # Trợ lý hỏi đáp: Groq → Gemini → trả lời dự phòng
│   │       ├── webhook/payment/        # Webhook ngân hàng: x-api-key, idempotent, đối soát
│   │       ├── qr/                     # Tải ảnh VietQR của đơn về máy
│   │       ├── demo/simulate-payment/  # Giả lập tiền về chạy trên server
│   │       ├── orders/                 # Tiền mặt, đã giao, gán tay giao dịch, làm mới demo
│   │       ├── customers/              # Cảnh báo khách bom hàng
│   │       ├── social/facebook/        # Bài viết & bình luận (mẫu hoặc Graph API)
│   │       ├── auth/facebook/          # OAuth Facebook (start, callback, logout)
│   │       └── datasets/               # Bộ dữ liệu 10 / 30 / 50 / 100 đơn
│   ├── features/
│   │   ├── connect/                    # Đăng nhập MoMo, kết nối, chọn bài, tiến trình, menu tài khoản
│   │   ├── condo-gate/                 # Bếp & Đơn hàng: thẻ doanh thu, checklist món, thẻ đơn,
│   │   │                               # nối ngân hàng, tiền chưa rõ đơn, nhắc tất cả, thêm đơn, QR
│   │   ├── community-feed/             # Tab Bài viết
│   │   ├── analytics/                  # Báo cáo cuối ngày, đăng bán ở đâu ra nhiều đơn
│   │   ├── customer-pay/               # Góc Khách mua
│   │   ├── assistant/                  # Khung chat Trợ lý Tin Ting
│   │   └── delivery-map/               # Bản đồ giao 3D: điểm giao, tối ưu lộ trình, tuyến OSRM
│   ├── lib/                            # privacy, groq, merchant-agent, core-engine, analytics,
│   │                                   # facebook-graph, mock-facebook, server-store, order-snapshot…
│   ├── components/ui/                  # Button, Card, QRCard, TinTingLogo, useEscapeToClose…
│   └── types/khop.ts                   # Kiểu dữ liệu đơn, giao dịch, đợt đơn, nguồn bài viết
├── extension/                          # Tiện ích Chrome (Manifest V3)
├── public/                             # logo, ảnh món, samples/ghi-am-dat-mon.m4a,
│                                       # maplibre-gl-worker.js (worker của MapLibre, phục vụ cùng domain)
├── supabase/schema.sql                 # 5 bảng + trigger tự xóa thông tin giao hàng + Realtime
├── scripts/                            # generate-dataset.mjs, benchmark-khop.mjs
├── data/                               # Dữ liệu tổng hợp tiếng Việt
└── docs/                               # hero-banner.svg, footer-banner.svg
```

---

## ✦ Công nghệ, thư viện mã nguồn mở & tài sản sử dụng

**Thư viện mã nguồn mở**

| Thư viện | Vai trò | Giấy phép |
| --- | --- | --- |
| [Next.js](https://nextjs.org) 15 | Framework web (App Router, API routes) | MIT |
| [React](https://react.dev) 19 | Giao diện | MIT |
| [Tailwind CSS](https://tailwindcss.com) 4 | Styling | MIT |
| [TypeScript](https://www.typescriptlang.org) 5 | Ngôn ngữ | Apache-2.0 |
| [@google/generative-ai](https://github.com/google-gemini/generative-ai-js) | SDK gọi Gemini (dự phòng) | Apache-2.0 |
| [@supabase/supabase-js](https://github.com/supabase/supabase-js) | Client Postgres & Realtime | MIT |
| [lucide-react](https://lucide.dev) | Bộ icon | ISC |
| [MapLibre GL JS](https://maplibre.org) | Bản đồ 3D WebGL ở tab Bản đồ giao (marker, tuyến đường, khối tòa nhà) | BSD-3-Clause |

**Dịch vụ & tài sản bên ngoài**

| Thành phần | Dùng để |
| --- | --- |
| [Groq API](https://console.groq.com) | AI chính: `openai/gpt-oss-120b` (văn bản), `qwen/qwen3.8-27b` (ảnh), `whisper-large-v3-turbo` (ghi âm) |
| Google Gemini API | AI thay thế khi không có Groq |
| Facebook Graph API | Đọc bài & bình luận trên Trang (khi cấu hình Meta App) |
| Supabase (PostgreSQL + Realtime) | Lưu đơn, giao dịch (tùy chọn) |
| [VietQR](https://vietqr.io) (`img.vietqr.io`) | Ảnh mã QR chuyển khoản chuẩn Napas |
| SePay / Casso | Báo giao dịch ngân hàng qua webhook |
| Vercel | Hosting bản dùng thử |
| [OpenFreeMap](https://openfreemap.org) (style Liberty) | Nền bản đồ vector cho tab Bản đồ giao, miễn phí, không cần API key. Dữ liệu © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors (ODbL), © OpenMapTiles |
| [OSRM](https://project-osrm.org) (`router.project-osrm.org`) | Tính tuyến đường thật và quãng đường giữa Bếp và các điểm giao (máy chủ demo công khai) |
| Google Maps (đường link) | Nút **Chỉ đường** mở chỉ đường từ Bếp tới điểm giao, không gọi API |
| Font [Be Vietnam Pro](https://fonts.google.com/specimen/Be+Vietnam+Pro) | Font giao diện, thiết kế cho tiếng Việt (SIL Open Font License) |
| Font [Playfair Display](https://fonts.google.com/specimen/Playfair+Display) (nghiêng) | Chữ nhấn “Tiền về tự khớp.” ở màn đăng nhập (SIL Open Font License) |
| `public/images/*.svg`, `docs/*.svg` | Ảnh minh họa món ăn và banner README |
| `public/samples/ghi-am-dat-mon.m4a` | Ghi âm đặt món mẫu, tạo bằng giọng đọc tổng hợp tiếng Việt của macOS |

**Công cụ AI hỗ trợ phát triển**

- [Claude Code](https://claude.com/claude-code) (Anthropic): hỗ trợ viết mã, rà soát, kiểm thử và cập nhật tài liệu.

---

<p align="center">
  <img src="./docs/footer-banner.svg" alt="Tin Ting Footer — Team Frozen III" width="100%" />
</p>
