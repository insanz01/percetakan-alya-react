/**
 * fileService.ts - Service unggah/kelola file (desain, bukti bayar, gambar produk/kategori).
 * Upload memakai FormData (multipart), bukan JSON, sehingga tidak lewat api.post
 * melainkan lewat fungsi uploadMultipart di bawah.
 */
import { api, ApiResponse, getToken, notifyUnauthorized } from './api';

// Shared by every multipart upload below (fetch, not the JSON api client,
// since these send FormData). Centralizes the 401 -> "session expired" hook.
/**
 * Mengirim FormData lewat POST (dipakai semua fungsi upload).
 * Alur: ambil token -> fetch POST dengan header Authorization (tanpa Content-Type,
 * browser mengisinya sendiri beserta boundary multipart) -> baca JSON ->
 * jika gagal: bila 401 beserta token, panggil notifyUnauthorized(); lalu lempar Error.
 * @param url URL lengkap (sudah termasuk base URL).
 * @param formData data form berisi file.
 * @returns body JSON bertipe T.
 * @throws Error jika respons tidak OK.
 */
async function uploadMultipart<T>(url: string, formData: FormData): Promise<T> {
    const token = getToken();

    const response = await fetch(url, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData,
    });

    const data = await response.json();

    if (!response.ok) {
        if (response.status === 401 && token) {
            notifyUnauthorized();
        }
        throw new Error(data.message || 'Upload failed');
    }

    return data;
}

// Uploaded file (as returned by /files/{id} and /files)
/**
 * Data file yang tersimpan di server: id, nama asli, ukuran (byte),
 * human_size (mis. "2 MB"), jenis_mime, tipe (design/payment_proof), url, dan waktu dibuat.
 */
export interface UploadedFile {
    id: string;
    nama_asli: string;
    ukuran: number;
    human_size: string;
    jenis_mime: string;
    tipe: string;
    url: string;
    created_at: string;
}

// Upload response (field names match the Lumen API's Indonesian keys)
/** Respons setelah upload file umum (versi ringkas dari UploadedFile). */
export interface UploadResponse {
    id: string;
    nama_asli: string;
    ukuran: number;
    human_size: string;
    jenis_mime: string;
    url: string;
}

// Image upload response
/**
 * Respons upload gambar: url gambar; images (daftar semua gambar produk),
 * index (posisi gambar), path, size, mime_type (semua opsional).
 */
export interface ImageUploadResponse {
    url: string;
    images?: string[];
    index?: number;
    path?: string;
    size?: number;
    mime_type?: string;
}

