"use client";

import React, { useId } from "react";

interface PaidStampProps {
  /** BANK: tiền về tự khớp qua ngân hàng / MoMo · CASH: người bán nhận tiền mặt */
  kind: "BANK" | "CASH";
  size?: number;
}

/**
 * Con dấu "ĐÃ KHỚP" kiểu mộc đỏ trên biên nhận: vòng đôi, chữ chạy quanh vành, nghiêng nhẹ.
 * Xuất hiện với hiệu ứng đóng dấu (tắt khi người dùng chọn giảm chuyển động).
 */
export function PaidStamp({ kind, size = 56 }: PaidStampProps) {
  const color = kind === "BANK" ? "#059669" : "#B45309";
  const ring = kind === "BANK" ? "TIN TING · TIỀN VỀ TỰ KHỚP ·" : "TIN TING · ĐÃ THU TẠI CHỖ ·";
  const center = kind === "BANK" ? "ĐÃ KHỚP" : "TIỀN MẶT";
  const id = `stamp-arc-${useId().replace(/:/g, "")}`;

  return (
    <span className="animate-stamp inline-flex shrink-0" style={{ width: size, height: size }} aria-hidden>
      <svg viewBox="0 0 100 100" width={size} height={size} style={{ transform: "rotate(-12deg)" }}>
        <defs>
          <path id={id} d="M50,50 m-36,0 a36,36 0 1,1 72,0 a36,36 0 1,1 -72,0" />
        </defs>
        <circle cx="50" cy="50" r="46" fill="none" stroke={color} strokeWidth="3.5" opacity="0.9" />
        <circle cx="50" cy="50" r="27" fill="none" stroke={color} strokeWidth="2" opacity="0.85" />
        <text fill={color} fontSize="9.5" fontWeight="700" letterSpacing="1.1" opacity="0.9">
          <textPath href={`#${id}`}>{ring}</textPath>
        </text>
        <text
          x="50"
          y="49"
          textAnchor="middle"
          fill={color}
          fontSize={kind === "BANK" ? 11 : 10}
          fontWeight="800"
        >
          {center}
        </text>
        <text x="50" y="63" textAnchor="middle" fill={color} fontSize="11" fontWeight="800">
          ✓
        </text>
      </svg>
    </span>
  );
}
