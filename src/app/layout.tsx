import type { Metadata, Viewport } from "next";
import VisitorCounter from "@/components/VisitorCounter";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://www.mesoanddiet.com"),
  title: {
    default: "Meso & Diet: workouts and diet in one place",
    template: "%s | Meso & Diet",
  },
  description:
    "Log your workouts, follow your meals and work with a coach, all in one simple app.",
  applicationName: "Meso & Diet",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Meso & Diet",
  },
  openGraph: {
    title: "Meso & Diet",
    description:
      "Log your workouts, follow your meals and work with a coach, all in one simple app.",
    url: "https://www.mesoanddiet.com",
    siteName: "Meso & Diet",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Meso & Diet",
    description:
      "Log your workouts, follow your meals and work with a coach, all in one simple app.",
  },
  icons: {
    icon: ["/icon.svg", "/icon-192.png"],
    apple: "/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#0a0a0b",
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
      <body className="min-h-dvh bg-ink text-fg antialiased pb-[env(safe-area-inset-bottom)]">
        {children}
        <VisitorCounter />
      </body>
    </html>
  );
}
