"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  FileText,
  ImageIcon,
  Mic,
  Paperclip,
  Puzzle,
  ShieldCheck,
  Sparkles,
  Users,
  Wand2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { SAMPLE_CONDO_COMMENTS } from "@/lib/demo-data";
import { MERCHANT_PROFILES } from "@/lib/merchant-agent";
import type { ExtractedFileData } from "@/lib/multidata-parser";
import { maskPIIBeforeAI } from "@/lib/privacy";
import type { MerchantProfileId, OrderBatchKind } from "@/types/khop";
import {
  type DatasetPreset,
  readFileAsExtracted,
  sampleAudioFile,
  sampleCsvFile,
  sampleImageFile,
  sampleJsonFile,
} from "./input-sources";

export interface ParseRequest {
  text: string;
  /** Nội dung bài đăng bán hàng / thực đơn (tùy chọn — giúp AI hiểu đúng món & giá) */
  postContent?: string;
  file: ExtractedFileData | null;
  profile: MerchantProfileId;
  batchLabel: string;
  batchKind: OrderBatchKind;
}

interface OrderInputCardProps {
  open: boolean;
  onClose: () => void;
  isParsing: boolean;
  onSubmit: (req: ParseRequest) => void;
  onLoadDataset: (preset: DatasetPreset, label: string) => void;
  extensionVersion?: string | null;
  onOpenGroupGuide?: () => void;
}

const PROFILE_OPTIONS: Array<{ id: MerchantProfileId; label: string }> = [
  { id: "AUTO", label: "AI tự nhận diện" },
  { id: "FOOD_BOX", label: "Cơm, đồ ăn (hộp/phần)" },
  { id: "DRINK_CAFE", label: "Trà sữa, cà phê (ly)" },
  { id: "FRUIT_PRODUCE", label: "Trái cây (kg/trái)" },
  { id: "SNACK_GROCERY", label: "Ăn vặt (hũ/bịch/chục)" },
];

function nowLabel(): string {
  return new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
}

