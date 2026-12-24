export interface PublicSupabaseEnv {
  url: string;
  anonKey: string;
}

export interface SupabaseConfigStatus {
  configured: boolean;
  hasUrl: boolean;
  hasAnonKey: boolean;
  hasServiceRoleKey: boolean;
  message: string;
}

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

/**
 * Mengambil konfigurasi publik Supabase jika sudah terisi dan valid.
 * Mengembalikan null bila belum dikonfigurasi agar aplikasi tetap bisa berjalan di tahap fondasi.
 */
export function getPublicSupabaseEnv(): PublicSupabaseEnv | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";

  if (!url || !anonKey || !isValidHttpUrl(url)) {
    return null;
  }

  return { url, anonKey };
}

/**
 * Memeriksa status kelengkapan environment variable Supabase tanpa membocorkan nilai rahasia.
 */
export function getSupabaseConfigStatus(): SupabaseConfigStatus {
  const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const rawAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";
  const hasUrl = rawUrl.length > 0 && isValidHttpUrl(rawUrl);
  const hasAnonKey = rawAnonKey.length > 0;
  const hasServiceRoleKey =
    typeof window === "undefined"
      ? (process.env.SUPABASE_SERVICE_ROLE_KEY?.trim().length ?? 0) > 0
      : false;

  if (!hasUrl && !hasAnonKey) {
    return {
      configured: false,
      hasUrl: false,
      hasAnonKey: false,
      hasServiceRoleKey,
      message:
        "NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY belum diisi.",
    };
  }

  if (!hasUrl) {
    return {
      configured: false,
      hasUrl: false,
      hasAnonKey,
      hasServiceRoleKey,
      message: "NEXT_PUBLIC_SUPABASE_URL belum diisi atau format URL tidak valid.",
    };
  }

  if (!hasAnonKey) {
    return {
      configured: false,
      hasUrl,
      hasAnonKey: false,
      hasServiceRoleKey,
      message: "NEXT_PUBLIC_SUPABASE_ANON_KEY belum diisi.",
    };
  }

  return {
    configured: true,
    hasUrl: true,
    hasAnonKey: true,
    hasServiceRoleKey,
    message: "Konfigurasi dasar Supabase tersedia.",
  };
}
