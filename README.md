<p align="center">
  <img src="./docs/hero-banner.svg" alt="Tin Ting" width="100%" />
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Tin_Ting-AI_Order_&_Payment_Sync-A50064?style=for-the-badge&logoColor=white" alt="Tin Ting" />
  <img src="https://img.shields.io/badge/Team-Frozen_III-3B82F6?style=for-the-badge&logoColor=white" alt="Team Frozen III" />
  <img src="https://img.shields.io/badge/Next.js-15_App_Router-1A0512?style=for-the-badge&logo=nextdotjs&logoColor=white" alt="Next.js 15" />
  <img src="https://img.shields.io/badge/AI-Gemini_3.5_·_Groq_Failover-F55036?style=for-the-badge&logoColor=white" alt="Gemini 3.5 & Groq" />
  <img src="https://img.shields.io/badge/PII_Masking-Device_Side-059669?style=for-the-badge" alt="Device-Side PII Masking" />
</p>

<p align="center">
  <b>Dùng thử:</b> <a href="https://momo-tin-ting.vercel.app">https://momo-tin-ting.vercel.app</a> · không cần tài khoản: bấm <b>“Xem thử với dữ liệu mẫu (Bản Demo)”</b>, hoặc nhập một tên quán bất kỳ rồi <b>“Bắt đầu ngay”</b>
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

**Tin Ting** là trợ lý AI cho **người bán online trong nhóm Facebook/Zalo** của chung cư, ký túc xá và khu trọ (cơm hộp, trà sữa, trái cây, đồ ăn vặt). Người bán vào quán chỉ bằng tên quán, đưa bình luận khách vào (dán, ảnh, ghi âm, Fanpage hoặc nhóm Facebook qua tiện ích Chrome), và Tin Ting:

- **Biến bình luận thành đơn** có mã riêng (`#S2-09`), kể cả comment viết tắt (`sbc`, `ko hành`, `như cũ`), ảnh chụp nhóm chat hay file ghi âm.
- **Ra danh sách cần nấu** dạng checklist, ghi chú nằm đúng dưới món, và **bản đồ giao 3D** gom đơn theo điểm giao, sắp tuyến đi gần nhất từ quán.
- **Tạo QR MoMo (hoặc VietQR ngân hàng) riêng cho từng đơn** và **tự khớp tiền về** qua MoMo IPN / webhook ngân hàng: biết ngay ai đã trả, ai chuyển thiếu, khoản nào chưa rõ của đơn nào.
- **Trợ lý hỏi đáp**: hỏi bằng tiếng Việt “còn ai chưa trả?”, “doanh thu 14 ngày thế nào?”, “nên giao điểm nào trước?”.
- **Cảnh báo khách từng bom hàng** và chỉ ra **kênh/bài đăng nào ra nhiều đơn nhất**.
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
  A["Vào quán<br/>nhập tên quán · không mật khẩu"] --> L["Đặt vị trí quán<br/>GPS hoặc bấm trên bản đồ"]
  A2["Đăng nhập Facebook Fanpage<br/>(khi có Meta App)"] --> C["Chọn bài đăng bán<br/>AI chọn sẵn bài bán hàng"]
  DEMO["Mở bản Demo<br/>quán mẫu · 6 đơn · 5 điểm giao"] --> K
  L --> K
  C --> D["Lên đơn bằng AI<br/>che SĐT/phòng → AI tách món, giá, điểm giao"]

  E["Thêm đơn (nút +)<br/>dán comment · ảnh · ghi âm · CSV/JSON"] --> D
  F["Bài gom trên Tin Ting<br/>khách bình luận đặt món"] --> D
  G["Tiện ích Chrome<br/>bài trong nhóm Facebook"] --> D
  FB["Fanpage LIVE<br/>tự đồng bộ bình luận mới"] --> D

  D --> K["Đơn hàng<br/>checklist Cần nấu · theo điểm giao · thẻ đơn"]
  K -->|"món chưa rõ"| K1["Chọn nhanh 1 chạm<br/>(Có trứng +10k / Không trứng)"]
  K --> Q["Gửi QR MoMo / VietQR<br/>nội dung TINTING mã-đơn"]
  K --> R["Nhắc tất cả khách chưa trả"]
  Q --> P["Khách chuyển tiền"]
  P --> W{"MoMo IPN / webhook<br/>ngân hàng tự khớp"}
  W -->|"đủ tiền"| OK["Đã trả<br/>con dấu ĐÃ KHỚP"]
  W -->|"thiếu"| SH["Thiếu tiền<br/>(hiện số tiền thiếu)"]
  W -->|"không rõ đơn"| UQ["Tiền về chưa rõ đơn<br/>người bán gán tay"]
  UQ --> OK
  K --> CASH["Nhận tiền mặt"] --> OK
  K --> MAP["Bản đồ giao 3D<br/>tối ưu tuyến từ quán"]
  MAP --> DL
  OK --> DL["Đã giao<br/>tự xóa SĐT & số phòng"]
  K --> BOOM["Khách bom hàng<br/>lưu cảnh báo lần sau"]

  DL --> BI["Báo cáo<br/>doanh thu 14 ngày · món · khung giờ<br/>hiệu quả theo kênh bán"]
  BOOM --> BI
  BI -.-> AS["Trợ lý Tin Ting<br/>hỏi đáp về đơn, tiền, doanh thu"]
  K -.-> AS
