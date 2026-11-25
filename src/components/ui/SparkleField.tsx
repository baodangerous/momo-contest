"use client";

import React, { useId, useMemo } from "react";

interface SparkleFieldProps {
  count?: number; // Tổng số ngôi sao
  seed?: number; // Đổi số này để đổi bố cục random ổn định
  className?: string;
}

// Hàm tạo số random cố định theo seed (tránh lỗi Hydration của Next.js)
function seededRandom(seed: number) {
  const x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
}

const DRIFT_CLASSES = [
  "animate-sparkle-a",
  "animate-sparkle-b",
  "animate-sparkle-c",
] as const;

export function SparkleField({
  count = 28,
  seed = 2026,
  className = "",
}: SparkleFieldProps) {
  const uid = useId().replace(/:/g, "");
  const pinkGradId = `star-pink-${uid}`;
  const cyanGradId = `star-cyan-${uid}`;

  const stars = useMemo(() => {
    return Array.from({ length: count }, (_, i) => {
      const r1 = seededRandom(seed + i * 1.13);
      const r2 = seededRandom(seed + i * 2.37);
      const r3 = seededRandom(seed + i * 3.71);
      const r4 = seededRandom(seed + i * 5.19);

      // Phân 3 cỡ rõ rệt: 22% sao lớn Hero (26-44px), 33% sao vừa (16-23px), 45% sao nhỏ (9-15px)
      const isHero = r3 > 0.78;
      const isMedium = !isHero && r3 > 0.45;
      const size = isHero
        ? Math.floor(26 + r4 * 18)
        : isMedium
          ? Math.floor(16 + r4 * 7)
          : Math.floor(9 + r4 * 6);

      return {
        id: i,
        top: `${(r1 * 88 + 5).toFixed(1)}%`,
        left: `${(r2 * 92 + 3).toFixed(1)}%`,
        size,
        isHero,
        isCyan: r4 > 0.48,
        driftClass: DRIFT_CLASSES[i % DRIFT_CLASSES.length],
        duration: `${(2.2 + r3 * 2.8).toFixed(1)}s`,
        delay: `${(-r1 * 3.2).toFixed(1)}s`, // Negative delay so stars are already mid-motion on load
      };
    });
  }, [count, seed]);

  return (
    <div
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
      aria-hidden="true"
    >
      <svg width="0" height="0" className="absolute">
        <defs>
          <linearGradient id={pinkGradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="60%" stopColor="#F9A8D4" />
            <stop offset="100%" stopColor="#EC4899" />
          </linearGradient>
          <linearGradient id={cyanGradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="55%" stopColor="#BAE6FD" />
            <stop offset="100%" stopColor="#38BDF8" />
          </linearGradient>
        </defs>
      </svg>

      {stars.map((star) => (
        <svg
          key={star.id}
          viewBox="0 0 24 24"
          width={star.size}
          height={star.size}
          className={`absolute ${star.driftClass}`}
          style={{
            top: star.top,
            left: star.left,
            animationDuration: star.duration,
            animationDelay: star.delay,
            filter: star.isHero
              ? `drop-shadow(0 0 8px ${
                  star.isCyan
                    ? "rgba(56,189,248,0.85)"
                    : "rgba(244,114,182,0.85)"
                })`
              : "drop-shadow(0 0 3px rgba(255,255,255,0.45))",
          }}
        >
          <path
            d="M12 0 C12 7.5 16.5 12 24 12 C16.5 12 12 16.5 12 24 C12 16.5 7.5 12 0 12 C7.5 12 12 7.5 12 0 Z"
            fill={
              star.isHero
                ? `url(#${star.isCyan ? cyanGradId : pinkGradId})`
                : "#FFFFFF"
            }
          />
        </svg>
      ))}
    </div>
  );
}
