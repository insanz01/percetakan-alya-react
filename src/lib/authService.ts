/**
 * authService.ts - Service autentikasi & alamat pengiriman.
 * Membungkus endpoint backend /auth/* dan /addresses.
 * Token login disimpan/dihapus lewat setToken/removeToken dari api.ts.
 */
import { api, ApiResponse, setToken, removeToken } from './api';
import type { User, ShippingAddress } from '../types';

// Auth Types
/** Data untuk login: email dan password. */
export interface LoginRequest {
    email: string;
    password: string;
}

/** Data pendaftaran akun baru (telepon opsional; password_confirmation harus sama dengan password). */
export interface RegisterRequest {
    nama: string;
    email: string;
    password: string;
    password_confirmation: string;
    telepon?: string;
}

/** Respons login/registrasi: data user dan token Bearer. */
export interface AuthResponse {
    user: User;
    token: string;
}

/** Data ubah profil (semua opsional; hanya yang diisi yang diubah). */
export interface ProfileUpdateRequest {
    nama?: string;
    telepon?: string;
    foto_profil?: string;
}

/** Data ganti password: password lama, baru, dan konfirmasi. */
export interface PasswordChangeRequest {
    current_password: string;
    password: string;
    password_confirmation: string;
}

/** Data reset password (cukup email + password baru, tanpa verifikasi email). */
export interface ResetPasswordRequest {
    email: string;
    password: string;
    password_confirmation: string;
}

// Auth Service
export const authService = {
    /**
     * Mendaftarkan user baru.
     * Endpoint: POST /auth/register
     * Alur: kirim data -> jika sukses dan ada token, simpan token (langsung login).
     * @param data data pendaftaran.
     * @returns ApiResponse berisi user + token.
     */
    async register(data: RegisterRequest): Promise<ApiResponse<AuthResponse>> {
        const response = await api.post<ApiResponse<AuthResponse>>('/auth/register', data);
        if (response.success && response.data.token) {
            setToken(response.data.token);
        }
        return response;
    },

    /**
     * Login user (pelanggan).
     * Endpoint: POST /auth/login
     * Alur: kirim email+password -> simpan token jika berhasil.
     * @param data email dan password.
     * @returns ApiResponse berisi user + token.
     */
    async login(data: LoginRequest): Promise<ApiResponse<AuthResponse>> {
        const response = await api.post<ApiResponse<AuthResponse>>('/auth/login', data);
        if (response.success && response.data.token) {
            setToken(response.data.token);
        }
        return response;
    },

    /**
     * Login khusus admin.
     * Endpoint: POST /auth/admin/login
     * Alur sama dengan login(); token disimpan jika berhasil.
     * @param data email dan password admin.
     * @returns ApiResponse berisi user + token.
     */
    async adminLogin(data: LoginRequest): Promise<ApiResponse<AuthResponse>> {
        const response = await api.post<ApiResponse<AuthResponse>>('/auth/admin/login', data);
        if (response.success && response.data.token) {
            setToken(response.data.token);
        }
        return response;
    },

    /**
     * Mengambil profil user yang sedang login (dikenali dari token).
     * Endpoint: GET /auth/me
     * @returns ApiResponse berisi User.
     */
    async getProfile(): Promise<ApiResponse<User>> {
        return api.get<ApiResponse<User>>('/auth/me');
    },

    /**
     * Mengubah profil.
     * Endpoint: PUT /auth/profile
     * @param data field profil yang diubah.
     * @returns ApiResponse berisi User terbaru.
     */
    async updateProfile(data: ProfileUpdateRequest): Promise<ApiResponse<User>> {
        return api.put<ApiResponse<User>>('/auth/profile', data);
    },

    /**
     * Mengganti password (butuh password lama).
     * Endpoint: PUT /auth/password
     * @param data password lama, baru, konfirmasi.
     * @returns ApiResponse tanpa data (null).
     */
    async changePassword(data: PasswordChangeRequest): Promise<ApiResponse<null>> {
        return api.put<ApiResponse<null>>('/auth/password', data);
    },

    /**
     * Reset password lupa sandi (email + password baru, tanpa verifikasi email).
     * Endpoint: POST /auth/reset-password
     * @param data email, password baru, konfirmasi.
     * @returns ApiResponse tanpa data (null).
     */
    async resetPassword(data: ResetPasswordRequest): Promise<ApiResponse<null>> {
        return api.post<ApiResponse<null>>('/auth/reset-password', data);
    },

    /**
     * Logout.
     * Endpoint: POST /auth/logout
     * Alur: minta server mencabut token; `finally` memastikan token lokal
     * tetap dihapus walau request gagal.
     * @returns Promise<void>.
     */
    async logout(): Promise<void> {
        try {
            await api.post('/auth/logout');
        } finally {
            removeToken();
        }
    },

    /**
     * Cek apakah ada token tersimpan (hanya cek lokal, tanpa request ke server).
     * @returns true jika token ada.
     */
    isAuthenticated(): boolean {
        return !!localStorage.getItem('auth_token');
    },

    /**
     * Check if the logged-in admin is a Super Admin.
     * Reads the `adminUser` set at admin login. Accepts either the API role
     * (`peran: 'super_admin'`) or the display role string ('Super Admin').
     * Tidak memanggil backend; membaca localStorage 'adminUser'.
     * @returns true jika Super Admin; false jika bukan / data rusak.
     */
    isSuperAdmin(): boolean {
        try {
            const u = JSON.parse(localStorage.getItem('adminUser') || '{}');
            return u.peran === 'super_admin' || u.role === 'Super Admin';
        } catch {
            // JSON rusak -> anggap bukan super admin
            return false;
        }
    },

    /**
     * Whether an admin session is active (set by /admin/login or by an
     * admin logging in through the normal login form).
     * Membaca flag localStorage 'adminLoggedIn'.
     * @returns true jika sesi admin aktif.
     */
    isAdminLoggedIn(): boolean {
        return localStorage.getItem('adminLoggedIn') === 'true';
    },

    /**
     * Clear the admin session (used on admin logout).
     * Hanya membersihkan localStorage (flag admin, data admin, token); tanpa request ke server.
     */
    adminLogout(): void {
        localStorage.removeItem('adminLoggedIn');
        localStorage.removeItem('adminUser');
        removeToken();
    },
};

