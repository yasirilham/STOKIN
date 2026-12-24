import { getPublicSupabaseEnv, getSupabaseConfigStatus } from "@/lib/env";

export type SupabaseHealthState = "connected" | "not_configured" | "error";

export interface SupabaseHealthReport {
  status: SupabaseHealthState;
  configured: boolean;
  reachable: boolean;
  hasUrl: boolean;
  hasAnonKey: boolean;
  hasServiceRoleKey: boolean;
  checkedAt: string;
  message: string;
}

/**
 * Mengecek kesiapan dan konektivitas dasar ke Supabase tanpa menyentuh tabel bisnis
 * dan tanpa mengekspos nilai kredensial.
 */
export async function checkSupabaseHealth(): Promise<SupabaseHealthReport> {
  const config = getSupabaseConfigStatus();
  const checkedAt = new Date().toISOString();
  const env = getPublicSupabaseEnv();

  if (!config.configured || !env) {
    return {
      status: "not_configured",
      configured: false,
      reachable: false,
      hasUrl: config.hasUrl,
      hasAnonKey: config.hasAnonKey,
      hasServiceRoleKey: config.hasServiceRoleKey,
      checkedAt,
      message: config.message,
    };
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000);

    const response = await fetch(`${env.url.replace(/\/$/, "")}/auth/v1/health`, {
      method: "GET",
      headers: {
        apikey: env.anonKey,
      },
      cache: "no-store",
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (response.ok) {
      return {
        status: "connected",
        configured: true,
        reachable: true,
        hasUrl: config.hasUrl,
        hasAnonKey: config.hasAnonKey,
        hasServiceRoleKey: config.hasServiceRoleKey,
        checkedAt,
        message: "Koneksi ke layanan Supabase berhasil.",
      };
    }

    return {
      status: "error",
      configured: true,
      reachable: false,
      hasUrl: config.hasUrl,
      hasAnonKey: config.hasAnonKey,
      hasServiceRoleKey: config.hasServiceRoleKey,
      checkedAt,
      message: `Layanan Supabase merespons dengan status HTTP ${response.status}.`,
    };
  } catch {
    return {
      status: "error",
      configured: true,
      reachable: false,
      hasUrl: config.hasUrl,
      hasAnonKey: config.hasAnonKey,
      hasServiceRoleKey: config.hasServiceRoleKey,
      checkedAt,
      message: "Tidak dapat menjangkau server Supabase. Periksa URL atau jaringan.",
    };
  }
}
