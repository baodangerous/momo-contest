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
  status.textContent = "Đang đọc text trên tab hiện tại...";

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) throw new Error("Không tìm thấy tab đang mở.");

    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => {
        const sel = window.getSelection()?.toString()?.trim();
        if (sel) return { text: sel, source: "selection" };

        const noiseRe =
          /^(thích|like|phản hồi|reply|chia sẻ|share|đã chỉnh sửa|edited|tác giả|author|fan cứng|top fan|quản trị viên|admin|người đóng góp|theo dõi|follow|xem thêm|see more|ẩn|hide|báo cáo|report|viết bình luận|write a comment|\d+\s*(giờ|phút|ngày|tuần|tháng|năm|h|m|d|w)|vừa xong|just now|\d+)$/i;

        const isFacebook = /facebook\.com$/i.test(window.location.hostname);
        if (isFacebook) {
          // Tìm các khối bình luận thực tế trên Facebook (hỗ trợ cả tiếng Việt & tiếng Anh)
          const commentNodes = Array.from(
            document.querySelectorAll(
              'div[role="article"][aria-label*="Bình luận" i], div[role="article"][aria-label*="Comment" i], ul li div[role="article"]'
            )
          );

          const extracted = [];
          const seen = new Set();

          for (const node of commentNodes) {
            // Bỏ qua bài viết gốc (chỉ lấy comment)
            if (node.querySelector('div[role="article"]')) continue;

            const textBlocks = Array.from(
              node.querySelectorAll('div[dir="auto"], span[dir="auto"]')
            )
              .map((el) => el.innerText.trim())
              .filter((t) => t.length >= 2 && !noiseRe.test(t));

            if (textBlocks.length === 0) continue;

            // Tên người bình luận thường là link đầu tiên hoặc span đầu tiên trong article
            const authorEl = node.querySelector('a[role="link"] span, a span[dir="auto"]');
            const author = authorEl ? authorEl.innerText.trim() : "";

            const body = textBlocks
              .filter((t) => t !== author)
              .filter((t, idx, arr) => arr.indexOf(t) === idx)
              .join(" ");

            if (!body || body.length < 2 || noiseRe.test(body)) continue;
            const line = author ? `${author}: ${body}` : body;
            if (!seen.has(line)) {
              seen.add(line);
              extracted.push(line);
            }
          }

          if (extracted.length > 0) {
            return { text: extracted.join("\n"), source: "fb_comments", count: extracted.length };
          }
          return { text: "", source: "fb_empty" };
        }

        return { text: document.body.innerText.slice(0, 4000), source: "body" };
      },
    });

    if (!result?.text) {
      throw new Error(
        "Chưa tìm thấy bình luận trên trang Facebook này. Hãy mở bài viết (hoặc bôi đen đoạn comment) rồi bấm lại."
      );
    }

    const { masked, p, u } = maskPII(String(result.text || ""));
    status.textContent = `Đã lọc ${result.count ? result.count + " bình luận, " : ""}ẩn danh ${p} SĐT & ${u} phòng. Đang gửi Tin Ting AI...`;

    const res = await fetch(`${baseUrl}/api/parse-order`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        gateType: "CONDO",
        postId: tab.url || "chrome-ext",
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

    status.textContent = `✓ Đã tạo ${data.orders.length} đơn mới (bỏ qua ${data.skippedDuplicates || 0} đơn trùng)! Mở ${baseUrl} để xem.`;
  } catch (err) {
    status.textContent = `Lỗi: ${err.message}`;
  } finally {
    btn.disabled = false;
  }
});

