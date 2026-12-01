/**
 * Tin Ting Extension v2.0 — Background Service Worker
 * - Điều phối dữ liệu từ tab Facebook Group/Fanpage về đúng tab Tin Ting Web App đang mở.
 * - Nếu chưa mở tab Tin Ting, tự động lưu vào hàng đợi + mở tab mới và đẩy đơn ngay khi trang sẵn sàng.
 * - Hỗ trợ dự phòng gọi trực tiếp /api/parse-order nếu tab bridge không phản hồi.
 */

const DEFAULT_ENDPOINT = "https://momo-tin-ting.vercel.app";
const PENDING_KEY = "tinting_pending_syncs";

const VN_PHONE_RE = /(?<!\d)(0[35789])([\s.-]?\d){8}(?!\d)/g;
const UNIT_RE =
  /\b(?:(?:tầng|tang|lầu|lau)\s*\d{1,2}\s*[-,]?\s*(?:phòng|phong|căn|can|p\.?)\s*\d{2,4}[A-Za-z]?|(?:phòng|phong|căn\s*hộ|can\s*ho|căn|can|p\.)\s*\d{2,4}(?:\.\d{1,2})?[A-Za-z]?|\bP\d{3,4}[A-Za-z]?|[A-Z]{1,2}\d?(?:\.\d{2})?[.-]\d{3,4}[A-Za-z]?|(?:hẻm|hem|số\s*nhà|so\s*nha)\s*\d+[A-Za-z]?(?:\/\d+[A-Za-z]?)*)\b/gi;

function maskPIIFallback(text) {
  let phoneCount = 0;
  let roomCount = 0;
  const masked = String(text || "")
    .replace(VN_PHONE_RE, () => `[PHONE_MASKED_${++phoneCount}]`)
    .replace(UNIT_RE, () => `[UNIT_MASKED_${++roomCount}]`);
  return { masked, phoneCount, roomCount };
}

async function getSavedEndpoint() {
  try {
    const data = await chrome.storage.local.get("tinting_endpoint");
    return (data.tinting_endpoint || DEFAULT_ENDPOINT).replace(/\/$/, "");
  } catch {
    return DEFAULT_ENDPOINT;
  }
}

async function findTinTingTab(endpoint) {
  let targetOrigin = "";
  try {
    targetOrigin = new URL(endpoint).origin;
  } catch {
    targetOrigin = DEFAULT_ENDPOINT;
  }

  const allTabs = await chrome.tabs.query({});
  const exact = allTabs.find((t) => t.url && t.url.startsWith(targetOrigin));
  if (exact) return exact;

  // Dự phòng tìm bất kỳ tab Tin Ting đang mở trên localhost hoặc vercel
  return (
    allTabs.find(
      (t) =>
        t.url &&
        (t.url.startsWith("https://momo-tin-ting.vercel.app") ||
          t.url.startsWith("http://localhost:3000"))
    ) || null
  );
}

async function deliverToTab(tabId, payload) {
  try {
    const response = await chrome.tabs.sendMessage(tabId, {
      type: "DELIVER_GROUP_SYNC",
      payload,
    });
    if (response) return response;
  } catch {
    // Bridge có thể chưa nạp (tab mở trước khi cài extension) -> tiêm bridge.js rồi thử lại 1 lần
    try {
      await chrome.scripting.executeScript({
        target: { tabId },
        files: ["bridge.js"],
      });
      await new Promise((r) => setTimeout(r, 350));
      const retry = await chrome.tabs.sendMessage(tabId, {
        type: "DELIVER_GROUP_SYNC",
        payload,
      });
      if (retry) return retry;
    } catch {
      return null;
    }
  }
  return null;
}

async function fallbackDirectApi(endpoint, payload) {
  const rawLines = (payload.comments || []).map((c) =>
    c.author ? `${c.author}: ${c.text}` : c.text
  );
  const { masked, phoneCount, roomCount } = maskPIIFallback(rawLines.join("\n"));

  const res = await fetch(`${endpoint}/api/parse-order`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      gateType: "CONDO",
      postId: `social-${payload.postId}`,
      postContent: payload.postContent || undefined,
      maskedText: masked,
      batch: {
        id: `social-${payload.postId}`,
        label: `${payload.sourceName} · ${(payload.postContent || "Group Facebook").split("\n")[0].slice(0, 28)}`,
        kind: "POST",
      },
    }),
  });
  const data = await res.json();
  if (!res.ok || !data.ok) {
    throw new Error(data.error || "Không gọi được Tin Ting API");
  }
  return {
    ok: true,
    via: "direct_api",
    createdOrders: Array.isArray(data.orders) ? data.orders.length : 0,
    newComments: rawLines.length,
    skippedDuplicates: Number(data.skippedDuplicates || 0),
    menuCount: data.postContext?.menu?.length || 0,
    maskedPhones: phoneCount,
    maskedRooms: roomCount,
  };
}

