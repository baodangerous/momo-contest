const DEFAULT_ENDPOINT = "https://momo-tin-ting.vercel.app";

const endpointInput = document.getElementById("endpoint");
const syncBtn = document.getElementById("syncBtn");
const rescanAllBtn = document.getElementById("rescanAllBtn");
const openAppBtn = document.getElementById("openAppBtn");
const watchToggle = document.getElementById("watchToggle");
const skipAuthorInput = document.getElementById("skipAuthor");
const autoExpandInput = document.getElementById("autoExpand");
const sourceBadge = document.getElementById("sourceBadge");
const sourceName = document.getElementById("sourceName");
const sourceMeta = document.getElementById("sourceMeta");
const statusBox = document.getElementById("status");
const presetButtons = Array.from(document.querySelectorAll(".preset"));

let activeTab = null;
let isFacebookTab = false;

function setStatus(message, kind = "info") {
  statusBox.textContent = message;
  statusBox.className = `show ${kind === "ok" ? "ok" : kind === "err" ? "err" : ""}`;
}

function updatePresetHighlight(val) {
  const clean = (val || "").replace(/\/$/, "");
  for (const btn of presetButtons) {
    btn.classList.toggle("active", btn.dataset.url === clean);
  }
}

async function saveSettings() {
  const clean = (endpointInput.value || DEFAULT_ENDPOINT).trim().replace(/\/$/, "");
  updatePresetHighlight(clean);
  await chrome.storage.local.set({
    tinting_endpoint: clean,
    tinting_skip_author: skipAuthorInput.checked,
    tinting_auto_expand: autoExpandInput.checked,
  });
}

async function ensureFbWatcher(tabId) {
  try {
    return await chrome.tabs.sendMessage(tabId, { type: "GET_FB_STATUS" });
  } catch {
    // Tiêm fb-watcher.js nếu tab Facebook mở sẵn trước khi cài extension
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ["fb-watcher.js"],
    });
    await new Promise((r) => setTimeout(r, 200));
    return chrome.tabs.sendMessage(tabId, { type: "GET_FB_STATUS" });
  }
}

async function refreshTabStatus() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  activeTab = tab || null;

  if (!tab?.id || !tab.url) {
    sourceBadge.textContent = "Chưa có tab hợp lệ";
    sourceName.textContent = "Không đọc được tab hiện tại";
    syncBtn.disabled = true;
    watchToggle.disabled = true;
    return;
  }

  let hostname = "";
  try {
    hostname = new URL(tab.url).hostname;
  } catch {}
  isFacebookTab = /facebook\.com$/i.test(hostname);

  if (!isFacebookTab) {
    sourceBadge.textContent = "Tab ngoài Facebook";
    sourceBadge.className = "context-badge";
    sourceName.textContent = tab.title || hostname || "Trang web hiện tại";
    sourceMeta.textContent =
      "Hãy mở một bài bán hàng trên Group Facebook hoặc Fanpage (hoặc bôi đen đoạn comment rồi bấm Quét).";
    watchToggle.disabled = true;
    rescanAllBtn.disabled = true;
    return;
  }

  try {
    const info = await ensureFbWatcher(tab.id);
    if (!info?.ok) throw new Error("Không kết nối được với tab Facebook.");

    watchToggle.disabled = false;
    watchToggle.checked = Boolean(info.watchActive);
    sourceBadge.textContent =
      info.sourceType === "GROUP"
        ? "Group Facebook"
        : info.sourceType === "PROFILE"
          ? "Trang cá nhân"
          : "Facebook Fanpage";
    sourceBadge.className = `context-badge ${info.sourceType === "GROUP" ? "group" : ""}`;
    sourceName.textContent = info.sourceName || "Bài viết Facebook";
    sourceMeta.textContent = [
      info.hasPostContent ? "✓ Đã đọc nội dung bài/menu" : "Chưa thấy nội dung bài gốc (hãy mở hẳn bài viết)",
      `${info.visibleComments} bình luận hiển thị`,
      info.syncedComments > 0 ? `đã quét ${info.syncedComments}` : "",
      info.hasSelection ? "đang bôi đen văn bản" : "",
    ]
      .filter(Boolean)
      .join(" · ");
  } catch (err) {
    sourceBadge.textContent = "Cần tải lại tab Facebook";
    sourceName.textContent = "Chưa gắn được bộ đọc Facebook";
    sourceMeta.textContent = err instanceof Error ? err.message : String(err);
  }
}

