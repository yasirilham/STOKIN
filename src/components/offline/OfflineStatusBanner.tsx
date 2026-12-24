"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { RefreshCw, Wifi, WifiOff } from "lucide-react";
import {
  countUnsyncedMovements,
  OFFLINE_QUEUE_EVENT,
  saveCachedProducts,
} from "@/lib/offline/db";

export function OfflineStatusBanner({
  storeId,
  licenseActive,
}: {
  storeId?: string | null;
  licenseActive?: boolean;
}) {
  const [isOnline, setIsOnline] = useState(true);
  const [counts, setCounts] = useState({
    pending: 0,
    conflict: 0,
    failed: 0,
    totalUnsynced: 0,
  });

  const refreshCounts = useCallback(async () => {
    const result = await countUnsyncedMovements(storeId ?? undefined);
    setCounts(result);
  }, [storeId]);

  const refreshProductCache = useCallback(async () => {
    if (!storeId || !licenseActive || !navigator.onLine) return;
    try {
      const res = await fetch("/api/offline/products", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as {
        products?: Array<{
          id: string;
          name: string;
          sku: string | null;
          unit: string;
          stock: number;
          min_stock: number;
        }>;
      };
      if (Array.isArray(json.products)) {
        await saveCachedProducts(storeId, json.products);
      }
    } catch {
      // Abaikan jika jaringan tiba-tiba terputus.
    }
  }, [storeId, licenseActive]);

  useEffect(() => {
    setIsOnline(navigator.onLine);
    void refreshCounts();
    void refreshProductCache();

    const handleOnline = () => {
      setIsOnline(true);
      void refreshProductCache();
      void refreshCounts();
    };
    const handleOffline = () => {
      setIsOnline(false);
      void refreshCounts();
    };
    const handleQueue = () => {
      void refreshCounts();
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    window.addEventListener(OFFLINE_QUEUE_EVENT, handleQueue);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener(OFFLINE_QUEUE_EVENT, handleQueue);
    };
  }, [refreshCounts, refreshProductCache]);

  if (!storeId || !licenseActive) {
    if (isOnline) return null;
    return (
      <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900 flex items-center gap-2">
        <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>Koneksi terputus (Offline).</span>
      </div>
    );
  }

  return (
    <div
      className={`mb-4 rounded-xl border px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs ${
        !isOnline
          ? "border-amber-200 bg-amber-50 text-amber-900"
          : counts.conflict > 0
            ? "border-rose-200 bg-rose-50 text-rose-900"
            : counts.totalUnsynced > 0
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-slate-200 bg-white text-slate-600"
      }`}
    >
      <div className="flex items-center gap-2 font-medium">
        {isOnline ? (
          <Wifi className="h-4 w-4 text-emerald-600 shrink-0" aria-hidden="true" />
        ) : (
          <WifiOff className="h-4 w-4 text-amber-700 shrink-0" aria-hidden="true" />
        )}
        <span>{isOnline ? "Online" : "Offline — mode pencatatan lokal"}</span>
        {counts.totalUnsynced > 0 && (
          <span className="tabular-nums-data font-semibold">
            • {counts.totalUnsynced} belum tersinkron
            {counts.conflict > 0 ? ` (${counts.conflict} konflik)` : ""}
          </span>
        )}
      </div>

      <Link
        href="/status-sinkronisasi"
        className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 hover:underline"
      >
        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Status Sinkronisasi</span>
      </Link>
    </div>
  );
}
