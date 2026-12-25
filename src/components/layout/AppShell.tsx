"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpFromLine,
  ClipboardList,
  History,
  Home,
  KeyRound,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Package,
  Receipt,
  RefreshCw,
  Settings,
  ShoppingCart,
  Store,
  Tags,
  TrendingUp,
  Truck,
  UserPlus,
  X,
} from "lucide-react";
import { getNavItems, type NavIconName, type NavItem } from "@/lib/navigation";
import { logoutAction } from "@/app/actions/auth";
import { countUnsyncedMovements } from "@/lib/offline/db";
import { OfflineStatusBanner } from "@/components/offline/OfflineStatusBanner";

export interface AppShellProps {
  children: React.ReactNode;
  isAuthenticated: boolean;
  userEmail?: string | null;
  storeId?: string | null;
  storeName?: string | null;
  licensePlan?: string | null;
  licenseActive?: boolean;
}

function NavIcon({
  name,
  className,
}: {
  name: NavIconName;
  className?: string;
}) {
  switch (name) {
    case "activity":
      return <Activity className={className} aria-hidden="true" />;
    case "store":
      return <Store className={className} aria-hidden="true" />;
    case "key":
      return <KeyRound className={className} aria-hidden="true" />;
    case "login":
      return <LogIn className={className} aria-hidden="true" />;
    case "register":
      return <UserPlus className={className} aria-hidden="true" />;
    case "tags":
      return <Tags className={className} aria-hidden="true" />;
    case "package":
      return <Package className={className} aria-hidden="true" />;
    case "dashboard":
      return <LayoutDashboard className={className} aria-hidden="true" />;
    case "in":
      return <ArrowDownToLine className={className} aria-hidden="true" />;
    case "out":
      return <ArrowUpFromLine className={className} aria-hidden="true" />;
    case "history":
      return <History className={className} aria-hidden="true" />;
    case "alert":
      return <AlertTriangle className={className} aria-hidden="true" />;
    case "report":
      return <ClipboardList className={className} aria-hidden="true" />;
    case "sync":
      return <RefreshCw className={className} aria-hidden="true" />;
    case "settings":
      return <Settings className={className} aria-hidden="true" />;
    case "truck":
      return <Truck className={className} aria-hidden="true" />;
    case "cart":
      return <ShoppingCart className={className} aria-hidden="true" />;
    case "pos":
      return <Receipt className={className} aria-hidden="true" />;
    case "salesReport":
      return <TrendingUp className={className} aria-hidden="true" />;
    default:
      return <Home className={className} aria-hidden="true" />;
  }
}

function NavLinkItem({
  item,
  isActive,
  variant,
  onClick,
}: {
  item: NavItem;
  isActive: boolean;
  variant: "sidebar" | "drawer" | "bottom";
  onClick?: () => void;
}) {
  if (variant === "bottom") {
    return (
      <Link
        href={item.href}
        className={`flex flex-col items-center justify-center min-h-[52px] py-1.5 text-[11px] font-medium ${
          isActive ? "text-emerald-700" : "text-slate-500 hover:text-slate-900"
        }`}
      >
        <NavIcon
          name={item.iconName}
          className={`h-5 w-5 mb-0.5 ${
            isActive ? "text-emerald-600" : "text-slate-400"
          }`}
        />
        <span className="truncate max-w-full px-1">{item.label}</span>
      </Link>
    );
  }

  return (
    <Link
      href={item.href}
      onClick={onClick}
      className={`flex items-center gap-3 rounded-lg px-3 min-h-[44px] text-sm font-medium transition-colors ${
        isActive
          ? "bg-emerald-50 text-emerald-800"
          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
      }`}
    >
      <NavIcon
        name={item.iconName}
        className={`h-4 w-4 shrink-0 ${
          isActive ? "text-emerald-600" : "text-slate-400"
        }`}
      />
      <div className="min-w-0">
        <p className="truncate">{item.label}</p>
        {variant === "drawer" && (
          <p className="text-xs font-normal text-slate-500 truncate">
            {item.description}
          </p>
        )}
      </div>
    </Link>
  );
}

