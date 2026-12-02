/**
 * Tin Ting Web App Bridge (Content Script chạy trên momo-tin-ting.vercel.app & localhost:3000)
 * - Gắn dấu hiệu để Web App biết Extension v2.0 đã cài đặt.
 * - Nhận dữ liệu bài viết + bình luận Group/Fanpage từ background.js và chuyển thẳng vào
 *   tab Tin Ting đang mở để che PII cục bộ, gọi AI bóc đơn bằng đúng phiên đăng nhập của người bán,
 *   và ghim ngay lên Bản đồ 3D + Bếp + Báo cáo.
 */
(function () {
  const EXT_VERSION = "2.0.1";

  function announceReady() {
    document.documentElement.dataset.tintingExtension = EXT_VERSION;
    window.postMessage(
      {
        type: "TINTING_EXTENSION_READY",
        version: EXT_VERSION,
      },
      window.location.origin
    );
  }

  announceReady();

  // Trả lời ping từ React khi trang hydrate xong
  window.addEventListener("message", (event) => {
    if (event.source !== window || event.origin !== window.location.origin) return;
    if (event.data?.type === "TINTING_EXTENSION_PING") {
      announceReady();
    }
  });

  // Báo cho background.js biết tab Tin Ting đã sẵn sàng nhận hàng đợi (nếu có)
  chrome.runtime.sendMessage({ type: "BRIDGE_READY", origin: window.location.origin }).catch(() => {});

  const pendingResponses = new Map();

  window.addEventListener("message", (event) => {
    if (event.source !== window || event.origin !== window.location.origin) return;
    const msg = event.data;
    if (msg?.type === "TINTING_EXTENSION_SYNC_RESULT" && msg.requestId) {
      const resolver = pendingResponses.get(msg.requestId);
      if (resolver) {
        pendingResponses.delete(msg.requestId);
        resolver(msg.result);
      }
    }
  });

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type === "BRIDGE_PING") {
      announceReady();
      sendResponse({ ok: true, version: EXT_VERSION, origin: window.location.origin });
      return false;
    }

    if (message?.type === "DELIVER_GROUP_SYNC") {
      const requestId = `req-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      const timeout = setTimeout(() => {
        if (pendingResponses.has(requestId)) {
          pendingResponses.delete(requestId);
          sendResponse({
            ok: false,
            error: "Tab Tin Ting không phản hồi trong 30 giây. Hãy kiểm tra tab đang mở.",
          });
        }
      }, 30000);

      pendingResponses.set(requestId, (result) => {
        clearTimeout(timeout);
        sendResponse(result);
      });

      window.postMessage(
        {
          type: "TINTING_EXTENSION_SYNC",
          requestId,
          payload: message.payload,
        },
        window.location.origin
      );
      return true;
    }

    return false;
  });
})();