```

---

## ✦ Chức năng theo màn hình

### Bắt đầu: ba cách vào
| Cách vào | Người bán làm gì | Triển khai |
| --- | --- | --- |
| **Vào quán** (mặc định) | Nhập tên quán → **Bắt đầu ngay** | Không mật khẩu ([/api/auth/shop](src/app/api/auth/shop/route.ts)): cấp cookie `httpOnly` riêng cho quán, dữ liệu tách biệt với bản Demo và quán khác. Vào thẳng tab **Đơn hàng**, rồi được hỏi **vị trí quán** (GPS, không được thì bấm trên bản đồ) |
| **Đăng nhập Facebook** | Cấp quyền đọc bài & bình luận Fanpage / Trang cá nhân → chọn bài → tạo đơn | Chỉ hiện khi cấu hình Meta App (`FACEBOOK_APP_ID`, hỗ trợ Facebook Login for Business qua `FACEBOOK_CONFIG_ID`). Màn hình cấp quyền nói rõ đọc gì, không đăng bài hay nhắn tin. Hỗ trợ đọc **Fanpage** (Graph API + tự động đăng ký Meta Page Webhook + đồng bộ mỗi 20 giây) và **Trang cá nhân** (`user_posts`, fallback `me/feed`). Ngoài ra cả tài khoản Tin Ting lẫn Facebook đều có thể import trực tiếp bài **Fanpage / Trang cá nhân / Nhóm Facebook** qua hộp thoại **Import bài viết** hoặc tiện ích Chrome v2.2 |
| **Xem thử với dữ liệu mẫu** | Bấm **Xem thử với dữ liệu mẫu (Bản Demo)** (hoặc *Xem nhanh bản demo →*) | Quán mẫu “Cơm Tấm Sườn Nướng Cô Lan”: 6 đơn ở 5 điểm giao, khung **Demo** để giả lập tiền về (tách biệt hoàn toàn với phiên LIVE) |

Màn hình đăng nhập có nút **Hướng dẫn nhanh**: 5 bước từ vào quán, đặt vị trí, thêm đơn bằng AI, thu tiền tự khớp tới đi giao và hỏi trợ lý.

> **Giới hạn của Facebook:** Meta đã gỡ Groups API (Graph API v19, 2024), nên ứng dụng bên ngoài **không đọc được bài trong nhóm** qua API. Bài trên **Trang (fanpage)** đọc qua Graph API (`pages_show_list`, `pages_read_engagement`, `pages_read_user_content`); bài trong nhóm đồng bộ bằng **tiện ích Chrome** (`extension/`). Tài khoản mẫu gồm 8 bài hư cấu trên 1 Trang và 3 nhóm ([mock-facebook.ts](src/lib/mock-facebook.ts)).

### 5 tab chính
| Vai trò | Tab | Có gì |
| --- | --- | --- |
| Người bán | **Bản đồ** (tab mở đầu tiên) | Bản đồ 3D (nghiêng, bật/tắt **2D / 3D**): **quán** và từng **điểm giao** dựng thành mô hình tòa nhà theo loại (chung cư cao tầng / tháp đôi, dãy KTX, cổng có chốt bảo vệ, dãy nhà trọ, nhà phố); mái và sân nền mang màu tình trạng thu tiền; các tòa nhà xung quanh (OpenStreetMap) cũng vẽ thành từng tầng · lọc **Tất cả / Chưa trả / Đã trả / Cần chọn giúp** · thẻ **Đã thu** · **Tối ưu tuyến** (đi điểm gần nhất trước, xuất phát từ quán) và vẽ **tuyến đường thật** qua OSRM; OSRM lỗi thì vẽ tuyến ước tính · **Shipper** chạy dọc tuyến (giả lập, không lấy GPS) · nút **Về vị trí quán** khi lỡ kéo bản đồ đi xa · nút **Vị trí quán** để đổi vị trí · bấm một điểm giao để xem đơn, số phần, giờ giao sớm nhất, tiền chưa thu, **Chỉ đường** (Google Maps), **Gửi QR**, **Nhận tiền mặt** |
| Người bán | **Đơn hàng** | Thẻ doanh thu (Đã thu / dự thu, **Chưa trả · Thiếu tiền · Đã khớp**, nút **Nhắc tất cả**) · checklist **Cần nấu** (bấm để gạch món đã xong, ghi chú dưới từng món) · cột **Theo điểm giao** · nút **Nối MoMo / NH** (Ví MoMo / MoMo Business, SePay, Casso, payOS) · **Tiền về chưa rõ đơn** để gán tay · khung **Demo** (Giả lập tiền về, CK sai nội dung, Làm mới demo) · **Danh sách đơn**: ô tìm kiếm (gõ không dấu vẫn ra), lọc theo đợt, trạng thái, món, điểm giao, **giờ giao**, nút **Giao sớm trước** · thẻ đơn: **Giờ giao** (tự đọc từ comment như “trước 11h45”), **Gửi QR** (QR MoMo hoặc VietQR, **Tải QR** về máy), Nhận tiền mặt, Đã giao, Nhắc nợ, Khách bom hàng, comment gốc & thông tin giao hàng · đơn đã trả có **con dấu “ĐÃ KHỚP”** (hoặc “TIỀN MẶT”) |
| Người bán | **Bài viết** | Chế độ **LIVE** (cả tài khoản Tin Ting lẫn Facebook): bảng bài viết hợp nhất có lọc **Tất cả · Fanpage · Trang cá nhân · Nhóm Facebook**, nút **Import bài viết** (dán link Facebook tự nhận diện loại bài, thực đơn & bình luận qua `/api/social/facebook/preview`), công tắc **Tự động lên đơn** (tổng & riêng từng bài), khung nhập/dán bình luận trực tiếp trên từng thẻ bài để tự động che PII & bóc đơn, đồng bộ bài **Group / Cá nhân / Fanpage** qua tiện ích Chrome v2.2 ([tinting-extension.zip](public/downloads/tinting-extension.zip)). Chế độ **Demo**: đăng bài gom kèm ảnh món, bình luận đặt & tự động lên đơn |
| Người bán | **Báo cáo** | 6 chỉ số (đã thu, còn phải thu, đơn hôm nay, giá trị TB/đơn, TB doanh thu/ngày, tỉ lệ bom hàng) · doanh thu 14 ngày (bản Demo: 13 ngày trước là dữ liệu mẫu) · thanh toán hôm nay (MoMo/VietQR, tiền mặt, chưa thu) · đơn theo khung giờ · **Gợi ý bán hàng** · món bán chạy · theo điểm giao · khách đặt nhiều nhất · khách cần lưu ý · **Hiệu quả theo kênh bán** (theo nơi đăng và từng bài: đơn/bài, tỉ lệ chốt, doanh thu) |
| Người mua | **Khách mua** | Khách chỉ thấy đơn của mình, **QR MoMo động**, thẻ giao hàng tự hủy (TTL 2 giờ), nút **Giả lập thanh toán MoMo** (tab Đơn hàng tự đổi sang Đã trả), kịch bản **mô phỏng** cảnh báo lừa cọc + Mini-Escrow (chưa nối cổng giữ tiền thật) |

**Dùng chung mọi tab**
- **Trợ lý Tin Ting** (nút *Hỏi Tin Ting* góc phải): hỏi đáp bằng tiếng Việt về đơn, tiền thu, **giao dịch tiền về** (khớp đủ / thiếu / chưa rõ đơn), **doanh thu 14 ngày** (cùng số liệu tab Báo cáo; bản Demo ghi rõ ngày nào là dữ liệu mẫu), món cần nấu, điểm giao, khách cần lưu ý, xin gợi ý bán hàng. Trình duyệt tóm tắt thành ngữ cảnh **không có SĐT, số phòng, comment gốc hay ảnh**; tên người chuyển khoản rút gọn (VD `L. T. MINH`, kể cả khi ngân hàng chèn tên vào nội dung), dãy từ 9 chữ số bị che; server che thêm SĐT/phòng trong câu hỏi rồi gọi **Gemini (failover đa model) → Groq → bộ trả lời dự phòng** tính từ số liệu, trả kết quả dạng **SSE streaming** ([assistant-context.ts](src/lib/assistant-context.ts), [/api/assistant](src/app/api/assistant/route.ts)).
- **Vị trí quán**: quán thật được hỏi vị trí ngay sau khi vào (GPS, không được thì bấm lên bản đồ, kéo ghim để chỉnh); lưu theo từng quán trên trình duyệt, đổi lại bằng nút *Vị trí quán* ở tab Bản đồ. Bản đồ, lộ trình và nút *Chỉ đường* tính từ quán; nút **Về vị trí quán** đưa bản đồ về quán khi lỡ kéo đi xa.
- **Trên điện thoại**: thanh tab ở **dưới đáy** (Bản đồ · Đơn hàng · **+ Thêm đơn** · Bài viết · Báo cáo), nút **+** ở giữa mở thẳng hộp Thêm đơn; *Khách mua* là nút QR trên header; trợ lý thu gọn thành nút ✦.

---

## ✦ Luồng lên đơn bằng AI

```mermaid
sequenceDiagram
  autonumber
  participant U as Trình duyệt người bán
  participant API as /api/parse-order
  participant G as Gemini / Groq (AI)
  U->>U: Che SĐT, số phòng → [PHONE_MASKED_n], [UNIT_MASKED_n]
  U->>API: Bản đã che + ảnh/ghi âm (nếu có)
  alt Đã xử lý đúng nội dung này trước đó
    API-->>API: Dùng kết quả đã lưu (tiết kiệm lượt AI)
  else Quá nhiều bình luận (trên 120)
    API-->>API: Bộ đọc nhanh (không gọi AI)
  else Bình thường
    opt Ghi âm
      API->>G: Whisper (Groq) hoặc Gemini nghe ghi âm tiếng Việt
      G-->>API: Bản chép lời → che SĐT/phòng trên server
    end
    API->>G: Gemini 3.5 Flash (failover đa model) → dự phòng Groq theo từng đợt 20 bình luận
    G-->>API: Danh sách đơn JSON
  end
  API->>API: Đọc bổ sung comment AI bỏ sót · gộp điểm giao viết tắt (S2 → Sảnh S2)
  API->>API: Chống trùng bằng comment_hash (SHA-256) · gắn mã đơn duy nhất
  API-->>U: Đơn đã che PII
  U->>U: Khôi phục comment gốc chỉ trên máy người bán
