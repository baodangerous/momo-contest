/**
 * Tin Ting Extension v2.0 — Facebook Group / Fanpage / Profile Real-Time Watcher
 * Chạy trên facebook.com để:
 *  1. Tự nhận diện ngữ cảnh bài viết (Group Facebook, Fanpage, hoặc trang cá nhân) và tên Group/Trang.
 *  2. Trích xuất nội dung bài đăng bán hàng (thực đơn, giá, khu vực) + toàn bộ bình luận khách.
 *  3. Tự bỏ qua bình luận do chính chủ bài (Tác giả / Author) trả lời để tránh lên đơn nhầm.
 *  4. Hỗ trợ chế độ Theo dõi Real-Time (MutationObserver + chu kỳ 15s) kèm thanh trạng thái nổi.
 */
(function () {
  if (window.__TINTING_FB_WATCHER_LOADED__) return;
  window.__TINTING_FB_WATCHER_LOADED__ = true;

  const NOISE_RE =
    /^(?:·|•|-|thích|like|yêu thích|love|haha|wow|buồn|phẫn nộ|phản hồi|reply|trả lời|chia sẻ|share|đã chỉnh sửa|edited|tác giả|author|fan cứng|top fan|quản trị viên|admin|người kiểm duyệt|moderator|người đóng góp|người đóng góp nổi bật|người đóng góp hàng đầu|top contributor|thành viên mới|new member|người khởi tạo cuộc trò chuyện|conversation starter|chuyên gia nhóm|group expert|theo dõi|follow|xem thêm|see more|ẩn|hide|báo cáo|report|viết bình luận|write a comment|bình luận|comment|xem tất cả bình luận|xem thêm bình luận|phù hợp nhất|tất cả bình luận|mới nhất|bình luận liên quan nhất|most relevant|all comments|newest|vừa xong|just now|\d+\s*(?:giây|phút|giờ|ngày|tuần|tháng|năm|s|m|h|d|w)|\d+\s*(?:bình luận|lượt chia sẻ|lượt thích|phản hồi|replies|comments)|\d+)$/i;

  const AUTHOR_BADGE_RE = /^(?:tác giả|author)$/i;
  const EXPAND_TEXT_RE = /^(?:xem thêm|see more)$/i;
  const MORE_COMMENTS_RE = /^(?:xem thêm bình luận|xem thêm \d+ bình luận|xem tất cả bình luận|view more comments|view \d+ more comments|view previous comments)$/i;

  let watchActive = false;
  let watchIntervalId = null;
  let watchObserver = null;
  let watchDebounceId = null;
  let watchBusy = false;
  let skipAuthorReplies = true;
  let autoExpandPost = true;
  let targetEndpoint = "https://momo-tin-ting.vercel.app";
  let lastPostKey = "";
  /** Map commentId -> editHash để phát hiện cả bình luận mới lẫn bình luận bị khách chỉnh sửa */
  let sentCommentHashes = new Map();
  let totalOrdersCreated = 0;
  let lastSyncText = "";

  function hashStr(str) {
    let h = 5381;
    for (let i = 0; i < str.length; i++) {
      h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
    }
    return h.toString(36);
  }

  function cleanTitle(raw) {
    return String(raw || "")
      .replace(/^\(\d+\)\s*/, "")
      .replace(/\s*\|\s*Facebook\s*$/i, "")
      .replace(/\s*-\s*Facebook\s*$/i, "")
      .trim();
  }

  function detectSourceMeta(root) {
    const url = window.location.href;
    const isGroupUrl = /\/groups\//i.test(window.location.pathname);

    let sourceType = isGroupUrl ? "GROUP" : "PAGE";
    let sourceName = "";

    if (isGroupUrl) {
      // Ưu tiên tên Group từ liên kết header /groups/ hoặc thẻ h1 trên trang Group
      const groupLinkCandidates = Array.from(
        document.querySelectorAll('a[href*="/groups/"]')
      ).filter((a) => {
        const href = a.getAttribute("href") || "";
        return (
          /\/groups\/[^/?#]+\/?(\?.*)?$/.test(href) &&
          !href.includes("/user/") &&
          !href.includes("/posts/") &&
          !href.includes("/permalink/")
        );
      });

      for (const a of groupLinkCandidates) {
        const txt = a.innerText?.trim();
        if (txt && txt.length >= 2 && txt.length <= 90 && !NOISE_RE.test(txt)) {
          sourceName = txt;
          break;
        }
      }

      if (!sourceName) {
        const h1 = document.querySelector("h1");
        const txt = h1?.innerText?.trim();
        if (txt && txt.length >= 2 && txt.length <= 90) sourceName = txt;
      }
    } else {
      const scope = root || document;
      const authorHeading =
        scope.querySelector('h2 a[role="link"] span') ||
        scope.querySelector('h3 a[role="link"] span') ||
        scope.querySelector("h1");
      const txt = authorHeading?.innerText?.trim();
      if (txt && txt.length >= 2 && txt.length <= 80 && !NOISE_RE.test(txt)) {
        sourceName = txt;
      }
      if (
        /\/profile\.php/i.test(url) ||
        /story_fbid=/i.test(url) ||
        /\/permalink\.php/i.test(url)
      ) {
        sourceType = "PROFILE";
      } else {
        // Phân biệt Trang cá nhân với Fanpage qua nút đặc trưng trên trang hiện tại
        const pageSignals = Array.from(document.querySelectorAll('a[role="link"], div[role="button"], span'))
          .slice(0, 120)
          .map((el) => el.innerText?.trim() || "")
          .filter(Boolean);
        const looksPersonal = pageSignals.some((t) =>
          /^(?:chỉnh sửa trang cá nhân|edit profile|thêm vào tin|add to story|bạn bè|friends|thêm bạn bè|add friend)$/i.test(t)
        );
        const looksPage = pageSignals.some((t) =>
          /^(?:trang\s*·|page\s*·|quảng cáo|promote|meta business suite|bảng điều khiển chuyên nghiệp|professional dashboard)$/i.test(t)
        );
        if (looksPersonal && !looksPage) {
          sourceType = "PROFILE";
        }
      }
    }

    if (!sourceName) {
      sourceName = cleanTitle(document.title) || (isGroupUrl ? "Group Facebook" : "Facebook");
    }

    // Tạo postId ổn định theo URL bài viết (để cùng 1 bài luôn gom vào đúng 1 đợt đơn)
    const idMatch =
      url.match(/\/posts\/([^/?#]+)/i) ||
      url.match(/\/permalink\/(\d+)/i) ||
      url.match(/multi_permalinks=(\d+)/i) ||
      url.match(/fbid=(\d+)/i) ||
      url.match(/story_fbid=(\d+)/i);

    const urlPostId = idMatch ? idMatch[1].slice(0, 32) : null;
    const prefix = sourceType === "GROUP" ? "group" : sourceType === "PROFILE" ? "profile" : "page";

    return {
      sourceType,
      sourceName,
      url,
      urlPostId,
      prefix,
    };
  }

  function findActivePostRoot() {
    // 1. Nếu người dùng mở bài viết trong hộp thoại Modal trên Group/Feed -> lấy đúng hộp thoại đó
    const dialogs = Array.from(document.querySelectorAll('div[role="dialog"]')).filter((d) => {
      const rect = d.getBoundingClientRect();
      return rect.width > 320 && rect.height > 260;
    });
    for (let i = dialogs.length - 1; i >= 0; i--) {
      const dlg = dialogs[i];
      if (
        dlg.querySelector('[data-ad-preview="message"], [data-ad-comet-preview="message"]') ||
        dlg.querySelector('div[role="article"]')
      ) {
        return dlg;
      }
    }

    // 2. Trang bài viết riêng (permalink) hoặc bài đang hiển thị nhiều bình luận nhất trên Group feed
    const articles = Array.from(document.querySelectorAll('div[role="article"]'));
    const outerArticles = articles.filter((a) => Boolean(a.querySelector('div[role="article"]')));
    if (outerArticles.length === 1) return outerArticles[0];
    if (outerArticles.length > 1) {
      // Chọn bài viết có nhiều bình luận nhất đang nằm gần vùng nhìn hiện tại
      let best = outerArticles[0];
      let bestScore = -1;
      for (const art of outerArticles) {
        const rect = art.getBoundingClientRect();
        const inView = rect.bottom > 0 && rect.top < window.innerHeight ? 10 : 0;
        const commentCount = art.querySelectorAll('div[role="article"]').length;
        const score = inView + commentCount;
        if (score > bestScore) {
          bestScore = score;
          best = art;
        }
      }
      return best;
    }

    return document.querySelector('[role="main"]') || document.body;
  }

  function expandSeeMoreButtons(root) {
    if (!root) return 0;
    let clicked = 0;
    const candidates = Array.from(root.querySelectorAll('div[role="button"], span[role="button"]'));
    for (const btn of candidates) {
      if (clicked >= 5) break;
      const txt = btn.innerText?.trim();
      if (!txt) continue;
      if (MORE_COMMENTS_RE.test(txt)) {
        try {
          btn.click();
          clicked += 1;
        } catch {}
        continue;
      }
      // Không bấm nút Xem thêm bên trong comment để tránh nhảy lung tung; chỉ mở rộng phần nội dung bài bán
      if (btn.closest('ul li div[role="article"]')) continue;
      if (EXPAND_TEXT_RE.test(txt)) {
        try {
          btn.click();
          clicked += 1;
        } catch {}
      }
    }
    return clicked;
  }

  function extractPostContent(root) {
    if (!root) return "";
    const msgEl =
      root.querySelector('[data-ad-preview="message"]') ||
      root.querySelector('[data-ad-comet-preview="message"]');
    if (msgEl) {
      const text = msgEl.innerText?.trim() || "";
      if (text.length >= 6) return text.slice(0, 3500);
    }

    // Dự phòng cho bài Group có bố cục text nằm trong các khối dir="auto" ngoài danh sách bình luận
    const blocks = Array.from(root.querySelectorAll('div[dir="auto"]'))
      .filter((el) => {
        const art = el.closest('div[role="article"]');
        if (art && art !== root) {
          const label = (art.getAttribute("aria-label") || "").toLowerCase();
          if (
            label.includes("bình luận") ||
            label.includes("comment") ||
            label.includes("phản hồi") ||
            label.includes("reply")
          ) {
            return false;
          }
          if (el.closest('ul li div[role="article"]')) return false;
        }
        return true;
      })
      .map((el) => el.innerText?.trim() || "")
      .filter((t) => t.length >= 6 && !NOISE_RE.test(t));

    return Array.from(new Set(blocks)).slice(0, 25).join("\n").slice(0, 3500);
  }

  function isPostAuthorComment(node) {
    const badges = Array.from(node.querySelectorAll("span, div")).slice(0, 20);
    for (const el of badges) {
      if (el.children.length > 0) continue;
      const txt = el.innerText?.trim();
      if (txt && AUTHOR_BADGE_RE.test(txt)) return true;
    }
    return false;
  }

  function extractComments(root, options = {}) {
    const skipAuthor = options.skipAuthorReplies ?? skipAuthorReplies;
    if (!root) return [];

    const rawNodes = Array.from(
      root.querySelectorAll(
        'div[role="article"][aria-label*="Bình luận" i], div[role="article"][aria-label*="Comment" i], div[role="article"][aria-label*="Phản hồi" i], div[role="article"][aria-label*="Reply" i], ul li div[role="article"]'
      )
    );

    // Giữ các nút bình luận lá (tránh đọc trùng container cha chứa nhiều comment con)
    const commentNodes = Array.from(new Set(rawNodes)).filter((node) => {
      const nestedArticles = Array.from(node.querySelectorAll('div[role="article"]'));
      return nestedArticles.length === 0;
    });

    const comments = [];
    const seenIds = new Set();

    for (const node of commentNodes) {
      const authorFlag = isPostAuthorComment(node);
      // Nếu là chủ quán bình luận: vẫn cho đi qua nếu báo "hết món" (INVENTORY_SIGNAL), còn lại bỏ qua nếu bật skipAuthor
      const previewTxt = node.innerText || "";
      const looksSoldOutNotice = authorFlag && /\b(hết\s+|cháy\s+hàng|ngưng\s+nhận)/i.test(previewTxt);
      if (skipAuthor && authorFlag && !looksSoldOutNotice) continue;

      // Tìm tên tác giả bình luận
      let author = "";
      const authorLinks = Array.from(
        node.querySelectorAll('a[role="link"] span[dir="auto"], a[role="link"] span, a span[dir="auto"]')
      );
      for (const el of authorLinks) {
        const txt = el.innerText?.trim() || "";
        if (txt.length >= 2 && txt.length <= 60 && !NOISE_RE.test(txt)) {
          author = txt;
          break;
        }
      }

      // Dự phòng lấy tên từ aria-label: "Bình luận của Nguyễn Văn A 5 phút trước"
      if (!author) {
        const aria = node.getAttribute("aria-label") || "";
        const m =
          aria.match(/(?:Bình luận của|Phản hồi của|Comment by|Reply by)\s+(.+?)(?:\s+\d+\s|\s+vừa xong|\s+khoảng|\s+about|\s+at|$)/i);
        if (m && m[1]) author = m[1].trim();
      }

      const textBlocks = Array.from(node.querySelectorAll('div[dir="auto"], span[dir="auto"]'))
        .filter((el) => {
          // Loại bỏ các thẻ tên link đầu dòng để không lặp lại tên tác giả
          const link = el.closest('a[role="link"]');
          if (link && author && (el.innerText?.trim() === author || link.innerText?.trim() === author)) {
            return false;
          }
          return true;
        })
        .map((el) => el.innerText?.trim() || "")
        .filter((t) => t.length >= 2 && !NOISE_RE.test(t) && t !== author);

      const dedupBlocks = [];
      for (const blk of textBlocks) {
        if (!dedupBlocks.some((existing) => existing === blk || existing.includes(blk))) {
          dedupBlocks.push(blk);
        }
      }

      const body = dedupBlocks.join(", ").trim();
      if (!body || body.length < 2 || NOISE_RE.test(body)) continue;

      // Nếu bình luận có link thời gian (comment_id=...), dùng làm định danh ổn định tuyệt đối
      const commentLink = node.querySelector('a[href*="comment_id="]');
      const cidMatch = commentLink?.getAttribute("href")?.match(/comment_id=(\d+)/);
      const id = cidMatch
        ? `fb-c-${cidMatch[1]}`
        : `fb-h-${hashStr(`${author.toLowerCase()}|${body.toLowerCase()}`)}`;

      if (seenIds.has(id)) continue;
      seenIds.add(id);

      const ariaLabel = node.getAttribute("aria-label") || "";
      const isReply = /(?:phản hồi|reply)/i.test(ariaLabel) || Boolean(node.closest("ul ul"));
      const editHash = hashStr(body.toLowerCase().replace(/\s+/g, " "));

      comments.push({
        id,
        author: author || "Khách Group",
        text: body,
        createdAt: new Date().toISOString(),
        parentCommentId: isReply ? "thread-reply" : undefined,
        isPostAuthor: authorFlag || undefined,
        editHash,
      });
    }

    return comments;
  }

  function captureSnapshot(options = {}) {
    const selection = window.getSelection()?.toString()?.trim();
    const root = findActivePostRoot();
    const meta = detectSourceMeta(root);
    const postContent = extractPostContent(root);
    const comments = extractComments(root, options);

    if (options.useSelection && selection && selection.length >= 4) {
      const selLines = selection
        .split(/\n+/)
        .map((s) => s.trim())
        .filter((s) => s.length >= 2 && !NOISE_RE.test(s));
      const selComments = selLines.map((line, idx) => ({
        id: `sel-${hashStr(line)}-${idx}`,
        author: "",
        text: line,
        createdAt: new Date().toISOString(),
      }));
      const postId = meta.urlPostId
        ? `${meta.prefix}-${meta.urlPostId}`
        : `${meta.prefix}-${hashStr(postContent.slice(0, 120) || meta.url)}`;
      return {
        sourceType: meta.sourceType,
        sourceName: meta.sourceName,
        postUrl: meta.url,
        postId,
        postContent,
        comments: selComments,
        totalVisibleComments: selComments.length,
        fromSelection: true,
      };
    }

    const postId = meta.urlPostId
      ? `${meta.prefix}-${meta.urlPostId}`
      : `${meta.prefix}-${hashStr(postContent.slice(0, 160) || meta.sourceName || meta.url)}`;

    return {
      sourceType: meta.sourceType,
      sourceName: meta.sourceName,
      postUrl: meta.url,
      postId,
      postContent,
      comments,
      totalVisibleComments: comments.length,
      fromSelection: false,
    };
  }

  // ---- Floating LIVE status pill trên tab Facebook Group khi bật Theo dõi Real-Time ----
  function renderFloatingPill() {
    let pill = document.getElementById("tinting-live-pill");
    if (!watchActive) {
      pill?.remove();
      return;
    }

    if (!pill) {
      pill = document.createElement("div");
      pill.id = "tinting-live-pill";
      pill.style.cssText = [
        "position:fixed",
        "right:18px",
        "bottom:18px",
        "z-index:2147483646",
        "font-family:system-ui,-apple-system,sans-serif",
        "background:#2B0218",
        "color:#fff",
        "border:1.5px solid #E1147B",
        "border-radius:16px",
        "padding:10px 14px",
        "box-shadow:0 12px 32px rgba(43,2,24,0.42)",
        "max-width:320px",
        "font-size:12px",
        "line-height:1.35",
      ].join(";");
      document.body.appendChild(pill);
    }

    const meta = detectSourceMeta(findActivePostRoot());
    const esc = (s) =>
      String(s || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");

    pill.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
        <div style="display:flex;align-items:center;gap:7px;font-weight:800;">
          <span style="width:9px;height:9px;border-radius:9999px;background:#10B981;display:inline-block;box-shadow:0 0 0 4px rgba(16,185,129,0.28);"></span>
          <span>Tin Ting LIVE · ${meta.sourceType === "GROUP" ? "Nhóm" : meta.sourceType === "PROFILE" ? "Cá nhân" : "Fanpage"}</span>
        </div>
        <button id="tinting-pill-stop" style="background:rgba(255,255,255,0.12);border:none;color:#FBCFE8;border-radius:8px;padding:2px 7px;font-size:11px;font-weight:700;cursor:pointer;">Dừng</button>
      </div>
      <div style="margin-top:4px;color:#F9A8D4;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
        ${esc(meta.sourceName)}
      </div>
      <div style="margin-top:3px;color:#E5E7EB;font-size:11px;">
        Đã quét <b>${sentCommentIds.size}</b> bình luận · Tạo <b>${totalOrdersCreated}</b> đơn
        ${lastSyncText ? `<div style="margin-top:2px;color:#A7F3D0;">${esc(lastSyncText)}</div>` : ""}
      </div>
      <div style="margin-top:8px;display:flex;gap:6px;">
        <button id="tinting-pill-scan" style="flex:1;background:#E1147B;border:none;color:#fff;border-radius:9px;padding:5px 8px;font-size:11px;font-weight:700;cursor:pointer;">Quét ngay</button>
        <button id="tinting-pill-open" style="flex:1;background:rgba(255,255,255,0.14);border:none;color:#fff;border-radius:9px;padding:5px 8px;font-size:11px;font-weight:700;cursor:pointer;">Mở Tin Ting</button>
      </div>
    `;

    pill.querySelector("#tinting-pill-stop")?.addEventListener("click", () => {
      stopWatching();
    });
    pill.querySelector("#tinting-pill-scan")?.addEventListener("click", () => {
      void runSyncCycle({ forceAll: false, focusAppTab: false });
    });
    pill.querySelector("#tinting-pill-open")?.addEventListener("click", () => {
      chrome.runtime.sendMessage({ type: "OPEN_TINTING_APP", endpoint: targetEndpoint }).catch(() => {});
    });
  }

  async function runSyncCycle(options = {}) {
    if (watchBusy) return { ok: true, busy: true };
    watchBusy = true;

    try {
      const root = findActivePostRoot();
      if (options.autoExpand ?? autoExpandPost) {
        const expanded = expandSeeMoreButtons(root);
        if (expanded > 0) {
          await new Promise((r) => setTimeout(r, 320));
        }
      }

      const snap = captureSnapshot({
        skipAuthorReplies: options.skipAuthorReplies ?? skipAuthorReplies,
        useSelection: Boolean(options.useSelection),
      });

      // Nếu chuyển sang bài viết khác, reset bộ nhớ hash comment đã gửi
      if (snap.postId !== lastPostKey) {
        lastPostKey = snap.postId;
        sentCommentHashes = new Map();
        totalOrdersCreated = 0;
      }

      const deltaComments = options.forceAll
        ? snap.comments
        : snap.comments.filter((c) => {
            const prevHash = sentCommentHashes.get(c.id);
            return !prevHash || (c.editHash && prevHash !== c.editHash);
          });

      // Khi người dùng bấm Quét thủ công trên bài mới đăng (0 comment) nhưng có nội dung bài -> vẫn import bài sang Tin Ting để theo dõi!
      const allowEmptyPostImport = Boolean(options.allowEmptyPost && snap.postContent.length >= 8);

      if (deltaComments.length === 0 && !allowEmptyPostImport) {
        if (watchActive) {
          lastSyncText = `Vừa kiểm tra (${new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}) — chưa có bình luận mới`;
          renderFloatingPill();
        }
        return {
          ok: true,
          noNewComments: true,
          sourceType: snap.sourceType,
          sourceName: snap.sourceName,
          totalVisibleComments: snap.totalVisibleComments,
          createdOrders: 0,
        };
      }

      const response = await chrome.runtime.sendMessage({
        type: "SYNC_FROM_FACEBOOK",
        endpoint: options.endpoint || targetEndpoint,
        openTabIfMissing: options.openTabIfMissing !== false,
        focusAppTab: Boolean(options.focusAppTab),
        payload: {
          sourceType: snap.sourceType,
          sourceName: snap.sourceName,
          postId: snap.postId,
          postUrl: snap.postUrl,
          postContent: snap.postContent,
          comments: deltaComments,
          totalVisibleComments: snap.totalVisibleComments,
          forceAll: Boolean(options.forceAll),
        },
      });

      if (response?.ok) {
        for (const c of deltaComments) {
          sentCommentHashes.set(c.id, c.editHash || hashStr(String(c.text || "").toLowerCase()));
        }
        const created = Number(response.createdOrders || 0);
        totalOrdersCreated += created;
        const timeStr = new Date().toLocaleTimeString("vi-VN", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        });
        lastSyncText = response.queued
          ? `Đã mở Tin Ting & đẩy ${deltaComments.length} bình luận (${timeStr})`
          : created > 0
            ? `Ting! +${created} đơn mới lúc ${timeStr}`
            : `Đã quét +${deltaComments.length} bình luận lúc ${timeStr}`;
        renderFloatingPill();
      } else if (watchActive) {
        lastSyncText = `Tạm lỗi: ${response?.error || "không rõ"}`;
        renderFloatingPill();
      }

      return {
        ...response,
        sourceType: snap.sourceType,
        sourceName: snap.sourceName,
        hasPostContent: snap.postContent.length > 15,
        sentCount: deltaComments.length,
        totalVisibleComments: snap.totalVisibleComments,
      };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      };
    } finally {
      watchBusy = false;
    }
  }

  function startWatching(opts = {}) {
    if (opts.endpoint) targetEndpoint = opts.endpoint;
    if (typeof opts.skipAuthorReplies === "boolean") skipAuthorReplies = opts.skipAuthorReplies;
    if (typeof opts.autoExpandPost === "boolean") autoExpandPost = opts.autoExpandPost;

    if (watchActive) {
      renderFloatingPill();
      return;
    }

    watchActive = true;
    renderFloatingPill();

    // Quét ngay lượt đầu
    void runSyncCycle({ forceAll: false, focusAppTab: false });

    // Chu kỳ 15 giây kiểm tra bình luận mới
    watchIntervalId = window.setInterval(() => {
      if (document.hidden) return;
      void runSyncCycle({ forceAll: false, focusAppTab: false });
    }, 15000);

    // MutationObserver tự phát hiện bình luận mới xuất hiện trong DOM (debounce 2.5s)
    watchObserver = new MutationObserver((mutations) => {
      let hasAdded = false;
      for (const m of mutations) {
        if (m.addedNodes.length > 0) {
          hasAdded = true;
          break;
        }
      }
      if (!hasAdded) return;
      if (watchDebounceId) clearTimeout(watchDebounceId);
      watchDebounceId = setTimeout(() => {
        if (!document.hidden && watchActive) {
          void runSyncCycle({ forceAll: false, focusAppTab: false });
        }
      }, 2500);
    });
    watchObserver.observe(document.body, { childList: true, subtree: true });
  }

  function stopWatching() {
    watchActive = false;
    if (watchIntervalId) {
      clearInterval(watchIntervalId);
      watchIntervalId = null;
    }
    if (watchDebounceId) {
      clearTimeout(watchDebounceId);
      watchDebounceId = null;
    }
    if (watchObserver) {
      watchObserver.disconnect();
      watchObserver = null;
    }
    renderFloatingPill();
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type === "GET_FB_STATUS") {
      const snap = captureSnapshot({ skipAuthorReplies });
      const selection = window.getSelection()?.toString()?.trim() || "";
      sendResponse({
        ok: true,
        isFacebook: true,
        watchActive,
        skipAuthorReplies,
        autoExpandPost,
        sourceType: snap.sourceType,
        sourceName: snap.sourceName,
        postId: snap.postId,
        hasPostContent: snap.postContent.length > 15,
        postPreview: snap.postContent.split("\n")[0]?.slice(0, 75) || "",
        visibleComments: snap.totalVisibleComments,
        syncedComments: sentCommentIds.size,
        totalOrdersCreated,
        hasSelection: selection.length >= 4,
      });
      return false;
    }

    if (message?.type === "SCAN_NOW") {
      if (message.endpoint) targetEndpoint = message.endpoint;
      if (typeof message.skipAuthorReplies === "boolean") {
        skipAuthorReplies = message.skipAuthorReplies;
      }
      if (typeof message.autoExpandPost === "boolean") {
        autoExpandPost = message.autoExpandPost;
      }
      runSyncCycle({
        forceAll: Boolean(message.forceAll),
        useSelection: Boolean(message.useSelection),
        allowEmptyPost: true,
        endpoint: message.endpoint,
        focusAppTab: Boolean(message.focusAppTab),
      }).then((res) => sendResponse(res));
      return true;
    }

    if (message?.type === "SET_WATCH") {
      if (message.active) {
        startWatching(message);
      } else {
        stopWatching();
      }
      sendResponse({ ok: true, watchActive });
      return false;
    }

    return false;
  });
})();
