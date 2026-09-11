import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Spritefield — an endless canvas of free game assets",
  description: "Explore royalty-free game sprites, icons, textures, and 3D models. Type anywhere to search thousands of original-source assets, with APIs and a skill for agents.",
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
