import "@fontsource/outfit/400.css";
import "@fontsource/outfit/500.css";
import "@fontsource/outfit/600.css";
import "@fontsource/outfit/700.css";
import "@fontsource/outfit/800.css";
import "remixicon/fonts/remixicon.css";
import "./globals.css";
import ServiceWorkerRegister from "./components/ServiceWorkerRegister";

export const metadata = {
  title: "My Overtime BD",
  description: "RMG Salary, Overtime & Pay Slip Tracker — 100% Offline, On-Device",
  manifest: "/manifest.json?v=330",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "My Overtime BD",
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05050a",
};

export default function RootLayout({ children }) {
  return (
    <html lang="bn">
      <head>
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <link rel="icon" type="image/png" href="/icon-192.png" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
      </head>
      <body style={{ fontFamily: "'Outfit', sans-serif" }}>
        <ServiceWorkerRegister />
        {children}
      </body>
    </html>
  );
}
