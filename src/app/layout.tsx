import type { Metadata, Viewport } from "next";
import "./globals.css";

export const viewport: Viewport = {
  themeColor: "#a50064",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  title: "Tin Ting — Tin nhắn thành Niềm tin, Tiền về tự Ting",
  description:
    "Tin: Tin nhắn đặt món & Niềm tin hồ sơ uy tín thật. Ting: Tiếng tiền về tự khớp đúng đơn, đủ số.",
  referrer: "strict-origin-when-cross-origin",
  openGraph: {
    type: "website",
    locale: "vi_VN",
    title: "Tin Ting — Tin nhắn thành Niềm tin, Tiền về tự Ting",
    description:
      "Bóc đơn đa dữ liệu (Tin nhắn, Ảnh, Audio, CSV, JSON), ẩn danh PII 100%, VietQR động & tự khớp Webhook real-time.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Tin Ting — Tin nhắn thành Niềm tin, Tiền về tự Ting",
    description:
      "Bóc đơn AI cho người bán online trong nhóm chung cư, KTX — tiền về tự khớp đúng đơn, đủ số.",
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
