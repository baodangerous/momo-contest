import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Điều khoản sử dụng (Terms of Service) — Tin Ting",
  description: "Điều khoản sử dụng dịch vụ quản lý đơn hàng và đối soát Tin Ting.",
};

export default function TermsOfServicePage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-10 text-[#1A0512]">
      <div className="mb-6 flex items-center justify-between gap-4 border-b border-pink-100 pb-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#A50064]">
            Tin Ting · Legal
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight">
            Điều khoản sử dụng / Terms of Service
          </h1>
          <p className="mt-1 text-xs text-[#6B7280]">
            Cập nhật lần cuối / Last updated: 30/11/2026
          </p>
        </div>
        <Link
          href="/"
          className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-[#1A0512] hover:border-pink-200 hover:text-[#A50064]"
        >
          ← Quay lại Tin Ting
        </Link>
      </div>

      <article className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 text-sm leading-relaxed text-[#374151] shadow-2xs">
        <section className="space-y-2">
          <h2 className="text-base font-extrabold text-[#1A0512]">
            1. Phạm vi dịch vụ / Scope of Service
          </h2>
          <p>
            Tin Ting cung cấp công cụ hỗ trợ chủ quán tổng hợp bình luận đặt hàng từ bài viết trên
            Facebook Fanpage mà họ quản lý, tạo mã đơn VietQR và đối soát giao dịch qua webhook ngân
            hàng. Tin Ting không giữ tiền hộ và không phải trung gian thanh toán.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-extrabold text-[#1A0512]">
            2. Trách nhiệm của người dùng / User Responsibilities
          </h2>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              Chỉ kết nối các Facebook Fanpage mà bạn có quyền quản trị hợp pháp và tuân thủ Chính
              sách Nền tảng của Meta.
            </li>
            <li>
              Kiểm tra lại các đơn có độ tin cậy thấp (thẻ màu vàng) trước khi chế biến và giao hàng
              cho khách.
            </li>
            <li>
              Bảo mật thông tin tài khoản ngân hàng / webhook secret của riêng bạn khi cấu hình đối
              soát tự động.
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-extrabold text-[#1A0512]">
            3. Quyền riêng tư &amp; Xóa dữ liệu / Privacy &amp; Deletion
          </h2>
          <p>
            Việc sử dụng Tin Ting tuân theo{" "}
            <Link href="/privacy" className="font-bold text-[#A50064] underline">
              Chính sách quyền riêng tư
            </Link>{" "}
            và{" "}
            <Link href="/data-deletion" className="font-bold text-[#A50064] underline">
              Chính sách xóa dữ liệu người dùng
            </Link>
            .
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-extrabold text-[#1A0512]">
            4. Liên hệ / Contact
          </h2>
          <p>
            Liên hệ hỗ trợ:{" "}
            <a
              href="mailto:nguyenlebaodang.work@gmail.com"
              className="font-bold text-[#A50064] underline"
            >
              nguyenlebaodang.work@gmail.com
            </a>
            .
          </p>
        </section>
      </article>
    </main>
  );
}
