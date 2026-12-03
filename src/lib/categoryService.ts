/**
 * categoryService.ts - Service kategori produk.
 * Endpoint publik: /categories; endpoint admin: /admin/categories.
 * Data dari backend diubah ke bentuk frontend lewat transformCategory(ies) (utils.ts).
 */
import { api, ApiResponse, PaginatedResponse } from './api';
import { transformCategory, transformCategories } from './utils';
import type { ProductCategory } from '../types';

// Category filters
/** Filter daftar kategori: active (hanya aktif), search, urutan (sort_by/sort_dir), dan paginasi (per_page/page). */
export interface CategoryFilters {
    active?: boolean;
    search?: string;
    sort_by?: string;
    sort_dir?: 'asc' | 'desc';
    per_page?: number;
    page?: number;
}

// Category Service
export const categoryService = {
    /**
     * Mengambil semua kategori.
     * Endpoint: GET /categories (query dari filters)
     * Alur: request -> ubah tiap item dengan transformCategories -> kembalikan.
     * @param filters (opsional) filter.
     * @returns ApiResponse berisi array ProductCategory.
     */
    async getCategories(filters?: CategoryFilters): Promise<ApiResponse<ProductCategory[]>> {
        const response = await api.get<ApiResponse<any[]>>('/categories', filters as Record<string, string | number | boolean>);
        return {
            ...response,
            data: transformCategories(response.data || []),
        };
    },

    /**
     * Mengambil kategori berhalaman.
     * Endpoint: GET /categories (per_page default 15)
     * @param filters (opsional) filter.
     * @returns PaginatedResponse berisi ProductCategory + meta halaman.
     */
    async getCategoriesPaginated(filters?: CategoryFilters): Promise<PaginatedResponse<ProductCategory>> {
        const response = await api.get<PaginatedResponse<any>>('/categories', {
            ...filters,
            per_page: filters?.per_page || 15,
        } as Record<string, string | number | boolean>);
        return {
            ...response,
            data: transformCategories(response.data || []),
        };
    },

    /**
     * Mengambil satu kategori berdasarkan ID.
     * Endpoint: GET /categories/{id}
     * @param id id kategori.
     * @returns ApiResponse berisi ProductCategory.
     */
    async getCategoryById(id: string): Promise<ApiResponse<ProductCategory>> {
        const response = await api.get<ApiResponse<any>>(`/categories/${id}`);
        return {
            ...response,
            data: transformCategory(response.data),
        };
    },

    /**
     * Mengambil satu kategori berdasarkan slug (nama URL-friendly).
     * Endpoint: GET /categories/slug/{slug}
     * @param slug slug kategori.
     * @returns ApiResponse berisi ProductCategory.
     */
    async getCategoryBySlug(slug: string): Promise<ApiResponse<ProductCategory>> {
        const response = await api.get<ApiResponse<any>>(`/categories/slug/${slug}`);
        return {
            ...response,
            data: transformCategory(response.data),
        };
    },

    // ==================== ADMIN ====================

    /**
     * Membuat kategori baru (Admin).
     * Endpoint: POST /admin/categories
     * @param data data kategori tanpa id dan productCount (diisi backend).
     * @returns ApiResponse berisi kategori yang dibuat.
     */
    async createCategory(data: Omit<ProductCategory, 'id' | 'productCount'>): Promise<ApiResponse<ProductCategory>> {
        const response = await api.post<ApiResponse<any>>('/admin/categories', data);
        return {
            ...response,
            data: transformCategory(response.data),
        };
    },

    /**
     * Mengubah kategori (Admin).
     * Endpoint: PUT /admin/categories/{id}
     * @param id id kategori.
     * @param data field yang diubah (sebagian).
     * @returns ApiResponse berisi kategori terbaru.
     */
    async updateCategory(id: string, data: Partial<ProductCategory>): Promise<ApiResponse<ProductCategory>> {
        const response = await api.put<ApiResponse<any>>(`/admin/categories/${id}`, data);
        return {
            ...response,
            data: transformCategory(response.data),
        };
    },

    /**
     * Menghapus kategori (Admin).
     * Endpoint: DELETE /admin/categories/{id}
     * @param id id kategori.
     * @returns ApiResponse tanpa data (null).
     */
    async deleteCategory(id: string): Promise<ApiResponse<null>> {
        return api.delete<ApiResponse<null>>(`/admin/categories/${id}`);
    },
};

export default categoryService;
