"use client";

import React, { useEffect } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[Tin Ting ErrorBoundary]", error);
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FDF2F8]/60 p-6">
      <div className="w-full max-w-md rounded-3xl border border-pink-100 bg-white p-7 text-center shadow-lg">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-pink-50 text-[#A50064]">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <h1 className="mt-4 text-lg font-extrabold text-[#1A0512]">
          Ứng dụng vừa gặp sự cố tạm thời
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#6B7280]">
          Dữ liệu đơn hàng của bạn vẫn được giữ an toàn. Bấm thử lại hoặc tải lại trang để tiếp tục nhé.
        </p>
        {process.env.NODE_ENV === "development" && error?.message && (
          <pre className="mt-3 max-h-28 overflow-auto rounded-xl bg-[#FBF7F9] px-3 py-2 text-left font-mono text-[11px] text-[#BE123C]">
            {error.message}
          </pre>
        )}
        <div className="mt-6 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-r from-[#A50064] to-[#D81174] px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:opacity-95"
          >
            <RotateCcw className="h-4 w-4" />
            Thử lại
          </button>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="cursor-pointer rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#1A0512] hover:bg-slate-50"
          >
            Tải lại trang
          </button>
        </div>
      </div>
    </div>
  );
}
