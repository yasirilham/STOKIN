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

  it("membuka rute MVP aktif dengan menu Pengaturan gabungan (tanpa Penyesuaian & Fase 2)", () => {
    const hrefs = getNavItems(true, true).map((item) => item.href);
    expect(hrefs).toContain("/dashboard");
    expect(hrefs).toContain("/stok-masuk");
    expect(hrefs).toContain("/stok-keluar");
    expect(hrefs).toContain("/status-sinkronisasi");
    expect(hrefs).toContain("/pengaturan");
    expect(hrefs).not.toContain("/profil-toko");
    expect(hrefs).not.toContain("/aktivasi-lisensi");
    expect(hrefs).not.toContain("/status");
    expect(hrefs).not.toContain("/penyesuaian");
    expect(hrefs).not.toContain("/pos");
    expect(hrefs).not.toContain("/supplier");
  });
});
