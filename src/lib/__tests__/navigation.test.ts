import { describe, expect, it } from "vitest";
import { getNavItems } from "@/lib/navigation";

describe("navigation", () => {
  it("menampilkan rute publik saat belum login", () => {
    const hrefs = getNavItems(false, false).map((item) => item.href);
    expect(hrefs).toEqual(["/", "/login", "/daftar", "/status"]);
  });

  it("membatasi rute saat login tetapi lisensi belum aktif (F-AUTH-05)", () => {
    const hrefs = getNavItems(true, false).map((item) => item.href);
    expect(hrefs).toEqual(["/", "/profil-toko", "/aktivasi-lisensi", "/status"]);
  });

  it("paket Basic tidak boleh melihat menu Fase 2 (Supplier, Pembelian, POS, Laporan Penjualan)", () => {
    const hrefs = getNavItems(true, true, "basic").map((item) => item.href);
    expect(hrefs).toContain("/dashboard");
    expect(hrefs).toContain("/pengaturan");
    expect(hrefs).not.toContain("/supplier");
    expect(hrefs).not.toContain("/pembelian");
    expect(hrefs).not.toContain("/pos");
    expect(hrefs).not.toContain("/laporan-penjualan");
  });

  it("paket Pro membuka menu POS, Supplier, Pembelian, dan Laporan Penjualan", () => {
    const hrefs = getNavItems(true, true, "pro").map((item) => item.href);
    expect(hrefs).toContain("/pos");
    expect(hrefs).toContain("/supplier");
    expect(hrefs).toContain("/pembelian");
    expect(hrefs).toContain("/laporan-penjualan");
    expect(hrefs).toContain("/pengaturan");
  });
});
