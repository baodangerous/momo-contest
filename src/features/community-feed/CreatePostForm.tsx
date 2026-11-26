"use client";

import React, { useRef, useState } from "react";
import { ImagePlus, Send, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import type { FoodPost } from "./types";

interface CreatePostFormProps {
  onPublish: (post: FoodPost) => void;
  onCancel: () => void;
}

export function CreatePostForm({ onPublish, onCancel }: CreatePostFormProps) {
  const [shopName, setShopName] = useState("Bếp Cư Dân Mới");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dropOffZone, setDropOffZone] = useState("Rào cổng sau Khu B • Sảnh S2");
  const [cutoffTime, setCutoffTime] = useState("Chốt đơn 18:00");
  const [menuRaw, setMenuRaw] = useState("Sườn bì:40000, Trà tắc:15000");
  const [photoUrl, setPhotoUrl] = useState<string | undefined>(undefined);
  const fileRef = useRef<HTMLInputElement>(null);

  const handlePhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => setPhotoUrl(String(reader.result || ""));
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const menuItems = menuRaw
      .split(",")
      .map((pair) => {
        const [name, p] = pair.split(":");
        return {
          name: (name || "").trim(),
          price: Math.max(5000, Number((p || "40000").replace(/\D/g, "")) || 40000),
        };
      })
      .filter((m) => m.name);

    onPublish({
      id: `post-${Date.now()}`,
      sellerName: shopName.trim() || "Cư dân mở gom",
      shopName: shopName.trim() || "Bếp Cư Dân",
      trustLevel: "NEW",
      verifiedCount: 0,
      title: title.trim(),
      description:
        description.trim() ||
        "Bình luận món + điểm nhận bên dưới, Tin Ting tự tạo mã đơn & VietQR khớp tiền!",
      dropOffZone: dropOffZone.trim() || "Điểm giao chung",
      cutoffTime: cutoffTime.trim() || "Chốt trong ngày",
      imageUrl: photoUrl,
      accentGradient: "from-[#A50064] via-[#7C3AED] to-[#3B82F6]",
      menuItems:
        menuItems.length > 0 ? menuItems : [{ name: "Món chính", price: 40000 }],
      comments: [],
      createdAt: "Vừa đăng",
    });
  };

  return (
    <Card className="border-[#A50064]/25 bg-gradient-to-br from-white to-pink-50/40">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-extrabold text-[#1A0512]">
          Đăng bài gom đồ ăn mới lên Cộng đồng Tin Ting
        </h3>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Tiêu đề bài gom (VD: Gom Trà Sữa & Bánh Tráng Trộn KTX Khu B)..."
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-[#A50064]"
            required
          />
          <input
            value={shopName}
            onChange={(e) => setShopName(e.target.value)}
            placeholder="Tên bếp / người gom"
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium outline-none focus:border-[#A50064]"
          />
        </div>

        <textarea
          rows={2}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Mô tả món ăn, ưu đãi free ship rào cổng/sảnh..."
          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-[#A50064] resize-none"
        />

        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
          <input
            value={dropOffZone}
            onChange={(e) => setDropOffZone(e.target.value)}
            placeholder="Điểm giao (Rào cổng, Sảnh, Tòa...)"
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-[#A50064]"
          />
          <input
            value={cutoffTime}
            onChange={(e) => setCutoffTime(e.target.value)}
            placeholder="Giờ chốt (VD: Chốt 17:30)"
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-[#A50064]"
          />
          <input
            value={menuRaw}
            onChange={(e) => setMenuRaw(e.target.value)}
            placeholder="Menu (Tên:Giá, Tên:Giá)"
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-[#A50064]"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              onChange={handlePhoto}
              className="hidden"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              icon={<ImagePlus className="h-3.5 w-3.5 text-[#3B82F6]" />}
              onClick={() => fileRef.current?.click()}
            >
              {photoUrl ? "Đổi ảnh món ăn" : "Tải ảnh món ăn thật"}
            </Button>
            {photoUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={photoUrl}
                alt="Preview"
                className="h-9 w-14 rounded-lg object-cover border border-slate-200"
              />
            )}
          </div>

          <Button
            type="submit"
            variant="primary"
            size="sm"
            icon={<Send className="h-3.5 w-3.5" />}
          >
            Đăng bài lên Cộng đồng
          </Button>
        </div>
      </form>
    </Card>
  );
}

