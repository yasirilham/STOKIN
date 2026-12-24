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
  | "sync";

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

const ACTIVE_NAV_ITEMS: NavItem[] = [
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
    href: "/profil-toko",
    label: "Profil Toko",
    description: "Identitas & kontak toko",
    iconName: "store",
  },
  {
    href: "/aktivasi-lisensi",
    label: "Lisensi",
    description: "Status paket toko",
    iconName: "key",
  },
  {
    href: "/status",
    label: "Status",
    description: "Kesiapan sistem",
    iconName: "activity",
  },
];

/**
 * Mengembalikan daftar navigasi sesuai status login dan aktivasi lisensi (F-AUTH-05).
 */
export function getNavItems(
  isAuthenticated: boolean,
  licenseActive = false
): NavItem[] {
  if (!isAuthenticated) return PUBLIC_NAV_ITEMS;
  return licenseActive ? ACTIVE_NAV_ITEMS : ONBOARDING_NAV_ITEMS;
}
