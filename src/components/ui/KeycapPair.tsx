"use client";

import React, { useId, useState } from "react";

interface Keycap3DProps {
  symbol: ":" | ")";
  compact?: boolean;
  className?: string;
}

function Keycap3D({ symbol, compact = false, className = "" }: Keycap3DProps) {
  const [pressed, setPressed] = useState(false);

  const outerSize = compact
    ? "w-14 h-14 sm:w-20 sm:h-20 rounded-[15px] p-[5px] pb-[8px] pr-[7px]"
    : "w-28 h-28 sm:w-36 sm:h-36 rounded-[24px] p-[10px] pb-[16px] pr-[15px]";
  const innerRadius = compact ? "rounded-[10px]" : "rounded-[16px]";

  const triggerBounce = () => {
    setPressed(true);
    setTimeout(() => setPressed(false), 180);
  };

  return (
    <button
      type="button"
      onClick={triggerBounce}
      aria-label={`Phím 3D ${symbol}`}
      className={`relative select-none cursor-pointer transition-transform duration-150 focus:outline-none ${
        pressed ? "scale-90 translate-y-1" : "scale-100"
      } ${className}`}
    >
      {/* Lớp đế vát 3D (Outer Bevel) với góc phản quang xanh Cyan dưới-phải */}
      <div
        className={`relative ${outerSize}`}
        style={{
          background:
            "linear-gradient(135deg, #FFC2E2 0%, #F41A84 46%, #7C3AED 76%, #22D3EE 100%)",
          boxShadow:
            "0 18px 30px -8px rgba(77, 4, 45, 0.7), 5px 8px 20px -4px rgba(34, 211, 238, 0.42), inset 1.5px 1.5px 3px rgba(255, 255, 255, 0.8)",
        }}
      >
        {/* Phản quang kính xanh Cyan ở góc dưới-phải */}
        <div
          className="pointer-events-none absolute inset-0 rounded-[inherit]"
          style={{
            background:
              "radial-gradient(circle at 90% 90%, rgba(56, 189, 248, 0.9) 0%, transparent 46%)",
          }}
        />

        {/* Lớp mặt phím (Inner Keycap Top Surface) */}
        <div
          className={`relative w-full h-full ${innerRadius} flex items-center justify-center overflow-hidden border border-white/50`}
          style={{
            background:
              "linear-gradient(145deg, rgba(255, 195, 226, 0.78) 0%, rgba(235, 25, 128, 0.92) 45%, rgba(180, 10, 100, 0.96) 80%, rgba(96, 165, 250, 0.6) 100%)",
            boxShadow:
              "inset 0 2px 6px rgba(255, 255, 255, 0.6), inset 0 -4px 10px rgba(77, 4, 45, 0.38)",
          }}
        >
          {/* Vệt bóng kính phản chiếu góc trên-trái */}
          <div
            className="pointer-events-none absolute -top-5 -left-5 w-16 h-16 rounded-full blur-md opacity-50"
            style={{
              background:
                "radial-gradient(circle, #FFFFFF 0%, transparent 70%)",
            }}
          />

          {/* Ký tự trên phím */}
          {symbol === ":" ? (
            <div
              className={`flex flex-col ${
                compact ? "gap-1.5 -translate-x-1" : "gap-3 -translate-x-2"
              }`}
            >
              <span
                className={`${
                  compact ? "w-2 h-2 sm:w-2.5 sm:h-2.5" : "w-3.5 h-3.5 sm:w-4 sm:h-4"
                } rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.85)]`}
              />
              <span
                className={`${
                  compact ? "w-2 h-2 sm:w-2.5 sm:h-2.5" : "w-3.5 h-3.5 sm:w-4 sm:h-4"
                } rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.85)]`}
              />
            </div>
          ) : (
            <svg
              viewBox="0 0 40 80"
              className={`${
                compact
                  ? "w-4 h-8 sm:w-5 sm:h-9 translate-x-0.5"
                  : "w-8 h-14 sm:w-10 sm:h-16 translate-x-1"
              } text-white drop-shadow-[0_0_8px_rgba(255,255,255,0.8)]`}
              fill="none"
            >
              <path
                d="M12 10 C28 24, 28 56, 12 70"
                stroke="currentColor"
                strokeWidth="7.5"
                strokeLinecap="round"
              />
            </svg>
          )}
        </div>
      </div>
    </button>
  );
}

