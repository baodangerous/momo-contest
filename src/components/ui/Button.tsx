"use client";

import React from "react";
import { Loader2 } from "lucide-react";

type ButtonVariant =
  | "primary"
  | "ai"
  | "success"
  | "danger"
  | "outline"
  | "ghost";
type ButtonSize = "sm" | "md" | "lg";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: React.ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-gradient-to-r from-[#A50064] to-[#D81174] hover:from-[#8C0055] hover:to-[#BC0E64] text-white shadow-[0_6px_16px_-6px_rgba(165,0,100,0.5)]",
  ai: "bg-gradient-to-r from-[#2563EB] to-[#3B82F6] hover:from-[#1D4ED8] hover:to-[#2563EB] text-white shadow-[0_6px_16px_-6px_rgba(37,99,235,0.4)]",
  success:
    "bg-gradient-to-r from-[#059669] to-[#10B981] hover:from-[#047857] hover:to-[#059669] text-white shadow-sm",
  danger: "bg-[#EF4444] hover:bg-[#DC2626] text-white shadow-sm",
  outline:
    "bg-white hover:bg-pink-50/40 hover:border-pink-200 text-[#1A0512] border border-slate-200/90 shadow-2xs",
  ghost: "bg-transparent hover:bg-slate-100/80 text-[#6B7280] hover:text-[#1A0512]",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "px-3 py-1.5 text-xs font-semibold gap-1.5",
  md: "px-4 py-2.5 text-sm font-semibold gap-2",
  lg: "px-5 py-3 text-sm font-bold gap-2",
};

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  icon,
  children,
  className = "",
  disabled,
  ...props
}: ButtonProps) {
  return (
    <button
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center rounded-xl transition-all duration-150 cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed active:scale-[0.98] ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...props}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin shrink-0" />
      ) : (
        icon && <span className="shrink-0">{icon}</span>
      )}
      {children}
    </button>
  );
}
