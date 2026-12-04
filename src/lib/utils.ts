// Utility functions
// Fungsi bantu murni (tidak memanggil API): format tampilan & transformasi data backend <-> frontend.

/**
 * Format price to Indonesian Rupiah
 * Contoh: 15000 -> "Rp 15.000" (tanpa desimal).
 * @param price angka harga.
 * @returns string berformat Rupiah.
 */
export function formatPrice(price: number): string {
    return new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
    }).format(price);
}

/**
 * Format date to Indonesian locale
 * Contoh: "3 Desember 2026".
 * @param date objek Date atau string tanggal.
 * @returns tanggal berformat Indonesia.
 */
export function formatDate(date: Date | string): string {
    const d = typeof date === 'string' ? new Date(date) : date;
    return d.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    });
}

/**
 * Format datetime to Indonesian locale
 * Contoh: "3 Des 2026, 14.30" (tanggal + jam:menit).
 * @param date objek Date atau string tanggal.
 * @returns tanggal & jam berformat Indonesia.
 */
export function formatDateTime(date: Date | string): string {
    const d = typeof date === 'string' ? new Date(date) : date;
    return d.toLocaleString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
}

/**
 * Format weight
 * Jika >= 1000 gram ditampilkan dalam kg (1 desimal), selain itu dalam gram.
 * @param grams berat dalam gram.
 * @returns mis. "1.5 kg" atau "500 gr".
 */
export function formatWeight(grams: number): string {
    if (grams >= 1000) {
        return `${(grams / 1000).toFixed(1)} kg`;
    }
    return `${grams} gr`;
}

/**
 * Truncate text with ellipsis
 * Memotong teks yang melebihi batas lalu menambah "...".
 * @param text teks asli.
 * @param length panjang maksimal sebelum dipotong.
 * @returns teks asli (jika cukup pendek) atau teks terpotong + "...".
 */
export function truncate(text: string, length: number): string {
    if (text.length <= length) return text;
    return text.slice(0, length) + '...';
}

/**
 * Generate slug from text
 * Contoh: "Kartu Nama Premium" -> "kartu-nama-premium".
 * Alur: huruf kecil -> hapus karakter khusus -> pangkas spasi di tepi -> spasi jadi "-" -> rapikan "--"
 * -> buang "-" di awal/akhir. (Pangkas HARUS sebelum spasi diganti "-", kalau tidak spasi tepi jadi "-".)
 * @param text teks sumber.
 * @returns slug untuk URL.
 */
export function slugify(text: string): string {
    return text
        .toLowerCase()
        .replace(/[^\w\s-]/g, '')
        .trim()
        .replace(/\s+/g, '-')
        .replace(/--+/g, '-')
        .replace(/^-+|-+$/g, '');
}

/**
 * Convert snake_case to camelCase
 * Contoh: "harga_dasar" -> "hargaDasar".
 * @param str teks snake_case.
 * @returns teks camelCase.
 */
export function snakeToCamel(str: string): string {
    return str.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());
}