// Shipping Address Service
/** Service CRUD alamat pengiriman milik user yang login (endpoint /addresses). */
export const addressService = {
    /**
     * Mengambil semua alamat milik user.
     * Endpoint: GET /addresses
     * @returns ApiResponse berisi array ShippingAddress.
     */
    async getAddresses(): Promise<ApiResponse<ShippingAddress[]>> {
        return api.get<ApiResponse<ShippingAddress[]>>('/addresses');
    },

    /**
     * Menambah alamat baru.
     * Endpoint: POST /addresses
     * @param data alamat tanpa id (id dibuat backend).
     * @returns ApiResponse berisi alamat yang dibuat.
     */
    async createAddress(data: Omit<ShippingAddress, 'id'>): Promise<ApiResponse<ShippingAddress>> {
        return api.post<ApiResponse<ShippingAddress>>('/addresses', data);
    },

    /**
     * Mengubah alamat.
     * Endpoint: PUT /addresses/{id}
     * @param id id alamat.
     * @param data field yang diubah (sebagian).
     * @returns ApiResponse berisi alamat terbaru.
     */
    async updateAddress(id: string, data: Partial<ShippingAddress>): Promise<ApiResponse<ShippingAddress>> {
        return api.put<ApiResponse<ShippingAddress>>(`/addresses/${id}`, data);
    },

    /**
     * Menghapus alamat.
     * Endpoint: DELETE /addresses/{id}
     * @param id id alamat.
     * @returns ApiResponse tanpa data (null).
     */
    async deleteAddress(id: string): Promise<ApiResponse<null>> {
        return api.delete<ApiResponse<null>>(`/addresses/${id}`);
    },
};

export default authService;
