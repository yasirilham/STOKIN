import { formatQuantity, formatRupiah } from "@/lib/validation/product";
import { formatJakartaDateTime } from "@/lib/validation/stock";

export interface ReceiptData {
  storeName: string;
  storeAddress?: string | null;
  storePhone?: string | null;
  saleNumber: string;
  soldAt: string;
  totalAmount: number;
  paidAmount: number;
  changeAmount: number;
  paymentMethod: string;
  items: Array<{
    productName: string;
    quantity: number;
    unit: string;
    unitPrice: number;
    subtotal: number;
  }>;
}

function padLine(left: string, right: string, width: number): string {
  const maxLeft = Math.max(1, width - right.length - 1);
  const trimmedLeft = left.slice(0, maxLeft);
  const spaces = Math.max(1, width - trimmedLeft.length - right.length);
  return `${trimmedLeft}${" ".repeat(spaces)}${right}`;
}

/**
 * Menghasilkan teks struk untuk kertas 58mm (32 karakter) atau 80mm (48 karakter).
 */
export function buildReceiptPlainText(
  receipt: ReceiptData,
  paperWidth: 58 | 80 = 58
): string {
  const cols = paperWidth === 80 ? 48 : 32;
  const divider = "-".repeat(cols);
  const lines: string[] = [];

  lines.push(receipt.storeName.toUpperCase());
  if (receipt.storeAddress) lines.push(receipt.storeAddress);
  if (receipt.storePhone) lines.push(`Telp: ${receipt.storePhone}`);
  lines.push(divider);
  lines.push(`No   : ${receipt.saleNumber}`);
  lines.push(`Tgl  : ${formatJakartaDateTime(receipt.soldAt)} WIB`);
  lines.push(`Bayar: ${receipt.paymentMethod.toUpperCase()}`);
  lines.push(divider);

  for (const item of receipt.items) {
    lines.push(item.productName);
    const qtyPrice = `${formatQuantity(item.quantity)} ${item.unit} x ${formatRupiah(item.unitPrice)}`;
    const sub = formatRupiah(item.subtotal);
    lines.push(padLine(qtyPrice, sub, cols));
  }

  lines.push(divider);
  lines.push(padLine("TOTAL", formatRupiah(receipt.totalAmount), cols));
  lines.push(padLine("BAYAR", formatRupiah(receipt.paidAmount), cols));
  lines.push(padLine("KEMBALI", formatRupiah(receipt.changeAmount), cols));
  lines.push(divider);
  lines.push("Terima kasih telah berbelanja!");
  lines.push("\n\n");

  return lines.join("\n");
}

/**
 * Mengonversi struk menjadi byte ESC/POS standar untuk printer thermal Bluetooth.
 */
export function buildEscPosBytes(
  receipt: ReceiptData,
  paperWidth: 58 | 80 = 58
): Uint8Array {
  const encoder = new TextEncoder();
  const init = new Uint8Array([0x1b, 0x40]); // ESC @ Initialize
  const textBytes = encoder.encode(buildReceiptPlainText(receipt, paperWidth));
  const cut = new Uint8Array([0x1d, 0x56, 0x42, 0x00]); // GS V B 0 Feed & Cut

  const combined = new Uint8Array(init.length + textBytes.length + cut.length);
  combined.set(init, 0);
  combined.set(textBytes, init.length);
  combined.set(cut, init.length + textBytes.length);
  return combined;
}
