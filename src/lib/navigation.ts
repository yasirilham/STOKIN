import type { LicensePlan } from "@/types/database";

export type NavIconName =
  | "home"
  | "dashboard"
  | "activity"
  | "store"
  | "key"
  | "login"
  | "register"
  | "tags"
  | "package"
  | "in"
  | "out"
  | "history"
  | "alert"
  | "report"
  | "sync"
  | "settings"
  | "truck"
  | "cart"
  | "pos"
  | "salesReport";

export interface NavItem {
  href: string;
  label: string;
  description: string;
  iconName: NavIconName;
}

const PUBLIC_NAV_ITEMS: NavItem[] = [
  {
    href: "/",
    label: "Beranda",
    description: "Ringkasan Stokin",
    iconName: "home",
  },
  {
    href: "/login",
    label: "Masuk",
    description: "Masuk ke akun pemilik",
    iconName: "login",
  },
  {
    href: "/daftar",
    label: "Daftar",
    description: "Buat akun toko baru",
    iconName: "register",
  },
  {
    href: "/status",
    label: "Status",
    description: "Kesiapan sistem",
    iconName: "activity",
  },
];

const ONBOARDING_NAV_ITEMS: NavItem[] = [
  {
    href: "/",
    label: "Beranda",
    description: "Ringkasan toko",
    iconName: "home",
  },
  {
    href: "/profil-toko",
    label: "Profil Toko",
    description: "Identitas & kontak toko",
    iconName: "store",
  },
  {
    href: "/aktivasi-lisensi",
    label: "Lisensi",
    description: "Aktivasi & status paket",
    iconName: "key",
  },
  {
    href: "/status",
    label: "Status",
    description: "Kesiapan sistem",
    iconName: "activity",
  },
];

const ACTIVE_BASIC_NAV_ITEMS: NavItem[] = [
  {
    href: "/dashboard",
    label: "Dashboard",
    description: "Ringkasan persediaan",
    iconName: "dashboard",
  },
  {
    href: "/stok-masuk",
    label: "Stok Masuk",
    description: "Catat barang masuk",
    iconName: "in",
  },
  {
    href: "/stok-keluar",
    label: "Stok Keluar",
    description: "Catat barang keluar",
    iconName: "out",
  },
  {
    href: "/produk",
    label: "Produk",
    description: "Daftar barang & stok",
    iconName: "package",
  },
  {
    href: "/kategori",
    label: "Kategori",
    description: "Kelompok barang",
    iconName: "tags",
  },
  {
    href: "/riwayat-stok",
    label: "Riwayat Stok",
    description: "Catatan mutasi stok",
    iconName: "history",
  },
  {
    href: "/stok-minimum",
    label: "Stok Minimum",
    description: "Daftar barang menipis",
    iconName: "alert",
  },
  {
    href: "/laporan",
    label: "Laporan",
    description: "Laporan persediaan",
    iconName: "report",
  },
  {
    href: "/status-sinkronisasi",
    label: "Sinkronisasi",
    description: "Antrean offline & status",
    iconName: "sync",
  },
  {
    href: "/pengaturan",
    label: "Pengaturan",
    description: "Profil toko, lisensi & status",
    iconName: "settings",
  },
];

const PRO_EXTRA_NAV_ITEMS: NavItem[] = [
  {
    href: "/pos",
    label: "POS Kasir",
    description: "Penjualan & cetak struk",
    iconName: "pos",
  },
  {
    href: "/supplier",
    label: "Supplier",
    description: "Daftar pemasok barang",
    iconName: "truck",
  },
  {
    href: "/pembelian",
    label: "Pembelian",
    description: "Kulakan dari supplier",
    iconName: "cart",
  },
  {
    href: "/laporan-penjualan",
    label: "Laporan Penjualan",
    description: "Omzet & retur POS",
    iconName: "salesReport",
  },
];

/**
 * Mengembalikan daftar navigasi sesuai status login, aktivasi lisensi, dan paket (Basic vs Pro).
 */
export function getNavItems(
  isAuthenticated: boolean,
  licenseActive = false,
  licensePlan?: LicensePlan | string | null
): NavItem[] {
  if (!isAuthenticated) return PUBLIC_NAV_ITEMS;
  if (!licenseActive) return ONBOARDING_NAV_ITEMS;

  if (licensePlan === "pro") {
    return [
      ...ACTIVE_BASIC_NAV_ITEMS.slice(0, 5),
      ...PRO_EXTRA_NAV_ITEMS,
      ...ACTIVE_BASIC_NAV_ITEMS.slice(5),
    ];
  }

  return ACTIVE_BASIC_NAV_ITEMS;
}
