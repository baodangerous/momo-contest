import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Chính sách quyền riêng tư (Privacy Policy) — Tin Ting",
  description:
    "Chính sách thu thập, xử lý và bảo vệ dữ liệu người dùng của ứng dụng Tin Ting.",
};

export default function PrivacyPolicyPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-10 text-[#1A0512]">
      <div className="mb-6 flex items-center justify-between gap-4 border-b border-pink-100 pb-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#A50064]">
            Tin Ting · Legal &amp; Privacy
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight">
            Chính sách quyền riêng tư / Privacy Policy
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

      <article className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 text-sm leading-relaxed text-[#374151] shadow-2xs">
        <section className="space-y-2">
          <h2 className="text-base font-extrabold text-[#1A0512]">
            1. Giới thiệu / Overview
          </h2>
          <p>
            <b>Tin Ting</b> (<code>https://momo-tin-ting.vercel.app</code>) là ứng dụng hỗ trợ chủ quán
            và người bán hàng cộng đồng đọc bình luận đặt món từ bài viết Facebook Fanpage mà họ
            quản lý, tổng hợp danh sách nấu bếp và đối soát chuyển khoản VietQR.
          </p>
          <p className="text-xs text-[#6B7280]">
            Tin Ting is a merchant order-management web application that helps sellers read order
            comments from Facebook Pages they manage, organize kitchen preparation, and reconcile
            VietQR bank transfers.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-extrabold text-[#1A0512]">
            2. Dữ liệu chúng tôi thu thập / Data We Collect
          </h2>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              <b>Thông tin tài khoản Facebook cơ bản (public_profile):</b> Mã định danh tài khoản
              (Facebook User ID) và tên hiển thị để tạo phiên đăng nhập và phân tách không gian dữ
              liệu giữa từng chủ quán.
            </li>
            <li>
              <b>Danh sách Fanpage bạn quản lý (pages_show_list):</b> Tên Fanpage, mã Fanpage và
              Page Access Token tạm thời phía máy chủ để bạn chọn đúng trang bán hàng cần đồng bộ.
            </li>
            <li>
              <b>Bài viết &amp; bình luận trên Fanpage (pages_read_engagement, pages_read_user_content):</b>{" "}
              Nội dung bài đăng bán hàng (thực đơn, đơn giá) và bình luận đặt món của khách trên
              đúng các bài viết bạn chọn để tạo đơn hàng.
            </li>
            <li>
              <b>Thông tin đơn hàng &amp; đối soát:</b> Danh sách món, số lượng, điểm nhận công
              khai và trạng thái thanh toán do webhook ngân hàng (SePay, Casso, payOS) gửi về khi
              chủ quán chủ động kết nối.
            </li>
          </ul>
          <p className="text-xs text-[#6B7280]">
            Tin Ting does not post on your behalf, does not read private messages (Messenger), and
            does not sell or share your data with third-party advertisers.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-extrabold text-[#1A0512]">
            3. Cơ chế bảo vệ dữ liệu &amp; quyền riêng tư / Privacy Safeguards
          </h2>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              <b>Che thông tin nhạy cảm trước khi gọi AI:</b> Số điện thoại Việt Nam và số phòng/căn
              hộ trong bình luận được thay thế bằng token dạng <code>[PHONE_MASKED_*]</code> và{" "}
              <code>[UNIT_MASKED_*]</code> trên trình duyệt trước khi gửi nội dung đơn hàng cho mô
              hình AI trích xuất món.
            </li>
            <li>
              <b>Lưu trữ token an toàn phía máy chủ:</b> Facebook Access Token và User ID được lưu
              trong cookie <code>httpOnly</code> phía server; <code>FACEBOOK_APP_SECRET</code> không
              bao giờ lộ ra trình duyệt.
            </li>
            <li>
              <b>Tự xóa thông tin giao hàng sau khi hoàn tất:</b> Khi đơn được đánh dấu đã giao
              (<code>DELIVERED</code>), số phòng và SĐT giao hàng tạm thời được xóa khỏi bản ghi đơn
              hàng.
            </li>
            <li>
              <b>Tách biệt dữ liệu giữa các tài khoản:</b> Đơn hàng của mỗi chủ quán gắn với{" "}
              <code>sellerId</code> riêng (theo Facebook User ID) và không chia sẻ sang tài khoản
              khác.
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-extrabold text-[#1A0512]">
            4. Quyền thu hồi &amp; xóa dữ liệu / Data Retention &amp; Deletion
          </h2>
          <p>
            Bạn có thể đăng xuất, thu hồi quyền truy cập của Tin Ting trong phần{" "}
            <b>Cài đặt Facebook → Ứng dụng và trang web</b>, hoặc yêu cầu xóa toàn bộ dữ liệu tài
            khoản bất cứ lúc nào. Xem hướng dẫn chi tiết tại{" "}
            <Link href="/data-deletion" className="font-bold text-[#A50064] underline">
              Trang hướng dẫn xóa dữ liệu (/data-deletion)
            </Link>
            .
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-extrabold text-[#1A0512]">
            5. Liên hệ / Contact
          </h2>
          <p>
            Mọi thắc mắc hoặc yêu cầu liên quan đến quyền riêng tư, vui lòng liên hệ đội phát triển{" "}
            <b>Tin Ting (Đội Frozen III)</b> qua email:{" "}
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
