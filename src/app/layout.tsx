import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Meso & Diet — Training Blocks & Precision Diet",
    template: "%s | Meso & Diet",
  },
  description:
    "Mesocycle programming meets macro tracking. Methodology built by Ryan Haque.",
  applicationName: "Meso & Diet",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Meso & Diet",
  },
  openGraph: {
    title: "Meso & Diet",
    description:
      "Mesocycle programming meets macro tracking. Methodology built by Ryan Haque.",
    url: "https://www.mesoanddiet.com",
    siteName: "Meso & Diet",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Meso & Diet",
    description:
      "Mesocycle programming meets macro tracking. Methodology built by Ryan Haque.",
  },
  icons: {
    icon: "/icon-192.png",
    apple: "/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#09090b",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-dvh bg-emerald-500/15 text-emerald-200 antialiased pb-[env(safe-area-inset-bottom)]">
        {children}
        <footer className="border-t border-emerald-500/30 px-4 py-6 text-center text-xs text-emerald-200">
          Meso &amp; Diet — Mesocycle Programming Meets Macro Tracking ·
          Methodology built by Ryan Haque
        </footer>
      </body>
    </html>
  );
}
