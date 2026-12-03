"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

const SHARE_STORAGE_KEY = "tinting_pending_share_v1";

/**
 * Mobile PWA Share Target Receiver (/import):
 * Khi người bán bấm "Chia sẻ → Tin Ting" từ ứng dụng Facebook / Zalo trên điện thoại,
 * đường link hoặc nội dung bài viết được giữ vào sessionStorage rồi chuyển mượt về màn chính.
 */
export default function ImportShareTargetPage() {
  const router = useRouter();

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const url = params.get("url") || "";
      const text = params.get("text") || "";
      const title = params.get("title") || "";
      if (url || text || title) {
        window.sessionStorage.setItem(
          SHARE_STORAGE_KEY,
          JSON.stringify({ url, text, title, receivedAt: new Date().toISOString() })
        );
      }
    } catch {}
    router.replace("/?shared=1");
  }, [router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FFF5FA] px-6 text-center">
      <div className="rounded-3xl border border-[#F1E4EB] bg-white px-6 py-8 shadow-sm">
        <div className="text-sm font-extrabold text-[#A50064]">Đang mở bài viết trên Tin Ting…</div>
        <p className="mt-1 text-xs text-[#5B4352]">
          Tự nhận diện nội dung từ Share Sheet và chuẩn bị khung lên đơn.
        </p>
      </div>
    </div>
  );
}
