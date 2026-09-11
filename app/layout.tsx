import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Spritefield — an endless canvas of free game assets",
  description: "Explore CC0 game sprites and textures. Just start typing to bring the closest matches to the top of an endless canvas.",
  other: {
    "codex-preview": "development",
  },
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
