import type { Metadata } from "next";
import { Anek_Latin } from "next/font/google";
import "./globals.css";
const anek = Anek_Latin({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-anek",
  display: "swap",
});
export const metadata: Metadata = {
  title: "SIKEPEL — Pelayanan Kelurahan",
  description:
    "Sistem Informasi Pelayanan Kelurahan. Pelayanan surat, data penduduk, dan arsip dalam satu aplikasi.",
  icons: { icon: "/assets/icon.webp" },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id" className={anek.variable}>
      <body>{children}</body>
    </html>
  );
}
