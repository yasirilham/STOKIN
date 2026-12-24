import { NextResponse } from "next/server";
import { getAccountContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { parseNonNegativeQuantity } from "@/lib/validation/product";

export const dynamic = "force-dynamic";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  const ctx = await getAccountContext();

  if (!ctx.configured || !ctx.user) {
    return NextResponse.json(
      {
        status: "error",
        message: "Sesi Anda telah berakhir. Silakan login kembali.",
      },
      { status: 401 }
    );
  }

  if (ctx.status !== "active" || !ctx.store) {
    return NextResponse.json(
      {
        status: "error",
        message: "Akun atau lisensi toko tidak aktif.",
      },
      { status: 403 }
    );
  }

  let body: {
    id?: string;
    productId?: string;
    movementType?: string;
    quantity?: number | string;
    occurredAt?: string;
    notes?: string | null;
  };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { status: "error", message: "Format permintaan tidak valid." },
      { status: 400 }
    );
  }

  const movementId = String(body.id ?? "").trim();
  const productId = String(body.productId ?? "").trim();
  const movementType = body.movementType;

  if (!UUID_REGEX.test(movementId)) {
    return NextResponse.json(
      { status: "error", message: "UUID transaksi offline tidak valid." },
      { status: 400 }
    );
  }

  if (!UUID_REGEX.test(productId)) {
    return NextResponse.json(
      { status: "error", message: "ID produk tidak valid." },
      { status: 400 }
    );
  }

  // F-OFF-02: Offline hanya mendukung stok masuk dan stok keluar
  if (movementType !== "in" && movementType !== "out") {
    return NextResponse.json(
      {
        status: "error",
        message: "Sinkronisasi offline hanya mendukung stok masuk dan stok keluar.",
      },
      { status: 400 }
    );
  }

  const qtyRes = parseNonNegativeQuantity(
    String(body.quantity ?? ""),
    "Jumlah",
    false
  );
  if (!qtyRes.ok || qtyRes.data === undefined || qtyRes.data <= 0) {
    return NextResponse.json(
      {
        status: "error",
        message: qtyRes.error ?? "Jumlah mutasi harus lebih besar dari 0.",
      },
      { status: 400 }
    );
  }

  const occurredAt =
    body.occurredAt && !Number.isNaN(new Date(body.occurredAt).getTime())
      ? new Date(body.occurredAt).toISOString()
      : new Date().toISOString();

  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase.rpc("record_stock_movement", {
    p_movement_id: movementId,
    p_product_id: productId,
    p_movement_type: movementType,
    p_quantity: qtyRes.data,
    p_occurred_at: occurredAt,
    p_notes: body.notes ?? null,
  });

  if (error) {
    const msg = error.message || "Gagal memproses mutasi stok.";
    const isConflict =
      msg.includes("Stok tidak mencukupi") ||
      msg.includes("diarsipkan") ||
      msg.includes("tidak ditemukan");

    let serverStock: number | undefined;
    if (isConflict) {
      const { data: prod } = await supabase
        .from("products")
        .select("stock")
        .eq("id", productId)
        .eq("store_id", ctx.store.id)
        .maybeSingle<{ stock: number }>();
      if (prod) {
        serverStock = Number(prod.stock);
      }
    }

    return NextResponse.json(
      {
        status: isConflict ? "conflict" : "error",
        serverStock,
        message: msg,
      },
      { status: isConflict ? 409 : 400 }
    );
  }

  const result = data as {
    movement_number?: string;
    stock_after?: number;
    duplicate?: boolean;
  };

  return NextResponse.json(
    {
      status: "synced",
      duplicate: Boolean(result.duplicate),
      movementNumber: result.movement_number,
      stockAfter: Number(result.stock_after ?? 0),
      message: result.duplicate
        ? "Transaksi sudah pernah tersinkronisasi sebelumnya."
        : "Berhasil disinkronkan.",
    },
    { status: 200 }
  );
}
