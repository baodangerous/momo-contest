import React from "react";

interface CardProps {
  children: React.ReactNode;
  className?: string;
  padding?: "none" | "sm" | "md" | "lg";
}

const PADDING_CLASSES = {
  none: "",
  sm: "p-3.5",
  md: "p-5",
  lg: "p-6",
};

export function Card({ children, className = "", padding = "md" }: CardProps) {
  return (
    <div
      className={`rounded-2xl border border-slate-200/75 bg-white shadow-[0_1px_3px_rgba(26,5,18,0.04),0_8px_24px_-14px_rgba(165,0,100,0.08)] ${PADDING_CLASSES[padding]} ${className}`}
    >
      {children}
    </div>
  );
}
