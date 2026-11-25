"use client";

import React, { useEffect, useRef, useState } from "react";
import { formatVND } from "@/lib/core-engine";

interface CountUpNumberProps {
  value: number;
  durationMs?: number;
  className?: string;
}

export function CountUpNumber({
  value,
  durationMs = 550,
  className = "",
}: CountUpNumberProps) {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);

  useEffect(() => {
    const startVal = prevRef.current;
    if (startVal === value) return;

    const startTime = performance.now();
    let rafId = 0;

    const step = (now: number) => {
      const progress = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(startVal + (value - startVal) * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        prevRef.current = value;
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [value, durationMs]);

  return <span className={className}>{formatVND(display)}</span>;
}