export function AppShell({
  children,
  isAuthenticated,
  userEmail,
  storeId,
  storeName,
  licensePlan,
  licenseActive,
}: AppShellProps) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [pendingLogoutCount, setPendingLogoutCount] = useState<number | null>(
    null
  );
  const navItems = getNavItems(
    isAuthenticated,
    Boolean(licenseActive),
    licensePlan
  );

  async function handleLogoutClick() {
    const counts = await countUnsyncedMovements(storeId ?? undefined);
    if (counts.totalUnsynced > 0) {
      setPendingLogoutCount(counts.totalUnsynced);
      return;
    }
    await logoutAction();
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col md:flex-row">
      {/* Sidebar Desktop */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-white border-r border-slate-200">
        <div className="flex items-center gap-3 px-5 py-4 border-b border-slate-200">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-600 text-white">
            <Package className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-base font-bold tracking-tight text-slate-900 truncate">
              {storeName || "Stokin"}
            </p>
            <p className="text-xs text-slate-500 truncate">
              {isAuthenticated ? userEmail || "Pemilik Toko" : "Catat Stok UMKM"}
            </p>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Navigasi Utama">
          {navItems.map((item) => (
            <NavLinkItem
              key={item.href}
              item={item}
              isActive={pathname === item.href}
              variant="sidebar"
            />
          ))}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-3">
          {isAuthenticated ? (
            <>
              <div className="rounded-lg bg-slate-50 px-3 py-2 border border-slate-200">
                <p className="text-xs font-semibold text-slate-700">
                  {licenseActive
                    ? `Lisensi ${licensePlan?.toUpperCase() ?? ""} Aktif`
                    : "Lisensi Belum Aktif"}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {storeName ? "Toko terdaftar" : "Lengkapi profil toko"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleLogoutClick()}
                className="w-full flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 min-h-[40px] text-sm font-medium text-slate-700 hover:bg-slate-100 transition-colors"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>Keluar</span>
              </button>
            </>
          ) : (
            <div className="rounded-lg bg-slate-50 px-3 py-2 border border-slate-200">
              <p className="text-xs font-semibold text-slate-700">MVP — Tahap 2</p>
              <p className="text-xs text-slate-500 mt-0.5">
                Akun, Toko &amp; Lisensi
              </p>
            </div>
          )}
        </div>
      </aside>

      {/* Header Mobile */}
      <header className="md:hidden sticky top-0 z-30 bg-white border-b border-slate-200">
        <div className="flex items-center justify-between px-4 py-2.5">
          <Link href="/" className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white">
              <Package className="h-4 w-4" aria-hidden="true" />
            </div>
            <span className="text-base font-bold text-slate-900 truncate">
              {storeName || "Stokin"}
            </span>
          </Link>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="inline-flex items-center justify-center rounded-lg min-h-[44px] min-w-[44px] text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            aria-label={mobileMenuOpen ? "Tutup menu" : "Buka menu"}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>

        {mobileMenuOpen && (
          <nav
            className="border-t border-slate-200 bg-white px-4 py-3 space-y-1"
            aria-label="Navigasi Seluler"
          >
            {navItems.map((item) => (
              <NavLinkItem
                key={item.href}
                item={item}
                isActive={pathname === item.href}
                variant="drawer"
                onClick={() => setMobileMenuOpen(false)}
              />
            ))}
            {isAuthenticated && (
              <div className="pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    void handleLogoutClick();
                  }}
                  className="w-full flex items-center gap-3 rounded-lg px-3 min-h-[44px] text-sm font-medium text-rose-700 hover:bg-rose-50"
                >
                  <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Keluar</span>
                </button>
              </div>
            )}
          </nav>
        )}
      </header>

      {/* Konten Utama */}
      <div className="flex-1 md:pl-64 flex flex-col pb-20 md:pb-8">
        <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <OfflineStatusBanner
            storeId={storeId}
            licenseActive={licenseActive}
          />
          {pendingLogoutCount !== null && (
            <div
              role="alertdialog"
              aria-modal="true"
              className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-3"
            >
              <p className="text-sm font-semibold text-amber-950">
                Peringatan: Ada {pendingLogoutCount} transaksi offline belum
                tersinkron
              </p>
              <p className="text-xs text-amber-900">
                Data antrean tetap tersimpan di browser ini, tetapi Anda perlu
                masuk kembali dengan akun toko yang sama untuk
                menyinkronkannya. Sebaiknya sinkronkan terlebih dahulu sebelum
                keluar.
              </p>
              <div className="flex flex-wrap gap-2">
                <Link
                  href="/status-sinkronisasi"
                  onClick={() => setPendingLogoutCount(null)}
                  className="inline-flex items-center rounded-lg bg-emerald-600 px-3 min-h-[36px] text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  Sinkronkan Sekarang
                </Link>
                <form action={logoutAction}>
                  <button
                    type="submit"
                    className="inline-flex items-center rounded-lg border border-rose-300 bg-white px-3 min-h-[36px] text-xs font-semibold text-rose-700 hover:bg-rose-50"
                  >
                    Tetap Keluar
                  </button>
                </form>
                <button
                  type="button"
                  onClick={() => setPendingLogoutCount(null)}
                  className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-3 min-h-[36px] text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
              </div>
            </div>
          )}
          {children}
        </main>
      </div>

      {/* Bottom Navigation Mobile (maks 4 item utama agar nyaman di sentuh) */}
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 grid grid-cols-4"
        aria-label="Navigasi Bawah"
      >
        {navItems.slice(0, 4).map((item) => (
          <NavLinkItem
            key={item.href}
            item={item}
            isActive={pathname === item.href}
            variant="bottom"
          />
        ))}
      </nav>
    </div>
  );
}
