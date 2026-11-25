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
    "bg-[#A50064] hover:bg-[#7A0047] text-white shadow-sm shadow-[#A50064]/25",
  ai: "bg-gradient-to-r from-[#3B82F6] to-[#5CA9FB] hover:from-[#2563EB] hover:to-[#3B82F6] text-white shadow-sm shadow-[#3B82F6]/25",
  success: "bg-[#10B981] hover:bg-[#059669] text-white shadow-sm",
  danger: "bg-[#EF4444] hover:bg-[#DC2626] text-white shadow-sm",
  outline:
    "bg-white hover:bg-slate-50 text-[#1A0512] border border-slate-200 shadow-xs",
  ghost: "bg-transparent hover:bg-slate-100 text-[#6B7280] hover:text-[#1A0512]",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "px-3 py-1.5 text-xs font-semibold gap-1.5",
  md: "px-4 py-2.5 text-sm font-semibold gap-2",
  lg: "px-5 py-3 text-base font-bold gap-2.5",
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

