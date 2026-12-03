/**
 * productService.ts - Service produk.
 * Endpoint publik: /products...; endpoint admin: /admin/products...
 * Data dari backend diubah ke bentuk frontend dengan transformProduct(s),
 * dan sebelum dikirim ke backend diubah dengan serializeProduct (lihat utils.ts).
 */
import { api, ApiResponse, PaginatedResponse } from './api';
import { transformProduct, transformProducts, serializeProduct } from './utils';
import type { Product } from '../types';

// Product filters
/**
 * Filter daftar produk: kategori_id, active, best_seller (terlaris), promo,
 * retail, search, urutan (sort_by/sort_dir), paginasi (per_page/page).
 */
export interface ProductFilters {
    kategori_id?: string;
    active?: boolean;
    best_seller?: boolean;
    promo?: boolean;
    retail?: boolean;
    search?: string;
    sort_by?: string;
    sort_dir?: 'asc' | 'desc';
    per_page?: number;
    page?: number;
}

// Search result
/** Hasil pencarian: daftar produk dan jumlah total yang cocok. */
export interface SearchResult {
    products: Product[];
    total: number;
}

// Product Service
export const productService = {
    /**
     * Mengambil semua produk.
     * Endpoint: GET /products (query dari filters)
     * Alur: request -> transformProducts -> kembalikan.
     * @param filters (opsional) filter.
     * @returns ApiResponse berisi array Product.
     */
    async getProducts(filters?: ProductFilters): Promise<ApiResponse<Product[]>> {
        const response = await api.get<ApiResponse<any[]>>('/products', filters as Record<string, string | number | boolean>);
        return {
            ...response,
            data: transformProducts(response.data || []),
        };
    },

    /**
     * Mengambil produk berhalaman.
     * Endpoint: GET /products (per_page default 15)
     * @param filters (opsional) filter.
     * @returns PaginatedResponse berisi Product + meta halaman.
     */
    async getProductsPaginated(filters?: ProductFilters): Promise<PaginatedResponse<Product>> {
        const response = await api.get<PaginatedResponse<any>>('/products', {
            ...filters,
            per_page: filters?.per_page || 15,
        } as Record<string, string | number | boolean>);
        return {
            ...response,
            data: transformProducts(response.data || []),
        };
    },

    /**
     * Mengambil satu produk berdasarkan ID.
     * Endpoint: GET /products/{id}
     * @param id id produk.
     * @returns ApiResponse berisi Product.
     */
    async getProductById(id: string): Promise<ApiResponse<Product>> {
        const response = await api.get<ApiResponse<any>>(`/products/${id}`);
        return {
            ...response,
            data: transformProduct(response.data),
        };
    },

    /**
     * Mengambil satu produk berdasarkan slug (untuk URL halaman detail).
     * Endpoint: GET /products/slug/{slug}
     * @param slug slug produk.
     * @returns ApiResponse berisi Product.
     */
    async getProductBySlug(slug: string): Promise<ApiResponse<Product>> {
        const response = await api.get<ApiResponse<any>>(`/products/slug/${slug}`);
        return {
            ...response,
            data: transformProduct(response.data),
        };
    },

    /**
     * Mengambil produk dalam satu kategori.
     * Endpoint: GET /products/category/{categorySlug}
     * @param categorySlug slug kategori.
     * @returns ApiResponse berisi array Product.
     */
    async getProductsByCategory(categorySlug: string): Promise<ApiResponse<Product[]>> {
        const response = await api.get<ApiResponse<any[]>>(`/products/category/${categorySlug}`);
        return {
            ...response,
            data: transformProducts(response.data || []),
        };
    },

    /**
     * Mencari produk berdasarkan kata kunci.
     * Endpoint: GET /products/search?q={query}
     * @param query kata kunci.
     * @returns ApiResponse berisi SearchResult (products + total).
     */
    async searchProducts(query: string): Promise<ApiResponse<SearchResult>> {
        const response = await api.get<ApiResponse<any>>('/products/search', { q: query });
        return {
            ...response,
            data: {
                products: transformProducts(response.data?.products || []),
                total: response.data?.total || 0,
            },
        };
    },

    /**
     * Mengambil produk terlaris (beranda).
     * Endpoint: GET /products?best_seller=true&active=true&per_page={limit}
     * @param limit jumlah maksimal (default 8).
     * @returns ApiResponse berisi array Product.
     */
    async getBestSellers(limit: number = 8): Promise<ApiResponse<Product[]>> {
        const response = await api.get<ApiResponse<any[]>>('/products', {
            best_seller: true,
            active: true,
            per_page: limit,
        });
        return {
            ...response,
            data: transformProducts(response.data || []),
        };
    },

    /**
     * Mengambil produk yang sedang promo.
     * Endpoint: GET /products?promo=true&active=true&per_page={limit}
     * @param limit jumlah maksimal (default 8).
     * @returns ApiResponse berisi array Product.
     */
    async getPromoProducts(limit: number = 8): Promise<ApiResponse<Product[]>> {
        const response = await api.get<ApiResponse<any[]>>('/products', {
            promo: true,
            active: true,
            per_page: limit,
        });
        return {
            ...response,
            data: transformProducts(response.data || []),
        };
    },

    /**
     * Mengambil produk terbaru (urut created_at menurun).
     * Endpoint: GET /products?active=true&sort_by=created_at&sort_dir=desc&per_page={limit}
     * @param limit jumlah maksimal (default 8).
     * @returns ApiResponse berisi array Product.
     */
    async getNewProducts(limit: number = 8): Promise<ApiResponse<Product[]>> {
        const response = await api.get<ApiResponse<any[]>>('/products', {
            active: true,
            sort_by: 'created_at',
            sort_dir: 'desc',
            per_page: limit,
        });
        return {
            ...response,
            data: transformProducts(response.data || []),
        };
    },

    // ==================== ADMIN ====================

    /**
     * Membuat produk baru (Admin).
     * Endpoint: POST /admin/products
     * Alur: serializeProduct (bentuk frontend -> bentuk backend) -> kirim -> transformProduct hasilnya.
     * @param data data produk tanpa id.
     * @returns ApiResponse berisi Product yang dibuat.
     */
    async createProduct(data: Omit<Product, 'id'>): Promise<ApiResponse<Product>> {
        const response = await api.post<ApiResponse<any>>('/admin/products', serializeProduct(data));
        return {
            ...response,
            data: transformProduct(response.data),
        };
    },

    /**
     * Mengubah produk (Admin).
     * Endpoint: PUT /admin/products/{id}
     * @param id id produk.
     * @param data field yang diubah (sebagian).
     * @returns ApiResponse berisi Product terbaru.
     */
    async updateProduct(id: string, data: Partial<Product>): Promise<ApiResponse<Product>> {
        const response = await api.put<ApiResponse<any>>(`/admin/products/${id}`, serializeProduct(data));
        return {
            ...response,
            data: transformProduct(response.data),
        };
    },

    /**
     * Menghapus produk (Admin).
     * Endpoint: DELETE /admin/products/{id}
     * @param id id produk.
     * @returns ApiResponse tanpa data (null).
     */
    async deleteProduct(id: string): Promise<ApiResponse<null>> {
        return api.delete<ApiResponse<null>>(`/admin/products/${id}`);
    },

    /**
     * Add a design template option to a product (Admin). The image itself
     * is uploaded beforehand via fileService.uploadImage.
     * Endpoint: POST /admin/products/{productId}/design-templates
     * @param productId id produk.
     * @param data nama template dan URL gambar (hasil upload).
     * @returns ApiResponse berisi template yang dibuat (id, nama, gambar).
     */
    async addDesignTemplate(
        productId: string,
        data: { nama: string; gambar: string }
    ): Promise<ApiResponse<{ id: string; nama: string; gambar: string }>> {
        return api.post<ApiResponse<{ id: string; nama: string; gambar: string }>>(
            `/admin/products/${productId}/design-templates`,
            data
        );
    },

    /**
     * Remove a design template option from a product (Admin)
     * Endpoint: DELETE /admin/products/{productId}/design-templates/{templateId}
     * @param productId id produk.
     * @param templateId id template desain.
     * @returns ApiResponse tanpa data (null).
     */
    async deleteDesignTemplate(productId: string, templateId: string): Promise<ApiResponse<null>> {
        return api.delete<ApiResponse<null>>(`/admin/products/${productId}/design-templates/${templateId}`);
    },

    /**
     * Mengambil produk populer beserta statistik penjualan (Dashboard Admin).
     * Endpoint: GET /admin/dashboard/popular-products?limit={limit}
     * @param limit jumlah maksimal (default 5).
     * @returns ApiResponse berisi array PopularProduct.
     */
    async getPopularProducts(limit: number = 5): Promise<ApiResponse<PopularProduct[]>> {
        return api.get<ApiResponse<PopularProduct[]>>('/admin/dashboard/popular-products', { limit });
    },
};

// Popular product type for dashboard
/**
 * Produk populer di dashboard: data dasar produk + sales_count (jumlah transaksi)
 * dan total_sold (total kuantitas terjual).
 */
export interface PopularProduct {
    id: string;
    nama: string;
    slug: string;
    gambar: string | null;
    harga_dasar: number;
    kategori: string | null;
    sales_count: number;
    total_sold: number;
}

export default productService;
