/**
 * types/index.ts - Definisi tipe TypeScript yang dipakai bersama oleh seluruh aplikasi.
 * Interface hanya ada saat kompilasi (tidak masuk ke hasil build); gunanya memastikan bentuk data
 * (produk, keranjang, pesanan, user) konsisten. Field berbahasa Indonesia mengikuti API backend.
 */

/**
 * Kategori produk (mis. Kartu Nama, Spanduk). ikon = nama ikon; urutan = urutan tampil; productCount = jumlah produk di kategori (dari backend).
 */
export interface ProductCategory {
    id: string;
    nama: string;
    slug: string;
    ikon?: string;
    deskripsi?: string;
    gambar?: string;
    aktif?: boolean;
    urutan?: number;
    productCount?: number;
}

/**
 * Pilihan ukuran produk. priceMultiplier = pengali harga (mis. 1.5 = harga 1,5x harga dasar). width/height/dimensions = info ukuran.
 */
export interface ProductSize {
    id: string;
    name: string;
    width?: number;
    height?: number;
    dimensions?: string;
    priceMultiplier: number;
}

/**
 * Pilihan bahan cetak (mis. Art Paper 260gsm). pricePerUnit = harga tambahan/satuan bahan; weight = gramasi.
 */
export interface ProductMaterial {
    id: string;
    name: string;
    weight?: string;
    pricePerUnit: number;
    description?: string;
}

/**
 * Pilihan sisi cetak (mis. 1 sisi / bolak-balik). priceMultiplier = pengali harga.
 */
export interface PrintSide {
    id: string;
    name: string;
    code?: string;
    priceMultiplier: number;
}

/**
 * Pilihan finishing tambahan (laminasi, potong, lipat, jilid, lainnya). price = biaya tambahan.
 */
export interface Finishing {
    id: string;
    name: string;
    type?: 'laminating' | 'cutting' | 'folding' | 'binding' | 'other';
    price: number;
    description?: string;
}

/**
 * Harga bertingkat berdasarkan jumlah: untuk jumlah minQty s/d maxQty, harga per unit = pricePerUnit (semakin banyak semakin murah).
 */
export interface QuantityTier {
    minQty: number;
    maxQty: number;
    pricePerUnit: number;
}

/**
 * Data produk cetak (bentuk frontend, camelCase; hasil transformProduct di utils.ts).
 * hargaDasar = harga dasar; ukuran/bahan/sisiCetak/finishing/tierJumlah = opsi konfigurasi;
 * terlaris & promo (+persenPromo) = penanda tampilan; minPesan = jumlah minimal; estimasiHari = lama pengerjaan;
 * beratPerPcs = berat (gram) untuk ongkir; produkRetail = produk jadi (tanpa desain);
 * butuhFileDesain = perlu unggah desain; tipeFileDiperbolehkan & ukuranFileMaks = aturan file; aktif = tampil/tidak.
 */
export interface Product {
    id: string;
    nama: string;
    slug: string;
    kategoriId: string;
    deskripsi: string;
    deskripsiSingkat: string;
    gambar: string[];
    hargaDasar: number;

    ukuran: ProductSize[];
    bahan: ProductMaterial[];
    sisiCetak: PrintSide[];
    finishing: Finishing[];
    tierJumlah: QuantityTier[];

    terlaris: boolean;
    promo: boolean;
    persenPromo?: number;
    minPesan: number;
    estimasiHari: number;
    beratPerPcs: number;

    produkRetail?: boolean;
    butuhFileDesain?: boolean;

    tipeFileDiperbolehkan: string[];
    ukuranFileMaks: number;

    aktif?: boolean;
    category?: ProductCategory;
    templateDesain?: ProductDesignTemplate[];
}

/**
 * Template desain siap pakai yang bisa dipilih pelanggan untuk satu produk (nama + gambar).
 */
export interface ProductDesignTemplate {
    id: string;
    nama: string;
    gambar: string;
}

/**
 * Pilihan pelanggan untuk satu item keranjang: id ukuran/bahan/sisi cetak, id finishing, jumlah, ukuran kustom (opsional), dan nama pilihan (untuk ditampilkan/disimpan di pesanan).
 */
export interface CartItemConfig {
    ukuran_id: string;
    bahan_id: string;
    sisi_cetak_id: string;
    finishingIds: string[];
    jumlah: number;
    customWidth?: number;
    customHeight?: number;
    nama_ukuran?: string;
    nama_bahan?: string;
    nama_sisi_cetak?: string;
    nama_finishing?: string[];
}

/**
 * Satu baris di keranjang belanja: produk, konfigurasinya, file desain (uploadedFile/designFile), harga_satuan, harga_total, waktu dibuat.
 */
export interface CartItem {
    id: string;
    produk_id: string;
    product: Product;
    config: CartItemConfig;
    uploadedFile?: UploadedFile;
    designFile?: UploadedFile;
    harga_satuan: number;
    harga_total: number;
    created_at: Date;
}

