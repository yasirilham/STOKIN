import type { Metadata, Viewport } from "next";
import { AppShell } from "@/components/layout/AppShell";
import { ServiceWorkerRegister } from "@/components/pwa/ServiceWorkerRegister";
import { getAccountContext } from "@/lib/auth/session";
import "./globals.css";

export const metadata: Metadata = {
  title: "Stokin — Pencatatan Stok UMKM",
  description:
    "Sistem pencatatan stok barang berbasis PWA untuk UMKM toko kelontong dan sembako.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: "/icons/icon-192.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#059669",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const ctx = await getAccountContext();

  return (
    <html lang="id">
      <body className="antialiased">
        <ServiceWorkerRegister />
        <AppShell
          isAuthenticated={Boolean(ctx.user)}
          userEmail={ctx.user?.email ?? null}
          storeId={ctx.store?.id ?? null}
          storeName={ctx.store?.name ?? null}
          licensePlan={ctx.license?.plan ?? null}
          licenseActive={ctx.status === "active"}
        >
          {children}
        </AppShell>
      </body>
    </html>
  );
}
