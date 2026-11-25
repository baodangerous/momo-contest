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

export function SparkleField({
  count = 24,
  seed = 42,
  className = "",
}: SparkleFieldProps) {
  const uid = useId().replace(/:/g, "");
  const pinkGradId = `star-pink-${uid}`;
  const cyanGradId = `star-cyan-${uid}`;

  const stars = useMemo(() => {
    return Array.from({ length: count }, (_, i) => {
      const r1 = seededRandom(seed + i * 1.1);
      const r2 = seededRandom(seed + i * 2.3);
      const r3 = seededRandom(seed + i * 3.7);
      const r4 = seededRandom(seed + i * 5.1);

      // 20% là sao lớn (Hero), 80% là sao nhỏ (Background)
      const isHero = r3 > 0.8;
      const size = isHero
        ? Math.floor(24 + r4 * 24)
        : Math.floor(8 + r4 * 12);

      return {
        id: i,
        top: `${(r1 * 92 + 4).toFixed(1)}%`,
        left: `${(r2 * 92 + 4).toFixed(1)}%`,
        size,
        isHero,
        isCyan: r4 > 0.5, // Pha màu xanh AI hoặc hồng MoMo
        duration: `${(2 + r3 * 3).toFixed(1)}s`,
        delay: `${(r1 * 3.5).toFixed(1)}s`,
        opacity: isHero ? 0.95 : Number((0.35 + r2 * 0.5).toFixed(2)),
      };
    });
  }, [count, seed]);

  return (
    <div
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
      aria-hidden="true"
    >
      {/* Gradient dùng chung cho tầng sao điểm nhấn (Hero) */}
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
          className="absolute animate-sparkle"
          style={{
            top: star.top,
            left: star.left,
            opacity: star.opacity,
            animationDuration: star.duration,
            animationDelay: star.delay,
            filter: star.isHero
              ? `drop-shadow(0 0 8px ${
                  star.isCyan
                    ? "rgba(56,189,248,0.8)"
                    : "rgba(244,114,182,0.8)"
                })`
              : "none",
          }}
        >
          {/* Ngôi sao 4 cánh cong (Astroid) */}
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

