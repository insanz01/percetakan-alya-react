/**
 * orderService.ts - Service pesanan.
 * Pelanggan: buat & lihat pesanan sendiri. Admin: kelola semua pesanan + statistik dashboard.
 */
import { api, ApiResponse, PaginatedResponse } from './api';
import type { Order } from '../types';

// Order filters
/**
 * Filter daftar pesanan (Admin): status pesanan, status_bayar (status pembayaran),
 * pengguna_id, search, rentang tanggal (tanggal_mulai s/d tanggal_berakhir),
 * urutan (sort_by/sort_dir), dan paginasi (per_page/page).
 */
export interface OrderFilters {
    status?: string;
    status_bayar?: string;
    pengguna_id?: string;
    search?: string;
    tanggal_mulai?: string;
    tanggal_berakhir?: string;
    sort_by?: string;
    sort_dir?: 'asc' | 'desc';
    per_page?: number;
    page?: number;
}

// Order item input
/**
 * Satu item (produk) dalam pesanan yang dikirim ke backend.
 * produk_id wajib; ukuran/bahan/sisi cetak/finishing adalah pilihan spesifikasi
 * (id + nama untuk catatan); lebar/tinggi_kustom untuk ukuran bebas;
 * jumlah, harga_satuan, harga_total; nama/tautan file desain yang diunggah.
 */
export interface OrderItemInput {
    produk_id: string;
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
}

// Create order request
// Note: subtotal, biaya_kirim, and diskon are intentionally NOT sent — the
// backend recomputes all three server-side (from product data, the shipping
// rate table, and the promo record) so a tampered client value can't be used
// to under-pay. metode_pengiriman_id is the shipping option's id (e.g.
// "jne_reg") the backend uses to re-quote the cost.
/**
 * Data untuk membuat pesanan: id alamat, metode pengiriman & pembayaran,
 * tipe pembayaran (opsional), kode promo (opsional), id file bukti transfer (opsional),
 * catatan, dan daftar items. Total harga dihitung ulang backend demi keamanan.
 */
export interface CreateOrderRequest {
    alamat_pengiriman_id: string;
    metode_pengiriman_id: string;
    metode_pembayaran: string;
    tipe_pembayaran?: string;
    kode_promo?: string;
    bukti_transfer_file_id?: string;
    catatan?: string;
    items: OrderItemInput[];
}

// Order statistics
/** Statistik pesanan dashboard admin: jumlah pesanan (total/hari ini/bulan ini/per status) dan pendapatan. */
export interface OrderStatistics {
    total_orders: number;
    orders_today: number;
    orders_this_month: number;
    pending_orders: number;
    processing_orders: number;
    completed_orders: number;
    total_revenue: number;
    revenue_today: number;
    revenue_this_month: number;
}

// Order Service
export const orderService = {
    // ==================== CUSTOMER ====================

    /**
     * Mengambil pesanan milik user yang login.
     * Endpoint: GET /my-orders
     * @returns ApiResponse berisi array Order.
     */
    async getMyOrders(): Promise<ApiResponse<Order[]>> {
        return api.get<ApiResponse<Order[]>>('/my-orders');
    },

    /**
     * Membuat pesanan baru (checkout).
     * Endpoint: POST /orders
     * @param data data pesanan (lihat CreateOrderRequest).
     * @returns ApiResponse berisi Order yang dibuat.
     */
    async createOrder(data: CreateOrderRequest): Promise<ApiResponse<Order>> {
        return api.post<ApiResponse<Order>>('/orders', data);
    },

    /**
     * Mengambil pesanan berdasarkan ID.
     * Endpoint: GET /orders/{id}
     * @param id id pesanan.
     * @returns ApiResponse berisi Order.
     */
    async getOrderById(id: string): Promise<ApiResponse<Order>> {
        return api.get<ApiResponse<Order>>(`/orders/${id}`);
    },

    /**
     * Mengambil pesanan berdasarkan nomor pesanan (mis. untuk lacak pesanan).
     * Endpoint: GET /orders/number/{orderNumber}
     * @param orderNumber nomor pesanan.
     * @returns ApiResponse berisi Order.
     */
    async getOrderByNumber(orderNumber: string): Promise<ApiResponse<Order>> {
        return api.get<ApiResponse<Order>>(`/orders/number/${orderNumber}`);
    },

    // ==================== ADMIN ====================

    /**
     * Mengambil semua pesanan berhalaman (Admin).
     * Endpoint: GET /admin/orders (per_page default 15)
     * @param filters (opsional) filter.
     * @returns PaginatedResponse berisi Order + meta halaman.
     */
    async getOrders(filters?: OrderFilters): Promise<PaginatedResponse<Order>> {
        return api.get<PaginatedResponse<Order>>('/admin/orders', {
            ...filters,
            per_page: filters?.per_page || 15,
        } as Record<string, string | number | boolean>);
    },

    /**
     * Mengubah status pesanan (Admin), bisa sekaligus mengisi nomor resi.
     * Endpoint: PUT /admin/orders/{id}/status
     * @param id id pesanan.
     * @param status status baru.
     * @param trackingNumber (opsional) nomor resi pengiriman (dikirim sebagai nomor_resi).
     * @returns ApiResponse berisi Order terbaru.
     */
    async updateOrderStatus(id: string, status: string, trackingNumber?: string): Promise<ApiResponse<Order>> {
        return api.put<ApiResponse<Order>>(`/admin/orders/${id}/status`, {
            status,
            nomor_resi: trackingNumber,
        });
    },

    /**
     * Mengubah status pembayaran (Admin), mis. setelah bukti transfer diverifikasi.
     * Endpoint: PUT /admin/orders/{id}/payment-status
     * @param id id pesanan.
     * @param paymentStatus status bayar baru (dikirim sebagai status_bayar).
     * @returns ApiResponse berisi Order terbaru.
     */
    async updatePaymentStatus(id: string, paymentStatus: string): Promise<ApiResponse<Order>> {
        return api.put<ApiResponse<Order>>(`/admin/orders/${id}/payment-status`, {
            status_bayar: paymentStatus,
        });
    },

    /**
     * Mengambil statistik pesanan untuk dashboard (Admin).
     * Endpoint: GET /admin/dashboard/stats
     * @returns ApiResponse berisi OrderStatistics.
     */
    async getStatistics(): Promise<ApiResponse<OrderStatistics>> {
        return api.get<ApiResponse<OrderStatistics>>('/admin/dashboard/stats');
    },

    /**
     * Mengambil pesanan terbaru untuk dashboard (Admin).
     * Endpoint: GET /admin/dashboard/recent-orders?limit={limit}
     * @param limit jumlah maksimal (default 10).
     * @returns ApiResponse berisi array RecentOrder.
     */
    async getRecentOrders(limit: number = 10): Promise<ApiResponse<RecentOrder[]>> {
        return api.get<ApiResponse<RecentOrder[]>>('/admin/dashboard/recent-orders', { limit });
    },
};

// Recent order type for dashboard
/**
 * Ringkasan satu pesanan di tabel "pesanan terbaru" dashboard:
 * nomor, nama & email pelanggan, produk, jumlah item & kuantitas,
 * total, status pesanan, status bayar, waktu dibuat.
 */
export interface RecentOrder {
    id: string;
    nomor_pesanan: string;
    customer: string;
    customer_email: string | null;
    product: string;
    items_count: number;
    quantity: number;
    total_amount: number;
    status: string;
    status_bayar: string;
    created_at: string;
}

export default orderService;
