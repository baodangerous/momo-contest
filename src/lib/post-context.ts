/**
 * Bộ tiền xử lý & hiểu ngữ cảnh bài đăng bán hàng (Two-Stage AI Context Engine).
 *
 * Giải quyết 3 vấn đề thực tế khi chủ quán dùng bài Facebook thật:
 * 1. Chủ quán copy-paste nguyên bài Facebook + bình luận vào 1 ô (nhiều dòng mỗi bình luận,
 *    kèm link markdown [#30k](...), [TênKhách](https://facebook.com/.../user/...), "·", "Trả lời", "Chia sẻ").
 * 2. Một bình luận đặt món thường chia nhiều dòng (dòng 1: món, dòng 2: địa chỉ, dòng 3: SĐT).
 *    Nếu tách theo \n sẽ vỡ đơn và biến dòng địa chỉ / "Trả lời" / thực đơn thành đơn rác.
 * 3. Mỗi bài viết bán một thực đơn khác hẳn nhau (bánh cuốn, phở trộn, bún mắm nêm, trà sữa, trái cây,
 *    đồng giá, khoảng giá 25k-30k, món chưa ghi giá, lưu ý chọn topping...).
 */

import { cleanPostContent, extractMenuFromPost } from "@/lib/merchant-agent";

export interface PostMenuEntry {
  name: string;
  aliases: string[];
  unitPrice: number;
  priceNote?: string;
  defaultUnit: string;
}

export interface PostContext {
  shopSummary: string;
  deliveryArea: string;
  deliveryHours?: string;
  paymentRule?: string;
  specialRules: string[];
  menu: PostMenuEntry[];
}

export interface PreprocessedOrderInput {
  /** Nội dung bài đăng bán hàng (do truyền riêng hoặc tự tách ra từ đoạn copy Facebook) */
  postContent: string;
  /** Danh sách bình luận đã gom gọn: mỗi phần tử là đúng 1 bình luận hoàn chỉnh của 1 khách */
  comments: string[];
  /** true nếu phát hiện & tự tách bài đăng + bình luận từ 1 khối copy-paste Facebook */
  autoSplit: boolean;
}

const FB_NOISE_LINE_RE =
  /^(?:·|•|-|thích|like|yêu thích|love|haha|wow|buồn|phẫn nộ|phản hồi|reply|trả lời|chia sẻ|share|đã chỉnh sửa|edited|tác giả|author|fan cứng|top fan|quản trị viên|admin|người kiểm duyệt|moderator|người đóng góp|người đóng góp nổi bật|người đóng góp hàng đầu|top contributor|thành viên mới|new member|người khởi tạo cuộc trò chuyện|conversation starter|chuyên gia nhóm|group expert|theo dõi|follow|xem thêm|see more|ẩn|hide|báo cáo|report|viết bình luận|write a comment|xem tất cả bình luận|xem thêm bình luận|view more comments|xem tất cả \d+ phản hồi|view all \d+ replies|phù hợp nhất|bình luận liên quan nhất|most relevant|tất cả bình luận|all comments|mới nhất|newest|vừa xong|just now|\d+\s*(?:giờ|phút|ngày|tuần|tháng|năm|h|m|d|w|giây|s)|\d+\s*(?:bình luận|lượt chia sẻ|lượt thích|phản hồi|comments|replies)|\d+)$/i;

const FB_COMMENT_END_RE = /^(?:trả lời|reply|chia sẻ|share|thích|like)$/i;

const FB_USER_LINK_RE =
  /^\[([^\]]{2,80})\]\(https?:\/\/(?:www\.|m\.)?facebook\.com\/(?:groups\/[^/]+\/user\/|profile\.php|people\/|[^)\s]+)\)/i;

