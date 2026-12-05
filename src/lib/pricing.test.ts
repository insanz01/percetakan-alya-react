import { beforeEach, describe, expect, it } from 'vitest';
import type { Product } from '../types';
import { useCartStore } from '../store';
import { calculatePrice } from './pricing';

const produk = {
    id: 'p1', nama: 'X-Banner', tierJumlah: [
        { minQty: 1, maxQty: 4, pricePerUnit: 85000 }, { minQty: 5, maxQty: 9, pricePerUnit: 75000 }, { minQty: 10, maxQty: 99999, pricePerUnit: 65000 },
    ],
    ukuran: [{ id: 'u1', name: '60x160', priceMultiplier: 1 }],
    bahan: [{ id: 'b1', name: 'Albatros', weight: '280gsm', pricePerUnit: 0 }, { id: 'b2', name: 'Flexi', weight: '340gsm', pricePerUnit: 15000 }],
    sisiCetak: [{ id: 's1', name: '1 Sisi', code: '4/0', priceMultiplier: 1 }], finishing: [], promo: false, minPesan: 1, beratPerPcs: 1000,
} as unknown as Product;
const sel = { ukuranId: 'u1', bahanId: 'b1', sisiCetakId: 's1', finishingIds: [], customWidth: 0, customHeight: 0 };

describe('calculatePrice', () => {
    it('memakai tier jumlah yang cocok dan menambah harga bahan', () => {
        expect(calculatePrice(produk, sel, 1).unitPrice).toBe(85000);
        expect(calculatePrice(produk, sel, 10).unitPrice).toBe(65000);
        expect(calculatePrice(produk, { ...sel, bahanId: 'b2' }, 5)).toMatchObject({ unitPrice: 90000, totalPrice: 450000 });
    });
});

describe('keranjang: ubah jumlah menghitung ulang harga bertingkat', () => {
    beforeEach(() => useCartStore.setState({ items: [] }));

    it('2 pcs -> 10 pcs memakai harga tier 10+ (bukan harga lama)', () => {
        useCartStore.getState().addItem(produk, { ukuran_id: 'u1', bahan_id: 'b1', sisi_cetak_id: 's1', finishingIds: [], jumlah: 2 }, 85000, 170000);
        const id = useCartStore.getState().items[0].id;

        useCartStore.getState().updateItemQuantity(id, 10);

        expect(useCartStore.getState().items[0]).toMatchObject({ harga_satuan: 65000, harga_total: 650000 });
    });
});
