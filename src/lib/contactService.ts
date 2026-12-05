/**
 * contactService.ts - Service formulir kontak ("Hubungi Kami").
 * Publik: kirim pesan. Admin: lihat, ubah status, hapus, statistik.
 */
import { api, ApiResponse } from './api';

// Contact form data
/** Data yang diisi pengunjung di form kontak (phone opsional). */
export interface ContactFormData {
    name: string;
    email: string;
    phone?: string;
    subject: string;
    message: string;
}

// Contact message (admin view)
/**
 * Pesan kontak yang tersimpan (tampilan admin).
 * status: new (baru), read (dibaca), replied (dibalas), archived (diarsipkan).
 * admin_notes: catatan admin; replied_at: waktu dibalas.
 */
export interface ContactMessage {
    id: string;
    name: string;
    email: string;
    phone?: string;
    subject: string;
    message: string;
    status: 'new' | 'read' | 'replied' | 'archived';
    admin_notes?: string;
    replied_at?: string;
    created_at: string;
    updated_at: string;
}

// Contact statistics
/** Jumlah pesan per status, plus pesan hari ini dan minggu ini (untuk dashboard admin). */
export interface ContactStatistics {
    total: number;
    new: number;
    read: number;
    replied: number;
    archived: number;
    today: number;
    this_week: number;
}

// Contact Service
export const contactService = {
    /**
     * Mengirim pesan dari form kontak (Publik, tanpa login).
     * Endpoint: POST /contact
     * @param data isi formulir.
     * @returns ApiResponse berisi id pesan.
     */
    async submit(data: ContactFormData): Promise<ApiResponse<{ id: string }>> {
        // Backend memakai nama kolom bahasa Indonesia
        return api.post<ApiResponse<{ id: string }>>('/contact', {
            nama: data.name, email: data.email, telepon: data.phone, subjek: data.subject, pesan: data.message,
        });
    },

    // ==================== ADMIN ====================

    /**
     * Mengambil daftar pesan (Admin).
     * Endpoint: GET /admin/contact-messages
     * @param filters (opsional) status, search, page, per_page.
     * @returns ApiResponse berisi array ContactMessage.
     */
    async getMessages(filters?: {
        status?: string;
        search?: string;
        page?: number;
        per_page?: number;
    }): Promise<ApiResponse<ContactMessage[]>> {
        return api.get<ApiResponse<ContactMessage[]>>('/admin/contact-messages', filters as Record<string, string | number | boolean>);
    },

    /**
     * Mengambil satu pesan (Admin).
     * Endpoint: GET /admin/contact-messages/{id}
     * @param id id pesan.
     * @returns ApiResponse berisi ContactMessage.
     */
    async getMessage(id: string): Promise<ApiResponse<ContactMessage>> {
        return api.get<ApiResponse<ContactMessage>>(`/admin/contact-messages/${id}`);
    },

    /**
     * Mengubah status pesan dan catatan admin (Admin).
     * Endpoint: PUT /admin/contact-messages/{id}/status
     * @param id id pesan.
     * @param status status baru (new/read/replied/archived).
     * @param adminNotes (opsional) catatan admin.
     * @returns ApiResponse berisi pesan terbaru.
     */
    async updateStatus(id: string, status: string, adminNotes?: string): Promise<ApiResponse<ContactMessage>> {
        return api.put<ApiResponse<ContactMessage>>(`/admin/contact-messages/${id}/status`, {
            status,
            admin_notes: adminNotes,
        });
    },

    /**
     * Menghapus pesan (Admin).
     * Endpoint: DELETE /admin/contact-messages/{id}
     * @param id id pesan.
     * @returns ApiResponse tanpa data (null).
     */
    async deleteMessage(id: string): Promise<ApiResponse<null>> {
        return api.delete<ApiResponse<null>>(`/admin/contact-messages/${id}`);
    },

    /**
     * Mengambil statistik pesan (Admin).
     * Endpoint: GET /admin/contact-messages/stats
     * @returns ApiResponse berisi ContactStatistics.
     */
    async getStatistics(): Promise<ApiResponse<ContactStatistics>> {
        return api.get<ApiResponse<ContactStatistics>>('/admin/contact-messages/stats');
    },
};

export default contactService;
