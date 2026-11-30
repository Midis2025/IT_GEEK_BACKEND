import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "IT Geek CRM – Customer Support & Enquiry Management",
  description: "Enterprise CRM and Operations Management for IT Geek Australia",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen bg-[#F8FAFC] text-[#0A192F]">{children}</body>
    </html>
  );
}
