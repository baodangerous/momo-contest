"use client";

import React, {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";

export interface SelectOption {
  value: string;
  label: string;
  /** Dòng phụ nhỏ bên phải (VD: số tiền, số đơn) */
  hint?: string;
}

interface SelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  ariaLabel: string;
  icon?: React.ReactNode;
  size?: "sm" | "md";
  /** Giá trị "không lọc": khác giá trị này thì nút được tô hồng */
  neutralValue?: string;
  className?: string;
  /** Giới hạn bề rộng nút (class Tailwind), VD "max-w-[180px]" */
  maxWidthClass?: string;
}

const SIZE = {
  sm: "h-8 gap-1.5 rounded-full pl-2.5 pr-2 text-xs",
  md: "h-10 gap-2 rounded-xl pl-3 pr-2.5 text-sm",
};

/** Dropdown tuỳ biến (thay cho <select> mặc định của trình duyệt) */
export function Select({
  value,
  onChange,
  options,
  ariaLabel,
  icon,
  size = "sm",
  neutralValue,
  className = "",
  maxWidthClass = "max-w-[220px]",
}: SelectProps) {
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const [pos, setPos] = useState<{ top: number; left: number; minWidth: number; up: boolean } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const typeahead = useRef({ text: "", at: 0 });
  const listId = useId();

  const selectedIdx = Math.max(0, options.findIndex((o) => o.value === value));
  const selected = options[selectedIdx];
  const highlighted = neutralValue !== undefined && value !== neutralValue;

  const place = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const menuH = Math.min(320, options.length * 38 + 12);
    const up = r.bottom + 8 + menuH > window.innerHeight && r.top - 8 - menuH > 0;
    const minWidth = Math.max(r.width, 180);
    const left = Math.min(r.left, window.innerWidth - minWidth - 8);
    setPos({ top: up ? r.top - 6 : r.bottom + 6, left: Math.max(8, left), minWidth, up });
  }, [options.length]);

  const openMenu = () => {
    place();
    setActiveIdx(selectedIdx);
    setOpen(true);
  };

  const close = useCallback((focusTrigger = true) => {
    setShown(false);
    setOpen(false);
    if (focusTrigger) triggerRef.current?.focus();
  }, []);

  const pick = (idx: number) => {
    const o = options[idx];
    if (o) onChange(o.value);
    close();
  };

  // Mở: chạy hiệu ứng ở frame kế tiếp, focus vào danh sách
  useLayoutEffect(() => {
    if (!open) return;
    const id = requestAnimationFrame(() => {
      setShown(true);
      listRef.current?.focus();
    });
    return () => cancelAnimationFrame(id);
  }, [open]);

  // Cuộn mục đang chọn vào tầm nhìn
  useEffect(() => {
    if (!open) return;
    listRef.current
      ?.querySelector<HTMLElement>(`[data-idx="${activeIdx}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [open, activeIdx]);

  // Bấm ra ngoài / cuộn / đổi kích thước thì đóng hoặc đặt lại vị trí
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (triggerRef.current?.contains(t) || listRef.current?.contains(t)) return;
      close(false);
    };
    const onScroll = (e: Event) => {
      if (listRef.current?.contains(e.target as Node)) return;
      place();
    };
    document.addEventListener("pointerdown", onDown);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", place);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", place);
    };
  }, [open, close, place]);

  const onListKey = (e: React.KeyboardEvent) => {
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setActiveIdx((i) => Math.min(options.length - 1, i + 1));
        break;
      case "ArrowUp":
        e.preventDefault();
        setActiveIdx((i) => Math.max(0, i - 1));
        break;
      case "Home":
        e.preventDefault();
        setActiveIdx(0);
        break;
      case "End":
        e.preventDefault();
        setActiveIdx(options.length - 1);
        break;
      case "Enter":
      case " ":
        e.preventDefault();
        pick(activeIdx);
        break;
      case "Escape":
        e.preventDefault();
        close();
        break;
      case "Tab":
        close(false);
        break;
      default:
        if (e.key.length === 1) {
          const now = Date.now();
          const t = typeahead.current;
          t.text = now - t.at > 600 ? e.key.toLowerCase() : t.text + e.key.toLowerCase();
          t.at = now;
          const hit = options.findIndex((o) => o.label.toLowerCase().startsWith(t.text));
          if (hit >= 0) setActiveIdx(hit);
        }
    }
  };

  const onTriggerKey = (e: React.KeyboardEvent) => {
    if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
      e.preventDefault();
      openMenu();
    }
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={() => (open ? close() : openMenu())}
        onKeyDown={onTriggerKey}
        className={`group inline-flex shrink-0 items-center border font-semibold outline-none transition cursor-pointer focus-visible:ring-2 focus-visible:ring-[#A50064]/30 ${
          SIZE[size]
        } ${maxWidthClass} ${
          highlighted
            ? "border-[#A50064]/35 bg-[#FDF2F8] text-[#A50064] hover:border-[#A50064]/60"
            : "border-[#EADBE3] bg-white text-[#1F0A16] hover:border-pink-200 hover:bg-[#FDF2F8]"
        } ${open ? "border-[#A50064]/60 ring-2 ring-[#A50064]/15" : ""} ${className}`}
      >
        {icon && (
          <span className={`shrink-0 ${highlighted ? "text-[#A50064]" : "text-[#9C8392]"}`}>
            {icon}
          </span>
        )}
        <span className="min-w-0 flex-1 truncate text-left">{selected?.label}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 ${
            open ? "rotate-180" : ""
          } ${highlighted ? "text-[#A50064]" : "text-[#9C8392]"}`}
        />
      </button>

      {open && pos &&
        createPortal(
          <ul
            ref={listRef}
            id={listId}
            role="listbox"
            tabIndex={-1}
            aria-label={ariaLabel}
            aria-activedescendant={`${listId}-${activeIdx}`}
            onKeyDown={onListKey}
            style={{
              top: pos.top,
              left: pos.left,
              minWidth: pos.minWidth,
              transformOrigin: pos.up ? "bottom left" : "top left",
              translate: pos.up ? "0 -100%" : undefined,
            }}
            className={`fixed z-[1000] max-h-80 max-w-[320px] overflow-y-auto rounded-2xl border border-[#F1DCE7] bg-white/95 p-1.5 shadow-[0_18px_40px_-14px_rgba(122,0,71,0.35),0_2px_6px_-2px_rgba(26,5,18,0.08)] outline-none backdrop-blur-md transition-[opacity,scale] duration-150 ease-out ${
              shown ? "scale-100 opacity-100" : "scale-95 opacity-0"
            }`}
          >
            {options.map((o, i) => {
              const isSel = o.value === value;
              const isActive = i === activeIdx;
              return (
                <li
                  key={o.value}
                  id={`${listId}-${i}`}
                  data-idx={i}
                  role="option"
                  aria-selected={isSel}
                  onPointerMove={() => setActiveIdx(i)}
                  onClick={() => pick(i)}
                  className={`flex cursor-pointer items-center gap-2 rounded-xl px-2.5 py-2 text-[13px] transition-colors ${
                    isActive ? "bg-[#FDF2F8]" : ""
                  } ${isSel ? "font-bold text-[#A50064]" : "font-medium text-[#1F0A16]"}`}
                >
                  <span className="flex h-4 w-4 shrink-0 items-center justify-center">
                    {isSel && <Check className="h-4 w-4" strokeWidth={2.75} />}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{o.label}</span>
                  {o.hint && (
                    <span className="shrink-0 text-[11px] font-semibold text-[#9C8392]">
                      {o.hint}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>,
          document.body,
        )}
    </>
  );
}
