import type { SourceBox } from "@/types/khop";

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

/**
 * Cắt đúng vùng comment trong ảnh chụp màn hình theo khung AI trả về
 * ([ymin, xmin, ymax, xmax], chuẩn hóa 0–1000). Chạy hoàn toàn trên trình duyệt.
 */
export async function cropSourceBox(
  imageDataUrl: string,
  box: SourceBox,
  paddingPct = 1.5
): Promise<string> {
  const img = await loadImage(imageDataUrl);
  const W = img.naturalWidth;
  const H = img.naturalHeight;
  const pad = paddingPct * 10;
  const [ymin, xmin, ymax, xmax] = box;
  const x0 = Math.max(0, ((xmin - pad) / 1000) * W);
  const y0 = Math.max(0, ((ymin - pad) / 1000) * H);
  const x1 = Math.min(W, ((xmax + pad) / 1000) * W);
  const y1 = Math.min(H, ((ymax + pad) / 1000) * H);
  const w = Math.max(1, Math.round(x1 - x0));
  const h = Math.max(1, Math.round(y1 - y0));

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return imageDataUrl;
  ctx.drawImage(img, x0, y0, w, h, 0, 0, w, h);
  return canvas.toDataURL("image/jpeg", 0.88);
}

/** Gắn ảnh comment gốc vào từng đơn bóc từ cùng một ảnh chụp. */
export async function attachSourceImages<
  T extends { sourceBox?: SourceBox; sourceImage?: string }
>(orders: T[], screenshotDataUrl: string): Promise<T[]> {
  return Promise.all(
    orders.map(async (o) => {
      if (!o.sourceBox) return { ...o, sourceImage: screenshotDataUrl };
      try {
        return { ...o, sourceImage: await cropSourceBox(screenshotDataUrl, o.sourceBox) };
      } catch {
        return { ...o, sourceImage: screenshotDataUrl };
      }
    })
  );
}
