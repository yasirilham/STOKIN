import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getPublicSupabaseEnv } from "@/lib/env";

/**
 * Membuat Supabase client untuk Server Components, Route Handlers, dan Server Actions.
 */
export async function createSupabaseServerClient() {
  const env = getPublicSupabaseEnv();

  if (!env) {
    throw new Error(
      "Koneksi Supabase belum dikonfigurasi. Lengkapi .env.local terlebih dahulu."
    );
  }

  const cookieStore = await cookies();

  return createServerClient(env.url, env.anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(
        cookiesToSet: Array<{
          name: string;
          value: string;
          options: CookieOptions;
        }>
      ) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Dipanggil dari Server Component yang tidak mengizinkan mutasi cookie langsung.
        }
      },
    },
  });
}
