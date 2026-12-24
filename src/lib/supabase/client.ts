import { createBrowserClient } from "@supabase/ssr";
import { getPublicSupabaseEnv } from "@/lib/env";

/**
 * Membuat Supabase client untuk sisi browser.
 * Melempar error berbahasa Indonesia jika environment variable belum dikonfigurasi.
 */
export function createSupabaseBrowserClient() {
  const env = getPublicSupabaseEnv();

  if (!env) {
    throw new Error(
      "Koneksi Supabase belum dikonfigurasi. Lengkapi .env.local terlebih dahulu."
    );
  }

  return createBrowserClient(env.url, env.anonKey);
}
