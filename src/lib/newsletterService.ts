/**
 * newsletterService.ts - Service langganan newsletter.
 * Publik: berlangganan/berhenti. Admin: lihat, hapus, statistik, ekspor.
 */
import { api, ApiResponse } from './api';

// Newsletter subscriber
/**
 * Satu pelanggan newsletter: email, aktif (masih berlangganan),
 * berlangganan_pada (tanggal daftar), unsubscribed_at (tanggal berhenti, opsional).
 */
export interface NewsletterSubscriber {
    id: string;
    email: string;
    aktif: boolean;
    berlangganan_pada: string;
    unsubscribed_at?: string;
    created_at: string;
}

// Newsletter statistics
/** Statistik: total, aktif, berhenti, daftar hari ini, dan daftar bulan ini. */
export interface NewsletterStatistics {
    total: number;
    active: number;
    unsubscribed: number;
    today: number;
    this_month: number;
}

// Newsletter Service
export const newsletterService = {
    /**
     * Berlangganan newsletter (Publik).
     * Endpoint: POST /newsletter/subscribe
     * @param email email pelanggan.
     * @returns ApiResponse tanpa data (null).
     */
    async subscribe(email: string): Promise<ApiResponse<null>> {
        return api.post<ApiResponse<null>>('/newsletter/subscribe', { email });
    },

    /**
     * Berhenti berlangganan (Publik) lewat token unik dari tautan email.
     * Endpoint: GET /newsletter/unsubscribe/{token}
     * @param token token berhenti berlangganan.
     * @returns ApiResponse tanpa data (null).
     */
    async unsubscribe(token: string): Promise<ApiResponse<null>> {
        return api.get<ApiResponse<null>>(`/newsletter/unsubscribe/${token}`);
    },

    // ==================== ADMIN ====================

    /**
     * Mengambil daftar pelanggan newsletter (Admin).
     * Endpoint: GET /admin/newsletter
     * @param filters (opsional) active, search, page, per_page.
     * @returns ApiResponse berisi array NewsletterSubscriber.
     */
    async getSubscribers(filters?: {
        active?: boolean;
        search?: string;
        page?: number;
        per_page?: number;
    }): Promise<ApiResponse<NewsletterSubscriber[]>> {
        return api.get<ApiResponse<NewsletterSubscriber[]>>('/admin/newsletter', filters as Record<string, string | number | boolean>);
    },

    /**
     * Menghapus pelanggan newsletter (Admin).
     * Endpoint: DELETE /admin/newsletter/{id}
     * @param id id pelanggan.
     * @returns ApiResponse tanpa data (null).
     */
    async deleteSubscriber(id: string): Promise<ApiResponse<null>> {
        return api.delete<ApiResponse<null>>(`/admin/newsletter/${id}`);
    },

    /**
     * Mengambil statistik newsletter (Admin).
     * Endpoint: GET /admin/newsletter/stats
     * @returns ApiResponse berisi NewsletterStatistics.
     */
    async getStatistics(): Promise<ApiResponse<NewsletterStatistics>> {
        return api.get<ApiResponse<NewsletterStatistics>>('/admin/newsletter/stats');
    },

    /**
     * Mengekspor semua pelanggan newsletter (Admin), mis. untuk dijadikan CSV.
     * Endpoint: GET /admin/newsletter/export
     * @returns ApiResponse berisi daftar email + tanggal daftar, jumlah (count), waktu ekspor.
     */
    async exportSubscribers(): Promise<ApiResponse<{
        subscribers: { email: string; subscribed_at: string }[];
        count: number;
        exported_at: string;
    }>> {
        return api.get<ApiResponse<{
            subscribers: { email: string; subscribed_at: string }[];
            count: number;
            exported_at: string;
        }>>('/admin/newsletter/export');
    },
};

export default newsletterService;
