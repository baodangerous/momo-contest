import type { Order } from "@/types/khop";

/**
 * Bản chụp đơn gửi kèm request để server nào cũng xử lý được (xem adoptClientOrder).
 * Bỏ comment gốc đã khôi phục PII, thông tin giao hàng và ảnh chụp: những thứ chỉ được nằm trên máy người bán.
 */
export function toServerSnapshot(order: Order): Order {
  const { rawComment: _raw, delivery: _delivery, sourceImage: _image, ...safe } = order;
  return safe as Order;
}
