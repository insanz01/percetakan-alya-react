/**
 * ============================================================
 * api.ts - KLIEN HTTP (penghubung frontend ke backend)
 * ============================================================
 * Semua service (authService, orderService, dst.) memakai file ini
 * untuk memanggil backend REST API (Laravel). Tugas utamanya:
 *  1. Menentukan alamat dasar backend (base URL).
 *  2. Menyimpan/mengambil token login (JWT/Bearer) di localStorage.
 *  3. Menempelkan token ke header setiap request.
 *  4. Menangani error: respons non-2xx dilempar sebagai ApiError,
 *     dan status 401 (token kedaluwarsa) memicu logout otomatis.
 */

// API Configuration
/**
 * Alamat dasar backend. Diambil dari variabel lingkungan VITE_API_URL
 * (file .env). Jika tidak ada, dipakai alamat lokal untuk development.
 * Contoh endpoint lengkap: API_BASE_URL + '/products'.
 */
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1';

// Token management
/**
 * Mengambil token login dari localStorage (kunci 'auth_token').
 * @returns token string, atau null jika belum login.
 */
const getToken = (): string | null => {
    return localStorage.getItem('auth_token');
};

/**
 * Menyimpan token login ke localStorage setelah login/registrasi berhasil.
 * @param token token Bearer dari backend.
 */
const setToken = (token: string): void => {
    localStorage.setItem('auth_token', token);
};

/**
 * Menghapus token dari localStorage (dipakai saat logout / token tidak valid).
 */
const removeToken = (): void => {
    localStorage.removeItem('auth_token');
};

// Fired whenever a request carrying a token comes back 401 (expired/invalid).
// Registered once by App.tsx so the UI store stays decoupled from this module.
// Penyimpan fungsi callback; diisi lewat setUnauthorizedHandler.
let unauthorizedHandler: (() => void) | null = null;

/**
 * Mendaftarkan fungsi yang dijalankan saat server membalas 401.
 * Dipanggil sekali di App.tsx (biasanya untuk reset state login di store).
 * Dibuat sebagai callback supaya api.ts tidak perlu mengimpor store
 * (menghindari ketergantungan melingkar).
 * @param fn fungsi yang dipanggil saat sesi habis.
 */
export const setUnauthorizedHandler = (fn: () => void): void => {
    unauthorizedHandler = fn;
};

/**
 * Dipanggil saat sesi tidak valid (401): hapus token lalu jalankan
 * handler yang terdaftar (jika ada, lewat optional chaining `?.()`).
 */
export const notifyUnauthorized = (): void => {
    removeToken();
    unauthorizedHandler?.();
};

// API Response types
/**
 * Bentuk standar respons backend untuk satu data / aksi.
 * @template T tipe isi `data`.
 * - success: true jika berhasil.
 * - message: pesan dari server.
 * - data: isi respons.
 * - errors: (opsional) pesan validasi per-field, mis. { email: ['sudah dipakai'] }.
 */
export interface ApiResponse<T> {
    success: boolean;
    message: string;
    data: T;
    errors?: Record<string, string[]>;
}

/**
 * Bentuk respons backend untuk daftar berhalaman (pagination).
 * `data` berupa array, `meta` berisi info halaman:
 * current_page (halaman aktif), per_page (jumlah per halaman),
 * total (total data), last_page (halaman terakhir).
 */
export interface PaginatedResponse<T> {
    success: boolean;
    message: string;
    data: T[];
    meta: {
        current_page: number;
        per_page: number;
        total: number;
        last_page: number;
    };
}

// HTTP Client
/**
 * Kelas pembungkus `fetch`. Menyediakan method get/post/put/delete
 * yang otomatis: menambah base URL, header JSON, token Bearer,
 * mem-parse JSON, dan melempar ApiError jika gagal.
 */
class ApiClient {
    private baseUrl: string;

    /**
     * @param baseUrl alamat dasar backend (API_BASE_URL).
     */
    constructor(baseUrl: string) {
        this.baseUrl = baseUrl;
    }