/**
 * File yang diunggah pelanggan (sisi frontend): nama, ukuran, tipe, url, status unggah (uploading/success/error), previewUrl, dan sumber (unggah sendiri / template / diskusi dengan admin).
 * Catatan: berbeda dengan UploadedFile di lib/fileService.ts (data dari backend).
 */
export interface UploadedFile {
    id: string;
    name: string;
    size: number;
    type: string;
    url: string;
    status: 'uploading' | 'success' | 'error';
    previewUrl?: string;
    source?: 'upload' | 'template' | 'discuss';
}

/**
 * Status alur pesanan: menunggu bayar -> pembayaran terverifikasi -> verifikasi file -> (file ditolak) -> produksi -> finishing -> dikirim -> diterima; atau dibatalkan.
 */
export type OrderStatus =
    | 'pending_payment'
    | 'payment_verified'
    | 'file_verification'
    | 'file_rejected'
    | 'in_production'
    | 'finishing'
    | 'shipped'
    | 'delivered'
    | 'cancelled';

/**
 * Satu item dalam pesanan (bentuk dari backend, nama field bahasa Indonesia). Berisi pilihan spesifikasi, jumlah, harga, info file desain yang diunggah, dan status item.
 */
export interface OrderItem {
    id: string;
    pesanan_id: string;
    produk_id: string;
    product?: Product;
    ukuran_id?: string;
    nama_ukuran?: string;
    bahan_id?: string;
    nama_bahan?: string;
    sisi_cetak_id?: string;
    nama_sisi_cetak?: string;
    finishing_ids?: string[];
    nama_finishing?: string[];
    lebar_kustom?: number;
    tinggi_kustom?: number;
    jumlah: number;
    harga_satuan: number;
    harga_total: number;
    nama_file_diunggah?: string;
    tautan_file_diunggah?: string;
    status_file_diunggah?: string;
    status: OrderStatus;
    catatan?: string;
    created_at: Date;
    updated_at: Date;
}

/**
 * Alamat pengiriman milik user: penerima, telepon, alamat, kota, provinsi, kode pos; utama = alamat utama/default.
 */
export interface ShippingAddress {
    id: string;
    nama_penerima: string;
    telepon: string;
    alamat: string;
    kota: string;
    provinsi: string;
    kode_pos: string;
    utama: boolean;
}

/**
 * Data pesanan. nomor_pesanan = nomor unik; items = daftar item; metode/kurir/nomor_resi = pengiriman;
 * subtotal + biaya_kirim - diskon = total; status = tahap pesanan; status_bayar = pending/paid/expired/refunded;
 * batas_bayar & dibayar_pada = waktu batas dan waktu pembayaran.
 */
/** Satu entri riwayat perubahan status pesanan (dari backend). */
export interface OrderStatusHistory {
    id: string;
    status: OrderStatus;
    catatan?: string | null;
    user_nama?: string | null;
    created_at: string;
}

export interface Order {
    id: string;
    nomor_pesanan: string;
    pengguna_id?: string;
    user?: {
        id: string;
        nama: string;
        email: string;
        telepon?: string;
    };
    items: OrderItem[];
    alamat_pengiriman_id?: string;
    shipping_address?: ShippingAddress;
    metode_pengiriman: string;
    kurir?: string;
    nomor_resi?: string;
    metode_pembayaran: string;
    tipe_pembayaran?: string;
    catatan?: string;
    subtotal: number;
    biaya_kirim: number;
    diskon: number;
    total: number;
    status: OrderStatus;
    status_bayar: 'pending' | 'paid' | 'expired' | 'refunded';
    riwayat_status?: OrderStatusHistory[];
    batas_bayar?: Date;
    dibayar_pada?: Date;
    created_at: Date;
    updated_at: Date;
}

/**
 * Data pengguna. peran = customer / admin / super_admin; aktif = akun aktif; addresses = alamat pengiriman; orders_count = jumlah pesanan (untuk admin).
 */
export interface User {
    id: string;
    email: string;
    nama: string;
    telepon?: string;
    foto_profil?: string;
    addresses: ShippingAddress[];
    orders?: Order[];
    orders_count?: number;
    peran?: 'customer' | 'admin' | 'super_admin';
    aktif?: boolean;
    email_diverifikasi_pada?: string;
    created_at?: string;
    updated_at?: string;
}

/**
 * Notifikasi singkat di layar (dipakai useUIStore): type (success/error/warning/info), judul, pesan, dan lama tampil (ms).
 */
export interface Toast {
    id: string;
    type: 'success' | 'error' | 'warning' | 'info';
    title: string;
    message?: string;
    duration?: number;
}

/**
 * Penanda modal yang sedang terbuka (login, register, cart, search) atau null jika tidak ada.
 */
export interface ModalState {
    isOpen: boolean;
    type: 'login' | 'register' | 'cart' | 'search' | null;
}

/**
 * Hasil pencarian global: daftar produk, daftar kategori, dan total. Catatan: nama sama dengan SearchResult di lib/productService.ts tetapi bentuknya berbeda.
 */
export interface SearchResult {
    products: Product[];
    categories: ProductCategory[];
    total: number;
}
