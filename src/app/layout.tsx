import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Khớp — MoMo Khớp AI | 1 Lõi AI – 2 Cổng vào",
  description:
    "Biến đơn hàng hỗn loạn thành đơn có mã, tiền về tự khớp real-time, chặn lừa đảo 2 chiều.",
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
      <body className="min-h-screen bg-[#F8FAFC] text-[#111827] antialiased">
        {children}
      </body>
    </html>
  );
}