/**
 * Transform object keys from snake_case to camelCase (shallow)
 * "Shallow" = hanya kunci level pertama; objek bersarang tidak diubah.
 * @param obj objek dengan kunci snake_case.
 * @returns objek baru dengan kunci camelCase.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function transformKeys(obj: Record<string, any>): Record<string, any> {
    const result: Record<string, any> = {};
    for (const key in obj) {
        const camelKey = snakeToCamel(key);
        result[camelKey] = obj[key];
    }
    return result;
}

/**
 * Transform API product response to frontend Product type
 * Memetakan field backend (snake_case, bahasa Indonesia) ke tipe Product frontend (camelCase)
 * sambil memberi nilai bawaan (mis. gambar [], minPesan 1, estimasiHari 3).
 * hargaDasar di-parseFloat karena backend bisa mengirim string desimal.
 * @param apiProduct objek produk mentah dari backend.
 * @returns objek produk bentuk frontend.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function transformProduct(apiProduct: any): any {
    return {
        id: apiProduct.id,
        nama: apiProduct.nama,
        slug: apiProduct.slug,
        kategoriId: apiProduct.kategori_id,
        deskripsi: apiProduct.deskripsi,
        deskripsiSingkat: apiProduct.deskripsi_singkat,
        gambar: apiProduct.gambar || [],

        hargaDasar: parseFloat(apiProduct.harga_dasar) || 0,

        ukuran: apiProduct.ukuran || [],
        bahan: apiProduct.bahan || [],
        sisiCetak: apiProduct.sisi_cetak || [],
        finishing: apiProduct.finishing || [],
        tierJumlah: apiProduct.tier_jumlah || [],

        terlaris: apiProduct.terlaris || false,
        promo: apiProduct.promo || false,
        persenPromo: apiProduct.persen_promo || 0,
        minPesan: apiProduct.min_pesan || 1,
        estimasiHari: apiProduct.estimasi_hari || 3,
        beratPerPcs: apiProduct.berat_per_pcs || 0,

        produkRetail: apiProduct.produk_retail || false,
        // true kecuali backend mengirim false secara eksplisit
        butuhFileDesain: apiProduct.butuh_file_desain !== false,

        tipeFileDiperbolehkan: apiProduct.tipe_file_diperbolehkan || [],
        ukuranFileMaks: apiProduct.ukuran_file_maks || 50,

        // `??` dipakai agar nilai false tetap false (tidak jadi true)
        aktif: apiProduct.aktif ?? true,
        category: apiProduct.category,
        templateDesain: (apiProduct.design_templates || []).map((t: any) => ({
            id: t.id,
            nama: t.nama,
            gambar: t.gambar,
        })),
    };
}

/**
 * Serialize a frontend Product (camelCase) into the snake_case shape
 * the API's admin product endpoints validate/persist.
 * Kebalikan transformProduct. Hanya field yang ada di peta `map` dan tidak undefined
 * yang dikirim, sehingga update sebagian (Partial) tidak menimpa field lain.
 * @param product objek produk frontend (boleh sebagian).
 * @returns objek snake_case siap dikirim ke backend.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function serializeProduct(product: Record<string, any>): Record<string, unknown> {
    // Peta nama field frontend (camelCase) -> backend (snake_case)
    const map: Record<string, string> = {
        nama: 'nama',
        slug: 'slug',
        kategoriId: 'kategori_id',
        deskripsi: 'deskripsi',
        deskripsiSingkat: 'deskripsi_singkat',
        gambar: 'gambar',
        hargaDasar: 'harga_dasar',
        ukuran: 'ukuran',
        bahan: 'bahan',
        sisiCetak: 'sisi_cetak',
        finishing: 'finishing',
        tierJumlah: 'tier_jumlah',
        terlaris: 'terlaris',
        promo: 'promo',
        persenPromo: 'persen_promo',
        minPesan: 'min_pesan',
        estimasiHari: 'estimasi_hari',
        beratPerPcs: 'berat_per_pcs',
        produkRetail: 'produk_retail',
        butuhFileDesain: 'butuh_file_desain',
        tipeFileDiperbolehkan: 'tipe_file_diperbolehkan',
        ukuranFileMaks: 'ukuran_file_maks',
        aktif: 'aktif',
    };

    const data: Record<string, unknown> = {};
    for (const [camelKey, snakeKey] of Object.entries(map)) {
        if (product[camelKey] !== undefined) {
            data[snakeKey] = product[camelKey];
        }
    }
    return data;
}

/**
 * Transform array of API products to frontend Product types
 * @param apiProducts array produk mentah dari backend.
 * @returns array produk bentuk frontend (memanggil transformProduct per item).
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function transformProducts(apiProducts: any[]): any[] {
    return apiProducts.map(transformProduct);
}

/**
 * Transform API category response to frontend Category type
 * Memetakan field kategori backend ke ProductCategory; product_count menjadi productCount.
 * @param apiCategory objek kategori mentah dari backend.
 * @returns objek kategori bentuk frontend.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function transformCategory(apiCategory: any): any {
    return {
        id: apiCategory.id,
        nama: apiCategory.nama,
        slug: apiCategory.slug,
        ikon: apiCategory.ikon,
        deskripsi: apiCategory.deskripsi,
        gambar: apiCategory.gambar,
        aktif: apiCategory.aktif ?? true,
        urutan: apiCategory.urutan ?? 0,
        productCount: apiCategory.product_count ?? 0,
    };
}

/**
 * Transform array of API categories to frontend Category types
 * @param apiCategories array kategori mentah dari backend.
 * @returns array kategori bentuk frontend.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function transformCategories(apiCategories: any[]): any[] {
    return apiCategories.map(transformCategory);
}