async function triggerScan({ forceAll = false } = {}) {
  if (!activeTab?.id) return;
  await saveSettings();
  const endpoint = (endpointInput.value || DEFAULT_ENDPOINT).trim().replace(/\/$/, "");

  syncBtn.disabled = true;
  rescanAllBtn.disabled = true;
  setStatus(
    isFacebookTab
      ? "Đang đọc bài viết & bình luận trên Facebook, che SĐT/phòng và đẩy sang Tin Ting AI..."
      : "Đang đọc văn bản trên tab hiện tại..."
  );

  try {
    let result;
    if (isFacebookTab) {
      await ensureFbWatcher(activeTab.id);
      result = await chrome.tabs.sendMessage(activeTab.id, {
        type: "SCAN_NOW",
        endpoint,
        forceAll,
        useSelection: true,
        skipAuthorReplies: skipAuthorInput.checked,
        autoExpandPost: autoExpandInput.checked,
        focusAppTab: false,
      });
    } else {
      // Hỗ trợ bôi đen comment trên Zalo Web hoặc trang bất kỳ
      const [{ result: text }] = await chrome.scripting.executeScript({
        target: { tabId: activeTab.id },
        func: () =>
          window.getSelection()?.toString()?.trim() || document.body.innerText.slice(0, 4000),
      });
      if (!text) throw new Error("Chưa có văn bản để bóc đơn.");
      const lines = text
        .split(/\n+/)
        .map((l) => l.trim())
        .filter((l) => l.length >= 2);
      result = await chrome.runtime.sendMessage({
        type: "SYNC_FROM_FACEBOOK",
        endpoint,
        openTabIfMissing: true,
        payload: {
          sourceType: "GROUP",
          sourceName: activeTab.title || "Tab trình duyệt",
          postId: `ext-${Date.now()}`,
          postUrl: activeTab.url,
          postContent: "",
          comments: lines.map((l, idx) => ({
            id: `web-${Date.now()}-${idx}`,
            author: "",
            text: l,
            createdAt: new Date().toISOString(),
          })),
          totalVisibleComments: lines.length,
          forceAll: true,
        },
      });
    }

    if (!result?.ok) {
      throw new Error(result?.error || "Không đồng bộ được sang Tin Ting.");
    }

    if (result.postImported && (result.newComments || 0) === 0) {
      setStatus(
        `✓ Đã import bài ${result.sourceName || "Facebook"} sang Tin Ting — bật "Theo dõi Real-Time" để tự lên đơn ngay khi có bình luận mới!`,
        "ok"
      );
    } else if (result.noNewComments) {
      setStatus(
        `Chưa có bình luận mới (${result.totalVisibleComments || 0} bình luận đã quét trước đó). Bấm "Quét lại toàn bộ" nếu muốn đọc lại.`,
        "info"
      );
    } else if (result.queued) {
      setStatus(result.message || `Đã mở ${endpoint} và tự động đẩy đơn vào Bếp AI!`, "ok");
    } else {
      const parts = [
        `✓ Tạo ${result.createdOrders || 0} đơn mới từ ${result.sourceName || "Facebook"}`,
      ];
      if (result.menuCount > 0) parts.push(`hiểu ${result.menuCount} món từ bài đăng`);
      if ((result.maskedPhones || 0) + (result.maskedRooms || 0) > 0) {
        parts.push(`đã che ${result.maskedPhones || 0} SĐT & ${result.maskedRooms || 0} phòng`);
      }
      if (result.skippedDuplicates > 0) parts.push(`bỏ qua ${result.skippedDuplicates} trùng`);
      setStatus(`${parts.join(" · ")}. Đơn đã ghim trên Bản đồ & Bếp!`, "ok");
    }

    await refreshTabStatus();
  } catch (err) {
    setStatus(`Lỗi: ${err instanceof Error ? err.message : String(err)}`, "err");
  } finally {
    syncBtn.disabled = false;
    rescanAllBtn.disabled = !isFacebookTab;
  }
}

presetButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    endpointInput.value = btn.dataset.url || DEFAULT_ENDPOINT;
    void saveSettings();
  });
});

endpointInput.addEventListener("change", () => void saveSettings());
skipAuthorInput.addEventListener("change", () => void saveSettings());
autoExpandInput.addEventListener("change", () => void saveSettings());

syncBtn.addEventListener("click", () => void triggerScan({ forceAll: false }));
rescanAllBtn.addEventListener("click", () => void triggerScan({ forceAll: true }));

openAppBtn.addEventListener("click", async () => {
  await saveSettings();
  const endpoint = (endpointInput.value || DEFAULT_ENDPOINT).trim().replace(/\/$/, "");
  await chrome.runtime.sendMessage({ type: "OPEN_TINTING_APP", endpoint });
});

watchToggle.addEventListener("change", async () => {
  if (!activeTab?.id || !isFacebookTab) return;
  await saveSettings();
  const endpoint = (endpointInput.value || DEFAULT_ENDPOINT).trim().replace(/\/$/, "");
  try {
    await ensureFbWatcher(activeTab.id);
    const res = await chrome.tabs.sendMessage(activeTab.id, {
      type: "SET_WATCH",
      active: watchToggle.checked,
      endpoint,
      skipAuthorReplies: skipAuthorInput.checked,
      autoExpandPost: autoExpandInput.checked,
    });
    if (res?.watchActive) {
      setStatus(
        "✓ Đã bật theo dõi Group Real-Time (tự quét mỗi 15s + bắt bình luận mới ngay lập tức)!",
        "ok"
      );
    } else {
      setStatus("Đã tắt theo dõi real-time trên tab này.", "info");
    }
  } catch (err) {
    watchToggle.checked = !watchToggle.checked;
    setStatus(`Lỗi: ${err instanceof Error ? err.message : String(err)}`, "err");
  }
});

(async () => {
  try {
    const saved = await chrome.storage.local.get([
      "tinting_endpoint",
      "tinting_skip_author",
      "tinting_auto_expand",
    ]);
    if (saved.tinting_endpoint) endpointInput.value = saved.tinting_endpoint;
    if (typeof saved.tinting_skip_author === "boolean") {
      skipAuthorInput.checked = saved.tinting_skip_author;
    }
    if (typeof saved.tinting_auto_expand === "boolean") {
      autoExpandInput.checked = saved.tinting_auto_expand;
    }
  } catch {}
  updatePresetHighlight(endpointInput.value);
  await refreshTabStatus();
})();