```

Ưu tiên gọi **Google Gemini** (`gemini-3.5-flash-lite` → `gemini-3.1-flash-lite` → `gemini-flash-lite-latest` → `gemini-flash-latest`), khi lỗi hoặc hết lượt tự chuyển sang **Groq** (nếu có key) rồi **bộ đọc dự phòng**, nên luôn ra đơn. Thông báo sau mỗi lần lên đơn ghi rõ đã dùng **AI Gemini**, **AI Groq** hay **bộ đọc dự phòng**.

---

## ✦ Luồng tiền về & đối soát

```mermaid
sequenceDiagram
  autonumber
  participant K as Khách
  participant NH as Ví MoMo / Ngân hàng (SePay · Casso)
  participant WH as /api/webhook/payment
  participant B as Đơn hàng
  B->>K: QR MoMo (hoặc VietQR) riêng của đơn, nội dung "TINTING S2-09"
  K->>NH: Chuyển tiền
  NH->>WH: MoMo IPN / webhook ngân hàng kèm x-api-key
  WH->>WH: Sai key → từ chối 401 · trùng mã giao dịch → bỏ qua · MoMo resultCode ≠ 0 → không ghi nhận
  WH->>WH: Tìm mã đơn trong nội dung chuyển khoản
  alt Có mã đơn
    WH->>B: Đủ tiền → Đã trả (con dấu ĐÃ KHỚP) · Thiếu → Thiếu tiền · Dư → Chuyển dư
  else Không có mã đơn
    WH->>B: Đưa vào “Tiền về chưa rõ đơn”
    B->>WH: Người bán chọn đơn để gán tay
  end
