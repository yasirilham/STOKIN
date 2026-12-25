"use client";

import { useState } from "react";
import { Bluetooth, Printer, X } from "lucide-react";
import {
  buildEscPosBytes,
  type ReceiptData,
} from "@/lib/pos/receipt";
import { formatQuantity, formatRupiah } from "@/lib/validation/product";
import { formatJakartaDateTime } from "@/lib/validation/stock";

interface BluetoothGattCharacteristicLike {
  writeValue(value: BufferSource): Promise<void>;
}

interface BluetoothNavigatorLike {
  requestDevice(options: {
    acceptAllDevices: boolean;
    optionalServices: string[];
  }): Promise<{
    gatt?: {
      connect(): Promise<{
        getPrimaryServices(): Promise<
          Array<{
            getCharacteristics(): Promise<
              Array<
                BluetoothGattCharacteristicLike & {
                  properties?: { write?: boolean; writeWithoutResponse?: boolean };
                }
              >
            >;
          }>
        >;
      }>;
    };
  }>;
}

export function ReceiptPrintModal({
  receipt,
  onClose,
}: {
  receipt: ReceiptData;
  onClose: () => void;
}) {
  const [paperWidth, setPaperWidth] = useState<58 | 80>(58);
  const [btStatus, setBtStatus] = useState<string | null>(null);
  const [printingBt, setPrintingBt] = useState(false);

  async function handleBluetoothPrint() {
    const nav = navigator as unknown as { bluetooth?: BluetoothNavigatorLike };
    if (!nav.bluetooth) {
      setBtStatus(
        "Web Bluetooth tidak didukung di browser ini. Gunakan tombol Cetak Browser atau buka lewat Chrome/Edge."
      );
      return;
    }

    setPrintingBt(true);
    setBtStatus(null);
    try {
      const device = await nav.bluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices: [
          "000018f0-0000-1000-8000-00805f9b34fb",
          "49535343-fe7d-4ae5-8fa9-9fafd205e455",
          "e7810a71-73ae-499d-8c15-faa9aef0c3f2",
        ],
      });

      const server = await device.gatt?.connect();
      if (!server) {
        throw new Error("Gagal terhubung ke GATT printer.");
      }

      const services = await server.getPrimaryServices();
      let targetChar: BluetoothGattCharacteristicLike | null = null;

      for (const service of services) {
        const chars = await service.getCharacteristics();
        for (const ch of chars) {
          if (ch.properties?.write || ch.properties?.writeWithoutResponse) {
            targetChar = ch;
            break;
          }
        }
        if (targetChar) break;
      }

      if (!targetChar) {
        throw new Error("Karakteristik tulis printer thermal tidak ditemukan.");
      }

      const bytes = buildEscPosBytes(receipt, paperWidth);
      const chunkSize = 100;
      for (let i = 0; i < bytes.length; i += chunkSize) {
        const slice = bytes.slice(i, i + chunkSize);
        await targetChar.writeValue(slice);
      }

      setBtStatus("Struk berhasil dikirim ke printer thermal Bluetooth.");
    } catch (err) {
      setBtStatus(
        err instanceof Error
          ? `Gagal cetak Bluetooth: ${err.message}`
          : "Gagal mencetak ke printer Bluetooth."
      );
    } finally {
      setPrintingBt(false);
    }
  }

  function handleBrowserPrint() {
    window.print();
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
    >
      <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between print:hidden">
          <h2 className="text-sm font-semibold text-slate-900">
            Struk Penjualan
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
            aria-label="Tutup struk"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          <div className="flex items-center justify-between gap-2 text-xs print:hidden">
            <span className="text-slate-600">Ukuran Kertas Thermal:</span>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setPaperWidth(58)}
                className={`rounded-lg px-2.5 py-1 font-medium border ${
                  paperWidth === 58
                    ? "bg-emerald-50 border-emerald-300 text-emerald-700"
                    : "border-slate-200 text-slate-600"
                }`}
              >
                58 mm
              </button>
              <button
                type="button"
                onClick={() => setPaperWidth(80)}
                className={`rounded-lg px-2.5 py-1 font-medium border ${
                  paperWidth === 80
                    ? "bg-emerald-50 border-emerald-300 text-emerald-700"
                    : "border-slate-200 text-slate-600"
                }`}
              >
                80 mm
              </button>
            </div>
          </div>

          {/* Area Struk */}
          <div
            className={`mx-auto rounded-xl border border-dashed border-slate-300 bg-white p-4 font-mono text-xs text-slate-900 print:border-none print:p-0 ${
              paperWidth === 58 ? "max-w-[260px]" : "max-w-[340px]"
            }`}
          >
            <div className="text-center space-y-0.5 pb-2 border-b border-dashed border-slate-300">
              <p className="font-bold text-sm uppercase">{receipt.storeName}</p>
              {receipt.storeAddress && <p>{receipt.storeAddress}</p>}
              {receipt.storePhone && <p>Telp: {receipt.storePhone}</p>}
            </div>

            <div className="py-2 space-y-0.5 border-b border-dashed border-slate-300">
              <p>No: {receipt.saleNumber}</p>
              <p>Tgl: {formatJakartaDateTime(receipt.soldAt)} WIB</p>
              <p>Bayar: {receipt.paymentMethod.toUpperCase()}</p>
            </div>

            <div className="py-2 space-y-1.5 border-b border-dashed border-slate-300">
              {receipt.items.map((item, idx) => (
                <div key={`${item.productName}-${idx}`}>
                  <p className="font-semibold">{item.productName}</p>
                  <div className="flex justify-between tabular-nums-data">
                    <span>
                      {formatQuantity(item.quantity)} {item.unit} x{" "}
                      {formatRupiah(item.unitPrice)}
                    </span>
                    <span>{formatRupiah(item.subtotal)}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-2 space-y-1 tabular-nums-data">
              <div className="flex justify-between font-bold">
                <span>TOTAL</span>
                <span>{formatRupiah(receipt.totalAmount)}</span>
              </div>
              <div className="flex justify-between">
                <span>BAYAR</span>
                <span>{formatRupiah(receipt.paidAmount)}</span>
              </div>
              <div className="flex justify-between">
                <span>KEMBALI</span>
                <span>{formatRupiah(receipt.changeAmount)}</span>
              </div>
            </div>

            <p className="mt-3 text-center text-[11px] text-slate-600">
              Terima kasih telah berbelanja!
            </p>
          </div>

          {btStatus && (
            <p className="text-xs rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-slate-700 print:hidden">
              {btStatus}
            </p>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 flex flex-wrap gap-2 justify-end print:hidden">
          <button
            type="button"
            disabled={printingBt}
            onClick={() => void handleBluetoothPrint()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 min-h-[40px] text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <Bluetooth className="h-4 w-4" aria-hidden="true" />
            <span>{printingBt ? "Menghubungkan..." : "Thermal Bluetooth"}</span>
          </button>
          <button
            type="button"
            onClick={handleBrowserPrint}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 min-h-[40px] text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            <span>Cetak Struk</span>
          </button>
        </div>
      </div>
    </div>
  );
}
