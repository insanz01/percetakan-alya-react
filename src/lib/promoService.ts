/**
 * promoService.ts - Service kode promo / diskon.
 * Publik: validasi kode saat checkout. Admin: CRUD promo.
 */
import { api, ApiResponse, PaginatedResponse } from './api';

// Promo type
/**
 * Data promo. kode = kode yang diketik pelanggan; tipe 'percentage' (persen)
 * atau 'fixed' (potongan nominal); diskon = nilai potongan; min_beli = minimal belanja;
 * maks_diskon = batas potongan (untuk persen); batas_penggunaan vs jumlah_penggunaan = kuota
 * dan pemakaian; tanggal_mulai/berakhir = masa berlaku; aktif = status aktif.
 */
export interface Promo {
    id: string;
    kode: string;
    deskripsi?: string;
    tipe: 'percentage' | 'fixed';
    diskon: number;
    min_beli: number;
    maks_diskon?: number;
    batas_penggunaan?: number;
    jumlah_penggunaan: number;
    tanggal_mulai?: string;
    tanggal_berakhir?: string;
    aktif: boolean;
    created_at: string;
    updated_at: string;
}

/** Promo aktif versi publik (tanpa kuota/pemakaian). */
export type ActivePromo = Pick<Promo, 'id' | 'kode' | 'deskripsi' | 'tipe' | 'diskon' | 'min_beli' | 'maks_diskon' | 'tanggal_berakhir'>;

// Promo filters
/** Filter daftar promo: active, valid_only (hanya yang masih berlaku), search, urutan, paginasi. */
export interface PromoFilters {
    active?: boolean;
    valid_only?: boolean;
    search?: string;
    sort_by?: string;
    sort_dir?: 'asc' | 'desc';
    per_page?: number;
    page?: number;
}

// Promo validation result
/** Hasil validasi kode: data promo, nominal diskon, dan total akhir setelah diskon. */
export interface PromoValidationResult {
    promo: Promo;
    diskon: number;
    final_amount: number;
}

// Create/Update promo
/** Data untuk membuat/mengubah promo (field wajib: kode, tipe, diskon). */
export interface PromoInput {
    kode: string;
    deskripsi?: string;
    tipe: 'percentage' | 'fixed';
    diskon: number;
    min_beli?: number;
    maks_diskon?: number;
    batas_penggunaan?: number;
    tanggal_mulai?: string;
    tanggal_berakhir?: string;
    aktif?: boolean;
}

// Promo Service
export const promoService = {
    // ==================== PUBLIC ====================

    /**
     * Daftar promo yang sedang berlaku (untuk halaman Promo). Kedaluwarsa/nonaktif tidak pernah ikut.
     * Endpoint: GET /promos/active
     */
    async getActive(): Promise<ApiResponse<ActivePromo[]>> {
        return api.get<ApiResponse<ActivePromo[]>>('/promos/active');
    },

    /**
     * Memvalidasi kode promo saat checkout.
     * Endpoint: POST /promos/validate
     * @param kode kode promo.
     * @param amount total belanja (untuk cek minimal beli & hitung diskon).
     * @returns ApiResponse berisi PromoValidationResult.
     */
    async validateCode(kode: string, amount: number): Promise<ApiResponse<PromoValidationResult>> {
        return api.post<ApiResponse<PromoValidationResult>>('/promos/validate', {
            kode,
            amount,
        });
    },

    // ==================== ADMIN ====================

    /**
     * Mengambil semua promo (Admin).
     * Endpoint: GET /admin/promos
     * @param filters (opsional) filter.
     * @returns ApiResponse berisi array Promo.
     */
    async getPromos(filters?: PromoFilters): Promise<ApiResponse<Promo[]>> {
        return api.get<ApiResponse<Promo[]>>('/admin/promos', filters as Record<string, string | number | boolean>);
    },

    /**
     * Mengambil promo berhalaman (Admin).
     * Endpoint: GET /admin/promos (per_page default 15)
     * @param filters (opsional) filter.
     * @returns PaginatedResponse berisi Promo + meta halaman.
     */
    async getPromosPaginated(filters?: PromoFilters): Promise<PaginatedResponse<Promo>> {
        return api.get<PaginatedResponse<Promo>>('/admin/promos', {
            ...filters,
            per_page: filters?.per_page || 15,
        } as Record<string, string | number | boolean>);
    },

    /**
     * Mengambil satu promo (Admin).
     * Endpoint: GET /admin/promos/{id}
     * @param id id promo.
     * @returns ApiResponse berisi Promo.
     */
    async getPromoById(id: string): Promise<ApiResponse<Promo>> {
        return api.get<ApiResponse<Promo>>(`/admin/promos/${id}`);
    },

    /**
     * Membuat promo baru (Admin).
     * Endpoint: POST /admin/promos
     * @param data data promo.
     * @returns ApiResponse berisi Promo yang dibuat.
     */
    async createPromo(data: PromoInput): Promise<ApiResponse<Promo>> {
        return api.post<ApiResponse<Promo>>('/admin/promos', data);
    },

    /**
     * Mengubah promo (Admin).
     * Endpoint: PUT /admin/promos/{id}
     * @param id id promo.
     * @param data field yang diubah (sebagian).
     * @returns ApiResponse berisi Promo terbaru.
     */
    async updatePromo(id: string, data: Partial<PromoInput>): Promise<ApiResponse<Promo>> {
        return api.put<ApiResponse<Promo>>(`/admin/promos/${id}`, data);
    },

    /**
     * Menghapus promo (Admin).
     * Endpoint: DELETE /admin/promos/{id}
     * @param id id promo.
     * @returns ApiResponse tanpa data (null).
     */
    async deletePromo(id: string): Promise<ApiResponse<null>> {
        return api.delete<ApiResponse<null>>(`/admin/promos/${id}`);
    },

    /**
     * Menambah hitungan pemakaian promo sebanyak 1 (Admin).
     * Endpoint: POST /admin/promos/{id}/increment-usage
     * @param id id promo.
     * @returns ApiResponse berisi Promo terbaru.
     */
    async incrementUsage(id: string): Promise<ApiResponse<Promo>> {
        return api.post<ApiResponse<Promo>>(`/admin/promos/${id}/increment-usage`);
    },
};

export default promoService;