```

QR MoMo được tạo ngay trên server ([/api/qr](src/app/api/qr/route.ts), thư viện `qrcode`) theo định dạng chuyển tiền của MoMo (`2|99|SĐT ví|tên|…|số tiền|TINTING mã-đơn|transfer_myqr`), quét được bằng app MoMo; tài khoản ngân hàng dùng ảnh VietQR chuẩn Napas. Webhook đọc định dạng **MoMo IPN** (`partnerCode`, `transId`, `resultCode`), **SePay** và **Casso**; hiện xác thực bằng `x-api-key` (chưa kiểm chữ ký HMAC riêng của MoMo).

Tin Ting **không bao giờ tin ảnh chụp bill**: trạng thái “Đã trả” chỉ đổi khi có webhook đã xác thực, khi người bán gán tay, hoặc khi người bán bấm **Nhận tiền mặt**.

---

## ✦ Các kỹ thuật cốt lõi

1. **Che thông tin cá nhân** ([privacy.ts](src/lib/privacy.ts)): regex chạy trên trình duyệt che SĐT và địa chỉ nhạy cảm (`tầng 12 phòng 1204`, `lầu 4 p.408`, `căn 1502`, `hẻm 45/12`), **giữ điểm giao công khai** (*Sảnh, Rào cổng, Tòa, Lễ tân*). Ảnh và ghi âm không che được trên trình duyệt nên server che lại kết quả AI trước khi lưu. Đơn đã giao tự xóa SĐT, số phòng.
2. **AI lên đơn** ([gemini.ts](src/lib/gemini.ts), [groq.ts](src/lib/groq.ts), [merchant-agent.ts](src/lib/merchant-agent.ts)): ưu tiên Gemini (`gemini-3.5-flash-lite` kèm failover đa model), dự phòng Groq & bộ đọc nhanh; 4 hồ sơ người bán (cơm hộp, đồ uống, trái cây, ăn vặt) tự nhận diện, hiểu đơn vị tiếng Việt (`nửa ký` → 0.5 kg, `1 chục` → 10 quả). Câu mơ hồ (`như cũ`, `không rõ`) bị hạ độ tin cậy để thẻ đơn bật màu vàng và hiện nút chọn nhanh.
3. **Đối soát** ([core-engine.ts](src/lib/core-engine.ts)): mã đơn theo điểm giao (`#S2-09`, `#BA4-01`), QR MoMo / VietQR điền sẵn số tiền và mã đơn, đọc mã từ nội dung chuyển khoản lộn xộn, 4 trạng thái `EXACT` / `SHORTFALL` / `OVERPAYMENT` / `UNMATCHED`, webhook **idempotent** theo mã giao dịch.
4. **Gom bếp & điểm giao** ([core-engine.ts](src/lib/core-engine.ts) `buildPrepList`): gộp món trùng tên, gắn ghi chú đúng món, gộp điểm giao viết tắt khi chỉ khớp duy nhất một tên đầy đủ.
5. **Phân tích nơi đăng** ([analytics.ts](src/lib/analytics.ts) `computePostAnalytics`): mỗi đợt đơn nhớ bài gốc (nhóm/Trang, giờ đăng, số bình luận) để tính đơn/bài, tỉ lệ chốt (đơn / bình luận) và gợi ý nên đăng ở đâu, khung giờ nào.
6. **Bản đồ giao** ([DeliveryMapView.tsx](src/features/delivery-map/DeliveryMapView.tsx), [LeafletDeliveryMap.tsx](src/features/delivery-map/LeafletDeliveryMap.tsx), [map-locations.ts](src/features/delivery-map/map-locations.ts), [building-models.ts](src/features/delivery-map/building-models.ts)): gom đơn theo điểm giao, quy tên điểm giao (kể cả viết tắt như `S2`, `BA4`) về tọa độ cố định của khu mẫu; điểm lạ được đặt gần khu vực theo hash của tên. Sắp lộ trình theo thuật toán láng giềng gần nhất (khoảng cách Haversine) rồi gọi OSRM lấy tuyến đường thật, quá 5 giây thì dùng tuyến ước tính. Bản đồ vẽ bằng MapLibre GL (WebGL; file vẫn mang tên `LeafletDeliveryMap.tsx` vì lý do lịch sử). Mỗi tòa nhà ghép từ nhiều khối `fill-extrusion` xếp chồng (sàn từng tầng xen dải kính, khối đế, lõi thang, mái, phòng kỹ thuật), kiểu công trình đoán từ tên điểm giao. Các tòa nhà xung quanh lấy từ dữ liệu OpenStreetMap cũng được vẽ lại thành từng tầng (sàn xen dải kính, viền mái) theo chiều cao thật ([osm-buildings.ts](src/features/delivery-map/osm-buildings.ts)). Bản Demo dùng tọa độ điểm giao **mẫu** quanh khu ĐHQG Thủ Đức. Quán thật ở nơi khác: điểm giao chưa có địa chỉ thật nên được đặt ổn định quanh quán (bán kính ~150–650 m) và bản đồ ghi rõ *vị trí ước lượng*; không lấy từ địa chỉ thật của khách.
7. **Trợ lý hỏi đáp** ([assistant-context.ts](src/lib/assistant-context.ts), [/api/assistant](src/app/api/assistant/route.ts)): trình duyệt tóm tắt đơn, giao dịch tiền về và doanh thu 14 ngày (dùng đúng hàm tính của tab Báo cáo) thành ngữ cảnh không có SĐT, số phòng, comment gốc; tên người chuyển rút gọn, dãy từ 9 chữ số bị che. System prompt buộc trả lời theo dữ liệu, nói rõ khi là dữ liệu mẫu, không đoán khoản chưa rõ đơn là của ai. Gemini → Groq → bộ trả lời dự phòng (SSE streaming).
8. **Bảo mật ứng dụng** ([next.config.ts](next.config.ts), [webhook](src/app/api/webhook/payment/route.ts)): Content-Security-Policy, `X-Frame-Options: DENY`, `Permissions-Policy` chỉ cho chính trang dùng vị trí và micro, webhook bắt buộc `x-api-key`, Meta Page Webhook kiểm chữ ký `X-Hub-Signature-256`. Nút giả lập tiền về đi qua [/api/demo/simulate-payment](src/app/api/demo/simulate-payment/route.ts) chạy trên server, trình duyệt không giữ key webhook.