    /**
     * Fungsi inti semua request (private, dipakai get/post/put/delete).
     * Alur:
     *  1. Susun URL = baseUrl + endpoint.
     *  2. Siapkan header JSON; tambahkan `Authorization: Bearer <token>` bila ada token.
     *  3. Kirim dengan fetch lalu baca body sebagai JSON.
     *  4. Jika status bukan 2xx: bila 401 dan sedang membawa token -> notifyUnauthorized()
     *     (token dihapus & user dikeluarkan); lalu lempar ApiError.
     * @param endpoint path setelah base URL, mis. '/products'.
     * @param options opsi fetch (method, body, dst.).
     * @returns body JSON dari server bertipe T.
     * @throws ApiError jika respons tidak OK.
     */
    private async request<T>(
        endpoint: string,
        options: RequestInit = {}
    ): Promise<T> {
        const url = `${this.baseUrl}${endpoint}`;
        const token = getToken();

        const headers: HeadersInit = {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            ...options.headers,
        };

        // Sertakan token hanya jika user sudah login
        if (token) {
            (headers as Record<string, string>)['Authorization'] = `Bearer ${token}`;
        }

        const response = await fetch(url, {
            ...options,
            headers,
        });

        // Body bisa bukan JSON (mis. halaman HTML 502 dari proxy): jangan sampai SyntaxError menutupi status HTTP-nya.
        const data = await response.json().catch(() => null);

        if (!response.ok) {
            // 401 + ada token = token kedaluwarsa/tidak valid -> paksa logout.
            // Tanpa token (mis. salah password saat login) tidak dianggap sesi habis.
            if (response.status === 401 && token) {
                notifyUnauthorized();
            }
            throw new ApiError(data?.message || 'An error occurred', response.status, data?.errors);
        }

        // Respons sukses wajib JSON; selain itu perlakukan sebagai error terstruktur, bukan SyntaxError mentah.
        if (data === null) {
            throw new ApiError('Respons server tidak valid', response.status);
        }

        return data;
    }

    /**
     * Request GET (ambil data).
     * @param endpoint path endpoint, mis. '/products'.
     * @param params (opsional) query string, mis. { page: 1 } -> '?page=1'.
     *        Nilai kosong (undefined/null/'') dilewati.
     * @returns respons JSON bertipe T.
     */
    async get<T>(endpoint: string, params?: Record<string, string | number | boolean>): Promise<T> {
        let url = endpoint;
        if (params) {
            const searchParams = new URLSearchParams();
            Object.entries(params).forEach(([key, value]) => {
                // Lewati parameter kosong agar tidak ikut terkirim
                if (value !== undefined && value !== null && value !== '') {
                    searchParams.append(key, String(value));
                }
            });
            const queryString = searchParams.toString();
            if (queryString) {
                url += `?${queryString}`;
            }
        }
        return this.request<T>(url, { method: 'GET' });
    }

    /**
     * Request POST (buat data / aksi baru). Body dikirim sebagai JSON.
     * @param endpoint path endpoint.
     * @param body (opsional) data yang dikirim.
     * @returns respons JSON bertipe T.
     */
    async post<T>(endpoint: string, body?: unknown): Promise<T> {
        return this.request<T>(endpoint, {
            method: 'POST',
            body: body ? JSON.stringify(body) : undefined,
        });
    }

    /**
     * Request PUT (ubah data). Body dikirim sebagai JSON.
     * @param endpoint path endpoint (biasanya memuat id).
     * @param body (opsional) data yang diubah.
     * @returns respons JSON bertipe T.
     */
    async put<T>(endpoint: string, body?: unknown): Promise<T> {
        return this.request<T>(endpoint, {
            method: 'PUT',
            body: body ? JSON.stringify(body) : undefined,
        });
    }

    /**
     * Request DELETE (hapus data).
     * @param endpoint path endpoint (biasanya memuat id).
     * @returns respons JSON bertipe T.
     */
    async delete<T>(endpoint: string): Promise<T> {
        return this.request<T>(endpoint, { method: 'DELETE' });
    }
}

// Custom Error class
/**
 * Error khusus untuk kegagalan request ke backend.
 * - message: pesan dari server (atau 'An error occurred').
 * - status: kode HTTP (400, 401, 404, 422, 500, ...).
 * - errors: (opsional) detail validasi per-field dari backend (HTTP 422).
 * Komponen UI menangkapnya lewat try/catch untuk menampilkan pesan.
 */
export class ApiError extends Error {
    status: number;
    errors?: Record<string, string[]>;

    /**
     * @param message pesan error.
     * @param status kode status HTTP.
     * @param errors (opsional) error validasi per-field.
     */
    constructor(message: string, status: number, errors?: Record<string, string[]>) {
        super(message);
        this.name = 'ApiError';
        this.status = status;
        this.errors = errors;
    }
}

// Create API client instance
// Satu instance bersama (singleton) yang diimpor semua service sebagai `api`.
const api = new ApiClient(API_BASE_URL);

// Export utilities
export { api, getToken, setToken, removeToken, API_BASE_URL };
