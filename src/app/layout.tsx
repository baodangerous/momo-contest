import type { Metadata, Viewport } from "next";
import "./globals.css";

export const viewport: Viewport = {
  themeColor: "#a50064",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  title: "Tin Ting — Dán comment chốt đơn, ra danh sách nấu và QR thu tiền trong 10 giây",
  description:
    "Dán comment chốt đơn, ra danh sách nấu và QR thu tiền. Tiền về là tự đánh dấu đã trả — không cần cộng đơn, không cần dò sao kê.",
  referrer: "strict-origin-when-cross-origin",
  openGraph: {
    type: "website",
    locale: "vi_VN",
    title: "Tin Ting — Dán comment chốt đơn, ra danh sách nấu và QR thu tiền trong 10 giây",
    description:
      "Lên đơn tự động từ tin nhắn Zalo/Facebook, ảnh, ghi âm; ẩn SĐT & số phòng trước khi phân tích; tạo QR thu tiền và tự đánh dấu khi tiền về.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Tin Ting — Dán comment chốt đơn, ra danh sách nấu và QR thu tiền trong 10 giây",
    description:
      "Dán comment chốt đơn cho người bán đồ ăn KTX, chung cư — ra danh sách nấu và QR thu tiền, tiền về tự đánh dấu đã trả.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen text-[#1A0512] antialiased">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-[#A50064] focus:px-4 focus:py-2 focus:text-xs focus:font-bold focus:text-white focus:shadow-lg"
        >
          Chuyển tới nội dung chính
        </a>
        {children}
      </body>
    </html>
  );
}
