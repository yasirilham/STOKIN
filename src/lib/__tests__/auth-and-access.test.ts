import { describe, expect, it } from "vitest";
import {
  validateLicenseCode,
  validateLoginInput,
  validateRegisterInput,
  validateStoreProfileInput,
} from "@/lib/validation/auth";
import { resolveAccessRedirect } from "@/lib/auth/access";

describe("validasi auth, profil toko, dan lisensi", () => {
  it("menolak registrasi jika konfirmasi kata sandi tidak cocok", () => {
    const res = validateRegisterInput({
      fullName: "Budi Santoso",
      email: "budi@toko.id",
      password: "password123",
      confirmPassword: "password456",
    });
    expect(res.ok).toBe(false);
    expect(res.error).toContain("tidak cocok");
  });

  it("menormalkan email saat login", () => {
    const res = validateLoginInput({
      email: "  Budi@Toko.ID ",
      password: "password123",
    });
    expect(res.ok).toBe(true);
    expect(res.data?.email).toBe("budi@toko.id");
  });

  it("menolak profil toko tanpa nama", () => {
    const res = validateStoreProfileInput({
      name: " ",
      address: "Jl. Pemuda",
      phone: "0812345678",
    });
    expect(res.ok).toBe(false);
  });

  it("menormalkan kode lisensi ke huruf kapital", () => {
    const res = validateLicenseCode("  stokin-basic-001 ");
    expect(res.ok).toBe(true);
    expect(res.data).toBe("STOKIN-BASIC-001");
  });
});

describe("access guard F-AUTH-05 dan F-AUTH-06", () => {
  it("mengarahkan pengguna belum login dari halaman terproteksi ke /login", () => {
    expect(resolveAccessRedirect("unauthenticated", "/profil-toko")).toBe(
      "/login?alasan=sesi-berakhir"
    );
  });

  it("mengarahkan akun nonaktif ke /akses-ditolak", () => {
    expect(resolveAccessRedirect("inactive_account", "/profil-toko")).toBe(
      "/akses-ditolak?alasan=akun-nonaktif"
    );
  });

  it("mengarahkan pengguna tanpa toko dari aktivasi ke /profil-toko", () => {
    expect(resolveAccessRedirect("needs_store", "/aktivasi-lisensi")).toBe(
      "/profil-toko"
    );
  });

  it("mengizinkan akses /profil-toko dan /aktivasi-lisensi saat lisensi belum aktif", () => {
    expect(resolveAccessRedirect("needs_license", "/profil-toko")).toBeNull();
    expect(resolveAccessRedirect("needs_license", "/aktivasi-lisensi")).toBeNull();
  });
});
