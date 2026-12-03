/**
 * customerService.ts - Service data pelanggan (khusus Admin).
 * Semua endpoint di bawah /admin/..., butuh token admin.
 */
import { api, ApiResponse, PaginatedResponse } from './api';
import type { User } from '../types';

// Customer filters
/** Filter daftar pelanggan: role, active, search, urutan (sort_by/sort_dir), paginasi (per_page/page). */
export interface CustomerFilters {
    role?: string;
    active?: boolean;
    search?: string;
    sort_by?: string;
    sort_dir?: 'asc' | 'desc';
    per_page?: number;
    page?: number;
}

// Customer statistics
/** Statistik pelanggan untuk dashboard: total, yang aktif, dan baru bulan ini. */
export interface CustomerStatistics {
    total_customers: number;
    active_customers: number;
    new_customers_this_month: number;
}

// Customer Service (Admin)
export const customerService = {
    /**
     * Mengambil daftar pelanggan berhalaman.
     * Endpoint: GET /admin/customers (per_page default 15)
     * @param filters (opsional) filter.
     * @returns PaginatedResponse berisi User + meta halaman.
     */
    async getCustomers(filters?: CustomerFilters): Promise<PaginatedResponse<User>> {
        return api.get<PaginatedResponse<User>>('/admin/customers', {
            ...filters,
            per_page: filters?.per_page || 15,
        } as Record<string, string | number | boolean>);
    },

    /**
     * Mengambil satu pelanggan.
     * Endpoint: GET /admin/customers/{id}
     * @param id id pelanggan.
     * @returns ApiResponse berisi User.
     */
    async getCustomerById(id: string): Promise<ApiResponse<User>> {
        return api.get<ApiResponse<User>>(`/admin/customers/${id}`);
    },

    /**
     * Mengubah data pelanggan.
     * Endpoint: PUT /admin/customers/{id}
     * @param id id pelanggan.
     * @param data field yang diubah (sebagian).
     * @returns ApiResponse berisi User terbaru.
     */
    async updateCustomer(id: string, data: Partial<User>): Promise<ApiResponse<User>> {
        return api.put<ApiResponse<User>>(`/admin/customers/${id}`, data);
    },

    /**
     * Menghapus pelanggan.
     * Endpoint: DELETE /admin/customers/{id}
     * @param id id pelanggan.
     * @returns ApiResponse tanpa data (null).
     */
    async deleteCustomer(id: string): Promise<ApiResponse<null>> {
        return api.delete<ApiResponse<null>>(`/admin/customers/${id}`);
    },

    /**
     * Mengambil statistik pelanggan.
     * Endpoint: GET /admin/dashboard/customers
     * @returns ApiResponse berisi CustomerStatistics.
     */
    async getStatistics(): Promise<ApiResponse<CustomerStatistics>> {
        return api.get<ApiResponse<CustomerStatistics>>('/admin/dashboard/customers');
    },
};

export default customerService;
