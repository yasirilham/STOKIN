import type { LicensePlan } from "@/types/database";

export type AccountStatus =
  | "unconfigured"
  | "unauthenticated"
  | "inactive_account"
  | "needs_store"
  | "needs_license"
  | "invalid_license"
  | "active";

const PUBLIC_PATHS = new Set([
  "/",
  "/status",
  "/login",
  "/daftar",
  "/verifikasi-email",
  "/lupa-kata-sandi",
  "/reset-kata-sandi",
  "/akses-ditolak",
]);

const ONBOARDING_PATHS = new Set([
  "/profil-toko",
  "/aktivasi-lisensi",
  "/pengaturan",
]);

const PRO_ONLY_PATHS = new Set([
  "/supplier",
  "/pembelian",
  "/pos",
  "/laporan-penjualan",
]);

export function isProPlan(
  status: AccountStatus,
  plan?: LicensePlan | null
): boolean {
  return status === "active" && plan === "pro";
}

/**
 * Menentukan rute pengalihan berdasarkan status akun, toko, dan lisensi (F-AUTH-05, F-AUTH-06, Fase 2 Pro).
 */
export function resolveAccessRedirect(
  status: AccountStatus,
  pathname: string,
  plan?: LicensePlan | null
): string | null {
  if (status === "unconfigured") {
    return null;
  }

  if (status === "unauthenticated") {
    if (!PUBLIC_PATHS.has(pathname)) {
      return "/login?alasan=sesi-berakhir";
    }
    return null;
  }

  if (status === "inactive_account") {
    if (pathname !== "/akses-ditolak" && pathname !== "/login") {
      return "/akses-ditolak?alasan=akun-nonaktif";
    }
    return null;
  }

  if (status === "needs_store") {
    if (!PUBLIC_PATHS.has(pathname) && pathname !== "/profil-toko") {
      return "/profil-toko";
    }
    return null;
  }

  if (status === "needs_license" || status === "invalid_license") {
    if (!PUBLIC_PATHS.has(pathname) && !ONBOARDING_PATHS.has(pathname)) {
      return "/aktivasi-lisensi";
    }
    return null;
  }

  if (PRO_ONLY_PATHS.has(pathname) && !isProPlan(status, plan)) {
    return "/akses-ditolak?alasan=khusus-pro";
  }

  return null;
}