/** Popup "Thêm đơn": người bán tự dán comment, ảnh hoặc file để AI bóc thành đơn. */
export function OrderInputCard({
  open,
  onClose,
  isParsing,
  onSubmit,
  onLoadDataset,
  extensionVersion,
  onOpenGroupGuide,
}: OrderInputCardProps) {
  const [text, setText] = useState("");
  const [postContent, setPostContent] = useState("");
  const [showPostContext, setShowPostContext] = useState(false);
  const [file, setFile] = useState<ExtractedFileData | null>(null);
  const [profile, setProfile] = useState<MerchantProfileId>("AUTO");
  const [dragging, setDragging] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const privacy = useMemo(() => maskPIIBeforeAI(text), [text]);
  const canSubmit = Boolean(text.trim() || file);

  useEffect(() => {
    if (!menuOpen) return;
    const close = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [menuOpen]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const attachFile = async (f: File) => {
    let extracted: ExtractedFileData;
    try {
      extracted = await readFileAsExtracted(f);
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Không đọc được file này.");
      return;
    }
    setFile(extracted);
    if (extracted.textContent) setText(extracted.textContent);
  };

  const submit = (override?: Partial<ParseRequest>) => {
    const req: ParseRequest = {
      text,
      postContent: postContent.trim() || undefined,
      file,
      profile,
      batchLabel: file ? file.fileName : `Dán lúc ${nowLabel()}`,
      batchKind: file ? "FILE" : "PASTE",
      ...override,
    };
    if (!req.text.trim() && !req.file) return;
    onSubmit(req);
    onClose();
  };

  const runTextSample = (sample: string, label: string) => {
    setMenuOpen(false);
    setFile(null);
    setText(sample);
    submit({ text: sample, file: null, profile: "AUTO", batchLabel: label, batchKind: "SAMPLE" });
  };

  const runFileSample = (sample: ExtractedFileData, label: string) => {
    setMenuOpen(false);
    setFile(sample);
    setText(sample.textContent ?? "");
    submit({
      text: sample.textContent ?? "",
      file: sample,
      batchLabel: label,
      batchKind: "SAMPLE",
    });
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    for (const item of Array.from(e.clipboardData?.items ?? [])) {
      if (item.type.startsWith("image/")) {
        const f = item.getAsFile();
        if (!f) continue;
        e.preventDefault();
        attachFile(new File([f], "anh-dan-vao.png", { type: f.type || "image/png" }));
        return;
      }
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/45 p-4 pt-[8vh] backdrop-blur-xs"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
    <div role="dialog" aria-modal="true" aria-label="Thêm đơn từ comment" className="w-full max-w-2xl">
    <Card className="flex w-full flex-col shadow-xl">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-extrabold text-[#1A0512]">Thêm đơn từ comment</h3>
        </div>

        <div className="flex shrink-0 items-start gap-1.5">
        <div className="relative" ref={menuRef}>
          <Button
            variant="outline"
            size="sm"
            icon={<Wand2 className="h-3.5 w-3.5 text-[#3B82F6]" />}
            onClick={() => setMenuOpen((v) => !v)}
          >
            Dữ liệu mẫu
            <ChevronDown className="h-3.5 w-3.5" />
          </Button>
          {menuOpen && (
            <div className="absolute right-0 z-30 mt-1.5 w-64 rounded-xl border border-slate-200 bg-white p-1.5 text-xs shadow-lg">
              <MenuGroup title="Comment mẫu" />
              <MenuItem onClick={() => runTextSample(SAMPLE_CONDO_COMMENTS, "Mẫu: 10 đơn cơm tấm")}>
                10 đơn cơm tấm chung cư
              </MenuItem>
              <MenuItem
                onClick={() =>
                  runTextSample(MERCHANT_PROFILES.DRINK_CAFE.sampleComments, "Mẫu: trà sữa")
                }
              >
                Trà sữa, cà phê
              </MenuItem>
              <MenuItem
                onClick={() =>
                  runTextSample(MERCHANT_PROFILES.FRUIT_PRODUCE.sampleComments, "Mẫu: trái cây")
                }
              >
                Trái cây theo kg
              </MenuItem>
              <MenuItem
                onClick={() =>
                  runTextSample(MERCHANT_PROFILES.SNACK_GROCERY.sampleComments, "Mẫu: ăn vặt")
                }
              >
                Đồ ăn vặt
              </MenuItem>

              <MenuGroup title="Ảnh và file mẫu" />
              <MenuItem icon={<ImageIcon className="h-3.5 w-3.5" />} onClick={() => runFileSample(sampleImageFile(), "Mẫu: ảnh chụp nhóm Zalo")}>
                Ảnh chụp nhóm Zalo
              </MenuItem>
              <MenuItem icon={<Mic className="h-3.5 w-3.5" />} onClick={async () => runFileSample(await sampleAudioFile(), "Mẫu: file ghi âm")}>
                File ghi âm
              </MenuItem>
              <MenuItem icon={<FileText className="h-3.5 w-3.5" />} onClick={() => runFileSample(sampleCsvFile(), "Mẫu: file CSV")}>
                File CSV
              </MenuItem>
              <MenuItem icon={<FileText className="h-3.5 w-3.5" />} onClick={() => runFileSample(sampleJsonFile(), "Mẫu: file JSON")}>
                File JSON
              </MenuItem>

              <MenuGroup title="Bộ dữ liệu lớn (thử tải)" />
              {(
                [
                  ["ktx_30", "30 đơn KTX ĐHQG"],
                  ["comtam_50", "50 đơn giờ cao điểm"],
                  ["stress_100", "100 đơn stress-test"],
                ] as Array<[DatasetPreset, string]>
              ).map(([id, label]) => (
                <MenuItem
                  key={id}
                  onClick={() => {
                    setMenuOpen(false);
                    setFile(null);
                    onLoadDataset(id, `Mẫu: ${label}`);
                    onClose();
                  }}
                >
                  {label}
                </MenuItem>
              ))}
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          aria-label="Đóng"
        >
          <X className="h-4 w-4" />
        </button>
        </div>
      </div>

      <ol className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#4B5563]">
        {[
          "Dán nguyên bài Group + bình luận (hoặc tách riêng ngữ cảnh bài)",
          "Bấm “Lên đơn”",
          "Kiểm tra thẻ vàng, rồi gửi QR",
        ].map((step, i) => (
          <li key={step} className="inline-flex items-center gap-1.5">
            <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#A50064] text-[10px] font-bold text-white">
              {i + 1}
            </span>
            {step}
          </li>
        ))}
      </ol>

      {onOpenGroupGuide && (
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-purple-200 bg-purple-50/70 px-3 py-2 text-[11px] text-purple-950">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <Users className="h-3.5 w-3.5 text-[#7E22CE]" />
            Bán trên Group Facebook? Có thể đọc tự động 1-click &amp; real-time bằng Extension!
          </span>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenGroupGuide();
            }}
            className="inline-flex items-center gap-1 font-extrabold text-[#7E22CE] hover:underline cursor-pointer"
          >
            <Puzzle className="h-3.5 w-3.5" />
            {extensionVersion ? `Extension v${extensionVersion} LIVE` : "Cài Extension Group"}
          </button>
        </div>
      )}

      <div className="mt-3">
        <button
          type="button"
          onClick={() => setShowPostContext((v) => !v)}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#A50064] hover:underline cursor-pointer"
        >
          <FileText className="h-3.5 w-3.5" />
          {showPostContext
            ? "Ẩn ô nội dung bài đăng / thực đơn"
            : postContent.trim()
              ? "Đã dán ngữ cảnh bài đăng (bấm để sửa)"
              : "+ Dán riêng nội dung bài đăng / thực đơn (tùy chọn)"}
        </button>
        {showPostContext && (
          <textarea
            rows={4}
            value={postContent}
            onChange={(e) => setPostContent(e.target.value)}
            placeholder="Dán nội dung bài bán hàng (thực đơn, giá món, khung giờ, khu vực giao...) để AI hiểu đúng ngữ cảnh và áp đúng đơn giá của quán."
            className="mt-1.5 block w-full resize-none rounded-xl border border-pink-200 bg-pink-50/30 p-2.5 text-xs leading-relaxed text-[#1A0512] outline-none focus:border-[#A50064] focus:bg-white"
          />
        )}
      </div>

      <div
        className={`relative mt-2.5 flex-1 rounded-xl border bg-[#F8FAFC] transition ${
          dragging ? "border-[#3B82F6] bg-blue-50/60" : "border-slate-200 focus-within:border-[#A50064] focus-within:bg-white"
        }`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const f = e.dataTransfer.files?.[0];
          if (f) attachFile(f);
        }}
      >
        {file && (
          <div className="flex items-center gap-2 border-b border-slate-200 px-3 py-2">
            {file.kind === "IMAGE" && file.base64Data ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={file.base64Data} alt={file.fileName} className="h-10 w-14 rounded-md object-cover" />
            ) : (
              <span className="flex h-10 w-10 items-center justify-center rounded-md bg-white border border-slate-200 text-[#6B7280]">
                {file.kind === "AUDIO" ? <Mic className="h-4 w-4" /> : <FileText className="h-4 w-4" />}
              </span>
            )}
            <div className="min-w-0 flex-1 text-xs">
              <div className="truncate font-semibold text-[#1A0512]">{file.fileName}</div>
              <div className="text-[11px] text-[#6B7280]">
                {file.kind === "IMAGE" && "Ảnh — AI sẽ đọc các comment trong ảnh"}
                {file.kind === "AUDIO" && "Ghi âm — AI sẽ nghe và tách đơn"}
                {(file.kind === "CSV" || file.kind === "JSON" || file.kind === "TEXT") &&
                  `${file.rowCount ?? 0} dòng đã đọc vào ô bên dưới`}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setFile(null);
                if (file.textContent) setText("");
              }}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              aria-label="Bỏ file"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <textarea
          autoFocus
          rows={6}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onPaste={handlePaste}
          placeholder={
            "Dán bình luận khách đặt món — HOẶC copy nguyên cả bài bán hàng Facebook + các bình luận dán thẳng vào đây, AI sẽ tự hiểu thực đơn/giá của bài và tách từng đơn.\n\nHoặc Ctrl+V để dán ảnh chụp, kéo thả file vào đây."
          }
          className="block h-full min-h-[120px] w-full resize-none bg-transparent p-3 text-xs leading-relaxed text-[#1A0512] outline-none"
        />

        {dragging && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-xl text-sm font-bold text-[#3B82F6]">
            Thả ảnh hoặc file vào đây
          </div>
        )}
      </div>

      {privacy.totalMasked > 0 && (
        <div className="mt-2 inline-flex items-center gap-1.5 text-[11px] text-emerald-800">
          <ShieldCheck className="h-3.5 w-3.5" />
          Sẽ che {privacy.phoneCount} SĐT và {privacy.roomCount} số phòng trước khi gửi cho AI.
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <input
          ref={fileRef}
          type="file"
          accept="image/*,audio/*,.csv,.json,.txt"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) attachFile(f);
            e.target.value = "";
          }}
        />
        <Button
          variant="outline"
          size="sm"
          icon={<Paperclip className="h-3.5 w-3.5" />}
          onClick={() => fileRef.current?.click()}
        >
          Ảnh / file
        </Button>
        <label className="inline-flex items-center gap-1.5 text-[11px] text-[#6B7280]">
          Loại hàng
          <select
            value={profile}
            onChange={(e) => setProfile(e.target.value as MerchantProfileId)}
            className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-semibold text-[#1A0512] outline-none focus:border-[#A50064] cursor-pointer"
          >
            {PROFILE_OPTIONS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </label>
        <Button
          variant="primary"
          size="md"
          className="ml-auto min-w-[140px]"
          loading={isParsing}
          disabled={!canSubmit || isParsing}
          icon={<Sparkles className="h-4 w-4" />}
          onClick={() => submit()}
        >
          Lên đơn
        </Button>
      </div>
    </Card>
    </div>
    </div>
  );
}

function MenuGroup({ title }: { title: string }) {
  return (
    <div className="px-2 pb-1 pt-2 text-[10px] font-bold uppercase tracking-wide text-[#9CA3AF] first:pt-1">
      {title}
    </div>
  );
}

function MenuItem({
  children,
  icon,
  onClick,
}: {
  children: React.ReactNode;
  icon?: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left font-semibold text-[#1A0512] hover:bg-slate-100 cursor-pointer"
    >
      {icon && <span className="text-[#6B7280]">{icon}</span>}
      {children}
    </button>
  );
}