---

## ✦ Chiến lược sản phẩm, Mô hình thu phí & Đo lường

### 1. Lộ trình mở rộng
- **Giai đoạn 1 (hiện tại):** người bán đồ ăn trong nhóm Facebook/Zalo **KTX, chung cư, khu trọ**: đơn lặp lại theo bữa, giao theo cụm sảnh/cổng.
- **Giai đoạn 2:** hoàn thiện kết nối không cần copy-paste: Facebook Page qua App Review của Meta, **tiện ích Chrome** cho bài trong nhóm, **Chia sẻ sang Tin Ting** trên điện thoại, **Zalo OA**.
- **Giai đoạn 3:** chợ online địa phương, tiệm bánh nhà làm, bán hàng livestream; danh bạ **khách quen** (“như cũ” tự điền đúng món).

### 2. Mô hình thu phí dự kiến
- **Starter — 0đ:** tối đa **50 đơn/tháng**, đủ tính năng lên đơn, danh sách nấu, QR MoMo / VietQR, nhắc nợ.
- **Pro — 49.000đ/tháng** (hoặc ~500đ/đơn khớp tự động vượt hạn mức): không giới hạn đơn, tự khớp qua MoMo IPN / SePay / Casso, hàng chờ chưa khớp, trợ lý hỏi đáp, lịch sử khách quen, báo cáo đa điểm giao.

