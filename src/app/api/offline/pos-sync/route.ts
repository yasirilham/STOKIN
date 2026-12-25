import { NextResponse } from "next/server";
import { isProPlan } from "@/lib/auth/access";
import { getAccountContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { validatePosSaleInput, type PosItemInput } from "@/lib/validation/pos";

export const dynamic = "force-dynamic";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  const ctx = await getAccountContext();

  if (!ctx.configured || !ctx.user) {
    return NextResponse.json(
      { status: "error", message: "Sesi berakhir. Silakan login kembali." },
      { status: 401 }
    );
  }

  if (!ctx.store || !isProPlan(ctx.status, ctx.license?.plan)) {
    return NextResponse.json(
      { status: "error", message: "Fitur POS hanya untuk Paket Pro aktif." },
      { status: 403 }
    );
  }

  let body: {
    id?: string;
    soldAt?: string;
    paidAmount?: number | string;
    paymentMethod?: string;
    notes?: string | null;
    items?: PosItemInput[];
  };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { status: "error", message: "Format data POS tidak valid." },
      { status: 400 }
    );
  }

  const saleId = String(body.id ?? "").trim();
  if (!UUID_REGEX.test(saleId)) {
    return NextResponse.json(
      { status: "error", message: "UUID transaksi POS tidak valid." },
      { status: 400 }
    );
  }

  const parsed = validatePosSaleInput({
    items: body.items ?? [],
    paidAmount: String(body.paidAmount ?? ""),
    paymentMethod: String(body.paymentMethod ?? "cash"),
    notes: String(body.notes ?? ""),
  });

  if (!parsed.ok || !parsed.data) {
    return NextResponse.json(
      { status: "error", message: parsed.error },
      { status: 400 }
    );
  }

  const soldAt =
    body.soldAt && !Number.isNaN(new Date(body.soldAt).getTime())
      ? new Date(body.soldAt).toISOString()
      : new Date().toISOString();

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("record_sale", {
    p_sale_id: saleId,
    p_sold_at: soldAt,
    p_paid_amount: parsed.data.paidAmount,
    p_payment_method: parsed.data.paymentMethod,
    p_notes: parsed.data.notes,
    p_items: parsed.data.items.map((it) => ({
      productId: it.productId,
      quantity: it.quantity,
      unitPrice: it.unitPrice,
    })),
  });

  if (error) {
    const msg = error.message || "Gagal memproses transaksi POS.";
    const isConflict =
      msg.includes("Stok tidak mencukupi") ||
      msg.includes("diarsipkan") ||
      msg.includes("tidak ditemukan");

    return NextResponse.json(
      {
        status: isConflict ? "conflict" : "error",
        message: msg,
      },
      { status: isConflict ? 409 : 400 }
    );
  }

  const result = data as {
    sale_number?: string;
    total_amount?: number;
    change_amount?: number;
    duplicate?: boolean;
  };

  return NextResponse.json(
    {
      status: "synced",
      duplicate: Boolean(result.duplicate),
      saleNumber: result.sale_number,
      totalAmount: Number(result.total_amount ?? parsed.data.totalAmount),
      changeAmount: Number(result.change_amount ?? parsed.data.changeAmount),
      message: result.duplicate
        ? "Transaksi POS sudah pernah tersinkronisasi."
        : "Transaksi POS berhasil disinkronkan.",
    },
    { status: 200 }
  );
}
