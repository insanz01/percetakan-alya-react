import type { Product } from '../types';

/** Pilihan konfigurasi yang memengaruhi harga satu item. */
export interface PriceSelection {
    ukuranId: string;
    bahanId: string;
    sisiCetakId: string;
    finishingIds: string[];
    customWidth: number;
    customHeight: number;
}

export interface PriceResult {
    unitPrice: number;
    totalPrice: number;
    breakdown: { label: string; value: number }[];
}

/**
 * Menghitung harga satu item (dipakai halaman produk DAN keranjang agar angkanya selalu sama).
 * Rumus:
 *   harga dasar   = harga per pcs dari tier jumlah yang cocok dengan quantity
 *   harga satuan  = (dasar x pengali ukuran x pengali sisi cetak) + harga bahan + total finishing
 *   diskon promo  = harga satuan x persenPromo/100 (jika produk promo)
 *   total         = harga satuan setelah diskon x quantity
 */
export function calculatePrice(product: Product, sel: PriceSelection, quantity: number): PriceResult {
    const breakdown: { label: string; value: number }[] = [];

    // Tentukan tier harga bertingkat berdasarkan jumlah; jika tidak ada yang cocok pakai tier pertama.
    const tier = product.tierJumlah.find(t => quantity >= t.minQty && quantity <= t.maxQty);
    const baseUnitPrice = tier?.pricePerUnit || product.tierJumlah[0].pricePerUnit;
    breakdown.push({ label: 'Harga dasar per pcs', value: baseUnitPrice });

    // Pengali ukuran dari data produk.
    const size = product.ukuran.find(s => s.id === sel.ukuranId);
    let sizeMultiplier = size?.priceMultiplier || 1;

    // Ukuran custom: pengali = luas custom / luas ukuran dasar (minimal 1, tidak boleh lebih murah dari ukuran dasar).
    if (size?.name.toLowerCase().includes('custom') && sel.customWidth > 0 && sel.customHeight > 0) {
        const baseSize = product.ukuran[0];
        const baseArea = (baseSize?.width || 148) * (baseSize?.height || 210);
        const customArea = sel.customWidth * sel.customHeight;
        sizeMultiplier = Math.max(1, customArea / baseArea);
    }

    if (sizeMultiplier !== 1) {
        breakdown.push({ label: `Ukuran ${size?.name} (x${sizeMultiplier.toFixed(1)})`, value: baseUnitPrice * (sizeMultiplier - 1) });
    }

    // Bahan: ditambahkan sebagai biaya tetap per pcs.
    const material = product.bahan.find(m => m.id === sel.bahanId);
    const materialPrice = material?.pricePerUnit || 0;
    breakdown.push({ label: `Bahan: ${material?.name} ${material?.weight}`, value: materialPrice });

    // Sisi cetak (mis. 1 sisi/2 sisi): pengali terhadap harga dasar.
    const printSide = product.sisiCetak.find(p => p.id === sel.sisiCetakId);
    const printSideMultiplier = printSide?.priceMultiplier || 1;
    if (printSideMultiplier !== 1) {
        breakdown.push({ label: `Cetak ${printSide?.name} (x${printSideMultiplier.toFixed(1)})`, value: baseUnitPrice * (printSideMultiplier - 1) });
    }

    // Finishing: jumlahkan harga semua finishing yang dipilih.
    let finishingTotal = 0;
    sel.finishingIds.forEach(fId => {
        const finishing = product.finishing.find(f => f.id === fId);
        if (finishing) {
            finishingTotal += finishing.price;
            breakdown.push({ label: `Finishing: ${finishing.name}`, value: finishing.price });
        }
    });

    // Harga satuan sebelum diskon.
    const unitPrice = (baseUnitPrice * sizeMultiplier * printSideMultiplier) + materialPrice + finishingTotal;

    let discountedUnitPrice = unitPrice;
    // Diskon promo produk (persen) dikurangkan dari harga satuan; dicatat sebagai nilai negatif di breakdown.
    if (product.promo && product.persenPromo) {
        const discount = unitPrice * (product.persenPromo / 100);
        discountedUnitPrice = unitPrice - discount;
        breakdown.push({ label: `Diskon ${product.persenPromo}%`, value: -discount });
    }

    // Total = harga satuan akhir x jumlah.
    const totalPrice = discountedUnitPrice * quantity;

    return { unitPrice: discountedUnitPrice, totalPrice, breakdown };
}
