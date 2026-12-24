import { NextResponse } from "next/server";
import { checkSupabaseHealth } from "@/lib/supabase/health";

export const dynamic = "force-dynamic";

export async function GET() {
  const supabase = await checkSupabaseHealth();

  return NextResponse.json(
    {
      app: "stokin",
      stage: "tahap-1-fondasi",
      status: "ok",
      timestamp: new Date().toISOString(),
      supabase,
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