### 3. Chỉ số đo lường
| Nhóm | Chỉ số | Mục tiêu |
| --- | --- | --- |
| **North Star** | Số đơn tự khớp tiền thành công / tuần | Giá trị thật cho cả người bán và người mua |
| **Tốc độ** | Thời gian từ chọn bài đến gửi được QR | `< 15 giây` cho một bài 10 bình luận |
| **Chất lượng AI** | Tỉ lệ món AI đọc đúng không cần sửa | Đo riêng trên tiếng Việt viết tắt / thiếu dấu |
| **Tự động hóa** | % giao dịch khớp thẳng so với phải gán tay | Giảm nhờ QR điền sẵn nội dung `TINTING mã-đơn` |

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
<summary><b>Kịch bản demo ~2 phút</b></summary>

1. **Vào app (10s):** mở web → **Hướng dẫn nhanh** (lướt 5 bước) → **Mở bản Demo**.
2. **Bản đồ (20s):** điểm giao dựng thành tòa nhà 3D, mái màu theo tiền thu → **Tối ưu tuyến** → bấm một điểm giao xem đơn, tiền chưa thu, **Chỉ đường** → kéo bản đồ ra xa rồi bấm **Về vị trí quán**.
3. **Đơn hàng (30s):** checklist **Cần nấu**, cột **Theo điểm giao** → khung **Demo** bấm **Giả lập tiền về** (con dấu **ĐÃ KHỚP** hiện lên, 1 đơn **Thiếu tiền**) → **CK sai nội dung** → gán tay ở **Tiền về chưa rõ đơn** → **Nhắc tất cả**. Bấm **Giao sớm trước** (đơn của Ngọc Trâm “trước 11h45” lên đầu); thẻ **Hoàng Nam** có cảnh báo từng bom hàng; **Gửi QR** → QR MoMo → **Tải QR**.
4. **Thêm đơn bằng AI (20s):** **Thêm đơn** (nút **+** trên điện thoại) → **Dữ liệu mẫu** → **Mẫu: file ghi âm** hoặc **Mẫu: ảnh chụp nhóm Zalo** → **Lên đơn**.
5. **Bài viết (10s):** bài gom có sẵn bình luận → **Lên đơn từ 3 comment** (SĐT, số phòng bị che trước khi gửi AI).
6. **Báo cáo (10s):** doanh thu 14 ngày, khung giờ cao điểm, **Gợi ý bán hàng**, **Hiệu quả theo kênh bán**.
7. **Khách mua (10s):** chọn một khách → **Giả lập thanh toán MoMo** → tab Đơn hàng tự đổi sang Đã trả.
8. **Hỏi Tin Ting (10s):** “Còn ai chưa trả tiền?”, “Doanh thu 14 ngày qua thế nào?”.

Muốn chạy lại từ đầu: bấm **Làm mới demo** trong khung Demo.
</details>

---

## ✦ Cài đặt & Chạy Local

```bash
# 1. Cài đặt
npm install

# 2. Cấu hình (tùy chọn nhưng nên có GEMINI_API_KEY hoặc GROQ_API_KEY để AI chạy thật)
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
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Nên có | AI chính: lên đơn từ văn bản, ảnh, ghi âm và trợ lý hỏi đáp (mặc định `gemini-3.5-flash-lite`, tự failover `gemini-3.1-flash-lite` → `gemini-flash-lite-latest` → `gemini-flash-latest`) |
| `GROQ_API_KEY` | Không | AI dự phòng khi không có/lỗi Gemini và chép lời ghi âm Whisper (`openai/gpt-oss-120b`, `qwen/qwen3.8-27b`, `whisper-large-v3-turbo`) |
| `GROQ_TEXT_MODEL`, `GROQ_VISION_MODEL`, `GROQ_AUDIO_MODEL` | Không | Đổi model Groq dự phòng |
| `AI_MAX_COMMENTS` | Không | Quá số bình luận này (mặc định 120) thì dùng bộ đọc nhanh thay vì AI, vì gói AI miễn phí giới hạn token mỗi phút; dưới mức này AI đọc theo từng đợt 20 bình luận |
| `WEBHOOK_SECRET_KEY` | **Bắt buộc khi deploy** | Key xác thực webhook tiền về (`x-api-key`). Không đặt thì dùng key mặc định công khai trong mã nguồn |
| `DISABLE_DEMO_PAYMENTS` | Không | Đặt `1` để tắt giả lập tiền về và làm mới demo khi chạy thật |
| `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET` | Không | Đăng nhập Facebook thật để đọc bài trên Trang |
| `FACEBOOK_REDIRECT_URI`, `FACEBOOK_GRAPH_VERSION` | Không | Ghi đè địa chỉ callback OAuth và phiên bản Graph API |
| `FACEBOOK_CONFIG_ID`, `FACEBOOK_SCOPES` | Không | Facebook Login for Business (configuration ID) và danh sách quyền xin khi đăng nhập |
| `FACEBOOK_WEBHOOK_VERIFY_TOKEN` | Không | Verify Token khi đăng ký Meta Page Webhook (`/api/webhook/facebook`) để Fanpage tự đồng bộ bình luận |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Không | Lưu dữ liệu bền vững + Realtime |

**Lưu trữ khi deploy (giới hạn hiện tại):** bản trên Vercel lưu đơn trong bộ nhớ server. Vercel có thể chạy nhiều server song song, nên mỗi thao tác trên thẻ đơn gửi kèm bản chụp đơn **đã bỏ comment gốc, thông tin giao hàng và ảnh** để server nào cũng xử lý được. Dữ liệu quay về bộ demo khi server khởi động lại. Nối webhook ngân hàng thật cần cơ sở dữ liệu dùng chung (Supabase). Màn hình **Nối MoMo / NH** hiện hướng dẫn cấu hình Ví MoMo / MoMo Business, SePay, Casso, payOS; webhook hiện đọc định dạng **MoMo IPN, SePay và Casso**. Vị trí quán, cấu hình nhận tiền và bản sao đơn của quán thật được lưu thêm trên trình duyệt (`localStorage`) theo từng quán.

**Tiện ích Chrome v2.2 (tùy chọn, đọc bài Nhóm Facebook, Trang cá nhân & Fanpage):** tải [tinting-extension.zip](public/downloads/tinting-extension.zip) (trong app: tab **Bài viết** → **Extension FB / Group Facebook**) hoặc dùng thư mục `extension/` → `chrome://extensions` → bật *Developer mode* → **Load unpacked**. Mặc định gửi về `https://momo-tin-ting.vercel.app` (có sẵn lựa chọn `http://localhost:3000`); tiện ích phân biệt rõ Nhóm/Trang cá nhân/Fanpage, theo dõi sửa bình luận (`editHash`) và phản hồi (`parentCommentId`), hỗ trợ import cả bài mới chưa có bình luận, tự bấm *“Xem thêm bình luận”*, che SĐT/phòng trước khi gửi và đẩy thẳng vào tab Tin Ting đang mở (hỗ trợ theo dõi Real-Time mỗi 15 giây).