async function enqueuePending(payload) {
  const data = await chrome.storage.local.get(PENDING_KEY);
  const queue = Array.isArray(data[PENDING_KEY]) ? data[PENDING_KEY] : [];
  queue.push({ payload, queuedAt: Date.now() });
  await chrome.storage.local.set({ [PENDING_KEY]: queue.slice(-5) });
}

async function flushPendingToTab(tabId) {
  const data = await chrome.storage.local.get(PENDING_KEY);
  const queue = Array.isArray(data[PENDING_KEY]) ? data[PENDING_KEY] : [];
  if (queue.length === 0) return;

  await chrome.storage.local.set({ [PENDING_KEY]: [] });
  for (const item of queue) {
    // Bỏ qua item quá cũ (> 5 phút)
    if (Date.now() - item.queuedAt > 5 * 60 * 1000) continue;
    await deliverToTab(tabId, item.payload);
  }
}

async function syncPayloadToApp(payload, options = {}) {
  const endpoint = (options.endpoint || (await getSavedEndpoint())).replace(/\/$/, "");
  const existingTab = await findTinTingTab(endpoint);

  if (existingTab?.id) {
    const res = await deliverToTab(existingTab.id, payload);
    if (res?.ok) {
      if (options.focusAppTab) {
        chrome.tabs.update(existingTab.id, { active: true }).catch(() => {});
      }
      return { ...res, via: "tab_bridge", tabId: existingTab.id };
    }
  }

  // Nếu chưa mở tab Tin Ting và được phép mở tab: xếp vào hàng đợi + mở tab Tin Ting để tự đồng bộ!
  if (options.openTabIfMissing !== false) {
    await enqueuePending(payload);
    const created = await chrome.tabs.create({
      url: endpoint,
      active: Boolean(options.focusAppTab),
    });
    return {
      ok: true,
      queued: true,
      via: "opened_tab",
      tabId: created.id,
      createdOrders: 0,
      newComments: (payload.comments || []).length,
      message: `Đã mở ${endpoint} và đang tự động đẩy ${(payload.comments || []).length} bình luận vào Bếp AI...`,
    };
  }

  // Dự phòng cuối cùng: gọi trực tiếp API
  return fallbackDirectApi(endpoint, payload);
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "BRIDGE_READY" && sender.tab?.id) {
    // Chờ nhẹ 600ms để React hydrate listener trước khi xả hàng đợi
    setTimeout(() => {
      flushPendingToTab(sender.tab.id).catch(() => {});
    }, 600);
    sendResponse({ ok: true });
    return false;
  }

  if (message?.type === "OPEN_TINTING_APP") {
    (async () => {
      const endpoint = (message.endpoint || (await getSavedEndpoint())).replace(/\/$/, "");
      const existing = await findTinTingTab(endpoint);
      if (existing?.id) {
        await chrome.tabs.update(existing.id, { active: true });
        if (existing.windowId) {
          await chrome.windows.update(existing.windowId, { focused: true }).catch(() => {});
        }
      } else {
        await chrome.tabs.create({ url: endpoint, active: true });
      }
      sendResponse({ ok: true });
    })().catch((err) => sendResponse({ ok: false, error: String(err) }));
    return true;
  }

  if (message?.type === "SYNC_FROM_FACEBOOK") {
    syncPayloadToApp(message.payload, {
      endpoint: message.endpoint,
      openTabIfMissing: message.openTabIfMissing !== false,
      focusAppTab: Boolean(message.focusAppTab),
    })
      .then((result) => sendResponse(result))
      .catch((err) =>
        sendResponse({ ok: false, error: err instanceof Error ? err.message : String(err) })
      );
    return true;
  }

  return false;
});
