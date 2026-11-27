"use client";

import React, { useId } from "react";

interface TinTingLogoProps {
  /**
   * "badge" = App-icon rounded square (magenta gradient) with white/blue wallet-bubble mark
   * "brand" = Standalone magenta wallet-bubble mark on light background
   * "white" = Standalone white + #6FA0FF wallet-bubble mark on dark/hero background
   */
  variant?: "badge" | "brand" | "white";
  size?: "sm" | "md" | "lg";
  showWordmark?: boolean;
  className?: string;
}

const ICON_SIZES = {
  sm: { box: "h-8 w-8 rounded-lg p-1.5", svg: 22, text: "text-base" },
  md: { box: "h-9 w-9 rounded-xl p-1.5", svg: 26, text: "text-lg" },
  lg: { box: "h-14 w-14 rounded-2xl p-2.5", svg: 48, text: "text-3xl sm:text-4xl" },
};

export function TinTingMark({
  fill = "#FFFFFF",
  accent = "#6FA0FF",
  size = 28,
  className = "",
}: {
  fill?: string;
  accent?: string;
  size?: number;
  className?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const maskId = `cutWallet-${uid}`;

  return (
    <svg
      viewBox="0 0 120 124"
      width={size}
      height={Math.round((size * 124) / 120)}
      role="img"
      aria-label="Logo Tin Ting"
      className={`shrink-0 ${className}`}
    >
      <defs>
        <mask
          id={maskId}
          maskUnits="userSpaceOnUse"
          x="0"
          y="0"
          width="120"
          height="124"
        >
          <rect x="0" y="0" width="120" height="124" fill="#fff" />
          {/* Rãnh khoá cài chiếc ví */}
          <rect x="76" y="46" width="48" height="28" rx="14" fill="#000" />
          {/* 2 dòng tin nhắn bên trong bong bóng */}
          <rect x="22" y="47" width="38" height="9" rx="4.5" fill="#000" />
          <rect x="22" y="63" width="24" height="9" rx="4.5" fill="#000" />
          {/* Khoảng hở halo cho ngôi sao AI góc trên-phải */}
          <path
            d="M100 6 C101.5 15 106 19 114 20 C106 21 101.5 25 100 34 C98.5 25 94 21 86 20 C94 19 98.5 15 100 6 Z"
            fill="#000"
            stroke="#000"
            strokeWidth="8"
            strokeLinejoin="round"
          />
        </mask>
      </defs>

      {/* Thân bong bóng tin nhắn kiêm dáng chiếc ví */}
      <path
        mask={`url(#${maskId})`}
        fill={fill}
        d="M32 20 H88 A26 26 0 0 1 114 46 V74 A26 26 0 0 1 88 100 H52 L26 122 L32 100 A26 26 0 0 1 6 74 V46 A26 26 0 0 1 32 20 Z"
      />
      {/* Khoá cài ví hình đồng xu */}
      <circle cx="93" cy="60" r="8" fill={accent} />
      {/* Tia sáng AI 4 cánh */}
      <path
        fill={accent}
        d="M100 6 C101.5 15 106 19 114 20 C106 21 101.5 25 100 34 C98.5 25 94 21 86 20 C94 19 98.5 15 100 6 Z"
      />
    </svg>
  );
}

export function TinTingLogo({
  variant = "badge",
  size = "md",
  showWordmark = true,
  className = "",
}: TinTingLogoProps) {
  const cfg = ICON_SIZES[size];
  const isLightText = variant === "white";

  return (
    <div className={`inline-flex items-center gap-2.5 ${className}`}>
      {variant === "badge" ? (
        <div
          className={`flex items-center justify-center shadow-sm ${cfg.box}`}
          style={{
            background: "linear-gradient(135deg, #4A0E36 0%, #A50064 58%, #E1147B 100%)",
          }}
        >
          <TinTingMark fill="#FFFFFF" accent="#6FA0FF" size={cfg.svg} />
        </div>
      ) : (
        <TinTingMark
          fill={variant === "white" ? "#FFFFFF" : "#A50064"}
          accent={variant === "white" ? "#6FA0FF" : "#3B82F6"}
          size={cfg.svg}
        />
      )}

      {showWordmark && (
        <span
          className={`font-extrabold tracking-tight leading-none ${cfg.text} ${
            isLightText ? "text-white" : "text-[#A50064]"
          }`}
        >
          Tin{" "}
          <span className={isLightText ? "text-[#6FA0FF]" : "text-[#3B82F6]"}>
            Ting
          </span>
        </span>
      )}
    </div>
  );
}

