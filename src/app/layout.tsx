import type { Metadata, Viewport } from "next";
import "./globals.css";

export const viewport: Viewport = {
  themeColor: "#a50064",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  title: "Tin Ting — Comment thành đơn · Tiền về tự khớp",
  description:
    "Tự động gom đơn từ Facebook Group, Fanpage, Zalo; tạo QR thu tiền và tự đánh dấu khi tiền về.",
  manifest: "/manifest.json",
  referrer: "strict-origin-when-cross-origin",
  openGraph: {
    type: "website",
    locale: "vi_VN",
    title: "Tin Ting — Comment thành đơn · Tiền về tự khớp",
    description:
      "Gom đơn tự động từ bình luận Facebook, tạo QR thu tiền và tự khớp thanh toán.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Tin Ting — Comment thành đơn · Tiền về tự khớp",
    description:
      "Gom đơn tự động từ bình luận Facebook, tạo QR thu tiền và tự khớp thanh toán.",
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
          href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700;800&family=Playfair+Display:ital,wght@1,700;1,800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen font-sans text-[#1A0512] antialiased">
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
