import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Xóa dữ liệu người dùng (User Data Deletion) — Tin Ting",
  description:
    "Hướng dẫn xóa toàn bộ dữ liệu và ngắt kết nối tài khoản Facebook khỏi ứng dụng Tin Ting.",
};

export default async function DataDeletionPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>;
}) {
  const { code } = await searchParams;

  return (
    <main className="mx-auto max-w-3xl px-4 py-10 text-[#1A0512]">
      <div className="mb-6 flex items-center justify-between gap-4 border-b border-pink-100 pb-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#A50064]">
            Tin Ting · User Data Deletion
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight">
            Hướng dẫn xóa dữ liệu người dùng / Data Deletion Instructions
          </h1>
        </div>
        <Link
          href="/"
          className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-[#1A0512] hover:border-pink-200 hover:text-[#A50064]"
        >
          ← Quay lại Tin Ting
        </Link>
      </div>

      {code && (
        <div className="mb-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950">
          <div className="font-extrabold">Yêu cầu xóa dữ liệu đã được xử lý / Deletion Confirmed</div>
          <p className="mt-1 text-xs text-emerald-800">
            Mã xác nhận (Confirmation Code):{" "}
            <code className="rounded bg-white px-2 py-0.5 font-mono font-bold text-[#1A0512]">
              {code}
            </code>
          </p>
          <p className="mt-1 text-xs text-emerald-800">
            Toàn bộ phiên đăng nhập, đơn hàng và danh sách cảnh báo gắn với tài khoản Facebook của
            bạn trên máy chủ Tin Ting đã được xóa sạch.
          </p>
        </div>
      )}

      <article className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 text-sm leading-relaxed text-[#374151] shadow-2xs">
        <section className="space-y-2">
          <h2 className="text-base font-extrabold text-[#1A0512]">
            Cách 1: Xóa trực tiếp từ Facebook (Tự động qua Data Deletion Callback)
          </h2>
          <ol className="list-decimal space-y-1.5 pl-5">
            <li>
              Mở Facebook → vào <b>Cài đặt &amp; quyền riêng tư</b> → <b>Cài đặt</b> →{" "}
              <b>Ứng dụng và trang web (Apps and Websites)</b>.
            </li>
            <li>
              Tìm ứng dụng <b>Tin Ting</b> và bấm <b>Gỡ (Remove)</b>.
            </li>
            <li>
              Chọn <b>Gửi yêu cầu xóa dữ liệu</b> — Facebook sẽ gọi trực tiếp về API{" "}
              <code>https://momo-tin-ting.vercel.app/api/auth/facebook/data-deletion</code> để tự động
              xóa dữ liệu gắn với Facebook User ID của bạn và trả mã xác nhận.
            </li>
          </ol>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-extrabold text-[#1A0512]">
            Cách 2: Đăng xuất &amp; xóa dữ liệu trực tiếp trong ứng dụng Tin Ting
          </h2>
          <ol className="list-decimal space-y-1.5 pl-5">
            <li>Mở thanh tài khoản ở góc phải trên cùng của Tin Ting.</li>
            <li>
              Bấm <b>Đăng xuất</b> — hệ thống sẽ xóa ngay toàn bộ cookie phiên Facebook (
              <code>tt_fb_token</code>, <code>tt_fb_uid</code>, <code>tt_fb_name</code>) trên máy
              chủ và xóa cache bài viết trong trình duyệt.
            </li>
          </ol>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-extrabold text-[#1A0512]">
            Cách 3: Gửi yêu cầu xóa thủ công qua Email
          </h2>
          <p>
            Gửi email tới{" "}
            <a
              href="mailto:nguyenlebaodang.work@gmail.com?subject=Yeu%20cau%20xoa%20du%20lieu%20Tin%20Ting"
              className="font-bold text-[#A50064] underline"
            >
              nguyenlebaodang.work@gmail.com
            </a>{" "}
            kèm tên hiển thị hoặc Facebook User ID. Chúng tôi sẽ hoàn tất xóa toàn bộ dữ liệu liên
            quan trong vòng 24 giờ làm việc.
          </p>
        </section>
      </article>
    </main>
  );
}
