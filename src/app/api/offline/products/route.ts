import { NextResponse } from "next/server";
import { getAccountContext } from "@/lib/auth/session";
import { getActiveProductsForStore } from "@/lib/queries/stock";

export const dynamic = "force-dynamic";

export async function GET() {
  const ctx = await getAccountContext();
  if (!ctx.configured || !ctx.user) {
    return NextResponse.json(
      { error: "Sesi tidak valid." },
      { status: 401 }
    );
  }

  if (ctx.status !== "active" || !ctx.store) {
    return NextResponse.json(
      { error: "Akun atau lisensi toko belum aktif." },
      { status: 403 }
    );
  }

  const products = await getActiveProductsForStore(ctx.store.id);

  return NextResponse.json(
    {
      storeId: ctx.store.id,
      products,
      fetchedAt: new Date().toISOString(),
    },
    {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    }
  );
}
