import type { Metadata, Viewport } from "next";
import "./globals.css";

// No web fonts: the phone's own system font loads instantly.
export const metadata: Metadata = {
  title: "Office Lunch",
  description: "The office's daily lunch order sheet",
  applicationName: "Office Lunch",
  appleWebApp: { capable: true, title: "Office Lunch", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#161c25" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
