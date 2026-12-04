import { describe, it, expect } from 'vitest';
import {
    formatPrice, formatDate, formatDateTime, formatWeight, truncate, slugify,
    snakeToCamel, transformKeys, transformProduct, transformProducts,
    serializeProduct, transformCategory, transformCategories,
} from './utils';

// Intl memakai spasi tak-pecah (NBSP) setelah "Rp"; samakan agar tes stabil.
const norm = (s: string) => s.replace(/ /g, ' ');

describe('formatPrice', () => {
    it('memformat Rupiah dengan pemisah ribuan titik tanpa desimal', () => {
        expect(norm(formatPrice(15000))).toBe('Rp 15.000');
        expect(norm(formatPrice(1250000))).toBe('Rp 1.250.000');
    });
    it('menampilkan nol', () => {
        expect(norm(formatPrice(0))).toBe('Rp 0');
    });
    it('membulatkan pecahan ke rupiah terdekat', () => {
        expect(norm(formatPrice(1500.6))).toBe('Rp 1.501');
        expect(norm(formatPrice(1500.4))).toBe('Rp 1.500');
    });
    it('memformat angka negatif dengan tanda minus', () => {
        expect(norm(formatPrice(-2500))).toBe('-Rp 2.500');
    });
});

describe('formatDate & formatDateTime', () => {
    // Date dibuat dari komponen lokal agar tidak bergantung zona waktu.
    it('memformat tanggal ke bahasa Indonesia dari objek Date', () => {
        expect(formatDate(new Date(2026, 11, 3))).toBe('3 Desember 2026');
        expect(formatDate(new Date(2026, 0, 15))).toBe('15 Januari 2026');
    });
    it('menerima string tanggal (dengan jam tengah hari agar aman zona waktu)', () => {
        expect(formatDate('2026-12-03T12:00:00')).toBe('3 Desember 2026');
    });
    it('memformat tanggal dan jam singkat', () => {
        expect(formatDateTime(new Date(2026, 11, 3, 14, 30))).toBe('3 Des 2026, 14.30');
        expect(formatDateTime(new Date(2026, 4, 9, 7, 5))).toBe('9 Mei 2026, 07.05');
    });
});

describe('formatWeight', () => {
    it('di bawah 1000 gram ditampilkan dalam gr', () => {
        expect(formatWeight(500)).toBe('500 gr');
        expect(formatWeight(0)).toBe('0 gr');
        expect(formatWeight(999)).toBe('999 gr');
    });
    it('batas 1000 gram menjadi 1.0 kg', () => {
        expect(formatWeight(1000)).toBe('1.0 kg');
    });
    it('kg dibulatkan 1 desimal', () => {
        expect(formatWeight(1500)).toBe('1.5 kg');
        expect(formatWeight(2340)).toBe('2.3 kg');
    });
});

describe('truncate', () => {
    it('tidak memotong teks yang panjangnya <= batas', () => {
        expect(truncate('halo', 4)).toBe('halo');
        expect(truncate('', 3)).toBe('');
    });
    it('memotong dan menambah "..." bila melebihi batas', () => {
        expect(truncate('Kartu Nama Premium', 5)).toBe('Kartu...');
    });
});

describe('slugify', () => {
    it('mengubah teks menjadi slug', () => {
        expect(slugify('Kartu Nama Premium')).toBe('kartu-nama-premium');
    });
    it('membuang karakter khusus dan merapikan spasi ganda', () => {
        expect(slugify('Brosur & Flyer (A4)!')).toBe('brosur-flyer-a4');
        expect(slugify('a   b')).toBe('a-b');
    });
    it('tidak menghasilkan "-" di awal/akhir untuk teks berspasi di tepi', () => {
        expect(slugify('  Kartu Nama  ')).toBe('kartu-nama');
        expect(slugify('\tBrosur\n')).toBe('brosur');
    });
    it('membuang "-" di tepi yang sudah ada di teks sumber', () => {
        expect(slugify('-kartu nama-')).toBe('kartu-nama');
        expect(slugify('--a--')).toBe('a');
    });
    it('"-" di tengah dirapikan; karakter khusus di tepi tidak menyisakan "-"', () => {
        expect(slugify('a - b')).toBe('a-b');
        expect(slugify('(Promo) Kartu Nama!')).toBe('promo-kartu-nama');
    });
    it('teks kosong atau hanya simbol menghasilkan string kosong', () => {
        expect(slugify('')).toBe('');
        expect(slugify('  !!!  ')).toBe('');
    });
});

describe('snakeToCamel & transformKeys', () => {
    it('mengubah snake_case menjadi camelCase', () => {
        expect(snakeToCamel('harga_dasar')).toBe('hargaDasar');
        expect(snakeToCamel('a_b_c')).toBe('aBC');
        expect(snakeToCamel('sudahcamel')).toBe('sudahcamel');
    });
    it('transformKeys hanya mengubah kunci level pertama (dangkal)', () => {
        const hasil = transformKeys({ kategori_id: 1, nested_obj: { dalam_kunci: 2 } });
        expect(hasil).toEqual({ kategoriId: 1, nestedObj: { dalam_kunci: 2 } });
    });
});