// File Upload Service
export const fileService = {
    /**
     * Mengunggah file desain atau bukti pembayaran.
     * Endpoint: POST /files/upload (multipart)
     * @param file file yang diunggah.
     * @param type 'design' (file desain) atau 'payment_proof' (bukti bayar).
     * @param relatedId (opsional) id entitas terkait, mis. id pesanan.
     * @param relatedType (opsional) jenis entitas terkait, mis. 'order'.
     * @returns ApiResponse berisi UploadResponse.
     */
    async upload(
        file: File,
        type: 'design' | 'payment_proof',
        relatedId?: string,
        relatedType?: string
    ): Promise<ApiResponse<UploadResponse>> {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('tipe', type);
        if (relatedId) formData.append('terkait_id', relatedId);
        if (relatedType) formData.append('terkait_tipe', relatedType);

        const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1';
        return uploadMultipart(`${baseUrl}/files/upload`, formData);
    },

    /**
     * Mengambil info satu file.
     * Endpoint: GET /files/{id}
     * @param id id file.
     * @returns ApiResponse berisi UploadedFile.
     */
    async getFile(id: string): Promise<ApiResponse<UploadedFile>> {
        return api.get<ApiResponse<UploadedFile>>(`/files/${id}`);
    },

    /**
     * Membuat URL unduh file (tidak memanggil server; hanya menyusun string URL).
     * URL: GET {base}/files/{id}/download
     * @param id id file.
     * @returns URL unduh.
     */
    getDownloadUrl(id: string): string {
        const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1';
        return `${baseUrl}/files/${id}/download`;
    },

    /**
     * Menghapus file.
     * Endpoint: DELETE /files/{id}
     * @param id id file.
     * @returns ApiResponse tanpa data (null).
     */
    async deleteFile(id: string): Promise<ApiResponse<null>> {
        return api.delete<ApiResponse<null>>(`/files/${id}`);
    },

    /**
     * Mengambil semua file milik satu entitas (Admin), mis. file desain sebuah pesanan.
     * Endpoint: GET /admin/files?related_type=..&related_id=..
     * @param relatedType jenis entitas.
     * @param relatedId id entitas.
     * @returns ApiResponse berisi array UploadedFile.
     */
    async getFilesForRelated(
        relatedType: string,
        relatedId: string
    ): Promise<ApiResponse<UploadedFile[]>> {
        return api.get<ApiResponse<UploadedFile[]>>('/admin/files', {
            related_type: relatedType,
            related_id: relatedId,
        });
    },

    // ==================== IMAGE UPLOAD ====================

    /**
     * Mengunggah gambar produk (Admin).
     * Endpoint: POST /admin/products/{productId}/images (multipart)
     * @param productId id produk.
     * @param file file gambar.
     * @param replaceIndex (opsional) posisi gambar yang diganti; jika kosong, gambar ditambahkan.
     * @returns ApiResponse berisi ImageUploadResponse.
     */
    async uploadProductImage(
        productId: string,
        file: File,
        replaceIndex?: number
    ): Promise<ApiResponse<ImageUploadResponse>> {
        const formData = new FormData();
        formData.append('image', file);
        // Cek !== undefined karena index 0 juga valid (jangan pakai if(replaceIndex))
        if (replaceIndex !== undefined) {
            formData.append('replace_index', replaceIndex.toString());
        }

        const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1';
        return uploadMultipart(`${baseUrl}/admin/products/${productId}/images`, formData);
    },

    /**
     * Menghapus satu gambar produk (Admin).
     * Endpoint: DELETE /admin/products/{productId}/images?index={index}
     * @param productId id produk.
     * @param index posisi gambar yang dihapus.
     * @returns ApiResponse berisi daftar gambar tersisa.
     */
    async deleteProductImage(
        productId: string,
        index: number
    ): Promise<ApiResponse<{ images: string[] }>> {
        return api.delete<ApiResponse<{ images: string[] }>>(`/admin/products/${productId}/images?index=${index}`);
    },

    /**
     * Mengunggah gambar kategori (Admin).
     * Endpoint: POST /admin/categories/{categoryId}/image (multipart)
     * @param categoryId id kategori.
     * @param file file gambar.
     * @returns ApiResponse berisi ImageUploadResponse.
     */
    async uploadCategoryImage(
        categoryId: string,
        file: File
    ): Promise<ApiResponse<ImageUploadResponse>> {
        const formData = new FormData();
        formData.append('image', file);

        const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1';
        return uploadMultipart(`${baseUrl}/admin/categories/${categoryId}/image`, formData);
    },

    /**
     * Menghapus gambar kategori (Admin).
     * Endpoint: DELETE /admin/categories/{categoryId}/image
     * @param categoryId id kategori.
     * @returns ApiResponse tanpa data (null).
     */
    async deleteCategoryImage(categoryId: string): Promise<ApiResponse<null>> {
        return api.delete<ApiResponse<null>>(`/admin/categories/${categoryId}/image`);
    },

    /**
     * Mengunggah gambar umum (mis. banner, CMS) (Admin).
     * Endpoint: POST /admin/images/upload (multipart)
     * @param file file gambar.
     * @param folder (opsional) nama folder tujuan di server.
     * @returns ApiResponse berisi ImageUploadResponse (url gambar).
     */
    async uploadImage(
        file: File,
        folder?: string
    ): Promise<ApiResponse<ImageUploadResponse>> {
        const formData = new FormData();
        formData.append('image', file);
        if (folder) formData.append('folder', folder);

        const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1';
        return uploadMultipart(`${baseUrl}/admin/images/upload`, formData);
    },
};

export default fileService;

