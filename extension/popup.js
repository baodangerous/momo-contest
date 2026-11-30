const VN_PHONE_RE = /(?<!\d)(0[35789])([\s.-]?\d){8}(?!\d)/g;
const UNIT_RE =
  /\b(?:(?:tầng|tang|lầu|lau)\s*\d{1,2}\s*[-,]?\s*(?:phòng|phong|căn|can|p\.?)\s*\d{2,4}[A-Za-z]?|(?:phòng|phong|căn\s*hộ|căn|p\.)\s*\d{2,4}[A-Za-z]?)\b/gi;

function maskPII(text) {
  let p = 0;
  let u = 0;
  const masked = text
    .replace(VN_PHONE_RE, () => `[PHONE_MASKED_${++p}]`)
    .replace(UNIT_RE, () => `[UNIT_MASKED_${++u}]`);
  return { masked, p, u };
}

document.getElementById("syncBtn").addEventListener("click", async () => {
  const btn = document.getElementById("syncBtn");
  const status = document.getElementById("status");
  const baseUrl = document.getElementById("endpoint").value.replace(/\/$/, "");

  btn.disabled = true;
  status.textContent = "Đang đọc nội dung bài viết và bình luận trên tab hiện tại...";

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) throw new Error("Không tìm thấy tab đang mở.");

    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => {
        const sel = window.getSelection()?.toString()?.trim();
        if (sel) return { text: sel, postContent: "", source: "selection" };

        const noiseRe =
          /^(thích|like|phản hồi|reply|trả lời|chia sẻ|share|đã chỉnh sửa|edited|tác giả|author|fan cứng|top fan|quản trị viên|admin|người đóng góp|theo dõi|follow|xem thêm|see more|ẩn|hide|báo cáo|report|viết bình luận|write a comment|\d+\s*(giờ|phút|ngày|tuần|tháng|năm|h|m|d|w)|vừa xong|just now|\d+)$/i;

        const isFacebook = /facebook\.com$/i.test(window.location.hostname);
        if (isFacebook) {
          // 1) Đọc nội dung bài đăng gốc (thực đơn, giá, khu vực giao) để AI hiểu ngữ cảnh
          let postContent = "";
          const postMessageEl =
            document.querySelector('[data-ad-preview="message"]') ||
            document.querySelector('[data-ad-comet-preview="message"]');
          if (postMessageEl) {
            postContent = postMessageEl.innerText.trim().slice(0, 3500);
          } else {
            // Dự phòng: lấy article ngoài cùng (chứa các comment article bên trong)
            const outerArticle = Array.from(document.querySelectorAll('div[role="article"]')).find(
              (el) => Boolean(el.querySelector('div[role="article"]'))
            );
            if (outerArticle) {
              const blocks = Array.from(outerArticle.querySelectorAll('div[dir="auto"]'))
                .filter((el) => !el.closest('ul li div[role="article"]'))
                .map((el) => el.innerText.trim())
                .filter((t) => t.length >= 6 && !noiseRe.test(t));
              postContent = Array.from(new Set(blocks)).join("\n").slice(0, 3500);
            }
          }

          // 2) Đọc từng khối bình luận khách hàng trên Facebook
          const commentNodes = Array.from(
            document.querySelectorAll(
              'div[role="article"][aria-label*="Bình luận" i], div[role="article"][aria-label*="Comment" i], ul li div[role="article"]'
            )
          );

          const extracted = [];
          const seen = new Set();

          for (const node of commentNodes) {
            if (node.querySelector('div[role="article"]')) continue;

            const textBlocks = Array.from(
              node.querySelectorAll('div[dir="auto"], span[dir="auto"]')
            )
              .map((el) => el.innerText.trim())
              .filter((t) => t.length >= 2 && !noiseRe.test(t));

            if (textBlocks.length === 0) continue;

            const authorEl = node.querySelector('a[role="link"] span, a span[dir="auto"]');
            const author = authorEl ? authorEl.innerText.trim() : "";

            const body = textBlocks
              .filter((t) => t !== author)
              .filter((t, idx, arr) => arr.indexOf(t) === idx)
              .join(", ");

            if (!body || body.length < 2 || noiseRe.test(body)) continue;
            const line = author ? `${author}: ${body}` : body;
            if (!seen.has(line)) {
              seen.add(line);
              extracted.push(line);
            }
          }

          if (extracted.length > 0) {
            return {
              text: extracted.join("\n"),
              postContent,
              source: "fb_comments",
              count: extracted.length,
            };
          }
          return { text: "", postContent, source: "fb_empty" };
        }

        return { text: document.body.innerText.slice(0, 4000), postContent: "", source: "body" };
      },
    });

    if (!result?.text) {
      throw new Error(
        "Chưa tìm thấy bình luận trên trang Facebook này. Hãy mở bài viết (hoặc bôi đen đoạn comment) rồi bấm lại."
      );
    }

    const { masked, p, u } = maskPII(String(result.text || ""));
    const hasPostCtx = Boolean(result.postContent && result.postContent.length > 15);
    status.textContent = `Đã đọc ${hasPostCtx ? "ngữ cảnh bài đăng + " : ""}${result.count ? result.count + " bình luận, " : ""}che ${p} SĐT & ${u} phòng. Đang gửi AI...`;

    const res = await fetch(`${baseUrl}/api/parse-order`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        gateType: "CONDO",
        postId: tab.url || "chrome-ext",
        postContent: result.postContent || undefined,
        maskedText: masked,
        batch: {
          id: `ext-${Date.now()}`,
          label: `Chrome Extension (${new URL(tab.url || baseUrl).hostname})`,
          kind: "PASTE",
        },
      }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error(data.error || "API lỗi");

    const ctxCount = data.postContext?.menu?.length || 0;
    status.textContent = `✓ Đã tạo ${data.orders.length} đơn mới${ctxCount ? ` (hiểu ${ctxCount} món từ bài đăng)` : ""} · bỏ qua ${data.skippedDuplicates || 0} trùng! Mở ${baseUrl} để xem.`;
  } catch (err) {
    status.textContent = `Lỗi: ${err.message}`;
  } finally {
    btn.disabled = false;
  }
});