### Cấu trúc mã nguồn
```text
├── src/
│   ├── app/
│   │   ├── page.tsx                    # Khung 5 tab, thanh tab dưới đáy (điện thoại), luồng vào quán / Fanpage / Demo
│   │   ├── privacy · terms · data-deletion · import/   # Chính sách Meta App & PWA Share Target (/import)
│   │   └── api/
│   │       ├── parse-order/            # Lên đơn: Gemini → Groq → bộ dự phòng, cache, comment_hash
│   │       ├── assistant/              # Trợ lý hỏi đáp: Gemini → Groq → trả lời dự phòng (SSE streaming)
│   │       ├── webhook/payment/        # Tiền về: MoMo IPN · SePay · Casso, x-api-key, idempotent, đối soát
│   │       ├── webhook/facebook/       # Meta Page Webhook: bình luận Fanpage mới → tự lên đơn
│   │       ├── qr/                     # QR MoMo (SVG) và ảnh VietQR của đơn
│   │       ├── demo/simulate-payment/  # Giả lập tiền về chạy trên server (chặn HTTP 403 ở chế độ LIVE)
│   │       ├── orders/                 # Đơn, giao dịch, tiền mặt, đã giao, gán tay, làm mới demo
│   │       ├── customers/              # Cảnh báo khách bom hàng
│   │       ├── social/facebook/        # Bài viết & bình luận (mẫu hoặc Graph API), preview/ nhận diện link bài
│   │       ├── auth/shop/              # Vào quán bằng tên quán (cookie riêng từng quán)
│   │       ├── auth/facebook/          # OAuth Facebook (start, callback, logout, data-deletion)
│   │       └── datasets/               # Bộ dữ liệu 10 / 30 / 50 / 100 đơn
│   ├── features/
│   │   ├── connect/                    # Đăng nhập, Hướng dẫn nhanh, kết nối Facebook, ImportPostModal (3 chế độ),
│   │   │                               # chọn bài, tiến trình, hướng dẫn tiện ích Chrome, menu tài khoản
│   │   ├── condo-gate/                 # Đơn hàng: thẻ doanh thu, checklist món, thẻ đơn, nối MoMo/NH,
│   │   │                               # tiền chưa rõ đơn, nhắc tất cả, thêm đơn, gửi QR
│   │   ├── community-feed/             # Tab Bài viết (Fanpage · Trang cá nhân · Nhóm Facebook & Auto lên đơn)
│   │   ├── analytics/                  # Tab Báo cáo
│   │   ├── customer-pay/               # Tab Khách mua
│   │   ├── assistant/                  # Khung chat Trợ lý Tin Ting (góc phải dưới, SSE streaming)
│   │   └── delivery-map/               # Bản đồ 3D: mô hình tòa nhà, tòa nhà OSM, vị trí quán, tuyến OSRM
│   ├── lib/                            # privacy, gemini, groq, comment-intelligence, post-context, merchant-agent,
│   │                                   # core-engine, analytics, assistant-context, facebook-graph, server-store, tenant…
│   ├── components/ui/                  # Button, Select, PaymentToastPill, QRCard, PaidStamp, TinTingLogo…
│   └── types/khop.ts                   # Kiểu dữ liệu đơn, giao dịch, đợt đơn, nguồn bài viết
├── extension/                          # Tiện ích Chrome v2.2 (Manifest V3 — Nhóm, Trang cá nhân, Fanpage)
├── public/                             # logo, manifest.json (PWA share_target), ảnh món, login-bg.jpg,
│                                       # samples/ghi-am-dat-mon.m4a, downloads/tinting-extension.zip, slides/
├── supabase/schema.sql                 # Bảng dữ liệu nhiều quán + trigger tự xóa thông tin giao hàng + Realtime
├── scripts/                            # generate-dataset.mjs, benchmark-khop.mjs, eval-comment-intelligence.mjs
├── data/                               # Dữ liệu tổng hợp tiếng Việt
├── docs/                               # hero-banner.svg, footer-banner.svg
└── Huong-dan-su-dung-TinTing.pdf       # Hướng dẫn sử dụng 1 trang cho Ban giám khảo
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
| [@google/generative-ai](https://github.com/google-gemini/generative-ai-js) | SDK gọi Google Gemini (AI chính, failover đa model) | Apache-2.0 |
| [@supabase/supabase-js](https://github.com/supabase/supabase-js) | Client Postgres & Realtime | MIT |
| [lucide-react](https://lucide.dev) | Bộ icon | ISC |
| [MapLibre GL JS](https://maplibre.org) | Bản đồ 3D WebGL ở tab Bản đồ giao (marker, tuyến đường, khối tòa nhà) | BSD-3-Clause |
| [node-qrcode](https://github.com/soldair/node-qrcode) (`qrcode`) | Tạo QR MoMo dạng SVG trên server | MIT |

**Dịch vụ & tài sản bên ngoài**

| Thành phần | Dùng để |
| --- | --- |
| Google Gemini API | AI chính: `gemini-3.5-flash-lite` (tự failover `gemini-3.1-flash-lite` → `gemini-flash-lite-latest` → `gemini-flash-latest`) cho bóc đơn văn bản/ảnh/ghi âm và trợ lý hỏi đáp |
| [Groq API](https://console.groq.com) | AI dự phòng & chép lời ghi âm: `openai/gpt-oss-120b` (văn bản, trợ lý), `qwen/qwen3.8-27b` (ảnh), `whisper-large-v3-turbo` (ghi âm) |
| Facebook Graph API & Meta Webhooks | Đọc bài & bình luận trên Trang, nhận bình luận mới theo thời gian thực (khi cấu hình Meta App) |
| Supabase (PostgreSQL + Realtime) | Lưu đơn, giao dịch (tùy chọn) |
| [VietQR](https://vietqr.io) (`img.vietqr.io`) | Ảnh mã QR chuyển khoản ngân hàng chuẩn Napas |
| MoMo (QR chuyển tiền, IPN) | QR MoMo động theo định dạng chuyển tiền của MoMo; đọc thông báo IPN khi nối MoMo Business |
| SePay / Casso / payOS | Báo giao dịch ngân hàng qua webhook (payOS: mới có hướng dẫn cấu hình) |
| Vercel | Hosting bản dùng thử |
| [OpenFreeMap](https://openfreemap.org) (style Liberty) | Nền bản đồ vector cho tab Bản đồ giao, miễn phí, không cần API key. Dữ liệu © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors (ODbL), © OpenMapTiles |
| [OSRM](https://project-osrm.org) (`router.project-osrm.org`) | Tính tuyến đường thật và quãng đường giữa Bếp và các điểm giao (máy chủ demo công khai) |
| Google Maps (đường link) | Nút **Chỉ đường** mở chỉ đường từ Bếp tới điểm giao, không gọi API |
| Font [Be Vietnam Pro](https://fonts.google.com/specimen/Be+Vietnam+Pro) | Font giao diện, thiết kế cho tiếng Việt (SIL Open Font License) |
| Font [Playfair Display](https://fonts.google.com/specimen/Playfair+Display) (nghiêng) | Chữ nhấn “Tiền về tự khớp.” ở màn đăng nhập (SIL Open Font License) |
| `public/images/login-bg.jpg`, `cover-hero.jpg`, `food-*.jpg` | Ảnh nền màn hình đăng nhập/giao diện và ảnh món ăn trên thẻ đơn, bài viết, bản đồ: **tạo bằng AI** (không phải ảnh chụp món thật của quán nào) |
| `public/images/*.svg`, `docs/*.svg` | Ảnh minh họa món ăn và banner README |
| `public/samples/ghi-am-dat-mon.m4a` | Ghi âm đặt món mẫu, tạo bằng giọng đọc tổng hợp tiếng Việt của macOS |

**Công cụ AI hỗ trợ phát triển**

- [Claude Code](https://claude.com/claude-code) (Anthropic) & Google Antigravity (Gemini): hỗ trợ viết mã, rà soát, kiểm thử, tạo slide và cập nhật tài liệu.
- Công cụ tạo ảnh bằng AI: ảnh bìa và ảnh món ăn trong `public/images/*.jpg`.

---

<p align="center">
  <img src="./docs/footer-banner.svg" alt="Tin Ting Footer — Team Frozen III" width="100%" />
</p>
