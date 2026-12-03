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
      className={`rounded-3xl border border-[#F1E4EB] bg-white shadow-[0_1px_2px_rgba(31,10,22,0.04),0_12px_32px_-20px_rgba(165,0,100,0.22)] ${PADDING_CLASSES[padding]} ${className}`}
    >
      {children}
    </div>
  );
}
