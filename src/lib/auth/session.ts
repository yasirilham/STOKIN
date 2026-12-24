import type { User } from "@supabase/supabase-js";
import { getPublicSupabaseEnv } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { LicenseRecord, ProfileRecord, StoreRecord } from "@/types/database";
import type { AccountStatus } from "@/lib/auth/access";

export interface AccountContext {
  configured: boolean;
  status: AccountStatus;
  user: User | null;
  profile: ProfileRecord | null;
  store: StoreRecord | null;
  license: LicenseRecord | null;
}

/**
 * Mengambil konteks sesi, profil pengguna, toko, dan lisensi aktif di sisi server.
 */
export async function getAccountContext(): Promise<AccountContext> {
  if (!getPublicSupabaseEnv()) {
    return {
      configured: false,
      status: "unconfigured",
      user: null,
      profile: null,
      store: null,
      license: null,
    };
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return {
      configured: true,
      status: "unauthenticated",
      user: null,
      profile: null,
      store: null,
      license: null,
    };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle<ProfileRecord>();

  if (profile && !profile.is_active) {
    return {
      configured: true,
      status: "inactive_account",
      user,
      profile,
      store: null,
      license: null,
    };
  }

  const { data: store } = await supabase
    .from("stores")
    .select("*")
    .eq("owner_id", user.id)
    .maybeSingle<StoreRecord>();

  if (!store) {
    return {
      configured: true,
      status: "needs_store",
      user,
      profile: profile ?? null,
      store: null,
      license: null,
    };
  }

  const { data: license } = await supabase
    .from("licenses")
    .select("*")
    .eq("store_id", store.id)
    .maybeSingle<LicenseRecord>();

  if (!license) {
    return {
      configured: true,
      status: "needs_license",
      user,
      profile: profile ?? null,
      store,
      license: null,
    };
  }

  if (license.status !== "active") {
    return {
      configured: true,
      status: "invalid_license",
      user,
      profile: profile ?? null,
      store,
      license,
    };
  }

  return {
    configured: true,
    status: "active",
    user,
    profile: profile ?? null,
    store,
    license,
  };
}