interface KeycapPairProps {
  compact?: boolean;
  className?: string;
}

export function KeycapPair({ compact = false, className = "" }: KeycapPairProps) {
  const uid = useId().replace(/:/g, "");
  const cyanId = `kp-cyan-${uid}`;
  const pinkId = `kp-pink-${uid}`;

  return (
    <div
      className={`relative flex items-center justify-center ${
        compact ? "gap-2 py-2 px-1.5" : "gap-4 sm:gap-6 py-10"
      } ${className}`}
    >
      <svg width="0" height="0" className="absolute" aria-hidden="true">
        <defs>
          <linearGradient id={cyanId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="55%" stopColor="#BAE6FD" />
            <stop offset="100%" stopColor="#38BDF8" />
          </linearGradient>
          <linearGradient id={pinkId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="60%" stopColor="#F9A8D4" />
            <stop offset="100%" stopColor="#EC4899" />
          </linearGradient>
        </defs>
      </svg>

      {/* Phím : bên trái, nghiêng -22 độ, lơ lửng liên tục */}
      <div className="animate-float-slow">
        <Keycap3D symbol=":" compact={compact} />
      </div>

      {/* Phím ) bên phải, nghiêng +11 độ, lơ lửng lệch pha */}
      <div className="animate-float-keycap-delayed">
        <Keycap3D symbol=")" compact={compact} />
      </div>

      {/* 3 ngôi sao Astroid gradient nổi lên (z-20) ngay giao điểm 2 phím */}
      <svg
        viewBox="0 0 24 24"
        width={compact ? 26 : 44}
        height={compact ? 26 : 44}
        aria-hidden="true"
        className="pointer-events-none absolute z-20 left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 animate-sparkle-a"
        style={{
          animationDuration: "2.6s",
          filter: "drop-shadow(0 0 8px rgba(56,189,248,0.85))",
        }}
      >
        <path
          d="M12 0 C12 7.5 16.5 12 24 12 C16.5 12 12 16.5 12 24 C12 16.5 7.5 12 0 12 C7.5 12 12 7.5 12 0 Z"
          fill={`url(#${cyanId})`}
        />
      </svg>

      <svg
        viewBox="0 0 24 24"
        width={compact ? 16 : 26}
        height={compact ? 16 : 26}
        aria-hidden="true"
        className="pointer-events-none absolute z-20 left-[54%] top-[8%] animate-sparkle-b"
        style={{
          animationDuration: "3.2s",
          animationDelay: "-1.1s",
          filter: "drop-shadow(0 0 6px rgba(244,114,182,0.85))",
        }}
      >
        <path
          d="M12 0 C12 7.5 16.5 12 24 12 C16.5 12 12 16.5 12 24 C12 16.5 7.5 12 0 12 C7.5 12 12 7.5 12 0 Z"
          fill={`url(#${pinkId})`}
        />
      </svg>

      <svg
        viewBox="0 0 24 24"
        width={compact ? 12 : 20}
        height={compact ? 12 : 20}
        aria-hidden="true"
        className="pointer-events-none absolute z-20 left-[38%] bottom-[4%] animate-sparkle-c"
        style={{
          animationDuration: "2.9s",
          animationDelay: "-0.6s",
          filter: "drop-shadow(0 0 6px rgba(255,255,255,0.8))",
        }}
      >
        <path
          d="M12 0 C12 7.5 16.5 12 24 12 C16.5 12 12 16.5 12 24 C12 16.5 7.5 12 0 12 C7.5 12 12 7.5 12 0 Z"
          fill="#FFFFFF"
        />
      </svg>
    </div>
  );
}
