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

/**
 * Menentukan rute pengalihan berdasarkan status akun, toko, dan lisensi (F-AUTH-05 & F-AUTH-06).
 */
export function resolveAccessRedirect(
  status: AccountStatus,
  pathname: string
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

  return null;
}
