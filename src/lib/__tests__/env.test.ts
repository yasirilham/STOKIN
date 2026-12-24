import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { getPublicSupabaseEnv, getSupabaseConfigStatus } from "@/lib/env";

describe("env validation", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it("mengembalikan null saat konfigurasi Supabase belum diisi", () => {
    expect(getPublicSupabaseEnv()).toBeNull();
    const status = getSupabaseConfigStatus();
    expect(status.configured).toBe(false);
    expect(status.hasUrl).toBe(false);
    expect(status.hasAnonKey).toBe(false);
  });

  it("menolak URL dengan format tidak valid", () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "bukan-url";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key-contoh";

    expect(getPublicSupabaseEnv()).toBeNull();
    const status = getSupabaseConfigStatus();
    expect(status.configured).toBe(false);
    expect(status.hasUrl).toBe(false);
    expect(status.hasAnonKey).toBe(true);
  });

  it("menerima konfigurasi Supabase yang valid tanpa mengekspos nilai rahasia", () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://contoh.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key-contoh";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-rahasia";

    expect(getPublicSupabaseEnv()).toEqual({
      url: "https://contoh.supabase.co",
      anonKey: "anon-key-contoh",
    });

    const status = getSupabaseConfigStatus();
    expect(status.configured).toBe(true);
    expect(status.hasServiceRoleKey).toBe(true);
    expect(JSON.stringify(status)).not.toContain("service-role-rahasia");
  });
});