describe('transformProduct', () => {
    const mentah = {
        id: 'p1', nama: 'Kartu Nama', slug: 'kartu-nama', kategori_id: 'k1',
        deskripsi: 'desk', deskripsi_singkat: 'sing',
        gambar: ['a.jpg'], harga_dasar: '12500.50',
        ukuran: [{ id: 'u1' }], bahan: [{ id: 'b1' }], sisi_cetak: [{ id: 's1' }],
        finishing: [{ id: 'f1' }], tier_jumlah: [{ min: 1 }],
        terlaris: true, promo: true, persen_promo: 10, min_pesan: 50,
        estimasi_hari: 5, berat_per_pcs: 2, produk_retail: true,
        butuh_file_desain: false, tipe_file_diperbolehkan: ['pdf'], ukuran_file_maks: 20,
        aktif: false, category: { id: 'k1' },
        design_templates: [{ id: 't1', nama: 'T', gambar: 'g.png', extra: 'x' }],
    };

    it('memetakan semua field snake_case ke camelCase dan parse harga string', () => {
        const p = transformProduct(mentah);
        expect(p).toMatchObject({
            id: 'p1', kategoriId: 'k1', deskripsiSingkat: 'sing', hargaDasar: 12500.5,
            sisiCetak: [{ id: 's1' }], tierJumlah: [{ min: 1 }], persenPromo: 10,
            minPesan: 50, estimasiHari: 5, beratPerPcs: 2, produkRetail: true,
            butuhFileDesain: false, tipeFileDiperbolehkan: ['pdf'], ukuranFileMaks: 20,
            aktif: false, category: { id: 'k1' },
        });
        expect(p.templateDesain).toEqual([{ id: 't1', nama: 'T', gambar: 'g.png' }]);
    });

    it('memberi nilai bawaan untuk field yang tidak ada', () => {
        const p = transformProduct({ id: 'p2' });
        expect(p).toMatchObject({
            gambar: [], hargaDasar: 0, ukuran: [], bahan: [], sisiCetak: [], finishing: [],
            tierJumlah: [], terlaris: false, promo: false, persenPromo: 0, minPesan: 1,
            estimasiHari: 3, beratPerPcs: 0, produkRetail: false, butuhFileDesain: true,
            tipeFileDiperbolehkan: [], ukuranFileMaks: 50, aktif: true, templateDesain: [],
        });
    });

    it('hargaDasar tidak valid menjadi 0', () => {
        expect(transformProduct({ harga_dasar: 'abc' }).hargaDasar).toBe(0);
    });

    it('butuhFileDesain true kecuali false eksplisit; aktif false tetap false', () => {
        expect(transformProduct({ butuh_file_desain: null }).butuhFileDesain).toBe(true);
        expect(transformProduct({ aktif: false }).aktif).toBe(false);
        expect(transformProduct({ aktif: null }).aktif).toBe(true);
    });

    it('transformProducts memetakan array dan kosong tetap kosong', () => {
        expect(transformProducts([])).toEqual([]);
        expect(transformProducts([{ id: 'a' }, { id: 'b' }]).map((p) => p.id)).toEqual(['a', 'b']);
    });
});

describe('serializeProduct', () => {
    it('memetakan camelCase ke snake_case', () => {
        expect(serializeProduct({ nama: 'X', kategoriId: 'k1', hargaDasar: 100, sisiCetak: [1], butuhFileDesain: false }))
            .toEqual({ nama: 'X', kategori_id: 'k1', harga_dasar: 100, sisi_cetak: [1], butuh_file_desain: false });
    });
    it('melewati field undefined tetapi mempertahankan false/0/null/string kosong', () => {
        const hasil = serializeProduct({ nama: undefined, aktif: false, hargaDasar: 0, deskripsi: '', slug: null });
        expect(hasil).toEqual({ aktif: false, harga_dasar: 0, deskripsi: '', slug: null });
        expect('nama' in hasil).toBe(false);
    });
    it('mengabaikan field yang tidak dikenal (mis. id, category)', () => {
        expect(serializeProduct({ id: 'p1', category: {}, nama: 'A' })).toEqual({ nama: 'A' });
    });
    it('objek kosong menghasilkan objek kosong (update parsial aman)', () => {
        expect(serializeProduct({})).toEqual({});
    });
});

describe('transformCategory', () => {
    it('memetakan field & product_count menjadi productCount', () => {
        expect(transformCategory({ id: 'k', nama: 'N', slug: 's', ikon: 'i', deskripsi: 'd', gambar: 'g', aktif: false, urutan: 3, product_count: 7 }))
            .toEqual({ id: 'k', nama: 'N', slug: 's', ikon: 'i', deskripsi: 'd', gambar: 'g', aktif: false, urutan: 3, productCount: 7 });
    });
    it('nilai bawaan: aktif true, urutan 0, productCount 0 (urutan 0 tetap 0)', () => {
        const c = transformCategory({ id: 'k' });
        expect(c).toMatchObject({ aktif: true, urutan: 0, productCount: 0 });
        expect(transformCategory({ urutan: 0 }).urutan).toBe(0);
    });
    it('transformCategories memetakan array', () => {
        expect(transformCategories([{ id: 'a', product_count: 2 }])[0].productCount).toBe(2);
    });
});
