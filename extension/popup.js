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
        return sel || document.body.innerText.slice(0, 6000);
      },
    });

    const { masked, p, u } = maskPII(String(result || ""));
    status.textContent = `Đã ẩn danh ${p} SĐT & ${u} phòng. Đang gửi Tin Ting AI...`;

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