const FB_HASHTAG_LINK_RE = /\[(#[^\]]+)\]\(https?:\/\/(?:www\.|m\.)?facebook\.com\/hashtag\/[^)]+\)/gi;

const PRICE_HINT_RE = /(?:#\s*)?\d{2,3}\s*k\b|\b\d{2,3}[.,]000\s*(?:đ|d|vnđ)?\b/i;

function stripMarkdownLinks(line: string): string {
  return line
    .replace(FB_HASHTAG_LINK_RE, "$1")
    .replace(/\[([^\]]+)\]\(https?:\/\/[^)]+\)/g, "$1")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function isPureHashtagLine(line: string): boolean {
  const cleaned = stripMarkdownLinks(line);
  if (!cleaned) return false;
  const tokens = cleaned.split(/\s+/).filter(Boolean);
  return tokens.length > 0 && tokens.every((t) => t.startsWith("#"));
}

/**
 * Tự động phát hiện và chuẩn hóa đầu vào:
 * - Nếu người dùng đã tách sẵn `explicitPostContent` và `rawInput` (chỉ gồm bình luận),
 *   vẫn gom các bình luận Facebook nhiều dòng thành 1 dòng/bình luận và bỏ chữ UI rác.
 * - Nếu người dùng copy nguyên cả bài đăng Facebook + bình luận dán chung vào 1 ô,
 *   tự động tách phần bài đăng (thực đơn, giá, giờ giao) ra `postContent` và gom từng bình luận khách vào `comments`.
 */
export function preprocessRawOrderInput(
  rawInput: string,
  explicitPostContent?: string
): PreprocessedOrderInput {
  const rawLines = rawInput
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((l) => l.trim());

  // 1) Gắn nhãn các dòng tên tác giả dạng markdown link Facebook: [Tên](https://facebook.com/.../user/...)
  const taggedLines: Array<{ type: "AUTHOR" | "TEXT"; text: string }> = [];
  for (const line of rawLines) {
    if (!line) continue;
    const authorMatch = line.match(FB_USER_LINK_RE);
    if (authorMatch && !authorMatch[1].startsWith("#")) {
      taggedLines.push({ type: "AUTHOR", text: authorMatch[1].trim() });
      const remainder = stripMarkdownLinks(line.slice(authorMatch[0].length));
      if (remainder && !FB_NOISE_LINE_RE.test(remainder)) {
        taggedLines.push({ type: "TEXT", text: remainder });
      }
      continue;
    }
    const cleaned = stripMarkdownLinks(line);
    if (!cleaned) continue;
    taggedLines.push({ type: "TEXT", text: cleaned });
  }

  // Trường hợp A: Có dấu hiệu block tác giả Facebook ([Author](facebook.com/.../user/...))
  const firstAuthorIdx = taggedLines.findIndex((l) => l.type === "AUTHOR");
  if (firstAuthorIdx >= 0) {
    const postLines = taggedLines
      .slice(0, firstAuthorIdx)
      .map((l) => l.text)
      .filter((t) => !FB_NOISE_LINE_RE.test(t));

    const comments: string[] = [];
    let currentAuthor = "";
    let currentParts: string[] = [];

    const flush = () => {
      const body = currentParts
        .filter((p) => p && !FB_NOISE_LINE_RE.test(p))
        .join(", ")
        .trim();
      if (body.length >= 2) {
        comments.push(currentAuthor ? `${currentAuthor}: ${body}` : body);
      }
      currentAuthor = "";
      currentParts = [];
    };

    for (let i = firstAuthorIdx; i < taggedLines.length; i++) {
      const entry = taggedLines[i];
      if (entry.type === "AUTHOR") {
        flush();
        currentAuthor = entry.text;
      } else if (!FB_NOISE_LINE_RE.test(entry.text)) {
        currentParts.push(entry.text);
      }
    }
    flush();

    const detectedPost = postLines.join("\n").trim();
    const finalPost = [explicitPostContent?.trim(), detectedPost]
      .filter(Boolean)
      .join("\n\n");

    return {
      postContent: finalPost,
      comments,
      autoSplit: !explicitPostContent?.trim() && detectedPost.length > 0,
    };
  }

  // Trường hợp B: Copy-paste Facebook dạng plain text (không có markdown link),
  // nhưng có khối "Trả lời" / "Chia sẻ" phân cách các bình luận nhiều dòng
  const textLines = taggedLines.map((l) => l.text);
  const commentEndCount = textLines.filter((l) => FB_COMMENT_END_RE.test(l)).length;
  if (commentEndCount >= 2) {
    // Tìm ranh giới kết thúc bài đăng: dòng hashtag cuối cùng hoặc dòng giá cuối trước block bình luận đầu tiên
    const firstEndIdx = textLines.findIndex((l) => FB_COMMENT_END_RE.test(l));
    let splitIdx = 0;

    if (!explicitPostContent?.trim()) {
      // Tìm dòng hashtag trước comment đầu tiên
      let lastHashtagIdx = -1;
      let lastMenuIdx = -1;
      for (let i = 0; i < firstEndIdx; i++) {
        if (isPureHashtagLine(textLines[i])) lastHashtagIdx = i;
        if (PRICE_HINT_RE.test(textLines[i])) lastMenuIdx = i;
      }
      if (lastHashtagIdx >= 0) {
        splitIdx = lastHashtagIdx + 1;
      } else if (lastMenuIdx >= 2 && firstEndIdx - lastMenuIdx >= 2) {
        splitIdx = lastMenuIdx + 1;
      }
    }

    const postLines = textLines
      .slice(0, splitIdx)
      .filter((t) => !FB_NOISE_LINE_RE.test(t));
    const tailLines = textLines.slice(splitIdx);

    const comments: string[] = [];
    let block: string[] = [];
    const flushBlock = () => {
      const cleanBlock = block.filter((l) => !FB_NOISE_LINE_RE.test(l));
      if (cleanBlock.length === 1) {
        comments.push(cleanBlock[0]);
      } else if (cleanBlock.length >= 2) {
        // Nếu dòng đầu ngắn như tên người (không chứa số lượng đặt hàng) -> coi là tên tác giả
        const first = cleanBlock[0];
        const looksLikeAuthor =
          first.length <= 42 &&
          !/^\d/.test(first) &&
          !/\b(phần|hộp|ly|bánh|phở|bún|mì|cơm|trà|giao|ship|rào|sảnh)\b/i.test(first);
        if (looksLikeAuthor) {
          comments.push(`${first}: ${cleanBlock.slice(1).join(", ")}`);
        } else {
          comments.push(cleanBlock.join(", "));
        }
      }
      block = [];
    };

    for (const line of tailLines) {
      if (FB_COMMENT_END_RE.test(line)) {
        if (block.length > 0) flushBlock();
      } else if (!FB_NOISE_LINE_RE.test(line)) {
        block.push(line);
      }
    }
    if (block.length > 0) flushBlock();

    const detectedPost = postLines.join("\n").trim();
    return {
      postContent: [explicitPostContent?.trim(), detectedPost]
        .filter(Boolean)
        .join("\n\n"),
      comments,
      autoSplit: !explicitPostContent?.trim() && detectedPost.length > 0,
    };
  }

  // Trường hợp C: Danh sách bình luận sạch (1 dòng / bình luận) hoặc dữ liệu đã chuẩn hóa từ Graph API
  const cleanComments = textLines.filter((l) => !FB_NOISE_LINE_RE.test(l));
  if (!explicitPostContent?.trim() && cleanComments.length >= 2) {
    const authorCommentRe = /^[^:]{2,36}:\s+\S/;
    const firstCommentIdx = cleanComments.findIndex((l) => authorCommentRe.test(l));
    if (firstCommentIdx > 0) {
      const headerLines = cleanComments.slice(0, firstCommentIdx);
      const hasMenuPrice = headerLines.some((l) => PRICE_HINT_RE.test(l));
      if (hasMenuPrice) {
        return {
          postContent: headerLines.join("\n").trim(),
          comments: cleanComments.slice(firstCommentIdx),
          autoSplit: true,
        };
      }
    }
  }
  return {
    postContent: explicitPostContent?.trim() ?? "",
    comments: cleanComments,
    autoSplit: false,
  };
}

/**
 * Tạo prompt Stage 1 cho AI: đọc và hiểu sâu ngữ cảnh + thực đơn + quy tắc bán hàng
 * của MỘT bài đăng bất kỳ (đồng giá, biến thể, khoảng giá, giờ giao, khu vực, yêu cầu ghi chú).
 */
export function buildPostContextPrompt(postContent: string): string {
  const cleaned = cleanPostContent(postContent).slice(0, 3500);
  return `Bạn là chuyên gia phân tích bài đăng bán hàng trực tuyến tại Việt Nam (Facebook Fanpage, Nhóm cư dân, KTX, Zalo).
Hãy đọc kỹ nội dung bài đăng bên dưới và rút trích đầy đủ ngữ cảnh & bảng thực đơn/giá thành JSON để bước sau bóc tách bình luận đặt hàng của khách thật chính xác.

Yêu cầu bắt buộc:
1. Hiểu đúng cấu trúc thực đơn thực tế của bài đăng:
   - Nếu có nhóm "đồng giá" (VD: "Bánh Cuốn/ướt/Hỏi các loại – đồng giá 25k: Lòng gà, Heo quay, Thịt xiên, Full topping"), hãy liệt kê rõ từng món/nhóm với đúng unitPrice = 25000 và đưa các cách gọi tương đương vào "aliases" (VD: "bánh cuốn thịt nướng", "bánh ướt thịt xiên", "bánh hỏi heo quay").
   - Nếu món có ghi khoảng giá (VD: "Bún mắm nêm mix 25k-30k"), đặt unitPrice = 25000 (giá thấp nhất) và ghi rõ priceNote = "25k-30k tùy topping".
   - Nếu món KHÔNG ghi giá trong bài (VD: "Bánh dày kẹp chả - 1 cái / 2 cái"), đặt unitPrice = 0 và priceNote = "Bài đăng chưa ghi giá".
   - Giữ đúng các quy tắc đặc biệt của quán vào "specialRules" (VD: "Bún đặc biệt 35k: khách cần note có tôm hay không tôm", "Không CK qua Zalo người lạ").
2. Không bịa thêm món không có trong bài đăng.
3. Trả về DUY NHẤT 1 JSON object đúng schema sau (không kèm giải thích):
{
  "shopSummary": "Tóm tắt ngắn loại đồ bán (VD: Bánh cuốn, phở trộn, bún & mì trộn)",
  "deliveryArea": "Khu vực giao hàng chính (VD: Rào Khu A & quanh Làng ĐH)",
  "deliveryHours": "Khung giờ bán/giao nếu có (VD: 7h-13h)",
  "paymentRule": "Lưu ý thanh toán nếu có",
  "specialRules": ["Quy tắc 1", "Quy tắc 2"],
  "menu": [
    {
      "name": "Tên món chuẩn",
      "aliases": ["cách gọi tắt / biến thể 1", "biến thể 2"],
      "unitPrice": 25000,
      "priceNote": "ghi chú giá nếu có",
      "defaultUnit": "phần"
    }
  ]
}

NỘI DUNG BÀI ĐĂNG BÁN HÀNG:
"""
${cleaned}
"""`;
}

/**
 * Fallback rút trích PostContext bằng quy tắc (khi AI không khả dụng), vẫn dùng được
 * cho bước bóc đơn mà không làm rơi về thực đơn Cơm Tấm mẫu.
 */
export function buildFallbackPostContext(postContent: string): PostContext {
  const cleaned = cleanPostContent(postContent);
  const firstLine = cleaned.split("\n")[0]?.trim() || "Bài đăng bán hàng";
  const extracted = extractMenuFromPost(cleaned);
  const hoursMatch = cleaned.match(/\b(\d{1,2}h\d{0,2}\s*[-–]\s*\d{1,2}h\d{0,2})\b/i);

  return {
    shopSummary: firstLine.slice(0, 90),
    deliveryArea: /khu\s*a|làng\s*đh|ktx/i.test(cleaned)
      ? "KTX / Làng ĐH"
      : "Theo bài đăng",
    deliveryHours: hoursMatch?.[1],
    specialRules: [],
    menu: extracted.map((m) => ({
      name: m.name,
      aliases: m.keywords,
      unitPrice: m.unitPrice,
      defaultUnit: m.defaultUnit,
    })),
  };
}

/**
 * Chuẩn hóa kết quả JSON Stage 1 từ AI thành PostContext an toàn, không lỗi kiểu.
 */
export function normalizePostContext(
  raw: unknown,
  fallbackPostContent: string
): PostContext {
  const fallback = buildFallbackPostContext(fallbackPostContent);
  if (!raw || typeof raw !== "object") return fallback;
  const obj = raw as Record<string, unknown>;

  const rawMenu = Array.isArray(obj.menu) ? obj.menu : [];
  const menu: PostMenuEntry[] = rawMenu
    .filter((m): m is Record<string, unknown> => Boolean(m) && typeof m === "object")
    .map((m) => {
      const name = String(m.name ?? "").trim();
      const price = Number(m.unitPrice);
      const aliases = Array.isArray(m.aliases)
        ? m.aliases.map((a) => String(a).trim()).filter(Boolean)
        : [];
      return {
        name,
        aliases,
        unitPrice: Number.isFinite(price) && price >= 0 ? Math.round(price) : 0,
        priceNote: m.priceNote ? String(m.priceNote).trim() : undefined,
        defaultUnit: String(m.defaultUnit || "phần").trim(),
      };
    })
    .filter((m) => m.name.length >= 2);

  return {
    shopSummary: String(obj.shopSummary || fallback.shopSummary).trim(),
    deliveryArea: String(obj.deliveryArea || fallback.deliveryArea).trim(),
    deliveryHours: obj.deliveryHours
      ? String(obj.deliveryHours).trim()
      : fallback.deliveryHours,
    paymentRule: obj.paymentRule ? String(obj.paymentRule).trim() : undefined,
    specialRules: Array.isArray(obj.specialRules)
      ? obj.specialRules.map((s) => String(s).trim()).filter(Boolean)
      : [],
    menu: menu.length > 0 ? menu : fallback.menu,
  };
}

/**
 * Tạo prompt Stage 2 cho AI: bóc tách đơn hàng dựa trên PostContext đã hiểu ở Stage 1
 * + văn bản bài đăng gốc (nếu có) + danh sách bình luận đã gom chuẩn 1 khách/dòng.
 */
export function buildContextAwareOrderPrompt(params: {
  postContext?: PostContext;
  postContent?: string;
  comments: string[];
  hasImage?: boolean;
  fallbackProfileHint?: string;
}): string {
  const { postContext, postContent, comments, hasImage, fallbackProfileHint } = params;
  const imageRule = hasImage
    ? `\n7. Đầu vào có ảnh chụp màn hình: với mỗi đơn, trả thêm "sourceBox": [ymin, xmin, ymax, xmax] chuẩn hóa 0–1000.`
    : "";
  const boxField = hasImage ? `,"sourceBox":[120,40,210,960]` : "";

  let contextBlock: string;
  if (postContext && postContext.menu.length > 0) {
    const menuLines = postContext.menu
      .map((m) => {
        const priceStr =
          m.unitPrice > 0 ? `${m.unitPrice.toLocaleString("vi-VN")}đ` : "CHƯA GHI GIÁ (0đ)";
        const aliasStr = m.aliases.length > 0 ? ` | cách gọi khác: ${m.aliases.join(", ")}` : "";
        const noteStr = m.priceNote ? ` (${m.priceNote})` : "";
        return `- ${m.name}: ${priceStr} / ${m.defaultUnit}${noteStr}${aliasStr}`;
      })
      .join("\n");
    const rulesStr =
      postContext.specialRules.length > 0
        ? `\nQuy tắc / lưu ý của bài đăng:\n${postContext.specialRules.map((r) => `• ${r}`).join("\n")}`
        : "";
    contextBlock = `NGỮ CẢNH BÀI ĐĂNG BÁN HÀNG ĐÃ PHÂN TÍCH (BẮT BUỘC DÙNG LÀM CHUẨN):
- Quán bán: ${postContext.shopSummary}
- Khu vực giao: ${postContext.deliveryArea}${postContext.deliveryHours ? ` (${postContext.deliveryHours})` : ""}${postContext.paymentRule ? `\n- Thanh toán: ${postContext.paymentRule}` : ""}${rulesStr}
- Thực đơn & đơn giá chính thức của bài đăng:
${menuLines}`;
  } else if (postContent?.trim()) {
    contextBlock = `NỘI DUNG BÀI ĐĂNG BÁN HÀNG THẬT (BẮT BUỘC dùng đúng tên món và giá trong bài này):
"""
${cleanPostContent(postContent).slice(0, 2600)}
"""`;
  } else {
    contextBlock = `CHƯA CÓ NỘI DUNG BÀI ĐĂNG GỐC (${fallbackProfileHint ?? "Đồ ăn / Đồ uống / Gom hàng"}).
Lưu ý: TUYỆT ĐỐI giữ nguyên tên món thực tế khách ghi trong bình luận (VD: "Bánh cuốn thịt nướng", "Phở trộn chả giò"), KHÔNG tự ý đổi sang "Sườn bì chả" hay món mẫu khác. Nếu bình luận không nêu giá và không rõ giá chắc chắn thì đặt unitPrice: 0, confidence: 0.65 và note "Chưa rõ giá".`;
  }

  const numberedComments = comments.map((c, i) => `${i + 1}. ${c}`).join("\n");

  return `Bạn là AI chuyên đọc hiểu ngữ cảnh bài đăng bán hàng và bóc tách đơn hàng từ bình luận khách hàng tại Việt Nam.

${contextBlock}

QUY TẮC BÓC TÁCH NGHIÊM NGẶT:
1. PHÂN BIỆT ĐƠN THẬT VS BÌNH LUẬN KHÔNG PHẢI ĐƠN:
   - CHỈ tạo đơn cho bình luận khách THỰC SỰ ĐẶT HÀNG.
   - BỎ QUA hoàn toàn: câu hỏi giá/ship/còn hàng không ("còn không chị?", "ship khu B nhiêu?"), lời khen ("ngon quá", "ủng hộ quán"), tag bạn bè, câu "inbox/ib", câu trả lời của chủ quán, chữ giao diện Facebook ("Trả lời", "Chia sẻ", "Thích"), hoặc chính dòng thực đơn của bài đăng.
   - Nếu KHÔNG có bình luận nào đặt món, trả về mảng rỗng [].
2. HIỂU NGỮ CẢNH & ÁP ĐÚNG MÓN + GIÁ TỪ BÀI ĐĂNG:
   - Khớp cách viết tắt/đời thường của khách với đúng món trong thực đơn ở trên:
     * "1p" = 1 phần; "2c" = 2 cái; "1b" = 1 bịch/bó; "nửa ký" = 0.5 kg; "1 chục" = 10 quả/cái.
     * Khách gọi biến thể nằm trong nhóm đồng giá (VD: "bánh cuốn thịt nướng" thuộc nhóm "Bánh cuốn/ướt/hỏi các loại đồng giá 25k") → giữ tên món rõ cho bếp làm ("Bánh cuốn thịt nướng") và áp đúng đơn giá 25000!
     * Khách chọn topping riêng (VD: "1p phở trộn chả giò + thịt nướng, nhiều sốt") → khớp "Phở trộn topping tuỳ ý" giá 30000, ghi rõ topping & yêu cầu vào note ("chả giò + thịt nướng, nhiều sốt")!
     * Nếu món thuộc khoảng giá (VD: 25k-30k) hoặc chưa có giá trong bài (0đ) hoặc thiếu lựa chọn quán yêu cầu (VD: bún đặc biệt chưa ghi có tôm hay không tôm) → đặt confidence <= 0.72 và ghi rõ lý do ngắn trong note để chủ quán kiểm tra.
3. KHÔNG BAO GIỜ BỊA MÓN HOẶC BỊA ĐỊA CHỈ:
   - Các token [PHONE_MASKED_*] và [UNIT_MASKED_*] là SĐT/số phòng đã che — KHÔNG lặp vào tên món hay địa điểm công khai.
   - Lấy ĐÚNG điểm nhận công khai khách viết (VD: "122/160 nhà trọ Bảo Ngọc, khu phố Tân Lập", "Rào A2", "Hàng rào Khu A", "Sảnh S2"). Nếu khách không ghi điểm nhận thì để "Điểm giao chung" (KHÔNG tự bịa "Sảnh S2").
4. GIỜ GIAO & GHI CHÚ:
   - Nếu khách ghi giờ giao (VD: "giao 7h30 ạ", "trước 11h45"), trả thêm "deliveryTime": "07:30" (định dạng HH:MM 24h) và giữ trong note nếu cần.
   - Mọi yêu cầu riêng (nhiều sốt, ít cơm, không hành, không tôm, ít đá, size L...) đưa vào "note" của đúng món đó.
5. TÊN KHÁCH HÀNG ("customerAlias"): lấy đúng tên trước dấu ":" nếu có; không có thì đặt "Khách 1", "Khách 2"...
6. NGUYÊN VĂN ("rawComment"): giữ nguyên văn bình luận của khách đó (bao gồm các token [*_MASKED_*]) để đối chiếu.${imageRule}

Trả về JSON array chuẩn:
[{"customerAlias":"Tên khách","buildingOrTable":"Điểm nhận công khai","deliveryTime":"07:30","rawComment":"Nguyên văn bình luận","items":[{"name":"Tên món rõ cho bếp","qty":1,"unit":"phần","unitPrice":25000,"note":"topping / yêu cầu riêng","confidence":0.95}]${boxField}}]

DANH SÁCH BÌNH LUẬN KHÁCH HÀNG (${comments.length} bình luận):
${numberedComments}`;
}
