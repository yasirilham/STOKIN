import { AlertTriangle, CheckCircle2, Server, XCircle } from "lucide-react";
import { checkSupabaseHealth } from "@/lib/supabase/health";

export const dynamic = "force-dynamic";

function StatusBadge({
  status,
}: {
  status: "connected" | "not_configured" | "error";
}) {
  if (status === "connected") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
        Terhubung
      </span>
    );
  }

  if (status === "not_configured") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
        <AlertTriangle className="h-4 w-4" aria-hidden="true" />
        Menunggu Konfigurasi
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700">
      <XCircle className="h-4 w-4" aria-hidden="true" />
      Gagal Terhubung
    </span>
  );
}

export default async function StatusPage() {
  const health = await checkSupabaseHealth();

  const envItems = [
    {
      name: "NEXT_PUBLIC_SUPABASE_URL",
      ready: health.hasUrl,
      scope: "Publik (Browser & Server)",
    },
    {
      name: "NEXT_PUBLIC_SUPABASE_ANON_KEY",
      ready: health.hasAnonKey,
      scope: "Publik (Browser & Server)",
    },
    {
      name: "SUPABASE_SERVICE_ROLE_KEY",
      ready: health.hasServiceRoleKey,
      scope: "Khusus Server",
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Status Sistem
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Informasi kesiapan aplikasi dan layanan database Stokin.
        </p>
      </div>

      <section className="rounded-2xl bg-white p-6 border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Server className="h-5 w-5 text-emerald-700" aria-hidden="true" />
            <h2 className="text-base font-semibold text-slate-900">
              Layanan Database &amp; Autentikasi
            </h2>
          </div>
          <StatusBadge status={health.status} />
        </div>

        <p className="text-sm text-slate-700">
          {health.status === "connected"
            ? "Aplikasi siap digunakan dan terhubung ke layanan database."
            : health.status === "not_configured"
              ? "Server aplikasi aktif, tetapi kredensial database belum dipasang."
              : "Aplikasi tidak dapat terhubung ke layanan database. Periksa koneksi internet atau konfigurasi."}
        </p>

        <details className="border-t border-slate-200 pt-4 group">
          <summary className="cursor-pointer text-xs font-semibold uppercase tracking-wider text-slate-500 hover:text-slate-800 select-none">
            Detail Teknis (Pengembang)
          </summary>

          <div className="mt-3 space-y-3">
            <p className="text-xs text-slate-600">{health.message}</p>
            <ul className="divide-y divide-slate-100">
              {envItems.map((item) => (
                <li
                  key={item.name}
                  className="py-2 flex flex-wrap items-center justify-between gap-2 text-sm"
                >
                  <div>
                    <code className="font-mono text-xs bg-slate-100 px-2 py-0.5 rounded text-slate-800">
                      {item.name}
                    </code>
                    <p className="text-xs text-slate-500 mt-0.5">{item.scope}</p>
                  </div>
                  <span
                    className={`text-xs font-medium px-2.5 py-0.5 rounded-full ${
                      item.ready
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {item.ready ? "Tersedia" : "Belum diisi"}
                  </span>
                </li>
              ))}
            </ul>
            {!health.configured && (
              <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-3">
                Salin <code className="font-mono">.env.example</code> menjadi{" "}
                <code className="font-mono">.env.local</code> dan isi URL serta
                Anon Key dari dashboard Supabase.
              </p>
            )}
          </div>
        </details>
      </section>
    </div>
  );
}
