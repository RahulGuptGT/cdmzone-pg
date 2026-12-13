import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CDM Zone Payment Gateway — Zero-Fee UPI Gateway for Web & Apps",
  description:
    "Accept direct-to-bank UPI payments on your websites and mobile apps with a Razorpay-grade checkout, real-time Android & Email observers, and full white-label branding.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased min-h-screen bg-slate-50 text-slate-900">
        {children}
      </body>
    </html>
  );
}
