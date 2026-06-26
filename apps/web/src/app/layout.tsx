import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "RHub",
  description: "Plataforma de gestão estratégica da RH Cursos",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
